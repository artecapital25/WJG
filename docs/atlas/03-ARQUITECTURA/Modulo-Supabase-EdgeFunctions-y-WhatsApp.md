---
titulo: "Módulo Supabase, Edge Functions y WhatsApp"
tipo_nota: modulo
capa: datos
riesgo: alto
estado: activo
archivos_clave:
  - "src/services/cloudSyncService.ts"
  - "src/services/supabaseClient.ts"
  - "src/services/alertResolutionService.ts"
  - "scripts/whatsapp_gateway_server.cjs"
  - "render.yaml"
  - "vercel.json"
  - "scripts/backup_to_drive.cjs"
lineas_aprox: 7100
actualizado: 2026-12-30
tags:
  - atlas/modulo
---

# Módulo Supabase, Edge Functions y WhatsApp

## Responsabilidad
Provee persistencia relacional en Supabase PostgreSQL (**25 migraciones SQL**), **6 Edge Functions desplegadas** (`ACTIVE`) en Deno, sincronización diferencial con rollback (`cloudSyncService.ts` fachada de 25L + 8 módulos por dominio en `src/services/cloudSync/` — *Ola 1 de `ATEC-001`*), el gateway Baileys de WhatsApp alojado en Render con **keepalive externo cada 10 min** (`pg_cron`), observabilidad sin PII y backups hacia Google Drive.

## Tablas y jobs recientes (dic-2026)
- `public.frontend_error_logs` (RLS para staff/admin) — telemetría frontend sin PII (`AGES-001`).
- `public.envios_nacionales` (4 políticas RLS) — guías nacionales y rótulo PDF frágil (`AUX-001`).
- `public.whatsapp_gateway_health_logs` (RLS + retención 14 días) — pings de `wjgeeks-whatsapp-health-keepalive` (`*/10 * * * *`).
- Hardening `20261230_revoke_anon_rpc_security_definer.sql`: revocado `EXECUTE` a `PUBLIC, anon, authenticated` en `ping_whatsapp_gateway_health()` y `fn_sincronizar_abono_ot()`.

## Edge Functions desplegadas en Supabase (`ACTIVE` — 6 funciones)
- `daily-briefing-dispatch` *(canónica — `pg_cron` 7:00 AM + `DailyBriefingModal.tsx`)*
- `whatsapp-proxy` *(canónica — `whatsappGatewayService.ts`)*
- `send-transactional-email`, `google-calendar-sync`, `staff-auth-bridge`, `migrate-base64-storage`

*(Resuelto `ATEC-003` — 2026-12-29: eliminadas del repo las 3 funciones obsoletas no desplegadas `dispatch-daily-briefing`, `dispatch-whatsapp` y `dispatch-whatsapp-notifications`.)*

## Hallazgos asociados
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]] — *(Resuelto 2026-12-29)*
- [[ATEC-003-Edge-Functions-Duplicadas-en-Supabase]] — *(Resuelto 2026-12-29)*
- [[ERR-001-WhatsApp-Gateway-En-Render-Plan-Free]] — *(En progreso: mitigado con keepalive cada 10 min)*
