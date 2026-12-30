---
id: "ERR-001"
titulo: "WhatsApp Gateway desplegado en plan free de Render (hibernación y desconexiones)"
tipo: error
severidad: alta
estado: en-progreso
origen: auditoria-codigo
flujo_afectado: "[[Flujo-05-WhatsApp-Gateway-y-Notificaciones]]"
modulo: "[[Modulo-Supabase-EdgeFunctions-y-WhatsApp]]"
archivos:
  - "render.yaml"
  - "scripts/whatsapp_gateway_server.cjs"
  - "supabase/migrations/20261230_whatsapp_gateway_health_monitor.sql"
  - "src/services/alertResolutionService.ts"
  - "src/components/observability/FrontendErrorMonitorPanel.tsx"
  - "src/components/alerts/ModuleAlertBar.tsx"
  - "src/components/calendar/CalendarOperationalView.tsx"
impacto_usuario: "El servicio Baileys se mantiene en Render Free por decisión de costos; se mitigó la hibernación con keepalive externo cada 10 minutos desde Supabase y se añadieron botones para resolver y borrar alertas acumuladas."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/error
---

# ERR-001 — WhatsApp Gateway en Render `plan: free` (mitigado con keepalive externo)

## Evidencia en código
- `render.yaml` (L5): `plan: free` para `wjgeeks-whatsapp-gateway` (`node scripts/whatsapp_gateway_server.cjs`, `healthCheckPath: /health`).

## Mitigación implementada (2026-12-30)
1. **Keepalive y monitor `/health` en Supabase (`20261230_whatsapp_gateway_health_monitor.sql`):**
   - Tabla `public.whatsapp_gateway_health_logs` con RLS para `is_active_staff()` y retención automática de 14 días.
   - Función `public.ping_whatsapp_gateway_health()` invocada por `pg_cron` (`wjgeeks-whatsapp-health-keepalive`, `*/10 * * * *`) antes de los 15 minutos de hibernación de Render Free.
2. **Gestión y limpieza de alertas acumuladas en la app:**
   - `src/services/alertResolutionService.ts`: descarte/restauración de alertas operativas + prueba manual y limpieza de `whatsapp_gateway_health_logs`.
   - `src/components/alerts/ModuleAlertBar.tsx`: botón individual **Resolver / Borrar**, botón **Limpiar todas** (con limpieza de `calendar_events`) y restauración.
   - `src/components/observability/FrontendErrorMonitorPanel.tsx`: monitor en vivo de `/health`, **Probar /health ahora**, **Limpiar historial**, **Resolver todas**, **Borrar resueltos** y **Borrar** individual en `frontend_error_logs`.
   - `src/components/calendar/CalendarOperationalView.tsx`: botón **Limpiar alertas (N)** para depurar alertas acumuladas en agenda.

## Criterio de verificación
- El gateway responde `/health` en < 500 ms de forma continua durante 7 días sin cold starts (en observación tras activar el cron `*/10 * * * *`).
