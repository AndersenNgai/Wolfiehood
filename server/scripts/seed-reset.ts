import bcrypt from 'bcrypt';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PoolClient } from 'pg';
import { DATABASE_URL } from '../src/config';
import { closeDatabase, connectDatabase, query, withTransaction } from '../src/dataHandler';

const REQUIRED_TABLES = [
    'stocks', 'prices', 'fundamentals',
    'users', 'holdings', 'trades', 'lists', 'list_items', 'comments', 'list_likes', 'comment_likes'] as const;
const MARKET_TABLES_TO_KEEP = new Set(['stocks', 'successful_price_imports', 'prices', 'fundamentals']);
const USER_COUNT = 500;
const LIST_COUNT = 2000;
const COMMENT_COUNT = 20000;
const TRADE_COUNT = 50000;
const LIST_LIKE_COUNT = 6000;
const COMMENT_LIKE_COUNT = 6000;
const TRADES_PER_USER = TRADE_COUNT / USER_COUNT;
const MAX_PRICE_HISTORY_PER_STOCK = 90;
const DEFAULT_PASSWORD = 'password-123';
const SEEDED_BCRYPT_SALT = '$2b$10$abcdefghijklmnopqrstuu';
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const MONEY_SCALE = 10000n;
const FORENAMES = `Quincy Liam Olivia Noah Emma Oliver Charlotte Amelia Elijah James Sophia William Isabella Benjamin Mia Lucas Evelyn Henry Harper Theodore Camila Jack Gianna Levi Abigail Alexander Luna Jackson Ella Mateo Elizabeth Daniel Sofia Michael Emily Mason Avery Sebastian Mila Ethan Scarlett Logan Eleanor Owen Madison Samuel Layla Jacob Penelope Asher Aria Aiden Chloe John Grace Joseph Ellie Wyatt Nora David Hazel Leo Zoey Luke Riley Julian Victoria Hudson Lily Grayson Aurora Matthew Violet Ezra Nova Gabriel Hannah Carter Emilia Isaac Zoe Jayden Stella Luca Everly Anthony Isla Dylan Leah Lincoln Lillian Thomas Addison Maverick Willow Elias Lucy Josiah Paisley Charles Natalie Caleb Naomi Christopher Eliana Ezekiel Brooklyn Miles Elena Jaxon Aubrey Isaiah Claire Andrew Ivy Joshua Kinsley Nathan Audrey Nolan Maya Adrian Genesis Cameron Skylar Santiago Bella Eli Aaliyah Aaron Madelyn Ryan Savannah Angel Anna Cooper Delilah Waylon Serenity Easton Caroline Kai Kennedy Christian Valentina Landon Ruby Colton Sophie Roman Alice Axel Gabriella Brooks Sadie Jonathan Ariana Robert Allison Jameson Hailey Ian Autumn Everett Nevaeh Greyson Natalia Wesley Quinn Jeremiah Josephine Hunter Sarah Leonardo Cora Jordan Emery Jose Samantha Bennett Piper Silas Leilani Nicholas Eva Parker Everleigh Beau Madeline Weston Lydia Austin Jade Connor Peyton Carson Brielle Dominic Adeline Xavier Vivian Aurelia Caspian Evangeline Thaddeus Seraphina Atticus`.split(/\s+/);
const SURNAMES = `Smith Johnson Williams Brown Jones Garcia Miller Davis Rodriguez Martinez Hernandez Lopez Gonzalez Wilson Anderson Thomas Taylor Moore Jackson Martin Lee Perez Thompson White Harris Sanchez Clark Ramirez Lewis Robinson Walker Young Allen King Wright Scott Torres Nguyen Hill Flores Green Adams Nelson Baker Hall Rivera Campbell Mitchell Carter Roberts Gomez Phillips Evans Turner Diaz Parker Cruz Edwards Collins Reyes Stewart Morris Morales Murphy Cook Rogers Gutierrez Ortiz Morgan Cooper Peterson Bailey Reed Kelly Howard Ramos Kim Cox Ward Richardson Watson Brooks Chavez Wood James Bennett Gray Mendoza Ruiz Hughes Price Alvarez Castillo Sanders Patel Myers Long Ross Foster Jimenez Powell Jenkins Perry Russell Sullivan Bell Coleman Butler Henderson Barnes Gonzales Fisher Vasquez Simmons Romero Jordan Patterson Alexander Hamilton Graham Reynolds Griffin Wallace Moreno West Cole Hayes Bryant Herrera Gibson Ellis Tran Medina Aguilar Stevens Murray Ford Castro Marshall Owens Harrison Fernandez McDonald Woods Washington Kennedy Wells Vargas Henry Chen Freeman Webb Tucker Guzman Burns Crawford Olson Simpson Porter Hunter Gordon Mendez Silva Shaw Snyder Mason Dixon Munoz Hunt Hicks Holmes Palmer Wagner Black Robertson Boyd Rose Stone Salazar Fox Warren Mills Meyer Rice Schmidt Garza Daniels Ferguson Nichols Stephens Soto Weaver Ryan Gardner Payne Grant Dunn Kelley Spencer Hawkins Abernathy Beauchamp Callaghan Davenport Featherstone Gallowglass Hathaway Kensington Lovelace Merriweather Nightingale Pendelton Quicksilver Ravenscroft Sinclair Thistlethwaite Underwood Vanderbilt Weatherby Yarborough`.split(/\s+/);

interface TableRow { table_name: string; relkind: string; }
interface MarketBarRow { symbol: string; date: string; close: string; }
interface LatestVolumeRow { symbol: string; volume: string; }
interface MarketBar { symbol: string; date: string; close: string; closeUnits: bigint; }
interface SeedUser {
    id: string;
    email: string;
    username: string;
    password_hash: string;
    share_portfolio: boolean;
    cash: string;
}
interface HoldingState { shares: number; averageCostUnits: bigint; }
interface SeedHolding { user_id: string; symbol: string; shares: number; average_cost: string; }
interface SeedTrade {
    id: string;
    user_id: string;
    symbol: string;
    type: 'BUY' | 'SELL';
    shares: number;
    price: string;
    executed_at: string;
}
interface SeedList {
    id: string;
    user_id: string;
    title: string;
    description: string | null;
    created_at: string;
    updated_at: string;
    published_at: string | null;
    popularity: number;
}
interface SeedListItem {
    list_id: string;
    symbol: string;
    rating: number;
    target_price: string | null;
    note: string | null;
    position: number;
}
interface SeedComment {
    id: string;
    user_id: string;
    parent_id: string | null;
    list_id: string | null;
    symbol: string | null;
    content: string;
    created_at: string;
    popularity: number;
}
interface SeedListLike { user_id: string; list_id: string; }
interface SeedCommentLike { user_id: string; comment_id: string; }

export async function seedReset(seed: number): Promise<void> {
    if (!Number.isSafeInteger(seed)) throw new Error('Seed must be an integer.');
    const tablesToTruncate = await assertResetPreconditions();

    const market = await readMarketBars();
    if (market.symbols.length === 0 || market.allBars.length === 0) {
        throw new Error('Cannot seed trades: There are no closing prices for stocks.');
    }
    const openingCashUnits = 100000n * MONEY_SCALE;
    if (!market.allBars.some((bar) => bar.closeUnits <= openingCashUnits)) {
        throw new Error('Cannot seed trades: no historical closing price is affordable.');
    }

    const random = new SeededRandom(seed);
    const generatedAt = new Date();
    generatedAt.setUTCHours(0, 0, 0, 0);
    const users = await createUsers(random);
    const usersByWeight = weighted(users.map((user, index) => ({
        value: user,
        weight: index < 25 ? 12 : 1,
    })), random);
    const ownerAssignments = createListOwners(users, usersByWeight, random);
    const { lists, listItems, publishedLists, listPicker } = createLists(ownerAssignments, market, users, random, generatedAt);
    const { trades, holdings, finalCash } = createTrades(users, market, random, generatedAt);
    verifyTradeLedger(users, trades, holdings, finalCash);
    for (const user of users) user.cash = formatUnits(finalCash.get(user.id) ?? openingCashUnits);
    const { comments, replies, commentsAll } = createComments(usersByWeight, listPicker, market, random, generatedAt);
    const listLikes = createListLikes(users, publishedLists, random);
    const commentLikes = createCommentLikes(users, commentsAll, random);

    if (users.length < USER_COUNT || lists.length < LIST_COUNT || comments.length + replies.length < COMMENT_COUNT
        || trades.length < TRADE_COUNT || listLikes.length + commentLikes.length < 10000) {
        throw new Error('Generated sample data did not meet the required minimum counts.');
    }

    await withTransaction(async (client) => {
        await client.query(`TRUNCATE TABLE ${tablesToTruncate.map(quotePublicTable).join(', ')}`);
        await insertJsonRows(client, `
            INSERT INTO users (id, email, username, password_hash, share_portfolio, cash)
            SELECT id, email, username, password_hash, share_portfolio, cash
            FROM jsonb_to_recordset($1::jsonb) AS row_data(
                id uuid, email text, username text, password_hash text, share_portfolio boolean, cash numeric
            )
        `, users);
        await insertJsonRows(client, `
            INSERT INTO lists (id, user_id, title, description, created_at, updated_at, published_at)
            SELECT id, user_id, title, description, created_at, updated_at, published_at
            FROM jsonb_to_recordset($1::jsonb) AS row_data(
                id uuid, user_id uuid, title text, description text, created_at timestamptz,
                updated_at timestamptz, published_at timestamptz
            )
        `, lists);
        await insertJsonRows(client, `
            INSERT INTO list_items (list_id, symbol, rating, target_price, note, position)
            SELECT list_id, symbol, rating, target_price, note, position
            FROM jsonb_to_recordset($1::jsonb) AS row_data(
                list_id uuid, symbol text, rating integer, target_price numeric, note text, position integer
            )
        `, listItems);
        await insertJsonRows(client, `
            INSERT INTO trades (id, user_id, symbol, type, shares, price, executed_at)
            SELECT id, user_id, symbol, type, shares, price, executed_at
            FROM jsonb_to_recordset($1::jsonb) AS row_data(
                id uuid, user_id uuid, symbol text, type text, shares integer, price numeric, executed_at timestamptz
            )
        `, trades);
        await insertJsonRows(client, `
            INSERT INTO holdings (user_id, symbol, shares, average_cost)
            SELECT user_id, symbol, shares, average_cost
            FROM jsonb_to_recordset($1::jsonb) AS row_data(
                user_id uuid, symbol text, shares integer, average_cost numeric
            )
        `, holdings);
        await insertJsonRows(client, `
            INSERT INTO comments (id, user_id, parent_id, list_id, symbol, content, created_at)
            SELECT id, user_id, parent_id, list_id, symbol, content, created_at
            FROM jsonb_to_recordset($1::jsonb) AS row_data(
                id uuid, user_id uuid, parent_id uuid, list_id uuid, symbol text, content text, created_at timestamptz
            )
        `, comments);
        await insertJsonRows(client, `
            INSERT INTO comments (id, user_id, parent_id, list_id, symbol, content, created_at)
            SELECT id, user_id, parent_id, list_id, symbol, content, created_at
            FROM jsonb_to_recordset($1::jsonb) AS row_data(
                id uuid, user_id uuid, parent_id uuid, list_id uuid, symbol text, content text, created_at timestamptz
            )
        `, replies);
        await insertJsonRows(client, `
            INSERT INTO list_likes (user_id, list_id)
            SELECT user_id, list_id FROM jsonb_to_recordset($1::jsonb) AS row_data(user_id uuid, list_id uuid)
        `, listLikes);
        await insertJsonRows(client, `
            INSERT INTO comment_likes (user_id, comment_id)
            SELECT user_id, comment_id FROM jsonb_to_recordset($1::jsonb) AS row_data(user_id uuid, comment_id uuid)
        `, commentLikes);
    });
}

async function assertResetPreconditions(): Promise<string[]> {
    const found = await query<TableRow>(`
        SELECT relation.relname AS table_name, relation.relkind
        FROM pg_class AS relation
        JOIN pg_namespace AS schema ON schema.oid = relation.relnamespace
        WHERE schema.nspname = 'public' AND relation.relkind IN ('r', 'p')
    `);
    const ordinaryTables = new Map(found.map((table) => [table.table_name, table.relkind]));
    const missing = REQUIRED_TABLES.filter((name) => ordinaryTables.get(name) !== 'r');
    if (missing.length > 0) {
        throw new Error(`Cannot reset sample data. Tables are missing: ${missing.join(', ')}.`);
    }
    if (ordinaryTables.has('successful_price_imports') && ordinaryTables.get('successful_price_imports') !== 'r') {
        throw new Error('Cannot reset sample data; successful_price_imports must be an ordinary table.');
    }
    return found
        .filter((table) => table.relkind === 'r' && !MARKET_TABLES_TO_KEEP.has(table.table_name))
        .map((table) => table.table_name)
        .sort();
}

async function readMarketBars(): Promise<{ symbols: string[]; bySymbol: Map<string, MarketBar[]>; allBars: MarketBar[] }> {
    const symbolRows = await query<LatestVolumeRow>(`
        SELECT stock.symbol, latest.volume::text AS volume
        FROM stocks AS stock
        JOIN LATERAL (
            SELECT price.volume
            FROM prices AS price
            WHERE price.symbol = stock.symbol AND price.close > 0
            ORDER BY price.date DESC
            LIMIT 1
        ) AS latest ON TRUE
        ORDER BY latest.volume DESC, stock.symbol ASC
    `);
    const barRows = await query<MarketBarRow>(`
        SELECT stock.symbol, recent.date::text AS date, recent.close::text AS close
        FROM stocks AS stock
        CROSS JOIN LATERAL (
            SELECT price.date, price.close
            FROM prices AS price
            WHERE price.symbol = stock.symbol AND price.close > 0
            ORDER BY price.date DESC
            LIMIT ${MAX_PRICE_HISTORY_PER_STOCK}
        ) AS recent
        ORDER BY stock.symbol, recent.date
    `);
    const bySymbol = new Map<string, MarketBar[]>();
    const allBars: MarketBar[] = [];
    for (const row of barRows) {
        const closeUnits = decimalToUnits(row.close);
        if (closeUnits <= 0n) continue;
        const bar = { ...row, closeUnits };
        const bars = bySymbol.get(row.symbol) ?? [];
        bars.push(bar);
        bySymbol.set(row.symbol, bars);
        allBars.push(bar);
    }
    const symbols = symbolRows.map((row) => row.symbol).filter((symbol) => bySymbol.has(symbol));
    return { symbols, bySymbol, allBars };
}

async function createUsers(random: SeededRandom): Promise<SeedUser[]> {
    const hashByPassword = new Map<string, string>();
    for (const password of ['12345678', 'abcdefgh', DEFAULT_PASSWORD]) {
        hashByPassword.set(password, await bcrypt.hash(password, SEEDED_BCRYPT_SALT));
    }
    const usernames = new Set(['Joe Shmo', 'Jane Doe']);
    const generateUsername = (): string => {
        let username: string;
        do {
            username = `${FORENAMES[random.int(FORENAMES.length)]} ${SURNAMES[random.int(SURNAMES.length)]}`;
        } while (usernames.has(username));
        usernames.add(username);
        return username;
    };
    const users: SeedUser[] = [];
    for (let index = 0; index < USER_COUNT; index++) {
        const account = index === 0
            ? { email: 'joe@shmo.com', username: 'Joe Shmo', password: '12345678' }
            : index === 1
                ? { email: 'jane@doe.com', username: 'Jane Doe', password: 'abcdefgh' }
                : { email: `investor${String(index).padStart(3, '0')}@example.com`, username: generateUsername(), password: DEFAULT_PASSWORD };
        users.push({
            id: random.uuid(),
            email: account.email,
            username: account.username,
            password_hash: hashByPassword.get(account.password)!,
            share_portfolio: random.int(100) < 82,
            cash: '100000.0000',
        });
    }
    return users;
}

function createListOwners(users: SeedUser[], weightedUsers: WeightedPicker<SeedUser>, random: SeededRandom): SeedUser[] {
    const owners = users.flatMap((user) => [user, user]);
    for (let index = owners.length; index < LIST_COUNT; index++) owners.push(weightedUsers.pick());
    random.shuffle(owners);
    return owners;
}

function createLists(
    owners: SeedUser[],
    market: { symbols: string[]; bySymbol: Map<string, MarketBar[]> },
    users: SeedUser[],
    random: SeededRandom,
    generatedAt: Date,
): { lists: SeedList[]; listItems: SeedListItem[]; publishedLists: SeedList[]; listPicker: WeightedPicker<SeedList> } {
    const countsByOwner = new Map<string, number>();
    for (const owner of owners) countsByOwner.set(owner.id, (countsByOwner.get(owner.id) ?? 0) + 1);
    const ownerOrdinal = new Map<string, number>();
    const stockPicker = weighted(market.symbols.map((symbol, index) => ({
        value: symbol,
        weight: index < 25 ? 30 : index < 100 ? 8 : 1,
    })), random);
    const usersById = new Map(users.map((user, index) => [user.id, index]));
    const lists: SeedList[] = [];
    const listItems: SeedListItem[] = [];

    for (const owner of owners) {
        const ordinal = ownerOrdinal.get(owner.id) ?? 0;
        ownerOrdinal.set(owner.id, ordinal + 1);
        const ownerCount = countsByOwner.get(owner.id)!;
        const ageDays = ownerCount === 1 ? 1 : 90 * (1 - ordinal / (ownerCount - 1)) + random.int(0, 10) / 10;
        const createdAt = new Date(generatedAt.getTime() - ageDays * DAY_MS);
        const updatedAt = new Date(Math.min(generatedAt.getTime(), createdAt.getTime() + random.int(0, 18) * 60 * MINUTE_MS));
        const userIndex = usersById.get(owner.id) ?? 0;
        const popularity = userIndex < 25 ? 12 : 1;
        const published = ordinal < ownerCount - 1 || random.int(100) >= 25;
        const publishedAt = published ? new Date(Math.min(generatedAt.getTime(), updatedAt.getTime() + random.int(0, 90) * MINUTE_MS)) : null;
        const list: SeedList = {
            id: random.uuid(),
            user_id: owner.id,
            title: `Investment ideas ${ordinal + 1}`,
            description: random.int(3) === 0 ? null : 'A seeded collection of investment opinions.',
            created_at: createdAt.toISOString(),
            updated_at: updatedAt.toISOString(),
            published_at: publishedAt?.toISOString() ?? null,
            popularity: popularity * (published ? 2 : 1),
        };
        lists.push(list);

        const itemCount = Math.min(market.symbols.length, random.int(8, 15));
        const chosen = chooseUnique(stockPicker, itemCount, random);
        chosen.forEach((symbol, position) => {
            const bars = market.bySymbol.get(symbol)!;
            const latest = bars[bars.length - 1];
            const targetPrice = random.int(100) < 35
                ? formatUnits((latest.closeUnits * BigInt(random.int(8000, 14000)) + 5000n) / 10000n)
                : null;
            listItems.push({
                list_id: list.id,
                symbol,
                rating: random.int(5) - 2,
                target_price: targetPrice,
                note: random.int(4) === 0 ? 'Seeded research note.' : null,
                position,
            });
        });
    }

    const publishedLists = lists.filter((list) => list.published_at !== null);
    const listPicker = weighted(publishedLists.map((list) => ({ value: list, weight: list.popularity })), random);
    return { lists, listItems, publishedLists, listPicker };
}

function createTrades(
    users: SeedUser[],
    market: { symbols: string[]; bySymbol: Map<string, MarketBar[]>; allBars: MarketBar[] },
    random: SeededRandom,
    generatedAt: Date,
): { trades: SeedTrade[]; holdings: SeedHolding[]; finalCash: Map<string, bigint> } {
    const symbolPicker = weighted(market.symbols.map((symbol, index) => ({
        value: symbol,
        weight: index < 25 ? 40 : index < 100 ? 10 : 1,
    })), random);
    const cheapestFirst = [...market.allBars].sort((left, right) => compareBigInt(left.closeUnits, right.closeUnits));
    const trades: SeedTrade[] = [];
    const holdings: SeedHolding[] = [];
    const finalCash = new Map<string, bigint>();
    const openingCash = 100000n * MONEY_SCALE;

    for (const user of users) {
        let cash = openingCash;
        const accountHoldings = new Map<string, HoldingState>();
        for (let tradeIndex = 0; tradeIndex < TRADES_PER_USER; tradeIndex++) {
            const shouldSell = accountHoldings.size > 0 && (cash < MONEY_SCALE * 100n || random.int(100) < 32);
            if (shouldSell) {
                const owned = [...accountHoldings.entries()];
                const [symbol, holding] = owned[random.int(owned.length)];
                const bars = market.bySymbol.get(symbol)!;
                const bar = bars[random.int(bars.length)];
                const shares = random.int(1, holding.shares);
                cash += bar.closeUnits * BigInt(shares);
                const remainingShares = holding.shares - shares;
                if (remainingShares === 0) accountHoldings.delete(symbol);
                else holding.shares = remainingShares;
                trades.push(makeTrade(random, user.id, symbol, 'SELL', shares, bar.close, generatedAt, tradeIndex));
                continue;
            }

            const purchase = chooseAffordableBar(symbolPicker, market.bySymbol, cheapestFirst, cash, random);
            if (purchase === null) {
                if (accountHoldings.size === 0) throw new Error('A user cannot afford a first seeded trade at any historical close.');
                const owned = [...accountHoldings.entries()];
                const [symbol, holding] = owned[random.int(owned.length)];
                const bar = market.bySymbol.get(symbol)![random.int(market.bySymbol.get(symbol)!.length)];
                const shares = random.int(1, holding.shares);
                cash += bar.closeUnits * BigInt(shares);
                const remainingShares = holding.shares - shares;
                if (remainingShares === 0) accountHoldings.delete(symbol);
                else holding.shares = remainingShares;
                trades.push(makeTrade(random, user.id, symbol, 'SELL', shares, bar.close, generatedAt, tradeIndex));
                continue;
            }

            const maxAffordable = Number(cash / purchase.closeUnits);
            const shares = random.int(1, Math.min(10, maxAffordable));
            const total = purchase.closeUnits * BigInt(shares);
            cash -= total;
            const previous = accountHoldings.get(purchase.symbol);
            if (previous) {
                const combinedShares = previous.shares + shares;
                const weightedCost = previous.averageCostUnits * BigInt(previous.shares) + purchase.closeUnits * BigInt(shares);
                previous.averageCostUnits = (weightedCost + BigInt(combinedShares) / 2n) / BigInt(combinedShares);
                previous.shares = combinedShares;
            } else {
                accountHoldings.set(purchase.symbol, { shares, averageCostUnits: purchase.closeUnits });
            }
            trades.push(makeTrade(random, user.id, purchase.symbol, 'BUY', shares, purchase.close, generatedAt, tradeIndex));
        }

        finalCash.set(user.id, cash);
        for (const [symbol, holding] of accountHoldings) {
            if (holding.shares <= 0) throw new Error('Seed generation found a non-positive holding.');
            holdings.push({
                user_id: user.id,
                symbol,
                shares: holding.shares,
                average_cost: formatUnits(holding.averageCostUnits),
            });
        }
    }
    return { trades, holdings, finalCash };
}

function verifyTradeLedger(
    users: SeedUser[],
    trades: SeedTrade[],
    holdings: SeedHolding[],
    expectedCash: Map<string, bigint>,
): void {
    const openingCash = 100000n * MONEY_SCALE;
    const cashByUser = new Map(users.map((user) => [user.id, openingCash]));
    const sharesByUser = new Map<string, Map<string, HoldingState>>();

    for (const trade of trades) {
        const priceUnits = decimalToUnits(trade.price);
        const totalUnits = priceUnits * BigInt(trade.shares);
        const cash = cashByUser.get(trade.user_id);
        if (cash === undefined) throw new Error('A seeded trade refers to a missing user.');
        const account = sharesByUser.get(trade.user_id) ?? new Map<string, HoldingState>();
        sharesByUser.set(trade.user_id, account);

        if (trade.type === 'BUY') {
            if (cash < totalUnits) throw new Error('A seeded buy would make the user cash balance negative.');
            cashByUser.set(trade.user_id, cash - totalUnits);
            const existing = account.get(trade.symbol);
            if (existing) {
                const combinedShares = existing.shares + trade.shares;
                const weightedCost = existing.averageCostUnits * BigInt(existing.shares)
                    + priceUnits * BigInt(trade.shares);
                existing.averageCostUnits = (weightedCost + BigInt(combinedShares) / 2n) / BigInt(combinedShares);
                existing.shares = combinedShares;
            } else {
                account.set(trade.symbol, { shares: trade.shares, averageCostUnits: priceUnits });
            }
        } else {
            const existing = account.get(trade.symbol);
            if (!existing || existing.shares < trade.shares) {
                throw new Error('A seeded sell would make the user shares negative.');
            }
            cashByUser.set(trade.user_id, cash + totalUnits);
            existing.shares -= trade.shares;
            if (existing.shares === 0) account.delete(trade.symbol);
        }
    }

    const expectedHoldings = new Map(holdings.map((holding) => [
        `${holding.user_id}:${holding.symbol}`,
        { shares: holding.shares, averageCostUnits: decimalToUnits(holding.average_cost) },
    ]));
    for (const user of users) {
        if (cashByUser.get(user.id) !== expectedCash.get(user.id)) {
            throw new Error(`Seeded cash does not balance with ${user.email}'s trade history.`);
        }
        for (const [symbol, holding] of sharesByUser.get(user.id) ?? []) {
            const expected = expectedHoldings.get(`${user.id}:${symbol}`);
            if (!expected || expected.shares !== holding.shares || expected.averageCostUnits !== holding.averageCostUnits) {
                throw new Error(`Seeded holding ${symbol} does not balance with ${user.email}'s trade history.`);
            }
            expectedHoldings.delete(`${user.id}:${symbol}`);
        }
    }
    if (expectedHoldings.size > 0) throw new Error('The seed generated a holding without corresponding trades.');
}

function makeTrade(
    random: SeededRandom,
    userId: string,
    symbol: string,
    type: 'BUY' | 'SELL',
    shares: number,
    price: string,
    generatedAt: Date,
    index: number,
): SeedTrade {
    const hoursBeforeNow = (TRADES_PER_USER - index - 1) * 6;
    const executedAt = new Date(generatedAt.getTime() - hoursBeforeNow * 60 * MINUTE_MS);
    return { id: random.uuid(), user_id: userId, symbol, type, shares, price, executed_at: executedAt.toISOString() };
}

function chooseAffordableBar(
    symbolPicker: WeightedPicker<string>,
    barsBySymbol: Map<string, MarketBar[]>,
    cheapestFirst: MarketBar[],
    cash: bigint,
    random: SeededRandom,
): MarketBar | null {
    for (let attempt = 0; attempt < 24; attempt++) {
        const symbol = symbolPicker.pick();
        const bars = barsBySymbol.get(symbol)!;
        const bar = bars[random.int(bars.length)];
        if (bar.closeUnits <= cash) return bar;
    }
    let low = 0;
    let high = cheapestFirst.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if (cheapestFirst[middle].closeUnits <= cash) low = middle + 1;
        else high = middle;
    }
    return low === 0 ? null : cheapestFirst[random.int(low)];
}

function createComments(
    usersPicker: WeightedPicker<SeedUser>,
    listPicker: WeightedPicker<SeedList>,
    market: { symbols: string[] },
    random: SeededRandom,
    generatedAt: Date,
): { comments: SeedComment[]; replies: SeedComment[]; commentsAll: SeedComment[] } {
    const symbolPicker = weighted(market.symbols.map((symbol, index) => ({
        value: symbol,
        weight: index < 25 ? 30 : index < 100 ? 8 : 1,
    })), random);
    const rootCount = Math.floor(COMMENT_COUNT * 0.75);
    const replyCount = COMMENT_COUNT - rootCount;
    const comments: SeedComment[] = [];
    const replies: SeedComment[] = [];
    const parentComments = [
        'Revenue growth is accelerating, and margins look healthier every quarter.',
        'Bought the dip this morning—probably going to regret it by lunch.',
        'Anyone else think the valuation here is completely disconnected from reality?',
        'Solid free cash flow and low debt. Boring, reliable, and exactly what I want.',
        'Why does this always drop right after I buy it?',
        'The next earnings call is going to make or break this thesis.',
        'Long-term fundamentals are intact despite all the short-term noise.',
        'I have no idea what this company actually does, but the ticker looks cool.',
        'Trading at a steep discount compared to its historical multiples.',
        'Watching for a clean breakout above resistance before adding more.',
        'Management keeps overpromising and underdelivering on guidance.',
        'Diamond hands on this one until at least next year.',
        'Institutional ownership has been quietly creeping up over the past few months.',
        'Feels like everybody is already crowded into this trade.',
        'Strong balance sheet gives them plenty of runway even in a downturn.',
        'Just put half my simulated portfolio into this. Pray for me.',
        'Dividend yield is nice, though payout ratio is getting a little tight.',
        'Sector tailwinds should carry this higher through the end of the year.',
        'Sold too early last month and now I am chasing it back up.',
        'High P/E makes me nervous if growth slows down even slightly.',
        'Underrated pick that nobody on the leaderboard is talking about yet.',
        'Volume has been unusually heavy all week—something is brewing.',
        'Not touching this until the macro picture clears up a bit.',
        'Best risk-reward setup I have seen on the whole market lately.',
        "My cat walked across my keyboard and accidentally picked this, so I'm bullish.",
        'Operating expenses are rising faster than top-line revenue. Red flag.',
        'Keeping this as a core hold for the next five years.',
        'Everyone is panicking over nothing; the core business is doing fine.',
        'Took profits today—nobody ever went broke locking in gains.',
        'Still waiting for a better entry price before opening a position.',
    ];
    const replyComments = [
        'Completely agree, the fundamentals back this up.',
        'Same here, my timing on entries has been terrible all month.',
        'Fair point, though the market can stay irrational longer than you think.',
        'Glad someone else is looking at the balance sheet instead of just hype.',
        'Please let me know next time you buy so I can wait a day!',
        'Guidance is really all that matters at this point.',
        'Patience pays off with names like this.',
        'Honestly, that strategy works better than half the research on here.',
        'Cheap for a reason, or genuinely overlooked? Time will tell.',
        'Keep an eye on volume if it tests that level again.',
        'Credibility takes years to build and one bad quarter to lose.',
        'Bold move—hope it works out better than my last big bet.',
        "Good catch, I hadn't noticed the recent accumulation.",
        'When everyone agrees on a trade, it usually gets bumpy.',
        'Cash is king when rates stay elevated.',
        "Respect the conviction, even if I wouldn't take that much risk.",
        'As long as cash flow covers it, I am not too worried.',
        'Agreed, the whole industry group has been showing relative strength.',
        'Been there—chasing green days never ends well for me.',
        'Valuation always matters eventually, especially when momentum fades.',
        'Shh, let me finish building my position before it hits Trending!',
        'Could just be end-of-month rebalancing, or actual news coming.',
        'Staying in cash is an underrated position sometimes.',
        'Curious what your target price is on this setup.',
        'Honestly, your cat might outperform half the leaderboard.',
        'Definitely something to watch on the next quarterly filing.',
        'Hard to argue with a long-term horizon here.',
        'Volatility is just the price of admission.',
        'Smart move—green is green, especially in this market.',
        'Let me know what price level you are targeting for an entry.',
    ];

    for (let index = 0; index < rootCount; index++) {
        const targetIsList = random.int(100) < 48;
        const targetList = targetIsList ? listPicker.pick() : null;
        const ageDays = random.int(2, 60);
        comments.push({
            id: random.uuid(),
            user_id: usersPicker.pick().id,
            parent_id: null,
            list_id: targetList?.id ?? null,
            symbol: targetList === null ? symbolPicker.pick() : null,
            content: parentComments[random.int(parentComments.length)],
            created_at: new Date(generatedAt.getTime() - ageDays * DAY_MS - random.int(0, 1439) * MINUTE_MS).toISOString(),
            popularity: targetList?.popularity ?? 1,
        });
    }
    for (let index = 0; index < replyCount; index++) {
        const parent = comments[random.int(comments.length)];
        const parentTime = Date.parse(parent.created_at);
        const replyTime = Math.min(generatedAt.getTime(), parentTime + random.int(1, 720) * MINUTE_MS);
        replies.push({
            id: random.uuid(),
            user_id: usersPicker.pick().id,
            parent_id: parent.id,
            list_id: parent.list_id,
            symbol: parent.symbol,
            content: replyComments[random.int(replyComments.length)],
            created_at: new Date(replyTime).toISOString(),
            popularity: parent.popularity,
        });
    }
    return { comments, replies, commentsAll: [...comments, ...replies] };
}

function createListLikes(users: SeedUser[], lists: SeedList[], random: SeededRandom): SeedListLike[] {
    const userPicker = weighted(users.map((user, index) => ({ value: user, weight: index < 25 ? 12 : 1 })), random);
    const listPicker = weighted(lists.map((list) => ({ value: list, weight: list.popularity })), random);
    const used = new Set<string>();
    const likes: SeedListLike[] = [];
    let attempts = 0;
    while (likes.length < LIST_LIKE_COUNT && attempts < LIST_LIKE_COUNT * 100) {
        attempts++;
        const list = listPicker.pick();
        const user = userPicker.pick();
        const key = `${user.id}:${list.id}`;
        if (user.id === list.user_id || used.has(key)) continue;
        used.add(key);
        likes.push({ user_id: user.id, list_id: list.id });
    }
    if (likes.length < LIST_LIKE_COUNT) throw new Error('Could not generate enough unique list likes.');
    return likes;
}

function createCommentLikes(users: SeedUser[], comments: SeedComment[], random: SeededRandom): SeedCommentLike[] {
    const userPicker = weighted(users.map((user, index) => ({ value: user, weight: index < 25 ? 12 : 1 })), random);
    const commentPicker = weighted(comments.map((comment) => ({ value: comment, weight: comment.popularity })), random);
    const used = new Set<string>();
    const likes: SeedCommentLike[] = [];
    let attempts = 0;
    while (likes.length < COMMENT_LIKE_COUNT && attempts < COMMENT_LIKE_COUNT * 100) {
        attempts++;
        const comment = commentPicker.pick();
        const user = userPicker.pick();
        const key = `${user.id}:${comment.id}`;
        if (user.id === comment.user_id || used.has(key)) continue;
        used.add(key);
        likes.push({ user_id: user.id, comment_id: comment.id });
    }
    if (likes.length < COMMENT_LIKE_COUNT) throw new Error('Could not generate enough unique comment likes.');
    return likes;
}

async function insertJsonRows(client: PoolClient, insertSql: string, rows: unknown[]): Promise<void> {
    const batchSize = 5000;
    for (let start = 0; start < rows.length; start += batchSize) {
        const batch = rows.slice(start, start + batchSize);
        await client.query(insertSql, [JSON.stringify(batch)]);
    }
}

function chooseUnique(picker: WeightedPicker<string>, count: number, random: SeededRandom): string[] {
    const chosen = new Set<string>();
    while (chosen.size < count) chosen.add(picker.pick());
    return [...chosen];
}

interface WeightedEntry<T> { value: T; weight: number; }
interface WeightedPicker<T> { pick(): T; }

function weighted<T>(entries: WeightedEntry<T>[], random: SeededRandom): WeightedPicker<T> {
    const positive = entries.filter((entry) => entry.weight > 0);
    const total = positive.reduce((sum, entry) => sum + entry.weight, 0);
    if (total < 1) throw new Error('Cannot choose from an empty weighted set.');
    return {
        pick() {
            let choice = random.int(total);
            for (const entry of positive) {
                choice -= entry.weight;
                if (choice < 0) return entry.value;
            }
            return positive[positive.length - 1].value;
        },
    };
}

function decimalToUnits(value: string): bigint {
    const match = /^(\d+)(?:\.(\d+))?$/.exec(value);
    if (!match) throw new Error(`Unexpected price from PostgreSQL: ${value}`);
    const decimals = match[2] ?? '';
    if (decimals.length > 4 && /[^0]/.test(decimals.slice(4))) {
        throw new Error(`Price has more than four decimal places: ${value}`);
    }
    return BigInt(match[1]) * MONEY_SCALE + BigInt(decimals.slice(0, 4).padEnd(4, '0') || '0');
}

function formatUnits(value: bigint): string {
    const whole = value / MONEY_SCALE;
    const fractional = (value % MONEY_SCALE).toString().padStart(4, '0');
    return `${whole}.${fractional}`;
}

function compareBigInt(left: bigint, right: bigint): number {
    return left < right ? -1 : left > right ? 1 : 0;
}

function quotePublicTable(tableName: string): string {
    const escapedName = tableName.replaceAll('"', '""');
    return `public."${escapedName}"`;
}

class SeededRandom {
    private state: number;

    constructor(seed: number) {
        this.state = hashSeed(seed) || 0x6d2b79f5;
    }

    nextUint32(): number {
        let value = this.state;
        value ^= value << 13;
        value ^= value >>> 17;
        value ^= value << 5;
        this.state = value >>> 0;
        return this.state;
    }

    int(maxExclusive: number): number;
    int(minInclusive: number, maxInclusive: number): number;
    int(first: number, second?: number): number {
        if (second === undefined) return this.nextUint32() % first;
        return first + (this.nextUint32() % (second - first + 1));
    }

    uuid(): string {
        const bytes = new Uint8Array(16);
        for (let index = 0; index < bytes.length; index += 4) {
            const value = this.nextUint32();
            bytes[index] = value >>> 24;
            bytes[index + 1] = value >>> 16;
            bytes[index + 2] = value >>> 8;
            bytes[index + 3] = value;
        }
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    shuffle<T>(items: T[]): void {
        for (let index = items.length - 1; index > 0; index--) {
            const other = this.int(index + 1);
            [items[index], items[other]] = [items[other], items[index]];
        }
    }
}

function hashSeed(seed: number): number {
    let hash = 2166136261;
    for (const character of String(seed)) {
        hash ^= character.charCodeAt(0);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function readSeed(args: string[]): number {
    const flagIndex = args.findIndex((arg) => arg === '--seed');
    const inline = args.find((arg) => arg.startsWith('--seed='));
    const positional = args.find((arg) => /^-?\d+$/.test(arg));
    if (flagIndex < 0 && inline === undefined && process.env.npm_config_seed === undefined && positional === undefined) {
        return 1;
    }
    const raw = flagIndex >= 0
        ? args[flagIndex + 1]
        : inline?.slice('--seed='.length) ?? process.env.npm_config_seed ?? positional;
    if (raw === undefined || raw.trim() === '') {
        throw new Error('The --seed option needs an integer value.');
    }
    const seed = Number(raw);
    if (!Number.isSafeInteger(seed)) throw new Error('The seed must be a safe integer.');
    return seed;
}

function isMainModule(): boolean {
    return process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

async function main() {
    const seed = readSeed(process.argv.slice(2));
    connectDatabase(DATABASE_URL);
    try {
        await seedReset(seed);
        console.log(`Reset sample data with seed ${seed}.`);
    } finally {
        await closeDatabase();
    }
}

if (isMainModule()) {
    main().catch((error: unknown) => {
        console.error(`Sample-data reset failed: ${error instanceof Error ? error.message : error}`);
        process.exitCode = 1;
    });
}