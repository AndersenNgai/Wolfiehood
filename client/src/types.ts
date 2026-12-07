export type {
  CommentDTO,
  CommentTargetType,
  CommentsDTO,
  ErrorBody,
  FindStockSummaryDTO,
  FindStocksDTO,
  HoldingDTO,
  InvestorProfileDTO,
  InvestorSummaryDTO,
  InvestorsDTO,
  LikeResponseDTO,
  ListDetailsDTO,
  ListItemDTO,
  ListSummaryDTO,
  ListsDTO,
  MarketIndexSummaryDTO,
  MarketOverviewDTO,
  MarketSectorSummaryDTO,
  MarketStockSummaryDTO,
  PortfolioDTO,
  ResearchStockDTO,
  StockRating,
  TradeAction,
  TradeTransactionDTO,
  TradesDTO,
  TrendingStockItemDTO,
  TrendingStocksDTO,
  UserDTO,
} from '@wolfiehood/shared';

import type { ListItemDTO } from '@wolfiehood/shared';

export type Side = 'BUY' | 'SELL';

/** Query names follow endpoints.yaml. */
export interface StockQuery {
  search?: string;
  index?: string;
  sector?: string;
  type?: 'stock' | 'ETF';
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
}

export interface ListQuery {
  ownerUsername?: string;
  symbol?: string;
  sort?: string;
  page?: number;
}

export interface InvestorQuery {
  username?: string;
  sort?: string;
  page?: number;
}

export interface CommentTarget {
  targetType: 'STOCK' | 'LIST';
  targetId: string;
}

export interface AccountChanges {
  username?: string;
  currentPassword?: string;
  newPassword?: string;
  isSharingPortfolio?: boolean;
  avatar?: File;
}

export interface UpdateListRequest {
  description?: string | null;
  published?: boolean;
  items?: ListItemDTO[];
}