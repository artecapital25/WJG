---
titulo: "Registro de Cierres, Auditoría y Olas — Diciembre 2026"
tipo_nota: produccion
entorno: produccion
actualizado: 2026-12-30
tags:
  - atlas/produccion
  - atlas/cierre
---

# Registro de Cierres y Auditoría — Diciembre 2026

> [!success] Resumen ejecutivo (2026-12-30)
> Se completó la auditoría en vivo de Supabase, la ejecución de las 4 olas de saneamiento/arquitectura/operación/observabilidad y el cierre **100% de las Olas 0–5 del Design System Carbon Graphite Craft**.
> - **Pruebas automatizadas:** `66/66` archivos aprobados (**341/341 tests** en verde).
> - **Compilación y bundle:** `tsc --noEmit` con **0 errores** y `vite build` limpio (`index-*.js`: `824.23 kB` → **`318.02 kB`**, **`-61.4%`**, `0` advertencias > 600 kB, `0` ciclos).
> - **QA Visual Playwright:** **24/24 pestañas** (`1440×900`, `390×844`) + móvil extremo **`360×780`** Claro/Oscuro (`0` errores consola, `0` overflow, `0` botones sin etiqueta, `0` imágenes sin `alt`).
> - **Security Advisors (Supabase):** **0 lints de nivel `ERROR`**.
> - **Incidentes nuevos:** **0 incidentes operativos abiertos**; se aplicó un hardening preventivo revocando permisos `EXECUTE` anónimos/públicos en `ping_whatsapp_gateway_health()` y `fn_sincronizar_abono_ot()`.

## 1. Auditoría de incidentes en vivo (2026-12-30)

- **`public.frontend_error_logs`:** 0 errores nuevos tras el cierre de la Ola 4B (`ATEC-001`). Los 6 registros históricos de la madrugada del 30-dic (`loadUsuarios` y `dispararAlertasStockBajo`) ya fueron corregidos en código y pueden limpiarse desde **Plan WJG → Diagnóstico** con los nuevos botones **Resolver todas** / **Borrar resueltos**.
- **`public.registro_notificaciones` (últimos 7 días):** 43 envíos con estado `ENVIADO`, 0 `FALLIDO`. Los 30 `PENDIENTE` corresponden a registros legados del canal `WHATSAPP_CLOUD_API` anteriores al 26-dic-2026.
- **`cron.job` y `cron.job_run_details`:** `wjgeeks-daily-briefing-7am-colombia` (`0 12 * * *`) acumula **8/8 ejecuciones diarias exitosas**. Se añadió `wjgeeks-whatsapp-health-keepalive` (`*/10 * * * *`) activo con ping verificado en `public.whatsapp_gateway_health_logs`.
- **Hardening RPC (`get_advisors(type: "security")`):** se detectaron `public.ping_whatsapp_gateway_health()` y `public.fn_sincronizar_abono_ot()` ejecutables por `anon`/`authenticated`; se revocó `EXECUTE` dejando únicamente `public.get_public_tracking_info(text)` como RPC pública intencional del portal de clientes.

## 2. Estado consolidado de los 9 hallazgos del Atlas

| ID | Nota en Obsidian | Estado | Cierre / Evidencia clave |
| :--- | :--- | :--- | :--- |
| `ATEC-001` | [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]] | `resuelto` | 4 olas: `cloudSyncService.ts` (25L fachada + 8 módulos), `CatalogosManager.tsx` (537L + 8 módulos), `POSExpressView.tsx` (584L + 4 módulos), `App.tsx` (1,423L + 12 módulos). |
| `ATEC-002` | [[ATEC-002-Seed-Gigante-initialCotizaciones-6129-Lineas]] | `resuelto` | Movido a `scripts/seeds/initialCotizaciones.ts` fuera del bundle de producción (-140.58 kB). |
| `ATEC-003` | [[ATEC-003-Edge-Functions-Duplicadas-en-Supabase]] | `resuelto` | Eliminadas 3 funciones obsoletas no desplegadas; 6 canónicas `ACTIVE` en Supabase. |
| `AGES-001` | [[AGES-001-Sin-Monitoreo-Errores-Frontend-Tipo-Sentry]] | `resuelto` | `public.frontend_error_logs` + `errorMonitoringService.ts` (sin PII) + `FrontendErrorMonitorPanel.tsx` + limpieza masiva. |
| `ERR-002` | [[ERR-002-Descuentos-Inventario-POS-Desactivados-En-Validacion]] | `resuelto` | Descuento al entregar en POS (1 y multi-ítem), descuento desde `Imprimiendo` en Taller, conservación de material si se cancela en producción y pruebas de ciclo completo. |
| `AGES-002` | [[AGES-002-Backlog-Operativo-y-Seguridad-Supabase]] | `en-progreso` | Vista `vista_balance_taller` (`security_invoker`), 5 clientes huérfanos depurados, 0 abonos duplicados y **horómetro FEP/LCD/boquillas** implementado. Diferidos: datos legales manuales y *Leaked Password Protection* (plan Free). |
| `AUX-001` | [[AUX-001-Cobro-Sin-Pasarela-Automatica-Ni-Guias-Envio]] | `en-progreso` | **Envíos Nacionales, guías y rótulo PDF A6 frágil** implementados (`envios_nacionales`). Diferida: pasarela Wompi/Bold/PSE. |
| `ERR-001` | [[ERR-001-WhatsApp-Gateway-En-Render-Plan-Free]] | `en-progreso` | Keepalive externo cada 10 min vía `pg_cron` (`whatsapp_gateway_health_logs`) y botones para resolver/borrar alertas. En observación de 7 días. |
| `AGES-003` | [[AGES-003-Facturacion-Electronica-DIAN]] | `detectado` | Separado de `AGES-002` para integración futura con proveedor tecnológico autorizado. |

## 3. Nuevos módulos operativos implementados

- **Horómetro de Impresoras y Mantenimiento Preventivo:** `src/services/printerHorometerService.ts`, migración `maquinas_horometro_y_mantenimiento`, acumulación automática desde Taller (`Curado` en adelante), barras de desgaste en `MaquinariaCatalogoTab.tsx` (≥80 % `warning`, ≥95 % `danger`), ajuste manual `+1h` / `+5h` y reinicio por componente.
- **Envíos Nacionales y Rótulos PDF Frágil (`envios`):** `src/features/envios/`, tabla `public.envios_nacionales` con 4 políticas RLS, enlaces de rastreo (*Interrapidísimo, Envía, Servientrega, Coordinadora, Deprisa*), envío de guía por WhatsApp y rótulo PDF A6 (`105 × 148 mm`).
- **Seguimiento Comercial Unificado (`radar_comercial`):** `src/features/seguimientoComercial/`, vista conjunta **Cotizaciones + POS Express** con alertas de tiempo sin movimiento (`≥48h / ≥96h` cotizaciones sin aprobar; `≥72h / ≥144h` POS o aprobadas abiertas), WhatsApp rápido y botón **Contactado hoy**.
- **Monitor `/health` y limpieza de alertas:** `src/services/alertResolutionService.ts` + controles **Resolver / Borrar**, **Limpiar todas** y **Restaurar** en `ModuleAlertBar.tsx`, `FrontendErrorMonitorPanel.tsx` y `CalendarOperationalView.tsx`.

## 4. Métricas de evolución (Antes vs Después)

| Indicador | Antes (2026-12-23) | Después (2026-12-30) |
| :--- | :--- | :--- |
| `src/App.tsx` | 7,029 líneas | 1,315 líneas (+ 12 módulos) |
| `src/services/cloudSyncService.ts` | 5,622 líneas | 25 líneas fachada (+ 8 módulos) |
| `src/components/catalogos/CatalogosManager.tsx` | 4,091 líneas | 537 líneas (+ 8 módulos) |
| `src/components/pos/POSExpressView.tsx` | 2,635 líneas | 584 líneas (+ 4 módulos) |
| Archivos en `src/` | 288 | 347 |
| Migraciones SQL en repo | 20 | 25 |
| Edge Functions `ACTIVE` (Supabase) | 6 (3 obsoletas en repo) | 6 (0 obsoletas en repo) |
| Suites / Pruebas Vitest | — | 66 suites / 341 tests verdes |
| Bundle principal (`index-*.js`) | 824.23 kB (warning > 600 kB) | **318.02 kB (-61.4%, 0 warnings)** |
| Deuda UI (`.btn` / `<select>` / `<input number>`) | Dispersa en 23 pestañas | **0 en toda la app (`WjgButton` + `WjgLinkButton` + Design System)** |
| Cobertura QA Playwright (Claro + Oscuro) | — | **24/24 pestañas (1440px, 390px) + 360×780 móvil extremo (0 errores)** |
| Security Advisors `ERROR` | 1 (`vista_balance_taller`) | 0 |

## 5. Migraciones SQL aplicadas en este ciclo (29–30 dic 2026)

1. `20261229_observability_and_view_security.sql` — `frontend_error_logs` + RLS + `vista_balance_taller` `security_invoker = true`.
2. `20261230_maquinas_horometro_y_mantenimiento.sql` — `horas_acumuladas`, `ultimo_mantenimiento_at`, `notas_mantenimiento` en `maquinas` y `horometro_registrado` en `ordenes_trabajo`.
3. `20261230_envios_nacionales.sql` — `public.envios_nacionales` + índices + 4 políticas RLS.
4. `20261230_whatsapp_gateway_health_monitor.sql` — `public.whatsapp_gateway_health_logs` + `ping_whatsapp_gateway_health()` + cron `*/10 * * * *`.
5. `20261230_revoke_anon_rpc_security_definer.sql` — revocación de `EXECUTE` para `PUBLIC, anon, authenticated` en `ping_whatsapp_gateway_health()` y `fn_sincronizar_abono_ot()`.

## 6. Cierre Olas 0–5 UI/UX Carbon Graphite Craft, Optimización de Bundle y QA Playwright

- **Centralización UI al 100% (`src/components/ui/`):** migración completa en las 24 pestañas con **`0` `<button className="btn">`, `0` `<a className="btn">`, `0` `<select>` nativos y `0` `<input type="number">` crudos** (excluyendo `src/components/ui` y `__tests__`). Incorporación de `WjgLinkButton` (`src/components/ui/primitives/WjgLinkButton.tsx`) reutilizando `WJG_BUTTON_VARIANT_CLASSES` / `WJG_BUTTON_SIZE_CLASSES` de `WjgButton.tsx` en los 9 enlaces de acción restantes (`DirectorioCatalogoTab`, `ProjectPlanView`, `STLAnalyzer`, `FinancialReportView`, `TeamTasksView`, `ToolsHubView`, `LegalDocumentsModal`).
- **Endurecimiento Tema Claro WCAG AA/AAA:** migración de hexadecimales fijos a variables `--wjg-tone-*` / `--bg-*` / `--text-*` en `src/index.css`, `HeaderMinimal.tsx` (`.header-status-pill`), `WjgEmptyState.tsx`, `WjgSwitch.tsx`, `WjgStatCard.tsx`, `alertSystem.ts`, `processRadarHelper.ts`, `salesOwnership.ts`, `OwnerBadgeSelector.tsx` y `Studio3DGeneratorsView.tsx` (6 hexadecimales invisibles en Claro).
- **Optimización de bundle (`vite.config.ts`):** limpieza de imports muertos en `App.tsx`, `React.lazy` para `PlantillasManagerView`, `StaffLoginModal`, `CambiarPinModal` y `ModalProduccionInterna`, y 4 `manualChunks` hoja sin ciclos (`vendor-qrcode`, `app-static-data`, `app-data-sync`, `app-ui-kit`). El entry chunk bajó de `824.23 kB` → **`318.02 kB`** (`-61.4%`, `0` advertencias > 600 kB).
- **Estabilidad WebGL y defensiva:** limpieza completa de escena WebGL (geometrías, materiales, texturas y remoción de canvas) en `Studio3DGeneratorsView.tsx` (equiparada a `STLAnalyzer.tsx`), fix defensivo `.toLowerCase()` en `CustomerTrackingView.tsx` ante búsquedas vacías o campos `undefined`, y `aria-label` descriptivos en botones `Subir Foto` de `ProductosStockView.tsx`.
- **Verificación Playwright (`?qa_preview=1`):** 24/24 pestañas a `1440×900` Claro, vistas clave a `390×844` Claro y barrido móvil extremo **`360×780`** Claro + Oscuro + Menú Operador (`0` errores consola, `0` overflow horizontal, `0` `ErrorBoundary`, `0` imágenes sin `alt`, `0` botones sin etiqueta).

## 7. Ítems diferidos intencionalmente

- **Configuración legal manual:** completar `nit_cc` (cédula de Juan) y `direccion_notificaciones` desde la interfaz (`sitio_web` no aplica por ahora).
- **Supabase Auth (*Leaked Password Protection*):** diferido mientras el proyecto continúe en plan **Free**.
- **Pasarela de pagos (Wompi / Bold / PSE):** pendiente en `AUX-001`.
- **Facturación electrónica DIAN:** separada en `AGES-003`.
- **Observación de 7 días (`ERR-001`):** validar estabilidad continua de `/health` antes de cerrar como `resuelto`.
