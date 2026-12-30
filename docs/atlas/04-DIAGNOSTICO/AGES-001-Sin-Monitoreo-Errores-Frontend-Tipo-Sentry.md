---
id: "AGES-001"
titulo: "Sin monitoreo centralizado de errores en frontend SPA (tipo Sentry)"
tipo: atasco-gestion
severidad: alta
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Taller-Produccion-7-Fases]]"
modulo: "[[Modulo-Core-App-y-Navegacion]]"
archivos:
  - "src/services/errorMonitoringService.ts"
  - "src/components/ui/ErrorBoundary.tsx"
  - "src/components/observability/FrontendErrorMonitorPanel.tsx"
  - "supabase/migrations/20261229_observability_and_view_security.sql"
impacto_usuario: "Con 288 archivos y uso diario en taller/POS, los errores de sincronización o UI en producción no generan alertas automáticas."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-29
tags:
  - atlas/hallazgo
  - atlas/atasco-gestion
---

# AGES-001 — Sin monitoreo centralizado de errores en frontend

## Resolución (2026-12-29)
1. **Infraestructura en Supabase:** se creó la tabla `public.frontend_error_logs` con RLS estricta (`is_active_staff()` para inserción/consulta, `is_active_admin()` para actualización/borrado) mediante `supabase/migrations/20261229_observability_and_view_security.sql`.
2. **Servicio centralizado sin PII:** se implementó `src/services/errorMonitoringService.ts` con redacción automática de correos, teléfonos, cédulas/NITs, tokens JWT/Bearer y query params (`sanitizePii`, `sanitizeMetadata`), deduplicación por `fingerprint` (60s), rate-limit (10 eventos/min) y listeners globales idempotentes (`initGlobalErrorMonitoring`).
3. **Integración completa en UI y sincronización:**
   - `src/components/ui/ErrorBoundary.tsx` conectado con props `moduleName` y `userRole` (`severity: 'fatal'`).
   - `src/main.tsx` inicializa el monitoreo global y protege la raíz (`moduleName="app-root"`).
   - `src/App.tsx` sincroniza el contexto `{ module, role }` y pasa `moduleName`/`userRole` a los `ErrorBoundary`.
   - `src/services/cloudSyncService.ts` reporta errores permanentes y reintentos repetidos (`retries >= 3` múltiplos de 3) desde `flushOutboxQueue()`.
4. **Panel de observabilidad in-app:** `src/components/observability/FrontendErrorMonitorPanel.tsx` montado en `ProjectPlanView` (pestaña `diagnostico`), con resumen de errores, botón **Marcar resuelto** y botón **Prueba controlada**.

## Criterio de verificación
- `src/services/__tests__/errorMonitoringService.test.ts` (5 tests nuevos) en verde; suite completa **60/60 archivos, 318/318 tests**.
- `npm run build` (`tsc && vite build`) exitoso (`3,078` módulos).
- Prueba controlada en Supabase (`frontend_error_logs`): inserción, lectura de contexto (`source: error_boundary`, `module: taller`, `user_role: ADMIN_COBRANZAS`, sin PII) y borrado del registro de prueba confirmados.
