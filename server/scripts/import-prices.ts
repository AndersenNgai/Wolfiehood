import { DATABASE_URL, MASSIVE_API_KEY } from "../src/config";
import { closeDatabase, connectDatabase, query, withTransaction } from "../src/dataHandler";
import { readFile } from 'node:fs/promises';

const MASSIVE_URL = "https://api.massive.com/v2/aggs/grouped/locale/us/market/stocks";
const START_DATE = "2025-12-07";
const SLEEP_TIME_MS = 12100;
const CREATE_PRICES_TABLES_FILE = "../migrations/002_create_prices_tables.sql";

interface MassivePriceBar {
    T?: string; // Stock "ticker" symbol
    o?: number; // Open
    h?: number; // High
    l?: number; // Low
    c?: number; // Close
    v?: number; // Volume
}

interface GroupedDailyPricesResponse {
    status?: string;
    resultsCount?: number;
    results?: MassivePriceBar[];
}

interface PriceRecord {
    symbol: string;
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

function wait(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function formatUtcDate(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function parseUtcDate(dateText: string): Date {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText.trim());
    if (!match)
        throw new Error(`Invalid date "${dateText}". Expected YYYY-MM-DD.`);
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(Date.UTC(year, month, day));
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month || parsed.getUTCDate() !== day)
        throw new Error(`Invalid calendar date "${dateText}".`);
    return parsed;
}

function buildDateRange(startDate: string, endDate: string): string[] {
    const current = parseUtcDate(startDate);
    const end = parseUtcDate(endDate);
    if (current.getTime() > end.getTime())
        return [];

    const dates: string[] = [];
    while (current.getTime() <= end.getTime()) {
        dates.push(formatUtcDate(current));
        current.setUTCDate(current.getUTCDate() + 1);
    }
    return dates;
}

function normalizeSymbol(raw: string): string {
    return raw.trim().toUpperCase();
}

async function fetchDailyPrices(date: string, massiveApiKey: string, timeoutMs = 15000): Promise<MassivePriceBar[] | null> {
    const requestUrl = new URL(`${MASSIVE_URL}/${encodeURIComponent(date)}`);
    requestUrl.searchParams.set("adjusted", "true");
    requestUrl.searchParams.set("apiKey", massiveApiKey);

    while (true) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const response = await fetch(requestUrl.toString(), {
                method: "GET",
                signal: controller.signal,
                headers: {
                    "User-Agent": "Wolfiehood-CSE316/1.0",
                    Accept: "application/json",
                },
            });

            if (response.status === 429) {
                console.warn(`GET request for ${date} received HTTP code 429`);
                await wait(SLEEP_TIME_MS);
                continue;
            }

            if (response.status === 403) {
                console.warn(`Prices for ${date} have not come out yet (403).`);
                return null;
            }

            if (!response.ok) {
                throw new Error(`HTTP ${response.status} (${response.statusText})`);
            }

            const payload = (await response.json()) as GroupedDailyPricesResponse;
            if (!Array.isArray(payload.results)) {
                return [];
            }
            return payload.results;
        } catch (err) {
            const reason = err instanceof Error
                ? err.name === "AbortError"
                    ? `Request timed out after ${timeoutMs}ms`
                    : err.message
                : String(err);
            throw new Error(`Could not fetch prices for ${date}: ${reason}`);
        } finally {
            clearTimeout(timer);
        }
    }
}

function filterAndMapBars(
    date: string,
    dailyBars: MassivePriceBar[],
    universeSymbols: Set<string>
): PriceRecord[] {
    const priceRecords: PriceRecord[] = [];

    for (const bar of dailyBars) {
        const ticker = bar.T ?? "";
        if (!ticker) continue;

        const symbol = normalizeSymbol(ticker);
        if (!universeSymbols.has(symbol)) continue;

        const open = bar.o;
        const high = bar.h;
        const low = bar.l;
        const close = bar.c;
        const volume = bar.v ?? 0;

        if (
            typeof open !== "number" || !Number.isFinite(open) ||
            typeof high !== "number" || !Number.isFinite(high) ||
            typeof low !== "number" || !Number.isFinite(low) ||
            typeof close !== "number" || !Number.isFinite(close) ||
            typeof volume !== "number" || !Number.isFinite(volume)
        ) {
            continue;
        }

        priceRecords.push({
            symbol,
            date,
            open,
            high,
            low,
            close,
            volume,
        });
    }

    return priceRecords;
}

async function preparePriceTablesAndGetUniverseSymbols(createTablesSql: string): Promise<Set<string>> {
    let databaseSymbols: string[] = [];
    await withTransaction(async (client) => {
        const stocksTable = await client.query<{ stocks_table: string | null }>(
            "SELECT to_regclass('stocks')::text AS stocks_table"
        );
        if (!stocksTable.rows[0]?.stocks_table) {
            throw new Error("Stocks table not found; run import:universe before import:prices.");
        }

        const stocks = await client.query<{ symbol: string }>("SELECT symbol FROM stocks");
        if (stocks.rows.length === 0) {
            throw new Error("Stocks universe is empty; run import:universe before import:prices.");
        }

        databaseSymbols = stocks.rows.map((row) => row.symbol);
        await client.query(createTablesSql);
    });

    const symbols = new Set<string>();
    for (const symbol of databaseSymbols) {
        const normalized = normalizeSymbol(symbol);
        if (normalized) {
            symbols.add(normalized);
        }
    }
    return symbols;
}

async function getCompletedImportDates(): Promise<Set<string>> {
    const rows = await query<{ date: string | Date }>(
        "SELECT date FROM successful_price_imports"
    );

    const completedDates = new Set<string>();
    for (const row of rows) {
        const iso = row.date instanceof Date
            ? formatUtcDate(row.date)
            : String(row.date).slice(0, 10);
        if (iso) {
            completedDates.add(iso);
        }
    }
    return completedDates;
}

async function savePricesForDate(date: string, priceRecords: PriceRecord[]): Promise<void> {
    await withTransaction(async (client) => {
        for (const price of priceRecords) {
            await client.query(
                `INSERT INTO prices (symbol, date, open, high, low, close, volume)
                 VALUES ($1, $2::date, $3, $4, $5, $6, $7)
                 ON CONFLICT (symbol, date) DO UPDATE SET
                     open = EXCLUDED.open,
                     high = EXCLUDED.high,
                     low = EXCLUDED.low,
                     close = EXCLUDED.close,
                     volume = EXCLUDED.volume`,
                [price.symbol, price.date, price.open, price.high, price.low, price.close, price.volume]
            );
        }

        await client.query(
            `INSERT INTO successful_price_imports (date)
             VALUES ($1::date)
             ON CONFLICT (date) DO UPDATE SET
                 completed_at = NOW()`,
            [date]
        );
    });
}

async function main(): Promise<void> {
    if (!DATABASE_URL)
        throw new Error("DATABASE_URL is missing from the environment.");
    const massiveApiKey = MASSIVE_API_KEY;
    if (!massiveApiKey)
        throw new Error("MASSIVE_API_KEY is missing from the environment.");

    const startDate = START_DATE;
    const endDate = formatUtcDate(new Date());
    const datesToCheck = buildDateRange(startDate, endDate);
    const createPricesTablesSql = await readFile(
        new URL(CREATE_PRICES_TABLES_FILE, import.meta.url),
        "utf8"
    );

    connectDatabase(DATABASE_URL);
    try {
        const universeSymbols = await preparePriceTablesAndGetUniverseSymbols(createPricesTablesSql);
        const completedDates = await getCompletedImportDates();
        const datesToImport = datesToCheck.filter((date) => !completedDates.has(date));

        console.log(
            `There are ${universeSymbols.size} stocks. Dates ${startDate} through ${endDate}: ` +
            `${datesToCheck.length} total, ${completedDates.size} already complete, ` +
            `${datesToImport.length} left to import.`
        );

        let totalPricesSaved = 0;
        let datesFetchedThisRun = 0;
        let dateNotAvailableYet: string | null = null;

        for (const date of datesToImport) {
            if (datesFetchedThisRun > 0) {
                await wait(SLEEP_TIME_MS);
            }
            const dailyBars = await fetchDailyPrices(date, massiveApiKey);
            if (dailyBars === null) {
                dateNotAvailableYet = date;
                break;
            }
            datesFetchedThisRun++;
            const pricesForDate = filterAndMapBars(date, dailyBars, universeSymbols);
            await savePricesForDate(date, pricesForDate);
            totalPricesSaved += pricesForDate.length;
            console.log(`Got ${pricesForDate.length} prices for ${date}`);
        }
        if (dateNotAvailableYet) {
            console.log(`${dateNotAvailableYet} was left unfinished. Run the script again later to retry it.`);
        } else {
            console.log(`All prices exist as of today. This run, got ${datesFetchedThisRun} new dates and ${totalPricesSaved} new prices.`);
        }
    } finally {
        await closeDatabase();
    }
}

main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Price import failed: ${message}`);
    process.exit(1);
});
