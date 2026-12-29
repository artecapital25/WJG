---
titulo: "Módulo Supabase, Edge Functions y WhatsApp"
tipo_nota: modulo
capa: datos
riesgo: alto
estado: activo
archivos_clave:
  - "src/services/cloudSyncService.ts"
  - "src/services/supabaseClient.ts"
  - "scripts/whatsapp_gateway_server.cjs"
  - "render.yaml"
  - "vercel.json"
  - "scripts/backup_to_drive.cjs"
lineas_aprox: 6800
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo Supabase, Edge Functions y WhatsApp

## Responsabilidad
Provee persistencia relacional en Supabase PostgreSQL (**20 migraciones SQL**), **11 Edge Functions** en Deno, sincronización diferencial con rollback (`cloudSyncService.ts`), el gateway Baileys de WhatsApp alojado en Render y backups hacia Google Drive.

## Edge Functions (`supabase/functions/` — 11 funciones)
- `dispatch-whatsapp`, `dispatch-whatsapp-notifications` *(posible duplicidad)*
- `dispatch-daily-briefing`, `daily-briefing-dispatch` *(posible duplicidad)*
- `send-whatsapp-otp`, `handle-whatsapp-webhook`, `whatsapp-proxy`
- `send-transactional-email`, `generate-marketing-campaign`, `google-calendar-sync`, `staff-auth-bridge`

## Hallazgos asociados
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]]
- [[ATEC-003-Edge-Functions-Duplicadas-en-Supabase]]
- [[ERR-001-WhatsApp-Gateway-En-Render-Plan-Free]]
