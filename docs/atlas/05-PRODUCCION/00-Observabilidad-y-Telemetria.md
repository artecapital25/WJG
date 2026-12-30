---
titulo: "Observabilidad y Producción — WJGeeks 3D (WJG)"
tipo_nota: produccion
entorno: produccion
actualizado: 2026-12-30
tags:
  - atlas/produccion
---

# Observabilidad y Producción — WJGeeks 3D (WJG)

## Arquitectura desplegada
- **Frontend SPA:** Vercel (`vercel.json`, headers HSTS/X-Frame-Options/CSP con `connect-src` hacia Supabase, Render Gateway y Google Apps Script).
- **WhatsApp Gateway:** Render (`render.yaml`, servicio `wjgeeks-whatsapp-gateway`, `https://wjg.onrender.com/health`, `plan: free` mitigado con keepalive externo `pg_cron` cada **10 min** → [[ERR-001-WhatsApp-Gateway-En-Render-Plan-Free]]).
- **Backend / Realtime / Crons:** Supabase (**25 migraciones SQL**, **6 Edge Functions `ACTIVE`**, sesión Baileys en `whatsapp_baileys_sessions`, Cron Radar 7:00 AM `wjgeeks-daily-briefing-7am-colombia`, Cron keepalive 10 min `wjgeeks-whatsapp-health-keepalive`).
- **Backups:** `npm run backup` (`scripts/backup_to_drive.cjs`).
- **Logs, salud y errores:** `pino` en gateway Node + `public.frontend_error_logs` (`src/services/errorMonitoringService.ts`, sin PII) + `public.whatsapp_gateway_health_logs` (`src/services/alertResolutionService.ts`, retención 14 días) con panel unificado en `ProjectPlanView` → `diagnostico` (`FrontendErrorMonitorPanel.tsx`).
- **Resolución y limpieza de alertas:** botones **Resolver / Borrar**, **Limpiar todas** y **Restaurar** operativos en `ModuleAlertBar.tsx`, `FrontendErrorMonitorPanel.tsx` y `CalendarOperationalView.tsx`.
- **Histórico completo de cierres:** [[05-PRODUCCION/01-Registro-Cierres-Diciembre-2026|Registro de Cierres y Auditoría (Dic 2026)]].

## Playbook ante incidentes
1. **WhatsApp desconectado:** probar `/health` desde **Plan WJG → Diagnóstico** (`Probar /health ahora`) o en `https://wjg.onrender.com/health`, revisar indicador en `HeaderMinimal.tsx` y usar reconexión QR (`WhatsAppConnectModal.tsx`); si persiste, validar `whatsapp_baileys_sessions` y `whatsapp_gateway_health_logs` en Supabase.
2. **Error frontend / sincronización:** revisar **Plan WJG → Diagnóstico**, consola del navegador, cola `outbox` y políticas RLS en Supabase; marcar como resuelto o borrar registros antiguos una vez corregidos.
3. **Respaldo de emergencia:** ejecutar `npm run backup`.
4. Registrar cualquier hallazgo nuevo en `04-DIAGNOSTICO/` y correr `node D:\AtlasMaster\kit\atlas-sync.mjs`.
