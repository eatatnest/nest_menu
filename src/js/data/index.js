import { createApi } from './api.js';

const env = import.meta.env;
export const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  appId: env.VITE_FIREBASE_APP_ID,
};

let promise;
/** Demo mode is opt-in, so a misconfigured production build never falls back to it. */
export function getApi() {
  promise ??= (async () => {
    if (env.VITE_DEMO === 'true') return createApi((await import('./demoStore.js')).createDemoStore());
    if (Object.values(config).some((v) => !v))
      throw new Error('Firebase is not configured. Add the VITE_FIREBASE_* variables, or run "npm run demo".');
    return createApi((await import('./firebaseStore.js')).createFirebaseStore(config));
  })();
  return promise;
}
