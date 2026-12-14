CREATE TABLE IF NOT EXISTS product_versions (
  id TEXT PRIMARY KEY,
  product_code TEXT NOT NULL,
  version TEXT NOT NULL,
  minimum_version TEXT NOT NULL,
  release_notes TEXT NOT NULL DEFAULT '',
  download_url TEXT,
  force_update INTEGER NOT NULL DEFAULT 0 CHECK (force_update IN (0, 1)),
  status TEXT NOT NULL CHECK (status IN ('draft', 'current', 'retired')),
  created_by TEXT NOT NULL REFERENCES admin_users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (product_code, version)
);

CREATE INDEX IF NOT EXISTS idx_product_versions_status
  ON product_versions (product_code, status, created_at DESC);
