---
id: "ERR-002"
titulo: "Descuentos automáticos de inventario POS desactivados por defecto (en validación)"
tipo: error
severidad: alta
estado: resuelto
origen: manual
flujo_afectado: "[[Flujo-03-POS-Express-y-Stock]]"
modulo: "[[Modulo-POS-Stock-y-Catalogos]]"
archivos:
  - "PENDIENTES_Y_FUTURAS_VALIDACIONES.md"
  - "src/components/pos/POSNewSaleForm.tsx"
  - "src/components/pos/POSItemsCartEditor.tsx"
  - "src/components/pos/ModalCancelarVentaPOS.tsx"
  - "src/hooks/app/usePosHandlers.ts"
  - "src/hooks/app/useTallerHandlers.ts"
  - "src/hooks/app/useConsumosRealesHandlers.ts"
  - "src/hooks/app/revertirMaterialesDeOTs.ts"
  - "src/services/inventoryDeductionHelper.ts"
  - "src/utils/posItemsHelper.ts"
  - "src/services/__tests__/posAndTallerInventoryLifecycle.test.ts"
impacto_usuario: "Las ventas en mostrador no descuentan stock físico, resinas ni filamentos por defecto, generando riesgo de vender piezas agotadas o perder control de merma."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-30
tags:
  - atlas/hallazgo
  - atlas/error
---

# ERR-002 — Descuentos de inventario POS y Taller reactivados con reversión atómica

## Solución aplicada (2026-12-30)
1. **Reglas centralizadas (`src/services/inventoryDeductionHelper.ts` + `src/hooks/app/revertirMaterialesDeOTs.ts`):**
   - `ETAPAS_OT_EN_PRODUCCION` unifica el umbral de descuento y producción (`Imprimiendo` en adelante).
   - `otYaInicioProduccion` y `evaluarPoliticaCancelacionOT` implementan la regla aprobada por el equipo: si una OT ya entró en producción y se cancela antes de entregarse, el material consumido **se mantiene descontado** (o se descuenta automáticamente al cancelar si no se había rebajado, salvo purga de prueba). Si se cancela antes de iniciar producción, no se descuenta y permite revertir.
   - `calcularDeltasMaterialesOT` elimina la duplicación entre `useTallerHandlers.ts` y `revertirMaterialesDeOTs.ts` (resinas `g`, filamentos `g`, alcohol IPA 30 ml/und solo SLA, accesorios, empaques y pinturas).
2. **Descuento POS al entregar y soporte multi-producto (`POSNewSaleForm.tsx`, `POSItemsCartEditor.tsx`, `posItemsHelper.ts`, `usePosHandlers.ts`):**
   - Corregido bug en `POSNewSaleForm.tsx` que fijaba `modoStockFinal = 'ninguno'` en ventas multi-ítem e ignoraba `configuracion_taller.pos_descuento_stock_default`.
   - `calcularStockEsperadoPorProductoPOS` no descuenta stock legado mientras `estado_entrega === 'no_entregado'`.
   - `markVentaFullyDelivered` promueve `modo_descuento_stock` al entregar cuando el ítem tiene `producto_stock_id`, garantizando descuento exacto al entregar (sin doble descuento).
   - `POSItemsCartEditor.tsx` conserva el modo configurado en ítems bajo pedido para descontarlos al entregar.
3. **UI y Cancelación (`ModalCancelarVentaPOS.tsx`, `useTallerHandlers.ts`, `usePosHandlers.ts`):**
   - Actualizado aviso explícito de que las OTs en producción mantienen/aplican el descuento de material al cancelarse.

## Criterio de verificación
- Crear, editar y eliminar una venta POS debe dejar el stock exactamente en su valor inicial.
- **Verificado** mediante `src/services/__tests__/posAndTallerInventoryLifecycle.test.ts` (ciclo completo POS 1 producto, multi-producto, bajo pedido `no_entregado`, entrega `parcial`, política de cancelación de OT en producción vs `En Cola` y deltas decimales SLA/FDM).
