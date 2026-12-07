// Use case 2.22

export interface TrendingStockItemDTO {
  rank: number;
  symbol: string;
  score: number; // STRONGBUY=2, BUY=1, HOLD=0, SELL=-1, STRONGSELL=-2
  opinionsCount: number;
  bullishCount: number;
  bearishCount: number;
  price: number | null;
  dayChangePercent: number | null;
}

export interface TrendingStocksDTO {
  stocks: TrendingStockItemDTO[];
}