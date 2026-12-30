---
id: "AUX-001"
titulo: "Cobro sin pasarela automática (Wompi/Bold/PSE) ni guías de envío nacionales"
tipo: atasco-ux
severidad: alta
estado: en-progreso
origen: manual
flujo_afectado: "[[Flujo-04-Finanzas-Cartera-y-Abonos]]"
modulo: "[[Modulo-Finanzas-Taller-y-Equipo]]"
archivos:
  - "PENDIENTES_Y_FUTURAS_VALIDACIONES.md"
  - "supabase/migrations/20261230_envios_nacionales.sql"
  - "src/features/envios/components/EnviosNacionalesView.tsx"
  - "src/features/envios/services/enviosService.ts"
  - "src/features/envios/services/rotuloFragilPdfService.ts"
  - "src/features/envios/services/__tests__/enviosService.test.ts"
  - "src/features/seguimientoComercial/components/SeguimientoComercialView.tsx"
  - "src/features/seguimientoComercial/utils/seguimientoComercialHelper.ts"
impacto_usuario: "El cliente debe transferir y enviar comprobante manualmente hasta integrar pasarela Wompi/Bold/PSE. El módulo de guías nacionales y rótulo PDF frágil ya está operativo."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-ux
---

# AUX-001 — Pasarela de pagos pendiente y Envíos Nacionales implementado

## Avance verificado (2026-12-30)
- [x] **Módulo de Envíos Nacionales, Guías y Rótulo PDF Frágil (`envios`):** tabla `public.envios_nacionales` con RLS, pestaña dedicada en **Ventas** junto a Cotizaciones y POS, vinculación a pedidos POS/Cotización/OT, enlaces de rastreo (Interrapidísimo, Envía, Servientrega, Coordinadora, Deprisa), envío de guía por WhatsApp y rótulo PDF A6 de empaque frágil.
- [x] **Módulo Unificado de Seguimiento Comercial (`radar_comercial`):** vista conjunta Cotizaciones + POS Express en **Ventas** con alertas de tiempo sin movimiento y botón para registrar contacto hoy.

## Pendiente (diferido por decisión del usuario)
- [ ] Integrar links de pago Wompi / Bold / PSE con webhook hacia `abonos_pagos` y desbloqueo automático del anticipo ≥ 50%.

## Criterio de verificación
- Un pago de prueba por link concilia automáticamente la cuenta de cobro y libera la OT en taller.
