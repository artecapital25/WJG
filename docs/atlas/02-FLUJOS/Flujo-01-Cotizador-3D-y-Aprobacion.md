---
titulo: "Flujo 01 — Cotizador 3D y Aprobación"
tipo_nota: flujo
rol: ventas-taller
salud: saludable
friccion: baja
rutas_principales:
  - "Tab Cotizador (App.tsx)"
actualizado: 2026-12-30
tags:
  - atlas/flujo
---

# Flujo 01 — Cotizador 3D y Aprobación

## Resumen
Permite analizar archivos STL / G-code, calcular costos paramétricos de impresión 3D (resina SLA y filamento FDM, mano de obra, acabados y margen), generar cotización PDF y, al aprobarla, crear la Orden de Trabajo (`ordenes_trabajo`) y su cuenta de cobro inicial (`cuentas_cobro`). Toda la interfaz (`src/features/cotizador/*` y `STLAnalyzer.tsx`) opera al 100% sobre primitivas centralizadas (`WjgButton`, `WjgLinkButton`, `WjgSelect`, `WjgNumberInput`) y enlaza con el **Seguimiento Comercial Unificado** (`radar_comercial`).

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Usuario carga archivo STL / G-code o medidas"] --> B["STLAnalyzer.tsx + stlService / gcodeService / slicerParserService"]
    B --> C["calculationEngine.ts + useCotizadorForm.ts"]
    C --> D["Genera oferta y PDF (pdfService.ts)"]
    D --> E{"¿Cliente aprueba?"}
    E -->|"Sí"| F["cloudSyncService.ts -> cotizaciones + ordenes_trabajo + cuentas_cobro"]
    F --> G["Bloqueo PENDIENTE_ANTICIPO hasta 50% (Flujo 02)"]
    E -->|"No"| H["Seguimiento por WhatsApp (Flujo 05)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Motor | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Lectura de malla 3D / slicer | `src/components/stl/STLAnalyzer.tsx` | `stlService.ts`, `gcodeService.ts`, `slicerParserService.ts` | Memoria navegador |
| 2 | Cálculo paramétrico | `src/features/cotizador/hooks/useCotizadorForm.ts` | `src/services/calculationEngine.ts` | `resinas`, `filamentos`, `insumos` |
| 3 | PDF / Compartir oferta | `src/services/pdfService.ts` | `cotizadorInternalShareService.ts` | — |
| 4 | Persistencia aprobación | `src/services/cloudSyncService.ts` | Supabase JS | `cotizaciones`, `ordenes_trabajo`, `cuentas_cobro` |

## Riesgos y hallazgos vinculados
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]] — *(Resuelto 2026-12-29)* `App.tsx`, `cloudSyncService.ts`, `CatalogosManager.tsx` y `POSExpressView.tsx` modularizados en 4 olas.
- [[ATEC-002-Seed-Gigante-initialCotizaciones-6129-Lineas]] — *(Resuelto 2026-12-28)* `initialCotizaciones.ts` fue movido a `scripts/seeds/initialCotizaciones.ts` y eliminado del bundle de producción (-140.58 kB raw).
