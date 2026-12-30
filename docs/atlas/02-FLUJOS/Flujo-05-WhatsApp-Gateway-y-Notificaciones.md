---
titulo: "Flujo 05 — WhatsApp Gateway y Notificaciones"
tipo_nota: flujo
rol: sistema-comercial
salud: atencion
friccion: alta
rutas_principales:
  - "https://wjg.onrender.com/health"
  - "supabase/functions/daily-briefing-dispatch"
  - "supabase/functions/whatsapp-proxy"
actualizado: 2026-12-29
tags:
  - atlas/flujo
---

# Flujo 05 — WhatsApp Gateway y Notificaciones

## Resumen
Orquesta las notificaciones comerciales y operativas (plantillas con variables `{{...}}`, OTP, alertas diarias 7:00 AM, envíos por WhatsApp y correo). Las credenciales de sesión de Baileys se persisten en `whatsapp_baileys_sessions` en Supabase y el servidor Node corre en Render (`render.yaml`).

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Evento en App / Cron 7:00 AM"] --> B["messagingHubService.ts"]
    B --> C{"Canal"}
    C -->|"WhatsApp"| D["whatsappGatewayService.ts / Edge Function whatsapp-proxy"]
    D --> E["Render: scripts/whatsapp_gateway_server.cjs (Baileys)"]
    E --> F["Sesión persistida en whatsapp_baileys_sessions (Supabase)"]
    C -->|"Email"| G["Edge Function send-transactional-email"]
    E -->|"Hiberna (plan free)"| H["⚠️ Cold start / desconexión temporal -> fallback wa.me"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Infra | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Vinculación QR en UI | `src/components/whatsapp/WhatsAppConnectModal.tsx` | `whatsappGatewayService.ts` | `whatsapp_baileys_sessions` |
| 2 | Hub y plantillas | `src/services/messaging/messagingHubService.ts` | `messageTemplates.ts` | `plantillas_mensajes` |
| 3 | Gateway Baileys | `scripts/whatsapp_gateway_server.cjs` | Render (`render.yaml`, `plan: free`) | `whatsapp_baileys_sessions` |
| 4 | Automatizaciones Edge | `supabase/functions/daily-briefing-dispatch` / `whatsapp-proxy` | Supabase Edge Functions | `ordenes_trabajo`, `cotizaciones` |

## Riesgos y hallazgos vinculados
- [[ERR-001-WhatsApp-Gateway-En-Render-Plan-Free]] — `plan: free` en Render puede dormir el gateway y afectar envíos desatendidos.
- [[ATEC-003-Edge-Functions-Duplicadas-en-Supabase]] — *(Resuelto 2026-12-29)* Eliminadas las 3 funciones obsoletas no desplegadas; quedan canónicas `daily-briefing-dispatch` y `whatsapp-proxy`.
