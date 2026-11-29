-- Extender tabla public.calendar_events para Google Calendar, Google Meet, invitados, RBAC y alertas
ALTER TABLE public.calendar_events
  ADD COLUMN IF NOT EXISTS google_event_id text,
  ADD COLUMN IF NOT EXISTS google_calendar_id text,
  ADD COLUMN IF NOT EXISTS google_html_link text,
  ADD COLUMN IF NOT EXISTS meet_link text,
  ADD COLUMN IF NOT EXISTS ubicacion text,
  ADD COLUMN IF NOT EXISTS invitados jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS recordatorios_min jsonb DEFAULT '[1440, 30]'::jsonb,
  ADD COLUMN IF NOT EXISTS modulo_origen varchar(40) DEFAULT 'calendario',
  ADD COLUMN IF NOT EXISTS creado_por_nombre varchar(120),
  ADD COLUMN IF NOT EXISTS creado_por_id text,
  ADD COLUMN IF NOT EXISTS sync_status varchar(30) DEFAULT 'local',
  ADD COLUMN IF NOT EXISTS sync_error text,
  ADD COLUMN IF NOT EXISTS last_synced_at timestamptz,
  ADD COLUMN IF NOT EXISTS alert_key text,
  ADD COLUMN IF NOT EXISTS notificado_whatsapp_at timestamptz,
  ADD COLUMN IF NOT EXISTS notificado_email_at timestamptz,
  ADD COLUMN IF NOT EXISTS resuelto_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_calendar_events_fecha_inicio
  ON public.calendar_events (fecha_inicio);

CREATE INDEX IF NOT EXISTS idx_calendar_events_google_event_id
  ON public.calendar_events (google_event_id);

CREATE INDEX IF NOT EXISTS idx_calendar_events_modulo_origen
  ON public.calendar_events (modulo_origen);

CREATE UNIQUE INDEX IF NOT EXISTS idx_calendar_events_alert_key_unique
  ON public.calendar_events (alert_key)
  WHERE alert_key IS NOT NULL;

-- Tabla privada de conexiones OAuth Google Calendar (tokens protegidos: sin políticas públicas anon/authenticated)
CREATE TABLE IF NOT EXISTS public.google_calendar_connections (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  scope_key text UNIQUE NOT NULL DEFAULT 'workshop_master',
  google_email text,
  calendar_id text NOT NULL DEFAULT 'primary',
  calendar_summary text,
  is_shared_team_calendar boolean DEFAULT false,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  connected_by text,
  connected_at timestamptz DEFAULT now(),
  last_sync_at timestamptz,
  sync_token text,
  auto_accept_acl_emails jsonb DEFAULT '[]'::jsonb,
  alert_settings jsonb DEFAULT '{"enabled":true,"cotizacion_dias_sin_produccion":2,"hora_alerta_am":"09:00","recordatorio_dia_antes_min":1440,"recordatorio_mismo_dia_min":30,"dispatch_whatsapp":true,"dispatch_email":true,"auto_close_resolved":true}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.google_calendar_connections ENABLE ROW LEVEL SECURITY;

-- Asegurar publicación Realtime en public.calendar_events
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'calendar_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.calendar_events;
  END IF;
END $$;
