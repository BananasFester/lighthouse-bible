-- Family sync: one row per saved doc. seq counts up within each family, so a device asks for "everything after N".
-- A removed doc keeps its row with data NULL, so other devices learn it is gone.
CREATE TABLE IF NOT EXISTS docs (
  fam TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT,
  seq INTEGER NOT NULL,
  PRIMARY KEY (fam, id)
);
CREATE INDEX IF NOT EXISTS docs_seq ON docs (fam, seq);
