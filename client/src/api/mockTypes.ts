export type LegacyRating = 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';
export interface MockUserRef { id: string; username: string; avatarUrl: string | null; }
export interface MockListItem {
  symbol: string; name: string; rating: LegacyRating; targetPrice: number | null; note: string; position: number;
}
export interface MockList {
  id: string; owner: MockUserRef; description: string; publishedAt: string | null; savedAt: string;
  items: MockListItem[]; likeCount: number; likedByMe: boolean; commentCount: number;
}
export interface MockComment {
  id: string; author: MockUserRef; text: string; createdAt: string; edited: boolean;
  likeCount: number; likedByMe: boolean; replies: MockComment[];
}
export interface MockTrade { id: string; date: string; action: 'BUY' | 'SELL'; symbol: string; shares: number; price: number; total: number; }