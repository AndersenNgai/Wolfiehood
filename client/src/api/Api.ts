
import type {
  AccountChanges, CommentDTO, CommentSort, CommentTarget, CommentsDTO, FindStocksDTO, InvestorProfileDTO, InvestorQuery,
  InvestorsDTO, LikeResponseDTO, ListDetailsDTO, ListQuery, ListsDTO, ListSummaryDTO, ListUpdate, MarketOverviewDTO, PortfolioDTO,
  ResearchStockDTO, StockQuery, TradeAction, TradesDTO, TradeTransactionDTO, TrendingStocksDTO, UserDTO,
} from '../types';

export interface Api {
  // accounts 
  register(email: string, username: string, password: string, avatar?: File): Promise<UserDTO>;
  login(email: string, password: string): Promise<UserDTO>;                                    
  logout(): Promise<void>;                                                                       
  getMe(): Promise<UserDTO | null>;                                                              
  updateAccount(changes: AccountChanges): Promise<UserDTO>;                                     

  // markets & stocks
  getMarketOverview(): Promise<MarketOverviewDTO>;                
  findStocks(q: StockQuery): Promise<FindStocksDTO>;               
  getStock(symbol: string): Promise<ResearchStockDTO>;             

  // trending
  getTrending(): Promise<TrendingStocksDTO>;                     

  // portfolio & trading
  getPortfolio(): Promise<PortfolioDTO>;                          
  resetPortfolio(): Promise<PortfolioDTO>;                         
  getTrades(page?: number): Promise<TradesDTO>;                    
  trade(symbol: string, action: TradeAction, shares: number): Promise<TradeTransactionDTO>; 

  // lists 
  findLists(q: ListQuery): Promise<ListsDTO>;  
  getMyDrafts(): Promise<ListSummaryDTO[]>;
  getList(id: string): Promise<ListDetailsDTO>;  
  createDraft(): Promise<ListDetailsDTO>;    
  updateList(id: string, changes: ListUpdate): Promise<ListDetailsDTO>;  
  copyList(id: string): Promise<ListDetailsDTO>;             
  deleteList(id: string): Promise<void>;                   
  toggleListLike(id: string): Promise<LikeResponseDTO>;    

  // comments
  getComments(target: CommentTarget, sort: CommentSort): Promise<CommentsDTO>;               
  postComment(target: CommentTarget, text: string, parentId?: string): Promise<CommentDTO>;  
  editComment(id: string, text: string): Promise<CommentDTO>;                                
  deleteComment(id: string): Promise<void>;                                                   
  toggleCommentLike(id: string): Promise<LikeResponseDTO>;                                    

  // investors
  findInvestors(q: InvestorQuery): Promise<InvestorsDTO>; 
  getInvestor(id: string): Promise<InvestorProfileDTO>; 
}