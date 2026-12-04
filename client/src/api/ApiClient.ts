// The REAL Api: talks to your teammate's Express server. Singleton (see 2b UML).
// Routes marked DONE exist on the server now. The rest are my guesses (TODO):
// fix each URL to match the server as your teammate adds the route.
import type { Api } from './Api';
import { ApiError } from './ApiError';
import type { ErrorBody } from '@wolfiehood/shared';
import type {
  AccountChanges, CommentDTO, CommentTarget, InvestorDTO, InvestorProfileDTO, InvestorQuery, ListDTO,
  ListQuery, ListSave, MarketOverviewDTO, Page, PortfolioDTO, Rating, Side, StockDTO, StockQuery,
  TradeDTO, TrendingDTO, UserDTO,
} from '../types';

function qs(params: object): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export class ApiClient implements Api {
  private static instance: ApiClient | null = null;
  static get(): ApiClient { return (ApiClient.instance ??= new ApiClient()); }
  private constructor() {}

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    const res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',                                   // send the httpOnly JWT cookie
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    if (!res.ok) {
      let msg = res.statusText, field: string | undefined;
      try { const j = (await res.json()) as Partial<ErrorBody> & { field?: string }; msg = j.error ?? msg; field = j.field; } catch { /* no JSON body */ }
      throw new ApiError(res.status, msg, field);
    }
    return res.status === 204 ? (undefined as T) : (res.json() as Promise<T>);
  }
  private targetPath(t: CommentTarget) { return t.kind === 'stock' ? `/stocks/${t.symbol}/comments` : `/lists/${t.id}/comments`; }

  // accounts
  // DONE: POST /api/auth/register (multipart: email, username, password, avatar?) → 201 UserDTO
  register(email: string, username: string, password: string, avatar?: File) {
    const f = new FormData(); f.set('email', email); f.set('username', username); f.set('password', password);
    if (avatar) f.set('avatar', avatar);
    return this.request<UserDTO>('POST', '/auth/register', f);
  }
  // DONE: POST /api/auth/login { email, password } → UserDTO + sets the cookie
  login(email: string, password: string) { return this.request<UserDTO>('POST', '/auth/login', { email, password }); }
  // DONE: POST /api/auth/logout → 204
  logout() { return this.request<void>('POST', '/auth/logout'); }
  // DONE: GET /api/users/me → UserDTO, or 401 when not logged in (we turn that into null)
  async getMe() {
    try { return await this.request<UserDTO>('GET', '/users/me'); }
    catch (e) { if (e instanceof ApiError && e.isUnauthorized()) return null; throw e; }
  }
  updateAccount(ch: AccountChanges) {
    const f = new FormData();
    for (const [k, v] of Object.entries(ch)) if (v !== undefined) f.set(k, v instanceof File ? v : String(v));
    return this.request<UserDTO>('PUT', '/users/me', f);   // TODO: not on the server yet
  }

  // markets
  getMarketOverview() { return this.request<MarketOverviewDTO>('GET', '/markets/overview'); }
  findStocks(q: StockQuery) { return this.request<Page<StockDTO>>('GET', `/stocks${qs(q)}`); }
  getStock(symbol: string) { return this.request<StockDTO>('GET', `/stocks/${encodeURIComponent(symbol)}`); }
  getTrending() { return this.request<TrendingDTO[]>('GET', '/trending'); }

  // portfolio
  getPortfolio(tradePage = 1) { return this.request<PortfolioDTO>('GET', `/portfolio${qs({ tradePage })}`); }
  trade(symbol: string, side: Side, shares: number) { return this.request<TradeDTO>('POST', '/portfolio/trades', { symbol, side, shares }); }
  startOver() { return this.request<void>('POST', '/portfolio/start-over'); }

  // lists
  findLists(q: ListQuery) { return this.request<Page<ListDTO>>('GET', `/lists${qs(q)}`); }
  getList(id: string) { return this.request<ListDTO>('GET', `/lists/${id}`); }
  getMyDrafts() { return this.request<ListDTO[]>('GET', '/lists/drafts'); }
  createDraft() { return this.request<ListDTO>('POST', '/lists'); }
  saveList(id: string, draft: ListSave, publish: boolean) { return this.request<ListDTO>('PUT', `/lists/${id}`, { ...draft, publish }); }
  copyList(id: string) { return this.request<ListDTO>('POST', `/lists/${id}/copy`); }
  deleteList(id: string) { return this.request<void>('DELETE', `/lists/${id}`); }
  addToDraft(draftId: string | 'new', symbol: string, rating: Rating) { return this.request<ListDTO>('POST', `/lists/${draftId}/items`, { symbol, rating }); }
  toggleListLike(id: string) { return this.request<{ liked: boolean; likeCount: number }>('POST', `/lists/${id}/like`); }

  // comments
  getComments(t: CommentTarget, sort: 'newest' | 'liked', page = 1) { return this.request<Page<CommentDTO>>('GET', `${this.targetPath(t)}${qs({ sort, page })}`); }
  postComment(t: CommentTarget, text: string, parentId?: string) { return this.request<CommentDTO>('POST', this.targetPath(t), { text, parentId }); }
  editComment(id: string, text: string) { return this.request<CommentDTO>('PATCH', `/comments/${id}`, { text }); }
  deleteComment(id: string) { return this.request<void>('DELETE', `/comments/${id}`); }
  toggleCommentLike(id: string) { return this.request<{ liked: boolean; likeCount: number }>('POST', `/comments/${id}/like`); }

  // investors
  findInvestors(q: InvestorQuery) { return this.request<Page<InvestorDTO>>('GET', `/investors${qs(q)}`); }
  getInvestor(id: string, listPage = 1) { return this.request<InvestorProfileDTO>('GET', `/investors/${id}${qs({ listPage })}`); }
}