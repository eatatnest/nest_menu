import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import {
  getFirestore, doc, collection, query, where, orderBy, limit, onSnapshot, getDocs, getCountFromServer,
  writeBatch, runTransaction, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

const plain = (value) => {
  if (value instanceof Timestamp) return value.toMillis();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  return value;
};
const row = (snap) => ({ id: snap.id, ...plain(snap.data({ serverTimestamps: 'estimate' })) });

export function createFirebaseStore(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);

  const build = (col, { where: filters = [], orderBy: order, limit: max } = {}) =>
    query(
      collection(db, col),
      ...filters.map(([f, v]) => where(f, '==', v)),
      ...(order ? [orderBy(order[0], order[1])] : []),
      ...(max ? [limit(max)] : []),
    );

  return {
    demo: false,
    newId: (col) => doc(collection(db, col)).id,
    serverTime: () => serverTimestamp(),
    watchDoc: (path, next, error) => onSnapshot(doc(db, path), (s) => next(s.exists() ? row(s) : null), error),
    watchQuery: (col, options, next, error) => onSnapshot(build(col, options), (s) => next(s.docs.map(row)), error),
    getDocs: async (col, filters) => (await getDocs(build(col, { where: filters }))).docs.map(row),
    count: async (col) => (await getCountFromServer(collection(db, col))).data().count,
    commit: async (ops) => {
      const batch = writeBatch(db);
      for (const op of ops) {
        const target = doc(db, op.path);
        if (op.type === 'delete') batch.delete(target);
        else batch[op.type](target, op.data);
      }
      await batch.commit();
    },
    createIfAbsent: (path, data) =>
      runTransaction(db, async (tx) => {
        const target = doc(db, path);
        if ((await tx.get(target)).exists()) throw new Error('That menu address is already taken.');
        tx.set(target, data);
      }),
    upload: async (path, blob) => {
      const target = ref(storage, path);
      await uploadBytes(target, blob, { contentType: blob.type, cacheControl: 'public,max-age=31536000' });
      return getDownloadURL(target);
    },
    removeFile: (url) => deleteObject(ref(storage, url)),

    onUser: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
    signOut: () => signOut(auth),
    resetEmail: (email) => sendPasswordResetEmail(auth, email),
    admin: async (action, payload) => {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action, payload }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
      return body;
    },
  };
}
