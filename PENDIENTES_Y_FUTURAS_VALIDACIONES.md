# Bitácora de Pendientes y Futuras Validaciones — WJGEEKS 3D PRO

Este documento forma parte del repositorio para hacer seguimiento claro entre lo que **ya está operativo** y lo que **queda pendiente o en validación** con el equipo (Germán, Wendy y Juan). También está conectado con la nueva pestaña **"📝 Bitácora & Futuras Validaciones"** dentro de **Estado de la Empresa** en la aplicación web y con la tabla `backlog_mejoras_empresa` en Supabase.

---

## 1. En Validación Futura (Pausado por Decisión Operativa)

### ⏸️ Reglas de Descuento Automático de Inventario (POS, Resinas, Filamentos e Insumos)
- **Estado:** `en_validacion`
- **Decisión actual:** Por instrucción explícita del equipo, **no se ejecutan descuentos automáticos de inventario por defecto desde POS Express** (`descontarStock` desactivado por defecto) hasta validar con mayor detalle y tiempo:
  1. Cómo se descuenta el stock físico en vitrina (`productos_stock`) frente a piezas personalizadas a pedido.
  2. Reglas exactas para merma de resina líquida (`resinas.peso_g`), carretes de filamento (`filamentos.stock_actual_g`) y consumos fraccionados/decimales de insumos (`insumos.stock_actual`).
  3. Protocolo de reversión cuando se edita o elimina una venta POS o una Orden de Trabajo.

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
- [ ] **Validación Integral de Descuentos de Inventario:** Revisar con el equipo las reglas exactas de bodega (resinas, filamentos e insumos) antes de reactivar descuentos automáticos por defecto.
- [ ] **Pasarela de Pagos Automática (Wompi / Bold / PSE):** Links de pago en WhatsApp y portal de cliente con conciliación automática.
- [ ] **Módulo de Envíos Nacionales y Guías:** Interrapidísimo, Envía, Servientrega y rótulos de empaque frágil.
- [ ] **Horómetro de Impresoras y Vida Útil de FEP / LCD / Boquillas:** Contador acumulado de horas UV y alertas preventivas de mantenimiento + Facturación DIAN.
- [ ] **Operativos Manuales Pendientes:** Completar `nit_cc` / `direccion_notificaciones` / `sitio_web` en Configuración, iniciar sesión OAuth en Canva para exportar la presentación gerencial, depurar los 2 abonos duplicados históricos / 5 clientes vacíos y activar *Leaked Password Protection* en Supabase Auth.

