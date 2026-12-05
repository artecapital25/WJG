-- ============================================================================
-- OLA 2: Identidad Legal Editable (Ley 1581 / Ley 1480) + Fotos de Avance OT
-- ============================================================================

-- 1. Columnas legales configurables en public.configuracion_taller
ALTER TABLE public.configuracion_taller
  ADD COLUMN IF NOT EXISTS razon_social text DEFAULT 'WJGEEKS 3D PRO',
  ADD COLUMN IF NOT EXISTS nit_cc text DEFAULT '',
  ADD COLUMN IF NOT EXISTS regimen_tributario text DEFAULT 'Régimen Simple / No Responsable de IVA',
  ADD COLUMN IF NOT EXISTS ciudad text DEFAULT 'Bogotá D.C., Colombia',
  ADD COLUMN IF NOT EXISTS direccion_notificaciones text DEFAULT '',
  ADD COLUMN IF NOT EXISTS correo_habeas_data text DEFAULT 'wjgeeks3d@gmail.com',
  ADD COLUMN IF NOT EXISTS dias_garantia_fabrica integer DEFAULT 15,
  ADD COLUMN IF NOT EXISTS dias_validez_cotizacion integer DEFAULT 15,
  ADD COLUMN IF NOT EXISTS sitio_web text DEFAULT '',
  ADD COLUMN IF NOT EXISTS notas_legales_adicionales text DEFAULT '';

-- 2. Galería de evidencia fotográfica real en public.ordenes_trabajo
ALTER TABLE public.ordenes_trabajo
  ADD COLUMN IF NOT EXISTS fotos_avance jsonb DEFAULT '[]'::jsonb;

-- 3. Actualizar RPC pública get_public_tracking_info con fotos_avance y empresa_legal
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
  v_empresa_legal jsonb;
BEGIN
  v_clean_token := replace(lower(trim(COALESCE(p_token, ''))), '-', '');

  IF length(v_clean_token) < 16 THEN
    RETURN jsonb_build_object(
      'encontrado', false,
      'mensaje', 'El enlace de seguimiento es inválido o está incompleto.'
    );
  END IF;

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
    COALESCE(o.fotos_avance, '[]'::jsonb) AS fotos_avance,
    cot.tiempo_entrega_estimado
  INTO v_ot
  FROM public.ordenes_trabajo o
  LEFT JOIN public.cotizaciones cot ON o.cotizacion_id = cot.id
  WHERE replace(lower(trim(COALESCE(o.tracking_token, ''))), '-', '') = v_clean_token
  LIMIT 1;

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
      COALESCE(o.fotos_avance, '[]'::jsonb) AS fotos_avance,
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
    instagram,
    titular_cuenta,
    razon_social,
    nit_cc,
    regimen_tributario,
    ciudad,
    direccion_notificaciones,
    correo_habeas_data,
    dias_garantia_fabrica,
    dias_validez_cotizacion,
    sitio_web,
    notas_legales_adicionales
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

  v_empresa_legal := jsonb_build_object(
    'razon_social', COALESCE(NULLIF(v_cfg.razon_social, ''), NULLIF(v_cfg.titular_cuenta, ''), 'WJGEEKS 3D PRO'),
    'nit_cc', COALESCE(v_cfg.nit_cc, ''),
    'regimen_tributario', COALESCE(NULLIF(v_cfg.regimen_tributario, ''), 'Régimen Simple / No Responsable de IVA'),
    'ciudad', COALESCE(NULLIF(v_cfg.ciudad, ''), 'Bogotá D.C., Colombia'),
    'direccion_notificaciones', COALESCE(v_cfg.direccion_notificaciones, ''),
    'correo_habeas_data', COALESCE(NULLIF(v_cfg.correo_habeas_data, ''), NULLIF(v_cfg.correo, ''), 'wjgeeks3d@gmail.com'),
    'dias_garantia_fabrica', COALESCE(v_cfg.dias_garantia_fabrica, 15),
    'dias_validez_cotizacion', COALESCE(v_cfg.dias_validez_cotizacion, 15),
    'sitio_web', COALESCE(v_cfg.sitio_web, ''),
    'notas_legales_adicionales', COALESCE(v_cfg.notas_legales_adicionales, ''),
    'telefono_contacto', COALESCE(v_cfg.telefono_contacto, '3202796115'),
    'correo', COALESCE(v_cfg.correo, 'wjgeeks3d@gmail.com'),
    'instagram', COALESCE(v_cfg.instagram, '@WJGEEKS3D')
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
    'fotos_avance', COALESCE(v_ot.fotos_avance, '[]'::jsonb),
    'empresa_legal', v_empresa_legal,
    'taller_whatsapp', COALESCE(v_cfg.telefono_contacto, '3202796115'),
    'taller_correo', COALESCE(v_cfg.correo, 'wjgeeks3d@gmail.com'),
    'taller_instagram', COALESCE(v_cfg.instagram, '@WJGEEKS3D')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_tracking_info(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_info(text) TO anon, authenticated, service_role;
