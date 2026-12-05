import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

export function admin() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set.');
    initializeApp({ credential: cert(JSON.parse(raw)), storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET });
  }
  return { auth: getAuth(), db: getFirestore(), storage: getStorage() };
}

export function adminDeps() {
  const { auth, db, storage } = admin();
  return {
    newId: (col) => db.collection(col).doc().id,
    serverTime: () => FieldValue.serverTimestamp(),
    getDoc: async (path) => {
      const snap = await db.doc(path).get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    },
    getDocs: async (col, where) => {
      let q = db.collection(col);
      for (const [f, value] of where) q = q.where(f, '==', value);
      return (await q.get()).docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    commit: async (ops) => {
      const batch = db.batch();
      for (const op of ops) {
        const ref = db.doc(op.path);
        if (op.type === 'delete') batch.delete(ref);
        else batch[op.type](ref, op.data);
      }
      await batch.commit();
    },
    createAuthUser: async ({ email, password, name }) => (await auth.createUser({ email, password, displayName: name })).uid,
    updateAuthUser: (uid, { name, password, disabled }) =>
      auth.updateUser(uid, {
        ...(name !== undefined && { displayName: name }),
        ...(password !== undefined && { password }),
        ...(disabled !== undefined && { disabled }),
      }),
    deleteAuthUser: (uid) => auth.deleteUser(uid),
    revokeSessions: (uid) => auth.revokeRefreshTokens(uid),
    deleteFiles: (prefix) => storage.bucket().deleteFiles({ prefix }),
  };
}
