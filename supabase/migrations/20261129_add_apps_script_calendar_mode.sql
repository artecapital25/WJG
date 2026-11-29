ALTER TABLE public.google_calendar_connections
  ADD COLUMN IF NOT EXISTS provider_mode varchar(30) NOT NULL DEFAULT 'apps_script',
  ADD COLUMN IF NOT EXISTS apps_script_url text,
  ADD COLUMN IF NOT EXISTS advanced_calendar_enabled boolean DEFAULT false;
