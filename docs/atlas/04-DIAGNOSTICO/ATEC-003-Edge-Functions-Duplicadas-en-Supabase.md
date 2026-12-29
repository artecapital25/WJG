---
id: "ATEC-003"
titulo: "Edge Functions potencialmente duplicadas en Supabase"
tipo: atasco-tecnico
severidad: media
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-05-WhatsApp-Gateway-y-Notificaciones]]"
modulo: "[[Modulo-Supabase-EdgeFunctions-y-WhatsApp]]"
archivos:
  - "supabase/functions/dispatch-whatsapp/index.ts"
  - "supabase/functions/dispatch-whatsapp-notifications/index.ts"
  - "supabase/functions/dispatch-daily-briefing/index.ts"
  - "supabase/functions/daily-briefing-dispatch/index.ts"
impacto_usuario: "Confunde cuál función está desplegada y en uso real, aumentando el riesgo de corregir una versión antigua y no la activa."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-003 — Edge Functions potencialmente duplicadas en Supabase

## Evidencia en disco
En `supabase/functions/` coexisten dos parejas muy similares:
1. `dispatch-whatsapp` vs `dispatch-whatsapp-notifications`
2. `dispatch-daily-briefing` vs `daily-briefing-dispatch`

## Solución propuesta
1. Auditar qué endpoint invoca el frontend (`src/services/`), los crons y Supabase Dashboard.
2. Deprecar/archivar la versión inactiva de cada pareja y documentar la canónica.

## Criterio de verificación
- Cada responsabilidad tiene una sola Edge Function activa en el repositorio y en Supabase.
