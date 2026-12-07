import type { SortOption } from '@/components/SortSelect';

export const INDEXES: string[] = ['S&P 500', 'Dow 30', 'NASDAQ'];

export const SECTORS: string[] = [
  'Communication Services', 'Consumer Discretionary', 'Consumer Staples', 'Energy', 'Financials',
  'Health Care', 'Industrials', 'Information Technology', 'Materials', 'Real Estate', 'Utilities',
];

export const STOCK_SORTS: SortOption[] = [
  { value: 'symbolaz', label: 'Symbol (A-Z)' },
  { value: 'symbolza', label: 'Symbol (Z-A)' },
  { value: 'nameaz', label: 'Name (A-Z)' },
  { value: 'nameza', label: 'Name (Z-A)' },
  { value: 'pricehilo', label: 'Price (Hi-Lo)' },
  { value: 'pricelohi', label: 'Price (Lo-Hi)' },
  { value: 'daychangehilo', label: 'Day change (Hi-Lo)' },
  { value: 'daychangelohi', label: 'Day change (Lo-Hi)' },
  { value: 'volumehilo', label: 'Volume (Hi-Lo)' },
  { value: 'volumelohi', label: 'Volume (Lo-Hi)' },
];

export const LIST_SORTS: SortOption[] = [
  { value: 'datenewold', label: 'Date (New-Old)' },
  { value: 'dateoldnew', label: 'Date (Old-New)' },
  { value: 'likeshilo', label: 'Likes (Hi-Lo)' },
  { value: 'likeslohi', label: 'Likes (Lo-Hi)' },
  { value: 'commentshilo', label: 'Comments (Hi-Lo)' },
  { value: 'commentslohi', label: 'Comments (Lo-Hi)' },
  { value: 'owneraz', label: 'Owner user name (A-Z)' },
  { value: 'ownerza', label: 'Owner user name (Z-A)' },
  { value: 'stockshilo', label: 'Number of stocks (Hi-Lo)' },
  { value: 'stockslohi', label: 'Number of stocks (Lo-Hi)' },
];

export const INVESTOR_SORTS: SortOption[] = [
  { value: 'totalreturnhilo', label: 'Total return (Hi-Lo)' },
  { value: 'totalreturnlohi', label: 'Total return (Lo-Hi)' },
  { value: 'publishedlistshilo', label: 'Published lists (Hi-Lo)' },
  { value: 'publishedlistslohi', label: 'Published lists (Lo-Hi)' },
  { value: 'usernameaz', label: 'User name (A-Z)' },
  { value: 'usernameza', label: 'User name (Z-A)' },
];

export const COMMENT_SORTS: SortOption[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'mostliked', label: 'Most liked first' },
];

export const RATINGS = [
  { value: 'STRONGBUY', label: 'Strong Buy' },
  { value: 'BUY', label: 'Buy' },
  { value: 'HOLD', label: 'Hold' },
  { value: 'SELL', label: 'Sell' },
  { value: 'STRONGSELL', label: 'Strong Sell' },
] as const;