ALTER TABLE public.configuracion_taller
  ADD COLUMN IF NOT EXISTS pos_descuento_stock_default text NOT NULL DEFAULT 'inmediato',
  ADD COLUMN IF NOT EXISTS pos_bloquear_sin_descuento boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ot_regla_anticipo_50 text NOT NULL DEFAULT 'flexible';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'configuracion_taller_pos_descuento_stock_default_check'
  ) THEN
    ALTER TABLE public.configuracion_taller
      ADD CONSTRAINT configuracion_taller_pos_descuento_stock_default_check
      CHECK (pos_descuento_stock_default IN ('inmediato', 'parcial_al_liquidar', 'ninguno'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'configuracion_taller_ot_regla_anticipo_50_check'
  ) THEN
    ALTER TABLE public.configuracion_taller
      ADD CONSTRAINT configuracion_taller_ot_regla_anticipo_50_check
      CHECK (ot_regla_anticipo_50 IN ('flexible', 'estricto'));
  END IF;
END $$;
