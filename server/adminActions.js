// Privileged operations. Pure logic: the caller supplies database and auth
// functions, so the same code runs on Vercel and in the browser demo.
import * as v from '../src/js/lib/validate.js';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const check = (...messages) => {
  const bad = messages.find(Boolean);
  if (bad) throw new ApiError(400, bad);
};

export async function runAdminAction(deps, callerUid, action, payload = {}) {
  const caller = callerUid ? await deps.getDoc(`users/${callerUid}`) : null;
  if (!caller || caller.role !== 'super_admin' || caller.status !== 'active')
    throw new ApiError(403, 'Only an active Super Admin can do this.');

  const log = (entry) => ({
    type: 'set',
    path: `activityLogs/${deps.newId('activityLogs')}`,
    data: {
      restaurantId: null, itemId: null, itemName: '', oldValue: null, newValue: null, ...entry,
      userId: callerUid, userName: caller.name, timestamp: deps.serverTime(),
    },
  });
  const manager = async (uid) => {
    check(v.required('a manager', 128)(uid));
    const user = await deps.getDoc(`users/${uid}`);
    if (!user || user.role !== 'manager') throw new ApiError(404, 'Manager not found.');
    return user;
  };
  const restaurantExists = async (rid) => {
    if (rid && !(await deps.getDoc(`restaurants/${rid}`))) throw new ApiError(400, 'That restaurant does not exist.');
  };

  switch (action) {
    case 'createManager': {
      const { name, email, password, restaurantId = '' } = payload;
      check(v.required('a name')(name), v.email(email), v.password(password));
      await restaurantExists(restaurantId);
      const uid = await deps.createAuthUser({ email: email.trim(), password, name: name.trim() });
      try {
        await deps.commit([
          { type: 'set', path: `users/${uid}`, data: { uid, name: name.trim(), email: email.trim().toLowerCase(), role: 'manager', restaurantId, status: 'active', createdAt: deps.serverTime() } },
          log({ restaurantId: restaurantId || null, action: 'manager_create', itemName: name.trim() }),
        ]);
      } catch (e) {
        await deps.deleteAuthUser(uid); // do not leave a login without a profile
        throw e;
      }
      return { uid };
    }
    case 'updateManager': {
      const { uid, name, restaurantId = '', status } = payload;
      const before = await manager(uid);
      check(v.required('a name')(name), ['active', 'inactive'].includes(status) ? '' : 'Choose a valid status.');
      await restaurantExists(restaurantId);
      // The profile is what security rules read, so access changes immediately.
      await deps.commit([
        { type: 'update', path: `users/${uid}`, data: { name: name.trim(), restaurantId, status } },
        log({ restaurantId: restaurantId || null, action: 'manager_update', itemName: name.trim(), oldValue: before.status, newValue: status }),
      ]);
      await deps.updateAuthUser(uid, { name: name.trim(), disabled: status !== 'active' });
      if (status !== 'active') await deps.revokeSessions(uid);
      return { ok: true };
    }
    case 'resetPassword': {
      const { uid, password } = payload;
      const user = await manager(uid);
      check(v.password(password));
      await deps.updateAuthUser(uid, { password });
      await deps.revokeSessions(uid);
      await deps.commit([log({ restaurantId: user.restaurantId || null, action: 'manager_password_reset', itemName: user.name })]);
      return { ok: true };
    }
    case 'deleteRestaurant': {
      const { restaurantId } = payload;
      check(v.slug(restaurantId));
      const restaurant = await deps.getDoc(`restaurants/${restaurantId}`);
      if (!restaurant) throw new ApiError(404, 'Restaurant not found.');
      const where = [['restaurantId', restaurantId]];
      const [items, categories, users] = await Promise.all([
        deps.getDocs('menuItems', where), deps.getDocs('categories', where), deps.getDocs('users', where),
      ]);
      const ops = [
        ...items.map((d) => ({ type: 'delete', path: `menuItems/${d.id}` })),
        ...categories.map((d) => ({ type: 'delete', path: `categories/${d.id}` })),
        ...users.filter((u) => u.role === 'manager').map((u) => ({ type: 'update', path: `users/${u.id}`, data: { restaurantId: '' } })),
        { type: 'delete', path: `subscriptions/${restaurantId}` },
      ];
      for (let i = 0; i < ops.length; i += 400) await deps.commit(ops.slice(i, i + 400));
      await deps.deleteFiles(`restaurants/${restaurantId}/`);
      // Removed last, so a failed run can simply be retried.
      await deps.commit([
        { type: 'delete', path: `restaurants/${restaurantId}` },
        log({ restaurantId, action: 'restaurant_delete', itemName: restaurant.name }),
      ]);
      return { ok: true };
    }
    default:
      throw new ApiError(400, 'Unknown action.');
  }
}
