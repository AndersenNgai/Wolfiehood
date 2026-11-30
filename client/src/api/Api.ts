// The contract every screen codes against. MockApi (fake data) and ApiClient (real server)
// both implement it, so swapping one for the other changes nothing in the screens.
import type {
  AccountChanges, CommentDTO, CommentTarget, InvestorDTO, InvestorProfileDTO, InvestorQuery,
  ListDTO, ListQuery, ListSave, MarketOverviewDTO, Page, PortfolioDTO, Rating, Side, StockDTO,
  StockQuery, TradeDTO, TrendingDTO, UserDTO,
} from '../types';

export interface Api {
  // accounts (2.1–2.4, 2.31)
  register(email: string, username: string, password: string, avatar?: File): Promise<UserDTO>;
  login(email: string, password: string): Promise<UserDTO>;
  logout(): Promise<void>;
  getMe(): Promise<UserDTO | null>;
  updateAccount(changes: AccountChanges): Promise<UserDTO>;

  // markets & stocks (2.7–2.10)
  getMarketOverview(): Promise<MarketOverviewDTO>;
  findStocks(q: StockQuery): Promise<Page<StockDTO>>;
  getStock(symbol: string): Promise<StockDTO>;

  // trending (2.22)
  getTrending(): Promise<TrendingDTO[]>;

  // portfolio & trading (2.11–2.13, 2.37)
  getPortfolio(tradePage?: number): Promise<PortfolioDTO>;
  trade(symbol: string, side: Side, shares: number): Promise<TradeDTO>;
  startOver(): Promise<void>;

  // lists (2.14–2.21)
  findLists(q: ListQuery): Promise<Page<ListDTO>>;
  getList(id: string): Promise<ListDTO>;
  getMyDrafts(): Promise<ListDTO[]>;
  createDraft(): Promise<ListDTO>;
  saveList(id: string, draft: ListSave, publish: boolean): Promise<ListDTO>;
  copyList(id: string): Promise<ListDTO>;
  deleteList(id: string): Promise<void>;
  addToDraft(draftId: string | 'new', symbol: string, rating: Rating): Promise<ListDTO>;
  toggleListLike(id: string): Promise<{ liked: boolean; likeCount: number }>;

  // comments (2.23–2.27)
  getComments(target: CommentTarget, sort: 'newest' | 'liked', page?: number): Promise<Page<CommentDTO>>;
  postComment(target: CommentTarget, text: string, parentId?: string): Promise<CommentDTO>;
  editComment(id: string, text: string): Promise<CommentDTO>;
  deleteComment(id: string): Promise<void>;
  toggleCommentLike(id: string): Promise<{ liked: boolean; likeCount: number }>;

  // investors (2.28–2.30)
  findInvestors(q: InvestorQuery): Promise<Page<InvestorDTO>>;
  getInvestor(id: string, listPage?: number): Promise<InvestorProfileDTO>;
}