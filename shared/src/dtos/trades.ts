// Use cases 2.11, 2.12 (trades show beneath your portfolio)

export type TradeAction = 'BUY' | 'SELL';

export interface TradeTransactionDTO {
  id: number;
  date: string; // YYYY-MM-DD
  action: TradeAction;
  symbol: string;
  shares: number;
  price: number | null;
  total: number | null;
}

export interface TradesDTO {
  trades: TradeTransactionDTO[];
  totalCount: number;
  page: number;
  totalPages: number;
}