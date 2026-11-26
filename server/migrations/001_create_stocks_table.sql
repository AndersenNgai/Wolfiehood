-- 001_create_stocks_table.sql
-- This is used by Import Stock Universe script (use case 2.32)

CREATE TABLE IF NOT EXISTS stocks (
    symbol     TEXT     PRIMARY KEY CHECK (symbol <> '' AND symbol = UPPER(BTRIM(symbol))),
    name       TEXT     NOT NULL CHECK (BTRIM(name) <> ''),
    sector     TEXT     CHECK (sector IS NULL OR BTRIM(sector) <> ''), -- Health Care, Information Technology, etc.
    exchange   TEXT     NOT NULL CHECK (BTRIM(exchange) <> ''), -- NASDAQ, NYSE, etc.
    type       TEXT     NOT NULL CHECK (type IN ('stock', 'ETF')),
    is_sp500   BOOLEAN  NOT NULL DEFAULT false,
    is_dow     BOOLEAN  NOT NULL DEFAULT false,
    is_nasdaq  BOOLEAN  NOT NULL DEFAULT false
);
