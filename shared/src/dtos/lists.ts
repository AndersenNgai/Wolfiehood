// Use cases 2.14-20 (21 response is LikeResponseDTO)

export type StockRating = 'STRONGBUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONGSELL';

/** You get a bunch of lists (plural) */

export interface ListsDTO {
  lists: ListSummaryDTO[];
  totalCount: number;
  page: number;
  totalPages: number;
}
export interface ListSummaryDTO {
  id: string;
  title: string;
  ownerId: string;
  ownerUsername: string;
  description: string | null;
  published: boolean;
  previewSymbols: string[];
  stocksCount: number;
  likesCount: number;
  commentsCount: number;
  updatedAt: string;
}




/** You look inside a single list */

export interface ListDetailsDTO {
  id: string;
  title: string;
  ownerId: string;
  ownerUsername: string;
  description: string | null;
  published: boolean;
  likesCount: number;
  liked: boolean;
  items: ListItemDTO[];
}
export interface ListItemDTO {
  symbol: string;
  name: string;
  rating: StockRating;
  targetPrice: number | null;
  note: string | null;
}