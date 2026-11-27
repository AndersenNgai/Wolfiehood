import { DATABASE_URL, SEC_CONTACT_EMAIL } from "../src/config";
import { closeDatabase, connectDatabase, withTransaction } from "../src/dataHandler";
import { readFile } from "node:fs/promises";

const CREATE_FUNDAMENTALS_TABLE_FILE = "../migrations/003_create_fundamentals_table.sql";

const TICKERS_URL = "https://www.sec.gov/files/company_tickers.json"; // A ticker is the stock symbol
const FRAMES_URL = "https://data.sec.gov/api/xbrl/frames";
const USER_AGENT = `Wolfiehood-CSE316/1.0 (${SEC_CONTACT_EMAIL ?? ""})`;
const SLEEP_MS = 120;
const NOW = new Date();
const CURRENT_YEAR = NOW.getUTCFullYear();
const ANNUAL_FRAMES = [`CY${CURRENT_YEAR}`, `CY${CURRENT_YEAR - 1}`];

function buildInstantFrames(date: Date): string[] {
    let year = date.getUTCFullYear();
    let quarter = Math.floor(date.getUTCMonth() / 3);
    if (quarter === 0) {
        quarter = 4;
        year--;
    }
    const frames: string[] = [];

    for (let i = 0; i < 6; i++) {
        frames.push(`CY${year}Q${quarter}I`);
        quarter--;
        if (quarter === 0) {
            quarter = 4;
            year--;
        }
    }
    return frames;
}

const INSTANT_FRAMES = buildInstantFrames(NOW);

type FundamentalField = "revenue" | "net_income" | "eps" | "assets" | "liabilities" | "equity";

interface FieldConfig {
    unit: "USD" | "USD-per-shares";
    tagsByTaxonomy: Record<"us-gaap" | "ifrs-full", string[]>;
    periodType: "annual" | "instantaneous";
}

const FIELD_CONFIGS: Record<FundamentalField, FieldConfig> = {
    revenue: {
        unit: "USD",
        periodType: "annual",
        tagsByTaxonomy: {
            "us-gaap": ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"],
            "ifrs-full": ["Revenue"],
        },
    },
    net_income: {
        unit: "USD",
        periodType: "annual",
        tagsByTaxonomy: { "us-gaap": ["NetIncomeLoss", "ProfitLoss"], "ifrs-full": ["ProfitLoss"] },
    },
    eps: {
        unit: "USD-per-shares",
        periodType: "annual",
        tagsByTaxonomy: {
            "us-gaap": ["EarningsPerShareDiluted", "EarningsPerShareBasic"],
            "ifrs-full": ["DilutedEarningsLossPerShare", "BasicEarningsLossPerShare"],
        },
    },
    assets: {
        unit: "USD",
        periodType: "instantaneous",
        tagsByTaxonomy: { "us-gaap": ["Assets"], "ifrs-full": ["Assets"] },
    },
    liabilities: {
        unit: "USD",
        periodType: "instantaneous",
        tagsByTaxonomy: { "us-gaap": ["Liabilities"], "ifrs-full": ["Liabilities"] },
    },
    equity: {
        unit: "USD",
        periodType: "instantaneous",
        tagsByTaxonomy: {
            "us-gaap": ["StockholdersEquity", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"],
            "ifrs-full": ["Equity"],
        },
    },
};

interface SecTickerRow {
    cik_str?: number | string;
    ticker?: string;
    title?: string;
}

interface SecFrameItem {
    cik?: number | string;
    accn?: string;
    val?: number;
    end?: string;
    filed?: string;
    form?: string;
}

interface SecFramePayload {
    data?: SecFrameItem[];
}

interface StockFundamentals {
    symbol: string;
    revenue: number | null;
    net_income: number | null;
    eps: number | null;
    assets: number | null;
    liabilities: number | null;
    equity: number | null;
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanSymbol(raw: string): string {
    return raw.trim().toUpperCase();
}

function symbolMatchKey(raw: string): string {
    return cleanSymbol(raw).replace(/\./g, "-");
}

function formatCik(raw: number | string | undefined): string | null {
    if (raw === undefined || raw === null) return null;
    const digits = String(raw).replace(/\D/g, "");
    if (!digits) return null;
    return digits.padStart(10, "0");
}

interface ObservationDate {
    end: string;
    filed: string;
}

function isMoreRecentObservation(item: SecFrameItem, previous: ObservationDate | undefined): boolean {
    if (!item.end || !/^\d{4}-\d{2}-\d{2}$/.test(item.end) || !Number.isFinite(Date.parse(item.end))) {
        return false;
    }
    if (!previous) return true;
    if (item.end !== previous.end) return item.end > previous.end;
    return Boolean(item.filed && item.filed > previous.filed);
}

async function getSecJson<T>(url: string, timeoutMs = 20000): Promise<T | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const res = await fetch(url, {
            method: "GET",
            signal: controller.signal,
            headers: {
                "User-Agent": USER_AGENT,
                Accept: "application/json",
            },
        });

        if (res.status === 404) {
            return null;
        }

        if (!res.ok) {
            throw new Error(`HTTP ${res.status} (${res.statusText})`);
        }

        return (await res.json()) as T;
    } catch (err) {
        const reason = err instanceof Error
            ? err.name === "AbortError"
                ? `Timed out after ${timeoutMs}ms`
                : err.message
            : String(err);
        throw new Error(`Failed SEC request for ${url}: ${reason}`);
    } finally {
        clearTimeout(timer);
    }
}

async function mapCiksToSymbols(universe: Set<string>, pacing: { sentAnyRequest: boolean }): Promise<Map<string, string[]>> {
    if (pacing.sentAnyRequest) {
        await sleep(SLEEP_MS);
    }
    pacing.sentAnyRequest = true;

    const data = await getSecJson<Record<string, SecTickerRow>>(TICKERS_URL);
    const cikMap = new Map<string, string[]>();
    if (!data) return cikMap;

    const stocksByTickerKey = new Map<string, string[]>();
    for (const symbol of universe) {
        const key = symbolMatchKey(symbol);
        const matchingSymbols = stocksByTickerKey.get(key) ?? [];
        matchingSymbols.push(symbol);
        stocksByTickerKey.set(key, matchingSymbols);
    }

    for (const row of Object.values(data)) {
        if (!row.ticker) continue;
        const symbols = stocksByTickerKey.get(symbolMatchKey(row.ticker));
        if (!symbols) continue;

        const cik = formatCik(row.cik_str);
        if (cik) {
            const existingSymbols = cikMap.get(cik) ?? [];
            for (const symbol of symbols) {
                if (!existingSymbols.includes(symbol)) {
                    existingSymbols.push(symbol);
                }
            }
            cikMap.set(cik, existingSymbols);
        }
    }
    return cikMap;
}

async function checkStocksAndCreateTable(migrationSql: string): Promise<Set<string>> {
    let rawSymbols: string[] = [];

    await withTransaction(async (client) => {
        const tableCheck = await client.query<{ exists: string | null }>(
            "SELECT to_regclass('stocks')::text AS exists"
        );
        if (!tableCheck.rows[0]?.exists) {
            throw new Error("Stocks table does not exist. Run npm run import:universe first.");
        }

        const countCheck = await client.query<{ count: string }>("SELECT COUNT(1) AS count FROM stocks");
        if (Number(countCheck.rows[0]?.count ?? 0) === 0) {
            throw new Error("Stocks table is empty. Run npm run import:universe first.");
        }

        const rows = await client.query<{ symbol: string }>("SELECT symbol FROM stocks");
        rawSymbols = rows.rows.map((r) => r.symbol);

        await client.query(migrationSql);
    });

    const universe = new Set<string>();
    for (const sym of rawSymbols) {
        const cleaned = cleanSymbol(sym);
        if (cleaned) {
            universe.add(cleaned);
        }
    }
    return universe;
}

function emptyFundamentals(symbol: string): StockFundamentals {
    return {
        symbol,
        revenue: null,
        net_income: null,
        eps: null,
        assets: null,
        liabilities: null,
        equity: null,
    };
}

function hasAnyValue(row: StockFundamentals): boolean {
    return (
        row.revenue !== null ||
        row.net_income !== null ||
        row.eps !== null ||
        row.assets !== null ||
        row.liabilities !== null ||
        row.equity !== null
    );
}

async function loadFieldFromFrames(
    field: FundamentalField,
    config: FieldConfig,
    cikMap: Map<string, string[]>,
    bySymbol: Map<string, StockFundamentals>,
    selectedDates: Map<string, Partial<Record<FundamentalField, ObservationDate>>>,
    annualAccessions: Map<string, Set<string>>,
    pacing: { sentAnyRequest: boolean }
): Promise<void> {
    const unitParam = encodeURIComponent(config.unit);

    const frames = config.periodType === "annual" ? ANNUAL_FRAMES : INSTANT_FRAMES;
    for (const period of frames) {
        for (const taxonomy of ["us-gaap", "ifrs-full"] as const) {
            for (const tag of config.tagsByTaxonomy[taxonomy]) {
                if (pacing.sentAnyRequest) {
                    await sleep(SLEEP_MS);
                }
                pacing.sentAnyRequest = true;

                const url = `${FRAMES_URL}/${taxonomy}/${encodeURIComponent(tag)}/${unitParam}/${encodeURIComponent(period)}.json`;
                const payload = await getSecJson<SecFramePayload>(url);
                const items = payload?.data;
                if (!Array.isArray(items)) continue;

                for (const item of items) {
                    const cik = formatCik(item.cik);
                    if (!cik) continue;
                    const symbols = cikMap.get(cik);
                    if (!symbols) continue;

                    const val = item.val;
                    if (typeof val !== "number" || !Number.isFinite(val)) continue;

                    if (config.periodType === "annual") {
                        if (item.accn) {
                            const accessions = annualAccessions.get(cik) ?? new Set<string>();
                            accessions.add(item.accn);
                            annualAccessions.set(cik, accessions);
                        }
                    } else if (!item.accn || !annualAccessions.get(cik)?.has(item.accn)) {
                        continue;
                    }

                    for (const symbol of symbols) {
                        let dates = selectedDates.get(symbol);
                        if (!dates) {
                            dates = {};
                            selectedDates.set(symbol, dates);
                        }
                        if (!isMoreRecentObservation(item, dates[field])) continue;

                        let entry = bySymbol.get(symbol);
                        if (!entry) {
                            entry = emptyFundamentals(symbol);
                            bySymbol.set(symbol, entry);
                        }

                        entry[field] = val;
                        dates[field] = { end: item.end!, filed: item.filed ?? "" };
                    }
                }
            }
        }
    }
}

async function writeFundamentals(
    rows: StockFundamentals[]
): Promise<void> {
    await withTransaction(async (client) => {
        for (const r of rows) {
            await client.query(
                `INSERT INTO fundamentals (symbol, revenue, net_income, eps, assets, liabilities, equity)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)
                 ON CONFLICT (symbol) DO UPDATE SET
                     revenue = COALESCE(EXCLUDED.revenue, fundamentals.revenue),
                     net_income = COALESCE(EXCLUDED.net_income, fundamentals.net_income),
                     eps = COALESCE(EXCLUDED.eps, fundamentals.eps),
                     assets = COALESCE(EXCLUDED.assets, fundamentals.assets),
                     liabilities = COALESCE(EXCLUDED.liabilities, fundamentals.liabilities),
                     equity = COALESCE(EXCLUDED.equity, fundamentals.equity)
                 WHERE (EXCLUDED.revenue IS NOT NULL AND fundamentals.revenue IS DISTINCT FROM EXCLUDED.revenue)
                    OR (EXCLUDED.net_income IS NOT NULL AND fundamentals.net_income IS DISTINCT FROM EXCLUDED.net_income)
                    OR (EXCLUDED.eps IS NOT NULL AND fundamentals.eps IS DISTINCT FROM EXCLUDED.eps)
                    OR (EXCLUDED.assets IS NOT NULL AND fundamentals.assets IS DISTINCT FROM EXCLUDED.assets)
                    OR (EXCLUDED.liabilities IS NOT NULL AND fundamentals.liabilities IS DISTINCT FROM EXCLUDED.liabilities)
                    OR (EXCLUDED.equity IS NOT NULL AND fundamentals.equity IS DISTINCT FROM EXCLUDED.equity)`,
                [r.symbol, r.revenue, r.net_income, r.eps, r.assets, r.liabilities, r.equity]
            );
        }
    });
}

async function main(): Promise<void> {
    if (!DATABASE_URL)
        throw new Error("DATABASE_URL is not given.");
    if (!SEC_CONTACT_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(SEC_CONTACT_EMAIL) || /example\.(com|org|net)$/i.test(SEC_CONTACT_EMAIL)) {
        throw new Error("SEC_CONTACT_EMAIL must be an actual email. Go to your server/.env file and change it there.");
    }

    const migrationSql = await readFile(new URL(CREATE_FUNDAMENTALS_TABLE_FILE, import.meta.url), "utf8");

    connectDatabase(DATABASE_URL);
    try {
        const universe = await checkStocksAndCreateTable(migrationSql);
        const pacing = { sentAnyRequest: false };

        const cikMap = await mapCiksToSymbols(universe, pacing);
        const bySymbol = new Map<string, StockFundamentals>();
        const selectedDates = new Map<string, Partial<Record<FundamentalField, ObservationDate>>>();
        const annualAccessions = new Map<string, Set<string>>();
        const fields = Object.keys(FIELD_CONFIGS) as FundamentalField[];

        for (const periodType of ["annual", "instantaneous"] as const) {
            for (const field of fields) {
                const config = FIELD_CONFIGS[field];
                if (config.periodType !== periodType) continue;
                await loadFieldFromFrames(field, config, cikMap, bySymbol, selectedDates, annualAccessions, pacing);
            }
        }

        const rowsToSave = Array.from(bySymbol.values()).filter(hasAnyValue);
        await writeFundamentals(rowsToSave);

        console.log(`There are ${universe.size} stocks and ${cikMap.size} SEC CIKs. There are ${rowsToSave.length} companies with fundamentals.`);
    } finally {
        await closeDatabase();
    }
}

main().catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Fundamentals import failed: ${msg}`);
    process.exit(1);
});
