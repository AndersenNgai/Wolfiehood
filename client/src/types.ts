// Client-side copies of the DTOs that are NOT in shared/ yet (the server only has users so far).
// UserDTO and ErrorBody already come from @wolfiehood/shared and are re-exported below.
// TODO: as each feature is built, move its DTO into shared/src/index.ts (agree names with the server)
// and delete it from here, so client and server use ONE definition.
export type { UserDTO, ErrorBody } from '@wolfiehood/shared';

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

export interface StockDTO {
  symbol: string;
  name: string;
  exchange: string;
  sector: string;
  type: 'stock' | 'ETF';
  indexes: string[];          // e.g. ['S&P 500', 'NASDAQ']
  price: number | null;       // latest close
  dayChange: number | null;   // percent
  volume: number | null;
  // detailed form only (Stock Screen):
  statistics?: {
    open: number | null; dayHigh: number | null; dayLow: number | null;
    week52High: number | null; week52Low: number | null;
    avgVolume: number | null; marketCap: number | null; peRatio: number | null;
    asOfDate: string;
  };
  returns?: { oneWeek: number | null; oneMonth: number | null; threeMonth: number | null; sixMonth: number | null; oneYear: number | null };
  fundamentals?: { revenue: number | null; netIncome: number | null; eps: number | null; totalAssets: number | null; liabilities: number | null; equity: number | null } | null;
  ratingsSummary?: { strongBuy: number; buy: number; hold: number; sell: number; strongSell: number; averageTarget: number | null };
}

export interface MarketOverviewDTO {
  asOfDate: string | null;
  indexes: { name: string; averageChange: number; up: number; down: number }[];
  sectors: { sector: string; averageChange: number }[];
  gainers: StockDTO[];
  losers: StockDTO[];
  mostActive: StockDTO[];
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

// ---- search / request shapes ----
export interface StockQuery { text?: string; index?: string; sector?: string; type?: 'stock' | 'ETF'; min?: number; max?: number; sort?: string; page?: number }
export interface ListQuery { user?: string; symbol?: string; sort?: string; page?: number }
export interface InvestorQuery { text?: string; sort?: string; page?: number }
export type CommentTarget = { kind: 'stock'; symbol: string } | { kind: 'list'; id: string };
export interface ListSave { description: string; items: Omit<ListItemDTO, 'name' | 'price' | 'dayChange'>[] }
export interface AccountChanges { username?: string; currentPassword?: string; newPassword?: string; isSharingPortfolio?: boolean; avatar?: File }