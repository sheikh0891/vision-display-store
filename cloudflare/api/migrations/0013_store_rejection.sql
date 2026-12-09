-- Refus d'une demande de boutique. Migration additive : aucune boutique existante n'est modifiée.
-- Une boutique refusée garde le statut technique « suspended » (donc jamais publique) avec la date du refus.
ALTER TABLE stores ADD COLUMN rejected_at TEXT;
