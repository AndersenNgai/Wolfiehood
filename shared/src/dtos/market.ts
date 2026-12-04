// View market overview (use case 2.7)
// I am separating this from find stocks (use case 2.8/2.9), which are in find-stocks.ts
// And research stock (use case 2.10) is in research-stock.ts

// The main thing
export interface MarketOverviewDTO {
  latestCloseDate: string | null;
  sp500: MarketIndexSummaryDTO;        // Summary of the sp500
  dow: MarketIndexSummaryDTO;          // And for DOW 30
  nasdaq: MarketIndexSummaryDTO;       // And for NASDAQ
  sectors: MarketSectorSummaryDTO[];
  topGainers: MarketStockSummaryDTO[]; // SP500 only
  topLosers: MarketStockSummaryDTO[];  // SP500 only
  mostActive: MarketStockSummaryDTO[];
}


/** Other things that live inside the main thing */

export interface MarketIndexSummaryDTO {
  dayChangePercent: number;
  memberCount: number;
  upCount: number;
  downCount: number;
}

export interface MarketSectorSummaryDTO {
  name: string;
  sp500Count: number;
  dayChangePercent: number;
}

// Such stocks appear in top gainers, top losers, most active
export interface MarketStockSummaryDTO {
  symbol: string;
  price: number;
  dayChangePercent: number | null;
}