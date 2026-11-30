// The ONE place that decides fake vs real. Set VITE_USE_MOCK in client/.env.development (or .env.local)
//   VITE_USE_MOCK=true   → MockApi (no backend needed)
//   VITE_USE_MOCK=false  → ApiClient (talks to the Express server on :4000 through Vite's /api proxy)
import type { Api } from './Api';
import { ApiClient } from './ApiClient';
import { MockApi } from './MockApi';

export const api: Api = import.meta.env.VITE_USE_MOCK === 'true' ? new MockApi() : ApiClient.get();
export { ApiError } from './ApiError';
export type { Api } from './Api';