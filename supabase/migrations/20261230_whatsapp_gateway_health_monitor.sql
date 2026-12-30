-- Ola 4 (ERR-001): Monitor externo /health para WhatsApp Gateway (Render Free) cada 10 minutos
CREATE TABLE IF NOT EXISTS public.whatsapp_gateway_health_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  gateway_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ping_dispatched' CHECK (status IN ('ok', 'degraded', 'down', 'ping_dispatched')),
  http_status INTEGER,
  latency_ms INTEGER,
  connected BOOLEAN,
  error_message TEXT,
  source TEXT NOT NULL DEFAULT 'pg_cron' CHECK (source IN ('pg_cron', 'manual_ui', 'edge_check')),
  resolved BOOLEAN NOT NULL DEFAULT false,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_wa_health_logs_checked_at
  ON public.whatsapp_gateway_health_logs (checked_at DESC);

ALTER TABLE public.whatsapp_gateway_health_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_select_wa_health_logs" ON public.whatsapp_gateway_health_logs;
CREATE POLICY "staff_select_wa_health_logs"
  ON public.whatsapp_gateway_health_logs FOR SELECT
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "staff_insert_wa_health_logs" ON public.whatsapp_gateway_health_logs;
CREATE POLICY "staff_insert_wa_health_logs"
  ON public.whatsapp_gateway_health_logs FOR INSERT
  WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "staff_update_wa_health_logs" ON public.whatsapp_gateway_health_logs;
CREATE POLICY "staff_update_wa_health_logs"
  ON public.whatsapp_gateway_health_logs FOR UPDATE
  USING (public.is_active_staff())
  WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "staff_delete_wa_health_logs" ON public.whatsapp_gateway_health_logs;
CREATE POLICY "staff_delete_wa_health_logs"
  ON public.whatsapp_gateway_health_logs FOR DELETE
  USING (public.is_active_staff());

CREATE OR REPLACE FUNCTION public.ping_whatsapp_gateway_health()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'net', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_url TEXT;
BEGIN
  SELECT COALESCE(NULLIF(trim(whatsapp_gateway_url), ''), 'https://wjg.onrender.com')
    INTO v_url
  FROM public.configuracion_taller
  ORDER BY updated_at DESC NULLS LAST
  LIMIT 1;

  IF v_url IS NULL OR v_url = '' THEN
    v_url := 'https://wjg.onrender.com';
  END IF;

  v_url := rtrim(v_url, '/');

  PERFORM net.http_get(
    url := v_url || '/health',
    timeout_milliseconds := 8000
  );

  INSERT INTO public.whatsapp_gateway_health_logs (gateway_url, status, source)
  VALUES (v_url || '/health', 'ping_dispatched', 'pg_cron');

  DELETE FROM public.whatsapp_gateway_health_logs
  WHERE checked_at < now() - interval '14 days';
END;
$function$;

DO $$
DECLARE
  v_jobid BIGINT;
BEGIN
  SELECT jobid INTO v_jobid FROM cron.job WHERE jobname = 'wjgeeks-whatsapp-health-keepalive' LIMIT 1;
  IF v_jobid IS NOT NULL THEN
    PERFORM cron.unschedule(v_jobid);
  END IF;
  PERFORM cron.schedule(
    'wjgeeks-whatsapp-health-keepalive',
    '*/10 * * * *',
    'SELECT public.ping_whatsapp_gateway_health();'
  );
END $$;
