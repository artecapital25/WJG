-- ============================================================================
-- OLA 1B: CUTOVER DE SEGURIDAD ESTRICTA (RLS + Limpieza de PINs en texto plano)
-- IMPORTANTE: Ejecutar DESPUÉS de desplegar Ola 1A en Vercel y verificar que
-- Germán, Wendy y Juan pueden iniciar sesión con Supabase Auth JWT.
-- ============================================================================

-- 1. Eliminar políticas abiertas (anon/public USING true) en todas las tablas operativas
DROP POLICY IF EXISTS "Permitir anon y auth en abonos_pagos" ON public.abonos_pagos;
DROP POLICY IF EXISTS "Permitir anon y auth en archivos_stl" ON public.archivos_stl;
DROP POLICY IF EXISTS "Permitir anon y auth en backlog_mejoras_empresa" ON public.backlog_mejoras_empresa;
DROP POLICY IF EXISTS "Permitir acceso colaborativo a calendar_events" ON public.calendar_events;
DROP POLICY IF EXISTS "Permitir anon y auth en clientes" ON public.clientes;
DROP POLICY IF EXISTS "Colaborativo: CRUD configuracion_taller" ON public.configuracion_taller;
DROP POLICY IF EXISTS "Acceso Taller consumos_reales_produccion" ON public.consumos_reales_produccion;
DROP POLICY IF EXISTS "Permitir anon y auth en cotizacion_items" ON public.cotizacion_items;
DROP POLICY IF EXISTS "Permitir anon y auth en cotizaciones" ON public.cotizaciones;
DROP POLICY IF EXISTS "Acceso Taller egresos_taller" ON public.egresos_taller;
DROP POLICY IF EXISTS "Permitir anon y auth en estados_ot" ON public.estados_ot;
DROP POLICY IF EXISTS "Acceso total filamentos" ON public.filamentos;
DROP POLICY IF EXISTS "Permitir anon y auth en herramientas_links" ON public.herramientas_links;
DROP POLICY IF EXISTS "Acceso Taller historial_estados_ot" ON public.historial_estados_ot;
DROP POLICY IF EXISTS "Acceso Taller insumos" ON public.insumos;
DROP POLICY IF EXISTS "Acceso Taller maquinas" ON public.maquinas;
DROP POLICY IF EXISTS "Permitir anon y auth en ordenes_trabajo" ON public.ordenes_trabajo;
DROP POLICY IF EXISTS "Acceso colaborativo plantillas_mensajes" ON public.plantillas_mensajes;
DROP POLICY IF EXISTS "Acceso total produccion_interna" ON public.produccion_interna;
DROP POLICY IF EXISTS "Acceso Taller productos_stock" ON public.productos_stock;
DROP POLICY IF EXISTS "Permitir acceso total a proveedores" ON public.proveedores;
DROP POLICY IF EXISTS "Acceso Taller registro_notificaciones" ON public.registro_notificaciones;
DROP POLICY IF EXISTS "Acceso Taller resinas" ON public.resinas;
DROP POLICY IF EXISTS "Permitir anon y auth en solicitudes_insumos" ON public.solicitudes_insumos;
DROP POLICY IF EXISTS "Permitir anon y auth en tarea_avances" ON public.tarea_avances;
DROP POLICY IF EXISTS "Permitir anon y auth en tareas_equipo" ON public.tareas_equipo;
DROP POLICY IF EXISTS "Permitir anon y auth en tarifario_categorias" ON public.tarifario_categorias;
DROP POLICY IF EXISTS "Permitir anon y auth en tarifario_receta_insumos" ON public.tarifario_receta_insumos;
DROP POLICY IF EXISTS "Permitir anon y auth en tarifas_tamanos" ON public.tarifas_tamanos;
DROP POLICY IF EXISTS "Permitir anon y auth en usuarios_taller" ON public.usuarios_taller;
DROP POLICY IF EXISTS "Permitir anon y auth en ventas_express" ON public.ventas_express;

-- 2. Políticas estrictas: Solo personal activo autenticado (Supabase Auth JWT)
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'abonos_pagos',
    'archivos_stl',
    'backlog_mejoras_empresa',
    'calendar_events',
    'clientes',
    'configuracion_taller',
    'consumos_reales_produccion',
    'cotizacion_items',
    'cotizaciones',
    'egresos_taller',
    'estados_ot',
    'filamentos',
    'herramientas_links',
    'historial_estados_ot',
    'insumos',
    'maquinas',
    'ordenes_trabajo',
    'plantillas_mensajes',
    'produccion_interna',
    'productos_stock',
    'proveedores',
    'registro_notificaciones',
    'resinas',
    'solicitudes_insumos',
    'tarea_avances',
    'tareas_equipo',
    'tarifario_categorias',
    'tarifario_receta_insumos',
    'tarifas_tamanos',
    'ventas_express'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_table);
    EXECUTE format('DROP POLICY IF EXISTS "Staff autenticado CRUD %I" ON public.%I;', v_table, v_table);
    EXECUTE format(
      'CREATE POLICY "Staff autenticado CRUD %I" ON public.%I FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());',
      v_table, v_table
    );
  END LOOP;
END $$;

-- 3. Políticas granulares en usuarios_taller
ALTER TABLE public.usuarios_taller ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff lee directorio usuarios_taller" ON public.usuarios_taller;
CREATE POLICY "Staff lee directorio usuarios_taller"
  ON public.usuarios_taller
  FOR SELECT
  TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "Staff actualiza su propio perfil o Admin gestiona usuarios_taller" ON public.usuarios_taller;
CREATE POLICY "Staff actualiza su propio perfil o Admin gestiona usuarios_taller"
  ON public.usuarios_taller
  FOR UPDATE
  TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_active_admin())
  WITH CHECK (auth_user_id = auth.uid() OR public.is_active_admin());

DROP POLICY IF EXISTS "Admin inserta en usuarios_taller" ON public.usuarios_taller;
CREATE POLICY "Admin inserta en usuarios_taller"
  ON public.usuarios_taller
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "Admin elimina en usuarios_taller" ON public.usuarios_taller;
CREATE POLICY "Admin elimina en usuarios_taller"
  ON public.usuarios_taller
  FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- 4. Tablas sensibles exclusivas de backend (service_role)
ALTER TABLE public.google_calendar_connections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Solo service_role google_calendar_connections" ON public.google_calendar_connections;
CREATE POLICY "Solo service_role google_calendar_connections"
  ON public.google_calendar_connections
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

ALTER TABLE public.whatsapp_baileys_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Solo service_role whatsapp_baileys_sessions" ON public.whatsapp_baileys_sessions;
CREATE POLICY "Solo service_role whatsapp_baileys_sessions"
  ON public.whatsapp_baileys_sessions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 5. Purgar PINs en texto plano de cuentas ya vinculadas a Supabase Auth
UPDATE public.usuarios_taller
SET pin_acceso = NULL
WHERE auth_user_id IS NOT NULL;
