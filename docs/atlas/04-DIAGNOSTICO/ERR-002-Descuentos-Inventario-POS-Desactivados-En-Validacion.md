---
id: "ERR-002"
titulo: "Descuentos automáticos de inventario POS desactivados por defecto (en validación)"
tipo: error
severidad: alta
estado: bloqueado
origen: manual
flujo_afectado: "[[Flujo-03-POS-Express-y-Stock]]"
modulo: "[[Modulo-POS-Stock-y-Catalogos]]"
archivos:
  - "PENDIENTES_Y_FUTURAS_VALIDACIONES.md"
  - "src/components/pos/POSExpressView.tsx"
  - "src/services/inventoryDeductionHelper.ts"
impacto_usuario: "Las ventas en mostrador no descuentan stock físico, resinas ni filamentos por defecto, generando riesgo de vender piezas agotadas o perder control de merma."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/error
---

# ERR-002 — Descuentos de inventario POS desactivados (en validación)

> [!warning] Bloqueado por decisión operativa
> Documentado explícitamente en `PENDIENTES_Y_FUTURAS_VALIDACIONES.md`: `descontarStock` está desactivado por defecto en POS Express hasta validar con el equipo (Germán, Wendy y Juan) las reglas de bodega, merma de resina/filamento y reversión al editar/eliminar ventas.

## Solución propuesta
1. Cerrar sesión de definición con el equipo sobre:
   - Stock en vitrina vs piezas bajo pedido.
   - Consumo decimal de resinas (`peso_g`), filamentos (`stock_actual_g`) e insumos (`stock_actual`).
   - Reversión atómica al anular/editar una venta o una OT.
2. Reactivar `descontarStock` por defecto con pruebas E2E de reversión.

## Criterio de verificación
- Crear, editar y eliminar una venta POS debe dejar el stock exactamente en su valor inicial.
