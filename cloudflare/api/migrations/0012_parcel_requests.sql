-- TOUT COLIS : demandes d'expédition et devis. Migration additive : aucune donnée existante n'est modifiée.
-- Sans clé étrangère vers users pour conserver l'historique des expéditions après la suppression d'un compte.
CREATE TABLE IF NOT EXISTS parcel_requests (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_phone TEXT NOT NULL,
  origin_city TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  destination_city TEXT NOT NULL,
  destination_country TEXT NOT NULL,
  weight_grams INTEGER NOT NULL CHECK (weight_grams > 0),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','quoted','confirmed','in_transit','delivered','cancelled')),
  quote_amount INTEGER CHECK (quote_amount IS NULL OR quote_amount > 0),
  admin_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_parcel_requests_user_created ON parcel_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_parcel_requests_status_created ON parcel_requests(status, created_at DESC);
