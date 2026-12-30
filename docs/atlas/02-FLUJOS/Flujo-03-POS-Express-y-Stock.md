---
titulo: "Flujo 03 — POS Express y Stock"
tipo_nota: flujo
rol: ventas
salud: atencion
friccion: alta
rutas_principales:
  - "Tab POS Express"
  - "Tab Catálogos / Stock"
actualizado: 2026-12-23
tags:
  - atlas/flujo
---

# Flujo 03 — POS Express y Stock

## Resumen
Permite realizar ventas rápidas en mostrador (con foto/WebP, contado, abono o fiado), sincronizar pagos en el libro unificado `abonos_pagos`, administrar catálogos de productos/resinas/filamentos/insumos y exportar catálogos a Meta Commerce. **Importante:** el descuento automático de inventario (`descontarStock`) está actualmente **desactivado por defecto** a la espera de validación operativa.

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Vendedor abre POSExpressView"] --> B["Selecciona producto de CatalogosManager / foto WebP"]
    B --> C["Define pago (contado / abono 50% / fiado)"]
    C --> D["posService.ts registra venta y abono"]
    D --> E{"descontarStock activo?"}
    E -->|"No (default actual)"| F["⚠️ Stock físico NO se descuenta automáticamente"]
    E -->|"Sí"| G["inventoryDeductionHelper.ts descuenta bodega"]
    D --> H["Si hay saldo: genera cuenta_cobro (Flujo 04)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Motor | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Catálogos y materiales | `src/components/catalogos/CatalogosManager.tsx` | `inventoryReplenishmentService.ts` | `productos_stock`, `resinas`, `filamentos`, `insumos` |
| 2 | Registro venta mostrador | `src/components/pos/POSExpressView.tsx` | `src/services/posService.ts` | `ventas_pos`, `abonos_pagos` |
| 3 | Descuento stock (en pausa) | `src/services/inventoryDeductionHelper.ts` | `cloudSyncService.ts` | `productos_stock` |
| 4 | Export Meta Commerce | `src/services/metaCatalogService.ts` | — | Catálogo externo |

## Riesgos y hallazgos vinculados
- [[ERR-002-Descuentos-Inventario-POS-Desactivados-En-Validacion]] — El inventario físico/materiales puede desfasarse frente a ventas reales.
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]] — *(Resuelto 2026-12-29)* `CatalogosManager.tsx` (4,091L → 537L) y `POSExpressView.tsx` (2,635L → 584L) modularizados.
