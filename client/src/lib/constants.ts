// Lists of choices used by the drop downs. Values must match what the Api expects.
import type { SortOption } from '@/components/SortSelect';

export const INDEXES: string[] = ['S&P 500', 'Dow 30', 'NASDAQ'];

// TODO 1: the 11 sectors (Information Technology, Health Care, Financials, ...)
export const SECTORS: string[] = [];

// TODO 2: Stocks Sorting Criteria (spec p.3). value = "field-dir", e.g. { value: 'price-desc', label: 'Price (Hi-Lo)' }
//         fields: symbol, name, price, dayChange, volume
export const STOCK_SORTS: SortOption[] = [];

// TODO 3 (Lists Screen): Lists Sorting Criteria — Date, Likes, Comments, Owner user name, Number of stocks
export const LIST_SORTS: SortOption[] = [];

// TODO 4 (Investors Screen): Investors Sorting Criteria — Total return, Published lists, User name
export const INVESTOR_SORTS: SortOption[] = [];

export const COMMENT_SORTS: SortOption[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'liked', label: 'Most liked first' },
];

// rating -> label and score (Trending uses the score)
export const RATINGS = [
  { value: 'STRONG_BUY', label: 'Strong Buy', score: 2 },
  { value: 'BUY', label: 'Buy', score: 1 },
  { value: 'HOLD', label: 'Hold', score: 0 },
  { value: 'SELL', label: 'Sell', score: -1 },
  { value: 'STRONG_SELL', label: 'Strong Sell', score: -2 },
] as const;