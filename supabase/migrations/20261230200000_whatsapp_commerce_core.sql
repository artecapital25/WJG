-- ==============================================================================
-- MIGRACIÓN: WhatsApp Commerce Kit — Núcleo Estándar Multi-Tienda (WJG Piloto)
-- Fecha: 2026-12-30
-- Descripción:
--   Crea las 6 tablas replicables `wa_*` con RLS estricto para staff activo,
--   bucket privado `wa-comprobantes`, índices y RPCs públicas seguras para el
--   mini-catálogo / cotizador web (`?portal=catalogo-wa`).
--
-- Replicación en otras tiendas (Limpieza RR, Tienda del Abuelo, Juegos de Mesa):
--   - Reemplazar `is_active_staff()` por la función de verificación de staff del
--     proyecto destino si tiene otro nombre.
--   - Ajustar `rpc_wa_get_public_catalog()` para leer la tabla de productos de
--     esa tienda.
--
-- ROLLBACK (comentado):
--   DROP FUNCTION IF EXISTS public.rpc_wa_submit_public_request(jsonb);
--   DROP FUNCTION IF EXISTS public.rpc_wa_get_public_catalog();
--   DROP TABLE IF EXISTS public.wa_followup_queue;
--   DROP TABLE IF EXISTS public.wa_requests;
--   DROP TABLE IF EXISTS public.wa_messages;
--   DROP TABLE IF EXISTS public.wa_conversations;
--   DROP TABLE IF EXISTS public.wa_payment_methods;
--   DROP TABLE IF EXISTS public.wa_bot_config;
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Configuración general del bot y la tienda
CREATE TABLE IF NOT EXISTS public.wa_bot_config (
  id text PRIMARY KEY DEFAULT 'default',
  store_slug text NOT NULL DEFAULT 'wjgeeks-3d',
  store_name text NOT NULL DEFAULT 'WJGEEKS 3D',
  profile text NOT NULL DEFAULT 'HIBRIDO'
    CHECK (profile IN ('HIBRIDO', 'CATALOGO_RETAIL', 'COTIZACION_PERSONALIZADA')),
  channel_provider text NOT NULL DEFAULT 'simulator'
    CHECK (channel_provider IN ('simulator', 'meta_cloud_api', 'baileys_gateway')),
  enabled boolean NOT NULL DEFAULT true,
  welcome_message text NOT NULL DEFAULT '¡Hola! Bienvenido a WJGEEKS 3D. ¿Cómo te podemos ayudar hoy?',
  business_hours jsonb NOT NULL DEFAULT '{"timezone":"America/Bogota","label":"Lun-Sáb 8:00 a.m. - 7:00 p.m.","always_on_bot":true}'::jsonb,
  capabilities jsonb NOT NULL DEFAULT '{"catalog_retail":true,"custom_quote":true,"order_tracking":true,"catalog_web_bridge":true,"product_attributes":false,"customer_tiers":false}'::jsonb,
  delivery_config jsonb NOT NULL DEFAULT '{"enabled":true,"allow_pickup":true,"default_fee":12000,"free_shipping_min":150000,"pickup_address":"Taller WJGEEKS 3D (por confirmar dirección)"}'::jsonb,
  ai_config jsonb NOT NULL DEFAULT '{"enabled":true,"provider":"gemini_free","model":"gemini-2.5-flash-lite","parse_receipts":true,"daily_token_budget":50000}'::jsonb,
  followup_config jsonb NOT NULL DEFAULT '{"reminder_1_hours":2,"reminder_2_hours":12,"expiry_hours":36,"reminder_1_template":"Hola {{nombre}}, ¿pudiste revisar tu solicitud {{codigo}}? Quedamos atentos si tienes dudas o deseas confirmar.","reminder_2_template":"Hola {{nombre}}, este es nuestro último recordatorio para {{codigo}}. Si deseas continuar, respóndenos por aquí antes de que venza."}'::jsonb,
  handoff_config jsonb NOT NULL DEFAULT '{"notify_operator_name":"Germán","notify_phone":"+57 320 2796115","auto_resume_hours":24}'::jsonb,
  meta_config jsonb NOT NULL DEFAULT '{"phone_number_id":"","business_account_id":"","verify_token":"","webhook_url":""}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Llaves y medios de pago configurables por tienda
CREATE TABLE IF NOT EXISTS public.wa_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL DEFAULT 'BRE_B'
    CHECK (tipo IN ('BRE_B', 'NEQUI', 'BANCOLOMBIA', 'DAVIPLATA', 'LINK_PAGO', 'EFECTIVO', 'CONTRAENTREGA', 'OTRO')),
  nombre text NOT NULL,
  titular text NOT NULL DEFAULT '',
  identificador text NOT NULL DEFAULT '',
  instrucciones text NOT NULL DEFAULT '',
  qr_image_url text NOT NULL DEFAULT '',
  payment_link text NOT NULL DEFAULT '',
  aplica_anticipo boolean NOT NULL DEFAULT true,
  orden integer NOT NULL DEFAULT 1,
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Conversaciones (sesión + control bot/humano)
CREATE TABLE IF NOT EXISTS public.wa_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE,
  customer_name text NOT NULL DEFAULT 'Cliente WhatsApp',
  cliente_id uuid NULL,
  customer_tier text NOT NULL DEFAULT 'DETAL'
    CHECK (customer_tier IN ('DETAL', 'MAYORISTA', 'FRECUENTE')),
  control_mode text NOT NULL DEFAULT 'BOT'
    CHECK (control_mode IN ('BOT', 'HUMANO')),
  current_step text NOT NULL DEFAULT 'MENU_PRINCIPAL',
  context_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  assigned_to text NOT NULL DEFAULT 'Germán',
  handoff_reason text NOT NULL DEFAULT '',
  handoff_at timestamptz NULL,
  unread_count integer NOT NULL DEFAULT 0,
  last_message_preview text NOT NULL DEFAULT '',
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Mensajes del inbox en vivo (idempotentes por external_message_id)
CREATE TABLE IF NOT EXISTS public.wa_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.wa_conversations(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  sender_type text NOT NULL CHECK (sender_type IN ('client', 'bot', 'staff')),
  sender_name text NOT NULL DEFAULT '',
  message_type text NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text', 'interactive', 'image', 'document')),
  body text NOT NULL DEFAULT '',
  media_url text NULL,
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  external_message_id text UNIQUE NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Bandeja comercial de solicitudes (cotización preliminar 3D y pedidos/cotizaciones de catálogo)
CREATE TABLE IF NOT EXISTS public.wa_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  conversation_id uuid NULL REFERENCES public.wa_conversations(id) ON DELETE SET NULL,
  phone text NOT NULL,
  customer_name text NOT NULL DEFAULT 'Cliente WhatsApp',
  tipo text NOT NULL
    CHECK (tipo IN ('COTIZACION_PRELIMINAR', 'PEDIDO_CATALOGO', 'COTIZACION_CATALOGO')),
  estado text NOT NULL DEFAULT 'NUEVA'
    CHECK (estado IN ('NUEVA', 'EN_REVISION', 'COTIZADA', 'PENDIENTE_PAGO', 'PAGO_POR_VERIFICAR', 'APROBADA_POS', 'VENCIDA', 'CANCELADA')),
  items_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  custom_specs_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  entrega_tipo text NOT NULL DEFAULT 'POR_DEFINIR'
    CHECK (entrega_tipo IN ('DOMICILIO', 'RECOGER_TIENDA', 'POR_DEFINIR')),
  direccion_entrega text NOT NULL DEFAULT '',
  barrio_ciudad text NOT NULL DEFAULT '',
  costo_domicilio numeric NOT NULL DEFAULT 0,
  subtotal numeric NOT NULL DEFAULT 0,
  rango_min numeric NOT NULL DEFAULT 0,
  rango_max numeric NOT NULL DEFAULT 0,
  total_estimado numeric NOT NULL DEFAULT 0,
  comprobante_url text NULL,
  comprobante_ai_json jsonb NULL,
  notas_internas text NOT NULL DEFAULT '',
  cotizacion_id text NULL,
  venta_pos_id text NULL,
  assigned_to text NOT NULL DEFAULT 'Germán',
  expires_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Cola de seguimiento (Recordatorio 1, Recordatorio 2 y Vencimiento)
CREATE TABLE IF NOT EXISTS public.wa_followup_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.wa_conversations(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.wa_requests(id) ON DELETE CASCADE,
  step_type text NOT NULL CHECK (step_type IN ('REMINDER_1', 'REMINDER_2', 'EXPIRY')),
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'SENT', 'CANCELLED', 'SKIPPED')),
  executed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_wa_conversations_phone ON public.wa_conversations(phone);
CREATE INDEX IF NOT EXISTS idx_wa_conversations_mode_last ON public.wa_conversations(control_mode, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_wa_messages_conv_created ON public.wa_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_wa_requests_estado_tipo ON public.wa_requests(estado, tipo, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wa_followup_pending ON public.wa_followup_queue(status, scheduled_for ASC);
CREATE INDEX IF NOT EXISTS idx_wa_payment_methods_orden ON public.wa_payment_methods(activo, orden ASC);

-- Row Level Security (estricto para staff autenticado)
ALTER TABLE public.wa_bot_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wa_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wa_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wa_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wa_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wa_followup_queue ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wa_bot_config' AND policyname = 'Staff autenticado CRUD wa_bot_config') THEN
    CREATE POLICY "Staff autenticado CRUD wa_bot_config" ON public.wa_bot_config
      FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wa_payment_methods' AND policyname = 'Staff autenticado CRUD wa_payment_methods') THEN
    CREATE POLICY "Staff autenticado CRUD wa_payment_methods" ON public.wa_payment_methods
      FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wa_conversations' AND policyname = 'Staff autenticado CRUD wa_conversations') THEN
    CREATE POLICY "Staff autenticado CRUD wa_conversations" ON public.wa_conversations
      FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wa_messages' AND policyname = 'Staff autenticado CRUD wa_messages') THEN
    CREATE POLICY "Staff autenticado CRUD wa_messages" ON public.wa_messages
      FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wa_requests' AND policyname = 'Staff autenticado CRUD wa_requests') THEN
    CREATE POLICY "Staff autenticado CRUD wa_requests" ON public.wa_requests
      FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wa_followup_queue' AND policyname = 'Staff autenticado CRUD wa_followup_queue') THEN
    CREATE POLICY "Staff autenticado CRUD wa_followup_queue" ON public.wa_followup_queue
      FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
  END IF;
END $$;

-- Bucket privado para comprobantes y fotos enviadas por WhatsApp
INSERT INTO storage.buckets (id, name, public)
VALUES ('wa-comprobantes', 'wa-comprobantes', false)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Staff autenticado gestion wa-comprobantes') THEN
    CREATE POLICY "Staff autenticado gestion wa-comprobantes" ON storage.objects
      FOR ALL TO authenticated
      USING (bucket_id = 'wa-comprobantes' AND public.is_active_staff())
      WITH CHECK (bucket_id = 'wa-comprobantes' AND public.is_active_staff());
  END IF;
END $$;

-- RPC pública de solo lectura para el mini-catálogo web (?portal=catalogo-wa)
-- Devuelve únicamente datos comerciales seguros (sin tokens, secretos ni costos internos).
CREATE OR REPLACE FUNCTION public.rpc_wa_get_public_catalog()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store jsonb;
  v_products jsonb;
  v_categories jsonb;
  v_tarifas jsonb;
  v_payments jsonb;
BEGIN
  SELECT jsonb_build_object(
    'store_slug', c.store_slug,
    'store_name', c.store_name,
    'profile', c.profile,
    'welcome_message', c.welcome_message,
    'business_hours', c.business_hours,
    'capabilities', c.capabilities,
    'delivery_config', c.delivery_config,
    'whatsapp_phone', COALESCE(c.handoff_config->>'notify_phone', '+57 320 2796115')
  )
  INTO v_store
  FROM public.wa_bot_config c
  WHERE c.id = 'default'
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'codigo', p.codigo,
      'nombre', p.nombre,
      'categoria', p.categoria,
      'precio_unitario', COALESCE(NULLIF(p.precio_venta, 0), p.precio_unitario),
      'stock_actual', p.stock_actual,
      'descripcion', p.descripcion,
      'dimensiones', p.dimensiones,
      'material', p.material,
      'imagen_url', p.imagen_url
    ) ORDER BY p.categoria ASC, p.nombre ASC
  ), '[]'::jsonb)
  INTO v_products
  FROM public.productos_stock p
  WHERE COALESCE(p.activo, true) = true
    AND COALESCE(p.stock_actual, 0) > 0;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', tc.id,
      'slug', tc.slug,
      'nombre', tc.nombre,
      'descripcion', tc.descripcion,
      'usa_matriz_cm', tc.usa_matriz_cm,
      'cm_min', tc.cm_min,
      'cm_max', tc.cm_max,
      'orden', tc.orden,
      'activo', tc.activo
    ) ORDER BY tc.orden ASC
  ), '[]'::jsonb)
  INTO v_categories
  FROM public.tarifario_categorias tc
  WHERE COALESCE(tc.activo, true) = true;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', tt.id,
      'altura_cm', tt.altura_cm,
      'precio_sugerido', tt.precio_sugerido,
      'descripcion', tt.descripcion,
      'tiempo_estimado', tt.tiempo_estimado,
      'categoria_id', tt.categoria_id,
      'categoria_slug', tt.categoria_slug,
      'nombre', tt.nombre,
      'variante', tt.variante,
      'activo', tt.activo
    ) ORDER BY tt.orden ASC NULLS LAST, tt.altura_cm ASC NULLS LAST
  ), '[]'::jsonb)
  INTO v_tarifas
  FROM public.tarifas_tamanos tt
  WHERE COALESCE(tt.activo, true) = true;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', pm.id,
      'tipo', pm.tipo,
      'nombre', pm.nombre,
      'titular', pm.titular,
      'identificador', pm.identificador,
      'instrucciones', pm.instrucciones,
      'qr_image_url', pm.qr_image_url,
      'payment_link', pm.payment_link,
      'aplica_anticipo', pm.aplica_anticipo
    ) ORDER BY pm.orden ASC
  ), '[]'::jsonb)
  INTO v_payments
  FROM public.wa_payment_methods pm
  WHERE pm.activo = true;

  RETURN jsonb_build_object(
    'store', COALESCE(v_store, jsonb_build_object(
      'store_slug', 'wjgeeks-3d',
      'store_name', 'WJGEEKS 3D',
      'profile', 'HIBRIDO',
      'welcome_message', '¡Hola! Bienvenido a WJGEEKS 3D.',
      'delivery_config', jsonb_build_object('enabled', true, 'allow_pickup', true, 'default_fee', 12000),
      'whatsapp_phone', '+57 320 2796115'
    )),
    'products', v_products,
    'tarifario_categorias', v_categories,
    'tarifas_tamanos', v_tarifas,
    'payment_methods', v_payments
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_wa_get_public_catalog() TO anon, authenticated;

-- RPC pública controlada para enviar pedido/cotización desde ?portal=catalogo-wa
-- No permite lectura ni escritura directa en tablas privadas ni afecta abonos/stock.
CREATE OR REPLACE FUNCTION public.rpc_wa_submit_public_request(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_phone text;
  v_name text;
  v_tipo text;
  v_code text;
  v_conv_id uuid;
  v_req_id uuid;
  v_assigned text;
  v_r1_h numeric;
  v_r2_h numeric;
  v_exp_h numeric;
  v_summary text;
  v_subtotal numeric;
  v_fee numeric;
  v_total numeric;
  v_rmin numeric;
  v_rmax numeric;
BEGIN
  v_phone := regexp_replace(COALESCE(p_payload->>'phone', ''), '[^0-9+]', '', 'g');
  v_name := left(TRIM(COALESCE(p_payload->>'customer_name', 'Cliente Web')), 120);
  v_tipo := COALESCE(p_payload->>'tipo', 'PEDIDO_CATALOGO');

  IF length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 7 THEN
    RAISE EXCEPTION 'Teléfono válido requerido';
  END IF;

  IF v_tipo NOT IN ('COTIZACION_PRELIMINAR', 'PEDIDO_CATALOGO', 'COTIZACION_CATALOGO') THEN
    RAISE EXCEPTION 'Tipo de solicitud no válido';
  END IF;

  SELECT
    COALESCE(handoff_config->>'notify_operator_name', 'Germán'),
    COALESCE((followup_config->>'reminder_1_hours')::numeric, 2),
    COALESCE((followup_config->>'reminder_2_hours')::numeric, 12),
    COALESCE((followup_config->>'expiry_hours')::numeric, 36)
  INTO v_assigned, v_r1_h, v_r2_h, v_exp_h
  FROM public.wa_bot_config
  WHERE id = 'default'
  LIMIT 1;

  v_assigned := COALESCE(v_assigned, 'Germán');
  v_r1_h := COALESCE(v_r1_h, 2);
  v_r2_h := COALESCE(v_r2_h, 12);
  v_exp_h := COALESCE(v_exp_h, 36);

  v_code := CASE
    WHEN v_tipo = 'COTIZACION_PRELIMINAR' THEN 'WA-PRE-'
    WHEN v_tipo = 'COTIZACION_CATALOGO' THEN 'WA-COT-'
    ELSE 'WA-PED-'
  END || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  v_subtotal := GREATEST(0, COALESCE((p_payload->>'subtotal')::numeric, 0));
  v_fee := GREATEST(0, COALESCE((p_payload->>'costo_domicilio')::numeric, 0));
  v_total := GREATEST(0, COALESCE((p_payload->>'total_estimado')::numeric, v_subtotal + v_fee));
  v_rmin := GREATEST(0, COALESCE((p_payload->>'rango_min')::numeric, 0));
  v_rmax := GREATEST(0, COALESCE((p_payload->>'rango_max')::numeric, 0));

  v_summary := CASE
    WHEN v_tipo = 'COTIZACION_PRELIMINAR' THEN 'Solicitud 3D web ' || v_code
    WHEN v_tipo = 'COTIZACION_CATALOGO' THEN 'Cotización catálogo web ' || v_code
    ELSE 'Pedido catálogo web ' || v_code
  END;

  INSERT INTO public.wa_conversations (phone, customer_name, control_mode, current_step, assigned_to, unread_count, last_message_preview, last_message_at, updated_at)
  VALUES (v_phone, v_name, 'BOT', 'SEGUIMIENTO_SOLICITUD', v_assigned, 1, v_summary, now(), now())
  ON CONFLICT (phone) DO UPDATE SET
    customer_name = COALESCE(NULLIF(EXCLUDED.customer_name, ''), public.wa_conversations.customer_name),
    unread_count = public.wa_conversations.unread_count + 1,
    last_message_preview = EXCLUDED.last_message_preview,
    last_message_at = now(),
    updated_at = now()
  RETURNING id INTO v_conv_id;

  INSERT INTO public.wa_requests (
    code, conversation_id, phone, customer_name, tipo, estado,
    items_json, custom_specs_json, entrega_tipo, direccion_entrega, barrio_ciudad,
    costo_domicilio, subtotal, rango_min, rango_max, total_estimado,
    notas_internas, assigned_to, expires_at
  )
  VALUES (
    v_code,
    v_conv_id,
    v_phone,
    v_name,
    v_tipo,
    CASE WHEN v_tipo = 'PEDIDO_CATALOGO' THEN 'PENDIENTE_PAGO' ELSE 'NUEVA' END,
    COALESCE(p_payload->'items_json', '[]'::jsonb),
    COALESCE(p_payload->'custom_specs_json', '{}'::jsonb),
    CASE
      WHEN COALESCE(p_payload->>'entrega_tipo', 'POR_DEFINIR') IN ('DOMICILIO', 'RECOGER_TIENDA', 'POR_DEFINIR')
        THEN COALESCE(p_payload->>'entrega_tipo', 'POR_DEFINIR')
      ELSE 'POR_DEFINIR'
    END,
    left(COALESCE(p_payload->>'direccion_entrega', ''), 300),
    left(COALESCE(p_payload->>'barrio_ciudad', ''), 120),
    v_fee,
    v_subtotal,
    v_rmin,
    v_rmax,
    v_total,
    left(COALESCE(p_payload->>'notas_internas', ''), 500),
    v_assigned,
    now() + make_interval(hours => v_exp_h::int)
  )
  RETURNING id INTO v_req_id;

  INSERT INTO public.wa_messages (conversation_id, direction, sender_type, sender_name, message_type, body, metadata_json)
  VALUES (
    v_conv_id,
    'inbound',
    'client',
    v_name,
    'text',
    COALESCE(NULLIF(left(p_payload->>'message_summary', 1500), ''), v_summary),
    jsonb_build_object('source', 'public_web_portal', 'request_id', v_req_id, 'request_code', v_code)
  );

  INSERT INTO public.wa_followup_queue (conversation_id, request_id, step_type, scheduled_for)
  VALUES
    (v_conv_id, v_req_id, 'REMINDER_1', now() + make_interval(hours => GREATEST(1, v_r1_h::int))),
    (v_conv_id, v_req_id, 'REMINDER_2', now() + make_interval(hours => GREATEST(2, v_r2_h::int))),
    (v_conv_id, v_req_id, 'EXPIRY', now() + make_interval(hours => GREATEST(3, v_exp_h::int)));

  RETURN jsonb_build_object(
    'ok', true,
    'request_id', v_req_id,
    'code', v_code,
    'conversation_id', v_conv_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_wa_submit_public_request(jsonb) TO anon, authenticated;

-- Seed inicial idempotente de configuración WJGEEKS 3D
INSERT INTO public.wa_bot_config (id, store_slug, store_name, profile, channel_provider, enabled)
VALUES ('default', 'wjgeeks-3d', 'WJGEEKS 3D', 'HIBRIDO', 'simulator', true)
ON CONFLICT (id) DO NOTHING;

-- Habilitar Realtime para bandejas en vivo (idempotente)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.wa_conversations;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.wa_messages;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.wa_requests;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
