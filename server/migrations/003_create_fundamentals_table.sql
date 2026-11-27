-- 003_create_fundamentals_table.sql
-- This is used by the Import Fundamentals script (use case 2.34)

-- Each row in `stocks` corresponds to 1 or 0 rows in `fundamentals`
-- Each row in `fundamentals` corresponds to exactly 1 row in `stocks`

CREATE TABLE IF NOT EXISTS fundamentals (
    symbol      TEXT PRIMARY KEY REFERENCES stocks(symbol) CHECK (symbol <> '' AND symbol = UPPER(BTRIM(symbol))),
    revenue     NUMERIC(24, 4),
    net_income  NUMERIC(24, 4),
    eps         NUMERIC(14, 4),
    assets      NUMERIC(24, 4),
    liabilities NUMERIC(24, 4),
    equity      NUMERIC(24, 4)
);