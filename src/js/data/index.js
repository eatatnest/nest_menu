import { createApi } from './api.js';
import { createDemoStore } from './demoStore.js';

let promise;
export function getApi() {
  promise ??= Promise.resolve(createApi(createDemoStore()));
  return promise;
}
