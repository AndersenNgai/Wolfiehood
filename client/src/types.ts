export type {
  ErrorBody,                                                              // dtos/common.ts
  UserDTO,                                                                // dtos/users.ts
  MarketOverviewDTO, MarketIndexSummaryDTO, MarketSectorSummaryDTO, MarketStockSummaryDTO,   // dtos/market.ts
  FindStocksDTO, FindStockSummaryDTO,                                     // dtos/find-stocks.ts
  ResearchStockDTO,                                                       // dtos/research-stock.ts
} from '@wolfiehood/shared';

// ---------- 2. STAND-INS (until the server defines them) ----------

export type Rating = 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';
export type Side = 'BUY' | 'SELL';

export interface Page<T> {
  items: T[];
  total: number;     // total matches, across all pages
  page: number;      // 1-based
  pageSize: number;
}

export interface UserRef {   // how another user appears on a list or comment
  id: string;
  username: string;
  avatarUrl: string | null;
}

export interface ListItemDTO {
  symbol: string;
  name: string;
  rating: Rating;
  targetPrice: number | null;
  note: string;
  position: number;
  price?: number | null;
  dayChange?: number | null;
}

export interface ListDTO {
  id: string;
  owner: UserRef;
  description: string;
  publishedAt: string | null;   // null = draft
  savedAt: string;              // last saved (drafts are ordered by this)
  items: ListItemDTO[];
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
}

export interface CommentDTO {
  id: string;
  author: UserRef;
  text: string;
  createdAt: string;
  edited: boolean;
  likeCount: number;
  likedByMe: boolean;
  replies: CommentDTO[];        // one level only
}

export interface PositionDTO {
  symbol: string;
  name: string;
  shares: number;
  avgCost: number;
  price: number;
  dayChange: number;
  value: number;
  gain: number;
}

export interface TradeDTO {
  date: string;
  side: Side;
  symbol: string;
  shares: number;
  price: number;
  total: number;
}

export interface PortfolioDTO {
  cash: number;
  holdingsValue: number;
  equity: number;
  totalReturnPercentage: number;
  asOfDate: string;
  positions: PositionDTO[];
  tradeHistory: Page<TradeDTO>;
}

export interface TrendingDTO {
  rank: number;
  symbol: string;
  name: string;
  score: number;
  investorCount: number;
  bullish: number;
  bearish: number;
  price: number | null;
  dayChange: number | null;
}

export interface InvestorDTO {
  id: string;
  username: string;
  avatarUrl: string | null;
  rank: number | null;              // null when private
  totalReturn: number | null;       // null = "Private"
  publishedListCount: number;
}

export interface InvestorProfileDTO extends InvestorDTO {
  holdings: PositionDTO[] | null;   // null when private
  lists: Page<ListDTO>;             // published lists only
}

export interface StockQuery { text?: string; index?: string; sector?: string; type?: 'stock' | 'ETF'; min?: number; max?: number; sort?: string; page?: number }
export interface ListQuery { user?: string; symbol?: string; sort?: string; page?: number }
export interface InvestorQuery { text?: string; sort?: string; page?: number }
export interface ListSave { description: string; items: Omit<ListItemDTO, 'name' | 'price' | 'dayChange'>[] }

export type CommentTarget = { kind: 'stock'; symbol: string } | { kind: 'list'; id: string };
export interface AccountChanges { username?: string; currentPassword?: string; newPassword?: string; isSharingPortfolio?: boolean; avatar?: File }