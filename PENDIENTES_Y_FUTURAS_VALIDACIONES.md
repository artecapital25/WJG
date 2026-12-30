# Bitácora de Pendientes y Futuras Validaciones — WJGEEKS 3D PRO

Este documento forma parte del repositorio para hacer seguimiento claro entre lo que **ya está operativo** y lo que **queda pendiente o en validación** con el equipo (Germán, Wendy y Juan). También está conectado con la nueva pestaña **"📝 Bitácora & Futuras Validaciones"** dentro de **Estado de la Empresa** en la aplicación web y con la tabla `backlog_mejoras_empresa` en Supabase.

---

## 1. Reglas de Inventario Aprobadas y Activas (Cerrado 2026-12-30 — `ERR-002`)

### ✅ Descuento Automático y Reversión Atómica de Inventario (POS, Resinas, Filamentos e Insumos)
- **Estado:** `resuelto` (aprobado por Germán, Wendy y Juan)
- **Reglas activas:**
  1. **POS Express (`productos_stock`):** El stock físico se descuenta **al momento de entregar** (`entregado` o `parcial` con `cantidad_entregada > 0`, incluyendo el botón *Marcar Entregado*), tanto en ventas de 1 producto como **multi-producto**, respetando `configuracion_taller.pos_descuento_stock_default`.
  2. **Taller / Producción (`resinas`, `filamentos`, `insumos`):** Los materiales se descuentan al pasar a producción (`Imprimiendo` en adelante) mediante una única regla compartida (`calcularDeltasMaterialesOT`).
  3. **Cancelación con producto ya en producción:** Si una OT **ya inició producción** (`Imprimiendo` o posterior) y se cancela antes de entregarse, el material de producción **se mantiene descontado** (y si no se había rebajado aún, se descuenta automáticamente al cancelar, salvo purga de registro de prueba). Si se cancela antes de iniciar producción (`En Cola` / `Diseño / Pre-Impresión`), no se descuenta material y si existía un descuento previo se revierte.
  4. **Reversión POS:** Al editar cantidades/productos o cancelar/eliminar una venta POS (`devolverStock`), las unidades físicas entregadas se ajustan/reponen exactamente a su valor inicial.

---

## 2. Mejoras Implementadas (Historial Reciente — Noviembre & Diciembre 2026)
1. **Visibilidad y Reconexión Directa de WhatsApp Corporativo (+57 320 2796115):**
   - Indicador en vivo en la cabecera (`HeaderMinimal.tsx`) y estado conectado en `whatsapp_baileys_sessions` en Supabase (**sesión persistente operativa**).
   - Botón directo en `ModalConfirmacionWhatsApp.tsx` para abrir el vinculador QR sin perder la venta ni la cotización, y envío asistido por `wa.me` limpio sin JSON crudo.
2. **Identidad Única de Clientes (Cédula/NIT, Teléfono 10 dígitos, Correo y Cotejo por Nombre):**
   - Consolidación de clientes, búsqueda unificada en POS/Cotizador/Directorio, modal **Historial 360°** y eliminación segura en Supabase (`ON DELETE SET NULL`).
3. **Ecosistema Diciembre 2026 (Operación, BI Recharts Pro, UX Móvil y Seguridad):**
   - **Centro de Plantillas (`plantillas_mensajes`):** 30 plantillas WhatsApp + Correo HTML con variables `{{...}}` y salvaguarda de saldo.
   - **POS Express 2.0, Regla 50% / Fiado & Libro de Recaudos:** Sincronización unificada en `abonos_pagos`, archivo de **Pedidos Cerrados (100%)** y **tablas compactas expandibles en móvil** con conmutador Tabla/Tarjetas.
   - **Hub KPIs & Analítica Dinámica BI (`Recharts Pro`):** Gráficas interactivas con gradientes, comparativa dual Barras+Línea (`Ingresos vs Egresos`), `% participación`, promedio y soporte completo de **Tema Claro/Oscuro**.
   - **Primitivas UI 100% (`WjgNumberInput`) & Sincronización Diferencial:** Eliminación de `<input type="number">` crudos, sync diferencial con rollback seguro en Stock y Catálogos (`resinas`, `filamentos`, `insumos`), Cron Radar 7:00 AM Colombia y endurecimiento de seguridad en Supabase (`vista_balance_taller` `security_invoker`, `search_path` fijo en `fn_touch_ultima_actividad_at`).

---

## 3. Pendientes por Implementar / Escalar (Backlog)
- [x] **Persistencia Remota de Sesión WhatsApp Gateway:** Credenciales Baileys persistidas en `public.whatsapp_baileys_sessions` en Supabase.
- [x] **Monitor Externo `/health` (Render Free) y Limpieza de Alertas (2026-12-30 — `ERR-001`):** Cron `wjgeeks-whatsapp-health-keepalive` cada 10 min en Supabase (`whatsapp_gateway_health_logs`) y botones para resolver/borrar alertas acumuladas en `ModuleAlertBar`, `FrontendErrorMonitorPanel` y `CalendarOperationalView`.
- [x] **Validación Integral de Descuentos de Inventario (2026-12-30 — `ERR-002`):** Activado descuento al entregar en POS (1 producto y multi-ítem), descuento desde `Imprimiendo` en Taller y regla de no devolución de material si una OT cancelada ya estaba en producción. Cubierto por pruebas de ciclo completo.
- [ ] **Pasarela de Pagos Automática (Wompi / Bold / PSE):** Links de pago en WhatsApp y portal de cliente con conciliación automática.
- [x] **Módulo de Envíos Nacionales y Guías (2026-12-30 — `AUX-001`):** Tabla `public.envios_nacionales` en Supabase, pestaña en **Ventas** con transportadoras (Interrapidísimo, Envía, Servientrega, Coordinadora, Deprisa), enlaces de rastreo, WhatsApp de guía y rótulo PDF A6 de empaque frágil.
- [x] **Seguimiento Comercial Unificado Cotizaciones + POS (2026-12-30):** Pestaña `radar_comercial` en **Ventas** con alertas de tiempo sin movimiento (48h/96h cotizaciones, 72h/144h POS/aprobadas), filtros por canal/responsable y acción rápida de contacto por WhatsApp / registro hoy.
- [x] **Horómetro de Impresoras y Vida Útil de FEP / LCD / Boquillas (2026-12-30 — `AGES-002`):** Implementado contador acumulado de horas en `public.maquinas` (`horas_acumuladas`, `ultimo_mantenimiento_at`, `notas_mantenimiento`), bandera `ordenes_trabajo.horometro_registrado`, servicio `printerHorometerService.ts`, acumulación automática desde Taller y panel con barras de desgaste y reinicio por componente en Maquinaria.
- [ ] **Facturación Electrónica DIAN (`AGES-003`):** Separada en hallazgo propio para integración futura con proveedor tecnológico autorizado.
- [x] **Depuración de Clientes Vacíos y Verificación de Abonos Duplicados (2026-12-29):** Eliminados los 5 clientes huérfanos sin datos de contacto (0 referencias), verificados 0 abonos duplicados del mismo día/hora en `abonos_pagos` y corregido Security Advisor `vista_balance_taller` a `security_invoker = true`.
- [ ] **Operativos Manuales Diferidos (2026-12-30):** Ingresar manualmente en Configuración `nit_cc` (cédula de Juan) y `direccion_notificaciones` (`sitio_web` no aplica por ahora), iniciar sesión OAuth en Canva para exportar la presentación gerencial y activar *Leaked Password Protection* en Supabase Auth cuando se escale del plan **Free** a Pro.

