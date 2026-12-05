-- ============================================================================
-- OLA 1A: Puente Supabase Auth (JWT) + Portal Público Higienizado + RPCs
-- Estrategia Zero-Downtime: No cierra RLS todavía hasta desplegar Ola 1A en Vercel
-- ============================================================================

-- 1. Vincular usuarios_taller con auth.users
ALTER TABLE public.usuarios_taller
  ADD COLUMN IF NOT EXISTS auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_usuarios_taller_auth_user_id
  ON public.usuarios_taller(auth_user_id);

-- 2. Funciones helper de autorización para RLS (Ola 1B)
CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios_taller u
    WHERE u.auth_user_id = auth.uid()
      AND u.activo = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios_taller u
    WHERE u.auth_user_id = auth.uid()
      AND u.activo = true
      AND UPPER(COALESCE(u.rol, '')) = 'ADMIN_COBRANZAS'
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated, service_role;

-- 3. Reparar y blindar get_public_tracking_info contra esquema real
DROP FUNCTION IF EXISTS public.get_public_tracking_info(uuid);
DROP FUNCTION IF EXISTS public.get_public_tracking_info(text);

CREATE OR REPLACE FUNCTION public.get_public_tracking_info(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_token text;
  v_ot RECORD;
  v_cfg RECORD;
  v_estado text;
  v_tecnologia text;
  v_porcentaje int;
  v_mensaje_etapa text;
  v_pagado_total boolean;
  v_primer_nombre text;
BEGIN
  v_clean_token := replace(lower(trim(COALESCE(p_token, ''))), '-', '');

  IF length(v_clean_token) < 16 THEN
    RETURN jsonb_build_object(
      'encontrado', false,
      'mensaje', 'El enlace de seguimiento es inválido o está incompleto.'
    );
  END IF;

  -- Buscar por tracking_token de Orden de Trabajo
  SELECT
    o.id,
    o.numero_ot,
    o.cotizacion_numero,
    o.item_nombre,
    o.item_descripcion,
    o.cantidad,
    o.estado_actual::text AS estado_actual,
    o.tecnologia,
    o.filamento_nombre,
    o.fecha_aprobacion,
    o.fecha_entrega_prometida,
    o.fecha_finalizacion,
    o.abono,
    o.total_abonado,
    o.total_ot,
    o.saldo_pendiente,
    o.estado_pago,
    o.cliente_nombre,
    cot.tiempo_entrega_estimado
  INTO v_ot
  FROM public.ordenes_trabajo o
  LEFT JOIN public.cotizaciones cot ON o.cotizacion_id = cot.id
  WHERE replace(lower(trim(COALESCE(o.tracking_token, ''))), '-', '') = v_clean_token
  LIMIT 1;

  -- Fallback: buscar por tracking_token de Cotización vinculada
  IF NOT FOUND THEN
    SELECT
      o.id,
      o.numero_ot,
      o.cotizacion_numero,
      o.item_nombre,
      o.item_descripcion,
      o.cantidad,
      o.estado_actual::text AS estado_actual,
      o.tecnologia,
      o.filamento_nombre,
      o.fecha_aprobacion,
      o.fecha_entrega_prometida,
      o.fecha_finalizacion,
      o.abono,
      o.total_abonado,
      o.total_ot,
      o.saldo_pendiente,
      o.estado_pago,
      o.cliente_nombre,
      cot.tiempo_entrega_estimado
    INTO v_ot
    FROM public.cotizaciones cot
    JOIN public.ordenes_trabajo o ON o.cotizacion_id = cot.id
    WHERE replace(lower(trim(COALESCE(cot.tracking_token, ''))), '-', '') = v_clean_token
    ORDER BY o.created_at DESC
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'encontrado', false,
      'mensaje', 'El pedido solicitado no existe o el enlace de seguimiento ya no está vigente.'
    );
  END IF;

  SELECT
    telefono_contacto,
    correo,
    instagram
  INTO v_cfg
  FROM public.configuracion_taller
  LIMIT 1;

  v_estado := UPPER(COALESCE(v_ot.estado_actual, 'EN_COLA_OT'));
  v_tecnologia := UPPER(COALESCE(v_ot.tecnologia, 'SLA'));

  CASE v_estado
    WHEN 'COTIZACION' THEN
      v_porcentaje := 10;
      v_mensaje_etapa := 'Tu pedido está registrado y pendiente de confirmación para ingresar a cola de taller.';
    WHEN 'EN_COLA_OT' THEN
      v_porcentaje := 15;
      v_mensaje_etapa := 'Tu archivo 3D ha sido verificado y está programado en la fila de producción.';
    WHEN 'IMPRESION' THEN
      v_porcentaje := 35;
      IF v_tecnologia = 'FDM' THEN
        v_mensaje_etapa := 'Tu pieza se encuentra en fabricación por deposición de filamento (FDM) capa por capa.';
      ELSE
        v_mensaje_etapa := 'Tu pieza se encuentra en impresora 3D SLA fotopolimerizando resina líquida de alta definición.';
      END IF;
    WHEN 'CURADO' THEN
      v_porcentaje := 55;
      IF v_tecnologia = 'FDM' THEN
        v_mensaje_etapa := 'Retiro de soportes y limpieza técnica inicial para preparar el acabado de tu pieza.';
      ELSE
        v_mensaje_etapa := 'Lavado químico para remover residuos y curado en cámara ultravioleta para máxima dureza.';
      END IF;
    WHEN 'PINTADO_ARMADO' THEN
      v_porcentaje := 75;
      v_mensaje_etapa := 'Retiro de soportes, lijado fino, imprimación y detallado en mesa de pintura/armado artesanal.';
    WHEN 'CONTROL_CALIDAD' THEN
      v_porcentaje := 90;
      v_mensaje_etapa := 'Inspección minuciosa de tolerancias, acabado y empaque protector para despacho.';
    WHEN 'ENTREGADO' THEN
      v_porcentaje := 100;
      v_mensaje_etapa := '¡Tu pedido está terminado, inspeccionado y disponible para entrega inmediata o envío!';
    WHEN 'CANCELADO' THEN
      v_porcentaje := 0;
      v_mensaje_etapa := 'Esta orden fue marcada como cancelada. Contáctanos por WhatsApp si requieres asistencia.';
    ELSE
      v_porcentaje := 20;
      v_mensaje_etapa := 'Tu pieza está en proceso activo dentro de nuestro taller.';
  END CASE;

  v_pagado_total := (
    COALESCE(v_ot.saldo_pendiente, 0) <= 0
    AND (COALESCE(v_ot.abono, 0) > 0 OR COALESCE(v_ot.total_abonado, 0) > 0)
  ) OR LOWER(COALESCE(v_ot.estado_pago, '')) LIKE '%pagado%';

  v_primer_nombre := COALESCE(
    NULLIF(split_part(trim(COALESCE(v_ot.cliente_nombre, '')), ' ', 1), ''),
    'Cliente'
  );

  RETURN jsonb_build_object(
    'encontrado', true,
    'numero_ot', v_ot.numero_ot,
    'cotizacion_numero', COALESCE(v_ot.cotizacion_numero, ''),
    'pieza_nombre', COALESCE(v_ot.item_nombre, 'Pieza 3D Personalizada'),
    'cantidad', COALESCE(v_ot.cantidad, 1),
    'tecnologia', v_tecnologia,
    'material', COALESCE(NULLIF(v_ot.filamento_nombre, ''), CASE WHEN v_tecnologia = 'FDM' THEN 'Filamento Técnico FDM' ELSE 'Resina UV 8K' END),
    'estado_actual', v_estado,
    'porcentaje_progreso', v_porcentaje,
    'mensaje_etapa', v_mensaje_etapa,
    'pagado_total', v_pagado_total,
    'cliente_primer_nombre', v_primer_nombre,
    'tiempo_entrega_estimado', COALESCE(v_ot.tiempo_entrega_estimado, '3 a 5 días hábiles'),
    'fecha_entrega_prometida', v_ot.fecha_entrega_prometida,
    'fecha_finalizacion', v_ot.fecha_finalizacion,
    'taller_whatsapp', COALESCE(v_cfg.telefono_contacto, '3202796115'),
    'taller_correo', COALESCE(v_cfg.correo, 'wjgeeks3d@gmail.com'),
    'taller_instagram', COALESCE(v_cfg.instagram, '@WJGEEKS3D')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_tracking_info(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_info(text) TO anon, authenticated, service_role;

-- 4. Revocar acceso anónimo (anon) a todas las RPCs administrativas SECURITY DEFINER
DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.admin_crear_usuario(text, text, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.admin_crear_usuario(text, text, text, text, text, boolean) TO service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.admin_toggle_usuario_activo(uuid, boolean) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.admin_toggle_usuario_activo(uuid, boolean) TO service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.dispatch_daily_briefing_whatsapp() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.dispatch_daily_briefing_whatsapp() TO authenticated, service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.fn_archivar_notificaciones_estancadas() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.fn_archivar_notificaciones_estancadas() TO authenticated, service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.fn_cambiar_pin_usuario(uuid, text, text, boolean, text, text) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.fn_cambiar_pin_usuario(uuid, text, text, boolean, text, text) TO authenticated, service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.fn_eliminar_cobro_duplicado(uuid) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.fn_eliminar_cobro_duplicado(uuid) TO authenticated, service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.fn_whatsapp_healthcheck() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.fn_whatsapp_healthcheck() TO authenticated, service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.get_daily_company_briefing() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.get_daily_company_briefing() TO authenticated, service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.solicitar_otp_whatsapp(text, text, timestamp with time zone) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.solicitar_otp_whatsapp(text, text, timestamp with time zone) TO service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.verificar_otp_y_cambiar_password(text, text, text) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.verificar_otp_y_cambiar_password(text, text, text) TO service_role;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;
