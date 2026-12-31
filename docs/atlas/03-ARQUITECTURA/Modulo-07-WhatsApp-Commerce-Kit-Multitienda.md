---
titulo: "Módulo 07 — WhatsApp Commerce Kit Multi-Tienda"
tipo_nota: modulo
capa: comercial-omnichannel
estado: activo
actualizado: 2026-12-30
tags:
  - atlas/modulo
  - whatsapp-commerce
  - multitienda
---

# Módulo 07 — WhatsApp Commerce Kit (Estándar Replicable)

## Resumen
Núcleo comercial desacoplado en `src/features/whatsappCommerce/` diseñado como **estándar replicable por tienda** (cada negocio conserva su propia base de datos Supabase, sin mezclar clientes ni contabilidad). **WJGEEKS 3D** es el **Piloto #1** con perfil `HIBRIDO`.

## Arquitectura en 5 capas

```text
[1] UI (WJG / Next.js): WhatsAppCommerceView (Bandeja + Inbox + Simulador + Config) + ?portal=catalogo-wa
       ↓  (Supabase Realtime + caché optimista localStorage)
[2] Motor Comercial Replicable: conversationEngine + catalogEngine + preliminaryQuoteEngine + followupScheduler + aiAssistantService
       ↓  (Adaptadores intercambiables: simulator | meta_cloud_api | baileys_gateway)
[3] Backend Serverless: Supabase Edge Function `wa-commerce-webhook` (+ cron recordatorios)
       ↓  (Service Role solo en servidor + firma HMAC + idempotencia external_message_id)
[4] Supabase por Tienda: 6 tablas `wa_*` con RLS + bucket privado `wa-comprobantes` + 2 RPCs públicas
       ↓  (Conversión MANUAL hacia Cotizador 3D y POS Express)
[5] Proveedores Externos ($0 inicial): Meta Cloud API Sandbox / Coexistencia + Google Gemini Free Tier
```

## Esquema SQL Estándar (`20261230200000_whatsapp_commerce_core.sql`)
Aplicado en vivo en `WJGeeks3d` (`brjzpbqxjakihpsbkqfh`).

| Tabla / Objeto | Función | Seguridad |
| --- | --- | --- |
| `wa_bot_config` | Perfil (`HIBRIDO` / `CATALOGO_RETAIL` / `COTIZACION_PERSONALIZADA`), capacidades JSON, domicilio, IA, recordatorios, handoff y Meta | RLS `is_active_staff()` |
| `wa_payment_methods` | CRUD de llaves `BRE_B`, `NEQUI`, `BANCOLOMBIA`, `DAVIPLATA`, links y QR por tienda | RLS `is_active_staff()` |
| `wa_conversations` | Sesión por cliente, `control_mode` (`BOT` / `HUMANO`), `customer_tier` opcional (`DETAL`/`MAYORISTA`/`FRECUENTE`) | RLS `is_active_staff()` |
| `wa_messages` | Historial bidireccional idempotente (`external_message_id` único) | RLS `is_active_staff()` |
| `wa_requests` | Bandeja comercial (`COTIZACION_PRELIMINAR`, `PEDIDO_CATALOGO`, `COTIZACION_CATALOGO`) y comprobantes | RLS `is_active_staff()` |
| `wa_followup_queue` | Cola de `REMINDER_1`, `REMINDER_2` y `EXPIRY` | RLS `is_active_staff()` |
| Bucket `wa-comprobantes` | Almacena fotos de comprobantes y referencias sin hacerlas públicas | Privado + RLS staff |
| `rpc_wa_get_public_catalog()` | Lectura pública segura de catálogo (`stock_actual > 0`), tarifario y llaves activas | `SECURITY DEFINER` |
| `rpc_wa_submit_public_request(jsonb)` | Crea solicitud y programa recordatorios desde `?portal=catalogo-wa` sin abrir tablas privadas | `SECURITY DEFINER` |

## Mapa de archivos clave en `src/features/whatsappCommerce/`
- `types/waCommerce.types.ts` — Contratos portables multi-tienda (incluye `attributes` para Juegos de Mesa).
- `data/defaultConfig.ts` — Configuración WJG, presets (`wjgeeks_3d`, `limpieza_rr`, `tienda_del_abuelo`, `juegos_de_mesa`) y `WA_ROADMAP_ITEMS`.
- `services/waCommerceStorage.ts` — Caché optimista `localStorage` con borrado completo.
- `services/waCommerceSyncService.ts` — CRUD Supabase, Storage comprobantes, RPCs públicas y Realtime.
- `engine/preliminaryQuoteEngine.ts` — Cálculo instantáneo contra `tarifas_tamanos`.
- `engine/catalogEngine.ts` — Filtro `stock_actual > 0`, atributos, carrito, `customer_tier` y domicilios.
- `engine/aiAssistantService.ts` — Heurística 0-tokens + cliente Google Gemini Free Tier con fallback manual.
- `engine/followupScheduler.ts` — Generación, cancelación y evaluación de 2 recordatorios + vencimiento.
- `engine/conversationEngine.ts` — Máquina de estados híbrida con handoff `BOT` / `HUMANO`.
- `adapters/channelAdapters.ts` — Formateador para `meta_cloud_api`, `baileys_gateway` y `simulator`.
- `components/WhatsAppCommerceView.tsx`, `WaRequestsInbox.tsx`, `WaLiveInbox.tsx`, `WaConfigPanel.tsx`, `WhatsAppPublicCatalogPortal.tsx`.
- `__tests__/whatsappCommerce.test.ts` — 12 pruebas unitarias automatizadas.

## Notas vinculadas
- [[Flujo-07-WhatsApp-Comercial-Cotizaciones-y-POS|Flujo 07 — WhatsApp Comercial, Cotizaciones y POS]]
- [[02-Guia-Replicacion-WhatsApp-Otras-Tiendas|Guía Paso a Paso para Replicar en Otras Tiendas]]
