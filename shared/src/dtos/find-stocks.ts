// Find/sort stocks (use cases 2.8/2.9)

export interface FindStocksDTO {
  stocks: FindStockSummaryDTO[];
  stockCount: number;
  page: number;
  totalPages: number;
}

export interface FindStockSummaryDTO {
    symbol: string;
    name: string;
    sector: string | null; // It is nullable in the schema

    // "Stocks with no price sort last in either direction."
    price: number | null;
    dayChangePercent: number | null;
    volume: number | null;
}