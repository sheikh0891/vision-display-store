CREATE TABLE public.promotion_alerts_sent (
  product_id TEXT PRIMARY KEY,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.promotion_alerts_sent TO service_role;
ALTER TABLE public.promotion_alerts_sent ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Server only" ON public.promotion_alerts_sent FOR ALL TO service_role USING (true) WITH CHECK (true);