import type { ListItemDTO } from '../types';

export interface MockStock {
  symbol: string; name: string; exchange: string; sector: string; type: 'stock' | 'ETF';
  indexes: string[]; price: number | null; dayChange: number | null; volume: number | null;
}

export interface MockUser { id: string; email: string; password: string; username: string; avatarUrl: string | null; isSharingPortfolio: boolean }

export interface MockList {
  id: string; ownerId: string; description: string | null;
  publishedAt: string | null; 
  updatedAt: string;
  items: ListItemDTO[];
  likedBy: string[];      
}

export interface MockComment {
  id: string; targetType: 'STOCK' | 'LIST'; targetId: string; parentId: string | null;
  authorId: string; text: string; createdAt: string; edited: boolean; likedBy: string[];
}

export const USERS: MockUser[] = [
  { id: 'u1', email: 'joe@shmo.com', password: '12345678', username: 'Joe Shmo', avatarUrl: null, isSharingPortfolio: true },
  { id: 'u2', email: 'jane@doe.com', password: 'abcdefgh', username: 'Jane Doe', avatarUrl: null, isSharingPortfolio: false },
  { id: 'u3', email: 'priya@x.com', password: 'password1', username: 'Priya Raman', avatarUrl: null, isSharingPortfolio: true },
  { id: 'u4', email: 'frankie@x.com', password: 'password2', username: 'Frankie Xu', avatarUrl: null, isSharingPortfolio: true },
];

// [symbol, name, sector, type, indexes, price, dayChange %, volume]
const RAW: [string, string, string, 'stock' | 'ETF', string[], number, number, number][] = [
  ['NVDA', 'NVIDIA Corporation', 'Information Technology', 'stock', ['S&P 500', 'NASDAQ', 'Dow 30'], 186.20, 1.84, 412_000_000],
  ['AAPL', 'Apple Inc.', 'Information Technology', 'stock', ['S&P 500', 'NASDAQ', 'Dow 30'], 118.06, 0.21, 71_300_000],
  ['MSFT', 'Microsoft Corporation', 'Information Technology', 'stock', ['S&P 500', 'NASDAQ', 'Dow 30'], 402.15, -0.44, 22_100_000],
  ['AMD', 'Advanced Micro Devices, Inc.', 'Information Technology', 'stock', ['S&P 500', 'NASDAQ'], 164.33, 2.91, 48_500_000],
  ['AMZN', 'Amazon.com, Inc.', 'Consumer Discretionary', 'stock', ['S&P 500', 'NASDAQ', 'Dow 30'], 201.48, 0.67, 39_800_000],
  ['GOOGL', 'Alphabet Inc. Class A', 'Communication Services', 'stock', ['S&P 500', 'NASDAQ'], 171.92, -0.12, 27_400_000],
  ['META', 'Meta Platforms, Inc.', 'Communication Services', 'stock', ['S&P 500', 'NASDAQ'], 572.01, -1.21, 15_900_000],
  ['TSLA', 'Tesla, Inc.', 'Consumer Discretionary', 'stock', ['S&P 500', 'NASDAQ'], 244.90, -2.36, 96_200_000],
  ['COST', 'Costco Wholesale Corporation', 'Consumer Staples', 'stock', ['S&P 500', 'NASDAQ'], 915.40, 0.35, 2_100_000],
  ['KO', 'The Coca-Cola Company', 'Consumer Staples', 'stock', ['S&P 500', 'Dow 30'], 63.12, 0.08, 13_700_000],
  ['PEP', 'PepsiCo, Inc.', 'Consumer Staples', 'stock', ['S&P 500', 'NASDAQ'], 166.91, 2.26, 6_200_000],
  ['WMT', 'Walmart Inc.', 'Consumer Staples', 'stock', ['S&P 500', 'Dow 30'], 79.85, 0.52, 18_800_000],
  ['JPM', 'JPMorgan Chase & Co.', 'Financials', 'stock', ['S&P 500', 'Dow 30'], 205.30, 0.44, 9_400_000],
  ['V', 'Visa Inc.', 'Financials', 'stock', ['S&P 500', 'Dow 30'], 281.12, 0.19, 6_700_000],
  ['LLY', 'Eli Lilly and Company', 'Health Care', 'stock', ['S&P 500'], 812.66, -0.73, 3_000_000],
  ['UNH', 'UnitedHealth Group Incorporated', 'Health Care', 'stock', ['S&P 500', 'Dow 30'], 512.20, -0.91, 3_900_000],
  ['INTC', 'Intel Corporation', 'Information Technology', 'stock', ['S&P 500', 'NASDAQ'], 22.87, -1.73, 58_100_000],
  ['DUOL', 'Duolingo, Inc.', 'Information Technology', 'stock', ['NASDAQ'], 301.55, 3.40, 1_200_000],
  ['SPY', 'SPDR S&P 500 ETF Trust', 'ETF', 'ETF', [], 590.12, 0.31, 55_000_000],
  ['QQQ', 'Invesco QQQ Trust', 'ETF', 'ETF', [], 512.44, 0.48, 33_000_000],
];

export const STOCKS: MockStock[] = RAW.map(([symbol, name, sector, type, indexes, price, dayChange, volume]) => ({
  symbol, name, sector, type, indexes, price, dayChange, volume,
  exchange: indexes.includes('NASDAQ') ? 'NASDAQ' : 'NYSE',
}));

export const AS_OF = '2026-11-27';
const daysAgo = (d: number, h = 14) => { const t = new Date(); t.setDate(t.getDate() - d); t.setHours(h, 15, 0, 0); return t.toISOString(); };
const item = (symbol: string, rating: ListItemDTO['rating'], targetPrice: number | null = null, note: string | null = null): ListItemDTO =>
  ({ symbol, name: STOCKS.find(s => s.symbol === symbol)!.name, rating, targetPrice, note });

export const LISTS: MockList[] = [
  { id: 'l1', ownerId: 'u1', description: 'Doubling down on chips', publishedAt: daysAgo(3), updatedAt: daysAgo(3),
    likedBy: ['u2', 'u3', 'u4'],
    items: [item('NVDA', 'STRONGBUY', 220, 'AI demand'), item('AMD', 'BUY', 190), item('INTC', 'SELL', null, 'Losing share')] },
  { id: 'l2', ownerId: 'u1', description: 'Dividend champions I still like', publishedAt: daysAgo(9), updatedAt: daysAgo(9),
    likedBy: ['u3'], items: [item('KO', 'BUY', 70), item('PEP', 'HOLD')] },
  { id: 'l3', ownerId: 'u1', description: 'Work in progress', publishedAt: null, updatedAt: daysAgo(1),
    likedBy: [], items: [item('COST', 'BUY')] },
  { id: 'l4', ownerId: 'u2', description: 'Retail rebound', publishedAt: daysAgo(2, 9), updatedAt: daysAgo(2, 9),
    likedBy: ['u1'], items: [item('COST', 'STRONGBUY', 1000), item('WMT', 'BUY', 90)] },
  { id: 'l5', ownerId: 'u3', description: 'Big tech, but careful', publishedAt: daysAgo(5, 11), updatedAt: daysAgo(5, 11),
    likedBy: [], items: [item('AAPL', 'HOLD'), item('NVDA', 'BUY', 210), item('TSLA', 'STRONGSELL', 150)] },
];

export const COMMENTS: MockComment[] = [
  { id: 'c1', targetType: 'STOCK', targetId: 'DUOL', parentId: null, authorId: 'u3', text: 'Owls are underrated.', createdAt: daysAgo(2), edited: false, likedBy: ['u1', 'u2'] },
  { id: 'c2', targetType: 'STOCK', targetId: 'DUOL', parentId: 'c1', authorId: 'u1', text: 'Agreed, holding mine.', createdAt: daysAgo(1), edited: false, likedBy: [] },
  { id: 'c3', targetType: 'LIST', targetId: 'l1', parentId: null, authorId: 'u2', text: 'Why sell INTC now?', createdAt: daysAgo(2), edited: false, likedBy: ['u3'] },
  { id: 'c4', targetType: 'LIST', targetId: 'l1', parentId: null, authorId: 'u4', text: 'Great list.', createdAt: daysAgo(1), edited: true, likedBy: [] },
];

// starting portfolios: userId -> cash, holdings (symbol -> shares/avgCost)
export const PORTFOLIOS: Record<string, { cash: number; holdings: Record<string, { shares: number; avgCost: number }> }> = {
  u1: { cash: 61_420.50, holdings: { NVDA: { shares: 150, avgCost: 140.10 }, KO: { shares: 310, avgCost: 58.40 }, DUOL: { shares: 25, avgCost: 250 } } },
  u2: { cash: 82_000, holdings: { COST: { shares: 12, avgCost: 870 } } },
  u3: { cash: 40_000, holdings: { AAPL: { shares: 200, avgCost: 101 } } },
  u4: { cash: 100_000, holdings: {} },
};