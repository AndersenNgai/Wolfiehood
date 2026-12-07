export type {
  ErrorBody,                            
  UserDTO,                                                              
  MarketOverviewDTO, MarketIndexSummaryDTO, MarketSectorSummaryDTO, MarketStockSummaryDTO,  
  FindStocksDTO, FindStockSummaryDTO,                                    
  ResearchStockDTO,                                                     
  PortfolioDTO, HoldingDTO,                                          
  TradesDTO, TradeTransactionDTO, TradeAction,                          
  ListsDTO, ListSummaryDTO, ListDetailsDTO, ListItemDTO, StockRating,    
  TrendingStocksDTO, TrendingStockItemDTO,                          
  InvestorsDTO, InvestorSummaryDTO, InvestorProfileDTO,                
  LikeResponseDTO,                                                       
  CommentsDTO, CommentDTO, CommentTargetType,                        
} from '@wolfiehood/shared';

import type { CommentTargetType, ListItemDTO } from '@wolfiehood/shared';

export interface StockQuery { search?: string; index?: string; sector?: string; type?: 'stock' | 'ETF'; minPrice?: number; maxPrice?: number; sort?: string; page?: number }
export interface ListQuery { ownerUsername?: string; symbol?: string; sort?: string; page?: number }
export interface InvestorQuery { username?: string; sort?: string; page?: number }
export type CommentSort = 'newest' | 'mostliked';

export interface ListUpdate { description?: string | null; published?: boolean; items?: ListItemDTO[] }

export interface CommentTarget { targetType: CommentTargetType; targetId: string }

export interface AccountChanges { username?: string; currentPassword?: string; newPassword?: string; isSharingPortfolio?: boolean; avatar?: File }