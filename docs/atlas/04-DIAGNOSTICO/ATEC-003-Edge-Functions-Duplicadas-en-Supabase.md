---
id: "ATEC-003"
titulo: "Edge Functions potencialmente duplicadas en Supabase"
tipo: atasco-tecnico
severidad: media
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-05-WhatsApp-Gateway-y-Notificaciones]]"
modulo: "[[Modulo-Supabase-EdgeFunctions-y-WhatsApp]]"
archivos:
  - "supabase/functions/daily-briefing-dispatch/index.ts"
  - "supabase/functions/whatsapp-proxy/index.ts"
  - ".env.example"
impacto_usuario: "Confunde cuál función está desplegada y en uso real, aumentando el riesgo de corregir una versión antigua y no la activa."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-29
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-003 — Edge Functions potencialmente duplicadas en Supabase

## Evidencia en disco
En `supabase/functions/` coexistían dos parejas similares:
1. `dispatch-whatsapp` / `dispatch-whatsapp-notifications` vs `whatsapp-proxy`
2. `dispatch-daily-briefing` vs `daily-briefing-dispatch`

## Resolución (2026-12-29)
1. **Auditoría en Supabase (`WJGeeks3d`):** funciones desplegadas y `ACTIVE` confirmadas:
   - `daily-briefing-dispatch` (invocada por `pg_cron` → `trigger_daily_briefing_7am()` y `src/components/admin/DailyBriefingModal.tsx`)
   - `whatsapp-proxy` (invocada por `src/services/whatsappGatewayService.ts`)
   - `send-transactional-email`
   - `staff-auth-bridge`
   - `google-calendar-sync`
   - `migrate-base64-storage`
2. **Eliminación de funciones obsoletas no desplegadas:** se eliminaron del repositorio `supabase/functions/dispatch-daily-briefing`, `supabase/functions/dispatch-whatsapp` y `supabase/functions/dispatch-whatsapp-notifications` (ninguna estaba desplegada ni invocada en código activo y referenciaban la tabla inexistente `whatsapp_notification_logs`).
3. **Limpieza en `.env.example`:** se actualizó la referencia obsoleta de `dispatch-whatsapp-notifications` apuntando a la Edge Function canónica `whatsapp-proxy`.

## Criterio de verificación
- Cada responsabilidad tiene una sola Edge Function activa en el repositorio y en Supabase (`daily-briefing-dispatch` y `whatsapp-proxy`).
- `npm run test` (60/60, 318 tests) y `npm run build` en verde.
