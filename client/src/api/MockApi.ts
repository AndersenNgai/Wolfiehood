import type { Api } from './Api';
import { ApiError } from './ApiError';
import { AS_OF, COMMENTS, LISTS, PORTFOLIOS, STOCKS, USERS } from './mockData';
import type { MockComment, MockList, MockStock, MockUser } from './mockData';
import * as Rules from '../lib/TradeRules';
import type {
  AccountChanges, CommentDTO, CommentSort, CommentTarget, CommentsDTO, FindStocksDTO, HoldingDTO, InvestorProfileDTO,
  InvestorQuery, InvestorsDTO, InvestorSummaryDTO, ListDetailsDTO, ListQuery, ListsDTO, ListSummaryDTO, ListUpdate,
  MarketOverviewDTO, MarketStockSummaryDTO, PortfolioDTO, ResearchStockDTO, StockQuery, StockRating, TradeAction,
  TradesDTO, TradeTransactionDTO, TrendingStocksDTO, UserDTO,
} from '../types';

const PAGE_SIZE = 25;
const clone = <T,>(x: T): T => structuredClone(x);
const now = () => new Date().toISOString();
const SCORE: Record<StockRating, number> = { STRONGBUY: 2, BUY: 1, HOLD: 0, SELL: -1, STRONGSELL: -2 };
const norm = (s: string | undefined) => (s ?? '').toLowerCase().replace(/[^a-z]/g, '');
const ascending = (sort: string) => /(az|asc|lohi|lowhigh|oldnew)$/.test(sort);
const cmp = (x: string | number, y: string | number) => (x < y ? -1 : x > y ? 1 : 0);

function paginate<T>(all: T[], page = 1) {
  const p = Math.max(1, page);
  return { rows: all.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE), totalCount: all.length, page: p, totalPages: Math.ceil(all.length / PAGE_SIZE) };
}

const listTitle = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export class MockApi implements Api {
  private users: MockUser[] = clone(USERS);
  private lists: MockList[] = clone(LISTS);
  private comments: MockComment[] = clone(COMMENTS);
  private portfolios = clone(PORTFOLIOS);
  private trades: Record<string, TradeTransactionDTO[]> = {};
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
  private user(id: string) { return this.users.find(u => u.id === id)!; }
  private toUserDTO(u: MockUser): UserDTO {
    return { id: u.id, username: u.username, email: u.email, avatarUrl: u.avatarUrl, isSharingPortfolio: u.isSharingPortfolio };
  }
  private stock(symbol: string): MockStock {
    const s = STOCKS.find(x => x.symbol === symbol.toUpperCase());
    if (!s) throw new ApiError(404, 'Stock not found.');
    return s;
  }

  // ---------- "mappers": rows -> DTOs ----------
  private toSummary(l: MockList): ListSummaryDTO {
    return {
      id: l.id, title: l.publishedAt ? listTitle(l.publishedAt) : 'Draft', ownerId: l.ownerId, ownerUsername: this.user(l.ownerId).username,
      description: l.description, published: l.publishedAt !== null, previewSymbols: l.items.slice(0, 3).map(i => i.symbol),
      stocksCount: l.items.length, likesCount: l.likedBy.length,
      commentsCount: this.comments.filter(c => c.targetType === 'LIST' && c.targetId === l.id).length, updatedAt: l.updatedAt,
    };
  }
  private toDetails(l: MockList): ListDetailsDTO {
    return {
      id: l.id, title: l.publishedAt ? listTitle(l.publishedAt) : 'Draft', ownerId: l.ownerId, ownerUsername: this.user(l.ownerId).username,
      description: l.description, published: l.publishedAt !== null, likesCount: l.likedBy.length,
      liked: this.me !== null && l.likedBy.includes(this.me.id), items: clone(l.items),
    };
  }
  private toComment(c: MockComment): CommentDTO {
    const a = this.user(c.authorId);
    return {
      id: c.id, targetType: c.targetType, targetId: c.targetId, parentId: c.parentId, authorId: a.id, authorUsername: a.username,
      authorAvatarUrl: a.avatarUrl, text: c.text, createdAt: c.createdAt, edited: c.edited, likesCount: c.likedBy.length,
      liked: this.me !== null && c.likedBy.includes(this.me.id),
      replies: c.parentId ? [] : this.comments.filter(r => r.parentId === c.id)
        .sort((x, y) => x.createdAt.localeCompare(y.createdAt)).map(r => this.toComment(r)),
    };
  }
  private holdings(userId: string): HoldingDTO[] {
    const p = this.portfolios[userId] ?? { cash: Rules.STARTING_CASH, holdings: {} };
    return Object.entries(p.holdings).map(([symbol, h]) => {
      const s = this.stock(symbol);
      const value = s.price === null ? null : h.shares * s.price;
      return { symbol, shares: h.shares, avgCost: h.avgCost, price: s.price, dayChangePercent: s.dayChange, value,
        gainPercent: s.price === null || h.avgCost === 0 ? null : ((s.price - h.avgCost) / h.avgCost) * 100 };
    });
  }
  private equity(userId: string) {
    const cash = (this.portfolios[userId] ?? { cash: Rules.STARTING_CASH }).cash;
    return cash + this.holdings(userId).reduce((s, h) => s + (h.value ?? 0), 0);
  }

  // ---------- lists: who may see / change what ----------
  private visibleList(id: string): MockList {
    const l = this.lists.find(x => x.id === id);
    
    if (!l || (l.publishedAt === null && l.ownerId !== this.me?.id)) throw new ApiError(404, 'List not found.');
    return l;
  }
  private ownList(id: string): MockList {
    const l = this.visibleList(id);
    if (l.ownerId !== this.requireMe().id) throw new ApiError(403, 'Not your list.');
    return l;
  }
  private findComment(id: string): MockComment {
    const c = this.comments.find(x => x.id === id);
    if (!c) throw new ApiError(404, 'Comment not found.');
    return c;
  }

  // ---------- accounts ----------
  async register(email: string, username: string, password: string, avatar?: File): Promise<UserDTO> {
    await this.wait();
    if (this.users.some(u => u.email.toLowerCase() === email.toLowerCase())) throw new ApiError(409, 'That email is already registered.');
    if (password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters long.');
    if (!username.trim()) throw new ApiError(400, 'Username is all whitespace!');
    const u: MockUser = { id: this.newId('u'), email: email.trim().toLowerCase(), password, username: username.trim(),
      avatarUrl: avatar ? URL.createObjectURL(avatar) : null, isSharingPortfolio: true };
    this.users.push(u);
    this.portfolios[u.id] = { cash: Rules.STARTING_CASH, holdings: {} };
    return this.toUserDTO(u); 
  }
  async login(email: string, password: string) {
    await this.wait();
    const u = this.users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
    if (!u) throw new ApiError(401, 'Invalid email or password.');   
    this.setMe(u);
    return this.toUserDTO(u);
  }
  async logout() { await this.wait(); this.setMe(null); }
  async getMe() { await this.wait(); return this.me ? this.toUserDTO(this.me) : null; }
  async updateAccount(ch: AccountChanges) {
    await this.wait();
    const me = this.requireMe();
    if (ch.newPassword !== undefined) {
      if (ch.newPassword.length < 8) throw new ApiError(400, 'Password must be at least 8 characters long.');
      if (ch.currentPassword !== me.password) throw new ApiError(400, 'Incorrect current password.');
      me.password = ch.newPassword;
    }
    if (ch.username !== undefined) {
      if (!ch.username.trim()) throw new ApiError(400, 'Username is all whitespace!');
      me.username = ch.username.trim();
    }
    if (ch.isSharingPortfolio !== undefined) me.isSharingPortfolio = ch.isSharingPortfolio;
    if (ch.avatar) me.avatarUrl = URL.createObjectURL(ch.avatar);  
    return this.toUserDTO(me);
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
    const idx = norm(q.index);
    let r = STOCKS.filter(s =>
      (!t || s.symbol.toLowerCase().includes(t) || s.name.toLowerCase().includes(t)) &&
      (!idx || s.indexes.some(i => norm(i) === idx)) &&  
      (!q.sector || s.sector === q.sector) && (!q.type || s.type === q.type) &&
      (q.minPrice === undefined || (s.price ?? -1) >= q.minPrice) && (q.maxPrice === undefined || (s.price ?? Infinity) <= q.maxPrice));
    const sort = norm(q.sort) || 'symbolasc';
    const field: keyof MockStock = sort.startsWith('name') ? 'name' : sort.startsWith('price') ? 'price'
      : sort.startsWith('daychange') ? 'dayChange' : sort.startsWith('volume') ? 'volume' : 'symbol';
    r = [...r].sort((a, b) => {
      const x = a[field] as string | number | null, y = b[field] as string | number | null;
      if (x === null) return 1; if (y === null) return -1;
      return ascending(sort) ? cmp(x, y) : -cmp(x, y);
    });
    const p = paginate(r, q.page);
    return {
      stocks: p.rows.map(s => ({ symbol: s.symbol, name: s.name, sector: s.sector, price: s.price, dayChangePercent: s.dayChange, volume: s.volume })),
      stockCount: p.totalCount, page: p.page, totalPages: p.totalPages,
    };
  }
  async getStock(symbol: string): Promise<ResearchStockDTO> {
    await this.wait();
    const s = this.stock(symbol);
    const p = s.price ?? 0;
    const etf = s.type === 'ETF';
    const ratings = this.lists.filter(l => l.publishedAt).flatMap(l => l.items).filter(i => i.symbol === s.symbol);
    const targets = ratings.map(r => r.targetPrice).filter((x): x is number => x !== null);
    const count = (r: StockRating) => ratings.filter(x => x.rating === r).length;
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
      strongBuyCount: count('STRONGBUY'), buyCount: count('BUY'), holdCount: count('HOLD'), sellCount: count('SELL'), strongSellCount: count('STRONGSELL'),
      averageTargetPrice: targets.length ? targets.reduce((a, b) => a + b, 0) / targets.length : null,
    };
  }

  // ---------- trending  ----------
  async getTrending(): Promise<TrendingStocksDTO> {
    await this.wait();
    const opinion = new Map<string, StockRating>();  
    const published = this.lists.filter(l => l.publishedAt).sort((a, b) => a.publishedAt!.localeCompare(b.publishedAt!));
    for (const l of published) for (const i of l.items) opinion.set(`${l.ownerId}|${i.symbol}`, i.rating);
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
    const holdings = this.holdings(me.id);
    const holdingsValue = holdings.reduce((s, h) => s + (h.value ?? 0), 0);
    const cash = this.portfolios[me.id].cash;
    return { asOfDate: AS_OF, equity: cash + holdingsValue, totalReturnPercent: Rules.totalReturn(cash + holdingsValue), cash, holdingsValue, holdings };
  }
  async resetPortfolio() {
    const me = this.requireMe();
    this.portfolios[me.id] = { cash: Rules.STARTING_CASH, holdings: {} };
    this.trades[me.id] = [];
    return this.getPortfolio();
  }
  async getTrades(page = 1): Promise<TradesDTO> {
    await this.wait();
    const me = this.requireMe();
    const p = paginate([...(this.trades[me.id] ?? [])].reverse(), page); 
    return { trades: p.rows, totalCount: p.totalCount, page: p.page, totalPages: p.totalPages };
  }
  async trade(symbol: string, action: TradeAction, shares: number) {
    await this.wait();
    const me = this.requireMe();
    const bad = Rules.validateShares(shares); if (bad) throw new ApiError(400, bad);
    const s = this.stock(symbol); if (s.price === null) throw new ApiError(400, 'No price for this stock.');
    const p = this.portfolios[me.id]; const total = Rules.estimateTotal(shares, s.price); const h = p.holdings[s.symbol];
    if (action === 'BUY') {
      const e = Rules.checkBuy(p.cash, total); if (e) throw new ApiError(400, e);
      p.holdings[s.symbol] = h ? { shares: h.shares + shares, avgCost: Rules.newAverageCost(h.shares, h.avgCost, shares, s.price) } : { shares, avgCost: s.price };
      p.cash -= total;
    } else {
      const e = Rules.checkSell(h?.shares ?? 0, shares); if (e) throw new ApiError(400, e);
      h.shares -= shares; if (h.shares === 0) delete p.holdings[s.symbol];  
      p.cash += total;
    }
    const t: TradeTransactionDTO = { id: this.newId('t'), date: AS_OF, action, symbol: s.symbol, shares, price: s.price, total };
    (this.trades[me.id] ??= []).push(t);
    return t;
  }

  // ---------- lists ----------
  async findLists(q: ListQuery): Promise<ListsDTO> {
    await this.wait();
    const owner = (q.ownerUsername ?? '').trim().toLowerCase(); const sym = (q.symbol ?? '').trim().toUpperCase();
    let r: MockList[];
    if (!owner && !sym) r = this.me ? this.lists.filter(l => l.ownerId === this.me!.id) : this.lists.filter(l => l.publishedAt);
    else r = this.lists.filter(l => (l.publishedAt || l.ownerId === this.me?.id) &&
      (!owner || this.user(l.ownerId).username.toLowerCase().includes(owner)) && (!sym || l.items.some(i => i.symbol === sym)));
    const summaries = r.map(l => this.toSummary(l));
    const sort = norm(q.sort) || 'datenewold';
    const key = (l: ListSummaryDTO): string | number => sort.startsWith('likes') ? l.likesCount : sort.startsWith('comments') ? l.commentsCount
      : sort.startsWith('stock') || sort.startsWith('number') ? l.stocksCount : sort.startsWith('owner') ? l.ownerUsername.toLowerCase() : l.updatedAt;
    summaries.sort((a, b) => (ascending(sort) ? 1 : -1) * cmp(key(a), key(b)));
    const p = paginate(summaries, q.page);
    return { lists: p.rows, totalCount: p.totalCount, page: p.page, totalPages: p.totalPages };
  }
  async getMyDrafts(): Promise<ListSummaryDTO[]> {
    await this.wait();
    const me = this.requireMe();
    return this.lists
      .filter(list => list.ownerId === me.id && list.publishedAt === null)
      .map(list => this.toSummary(list))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async getList(id: string) { await this.wait(); return this.toDetails(this.visibleList(id)); }
  async createDraft() {
    await this.wait();
    const me = this.requireMe();
    const l: MockList = { id: this.newId('x'), ownerId: me.id, description: null, publishedAt: null, updatedAt: now(), items: [], likedBy: [] };
    this.lists.push(l);
    return this.toDetails(l);
  }
  async updateList(id: string, ch: ListUpdate) {
    await this.wait();
    const l = this.ownList(id);
    if (l.publishedAt) throw new ApiError(400, 'A published list cannot be edited.');
    const items = ch.items ?? l.items;
    const syms = items.map(i => i.symbol);
    if (new Set(syms).size !== syms.length) throw new ApiError(400, 'A stock cannot appear more than once in a list.');
    if (ch.published && items.length === 0) throw new ApiError(400, 'Add at least one stock before publishing.');
    if (ch.description !== undefined) l.description = ch.description;
    l.items = items.map(i => ({ ...i, symbol: i.symbol.toUpperCase(), name: this.stock(i.symbol).name }));
    l.updatedAt = now();
    if (ch.published) l.publishedAt = now();
    return this.toDetails(l);
  }
  async copyList(id: string) {
    await this.wait();
    const src = this.visibleList(id); const me = this.requireMe();
    const l: MockList = { id: this.newId('x'), ownerId: me.id, description: src.description, publishedAt: null, updatedAt: now(), items: clone(src.items), likedBy: [] };
    this.lists.push(l);
    return this.toDetails(l);
  }
  async deleteList(id: string) {
    await this.wait();
    this.ownList(id);
    this.lists = this.lists.filter(l => l.id !== id);
    this.comments = this.comments.filter(c => !(c.targetType === 'LIST' && c.targetId === id));
  }
  async toggleListLike(id: string) {
    await this.wait();
    const me = this.requireMe();
    const l = this.visibleList(id);
    l.likedBy = l.likedBy.includes(me.id) ? l.likedBy.filter(x => x !== me.id) : [...l.likedBy, me.id];
    return { likesCount: l.likedBy.length, liked: l.likedBy.includes(me.id) };
  }

  // ---------- comments ----------
  async getComments(t: CommentTarget, sort: CommentSort): Promise<CommentsDTO> {
    await this.wait();
    if (t.targetType === 'LIST') this.visibleList(t.targetId);
    const id = t.targetType === 'STOCK' ? t.targetId.toUpperCase() : t.targetId;
    const mine = this.comments.filter(c => c.targetType === t.targetType && c.targetId === id);
    const parents = mine.filter(c => c.parentId === null).sort((a, b) =>
      sort === 'mostliked' ? b.likedBy.length - a.likedBy.length || b.createdAt.localeCompare(a.createdAt) : b.createdAt.localeCompare(a.createdAt));
    return { count: mine.length, comments: parents.map(c => this.toComment(c)) };
  }
  async postComment(t: CommentTarget, text: string, parentId?: string) {
    await this.wait();
    const me = this.requireMe();
    if (!text.trim() || text.length > 1000) throw new ApiError(400, 'Comment text must be non-blank and at most 1,000 characters.');
    if (parentId !== undefined && this.findComment(parentId).parentId !== null) throw new ApiError(400, 'Replies cannot have replies.');
    const c: MockComment = { id: this.newId('x'), targetType: t.targetType, targetId: t.targetType === 'STOCK' ? t.targetId.toUpperCase() : t.targetId,
      parentId: parentId ?? null, authorId: me.id, text, createdAt: now(), edited: false, likedBy: [] };
    this.comments.push(c);
    return this.toComment(c);
  }
  async editComment(id: string, text: string) {
    await this.wait();
    const c = this.findComment(id);
    if (c.authorId !== this.requireMe().id) throw new ApiError(403, 'You can only edit your own comments.');
    if (!text.trim() || text.length > 1000) throw new ApiError(400, 'Comment text must be non-blank and at most 1,000 characters.');
    c.text = text; c.edited = true;
    return this.toComment(c);
  }
  async deleteComment(id: string) {
    await this.wait();
    const c = this.findComment(id);
    if (c.authorId !== this.requireMe().id) throw new ApiError(403, 'You can only delete your own comments.');
    this.comments = this.comments.filter(x => x.id !== id && x.parentId !== id);   
  }
  async toggleCommentLike(id: string) {
    await this.wait();
    const me = this.requireMe();
    const c = this.findComment(id);
    c.likedBy = c.likedBy.includes(me.id) ? c.likedBy.filter(x => x !== me.id) : [...c.likedBy, me.id];
    return { likesCount: c.likedBy.length, liked: c.likedBy.includes(me.id) };
  }

  // ---------- investors ----------
  private investor(u: MockUser): InvestorSummaryDTO {
    return { id: u.id, username: u.username, avatarUrl: u.avatarUrl,
      totalReturnPercent: u.isSharingPortfolio ? Rules.totalReturn(this.equity(u.id)) : null,
      publishedListsCount: this.lists.filter(l => l.ownerId === u.id && l.publishedAt).length };
  }
  async findInvestors(q: InvestorQuery): Promise<InvestorsDTO> {
    await this.wait();
    const t = (q.username ?? '').trim().toLowerCase();
    const r = this.users.filter(u => !t || u.username.toLowerCase().includes(t)).map(u => this.investor(u));
    const sort = norm(q.sort) || 'totalreturnhilo';
    const up = ascending(sort) ? 1 : -1;
    r.sort((a, b) => {
      if (sort.startsWith('totalreturn')) {                      
        if (a.totalReturnPercent === null) return b.totalReturnPercent === null ? cmp(a.username, b.username) : 1;
        if (b.totalReturnPercent === null) return -1;
        return up * (a.totalReturnPercent - b.totalReturnPercent);
      }
      if (sort.startsWith('publishedlists')) return up * (a.publishedListsCount - b.publishedListsCount) || cmp(a.username.toLowerCase(), b.username.toLowerCase());
      return up * cmp(a.username.toLowerCase(), b.username.toLowerCase());
    });
    const p = paginate(r, q.page);
    return { investors: p.rows, totalCount: p.totalCount, page: p.page, totalPages: p.totalPages };
  }
  async getInvestor(id: string): Promise<InvestorProfileDTO> {
    await this.wait();
    const u = this.users.find(x => x.id === id); if (!u) throw new ApiError(404, 'Investor not found.');
    const base = this.investor(u);
    const lists = this.lists.filter(l => l.ownerId === id && l.publishedAt).sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!));
    return { id: u.id, username: u.username, avatarUrl: u.avatarUrl, isSharingPortfolio: u.isSharingPortfolio,
      totalReturnPercent: base.totalReturnPercent, holdings: u.isSharingPortfolio ? this.holdings(id) : null,
      publishedLists: lists.map(l => this.toSummary(l)) };
  }
}