-- SuriLedger D1 Schema (SQLite)

-- ─── CORE TABLES ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    currency TEXT NOT NULL,
    openingBalance REAL NOT NULL,
    isBusiness INTEGER DEFAULT 0,
    lastModified TEXT NOT NULL,
    syncStatus TEXT DEFAULT 'synced',
    deleted INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    type TEXT NOT NULL,
    amount REAL NOT NULL,
    quantity REAL DEFAULT 1,
    currency TEXT NOT NULL,
    exchangeRate REAL NOT NULL,
    accountId TEXT,
    toAccountId TEXT,
    category TEXT NOT NULL,
    note TEXT,
    vatRate REAL,
    receiptId TEXT,
    isBusiness INTEGER DEFAULT 0,
    productId TEXT,
    customerId TEXT,
    lastModified TEXT NOT NULL,
    syncStatus TEXT DEFAULT 'synced',
    deleted INTEGER DEFAULT 0,
    FOREIGN KEY (accountId) REFERENCES accounts(id),
    FOREIGN KEY (productId) REFERENCES inventory(id),
    FOREIGN KEY (customerId) REFERENCES customers(id)
);

CREATE TABLE IF NOT EXISTS receipts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    vendor TEXT NOT NULL,
    total REAL NOT NULL,
    currency TEXT NOT NULL,
    vatRate REAL NOT NULL,
    category TEXT NOT NULL,
    imageDataUrl TEXT,
    linkedTransactionId TEXT,
    lastModified TEXT NOT NULL,
    syncStatus TEXT DEFAULT 'synced',
    deleted INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS debts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    contactName TEXT NOT NULL,
    contactWhatsApp TEXT,
    type TEXT NOT NULL,
    initialAmount REAL NOT NULL,
    initialCurrency TEXT NOT NULL,
    rateLockMode TEXT NOT NULL,
    initialExchangeRate REAL NOT NULL,
    remainingAmount REAL NOT NULL,
    createdAt TEXT NOT NULL,
    dueDate TEXT,
    notes TEXT,
    lastModified TEXT NOT NULL,
    syncStatus TEXT DEFAULT 'synced',
    deleted INTEGER DEFAULT 0
);

-- ─── BUSINESS TABLES ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    price REAL NOT NULL,
    costPrice REAL DEFAULT 0,
    currency TEXT NOT NULL,
    isStockable INTEGER DEFAULT 1,
    stockCount REAL DEFAULT 0,
    soldCount REAL DEFAULT 0,
    minStockThreshold REAL DEFAULT 0,
    lastModified TEXT NOT NULL,
    syncStatus TEXT DEFAULT 'synced',
    deleted INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    whatsApp TEXT,
    email TEXT,
    sector TEXT,
    notes TEXT,
    createdAt TEXT NOT NULL,
    totalSpend REAL DEFAULT 0,
    lastModified TEXT NOT NULL,
    syncStatus TEXT DEFAULT 'synced',
    deleted INTEGER DEFAULT 0
);

-- ─── INDEXES ────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_accounts_user ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(accountId);
CREATE INDEX IF NOT EXISTS idx_transactions_product ON transactions(productId);
CREATE INDEX IF NOT EXISTS idx_transactions_customer ON transactions(customerId);
CREATE INDEX IF NOT EXISTS idx_receipts_user ON receipts(user_id);
CREATE INDEX IF NOT EXISTS idx_debts_user ON debts(user_id);
CREATE INDEX IF NOT EXISTS idx_inventory_user ON inventory(user_id);
CREATE INDEX IF NOT EXISTS idx_customers_user ON customers(user_id);
