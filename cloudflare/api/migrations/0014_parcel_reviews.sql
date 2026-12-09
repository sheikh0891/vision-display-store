-- Témoignages clients de la page TOUT COLIS. Migration additive : aucune donnée existante n'est modifiée.
-- Un témoignage n'est visible du public que lorsqu'un administrateur le publie.
CREATE TABLE IF NOT EXISTS parcel_reviews (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  route TEXT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_parcel_reviews_published ON parcel_reviews(published, updated_at DESC);
