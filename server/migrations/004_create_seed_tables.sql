-- 004_create_seed_tables.sql
-- This creates any tables that don't exist yet (users, trades, etc.)
-- This is used in Generate/Reset Sample Data (use cases 2.35 and 2.36)

CREATE TABLE IF NOT EXISTS users (
    id                 uuid             PRIMARY KEY DEFAULT gen_random_uuid(),
    email              text             NOT NULL UNIQUE CHECK (email <> '' AND email = lower(BTRIM(email))),
    username           text             NOT NULL CHECK (username <> '' AND username = BTRIM(username)),
    password_hash      text             NOT NULL,
    avatar             bytea,
    avatar_type        text,
    avatar_updated_at  timestamptz,
    share_portfolio    BOOLEAN          NOT NULL DEFAULT TRUE,
    cash               NUMERIC(20, 4)   NOT NULL DEFAULT 100000 CHECK (cash >= 0)
);



CREATE TABLE IF NOT EXISTS holdings (
    user_id         UUID                NOT NULL REFERENCES users(id),
    symbol          TEXT                NOT NULL REFERENCES stocks(symbol) CHECK (symbol <> '' AND symbol = UPPER(BTRIM(symbol))),
    shares          NUMERIC(20, 4)      NOT NULL CHECK (shares > 0),
    average_cost    NUMERIC(20, 4)      NOT NULL CHECK (average_cost > 0),
    PRIMARY KEY (user_id, symbol)
);



CREATE TABLE IF NOT EXISTS trades (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID            NOT NULL REFERENCES users(id),
    symbol          TEXT            NOT NULL REFERENCES stocks(symbol) CHECK (symbol <> '' AND symbol = UPPER(BTRIM(symbol))),
    type            TEXT            NOT NULL CHECK (type IN ('BUY', 'SELL')),
    shares          NUMERIC(20, 4)  NOT NULL CHECK (shares > 0),
    price           NUMERIC(14, 4)  NOT NULL CHECK (price > 0),
    executed_at     TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trades_user_executed_at -- There will be 50,000 sample data trades
    ON trades (user_id, executed_at DESC, id DESC);



CREATE TABLE IF NOT EXISTS lists (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID            NOT NULL REFERENCES users(id),
    title           TEXT            NOT NULL CHECK (title <> '' AND title = BTRIM(title)),
    description     TEXT,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    published_at    TIMESTAMPTZ     -- This can be NULL. NULL means unpublished
);



CREATE TABLE IF NOT EXISTS list_items (
    list_id         UUID            NOT NULL REFERENCES lists(id) ON DELETE CASCADE, --Conveniently delete any list items when the list is deleted
    symbol          TEXT            NOT NULL REFERENCES stocks(symbol) CHECK (symbol <> '' AND symbol = UPPER(BTRIM(symbol))),
    rating          INTEGER         NOT NULL CHECK (rating BETWEEN -2 AND 2),
    target_price    NUMERIC(20, 4)  CHECK (target_price IS NULL OR target_price > 0),
    note            TEXT,
    position        INTEGER         NOT NULL CHECK (position >= 0),
    PRIMARY KEY (list_id, symbol)
);


--Note: Exactly one of {parent_id, list_id, symbol} must be not NULL
CREATE TABLE IF NOT EXISTS comments (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID            NOT NULL REFERENCES users(id),
    parent_id       UUID            REFERENCES comments(id) ON DELETE CASCADE,  -- Reply to comment
    list_id         UUID            REFERENCES lists(id) ON DELETE CASCADE,     -- Comment to list (symbol is comment to stock)
    symbol          TEXT            REFERENCES stocks(symbol) CHECK (symbol IS NULL OR (symbol <> '' AND symbol = UPPER(BTRIM(symbol)))),
    content         TEXT            NOT NULL CHECK (BTRIM(content) <> '' AND char_length(content) <= 1000),
    is_edited       BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CHECK ((list_id IS NOT NULL) <> (symbol IS NOT NULL))
);



CREATE TABLE IF NOT EXISTS list_likes (
    user_id         UUID            NOT NULL REFERENCES users(id),
    list_id         UUID            NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, list_id)
);



CREATE TABLE IF NOT EXISTS comment_likes (
    user_id         UUID            NOT NULL REFERENCES users(id),
    comment_id      UUID            NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, comment_id)
);