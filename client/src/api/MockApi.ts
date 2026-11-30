// Fake Api used while the backend is being built. Keeps everything in memory (resets on page reload).
// It follows the same rules as the server so the screens show realistic errors,
// but the REAL enforcement must live on the server.
import type { Api } from './Api';
import { ApiError } from './ApiError';
import { AS_OF, COMMENTS, LISTS, PORTFOLIOS, STOCKS, USERS } from './mockData';
import type { MockUser } from './mockData';
import * as Rules from '../lib/TradeRules';
import type {
  AccountChanges, CommentDTO, CommentTarget, InvestorDTO, InvestorProfileDTO, InvestorQuery, ListDTO,
  ListQuery, ListSave, MarketOverviewDTO, Page, PortfolioDTO, PositionDTO, Rating, Side, StockDTO,
  StockQuery, TradeDTO, TrendingDTO, UserDTO,
} from '../types';

const PAGE_SIZE = 10;
const clone = <T,>(x: T): T => structuredClone(x);
const now = () => new Date().toISOString();
const SCORE: Record<Rating, number> = { STRONG_BUY: 2, BUY: 1, HOLD: 0, SELL: -1, STRONG_SELL: -2 };

function paginate<T>(all: T[], page = 1, pageSize = PAGE_SIZE): Page<T> {
  const p = Math.max(1, page);
  return { items: all.slice((p - 1) * pageSize, p * pageSize), total: all.length, page: p, pageSize };
}

export class MockApi implements Api {
  private users: MockUser[] = clone(USERS);
  private lists: ListDTO[] = clone(LISTS);
  private comments: Record<string, CommentDTO[]> = clone(COMMENTS);
  private portfolios = clone(PORTFOLIOS);
  private trades: Record<string, TradeDTO[]> = {};
  private me: MockUser | null = null;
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
  private stock(symbol: string): StockDTO {
    const s = STOCKS.find(x => x.symbol === symbol.toUpperCase());
    if (!s) throw new ApiError(404, 'Stock not found');
    return s;
  }
  private withPrices(l: ListDTO): ListDTO {
    return { ...l, items: l.items.map(i => ({ ...i, price: this.stock(i.symbol).price, dayChange: this.stock(i.symbol).dayChange })) };
  }
  private visibleList(id: string): ListDTO {
    const l = this.lists.find(x => x.id === id);
    // a draft must look like it does not exist to anyone but its owner (2.19)
    if (!l || (l.publishedAt === null && l.owner.id !== this.me?.id)) throw new ApiError(404, 'List not found');
    return l;
  }
  private ownList(id: string): ListDTO {
    const l = this.visibleList(id);
    if (l.owner.id !== this.requireMe().id) throw new ApiError(403, 'Not your list');
    return l;
  }
  private findComment(id: string): { c: CommentDTO; parent: CommentDTO[]; key: string } {
    for (const [key, arr] of Object.entries(this.comments)) {
      for (const c of arr) {
        if (c.id === id) return { c, parent: arr, key };
        const r = c.replies.find(x => x.id === id);
        if (r) return { c: r, parent: c.replies, key };
      }
    }
    throw new ApiError(404, 'Comment not found');
  }
  private positions(userId: string): PositionDTO[] {
    const p = this.portfolios[userId] ?? { cash: Rules.STARTING_CASH, holdings: {} };
    return Object.entries(p.holdings).map(([symbol, h]) => {
      const s = this.stock(symbol); const price = s.price ?? 0;
      return { symbol, name: s.name, shares: h.shares, avgCost: h.avgCost, price, dayChange: s.dayChange ?? 0,
        value: h.shares * price, gain: h.shares * (price - h.avgCost) };
    });
  }
  private equity(userId: string) {
    const cash = (this.portfolios[userId] ?? { cash: Rules.STARTING_CASH }).cash;
    return cash + this.positions(userId).reduce((s, p) => s + p.value, 0);
  }

  // ---------- accounts ----------
  async register(email: string, username: string, password: string, _avatar?: File): Promise<UserDTO> {
    await this.wait();
    if (this.users.some(u => u.email.toLowerCase() === email.toLowerCase())) throw new ApiError(409, 'That email is already registered', 'email');
    if (password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters', 'password');
    if (!username.trim()) throw new ApiError(400, 'User name cannot be blank', 'username');
    const u: MockUser = { id: this.newId('u'), email: email.trim().toLowerCase(), password, username: username.trim(), avatarUrl: null, isSharingPortfolio: true };
    this.users.push(u);
    this.portfolios[u.id] = { cash: Rules.STARTING_CASH, holdings: {} };
    return this.toUserDTO(u, true);
  }
  async login(email: string, password: string) {
    await this.wait();
    const u = this.users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
    if (!u) throw new ApiError(401, 'Invalid email or password.');   // same message for both cases (2.2)
    this.me = u;
    return this.toUserDTO(u, true);
  }
  async logout() { await this.wait(); this.me = null; }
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
    
    if (ch.isSharingPortfolio !== undefined) me.isSharingPortfolio = ch.isSharingPortfolio;
    return this.toUserDTO(me, true);
  }

  // ---------- markets ----------
  async getMarketOverview(): Promise<MarketOverviewDTO> {
    await this.wait();
    const priced = STOCKS.filter(s => s.dayChange !== null && s.type === 'stock');
    const avg = (xs: StockDTO[]) => xs.reduce((a, s) => a + (s.dayChange ?? 0), 0) / Math.max(1, xs.length);
    const indexes = ['S&P 500', 'Dow 30', 'NASDAQ'].map(name => {
      const m = priced.filter(s => s.indexes.includes(name));
      return { name, averageChange: avg(m), up: m.filter(s => (s.dayChange ?? 0) > 0).length, down: m.filter(s => (s.dayChange ?? 0) < 0).length };
    });
    const sectors = [...new Set(priced.map(s => s.sector))].map(sector => ({ sector, averageChange: avg(priced.filter(s => s.sector === sector)) }));
    const by = (f: (s: StockDTO) => number) => [...priced].sort((a, b) => f(b) - f(a)).slice(0, 5);
    return { asOfDate: AS_OF, indexes, sectors, gainers: by(s => s.dayChange ?? 0), losers: by(s => -(s.dayChange ?? 0)), mostActive: by(s => s.volume ?? 0) };
  }
  async findStocks(q: StockQuery) {
    await this.wait();
    const t = (q.text ?? '').trim().toLowerCase();
    let r = STOCKS.filter(s =>
      (!t || s.symbol.toLowerCase().includes(t) || s.name.toLowerCase().includes(t)) &&
      (!q.index || s.indexes.includes(q.index)) && (!q.sector || s.sector === q.sector) && (!q.type || s.type === q.type) &&
      (q.min === undefined || (s.price ?? -1) >= q.min) && (q.max === undefined || (s.price ?? Infinity) <= q.max));
    const [field, dir] = (q.sort ?? 'symbol-asc').split('-') as [keyof StockDTO, string];
    r = [...r].sort((a, b) => {
      const x = a[field] as string | number | null, y = b[field] as string | number | null;
      if (x === null) return 1; if (y === null) return -1;          // unpriced stocks always last
      const c = x < y ? -1 : x > y ? 1 : 0;
      return dir === 'desc' ? -c : c;
    });
    return paginate(r, q.page);
  }
  async getStock(symbol: string) {
    await this.wait();
    const s = this.stock(symbol);
    const p = s.price ?? 0;
    const ratings = this.lists.filter(l => l.publishedAt).flatMap(l => l.items).filter(i => i.symbol === s.symbol);
    const targets = ratings.map(r => r.targetPrice).filter((x): x is number => x !== null);
    return { ...s,
      statistics: { open: p * 0.99, dayHigh: p * 1.01, dayLow: p * 0.98, week52High: p * 1.3, week52Low: p * 0.7, avgVolume: s.volume, marketCap: s.type === 'ETF' ? null : p * 2.4e9, peRatio: s.type === 'ETF' ? null : 28.4, asOfDate: AS_OF },
      returns: { oneWeek: 1.2, oneMonth: -3.4, threeMonth: 8.1, sixMonth: 12.5, oneYear: s.symbol === 'DUOL' ? null : 24.9 },
      fundamentals: s.type === 'ETF' ? null : { revenue: 4.1e10, netIncome: 9.3e9, eps: 3.12, totalAssets: 1.2e11, liabilities: 6.0e10, equity: 6.0e10 },
      ratingsSummary: {
        strongBuy: ratings.filter(r => r.rating === 'STRONG_BUY').length, buy: ratings.filter(r => r.rating === 'BUY').length,
        hold: ratings.filter(r => r.rating === 'HOLD').length, sell: ratings.filter(r => r.rating === 'SELL').length,
        strongSell: ratings.filter(r => r.rating === 'STRONG_SELL').length,
        averageTarget: targets.length ? targets.reduce((a, b) => a + b, 0) / targets.length : null },
    };
  }

  // ---------- trending (current opinion = rating in that user's most recent published list) ----------
  async getTrending(): Promise<TrendingDTO[]> {
    await this.wait();
    const opinion = new Map<string, Rating>();   // key `${userId}|${symbol}`
    const published = this.lists.filter(l => l.publishedAt).sort((a, b) => a.publishedAt!.localeCompare(b.publishedAt!));
    for (const l of published) for (const i of l.items) opinion.set(`${l.owner.id}|${i.symbol}`, i.rating);
    const agg = new Map<string, { score: number; n: number; bull: number; bear: number }>();
    for (const [k, r] of opinion) {
      const sym = k.split('|')[1]; const a = agg.get(sym) ?? { score: 0, n: 0, bull: 0, bear: 0 };
      a.score += SCORE[r]; a.n++; if (SCORE[r] > 0) a.bull++; if (SCORE[r] < 0) a.bear++; agg.set(sym, a);
    }
    return [...agg.entries()].sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0])).slice(0, 25)
      .map(([symbol, a], i) => { const s = this.stock(symbol);
        return { rank: i + 1, symbol, name: s.name, score: a.score, investorCount: a.n, bullish: a.bull, bearish: a.bear, price: s.price, dayChange: s.dayChange }; });
  }

  // ---------- portfolio & trading ----------
  async getPortfolio(tradePage = 1): Promise<PortfolioDTO> {
    await this.wait();
    const me = this.requireMe();
    const positions = this.positions(me.id);
    const holdingsValue = positions.reduce((s, p) => s + p.value, 0);
    const cash = this.portfolios[me.id].cash;
    return { cash, holdingsValue, equity: cash + holdingsValue, totalReturnPercentage: Rules.totalReturn(cash + holdingsValue), asOfDate: AS_OF,
      positions, tradeHistory: paginate([...(this.trades[me.id] ?? [])].reverse(), tradePage) };
  }
  async trade(symbol: string, side: Side, shares: number) {
    await this.wait();
    const me = this.requireMe();
    const bad = Rules.validateShares(shares); if (bad) throw new ApiError(400, bad, 'shares');
    const s = this.stock(symbol); if (s.price === null) throw new ApiError(400, 'No price for this stock');
    const p = this.portfolios[me.id]; const total = Rules.estimateTotal(shares, s.price); const h = p.holdings[s.symbol];
    if (side === 'BUY') {
      const e = Rules.checkBuy(p.cash, total); if (e) throw new ApiError(400, e, 'shares');
      p.holdings[s.symbol] = h ? { shares: h.shares + shares, avgCost: Rules.newAverageCost(h.shares, h.avgCost, shares, s.price) } : { shares, avgCost: s.price };
      p.cash -= total;
    } else {
      const e = Rules.checkSell(h?.shares ?? 0, shares); if (e) throw new ApiError(400, e, 'shares');
      h.shares -= shares; if (h.shares === 0) delete p.holdings[s.symbol];   // avg cost unchanged on sell
      p.cash += total;
    }
    const t: TradeDTO = { date: now(), side, symbol: s.symbol, shares, price: s.price, total };
    (this.trades[me.id] ??= []).push(t);
    return t;
  }
  async startOver() {
    await this.wait();
    const me = this.requireMe();
    this.portfolios[me.id] = { cash: Rules.STARTING_CASH, holdings: {} };
    this.trades[me.id] = [];
  }

  // ---------- lists ----------
  async findLists(q: ListQuery) {
    await this.wait();
    const user = (q.user ?? '').trim().toLowerCase(); const sym = (q.symbol ?? '').trim().toUpperCase();
    let r: ListDTO[];
    if (!user && !sym) r = this.me ? this.lists.filter(l => l.owner.id === this.me!.id) : this.lists.filter(l => l.publishedAt);  // 2.19 exceptions
    else r = this.lists.filter(l => (l.publishedAt || l.owner.id === this.me?.id) &&
      (!user || l.owner.username.toLowerCase().includes(user)) && (!sym || l.items.some(i => i.symbol === sym)));
    const sort = q.sort ?? 'date-desc';
    const key = (l: ListDTO): string | number => sort.startsWith('likes') ? l.likeCount : sort.startsWith('user') ? l.owner.username.toLowerCase() : (l.publishedAt ?? l.savedAt);
    r = [...r].sort((a, b) => { const x = key(a), y = key(b); const c = x < y ? -1 : x > y ? 1 : 0; return sort.endsWith('desc') ? -c : c; });
    return paginate(r.map(l => this.withPrices(l)), q.page);
  }
  async getList(id: string) { await this.wait(); return this.withPrices(clone(this.visibleList(id))); }
  async getMyDrafts() {
    await this.wait();
    const me = this.requireMe();
    return this.lists.filter(l => l.owner.id === me.id && !l.publishedAt).sort((a, b) => b.savedAt.localeCompare(a.savedAt)).map(clone);
  }
  async createDraft() {
    await this.wait();
    const me = this.requireMe();
    const l: ListDTO = { id: this.newId('x'), owner: { id: me.id, username: me.username, avatarUrl: me.avatarUrl }, description: '',
      publishedAt: null, savedAt: now(), items: [], likeCount: 0, likedByMe: false, commentCount: 0 };
    this.lists.push(l); return clone(l);
  }
  async saveList(id: string, draft: ListSave, publish: boolean) {
    await this.wait();
    const l = this.ownList(id);
    if (l.publishedAt) throw new ApiError(409, 'A published list cannot be edited');
    const syms = draft.items.map(i => i.symbol);
    if (new Set(syms).size !== syms.length) throw new ApiError(400, 'A stock can only appear once in a list');
    if (publish && draft.items.length === 0) throw new ApiError(400, 'Add at least one stock before publishing');
    l.description = draft.description;
    l.items = draft.items.map((i, k) => ({ ...i, name: this.stock(i.symbol).name, position: k }));
    l.savedAt = now(); if (publish) l.publishedAt = now();
    return this.withPrices(clone(l));
  }
  async copyList(id: string) {
    await this.wait();
    const src = this.visibleList(id); const me = this.requireMe();
    const l: ListDTO = { ...clone(src), id: this.newId('x'), owner: { id: me.id, username: me.username, avatarUrl: me.avatarUrl },
      publishedAt: null, savedAt: now(), likeCount: 0, likedByMe: false, commentCount: 0 };
    this.lists.push(l); return clone(l);
  }
  async deleteList(id: string) {
    await this.wait();
    this.ownList(id);
    this.lists = this.lists.filter(l => l.id !== id);
    delete this.comments[`list:${id}`];
  }
  async addToDraft(draftId: string | 'new', symbol: string, rating: Rating) {
    const l = draftId === 'new' ? await this.createDraft() : (await this.wait(), this.ownList(draftId));
    const real = this.lists.find(x => x.id === l.id)!;
    if (real.publishedAt) throw new ApiError(409, 'Only drafts can be changed');
    const s = this.stock(symbol);
    if (real.items.some(i => i.symbol === s.symbol)) throw new ApiError(409, `${s.symbol} is already in this list`);
    real.items.push({ symbol: s.symbol, name: s.name, rating, targetPrice: null, note: '', position: real.items.length });
    real.savedAt = now();
    return clone(real);
  }
  async toggleListLike(id: string) {
    await this.wait();
    this.requireMe();
    const l = this.visibleList(id);
    l.likedByMe = !l.likedByMe; l.likeCount += l.likedByMe ? 1 : -1;
    return { liked: l.likedByMe, likeCount: l.likeCount };
  }

  // ---------- comments ----------
  private key(t: CommentTarget) { return t.kind === 'stock' ? `stock:${t.symbol.toUpperCase()}` : `list:${t.id}`; }
  async getComments(target: CommentTarget, sort: 'newest' | 'liked', page = 1) {
    await this.wait();
    if (target.kind === 'list') this.visibleList(target.id);
    const all = [...(this.comments[this.key(target)] ?? [])].sort((a, b) =>
      sort === 'liked' ? b.likeCount - a.likeCount : b.createdAt.localeCompare(a.createdAt));
    return paginate(clone(all).map(c => ({ ...c, replies: [...c.replies].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) })), page);
  }
  async postComment(target: CommentTarget, text: string, parentId?: string) {
    await this.wait();
    const me = this.requireMe();
    const t = text.trim();
    if (!t || t.length > 1000) throw new ApiError(400, 'Comments must be 1 to 1000 characters');
    const c: CommentDTO = { id: this.newId('x'), author: { id: me.id, username: me.username, avatarUrl: me.avatarUrl }, text: t,
      createdAt: now(), edited: false, likeCount: 0, likedByMe: false, replies: [] };
    if (parentId !== undefined) {
      const { c: parent } = this.findComment(parentId);
      parent.replies.push(c);
    } else {
      (this.comments[this.key(target)] ??= []).push(c);
      if (target.kind === 'list') { const l = this.lists.find(x => x.id === target.id); if (l) l.commentCount++; }
    }
    return clone(c);
  }
  async editComment(id: string, text: string) {
    await this.wait();
    const { c } = this.findComment(id);
    if (c.author.id !== this.requireMe().id) throw new ApiError(403, 'You can only edit your own comments');
    const t = text.trim(); if (!t || t.length > 1000) throw new ApiError(400, 'Comments must be 1 to 1000 characters');
    c.text = t; c.edited = true; return clone(c);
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
    return { liked: c.likedByMe, likeCount: c.likeCount };
  }

  // ---------- investors ----------
  private investor(u: MockUser, ranks: Map<string, number>): InvestorDTO {
    return { id: u.id, username: u.username, avatarUrl: u.avatarUrl, rank: u.isSharingPortfolio ? ranks.get(u.id) ?? null : null,
      totalReturn: u.isSharingPortfolio ? Rules.totalReturn(this.equity(u.id)) : null,
      publishedListCount: this.lists.filter(l => l.owner.id === u.id && l.publishedAt).length };
  }
  private ranks() {
    const shared = this.users.filter(u => u.isSharingPortfolio).sort((a, b) => this.equity(b.id) - this.equity(a.id));
    return new Map(shared.map((u, i) => [u.id, i + 1]));
  }
  async findInvestors(q: InvestorQuery) {
    await this.wait();
    const ranks = this.ranks(); const t = (q.text ?? '').trim().toLowerCase();
    let r = this.users.filter(u => !t || u.username.toLowerCase().includes(t)).map(u => this.investor(u, ranks));
    const sort = q.sort ?? 'return-desc';
    r = [...r].sort((a, b) => {
      if (sort.startsWith('return')) {                       // private investors always after ranked ones
        if (a.totalReturn === null) return 1; if (b.totalReturn === null) return -1;
        return sort.endsWith('desc') ? b.totalReturn - a.totalReturn : a.totalReturn - b.totalReturn;
      }
      const x = sort.startsWith('lists') ? a.publishedListCount : a.username.toLowerCase();
      const y = sort.startsWith('lists') ? b.publishedListCount : b.username.toLowerCase();
      const c = x < y ? -1 : x > y ? 1 : 0; return sort.endsWith('desc') ? -c : c;
    });
    return paginate(r, q.page);
  }
  async getInvestor(id: string, listPage = 1): Promise<InvestorProfileDTO> {
    await this.wait();
    const u = this.users.find(x => x.id === id); if (!u) throw new ApiError(404, 'Investor not found');
    const base = this.investor(u, this.ranks());
    const lists = this.lists.filter(l => l.owner.id === id && l.publishedAt).sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!));
    return { ...base, holdings: u.isSharingPortfolio ? this.positions(id) : null, lists: paginate(lists.map(l => this.withPrices(clone(l))), listPage, 6) };
  }
}