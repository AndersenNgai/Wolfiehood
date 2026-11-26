import { DATABASE_URL } from '../src/config';
import { closeDatabase, connectDatabase, withTransaction } from '../src/dataHandler';
import { readFile } from 'node:fs/promises';

const NASDAQ_URL = "https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt";
const OTHER_URL = "https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt";
const SP500_URL = "https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv";

const CREATE_STOCKS_TABLE_FILE = "../migrations/001_create_stocks_table.sql";

const DOW_SYMBOLS = new Set<string>([
    "MMM", "AXP", "AMGN", "AMZN", "AAPL", "BA", "CAT", "CVX", "CSCO", "KO",
    "DIS", "GS", "HD", "HON", "IBM", "JNJ", "JPM", "MCD", "MRK", "MSFT",
    "NKE", "NVDA", "PG", "CRM", "SHW", "TRV", "UNH", "V", "VZ", "WMT",
]);

interface StockUniverseRecord {
    symbol: string;
    name: string;
    sector: string | null;
    exchange: string;
    type: "stock" | "ETF";
    is_sp500: boolean;
    is_dow: boolean;
    is_nasdaq: boolean;
}

function normalizeSymbol(raw: string): string {
    return raw.trim().toUpperCase();
}

function mapOtherExchange(code: string): string {
    switch (code.trim().toUpperCase()) {
        case "N":
            return "NYSE";
        case "A":
            return "NYSE American";
        case "P":
            return "NYSE Arca";
        case "Z":
            return "Cboe BZX";
        case "V":
            return "IEX";
        default:
            return code.trim().toUpperCase() || "OTHER";
    }
}

async function downloadText(url: string, label: string, timeoutMs = 15000): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: {"User-Agent": "Wolfiehood-CSE316/1.0", Accept: "text/plain,text/csv,*/*"},
        });
        if (!res.ok)
            throw new Error(`HTTP ${res.status} (${res.statusText})`);
        const body = await res.text();
        if (!body.trim())
            throw new Error("Response body was empty");
        return body;
    } catch (err) {
        const reason = err instanceof Error ? err.name === "AbortError"
                       ? `Request timed out after ${timeoutMs}ms` : err.message : String(err);
        throw new Error(`Failed to download ${label} (${url}): ${reason}`);
    } finally {
        clearTimeout(timer);
    }
}

function parseText(raw: string, label: string): Array<Record<string, string>> {
    const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0 && !line.startsWith("File Creation Time:"));
    if (lines.length < 2)
        throw new Error(`Data for ${label} is corrupted. Got less than 2 lines`);

    const headers = lines[0].split("|").map((h) => h.trim());
    const rows: Array<Record<string, string>> = [];

    for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split("|");
        if (cols.length < headers.length) continue;

        const record: Record<string, string> = {};
        for (let j = 0; j < headers.length; j++)
            record[headers[j]] = (cols[j] ?? "").trim();
        rows.push(record);
    }
    return rows;
}

function splitCsvRow(line: string): string[] {
    const values: string[] = [];
    let cell = "";
    let quoted = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (quoted && line[i + 1] === '"') {
                cell += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (ch === "," && !quoted) {
            values.push(cell.trim());
            cell = "";
        } else {
            cell += ch;
        }
    }
    values.push(cell.trim());
    return values;
}

function parseSp500Csv(csvText: string): Map<string, string | null> {
    const lines = csvText.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);

    if (lines.length < 2) {
        throw new Error("S&P 500 CSV has no data rows");
    }

    const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase());
    const symbolIdx = headers.findIndex((h) => h === "symbol" || h === "ticker");
    const sectorIdx = headers.findIndex((h) => h.includes("sector"));

    if (symbolIdx === -1)
        throw new Error("S&P 500 CSV is missing a Symbol/Ticker column");

    const sp500Map = new Map<string, string | null>();
    for (let i = 1; i < lines.length; i++) {
        const cols = splitCsvRow(lines[i]);
        const rawSym = cols[symbolIdx];
        if (!rawSym) continue;
        const symbol = normalizeSymbol(rawSym);
        const sector = sectorIdx !== -1 && cols[sectorIdx] ? cols[sectorIdx] : null;
        sp500Map.set(symbol, sector);
    }
    if (sp500Map.size === 0)
        throw new Error("Parsed 0 S&P500 rows from CSV");

    return sp500Map;
}

// Actually build the universe
function buildUniverse(
    nasdaqRows: Array<Record<string, string>>,
    otherRows: Array<Record<string, string>>,
    sp500Map: Map<string, string | null>
): StockUniverseRecord[] {
    const universe = new Map<string, StockUniverseRecord>();

    for (const row of nasdaqRows) {
        if ((row["Test Issue"] ?? "").toUpperCase() === "Y") continue;
        const rawSymbol = row["Symbol"] || row["ACT Symbol"] || "";
        if (!rawSymbol) continue;

        const symbol = normalizeSymbol(rawSymbol);
        if (!symbol) continue;

        const name = (row["Security Name"] || symbol).trim();
        if (!name) continue;

        const isEtf = (row["ETF"] ?? "").toUpperCase() === "Y";
        const isSp500 = sp500Map.has(symbol);
        const isDow = DOW_SYMBOLS.has(symbol);

        universe.set(symbol, {
            symbol,
            name,
            sector: sp500Map.get(symbol) ?? null,
            exchange: "NASDAQ",
            type: isEtf ? "ETF" : "stock",
            is_sp500: isSp500,
            is_dow: isDow,
            is_nasdaq: true,
        });
    }

    for (const row of otherRows) {
        if ((row["Test Issue"] ?? "").toUpperCase() === "Y") continue;
        const rawSymbol = row["ACT Symbol"] || row["Symbol"] || "";
        if (!rawSymbol) continue;

        const symbol = normalizeSymbol(rawSymbol);
        if (!symbol) continue;

        const isSp500 = sp500Map.has(symbol);
        const isDow = DOW_SYMBOLS.has(symbol);
        if (!isSp500 && !isDow) continue;

        const name = (row["Security Name"] || symbol).trim();
        if (!name) continue;

        const isEtf = (row["ETF"] ?? "").toUpperCase() === "Y";
        const exchange = mapOtherExchange(row["Exchange"] ?? "");
        const sp500Sector = sp500Map.get(symbol) ?? null;

        const existing = universe.get(symbol);
        if (existing) {
            existing.is_sp500 = existing.is_sp500 || isSp500;
            existing.is_dow = existing.is_dow || isDow;
            if (!existing.sector && sp500Sector) {
                existing.sector = sp500Sector;
            }
        } else {
            universe.set(symbol, {
                symbol,
                name,
                sector: sp500Sector,
                exchange,
                type: isEtf ? "ETF" : "stock",
                is_sp500: isSp500,
                is_dow: isDow,
                is_nasdaq: false,
            });
        }
    }

    return Array.from(universe.values());
}

async function main(): Promise<void> {
    if (!DATABASE_URL)
        throw new Error("DATABASE_URL not given.");
    
    const [nasdaqText, otherText, sp500Csv] = await Promise.all([
        downloadText(NASDAQ_URL, "NASDAQ symbol directory"),
        downloadText(OTHER_URL, "Other exchange symbol directory"),
        downloadText(SP500_URL, "S&P 500 constituents CSV"),
    ]);

    const nasdaqRows = parseText(nasdaqText, "NASDAQ stocks");
    const otherRows = parseText(otherText, "Other stocks");
    const sp500Map = parseSp500Csv(sp500Csv);

    const records = buildUniverse(nasdaqRows, otherRows, sp500Map);
    if (records.length === 0)
        throw new Error("Universe builder created 0 stocks. Database has not been modified.");
    const createStocksTableSql = await readFile(new URL(CREATE_STOCKS_TABLE_FILE, import.meta.url),'utf8');

    connectDatabase(DATABASE_URL);
    try {
        await withTransaction(async (client) => {
            await client.query(createStocksTableSql);

            for (const record of records) {
                await client.query(
                    `INSERT INTO stocks (
                        symbol, name, sector, exchange, type, is_sp500, is_dow, is_nasdaq
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                    ON CONFLICT (symbol) DO UPDATE SET
                        name = EXCLUDED.name,
                        sector = EXCLUDED.sector,
                        exchange = EXCLUDED.exchange,
                        type = EXCLUDED.type,
                        is_sp500 = EXCLUDED.is_sp500,
                        is_dow = EXCLUDED.is_dow,
                        is_nasdaq = EXCLUDED.is_nasdaq`,
                    [
                        record.symbol,
                        record.name,
                        record.sector,
                        record.exchange,
                        record.type,
                        record.is_sp500,
                        record.is_dow,
                        record.is_nasdaq,
                    ]
                );
            }
        });
    } finally {
        await closeDatabase();
    }

    const sp500Count = records.filter((r) => r.is_sp500).length;
    const dowCount = records.filter((r) => r.is_dow).length;
    console.log(`Imported/updated ${records.length} stocks. S&P 500: ${sp500Count}. Dow: ${dowCount}.`);
}

main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Universe import failed: ${message}`);
    process.exit(1);
});