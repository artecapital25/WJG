---
titulo: "Módulo POS, Stock y Catálogos"
tipo_nota: modulo
capa: frontend
riesgo: alto
estado: activo
archivos_clave:
  - "src/components/catalogos/CatalogosManager.tsx"
  - "src/components/pos/POSExpressView.tsx"
  - "src/services/posService.ts"
  - "src/services/inventoryReplenishmentService.ts"
  - "src/services/inventoryDeductionHelper.ts"
  - "src/services/metaCatalogService.ts"
lineas_aprox: 7500
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo POS, Stock y Catálogos

## Responsabilidad
Administra vitrina física, catálogos de materiales (resinas, filamentos, insumos), ventas mostrador en POS Express, reposición de inventario y exportación a Meta Commerce.

## Archivos clave
- `src/components/catalogos/CatalogosManager.tsx` — **3,882 líneas**.
- `src/components/pos/POSExpressView.tsx` — **2,509 líneas**.
- `src/services/posService.ts`, `inventoryReplenishmentService.ts`, `inventoryDeductionHelper.ts`, `metaCatalogService.ts`.

## Hallazgos asociados
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]]
- [[ERR-002-Descuentos-Inventario-POS-Desactivados-En-Validacion]]
