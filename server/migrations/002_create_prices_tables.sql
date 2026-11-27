-- 002_create_prices_tables.sql
-- This is used by Import Prices script (use case 2.33)

CREATE TABLE IF NOT EXISTS prices (
    symbol      TEXT NOT NULL REFERENCES stocks(symbol) CHECK (symbol <> '' AND symbol = UPPER(BTRIM(symbol))),
    date        DATE NOT NULL,
    open        NUMERIC(14, 4) NOT NULL,
    high        NUMERIC(14, 4) NOT NULL,
    low         NUMERIC(14, 4) NOT NULL,
    close       NUMERIC(14, 4) NOT NULL,
    volume      NUMERIC(20, 4) NOT NULL,
    PRIMARY KEY (symbol, date)
);

CREATE INDEX IF NOT EXISTS idx_prices_date_symbol
    ON prices (date DESC, symbol);

CREATE TABLE IF NOT EXISTS successful_price_imports (
    date            DATE PRIMARY KEY,
    completed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);