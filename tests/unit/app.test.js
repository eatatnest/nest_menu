import { describe, it, expect } from 'vitest';
import { createDemoStore } from '../../src/js/data/demoStore.js';
import { createApi } from '../../src/js/data/api.js';
import { openStatus, defaultHours, slugify, waNumber } from '../../src/js/lib/format.js';
import { price, slug } from '../../src/js/lib/validate.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
async function signedIn(email) {
  const store = createDemoStore({ storage: memory(), session: memory() });
  const api = createApi(store);
  await store.signIn(email, 'demo1234');
  const uid = email.startsWith('admin') ? 'demo-admin' : 'demo-manager';
  api.setProfile({ uid, name: 'Tester' });
  return { api, store };
}
const logs = (store) => store.getDocs('activityLogs', []);

describe('formatting and validation', () => {
  it('computes open status in India time, including past midnight', () => {
    const hours = defaultHours();
    expect(openStatus(hours, new Date('2026-12-05T06:00:00Z')).open).toBe(true); // 11:30 IST
    expect(openStatus(hours, new Date('2026-12-05T01:00:00Z'))).toMatchObject({ open: false, opensAt: '09:00' });
    hours.fri = { open: '18:00', close: '02:00', closed: false };
    expect(openStatus(hours, new Date('2026-12-04T19:30:00Z'))).toMatchObject({ open: true, until: '02:00' }); // Sat 01:00 IST
  });
  it('validates prices and addresses', () => {
    expect(price('180.50')).toBe('');
    for (const bad of ['0', '-5', 'abc', '1.234', '100001']) expect(price(bad)).not.toBe('');
    expect(slug(slugify('Sea Breeze Café!'))).toBe('');
    expect(waNumber('98765 43210')).toBe('919876543210');
  });
});

describe('data operations', () => {
  it('records who changed stock, from what, to what', async () => {
    const { api, store } = await signedIn('manager@demo.test');
    const [item] = await store.getDocs('menuItems', [['name', 'Dal Makhani']]);
    await api.setStock(item, 'out_of_stock');
    expect(await logs(store)).toMatchObject([{ action: 'stock_change', oldValue: 'in_stock', newValue: 'out_of_stock', userName: 'Tester' }]);
  });
  it('does not allow deleting a category that still has items', async () => {
    const { api, store } = await signedIn('manager@demo.test');
    const [category] = await store.getDocs('categories', [['name', 'Starters']]);
    await expect(api.deleteCategory(category)).rejects.toThrow('Move or delete');
  });
  it('refuses a duplicate menu address', async () => {
    const { api } = await signedIn('admin@demo.test');
    await expect(api.createRestaurant('spice-garden', { name: 'Copy' })).rejects.toThrow('already taken');
  });
  it('saves category subtitle and layout options', async () => {
    const { api, store } = await signedIn('manager@demo.test');
    const id = await api.saveCategory('spice-garden', null, { name: 'Smoothies', subtitle: 'Cold & fresh', layout: 'grid', displayOrder: 5 });
    const [saved] = await store.getDocs('categories', [['name', 'Smoothies']]);
    expect(saved).toMatchObject({ id, subtitle: 'Cold & fresh', layout: 'grid' });
  });
  it('saves photo menu pages and logs the update', async () => {
    const { api, store } = await signedIn('manager@demo.test');
    const pages = [{ id: 'p1', title: 'Main Menu', imageUrl: 'data:image/jpeg;base64,abc', createdAt: 1 }];
    await api.saveMenuPhotos('spice-garden', pages);
    const [restaurant] = await store.getDocs('restaurants', [['restaurantId', 'spice-garden']]);
    expect(restaurant.menuPhotos).toEqual(pages);
    expect(await logs(store)).toMatchObject([{ action: 'photo_menu_update', newValue: 1, userName: 'Tester' }]);
  });
});

describe('server admin actions', () => {
  const input = { name: 'Meera', email: 'meera@demo.test', password: 'password123', restaurantId: 'chai-corner' };
  it('rejects managers', async () => {
    const { api } = await signedIn('manager@demo.test');
    await expect(api.admin('createManager', input)).rejects.toMatchObject({ status: 403 });
  });
  it('creates, validates and rejects duplicates', async () => {
    const { api, store } = await signedIn('admin@demo.test');
    await expect(api.admin('createManager', { ...input, password: 'short' })).rejects.toMatchObject({ status: 400 });
    await expect(api.admin('createManager', { ...input, restaurantId: 'nope' })).rejects.toThrow('does not exist');
    const { uid } = await api.admin('createManager', input);
    expect((await store.getDocs('users', [['uid', uid]]))[0]).toMatchObject({ role: 'manager', restaurantId: 'chai-corner' });
    await expect(api.admin('createManager', input)).rejects.toThrow('already exists');
  });
  it('cannot be used to change a super admin', async () => {
    const { api } = await signedIn('admin@demo.test');
    await expect(api.admin('resetPassword', { uid: 'demo-admin', password: 'password123' })).rejects.toMatchObject({ status: 404 });
  });
  it('deletes a restaurant with its data and unassigns managers', async () => {
    const { api, store } = await signedIn('admin@demo.test');
    await api.admin('deleteRestaurant', { restaurantId: 'spice-garden' });
    expect(await store.getDocs('menuItems', [['restaurantId', 'spice-garden']])).toHaveLength(0);
    expect(await store.getDocs('categories', [['restaurantId', 'spice-garden']])).toHaveLength(0);
    expect((await store.getDocs('users', [['uid', 'demo-manager']]))[0].restaurantId).toBe('');
    expect(await store.getDocs('restaurants', [['restaurantId', 'spice-garden']])).toHaveLength(0);
  });
});
