import type {
  AccountChanges, CommentDTO, CommentTarget, CommentsDTO, InvestorProfileDTO,
  InvestorQuery, InvestorsDTO, LikeResponseDTO, ListDetailsDTO, ListItemDTO,
  ListQuery, ListSummaryDTO, ListsDTO, MarketOverviewDTO, PortfolioDTO,
  ResearchStockDTO, StockRating, StockQuery, TradeAction, TradeTransactionDTO,
  TradesDTO, TrendingStocksDTO, UserDTO, UpdateListRequest, FindStocksDTO,
} from '../types';

export interface Api {
  register(email: string, username: string, password: string, avatar?: File): Promise<UserDTO>;
  login(email: string, password: string): Promise<UserDTO>;
  logout(): Promise<void>;
  getMe(): Promise<UserDTO | null>;
  updateAccount(changes: AccountChanges): Promise<UserDTO>;
  getMyAvatar(): Promise<Blob>;

  getMarketOverview(): Promise<MarketOverviewDTO>;
  findStocks(query: StockQuery): Promise<FindStocksDTO>;
  getStock(symbol: string): Promise<ResearchStockDTO>;
  getTrending(): Promise<TrendingStocksDTO>;

  getPortfolio(): Promise<PortfolioDTO>;
  getTradeHistory(page?: number): Promise<TradesDTO>;
  trade(symbol: string, action: TradeAction, shares: number): Promise<TradeTransactionDTO>;
  resetPortfolio(): Promise<PortfolioDTO>;

  findLists(query: ListQuery): Promise<ListsDTO>;
  /** Uses GET /lists, which returns the logged-in user's own lists when unfiltered. */
  getMyDrafts(): Promise<ListSummaryDTO[]>;
  getList(id: string): Promise<ListDetailsDTO>;
  createDraft(): Promise<ListDetailsDTO>;
  saveList(id: string, update: UpdateListRequest): Promise<ListDetailsDTO>;
  copyList(id: string): Promise<ListDetailsDTO>;
  deleteList(id: string): Promise<void>;
  addToDraft(draftId: string | 'new', symbol: string, rating: StockRating): Promise<ListDetailsDTO>;
  toggleListLike(id: string): Promise<LikeResponseDTO>;

  getComments(target: CommentTarget, sort: 'newest' | 'popular'): Promise<CommentsDTO>;
  postComment(target: CommentTarget, text: string, parentId?: string): Promise<CommentDTO>;
  editComment(id: string, text: string): Promise<CommentDTO>;
  deleteComment(id: string): Promise<void>;
  toggleCommentLike(id: string): Promise<LikeResponseDTO>;

  findInvestors(query: InvestorQuery): Promise<InvestorsDTO>;
  getInvestor(id: string): Promise<InvestorProfileDTO>;
}