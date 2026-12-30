-- Ola 3 (AUX-001): Módulo de Envíos Nacionales, Guías y Rótulo PDF Frágil
CREATE TABLE IF NOT EXISTS public.envios_nacionales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  origen_tipo TEXT NOT NULL DEFAULT 'manual' CHECK (origen_tipo IN ('pos', 'cotizacion', 'ot', 'manual')),
  origen_id TEXT,
  referencia_doc TEXT NOT NULL DEFAULT '',
  cliente_id UUID REFERENCES public.clientes(id) ON DELETE SET NULL,
  destinatario_nombre TEXT NOT NULL,
  destinatario_telefono TEXT NOT NULL DEFAULT '',
  destinatario_nit_cc TEXT,
  ciudad_destino TEXT NOT NULL,
  departamento_destino TEXT,
  direccion_destino TEXT NOT NULL,
  transportadora TEXT NOT NULL DEFAULT 'Interrapidísimo',
  numero_guia TEXT NOT NULL DEFAULT '',
  url_rastreo TEXT,
  estado TEXT NOT NULL DEFAULT 'Por Empacar' CHECK (estado IN ('Por Empacar', 'Despachado', 'En Tránsito', 'Entregado', 'Novedad')),
  costo_flete NUMERIC(12, 2) NOT NULL DEFAULT 0,
  quien_paga_flete TEXT NOT NULL DEFAULT 'Contraentrega' CHECK (quien_paga_flete IN ('Contraentrega', 'Pagado por Cliente', 'Asumido por Taller')),
  es_fragil BOOLEAN NOT NULL DEFAULT true,
  peso_kg NUMERIC(8, 2),
  dimensiones_cm TEXT,
  contenido_resumen TEXT NOT NULL DEFAULT 'Figuras impresas en 3D — Material delicado',
  notas TEXT,
  fecha_despacho DATE,
  fecha_entrega DATE,
  creado_por TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_envios_nacionales_estado ON public.envios_nacionales (estado);
CREATE INDEX IF NOT EXISTS idx_envios_nacionales_created_at ON public.envios_nacionales (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_envios_nacionales_guia ON public.envios_nacionales (numero_guia);

ALTER TABLE public.envios_nacionales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_select_envios_nacionales" ON public.envios_nacionales;
CREATE POLICY "staff_select_envios_nacionales"
  ON public.envios_nacionales FOR SELECT
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "staff_insert_envios_nacionales" ON public.envios_nacionales;
CREATE POLICY "staff_insert_envios_nacionales"
  ON public.envios_nacionales FOR INSERT
  WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "staff_update_envios_nacionales" ON public.envios_nacionales;
CREATE POLICY "staff_update_envios_nacionales"
  ON public.envios_nacionales FOR UPDATE
  USING (public.is_active_staff())
  WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "staff_delete_envios_nacionales" ON public.envios_nacionales;
CREATE POLICY "staff_delete_envios_nacionales"
  ON public.envios_nacionales FOR DELETE
  USING (public.is_active_staff());
