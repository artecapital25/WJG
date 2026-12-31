---
titulo: "Flujo 03 — POS Express y Stock"
tipo_nota: flujo
rol: ventas
salud: saludable
friccion: baja
rutas_principales:
  - "Tab POS Express"
  - "Tab Catálogos / Stock"
actualizado: 2026-12-30
tags:
  - atlas/flujo
---

# Flujo 03 — POS Express y Stock

## Resumen
Permite realizar ventas rápidas en mostrador (con foto/WebP, contado, abono o fiado), sincronizar pagos en el libro unificado `abonos_pagos`, administrar catálogos de productos/resinas/filamentos/insumos y exportar catálogos a Meta Commerce. El **descuento automático de inventario** está **activo al entregar** (tanto 1 ítem como multi-ítem) con reversión atómica ante cancelación (`inventoryDeductionHelper.ts`). Todas las vistas de POS, Catálogos y Stock están migradas al 100% a Carbon Graphite Craft (`WjgButton`, `WjgLinkButton`, `WjgSelect`, `WjgNumberInput`) con `aria-label` A11y en `ProductosStockView.tsx`.

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Vendedor abre POSExpressView"] --> B["Selecciona producto de CatalogosManager / foto WebP"]
    B --> C["Define pago (contado / abono 50% / fiado)"]
    C --> D["posService.ts registra venta y abono"]
    D --> E{"¿Venta entregada?"}
    E -->|"Sí (1 o multi-ítem)"| G["inventoryDeductionHelper.ts descuenta bodega"]
    E -->|"Cancelada tras entrega"| F["Reversión atómica de stock"]
    D --> H["Si hay saldo: genera cuenta_cobro (Flujo 04)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Motor | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Catálogos y materiales | `src/components/catalogos/CatalogosManager.tsx` | `inventoryReplenishmentService.ts` | `productos_stock`, `resinas`, `filamentos`, `insumos` |
| 2 | Registro venta mostrador | `src/components/pos/POSExpressView.tsx` | `src/services/posService.ts` | `ventas_pos`, `abonos_pagos` |
| 3 | Descuento stock al entregar y reversión | `src/services/inventoryDeductionHelper.ts` | `src/hooks/app/revertirMaterialesDeOTs.ts` | `productos_stock` |
| 4 | Export Meta Commerce | `src/services/metaCatalogService.ts` | — | Catálogo externo |

## Riesgos y hallazgos vinculados
- [[ERR-002-Descuentos-Inventario-POS-Desactivados-En-Validacion]] — *(Resuelto 2026-12-30)* Descuento activo al entregar en POS (1 ítem y multi-ítem), descuento desde `Imprimiendo` en Taller, conservación si se cancela en producción y pruebas de ciclo completo.
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]] — *(Resuelto 2026-12-29)* `CatalogosManager.tsx` (4,091L → 537L) y `POSExpressView.tsx` (2,635L → 584L) modularizados.
