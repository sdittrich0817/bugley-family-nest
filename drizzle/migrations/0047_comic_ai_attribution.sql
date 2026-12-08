CREATE TABLE public.ai_operation_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 run_id uuid NOT NULL,
 event jsonb NOT NULL CHECK (jsonb_typeof(event) = 'object')
);
GRANT SELECT ON public.ai_operation_events TO authenticated;
GRANT ALL ON public.ai_operation_events TO service_role;
ALTER TABLE public.ai_operation_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administrators read AI operation costs" ON public.ai_operation_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX ai_operation_events_run ON public.ai_operation_events(run_id, created_at);
COMMENT ON TABLE public.ai_operation_events IS 'Preview E1.5 privacy-preserving operation attribution; no prompts, personal information or image contents; service-written append-only diagnostic events.';