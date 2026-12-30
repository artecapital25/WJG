---
id: "AGES-003"
titulo: "Facturación electrónica DIAN pendiente de integración"
tipo: atasco-gestion
severidad: media
estado: detectado
origen: manual
flujo_afectado: "[[Flujo-04-Finanzas-Cartera-y-Abonos]]"
modulo: "[[Modulo-Finanzas-Taller-y-Equipo]]"
archivos:
  - "PENDIENTES_Y_FUTURAS_VALIDACIONES.md"
impacto_usuario: "El sistema emite cuentas de cobro y recibos POS internos, pero aún no genera ni transmite factura electrónica validada ante la DIAN."
fecha_detectado: 2026-12-30
tags:
  - atlas/hallazgo
  - atlas/atasco-gestion
---

# AGES-003 — Facturación electrónica DIAN

> [!note] Separado de `AGES-002`
> Por decisión operativa (2026-12-30), la integración de facturación electrónica DIAN se gestiona en este hallazgo independiente del backlog general de seguridad e higiene de datos.

## Solución propuesta
1. Definir proveedor tecnológico DIAN (ej. Siigo, Alegra, Facturatech o API directa) según régimen tributario vigente y si se supera el umbral de obligatoriedad.
2. Mapear resolución de facturación, numeración, CUFE/QR y transmisión desde el cierre de Cuenta de Cobro / Venta POS.
3. Registrar estado DIAN (`pendiente`, `emitida`, `rechazada`) y enlace al XML/PDF oficial sin bloquear la operación diaria de taller.

## Criterio de verificación
- Una venta o cuenta de cobro de prueba en ambiente de habilitación DIAN obtiene CUFE y PDF/XML válido reflejado en la plataforma.
