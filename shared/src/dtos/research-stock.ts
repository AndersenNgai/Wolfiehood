// Use case 2.10

export interface ResearchStockDTO {
    symbol: string;
    name: string;
    exchange: string;
    sector: string | null;
    isSP500: boolean;
    isDow: boolean;
    isNasdaq: boolean;

    price: number | null;
    dayChangePercent: number | null;

    // Statistics
    openPrice: number | null;
    dayHighPrice: number | null;
    dayLowPrice: number | null;
    volume: number | null;
    week52high: number | null;
    week52low: number | null;
    averageVolume: number | null;
    marketCap: number | null;
    PERatio: number | null;
    date: string | null;

    // Fundamentals
    // Fiscal year is not mentioned in the use case!
    revenue: number | null;
    netIncome: number | null;
    eps: number | null;
    totalAssets: number | null;
    liabilities: number | null;
    equity: number | null;

    // Returns
    '1W': number | null;
    '1M': number | null;
    '3M': number | null;
    '6M': number | null;
    '1Y': number | null;

    // Ratings
    ratingsCount: number;
    strongBuyCount: number;
    buyCount: number;
    holdCount: number;
    sellCount: number;
    strongSellCount: number;
    averageTargetPrice: number | null; // In case no target prices
}