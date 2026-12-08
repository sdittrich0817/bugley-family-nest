REVOKE ALL ON public.ai_operation_events FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.ai_operation_events FROM authenticated;
GRANT SELECT ON public.ai_operation_events TO authenticated;
GRANT ALL ON public.ai_operation_events TO service_role;