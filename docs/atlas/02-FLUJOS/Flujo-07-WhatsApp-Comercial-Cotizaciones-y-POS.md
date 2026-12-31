---
titulo: "Flujo 07 — WhatsApp Comercial, Cotizaciones y POS"
tipo_nota: flujo
rol: sistema-comercial
salud: saludable
friccion: baja
rutas_principales:
  - "src/features/whatsappCommerce/components/WhatsAppCommerceView.tsx"
  - "src/features/whatsappCommerce/components/WhatsAppPublicCatalogPortal.tsx"
  - "supabase/functions/wa-commerce-webhook/index.ts"
actualizado: 2026-12-30
tags:
  - atlas/flujo
  - whatsapp-commerce
---

# Flujo 07 — WhatsApp Comercial, Cotizaciones y POS

## Resumen
Permite que cualquier cliente que escriba al WhatsApp del negocio o abra el mini-catálogo web (`?portal=catalogo-wa` o `?portal=cotizar-wa`) reciba respuesta inmediata a costo **\$0** (menú guiado + catálogo con stock real `stock_actual > 0` + cotización preliminar 3D basada en la tabla oficial `tarifas_tamanos` + consulta de OT + llaves de pago configurables), con **traspaso limpio a humano** (`BOT` / `HUMANO`), **2 recordatorios + vencimiento automático** y **validación manual obligatoria** antes de impactar caja (`abonos_pagos`) o inventario (`productos_stock`).

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Cliente escribe a WhatsApp o abre ?portal=catalogo-wa"] --> B{"control_mode"}
    B -->|"HUMANO"| H["Silencio del bot y alerta en Inbox en Vivo"]
    B -->|"BOT"| C["Menú Híbrido (0 tokens) + Heurística / Gemini Free"]
    C -->|"Catálogo Stock"| D["Filtra stock_actual > 0 y arma carrito"]
    D --> E["Cotización o Pedido + Domicilio o Recogida + Llaves de pago"]
    C -->|"Cotizar 3D"| F["Recoge categoría, ref, cm, material, acabado, STL, cant y ciudad"]
    F --> G["Rango preliminar con tarifas_tamanos"]
    C -->|"Rastreo"| R["Consulta ordenes por OT o celular"]
    C -->|"Asesor"| H
    E --> Q["Bandeja wa_requests + 2 recordatorios + vencimiento"]
    G --> Q
    Q -->|"Envía comprobante"| V["Estado PAGO_POR_VERIFICAR + Bucket wa-comprobantes + Handoff"]
    V -->|"Germán revisa"| M{"Decisión manual"}
    M -->|"3D"| COT["Abrir en Cotizador 3D (handleAgregarPieza)"]
    M -->|"Venta"| POS["Validar pago y pasar a POS (handleGuardarVentaExpress)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Motor | Tabla Supabase |
| --- | --- | --- | --- | --- |
| 1 | Entrada del mensaje o portal web | `WaLiveInbox.tsx` / `WhatsAppPublicCatalogPortal.tsx` | `wa-commerce-webhook` / `rpc_wa_submit_public_request` | `wa_conversations`, `wa_messages` |
| 2 | Clasificación híbrida (0 tokens primero) | `aiAssistantService.ts` | `extractIntentHeuristic` → fallback `Gemini Free Tier` | `wa_bot_config` |
| 3 | Flujo catálogo con stock real | `catalogEngine.ts` | `mapProductosStockToWaCatalog` | `productos_stock` (solo lectura) |
| 4 | Cotización preliminar 3D | `preliminaryQuoteEngine.ts` | `calculatePreliminary3DQuote` | `tarifas_tamanos`, `tarifario_categorias` |
| 5 | Solicitud + recordatorios | `followupScheduler.ts` | `buildFollowupSchedule` (`REMINDER_1`, `REMINDER_2`, `EXPIRY`) | `wa_requests`, `wa_followup_queue` |
| 6 | Comprobante y handoff a Germán | `WaRequestsInbox.tsx` | `uploadReceiptImage` + `parseReceiptWithAi` (fallback manual) | Bucket `wa-comprobantes` |
| 7 | Conversión manual a Cotizador o POS | `WhatsAppCommerceView.tsx` | `handleAgregarPieza` / `handleGuardarVentaExpress` | `cotizaciones` / `ventas_express` |

## Reglas de oro de negocio
- **Cero ventas fantasma:** Ningún mensaje ni comprobante de WhatsApp escribe automáticamente en `abonos_pagos` ni descuenta `productos_stock`.
- **Handoff seguro:** Cuando el cliente pide asesor, envía comprobante o un miembro del equipo responde en el Inbox, `control_mode` pasa a `HUMANO` y el bot queda en silencio hasta que se devuelva al bot o venza `auto_resume_hours` (24 h por defecto).
- **Eliminación completa:** Toda llave de pago, conversación o solicitud de prueba permite borrado con `WjgConfirmModal` en React + `localStorage` + Supabase.

## Notas vinculadas
- [[Modulo-07-WhatsApp-Commerce-Kit-Multitienda|Módulo 07 — WhatsApp Commerce Kit Multi-Tienda]]
- [[02-Guia-Replicacion-WhatsApp-Otras-Tiendas|Guía Paso a Paso para Replicar en Otras Tiendas]]
- [[Flujo-05-WhatsApp-Gateway-y-Notificaciones|Flujo 05 — WhatsApp Gateway y Notificaciones]]
