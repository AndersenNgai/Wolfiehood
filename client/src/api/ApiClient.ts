import type { Api } from './Api';
import { ApiError } from './ApiError';
import type {
  AccountChanges, CommentDTO, CommentSort, CommentTarget, CommentsDTO, ErrorBody, FindStocksDTO, InvestorProfileDTO,
  InvestorQuery, InvestorsDTO, LikeResponseDTO, ListDetailsDTO, ListQuery, ListsDTO, ListSummaryDTO, ListUpdate, MarketOverviewDTO,
  PortfolioDTO, ResearchStockDTO, StockQuery, TradeAction, TradesDTO, TradeTransactionDTO, TrendingStocksDTO, UserDTO,
} from '../types';

function qs(params: object): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

const enc = encodeURIComponent;

export class ApiClient implements Api {
  private static instance: ApiClient | null = null;
  static get(): ApiClient { return (ApiClient.instance ??= new ApiClient()); }
  private constructor() {}

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    const res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',   
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    if (!res.ok) {
      let msg = res.statusText;
      try { const j = (await res.json()) as Partial<ErrorBody>; msg = j.error ?? msg; } catch { /* no JSON body */ }
      throw new ApiError(res.status, msg);
    }
    return res.status === 204 ? (undefined as T) : (res.json() as Promise<T>);
  }

  // ---------- accounts ----------
  register(email: string, username: string, password: string, avatar?: File) {
    const f = new FormData(); f.set('email', email); f.set('username', username); f.set('password', password);
    if (avatar) f.set('avatar', avatar);
    return this.request<UserDTO>('POST', '/auth/register', f);
  }
  login(email: string, password: string) { return this.request<UserDTO>('POST', '/auth/login', { email, password }); }
  logout() { return this.request<void>('POST', '/auth/logout'); }
  async getMe() {
    try { return await this.request<UserDTO>('GET', '/users/me'); }
    catch (e) { if (e instanceof ApiError && e.isUnauthorized()) return null; throw e; }   // 401 = nobody logged in
  }
  updateAccount(ch: AccountChanges) {
    const f = new FormData();
    for (const [k, v] of Object.entries(ch)) if (v !== undefined) f.set(k, v instanceof File ? v : String(v));
    return this.request<UserDTO>('PUT', '/users/me', f);
  }

  // ---------- markets & stocks ----------
  getMarketOverview() { return this.request<MarketOverviewDTO>('GET', '/market'); }
  findStocks(q: StockQuery) { return this.request<FindStocksDTO>('GET', `/stocks${qs(q)}`); }
  getStock(symbol: string) { return this.request<ResearchStockDTO>('GET', `/stocks/${enc(symbol)}`); }
  getTrending() { return this.request<TrendingStocksDTO>('GET', '/trending'); }

  // ---------- portfolio & trading ----------
  getPortfolio() { return this.request<PortfolioDTO>('GET', '/portfolio'); }
  resetPortfolio() { return this.request<PortfolioDTO>('POST', '/portfolio/reset'); }
  getTrades(page = 1) { return this.request<TradesDTO>('GET', `/trades${qs({ page })}`); }
  trade(symbol: string, action: TradeAction, shares: number) {
    return this.request<TradeTransactionDTO>('POST', '/trades', { symbol, action, shares });
  }

  // ---------- lists ----------
  findLists(q: ListQuery) { return this.request<ListsDTO>('GET', `/lists${qs(q)}`); }
  async getMyDrafts(): Promise<ListSummaryDTO[]> {
    const user = await this.getMe();
    if (!user) throw new ApiError(401, 'Please log in to view your drafts.');

    const firstPage = await this.findLists({ sort: 'datenewold', page: 1 });
    const pages = [firstPage];
    for (let page = 2; page <= firstPage.totalPages; page++) {
      pages.push(await this.findLists({ sort: 'datenewold', page }));
    }
    return pages.flatMap(result => result.lists.filter(list => list.ownerId === user.id && list.published === false));
  }
  getList(id: string) { return this.request<ListDetailsDTO>('GET', `/lists/${enc(id)}`); }
  createDraft() { return this.request<ListDetailsDTO>('POST', '/lists'); }
  updateList(id: string, changes: ListUpdate) { return this.request<ListDetailsDTO>('PUT', `/lists/${enc(id)}`, changes); }
  copyList(id: string) { return this.request<ListDetailsDTO>('POST', `/lists/${enc(id)}/duplicate`); }
  deleteList(id: string) { return this.request<void>('DELETE', `/lists/${enc(id)}`); }
  toggleListLike(id: string) { return this.request<LikeResponseDTO>('PUT', `/lists/${enc(id)}/like`); }

  // ---------- comments ----------
  getComments(t: CommentTarget, sort: CommentSort) { return this.request<CommentsDTO>('GET', `/comments${qs({ ...t, sort })}`); }
  postComment(t: CommentTarget, text: string, parentId?: string) {
    return this.request<CommentDTO>('POST', '/comments', { ...t, text, parentId: parentId ?? null });
  }
  editComment(id: string, text: string) { return this.request<CommentDTO>('PUT', `/comments/${enc(id)}`, { text }); }
  deleteComment(id: string) { return this.request<void>('DELETE', `/comments/${enc(id)}`); }
  toggleCommentLike(id: string) { return this.request<LikeResponseDTO>('PUT', `/comments/${enc(id)}/like`); }

  // ---------- investors ----------
  findInvestors(q: InvestorQuery) { return this.request<InvestorsDTO>('GET', `/investors${qs(q)}`); }
  getInvestor(id: string) { return this.request<InvestorProfileDTO>('GET', `/investors/${enc(id)}`); }
}