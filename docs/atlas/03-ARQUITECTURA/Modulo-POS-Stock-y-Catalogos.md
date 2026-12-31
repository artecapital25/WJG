---
titulo: "Módulo POS, Stock y Catálogos"
tipo_nota: modulo
capa: frontend
riesgo: medio
estado: activo
archivos_clave:
  - "src/components/catalogos/CatalogosManager.tsx"
  - "src/components/catalogos/MaquinariaCatalogoTab.tsx"
  - "src/components/catalogos/MaquinaModal.tsx"
  - "src/components/pos/POSExpressView.tsx"
  - "src/services/posService.ts"
  - "src/services/inventoryReplenishmentService.ts"
  - "src/services/inventoryDeductionHelper.ts"
  - "src/services/printerHorometerService.ts"
  - "src/services/metaCatalogService.ts"
lineas_aprox: 7800
actualizado: 2026-12-30
tags:
  - atlas/modulo
---

# Módulo POS, Stock y Catálogos

## Responsabilidad
Administra vitrina física, catálogos de materiales (resinas, filamentos, insumos), **horómetro de impresoras y vida útil FEP/LCD/boquillas**, ventas mostrador en POS Express con descuento al entregar y reversión atómica, reposición de inventario y exportación a Meta Commerce.

## Archivos clave
- `src/components/catalogos/` *(Ola 2 de `ATEC-001`)* — `CatalogosManager.tsx` (**537L** orquestador) + 8 módulos cohesivos (`MaterialesCatalogoTab.tsx`, `MaterialModals.tsx`, `MaquinariaCatalogoTab.tsx`, `MaquinaModal.tsx`, `DirectorioCatalogoTab.tsx`, `ClienteHistorial360Modal.tsx`, `ConfiguracionTallerTab.tsx`, `catalogosTypes.ts`).
- `src/components/pos/` *(Ola 3 de `ATEC-001`)* — `POSExpressView.tsx` (**584L** orquestador) + 4 módulos nuevos (`POSNewSaleForm.tsx`, `POSCustomerPickerSection.tsx`, `POSSaleCard.tsx`, `POSModalsHost.tsx`) junto a `POSItemsCartEditor.tsx`, `ModalEditarVentaExpress.tsx` y `ModalCancelarVentaPOS.tsx`.
- `src/services/inventoryDeductionHelper.ts` + `src/hooks/app/revertirMaterialesDeOTs.ts`: reglas unificadas de descuento al entregar en POS (1 y multi-ítem) y conservación/descuento de material cuando una OT cancelada ya estaba en producción (`ERR-002` resuelto).
- `src/services/printerHorometerService.ts`: evaluación de desgaste (≥80 % `warning`, ≥95 % `danger`), acumulación automática al salir de impresión y reinicio por componente (`AGES-002`).
- `src/services/posService.ts`, `inventoryReplenishmentService.ts`, `metaCatalogService.ts`.
- Centralización UI (Olas 2/4/5): vistas de POS, Catálogos y Stock migradas al 100% a `WjgButton`, `WjgLinkButton`, `WjgSelect` y `WjgNumberInput`, más corrección A11y (`aria-label` descriptivo en botones `Subir Foto` de `ProductosStockView.tsx`).

## Hallazgos asociados
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]] — *(Resuelto 2026-12-29)*
- [[ERR-002-Descuentos-Inventario-POS-Desactivados-En-Validacion]] — *(Resuelto 2026-12-30)*
