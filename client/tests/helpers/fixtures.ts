import type {
  CommentDTO,
  FindStockSummaryDTO,
  MarketOverviewDTO,
  ListDetailsDTO,
  ListItemDTO,
  ListSummaryDTO,
  PortfolioDTO,
  ResearchStockDTO,
  TradesDTO,
  UserDTO,
} from '../../src/types';

export const currentUserId = '00000000-0000-4000-8000-000000000001';
export const otherUserId = '00000000-0000-4000-8000-000000000002';

export function makeUser(overrides: Partial<UserDTO> = {}): UserDTO {
  return {
    id: currentUserId,
    username: 'Jane Doe',
    email: 'jane@example.test',
    avatarUrl: null,
    isSharingPortfolio: true,
    ...overrides,
  };
}

export function makeListItem(overrides: Partial<ListItemDTO> = {}): ListItemDTO {
  return {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    rating: 'BUY',
    targetPrice: null,
    note: null,
    ...overrides,
  };
}

export function makeListDetails(overrides: Partial<ListDetailsDTO> = {}): ListDetailsDTO {
  return {
    id: 'list-1',
    title: 'E2E picks',
    ownerId: currentUserId,
    ownerUsername: 'Jane Doe',
    description: 'Research list',
    published: false,
    likesCount: 0,
    liked: false,
    items: [],
    ...overrides,
  };
}

export function makeListSummary(overrides: Partial<ListSummaryDTO> = {}): ListSummaryDTO {
  return {
    id: 'list-1',
    title: 'E2E picks',
    ownerId: currentUserId,
    ownerUsername: 'Jane Doe',
    description: 'Research list',
    published: false,
    previewSymbols: [],
    stocksCount: 0,
    likesCount: 0,
    commentsCount: 0,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeFindStock(overrides: Partial<FindStockSummaryDTO> = {}): FindStockSummaryDTO {
  return {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Information Technology',
    price: 150,
    dayChangePercent: 1.5,
    volume: 1000000,
    ...overrides,
  };
}

export function makePortfolio(overrides: Partial<PortfolioDTO> = {}): PortfolioDTO {
  return {
    asOfDate: '2026-01-01',
    equity: 100000,
    totalReturnPercent: 0,
    cash: 100000,
    holdingsValue: 0,
    holdings: [],
    ...overrides,
  };
}

export function makeMarketOverview(overrides: Partial<MarketOverviewDTO> = {}): MarketOverviewDTO {
  const index = { dayChangePercent: 1.2, memberCount: 3, upCount: 2, downCount: 1 };
  return {
    latestCloseDate: '2026-01-01',
    sp500: index,
    dow: index,
    nasdaq: index,
    sectors: [{ name: 'Information Technology', sp500Count: 2, dayChangePercent: 1.2 }],
    topGainers: [{ symbol: 'AAPL', price: 150, dayChangePercent: 1.5 }],
    topLosers: [{ symbol: 'TSLA', price: 180, dayChangePercent: -1.5 }],
    mostActive: [{ symbol: 'MSFT', price: 240, dayChangePercent: 1.1 }],
    ...overrides,
  };
}

export function makeResearchStock(overrides: Partial<ResearchStockDTO> = {}): ResearchStockDTO {
  return {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    exchange: 'NASDAQ',
    sector: 'Information Technology',
    isSP500: true,
    isDow: true,
    isNasdaq: true,
    price: 150,
    dayChangePercent: 1.5,
    openPrice: 149,
    dayHighPrice: 152,
    dayLowPrice: 148,
    volume: 1000000,
    week52high: 160,
    week52low: 100,
    averageVolume: 900000,
    marketCap: null,
    PERatio: null,
    date: '2026-01-01',
    revenue: null,
    netIncome: null,
    eps: null,
    totalAssets: null,
    liabilities: null,
    equity: null,
    '1W': null,
    '1M': null,
    '3M': null,
    '6M': null,
    '1Y': null,
    ratingsCount: 0,
    strongBuyCount: 0,
    buyCount: 0,
    holdCount: 0,
    sellCount: 0,
    strongSellCount: 0,
    averageTargetPrice: null,
    ...overrides,
  };
}

export function makeTrades(overrides: Partial<TradesDTO> = {}): TradesDTO {
  return { trades: [], totalCount: 0, page: 1, totalPages: 1, ...overrides };
}

export function makeComment(overrides: Partial<CommentDTO> = {}): CommentDTO {
  return {
    id: 'comment-1',
    targetType: 'STOCK',
    targetId: 'AAPL',
    parentId: null,
    authorId: currentUserId,
    authorUsername: 'Jane Doe',
    authorAvatarUrl: null,
    text: 'Helpful analysis',
    createdAt: '2026-01-01T00:00:00.000Z',
    edited: false,
    likesCount: 0,
    liked: false,
    replies: [],
    ...overrides,
  };
}
