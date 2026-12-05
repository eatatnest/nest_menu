// Security rules tests. Run with: npm run test:rules (needs Java and firebase-tools).
import { readFileSync } from 'node:fs';
import { describe, it, beforeAll, beforeEach, afterAll } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, writeBatch, collection, query, where, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';

let env;
const restaurant = (id, status = 'active') => ({
  restaurantId: id, name: id, status, address: '', phone: '', whatsapp: '', email: '', description: '', logoUrl: '',
  openingHours: {}, theme: {}, orderingEnabled: false,
});
const item = (rid) => ({
  restaurantId: rid, categoryId: `cat-${rid}`, name: 'Dosa', description: '', price: 90, imageUrl: '', foodType: 'veg',
  stockStatus: 'in_stock', isFeatured: false, isBestseller: false, isNewArrival: false, createdAt: new Date(),
  updatedAt: new Date(), updatedBy: 'seed', lastLogId: '',
});
const as = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

function stockChange(db, uid, rid, itemId, { withLog = true, oldValue = 'in_stock' } = {}) {
  const batch = writeBatch(db);
  const logId = `log-${Math.random().toString(36).slice(2)}`;
  batch.update(doc(db, 'menuItems', itemId), { stockStatus: 'out_of_stock', updatedAt: serverTimestamp(), updatedBy: uid, lastLogId: logId });
  if (withLog)
    batch.set(doc(db, 'activityLogs', logId), {
      restaurantId: rid, itemId, itemName: 'Dosa', action: 'stock_change', oldValue, newValue: 'out_of_stock',
      userId: uid, userName: uid, timestamp: serverTimestamp(),
    });
  return batch.commit();
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-menu',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const rid of ['aaa', 'bbb', 'off']) {
      await setDoc(doc(db, 'restaurants', rid), restaurant(rid, rid === 'off' ? 'inactive' : 'active'));
      await setDoc(doc(db, 'categories', `cat-${rid}`), { restaurantId: rid, name: 'Main', imageUrl: '', displayOrder: 0, status: 'active' });
      await setDoc(doc(db, 'menuItems', `item-${rid}`), item(rid));
    }
    const user = (uid, role, restaurantId, status = 'active') => setDoc(doc(db, 'users', uid), { uid, name: uid, role, restaurantId, status });
    await user('boss', 'super_admin', '');
    await user('mgrA', 'manager', 'aaa');
    await user('gone', 'manager', 'aaa', 'inactive');
  });
});
afterAll(() => env?.cleanup());

describe('customers', () => {
  it('read active menus only', async () => {
    await assertSucceeds(getDoc(doc(as(), 'restaurants', 'aaa')));
    await assertSucceeds(getDocs(query(collection(as(), 'menuItems'), where('restaurantId', '==', 'aaa'))));
    await assertFails(getDoc(doc(as(), 'restaurants', 'off')));
    await assertFails(getDocs(query(collection(as(), 'menuItems'), where('restaurantId', '==', 'off'))));
  });
  it('cannot write or read private data', async () => {
    await assertFails(updateDoc(doc(as(), 'menuItems', 'item-aaa'), { price: 1 }));
    await assertFails(getDoc(doc(as(), 'users', 'mgrA')));
  });
});

describe('managers', () => {
  it('change stock only together with a truthful log', async () => {
    await assertFails(stockChange(as('mgrA'), 'mgrA', 'aaa', 'item-aaa', { withLog: false }));
    await assertFails(stockChange(as('mgrA'), 'mgrA', 'aaa', 'item-aaa', { oldValue: 'out_of_stock' }));
    await assertSucceeds(stockChange(as('mgrA'), 'mgrA', 'aaa', 'item-aaa'));
  });
  it('cannot touch another restaurant', async () => {
    await assertFails(stockChange(as('mgrA'), 'mgrA', 'bbb', 'item-bbb'));
    await assertFails(updateDoc(doc(as('mgrA'), 'restaurants', 'bbb'), { name: 'x' }));
    await assertFails(getDocs(query(collection(as('mgrA'), 'activityLogs'), where('restaurantId', '==', 'bbb'))));
  });
  it('cannot change status, roles or platform settings', async () => {
    await assertSucceeds(updateDoc(doc(as('mgrA'), 'restaurants', 'aaa'), { name: 'New name' }));
    await assertFails(updateDoc(doc(as('mgrA'), 'restaurants', 'aaa'), { status: 'inactive' }));
    await assertFails(updateDoc(doc(as('mgrA'), 'users', 'mgrA'), { role: 'super_admin' }));
    await assertFails(setDoc(doc(as('mgrA'), 'platform', 'settings'), { maintenanceMode: true }));
  });
  it('lose access when deactivated', async () => {
    await assertFails(stockChange(as('gone'), 'gone', 'aaa', 'item-aaa'));
  });
});

describe('super admin', () => {
  it('manages every restaurant', async () => {
    await assertSucceeds(stockChange(as('boss'), 'boss', 'bbb', 'item-bbb'));
    await assertSucceeds(getDocs(collection(as('boss'), 'users')));
  });
});

describe('image uploads', () => {
  const upload = (uid, rid, type = 'image/jpeg') =>
    uploadBytes(ref(env.authenticatedContext(uid).storage(), `restaurants/${rid}/items/${Math.random()}.jpg`), new Uint8Array(100), { contentType: type });
  it('are limited to your own restaurant and to images', async () => {
    await assertSucceeds(upload('mgrA', 'aaa'));
    await assertFails(upload('mgrA', 'bbb'));
    await assertFails(upload('mgrA', 'aaa', 'text/html'));
  });
});
