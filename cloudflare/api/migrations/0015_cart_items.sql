-- Panier du compte, retrouvé sur tous les appareils. Migration additive : aucune donnée existante n'est modifiée.
-- Le prix et le stock ne sont jamais stockés ici : ils sont relus dans products / product_variants à chaque lecture.
CREATE TABLE IF NOT EXISTS cart_items (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  position INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id, variant_id)
);
