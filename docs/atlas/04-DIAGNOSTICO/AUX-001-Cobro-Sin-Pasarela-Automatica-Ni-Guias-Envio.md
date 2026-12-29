---
id: "AUX-001"
titulo: "Cobro sin pasarela automática (Wompi/Bold/PSE) ni guías de envío nacionales"
tipo: atasco-ux
severidad: alta
estado: detectado
origen: manual
flujo_afectado: "[[Flujo-04-Finanzas-Cartera-y-Abonos]]"
modulo: "[[Modulo-Finanzas-Taller-y-Equipo]]"
archivos:
  - "PENDIENTES_Y_FUTURAS_VALIDACIONES.md"
  - "src/components/cuentasCobro/CuentasCobroList.tsx"
impacto_usuario: "El cliente debe transferir y enviar comprobante manualmente, y el equipo concilia pagos y genera guías de transportadoras (Interrapidísimo/Envía/Servientrega) a mano."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-ux
---

# AUX-001 — Sin pasarela de pagos automática ni guías de envío

## Evidencia
- Registrado en `PENDIENTES_Y_FUTURAS_VALIDACIONES.md` (sección 3: Backlog).

## Solución propuesta
1. Integrar links de pago Wompi / Bold / PSE con webhook hacia `abonos_pagos` y desbloqueo automático del anticipo ≥ 50%.
2. Incorporar generación de rótulos de empaque frágil y tracking de guías nacionales.

## Criterio de verificación
- Un pago de prueba por link concilia automáticamente la cuenta de cobro y libera la OT en taller.
