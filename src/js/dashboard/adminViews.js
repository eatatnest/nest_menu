import { h, mount } from '../ui/dom.js';
import { empty, formDialog, confirmDialog, badge, run, toast, buildForm, failed } from '../ui/components.js';
import { withImage } from '../ui/image.js';
import { live, pageHead, stats, table } from './shell.js';
import { restaurantFields, restaurantData } from './restaurantViews.js';
import { money, dateTime, slugify } from '../lib/format.js';
import * as v from '../lib/validate.js';

const statusBadge = (s) => badge(s === 'active' ? 'Active' : 'Inactive', s === 'active' ? 'veg' : 'nonveg');
const button = (label, onClick, extra = '') => h('button', { class: `btn ghost ${extra}`, type: 'button', onClick }, label);

export function overview(el, ctx) {
  const { api } = ctx;
  const body = h('div');
  mount(el, pageHead('Platform overview'), body);
  let itemCount = '…';
  let latest;
  const draw = () => {
    const { restaurants, managers } = latest;
    const active = restaurants.filter((r) => r.status === 'active').length;
    const recent = [...restaurants].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
    mount(body,
      stats([['Restaurants', restaurants.length], ['Active', active], ['Inactive', restaurants.length - active], ['Managers', managers.length], ['Menu items', itemCount]]),
      h('h2', {}, 'Recently registered'),
      recent.length
        ? table(['Restaurant', 'Status', 'Registered'], recent.map((r) => [h('a', { href: `#/r/${r.id}` }, r.name), statusBadge(r.status), dateTime(r.createdAt)]))
        : empty('No restaurants yet', 'Create the first one.', h('a', { class: 'btn', href: '#/restaurants' }, 'Go to restaurants')));
  };
  api.countItems().then((n) => { itemCount = n; if (latest) draw(); }).catch(() => { itemCount = '—'; if (latest) draw(); });
  live(ctx, body, { restaurants: api.watchRestaurants, managers: api.watchManagers }, (d) => { latest = d; draw(); });
}

export function restaurants(el, ctx) {
  const { api } = ctx;
  let current = { restaurants: [], managers: [], plans: [], subscriptions: [] };

  const create = () => {
    const fields = restaurantFields();
    fields.splice(1, 0, { name: 'slug', label: 'Menu address (the part after /m/)', hint: 'Permanent. Left empty, it is made from the name.', validate: (x, all) => v.slug(x.trim() || slugify(all.name)), wide: true });
    formDialog('Create restaurant', fields, {
      success: 'Restaurant created',
      onSubmit: async (values) => {
        const id = values.slug.trim() || slugify(values.name);
        // The record is created first so a taken address fails before any upload.
        await api.createRestaurant(id, restaurantData(values, ''));
        if (values.logo.file) await withImage(api, id, 'logo', values.logo, '', (logoUrl) => api.updateRestaurant(id, { ...restaurantData(values, logoUrl) }), 400)
          .catch(() => toast('Restaurant created, but the logo did not upload. Add it from Edit.', 'error'));
      },
    });
  };
  const edit = (r) =>
    formDialog('Edit restaurant', restaurantFields(r), {
      success: 'Restaurant updated',
      onSubmit: (values) => withImage(api, r.id, 'logo', values.logo, r.logoUrl, (logoUrl) => api.updateRestaurant(r.id, restaurantData(values, logoUrl)), 400),
    });
  const subscription = (r, sub) => {
    if (!current.plans.length) return toast('Create a subscription plan first.', 'error');
    formDialog(`Subscription: ${r.name}`, [
      { name: 'planId', label: 'Plan', type: 'select', value: sub?.planId || current.plans[0].id, options: current.plans.map((p) => [p.id, `${p.name}, ${money(p.price)} a month`]), wide: true },
      { name: 'status', label: 'Status', type: 'select', value: sub?.status || 'active', options: [['trial', 'Trial'], ['active', 'Active'], ['expired', 'Expired']] },
      { name: 'renewsOn', label: 'Renews on', type: 'date', value: sub?.renewsOn, validate: v.required('a date') },
    ], { success: 'Subscription saved', onSubmit: (values) => api.saveSubscription(r.id, values) });
  };

  const list = h('div');
  mount(el, pageHead('Restaurants', h('button', { class: 'btn', type: 'button', onClick: create }, 'Create restaurant')), list);
  live(ctx, list, { restaurants: api.watchRestaurants, managers: api.watchManagers, plans: api.watchPlans, subscriptions: api.watchSubscriptions }, (d) => {
    current = d;
    if (!d.restaurants.length) return mount(list, empty('No restaurants yet', 'Create one, then assign a manager to it.'));
    mount(list, table(['Restaurant', 'Managers', 'Plan', 'Status', 'Actions'], [...d.restaurants].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
      const sub = d.subscriptions.find((s) => s.id === r.id);
      const plan = d.plans.find((p) => p.id === sub?.planId);
      const active = r.status === 'active';
      return [
        h('div', {}, h('a', { href: `#/r/${r.id}` }, h('strong', {}, r.name)), h('div', { class: 'hint' }, `/m/${r.id}`)),
        d.managers.filter((m) => m.restaurantId === r.id).map((m) => m.name).join(', ') || 'None',
        plan ? `${plan.name} (${sub.status})` : 'None',
        statusBadge(r.status),
        h('div', { class: 'row-actions' },
          h('a', { class: 'btn ghost', href: `#/r/${r.id}/items` }, 'Manage menu'),
          h('a', { class: 'btn ghost', href: `/m/${r.id}`, target: '_blank' }, 'View'),
          h('a', { class: 'btn ghost', href: `#/logs/${r.id}` }, 'Activity'),
          button('Edit', () => edit(r)),
          button('Plan', () => subscription(r, sub)),
          button(active ? 'Deactivate' : 'Activate', () => run(() => api.updateRestaurant(r.id, { status: active ? 'inactive' : 'active' }, 'restaurant_status'), active ? 'Restaurant deactivated' : 'Restaurant activated')),
          button('Delete', () => confirmDialog('Delete restaurant', `Permanently delete "${r.name}" with its menu, categories and photos? To only hide it, use Deactivate.`, 'Delete restaurant', () => api.admin('deleteRestaurant', { restaurantId: r.id }), 'Restaurant deleted'), 'danger-text')),
      ];
    })));
  });
}

export function managers(el, ctx) {
  const { api } = ctx;
  let current = { managers: [], restaurants: [] };
  const options = () => [['', 'Not assigned'], ...current.restaurants.map((r) => [r.id, r.name])];
  const create = () =>
    formDialog('Create manager', [
      { name: 'name', label: 'Name', validate: v.required('a name'), wide: true },
      { name: 'email', label: 'Email', type: 'email', validate: v.email, wide: true },
      { name: 'password', label: 'Temporary password', type: 'password', validate: v.password, hint: 'At least 8 characters. Share it privately.', wide: true },
      { name: 'restaurantId', label: 'Restaurant', type: 'select', value: '', options: options(), wide: true },
    ], { submitLabel: 'Create manager', success: 'Manager created', onSubmit: (values) => api.admin('createManager', values) });
  const edit = (m) =>
    formDialog('Edit manager', [
      { name: 'name', label: 'Name', value: m.name, validate: v.required('a name'), wide: true },
      { name: 'restaurantId', label: 'Restaurant', type: 'select', value: m.restaurantId, options: options(), wide: true },
      { name: 'status', label: 'Account', type: 'select', value: m.status, options: [['active', 'Active'], ['inactive', 'Deactivated']], wide: true },
    ], { success: 'Manager updated', onSubmit: (values) => api.admin('updateManager', { uid: m.id, ...values }) });
  const reset = (m) =>
    formDialog(`Reset password: ${m.name}`, [{ name: 'password', label: 'New password', type: 'password', validate: v.password, wide: true }],
      { submitLabel: 'Set password', success: 'Password changed', onSubmit: ({ password }) => api.admin('resetPassword', { uid: m.id, password }) });
  const activity = h('div');
  const list = h('div');
  mount(el, pageHead('Managers', h('button', { class: 'btn', type: 'button', onClick: create }, 'Create manager')), list, activity);
  let stopActivity;
  ctx.onCleanup(() => stopActivity?.());
  const showActivity = (m) => {
    stopActivity?.();
    stopActivity = api.watchLogs({ limit: 300 }, (logs) => {
      const mine = logs.filter((l) => l.userId === m.id);
      mount(activity, h('h2', {}, `Activity: ${m.name}`), mine.length ? logTable(mine, current.restaurants) : empty('No recent activity'));
    }, (e) => mount(activity, failed(e)));
    activity.scrollIntoView({ behavior: 'smooth' });
  };
  live(ctx, list, { managers: api.watchManagers, restaurants: api.watchRestaurants }, (d) => {
    current = d;
    if (!d.managers.length) return mount(list, empty('No managers yet', 'Create an account and assign it to a restaurant.'));
    mount(list, table(['Manager', 'Restaurant', 'Status', 'Actions'], d.managers.map((m) => [
      h('div', {}, h('strong', {}, m.name), h('div', { class: 'hint' }, m.email)),
      d.restaurants.find((r) => r.id === m.restaurantId)?.name || 'Not assigned',
      statusBadge(m.status),
      h('div', { class: 'row-actions' }, button('Edit', () => edit(m)), button('Reset password', () => reset(m)), button('Activity', () => showActivity(m))),
    ])));
  });
}

const ACTIONS = {
  item_create: 'Added item', item_update: 'Edited item', item_delete: 'Deleted item', stock_change: 'Changed stock',
  category_create: 'Added category', category_update: 'Edited category', category_delete: 'Deleted category',
  restaurant_create: 'Created restaurant', restaurant_update: 'Edited restaurant', restaurant_status: 'Changed restaurant status', restaurant_delete: 'Deleted restaurant',
  manager_create: 'Created manager', manager_update: 'Edited manager', manager_password_reset: 'Reset manager password',
  plan_save: 'Saved plan', plan_delete: 'Deleted plan', subscription_save: 'Saved subscription', platform_update: 'Changed platform settings',
};
const logTable = (logs, restaurantList) =>
  table(['Date and time', 'Who', 'Action', 'Subject', 'Restaurant'], logs.map((l) => [
    dateTime(l.timestamp), l.userName, ACTIONS[l.action] || l.action, l.itemName || '—',
    restaurantList.find((r) => r.id === l.restaurantId)?.name || l.restaurantId || 'Platform',
  ]));

export function logs(el, ctx, restaurantId) {
  const { api } = ctx;
  const body = h('div');
  mount(el, pageHead(restaurantId ? 'Menu activity' : 'System activity', restaurantId && h('a', { class: 'btn ghost', href: '#/logs' }, 'Show all')), body);
  live(ctx, body, { logs: (n, e) => api.watchLogs({ restaurantId, limit: 200 }, n, e), restaurants: api.watchRestaurants }, (d) =>
    mount(body, d.logs.length ? logTable(d.logs, d.restaurants) : empty('No activity yet')));
}

export function plans(el, ctx) {
  const { api } = ctx;
  const edit = (p) =>
    formDialog(p ? 'Edit plan' : 'Add plan', [
      { name: 'name', label: 'Plan name', value: p?.name, validate: v.required('a plan name', 40), wide: true },
      { name: 'price', label: 'Price per month (₹)', value: p?.price, inputmode: 'decimal', validate: v.price },
      { name: 'itemLimit', label: 'Menu item limit', value: p?.itemLimit ?? 100, inputmode: 'numeric', validate: v.wholeNumber },
      { name: 'description', label: 'Description', value: p?.description, validate: v.maxLen(200), wide: true },
    ], {
      success: 'Plan saved',
      onSubmit: (x) => api.savePlan(p, { name: x.name.trim(), price: Number(x.price), itemLimit: Number(x.itemLimit), description: x.description.trim() }),
    });
  const list = h('div');
  mount(el, pageHead('Subscription plans', h('button', { class: 'btn', type: 'button', onClick: () => edit() }, 'Add plan')),
    h('p', { class: 'hint' }, 'Plans are records for tracking. Payments are not collected, and item limits are not enforced.'), list);
  live(ctx, list, { plans: api.watchPlans, subscriptions: api.watchSubscriptions }, (d) => {
    if (!d.plans.length) return mount(list, empty('No plans yet'));
    mount(list, table(['Plan', 'Price', 'Item limit', 'Restaurants', 'Actions'], d.plans.map((p) => {
      const used = d.subscriptions.filter((s) => s.planId === p.id).length;
      return [
        h('div', {}, h('strong', {}, p.name), h('div', { class: 'hint' }, p.description)), `${money(p.price)} a month`, p.itemLimit, used,
        h('div', { class: 'row-actions' }, button('Edit', () => edit(p)),
          button('Delete', () => (used ? toast('Move its restaurants to another plan first.', 'error') : confirmDialog('Delete plan', `Delete "${p.name}"?`, 'Delete plan', () => api.deletePlan(p), 'Plan deleted')), 'danger-text')),
      ];
    })));
  });
}

export function platform(el, ctx) {
  const { api } = ctx;
  const body = h('div');
  mount(el, pageHead('Platform settings'), body);
  let built = false;
  ctx.onCleanup(api.watchPlatform((s) => {
    if (built) return;
    built = true;
    const { form } = buildForm([
      { name: 'platformName', label: 'Platform name', value: s?.platformName || 'Smart Menu', validate: v.required('a name', 60), wide: true },
      { name: 'supportEmail', label: 'Support email', value: s?.supportEmail, validate: v.optionalEmail, wide: true },
      { name: 'announcement', label: 'Announcement shown on every menu', value: s?.announcement, validate: v.maxLen(200), wide: true },
      { name: 'maintenanceMode', label: 'Maintenance mode (hides all customer menus)', type: 'checkbox', value: s?.maintenanceMode, wide: true },
    ], {
      submitLabel: 'Save settings',
      onSubmit: async (x) => {
        await api.savePlatform({ platformName: x.platformName.trim(), supportEmail: x.supportEmail.trim(), announcement: x.announcement.trim(), maintenanceMode: x.maintenanceMode });
        toast('Settings saved');
      },
    });
    mount(body, h('div', { class: 'panel' }, form));
  }, (e) => mount(body, failed(e))));
}
