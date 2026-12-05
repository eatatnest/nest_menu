// In-browser stand-in for Firebase. Data stays in this browser and syncs
// across its tabs. For trying the app only; it provides no security.
import { demoSeed } from './demoSeed.js';
import { runAdminAction } from '../../../server/adminActions.js';

const KEY = 'smart-menu-demo-v1';
const SESSION = 'smart-menu-demo-user';

export function createDemoStore({ storage = globalThis.localStorage, session = globalThis.sessionStorage } = {}) {
  const read = () => { try { return JSON.parse(storage.getItem(KEY)); } catch { return null; } };
  let state = read() || demoSeed();
  let sessionUid = session?.getItem(SESSION) || null;
  const watchers = new Set();
  const authWatchers = new Set();

  const notify = () => watchers.forEach((run) => run());
  const save = (next) => {
    try { storage.setItem(KEY, JSON.stringify(next)); } catch { throw new Error('Demo storage is full. Use a smaller photo.'); }
    state = next;
    notify();
  };
  globalThis.addEventListener?.('storage', (e) => {
    if (e.key === KEY) { state = read() || demoSeed(); notify(); }
  });

  const list = (col, { where = [], orderBy, limit } = {}) => {
    let rows = Object.entries(state.docs)
      .filter(([path]) => path.startsWith(`${col}/`))
      .map(([path, data]) => ({ id: path.slice(col.length + 1), ...data }))
      .filter((r) => where.every(([f, v]) => r[f] === v));
    if (orderBy) rows.sort((a, b) => (a[orderBy[0]] - b[orderBy[0]]) * (orderBy[1] === 'desc' ? -1 : 1));
    return limit ? rows.slice(0, limit) : rows;
  };
  const one = (path) => (state.docs[path] ? { id: path.split('/').pop(), ...state.docs[path] } : null);
  const watch = (produce, next, error) => {
    let last;
    const run = () => {
      try {
        const value = produce();
        const json = JSON.stringify(value);
        if (json !== last) { last = json; next(value); }
      } catch (e) { error?.(e); }
    };
    watchers.add(run);
    queueMicrotask(() => watchers.has(run) && run());
    return () => watchers.delete(run);
  };
  const newId = () => Math.random().toString(36).slice(2, 12);
  const apply = (draft, ops) => {
    for (const op of ops) {
      if (op.type === 'delete') delete draft.docs[op.path];
      else if (op.type === 'set') draft.docs[op.path] = op.data;
      else {
        if (!draft.docs[op.path]) throw new Error('This record no longer exists.');
        draft.docs[op.path] = { ...draft.docs[op.path], ...op.data };
      }
    }
  };
  const commit = async (ops) => {
    const draft = structuredClone(state);
    apply(draft, ops);
    save(draft);
  };
  const emitAuth = () => {
    const account = state.accounts[sessionUid];
    authWatchers.forEach((cb) => cb(account && !account.disabled ? { uid: sessionUid, email: account.email } : null));
  };
  const setSession = (uid) => {
    sessionUid = uid;
    if (uid) session?.setItem(SESSION, uid); else session?.removeItem(SESSION);
    emitAuth();
  };
  const patchAccount = async (uid, patch) => {
    const draft = structuredClone(state);
    draft.accounts[uid] = { ...draft.accounts[uid], ...patch };
    save(draft);
  };

  const deps = {
    newId, serverTime: () => Date.now(), getDoc: async (p) => one(p), getDocs: async (c, where) => list(c, { where }), commit,
    createAuthUser: async ({ email, password }) => {
      const lower = email.toLowerCase();
      if (Object.values(state.accounts).some((a) => a.email === lower)) throw new Error('An account with this email already exists.');
      const uid = newId();
      await patchAccount(uid, { email: lower, password });
      return uid;
    },
    updateAuthUser: (uid, { password, disabled }) =>
      patchAccount(uid, { ...(password !== undefined && { password }), ...(disabled !== undefined && { disabled }) }),
    deleteAuthUser: async (uid) => { const d = structuredClone(state); delete d.accounts[uid]; save(d); },
    revokeSessions: async () => {},
    deleteFiles: async () => {},
  };

  return {
    demo: true,
    newId,
    serverTime: () => Date.now(),
    watchDoc: (path, next, error) => watch(() => one(path), next, error),
    watchQuery: (col, options, next, error) => watch(() => list(col, options), next, error),
    getDocs: async (col, where) => list(col, { where }),
    count: async (col) => list(col).length,
    commit,
    createIfAbsent: async (path, data) => {
      if (state.docs[path]) throw new Error('That menu address is already taken.');
      await commit([{ type: 'set', path, data }]);
    },
    upload: (_path, blob) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      }),
    removeFile: async () => {},
    onUser: (cb) => { authWatchers.add(cb); queueMicrotask(emitAuth); return () => authWatchers.delete(cb); },
    signIn: async (email, password) => {
      const found = Object.entries(state.accounts).find(([, a]) => a.email === email.trim().toLowerCase() && a.password === password);
      if (!found || found[1].disabled) throw new Error('Email or password is incorrect.');
      setSession(found[0]);
    },
    signOut: async () => setSession(null),
    resetEmail: async () => { throw new Error('Reset emails are not sent in demo mode.'); },
    admin: (action, payload) => runAdminAction(deps, sessionUid, action, payload),
  };
}
