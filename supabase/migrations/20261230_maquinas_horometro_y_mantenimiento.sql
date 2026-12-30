-- Ola 2 (AGES-002): Horómetro de impresoras y vida útil de componentes (FEP / LCD / boquillas / PEI)
ALTER TABLE public.maquinas
  ADD COLUMN IF NOT EXISTS horas_acumuladas NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ultimo_mantenimiento_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS notas_mantenimiento TEXT;

ALTER TABLE public.ordenes_trabajo
  ADD COLUMN IF NOT EXISTS horometro_registrado BOOLEAN NOT NULL DEFAULT false;
