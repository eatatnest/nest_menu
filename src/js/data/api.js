// All reads and writes the screens perform against the in-browser store.
export const STOCK = { IN: 'in_stock', OUT: 'out_of_stock' };

export function createApi(store) {
  let profile = null;
  const actor = () => {
    if (!profile) throw new Error('Sign in again to continue.');
    return profile;
  };
  const logOp = (id, entry) => ({
    type: 'set',
    path: `activityLogs/${id}`,
    data: {
      restaurantId: null, itemId: null, itemName: '', oldValue: null, newValue: null, ...entry,
      userId: actor().uid, userName: actor().name, timestamp: store.serverTime(),
    },
  });
  const log = (entry) => logOp(store.newId('activityLogs'), entry);

  function itemFields(data) {
    return {
      categoryId: data.categoryId,
      name: data.name.trim(),
      description: (data.description || '').trim(),
      price: Number(data.price),
      imageUrl: data.imageUrl || '',
      foodType: data.foodType,
      stockStatus: data.stockStatus,
      isFeatured: !!data.isFeatured,
      isBestseller: !!data.isBestseller,
      isNewArrival: !!data.isNewArrival,
    };
  }

  return {
    store,
    setProfile: (p) => { profile = p; },

    // ---------- live reads ----------
    watchProfile: (uid, next, err) => store.watchDoc(`users/${uid}`, next, err),
    watchRestaurant: (rid, next, err) => store.watchDoc(`restaurants/${rid}`, next, err),
    watchRestaurants: (next, err) => store.watchQuery('restaurants', {}, next, err),
    watchCategories: (rid, next, err) =>
      store.watchQuery('categories', { where: [['restaurantId', rid]] },
        (rows) => next([...rows].sort((a, b) => a.displayOrder - b.displayOrder)), err),
    watchItems: (rid, next, err) =>
      store.watchQuery('menuItems', { where: [['restaurantId', rid]] },
        (rows) => next([...rows].sort((a, b) => a.name.localeCompare(b.name))), err),
    watchLogs: ({ restaurantId, action, limit = 100 }, next, err) => {
      const where = [];
      if (restaurantId) where.push(['restaurantId', restaurantId]);
      if (action) where.push(['action', action]);
      return store.watchQuery('activityLogs', { where, orderBy: ['timestamp', 'desc'], limit }, next, err);
    },
    watchManagers: (next, err) => store.watchQuery('users', { where: [['role', 'manager']] }, next, err),
    watchPlans: (next, err) => store.watchQuery('plans', {}, next, err),
    watchSubscriptions: (next, err) => store.watchQuery('subscriptions', {}, next, err),
    watchPlatform: (next, err) => store.watchDoc('platform/settings', next, err),
    countItems: () => store.count('menuItems'),

    // ---------- menu items (every write carries its log entry) ----------
    async saveItem(rid, existing, data) {
      const fields = itemFields(data);
      const id = existing?.id || store.newId('menuItems');
      const logId = store.newId('activityLogs');
      const stockChanged = existing && existing.stockStatus !== fields.stockStatus;
      const common = { ...fields, updatedAt: store.serverTime(), updatedBy: actor().uid, lastLogId: logId };
      await store.commit([
        existing
          ? { type: 'update', path: `menuItems/${id}`, data: common }
          : { type: 'set', path: `menuItems/${id}`, data: { ...common, restaurantId: rid, createdAt: store.serverTime() } },
        logOp(logId, {
          restaurantId: rid, itemId: id, itemName: fields.name,
          action: !existing ? 'item_create' : stockChanged ? 'stock_change' : 'item_update',
          oldValue: !existing ? null : stockChanged ? existing.stockStatus : existing.price,
          newValue: stockChanged ? fields.stockStatus : fields.price,
        }),
      ]);
      return id;
    },
    async setStock(item, stockStatus) {
      if (item.stockStatus === stockStatus) return;
      const logId = store.newId('activityLogs');
      await store.commit([
        { type: 'update', path: `menuItems/${item.id}`, data: { stockStatus, updatedAt: store.serverTime(), updatedBy: actor().uid, lastLogId: logId } },
        logOp(logId, { restaurantId: item.restaurantId, itemId: item.id, itemName: item.name, action: 'stock_change', oldValue: item.stockStatus, newValue: stockStatus }),
      ]);
    },
    async deleteItem(item) {
      await store.commit([
        { type: 'delete', path: `menuItems/${item.id}` },
        logOp(`del_${item.id}`, { restaurantId: item.restaurantId, itemId: item.id, itemName: item.name, action: 'item_delete', oldValue: item.price }),
      ]);
      if (item.imageUrl) await store.removeFile(item.imageUrl).catch(() => {});
    },

    // ---------- categories ----------
    async saveCategory(rid, existing, data) {
      const fields = {
        name: data.name.trim(),
        subtitle: (data.subtitle || '').trim(),
        layout: data.layout === 'grid' ? 'grid' : 'list',
        imageUrl: data.imageUrl || '',
        status: data.status || 'active',
      };
      const id = existing?.id || store.newId('categories');
      await store.commit([
        existing
          ? { type: 'update', path: `categories/${id}`, data: fields }
          : { type: 'set', path: `categories/${id}`, data: { ...fields, restaurantId: rid, displayOrder: data.displayOrder } },
        log({ restaurantId: rid, action: existing ? 'category_update' : 'category_create', itemName: fields.name }),
      ]);
      return id;
    },
    async deleteCategory(category) {
      const used = await store.getDocs('menuItems', [['restaurantId', category.restaurantId], ['categoryId', category.id]]);
      if (used.length) throw new Error(`Move or delete the ${used.length} item(s) in "${category.name}" first.`);
      await store.commit([
        { type: 'delete', path: `categories/${category.id}` },
        log({ restaurantId: category.restaurantId, action: 'category_delete', itemName: category.name }),
      ]);
      if (category.imageUrl) await store.removeFile(category.imageUrl).catch(() => {});
    },
    reorderCategories: (ordered) =>
      store.commit(ordered.map((c, i) => ({ type: 'update', path: `categories/${c.id}`, data: { displayOrder: i } }))),

    // ---------- restaurants ----------
    async createRestaurant(id, data) {
      await store.createIfAbsent(`restaurants/${id}`, {
        ...data, restaurantId: id, status: 'active', createdAt: store.serverTime(), updatedAt: store.serverTime(),
      });
      await store.commit([log({ restaurantId: id, action: 'restaurant_create', itemName: data.name })]);
    },
    updateRestaurant: (id, patch, action = 'restaurant_update') =>
      store.commit([
        { type: 'update', path: `restaurants/${id}`, data: { ...patch, updatedAt: store.serverTime() } },
        log({ restaurantId: id, action, itemName: patch.name || '', newValue: patch.status || null }),
      ]),
    saveMenuPhotos: (rid, menuPhotos) =>
      store.commit([
        { type: 'update', path: `restaurants/${rid}`, data: { menuPhotos, updatedAt: store.serverTime() } },
        log({ restaurantId: rid, action: 'photo_menu_update', itemName: 'Photo menu', newValue: menuPhotos.length }),
      ]),

    // ---------- platform (super admin) ----------
    savePlan: (existing, data) =>
      store.commit([
        { type: 'set', path: `plans/${existing?.id || store.newId('plans')}`, data },
        log({ action: 'plan_save', itemName: data.name }),
      ]),
    deletePlan: (plan) => store.commit([{ type: 'delete', path: `plans/${plan.id}` }, log({ action: 'plan_delete', itemName: plan.name })]),
    saveSubscription: (rid, data) =>
      store.commit([{ type: 'set', path: `subscriptions/${rid}`, data }, log({ restaurantId: rid, action: 'subscription_save' })]),
    savePlatform: (data) => store.commit([{ type: 'set', path: 'platform/settings', data }, log({ action: 'platform_update' })]),

    // Account and cascade operations run on the server (Vercel function).
    admin: (action, payload) => store.admin(action, payload),
  };
}
