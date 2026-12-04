// Use cases 2.12/13

export interface HoldingDTO {
  symbol: string;
  shares: number;
  avgCost: number;
  price: number | null;
  dayChangePercent: number | null;
  value: number | null;
  gainPercent: number | null;
}

export interface PortfolioDTO {
  asOfDate: string | null;
  equity: number;
  totalReturnPercent: number;
  cash: number;
  holdingsValue: number;
  holdings: HoldingDTO[];
}