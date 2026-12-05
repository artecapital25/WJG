CREATE TABLE IF NOT EXISTS public.plantillas_mensajes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clave text NOT NULL UNIQUE,
  nombre text NOT NULL,
  descripcion text NOT NULL DEFAULT '',
  audiencia text NOT NULL DEFAULT 'cliente' CHECK (audiencia IN ('cliente', 'equipo')),
  modulo_actividad text NOT NULL DEFAULT 'general',
  modulos_adicionales jsonb NOT NULL DEFAULT '[]'::jsonb,
  condicion_pago text NOT NULL DEFAULT 'cualquiera' CHECK (condicion_pago IN ('cualquiera', 'pagado_total', 'abono_parcial', 'sin_pago')),
  email_tipo text NOT NULL DEFAULT 'alerta_equipo',
  accent_tone text NOT NULL DEFAULT 'cyan' CHECK (accent_tone IN ('cyan', 'emerald', 'amber', 'danger', 'purple')),
  whatsapp_body text NOT NULL,
  email_subject text NOT NULL,
  email_badge text NOT NULL DEFAULT 'WJGEEKS 3D PRO',
  email_title text NOT NULL DEFAULT '',
  email_body text NOT NULL DEFAULT '',
  email_cta_label text NOT NULL DEFAULT '🔍 Ver Detalle en WJGEEKS 3D',
  variables_sugeridas jsonb NOT NULL DEFAULT '[]'::jsonb,
  variables_criticas jsonb NOT NULL DEFAULT '[]'::jsonb,
  es_sistema boolean NOT NULL DEFAULT false,
  activo boolean NOT NULL DEFAULT true,
  orden integer NOT NULL DEFAULT 100,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_plantillas_mensajes_modulo ON public.plantillas_mensajes (modulo_actividad, audiencia);
CREATE INDEX IF NOT EXISTS idx_plantillas_mensajes_clave ON public.plantillas_mensajes (clave);

ALTER TABLE public.plantillas_mensajes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acceso colaborativo plantillas_mensajes" ON public.plantillas_mensajes;
CREATE POLICY "Acceso colaborativo plantillas_mensajes"
  ON public.plantillas_mensajes
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.plantillas_mensajes;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
