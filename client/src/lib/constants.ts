import type { SortOption } from '@/components/SortSelect';

export const INDEXES: string[] = ['S&P 500', 'Dow 30', 'NASDAQ'];

export const SECTORS: string[] = [
  'Communication Services', 'Consumer Discretionary', 'Consumer Staples', 'Energy', 'Financials',
  'Health Care', 'Industrials', 'Information Technology', 'Materials', 'Real Estate', 'Utilities',
];

export const STOCK_SORTS: SortOption[] = [
  { value: 'symbol-asc', label: 'Symbol (A-Z)' },
  { value: 'symbol-desc', label: 'Symbol (Z-A)' },
  { value: 'name-asc', label: 'Name (A-Z)' },
  { value: 'name-desc', label: 'Name (Z-A)' },
  { value: 'price-desc', label: 'Price (Hi-Lo)' },
  { value: 'price-asc', label: 'Price (Lo-Hi)' },
  { value: 'dayChange-desc', label: 'Day change (Hi-Lo)' },
  { value: 'dayChange-asc', label: 'Day change (Lo-Hi)' },
  { value: 'volume-desc', label: 'Volume (Hi-Lo)' },
  { value: 'volume-asc', label: 'Volume (Lo-Hi)' },
];

export const LIST_SORTS: SortOption[] = [
  { value: 'date-desc', label: 'Date (New-Old)' },
  { value: 'date-asc', label: 'Date (Old-New)' },
  { value: 'likes-desc', label: 'Likes (Hi-Lo)' },
  { value: 'likes-asc', label: 'Likes (Lo-Hi)' },
  { value: 'comments-desc', label: 'Comments (Hi-Lo)' },
  { value: 'comments-asc', label: 'Comments (Lo-Hi)' },
  { value: 'user-asc', label: 'Owner user name (A-Z)' },
  { value: 'user-desc', label: 'Owner user name (Z-A)' },
  { value: 'stocks-desc', label: 'Number of stocks (Hi-Lo)' },
  { value: 'stocks-asc', label: 'Number of stocks (Lo-Hi)' },
];

export const INVESTOR_SORTS: SortOption[] = [
  { value: 'return-desc', label: 'Total return (Hi-Lo)' },
  { value: 'return-asc', label: 'Total return (Lo-Hi)' },
  { value: 'lists-desc', label: 'Published lists (Hi-Lo)' },
  { value: 'lists-asc', label: 'Published lists (Lo-Hi)' },
  { value: 'user-asc', label: 'User name (A-Z)' },
  { value: 'user-desc', label: 'User name (Z-A)' },
];

export const COMMENT_SORTS: SortOption[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'liked', label: 'Most liked first' },
];

export const RATINGS = [
  { value: 'STRONG_BUY', label: 'Strong Buy' },
  { value: 'BUY', label: 'Buy' },
  { value: 'HOLD', label: 'Hold' },
  { value: 'SELL', label: 'Sell' },
  { value: 'STRONG_SELL', label: 'Strong Sell' },
] as const;