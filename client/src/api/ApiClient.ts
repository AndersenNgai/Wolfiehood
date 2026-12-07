import type { Api } from './Api';
import { ApiError } from './ApiError';
import type { ErrorBody, StockRating } from '@wolfiehood/shared';
import type {
  AccountChanges, CommentDTO, CommentTarget, CommentsDTO, InvestorProfileDTO,
  InvestorQuery, InvestorsDTO, LikeResponseDTO, ListDetailsDTO, ListQuery,
  ListSummaryDTO, ListsDTO, MarketOverviewDTO, PortfolioDTO, ResearchStockDTO,
  StockQuery, TradeAction, TradeTransactionDTO, TradesDTO, TrendingStocksDTO,
  UpdateListRequest, UserDTO, FindStocksDTO,
} from '../types';

function qs(params: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

export class ApiClient implements Api {
  private static instance: ApiClient | null = null;
  static get(): ApiClient { return (ApiClient.instance ??= new ApiClient()); }
  private constructor() {}

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    const response = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    if (!response.ok) {
      let message = response.statusText;
      let field: string | undefined;
      try {
        const json = (await response.json()) as Partial<ErrorBody> & { message?: string; field?: string };
        message = json.message ?? json.error ?? message;
        field = json.field;
      } catch { /* response has no JSON body */ }
      throw new ApiError(response.status, message, field);
    }
    return response.status === 204 ? (undefined as T) : (response.json() as Promise<T>);
  }

  register(email: string, username: string, password: string, _avatar?: File) {
    // endpoints.yaml declares application/json for RegisterRequest.
    return this.request<UserDTO>('POST', '/auth/register', { email, username, password });
  }
  login(email: string, password: string) {
    return this.request<UserDTO>('POST', '/auth/login', { email, password });
  }
  logout() { return this.request<void>('POST', '/auth/logout'); }
  async getMe() {
    try { return await this.request<UserDTO>('GET', '/users/me'); }
    catch (error) {
      if (error instanceof ApiError && error.isUnauthorized()) return null;
      throw error;
    }
  }
  updateAccount(changes: AccountChanges) {
    const form = new FormData();
    for (const [key, value] of Object.entries(changes)) {
      if (value !== undefined) form.set(key, value instanceof File ? value : String(value));
    }
    return this.request<UserDTO>('PUT', '/users/me', form);
  }
  async getMyAvatar(): Promise<Blob> {
    const response = await fetch('/api/users/me/avatar', { credentials: 'include' });
    if (!response.ok) throw new ApiError(response.status, response.statusText);
    return response.blob();
  }

  getMarketOverview() { return this.request<MarketOverviewDTO>('GET', '/market'); }
  findStocks(query: StockQuery) { return this.request<FindStocksDTO>('GET', `/stocks${qs(query)}`); }
  getStock(symbol: string) { return this.request<ResearchStockDTO>('GET', `/stocks/${encodeURIComponent(symbol)}`); }
  getTrending() { return this.request<TrendingStocksDTO>('GET', '/trending'); }

  getPortfolio() { return this.request<PortfolioDTO>('GET', '/portfolio'); }
  getTradeHistory(page = 1) { return this.request<TradesDTO>('GET', `/trades${qs({ page })}`); }
  trade(symbol: string, action: TradeAction, shares: number) {
    return this.request<TradeTransactionDTO>('POST', '/trades', { symbol, action, shares });
  }
  resetPortfolio() { return this.request<PortfolioDTO>('POST', '/portfolio/reset'); }

  findLists(query: ListQuery) { return this.request<ListsDTO>('GET', `/lists${qs(query)}`); }
  async getMyDrafts(): Promise<ListSummaryDTO[]> {
    const result = await this.findLists({});
    return result.lists.filter(list => !list.published);
  }
  getList(id: string) { return this.request<ListDetailsDTO>('GET', `/lists/${encodeURIComponent(id)}`); }
  createDraft() { return this.request<ListDetailsDTO>('POST', '/lists'); }
  saveList(id: string, update: UpdateListRequest) {
    return this.request<ListDetailsDTO>('PUT', `/lists/${encodeURIComponent(id)}`, update);
  }
  copyList(id: string) { return this.request<ListDetailsDTO>('POST', `/lists/${encodeURIComponent(id)}/duplicate`); }
  deleteList(id: string) { return this.request<void>('DELETE', `/lists/${encodeURIComponent(id)}`); }
  async addToDraft(draftId: string | 'new', symbol: string, rating: StockRating) {
    const list = draftId === 'new' ? await this.createDraft() : await this.getList(draftId);
    const item = await this.request<{ symbol: string; name: string }>('GET', `/stocks/${encodeURIComponent(symbol)}`);
    return this.saveList(list.id, {
      items: [...list.items, { symbol: item.symbol, name: item.name, rating, targetPrice: null, note: null }],
    });
  }
  toggleListLike(id: string) {
    return this.request<LikeResponseDTO>('PUT', `/lists/${encodeURIComponent(id)}/like`);
  }

  getComments(target: CommentTarget, sort: 'newest' | 'popular') {
    return this.request<CommentsDTO>('GET', `/comments${qs({ ...target, sort })}`);
  }
  postComment(target: CommentTarget, text: string, parentId?: string) {
    return this.request<CommentDTO>('POST', '/comments', { ...target, text, parentId });
  }
  editComment(id: string, text: string) {
    return this.request<CommentDTO>('PUT', `/comments/${encodeURIComponent(id)}`, { text });
  }
  deleteComment(id: string) { return this.request<void>('DELETE', `/comments/${encodeURIComponent(id)}`); }
  toggleCommentLike(id: string) {
    return this.request<LikeResponseDTO>('PUT', `/comments/${encodeURIComponent(id)}/like`);
  }

  findInvestors(query: InvestorQuery) { return this.request<InvestorsDTO>('GET', `/investors${qs(query)}`); }
  getInvestor(id: string) { return this.request<InvestorProfileDTO>('GET', `/investors/${encodeURIComponent(id)}`); }
}