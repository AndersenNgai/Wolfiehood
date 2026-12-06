
import type { Api } from './Api';
import { ApiClient } from './ApiClient';
import { MockApi } from './MockApi';

export const api: Api = import.meta.env.VITE_USE_MOCK === 'true' ? new MockApi() : ApiClient.get();
export { ApiError } from './ApiError';
export type { Api } from './Api';