/**
 * index.ts
 * 
 * In HW 4, things like export type Priority = 'High' | 'Medium' | 'Low'; were here
 * 
 * So were DTOs. In this project, there are many more DTOs
 * They are exported here, but they are defined in their own directory dtos/
 */

export const MIN_PASSWORD_LENGTH = 8;

export const DEFAULT_CASH = 100000;

export const DEFAULT_LIST_NAME = 'Draft';

/** the avatar images the server accepts, and how large they may be */
export const AVATAR_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_AVATAR_BYTES = 1024 * 1024; // 1 MB

/** ------------------------------- DTOS ---------------------------------- */
export type { ErrorBody } from './dtos/common';
export type { UserDTO } from './dtos/users';
export type { MarketOverviewDTO, MarketIndexSummaryDTO, MarketSectorSummaryDTO, MarketStockSummaryDTO } from './dtos/market';
export type { FindStocksDTO, FindStockSummaryDTO } from './dtos/find-stocks';
export type { ResearchStockDTO } from './dtos/research-stock';
export type { PortfolioDTO, HoldingDTO } from './dtos/portfolios';
export type { TradesDTO, TradeTransactionDTO, TradeAction } from './dtos/trades';
export type { ListsDTO, ListSummaryDTO, ListDetailsDTO, ListItemDTO, StockRating} from './dtos/lists';
export type { TrendingStocksDTO, TrendingStockItemDTO } from './dtos/trending';
export type { InvestorsDTO, InvestorSummaryDTO, InvestorProfileDTO } from './dtos/investors';
export type { LikeResponseDTO } from './dtos/likes';
export type { CommentsDTO, CommentDTO, CommentTargetType } from './dtos/comments';