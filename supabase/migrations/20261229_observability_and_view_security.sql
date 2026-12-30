-- ==============================================================================
-- Migración: Observabilidad Frontend (AGES-001) + Security Advisor (AGES-002)
-- Fecha: 2026-12-29
-- ==============================================================================

-- 1. Corregir Security Advisor ERROR: vista_balance_taller con security_invoker = true
ALTER VIEW public.vista_balance_taller SET (security_invoker = true);

-- 2. Tabla de observabilidad de errores frontend SPA (sin PII)
CREATE TABLE IF NOT EXISTS public.frontend_error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint text NOT NULL,
  severity text NOT NULL DEFAULT 'error' CHECK (severity IN ('fatal', 'error', 'warning')),
  source text NOT NULL CHECK (source IN ('error_boundary', 'window_error', 'unhandled_rejection', 'cloud_sync', 'pos', 'manual_test')),
  module text NOT NULL DEFAULT 'general',
  user_role text,
  message text NOT NULL,
  stack text,
  component_stack text,
  app_version text,
  route_path text,
  resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_frontend_error_logs_created_at
  ON public.frontend_error_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_frontend_error_logs_open_severity
  ON public.frontend_error_logs (resolved, severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_frontend_error_logs_fingerprint
  ON public.frontend_error_logs (fingerprint, created_at DESC);

ALTER TABLE public.frontend_error_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff activo puede registrar errores frontend" ON public.frontend_error_logs;
CREATE POLICY "Staff activo puede registrar errores frontend"
  ON public.frontend_error_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "Staff activo puede consultar errores frontend" ON public.frontend_error_logs;
CREATE POLICY "Staff activo puede consultar errores frontend"
  ON public.frontend_error_logs
  FOR SELECT
  TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "Admin activo puede gestionar errores frontend" ON public.frontend_error_logs;
CREATE POLICY "Admin activo puede gestionar errores frontend"
  ON public.frontend_error_logs
  FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "Admin activo puede eliminar errores frontend" ON public.frontend_error_logs;
CREATE POLICY "Admin activo puede eliminar errores frontend"
  ON public.frontend_error_logs
  FOR DELETE
  TO authenticated
  USING (public.is_active_admin());
