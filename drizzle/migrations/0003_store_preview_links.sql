CREATE TABLE public.store_preview_links (
  store_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.store_preview_links TO service_role;
ALTER TABLE public.store_preview_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Server only" ON public.store_preview_links FOR ALL TO service_role USING (true) WITH CHECK (true);