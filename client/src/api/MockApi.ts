import type { Api } from './Api';
import { ApiError } from './ApiError';
import { AS_OF, COMMENTS, LISTS, PORTFOLIOS, STOCKS, USERS } from './mockData';
import type { MockStock, MockUser } from './mockData';
import * as Rules from '../lib/TradeRules';
import type {
  AccountChanges, CommentDTO, CommentTarget, CommentsDTO, FindStocksDTO,
  InvestorProfileDTO, InvestorQuery, InvestorsDTO, InvestorSummaryDTO, LikeResponseDTO,
  ListDetailsDTO, ListItemDTO, ListQuery, ListSummaryDTO, ListsDTO,
  MarketOverviewDTO, MarketStockSummaryDTO, PortfolioDTO, HoldingDTO,
  ResearchStockDTO, StockRating, Side, StockQuery, TradeAction,
  TradeTransactionDTO, TradesDTO, TrendingStocksDTO, UserDTO,
  UpdateListRequest,
} from '../types';
import type { MockComment, MockList, MockListItem, MockTrade, LegacyRating } from './mockTypes';

const PAGE_SIZE = 10;
const clone = <T,>(x: T): T => structuredClone(x);
const now = () => new Date().toISOString();
const SCORE: Record<LegacyRating, number> = { STRONG_BUY: 2, BUY: 1, HOLD: 0, SELL: -1, STRONG_SELL: -2 };

function paginate<T>(all: T[], page = 1, pageSize = PAGE_SIZE) {
  const p = Math.max(1, page);
  return { items: all.slice((p - 1) * pageSize, p * pageSize), total: all.length, page: p, pageSize };
}

export class MockApi implements Api {
  private users: MockUser[] = clone(USERS);
  private lists: MockList[] = clone(LISTS);
  private comments: Record<string, MockComment[]> = clone(COMMENTS);
  private portfolios = clone(PORTFOLIOS);
  private trades: Record<string, MockTrade[]> = {};
  // like the real login cookie, the logged in user survives a page refresh (sessionStorage = this tab only)
  private me: MockUser | null = this.users.find(u => u.id === sessionStorage.getItem('mockUser')) ?? null;
  private setMe(u: MockUser | null) {
    this.me = u;
    if (u) sessionStorage.setItem('mockUser', u.id); else sessionStorage.removeItem('mockUser');
  }
  private nextId = 1000;
  private newId(prefix: string) { return `${prefix}${this.nextId++}`; }

  private wait() { return new Promise(r => setTimeout(r, 200)); }
  private requireMe(): MockUser {
    if (!this.me) throw new ApiError(401, 'Please log in');
    return this.me;
  }
  private toUserDTO(u: MockUser, own: boolean): UserDTO {
    return { id: u.id, username: u.username, email: own ? u.email : '', avatarUrl: u.avatarUrl, isSharingPortfolio: u.isSharingPortfolio };
  }
  private toCommentDTO(comment: MockComment, target: CommentTarget, parentId: string | null = null): CommentDTO {
    const key = this.targetKey(target);
    return {
      id: comment.id, targetType: target.targetType, targetId: target.targetId, parentId,
      authorId: comment.author.id, authorUsername: comment.author.username,
      authorAvatarUrl: comment.author.avatarUrl, text: comment.text, createdAt: comment.createdAt,
      edited: comment.edited, likesCount: comment.likeCount, liked: comment.likedByMe,
      replies: comment.replies.map(reply => this.toCommentDTO(reply, target, comment.id)),
    };
  }
  private targetKey(target: CommentTarget) {
    return target.targetType === 'STOCK' ? `stock:${target.targetId.toUpperCase()}` : `list:${target.targetId}`;
  }
  private stock(symbol: string): MockStock {
    const s = STOCKS.find(x => x.symbol === symbol.toUpperCase());
    if (!s) throw new ApiError(404, 'Stock not found');
    return s;
  }
  private toListDetails(l: MockList): ListDetailsDTO {
    return { id: l.id, title: l.description || 'Recommendations', ownerId: l.owner.id,
      ownerUsername: l.owner.username, description: l.description || null, published: l.publishedAt !== null,
      likesCount: l.likeCount, liked: l.likedByMe,
      items: l.items.map(({ symbol, name, rating, targetPrice, note }) => ({
        symbol, name, rating: rating.replaceAll('_', '') as StockRating, targetPrice, note: note || null,
      })) };
  }
  private toListSummary(l: MockList): ListSummaryDTO {
    return { id: l.id, title: l.description || 'Recommendations', ownerId: l.owner.id,
      ownerUsername: l.owner.username, description: l.description || null, published: l.publishedAt !== null,
      previewSymbols: l.items.slice(0, 3).map(item => item.symbol), stocksCount: l.items.length,
      likesCount: l.likeCount, commentsCount: l.commentCount, updatedAt: l.savedAt };
  }
  private visibleList(id: string): MockList {
    const l = this.lists.find(x => x.id === id);
    // a draft must look like it does not exist to anyone but its owner (2.19)
    if (!l || (l.publishedAt === null && l.owner.id !== this.me?.id)) throw new ApiError(404, 'List not found');
    return l;
  }
  private ownList(id: string): MockList {
    const l = this.visibleList(id);
    if (l.owner.id !== this.requireMe().id) throw new ApiError(403, 'Not your list');
    return l;
  }
  private targetFromKey(key: string): CommentTarget {
    return key.startsWith('stock:')
      ? { targetType: 'STOCK', targetId: key.slice('stock:'.length) }
      : { targetType: 'LIST', targetId: key.slice('list:'.length) };
  }
  private findComment(id: string): { c: MockComment; parent: MockComment[]; key: string; parentId: string | null } {
    for (const [key, arr] of Object.entries(this.comments)) {
      for (const c of arr) {
        if (c.id === id) return { c, parent: arr, key, parentId: null };
        const r = c.replies.find(x => x.id === id);
        if (r) return { c: r, parent: c.replies, key, parentId: c.id };
      }
    }
    throw new ApiError(404, 'Comment not found');
  }
  private positions(userId: string): HoldingDTO[] {
    const p = this.portfolios[userId] ?? { cash: Rules.STARTING_CASH, holdings: {} };
    return Object.entries(p.holdings).map(([symbol, h]) => {
      const s = this.stock(symbol); const price = s.price ?? 0;
      return { symbol, shares: h.shares, avgCost: h.avgCost, price: s.price,
        dayChangePercent: s.dayChange, value: s.price === null ? null : h.shares * s.price,
        gainPercent: s.price === null || h.avgCost === 0 ? null : ((s.price - h.avgCost) / h.avgCost) * 100 };
    });
  }
  private equity(userId: string) {
    const cash = (this.portfolios[userId] ?? { cash: Rules.STARTING_CASH }).cash;
    return cash + this.positions(userId).reduce((sum, h) => sum + (h.value ?? 0), 0);
  }

  // ---------- accounts ----------
  async register(email: string, username: string, password: string, _avatar?: File): Promise<UserDTO> {
    await this.wait();
    if (this.users.some(u => u.email.toLowerCase() === email.toLowerCase())) throw new ApiError(409, 'That email is already registered', 'email');
    if (password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters', 'password');
    if (!username.trim()) throw new ApiError(400, 'User name cannot be blank', 'username');
    const u: MockUser = { id: this.newId('u'), email: email.trim().toLowerCase(), password, username: username.trim(), avatarUrl: _avatar ? URL.createObjectURL(_avatar) : null, isSharingPortfolio: true };
    this.users.push(u);
    this.portfolios[u.id] = { cash: Rules.STARTING_CASH, holdings: {} };
    // 2.1: creating an account does NOT log the user in
    return this.toUserDTO(u, true);
  }
  async login(email: string, password: string) {
    await this.wait();
    const u = this.users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
    if (!u) throw new ApiError(401, 'Invalid email or password.');   // same message for both cases (2.2)
    this.setMe(u);
    return this.toUserDTO(u, true);
  }
  async logout() { await this.wait(); this.setMe(null); }
  async getMe() { await this.wait(); return this.me ? this.toUserDTO(this.me, true) : null; }
  async updateAccount(ch: AccountChanges) {
    await this.wait();
    const me = this.requireMe();
    if (ch.newPassword !== undefined) {
      if (ch.currentPassword !== me.password) throw new ApiError(400, 'Current password is incorrect', 'currentPassword');
      if (ch.newPassword.length < 8) throw new ApiError(400, 'Password must be at least 8 characters', 'newPassword');
      me.password = ch.newPassword;
    }
    if (ch.username !== undefined) {
      if (!ch.username.trim()) throw new ApiError(400, 'User name cannot be blank', 'username');
      me.username = ch.username.trim();
      for (const l of this.lists) if (l.owner.id === me.id) l.owner.username = me.username;
    }
    // 2.3: email can't be changed
    if (ch.isSharingPortfolio !== undefined) me.isSharingPortfolio = ch.isSharingPortfolio;
    if (ch.avatar) me.avatarUrl = URL.createObjectURL(ch.avatar);   // a temporary browser URL, fine for fake data
    return this.toUserDTO(me, true);
  }
  async getMyAvatar(): Promise<Blob> {
    await this.wait();
    throw new ApiError(404, 'You have not uploaded an avatar.');
  }

  // ---------- markets ----------
  async getMarketOverview(): Promise<MarketOverviewDTO> {
    await this.wait();
    const priced = STOCKS.filter(s => s.dayChange !== null && s.type === 'stock');
    const avg = (xs: MockStock[]) => xs.reduce((a, s) => a + (s.dayChange ?? 0), 0) / Math.max(1, xs.length);
    const index = (name: string) => {
      const m = priced.filter(s => s.indexes.includes(name));
      return { dayChangePercent: avg(m), memberCount: m.length, upCount: m.filter(s => (s.dayChange ?? 0) > 0).length, downCount: m.filter(s => (s.dayChange ?? 0) < 0).length };
    };
    const sp = priced.filter(s => s.indexes.includes('S&P 500'));
    const sectors = [...new Set(sp.map(s => s.sector))].map(name => {
      const m = sp.filter(s => s.sector === name);
      return { name, sp500Count: m.length, dayChangePercent: avg(m) };
    });
    const row = (s: MockStock): MarketStockSummaryDTO => ({ symbol: s.symbol, price: s.price ?? 0, dayChangePercent: s.dayChange });
    const top = (xs: MockStock[], f: (s: MockStock) => number) => [...xs].sort((a, b) => f(b) - f(a)).slice(0, 5).map(row);
    return {
      latestCloseDate: AS_OF,
      sp500: index('S&P 500'), dow: index('Dow 30'), nasdaq: index('NASDAQ'),
      sectors,
      topGainers: top(sp, s => s.dayChange ?? 0), topLosers: top(sp, s => -(s.dayChange ?? 0)), mostActive: top(priced, s => s.volume ?? 0),
    };
  }
  async findStocks(q: StockQuery): Promise<FindStocksDTO> {
    await this.wait();
    const t = (q.search ?? '').trim().toLowerCase();
    let r = STOCKS.filter(s =>
      (!t || s.symbol.toLowerCase().includes(t) || s.name.toLowerCase().includes(t)) &&
      (!q.index || s.indexes.includes(q.index)) && (!q.sector || s.sector === q.sector) && (!q.type || s.type === q.type) &&
      (q.minPrice === undefined || (s.price ?? -1) >= q.minPrice) && (q.maxPrice === undefined || (s.price ?? Infinity) <= q.maxPrice));
    const sort = (q.sort ?? 'symbolaz').toLowerCase().replace(/[^a-z]/g, '');
    const sortMap: Record<string, [keyof MockStock, string]> = {
      symbolaz: ['symbol', 'asc'], symbolza: ['symbol', 'desc'], nameaz: ['name', 'asc'], nameza: ['name', 'desc'],
      pricehilo: ['price', 'desc'], pricelohi: ['price', 'asc'], daychangehilo: ['dayChange', 'desc'],
      daychangelohi: ['dayChange', 'asc'], volumehilo: ['volume', 'desc'], volumelohi: ['volume', 'asc'],
    };
    const [field, dir] = sortMap[sort] ?? ['symbol', 'asc'];
    r = [...r].sort((a, b) => {
      const x = a[field] as string | number | null, y = b[field] as string | number | null;
      if (x === null) return 1; if (y === null) return -1;          // unpriced stocks always last
      const c = x < y ? -1 : x > y ? 1 : 0;
      return dir === 'desc' ? -c : c;
    });
    const p = paginate(r, q.page);
    return {
      stocks: p.items.map(s => ({ symbol: s.symbol, name: s.name, sector: s.sector, price: s.price, dayChangePercent: s.dayChange, volume: s.volume })),
      stockCount: p.total, page: p.page, totalPages: Math.ceil(p.total / p.pageSize),
    };
  }
  async getStock(symbol: string): Promise<ResearchStockDTO> {
    await this.wait();
    const s = this.stock(symbol);
    const p = s.price ?? 0;
    const etf = s.type === 'ETF';
    const ratings = this.lists.filter(l => l.publishedAt).flatMap(l => l.items).filter(i => i.symbol === s.symbol);
    const targets = ratings.map(r => r.targetPrice).filter((x): x is number => x !== null);
    const count = (r: LegacyRating) => ratings.filter(x => x.rating === r).length;
    return {
      symbol: s.symbol, name: s.name, exchange: s.exchange, sector: etf ? null : s.sector,
      isSP500: s.indexes.includes('S&P 500'), isDow: s.indexes.includes('Dow 30'), isNasdaq: s.indexes.includes('NASDAQ'),
      price: s.price, dayChangePercent: s.dayChange,
      openPrice: p * 0.99, dayHighPrice: p * 1.01, dayLowPrice: p * 0.98, volume: s.volume,
      week52high: p * 1.3, week52low: p * 0.7, averageVolume: s.volume,
      marketCap: etf ? null : p * 2.4e9, PERatio: etf ? null : 28.4, date: AS_OF,
      revenue: etf ? null : 4.1e10, netIncome: etf ? null : 9.3e9, eps: etf ? null : 3.12,
      totalAssets: etf ? null : 1.2e11, liabilities: etf ? null : 6.0e10, equity: etf ? null : 6.0e10,
      '1W': 1.2, '1M': -3.4, '3M': 8.1, '6M': 12.5, '1Y': s.symbol === 'DUOL' ? null : 24.9,
      ratingsCount: ratings.length,
      strongBuyCount: count('STRONG_BUY'), buyCount: count('BUY'), holdCount: count('HOLD'), sellCount: count('SELL'), strongSellCount: count('STRONG_SELL'),
      averageTargetPrice: targets.length ? targets.reduce((a, b) => a + b, 0) / targets.length : null,
    };
  }


  // ---------- trending (current opinion = rating in that user's most recent published list) ----------
  async getTrending(): Promise<TrendingStocksDTO> {
    await this.wait();
    const opinion = new Map<string, LegacyRating>();   // key `${userId}|${symbol}`
    const published = this.lists.filter(l => l.publishedAt).sort((a, b) => a.publishedAt!.localeCompare(b.publishedAt!));
    for (const l of published) for (const i of l.items) opinion.set(`${l.owner.id}|${i.symbol}`, i.rating);
    const agg = new Map<string, { score: number; n: number; bull: number; bear: number }>();
    for (const [k, r] of opinion) {
      const sym = k.split('|')[1]; const a = agg.get(sym) ?? { score: 0, n: 0, bull: 0, bear: 0 };
      a.score += SCORE[r]; a.n++; if (SCORE[r] > 0) a.bull++; if (SCORE[r] < 0) a.bear++; agg.set(sym, a);
    }
    const stocks = [...agg.entries()].sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0])).slice(0, 25)
      .map(([symbol, a], i) => { const s = this.stock(symbol);
        return { rank: i + 1, symbol, score: a.score, opinionsCount: a.n, bullishCount: a.bull, bearishCount: a.bear, price: s.price, dayChangePercent: s.dayChange }; });
    return { stocks };
  }

  // ---------- portfolio & trading ----------
  async getPortfolio(): Promise<PortfolioDTO> {
    await this.wait();
    const me = this.requireMe();
    const holdings = this.positions(me.id);
    const holdingsValue = holdings.reduce((s, h) => s + (h.value ?? 0), 0);
    const cash = this.portfolios[me.id].cash;
    return { cash, holdingsValue, equity: cash + holdingsValue, totalReturnPercent: Rules.totalReturn(cash + holdingsValue), asOfDate: AS_OF, holdings };
  }
  async getTradeHistory(page = 1): Promise<TradesDTO> {
    await this.wait();
    const user = this.requireMe();
    const result = paginate([...(this.trades[user.id] ?? [])].slice().reverse(), page, 25);
    return { trades: result.items, totalCount: result.total, page: result.page, totalPages: Math.ceil(result.total / 25) };
  }
  async trade(symbol: string, action: TradeAction, shares: number): Promise<TradeTransactionDTO> {
    await this.wait();
    const me = this.requireMe();
    const bad = Rules.validateShares(shares); if (bad) throw new ApiError(400, bad, 'shares');
    const s = this.stock(symbol); if (s.price === null) throw new ApiError(400, 'No price for this stock');
    const p = this.portfolios[me.id]; const total = Rules.estimateTotal(shares, s.price); const h = p.holdings[s.symbol];
    if (action === 'BUY') {
      const e = Rules.checkBuy(p.cash, total); if (e) throw new ApiError(400, e, 'shares');
      p.holdings[s.symbol] = h ? { shares: h.shares + shares, avgCost: Rules.newAverageCost(h.shares, h.avgCost, shares, s.price) } : { shares, avgCost: s.price };
      p.cash -= total;
    } else {
      const e = Rules.checkSell(h?.shares ?? 0, shares); if (e) throw new ApiError(400, e, 'shares');
      h.shares -= shares; if (h.shares === 0) delete p.holdings[s.symbol];   // avg cost unchanged on sell
      p.cash += total;
    }
    const t: MockTrade = { id: this.newId('t'), date: now().slice(0, 10), action, symbol: s.symbol, shares, price: s.price, total };
    (this.trades[me.id] ??= []).push(t);
    return t;
  }
  async resetPortfolio(): Promise<PortfolioDTO> {
    await this.wait();
    const me = this.requireMe();
    this.portfolios[me.id] = { cash: Rules.STARTING_CASH, holdings: {} };
    this.trades[me.id] = [];
    return this.getPortfolio();
  }

  // ---------- lists ----------
  async findLists(q: ListQuery): Promise<ListsDTO> {
    await this.wait();
    const user = (q.ownerUsername ?? '').trim().toLowerCase(); const sym = (q.symbol ?? '').trim().toUpperCase();
    let r: MockList[];
    if (!user && !sym) r = this.me ? this.lists.filter(l => l.owner.id === this.me!.id) : this.lists.filter(l => l.publishedAt);  // 2.19 exceptions
    else r = this.lists.filter(l => (l.publishedAt || l.owner.id === this.me?.id) &&
      (!user || l.owner.username.toLowerCase().includes(user)) && (!sym || l.items.some(i => i.symbol === sym)));
    const sort = (q.sort ?? 'datenewold').toLowerCase().replace(/[^a-z]/g, '');
    const key = (l: MockList): string | number => sort.startsWith('likes') ? l.likeCount : sort.startsWith('comments') ? l.commentCount : sort.startsWith('stocks') ? l.items.length : sort.startsWith('owner') ? l.owner.username.toLowerCase() : (l.publishedAt ?? l.savedAt);
    r = [...r].sort((a, b) => { const x = key(a), y = key(b); const c = x < y ? -1 : x > y ? 1 : 0; return ['dateoldnew', 'likeslohi', 'commentslohi', 'owneraz', 'stockslohi'].includes(sort) ? c : -c; });
    const page = paginate(r, q.page, 25);
    return { lists: page.items.map(l => this.toListSummary(l)), totalCount: page.total, page: page.page, totalPages: Math.ceil(page.total / 25) };
  }
  async getList(id: string): Promise<ListDetailsDTO> { await this.wait(); return this.toListDetails(clone(this.visibleList(id))); }
  async getMyDrafts(): Promise<ListSummaryDTO[]> {
    await this.wait();
    const me = this.requireMe();
    return this.lists.filter(l => l.owner.id === me.id && !l.publishedAt).sort((a, b) => b.savedAt.localeCompare(a.savedAt)).map(l => this.toListSummary(l));
  }
  async createDraft(): Promise<ListDetailsDTO> {
    await this.wait();
    const me = this.requireMe();
    const l: MockList = { id: this.newId('x'), owner: { id: me.id, username: me.username, avatarUrl: me.avatarUrl }, description: '',
      publishedAt: null, savedAt: now(), items: [], likeCount: 0, likedByMe: false, commentCount: 0 };
    this.lists.push(l); return this.toListDetails(clone(l));
  }
  async saveList(id: string, update: UpdateListRequest): Promise<ListDetailsDTO> {
    await this.wait();
    const l = this.ownList(id);
    if (l.publishedAt) throw new ApiError(409, 'A published list cannot be edited');
    const items = update.items ?? l.items.map(({ symbol, name, rating, targetPrice, note }) => ({ symbol, name, rating: rating.replaceAll('_', '') as StockRating, targetPrice, note }));
    const syms = items.map(i => i.symbol);
    if (new Set(syms).size !== syms.length) throw new ApiError(400, 'A stock can only appear once in a list');
    if (update.published && items.length === 0) throw new ApiError(400, 'Add at least one stock before publishing');
    if (update.description !== undefined) l.description = update.description ?? '';
    if (update.items !== undefined) l.items = items.map((i, k) => ({ ...i, rating: i.rating.replaceAll('_', '') as LegacyRating, note: i.note ?? '', position: k }));
    l.savedAt = now(); if (update.published) l.publishedAt = now();
    return this.toListDetails(clone(l));
  }
  async copyList(id: string): Promise<ListDetailsDTO> {
    await this.wait();
    const src = this.visibleList(id); const me = this.requireMe();
    const l: MockList = { ...clone(src), id: this.newId('x'), owner: { id: me.id, username: me.username, avatarUrl: me.avatarUrl },
      publishedAt: null, savedAt: now(), likeCount: 0, likedByMe: false, commentCount: 0 };
    this.lists.push(l); return this.toListDetails(clone(l));
  }
  async deleteList(id: string) {
    await this.wait();
    this.ownList(id);
    this.lists = this.lists.filter(l => l.id !== id);
    delete this.comments[`list:${id}`];
  }
  async addToDraft(draftId: string | 'new', symbol: string, rating: StockRating): Promise<ListDetailsDTO> {
    const l = draftId === 'new' ? await this.createDraft() : (await this.wait(), this.ownList(draftId));
    const real = this.lists.find(x => x.id === l.id)!;
    if (real.publishedAt) throw new ApiError(409, 'Only drafts can be changed');
    const s = this.stock(symbol);
    if (real.items.some(i => i.symbol === s.symbol)) throw new ApiError(409, `${s.symbol} is already in this list`);
    real.items.push({ symbol: s.symbol, name: s.name, rating: rating.replaceAll('_', '') as LegacyRating, targetPrice: null, note: '', position: real.items.length });
    real.savedAt = now();
    return this.toListDetails(clone(real));
  }
  async toggleListLike(id: string): Promise<LikeResponseDTO> {
    await this.wait();
    this.requireMe();
    const l = this.visibleList(id);
    l.likedByMe = !l.likedByMe; l.likeCount += l.likedByMe ? 1 : -1;
    return { liked: l.likedByMe, likesCount: l.likeCount };
  }

  // ---------- comments ----------
  private key(t: CommentTarget) { return this.targetKey(t); }
  async getComments(target: CommentTarget, sort: 'newest' | 'popular'): Promise<CommentsDTO> {
    await this.wait();
    if (target.targetType === 'LIST') this.visibleList(target.targetId);
    const all = [...(this.comments[this.key(target)] ?? [])].sort((a, b) =>
      sort === 'popular' ? b.likeCount - a.likeCount : b.createdAt.localeCompare(a.createdAt));
    return { count: all.length, comments: all.map(c => this.toCommentDTO(c, target)) };
  }
  async postComment(target: CommentTarget, text: string, parentId?: string) {
    await this.wait();
    const me = this.requireMe();
    const t = text.trim();
    if (!t || t.length > 1000) throw new ApiError(400, 'Comments must be 1 to 1000 characters');
    const c: MockComment = { id: this.newId('x'), author: { id: me.id, username: me.username, avatarUrl: me.avatarUrl }, text: t,
      createdAt: now(), edited: false, likeCount: 0, likedByMe: false, replies: [] };
    if (parentId !== undefined) {
      const { c: parent, key } = this.findComment(parentId);
      if (key !== this.key(target)) throw new ApiError(404, 'Parent comment not found');
      parent.replies.push(c);
    } else {
      (this.comments[this.key(target)] ??= []).push(c);
      if (target.targetType === 'LIST') {
        const l = this.lists.find(x => x.id === target.targetId);
        if (l) l.commentCount++;
      }
    }
    return this.toCommentDTO(c, target, parentId ?? null);
  }
  async editComment(id: string, text: string) {
    await this.wait();
    const found = this.findComment(id);
    const { c } = found;
    if (c.author.id !== this.requireMe().id) throw new ApiError(403, 'You can only edit your own comments');
    const t = text.trim(); if (!t || t.length > 1000) throw new ApiError(400, 'Comments must be 1 to 1000 characters');
    c.text = t; c.edited = true;
    return this.toCommentDTO(c, this.targetFromKey(found.key), found.parentId);
  }
  async deleteComment(id: string) {
    await this.wait();
    const { c, parent } = this.findComment(id);
    if (c.author.id !== this.requireMe().id) throw new ApiError(403, 'You can only delete your own comments');
    parent.splice(parent.indexOf(c), 1);   // replies go with it
  }
  async toggleCommentLike(id: string) {
    await this.wait();
    this.requireMe();
    const { c } = this.findComment(id);
    c.likedByMe = !c.likedByMe; c.likeCount += c.likedByMe ? 1 : -1;
    return { liked: c.likedByMe, likesCount: c.likeCount };
  }

  // ---------- investors ----------
  private investor(u: MockUser): InvestorSummaryDTO {
    return {
      id: u.id,
      username: u.username,
      avatarUrl: u.avatarUrl,
      totalReturnPercent: u.isSharingPortfolio ? Rules.totalReturn(this.equity(u.id)) : null,
      publishedListsCount: this.lists.filter(l => l.owner.id === u.id && l.publishedAt).length,
    };
  }
  async findInvestors(q: InvestorQuery): Promise<InvestorsDTO> {
    await this.wait();
    const username = (q.username ?? '').trim().toLowerCase();
    let r = this.users.filter(u => !username || u.username.toLowerCase().includes(username)).map(u => this.investor(u));
    const sort = q.sort ?? 'totalreturnhilo';
    r = [...r].sort((a, b) => {
      if (sort.startsWith('totalreturn')) {
        if (a.totalReturnPercent === null) return b.totalReturnPercent === null ? 0 : 1;
        if (b.totalReturnPercent === null) return -1;
        return sort.endsWith('hilo')
          ? b.totalReturnPercent - a.totalReturnPercent
          : a.totalReturnPercent - b.totalReturnPercent;
      }
      const x = sort.startsWith('publishedlists') ? a.publishedListsCount : a.username.toLowerCase();
      const y = sort.startsWith('publishedlists') ? b.publishedListsCount : b.username.toLowerCase();
      const c = x < y ? -1 : x > y ? 1 : 0;
      return sort.endsWith('hilo') || sort.endsWith('za') ? -c : c;
    });
    const page = paginate(r, q.page, 25);
    return {
      investors: page.items,
      totalCount: page.total,
      page: page.page,
      totalPages: Math.ceil(page.total / 25),
    };
  }
  async getInvestor(id: string): Promise<InvestorProfileDTO> {
    await this.wait();
    const u = this.users.find(x => x.id === id); if (!u) throw new ApiError(404, 'Investor not found');
    const publishedLists = this.lists
      .filter(l => l.owner.id === id && l.publishedAt)
      .sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!))
      .map(l => this.toListSummary(l));
    return {
      id: u.id,
      username: u.username,
      avatarUrl: u.avatarUrl,
      isSharingPortfolio: u.isSharingPortfolio,
      totalReturnPercent: u.isSharingPortfolio ? Rules.totalReturn(this.equity(id)) : null,
      holdings: u.isSharingPortfolio ? this.positions(id) : null,
      publishedLists,
    };
  }
}