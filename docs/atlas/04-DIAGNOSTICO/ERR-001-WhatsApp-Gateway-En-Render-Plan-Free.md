---
id: "ERR-001"
titulo: "WhatsApp Gateway desplegado en plan free de Render (hibernación y desconexiones)"
tipo: error
severidad: alta
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-05-WhatsApp-Gateway-y-Notificaciones]]"
modulo: "[[Modulo-Supabase-EdgeFunctions-y-WhatsApp]]"
archivos:
  - "render.yaml"
  - "scripts/whatsapp_gateway_server.cjs"
impacto_usuario: "El servicio Baileys se duerme por inactividad en Render Free, causando cold starts, envíos desatendidos fallidos o necesidad de re-reconexión manual."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/error
---

# ERR-001 — WhatsApp Gateway en Render `plan: free`

## Evidencia en código
- `render.yaml` (L5): `plan: free` para `wjgeeks-whatsapp-gateway` (`node scripts/whatsapp_gateway_server.cjs`, `healthCheckPath: /health`).

## Solución propuesta
1. Migrar el gateway a un plan always-on (Starter en Render o VPS económico) o alternar a WhatsApp Cloud API oficial para envíos desatendidos críticos.
2. Mantener un monitor externo sobre `https://wjg.onrender.com/health` y alerta en caso de caída > 5 min.

## Criterio de verificación
- El gateway responde `/health` en < 500 ms de forma continua durante 7 días sin cold starts.
