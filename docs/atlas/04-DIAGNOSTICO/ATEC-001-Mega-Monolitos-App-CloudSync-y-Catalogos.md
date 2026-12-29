---
id: "ATEC-001"
titulo: "Mega-monolitos en App.tsx, cloudSyncService.ts, CatalogosManager y POSExpressView"
tipo: atasco-tecnico
severidad: critica
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-03-POS-Express-y-Stock]]"
modulo: "[[Modulo-Core-App-y-Navegacion]]"
archivos:
  - "src/App.tsx"
  - "src/services/cloudSyncService.ts"
  - "src/components/catalogos/CatalogosManager.tsx"
  - "src/components/pos/POSExpressView.tsx"
impacto_usuario: "Cambios pequeños en un módulo tardan más, arriesgan regresiones cruzadas y dificultan entender la app cuando crece."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-001 — Mega-monolitos en `WJG`

> [!danger] Concentración extrema de complejidad
> Solo 4 archivos reúnen **17,960 líneas** de código:
> - `src/App.tsx`: **6,364 líneas**
> - `src/services/cloudSyncService.ts`: **5,205 líneas**
> - `src/components/catalogos/CatalogosManager.tsx`: **3,882 líneas**
> - `src/components/pos/POSExpressView.tsx`: **2,509 líneas**

## Solución propuesta (incremental)
1. Dividir `cloudSyncService.ts` por dominio (`syncCotizaciones`, `syncPOS`, `syncCatalogos`, `syncTaller`, `syncFinanzas`).
2. Extraer cada pestaña/vista residual de `src/App.tsx` hacia `src/features/*` (siguiendo el patrón ya iniciado con `workshop`, `tarifario`, `messagingTemplates` y `legal`).
3. Separar `CatalogosManager.tsx` por tipo de entidad (productos vitrina, resinas, filamentos, insumos).

## Criterio de verificación
- Cada submódulo extraído mantiene tests en verde y reduce los archivos principales por debajo de ~1,000 líneas progresivamente.
