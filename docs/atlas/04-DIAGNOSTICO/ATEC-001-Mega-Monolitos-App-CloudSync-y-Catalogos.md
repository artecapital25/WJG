---
id: "ATEC-001"
titulo: "Mega-monolitos en App.tsx, cloudSyncService.ts, CatalogosManager y POSExpressView"
tipo: atasco-tecnico
severidad: critica
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-03-POS-Express-y-Stock]]"
modulo: "[[Modulo-Core-App-y-Navegacion]]"
archivos:
  - "src/App.tsx"
  - "src/services/cloudSyncService.ts"
  - "src/services/cloudSync/syncShared.ts"
  - "src/components/catalogos/CatalogosManager.tsx"
  - "src/components/pos/POSExpressView.tsx"
  - "src/components/app/AppTabContent.tsx"
  - "src/components/app/AppGlobalModals.tsx"
  - "src/hooks/app/useAppCloudSync.ts"
  - "src/hooks/app/useCotizacionesHandlers.ts"
  - "src/hooks/app/useTallerHandlers.ts"
  - "src/hooks/app/usePosHandlers.ts"
  - "src/hooks/app/useFinanzasHandlers.ts"
impacto_usuario: "Cambios pequeños en un módulo tardan más, arriesgan regresiones cruzadas y dificultan entender la app cuando crece."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-29
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-001 — Mega-monolitos en `WJG` (Resuelto en 4 Olas)

## Resumen consolidado (19,377L → 2,526L en archivos principales, -87.0%)

| Archivo original | Antes | Después | Módulos extraídos |
| :--- | :---: | :---: | :--- |
| `src/services/cloudSyncService.ts` | 5,622L | **25L** | 8 módulos en `src/services/cloudSync/` (todos < 990L) |
| `src/components/catalogos/CatalogosManager.tsx` | 4,091L | **537L** | 8 módulos en `src/components/catalogos/` (todos < 800L) |
| `src/components/pos/POSExpressView.tsx` | 2,635L | **584L** | 4 módulos nuevos en `src/components/pos/` |
| `src/App.tsx` | 7,029L | **1,380L** | 12 módulos (`src/components/app/` + `src/hooks/app/`) |

> [!success] Ola 1 (2026-12-29) — `cloudSyncService.ts`
> Fachada retrocompatible (**25L**, 111 métodos) + `syncShared.ts` (144L), `syncCore.ts` (664L), `syncCotizaciones.ts` (865L), `syncTaller.ts` (959L), `syncPOS.ts` (679L), `syncCatalogos.ts` (941L), `syncFinanzas.ts` (982L), `syncWorkspace.ts` (548L).

> [!success] Ola 2 (2026-12-29) — `CatalogosManager.tsx`
> Orquestador (**537L**) + `catalogosTypes.ts` (12L), `ClienteHistorial360Modal.tsx` (177L), `MaterialModals.tsx` (393L), `MaquinaModal.tsx` (522L), `MaquinariaCatalogoTab.tsx` (592L), `ConfiguracionTallerTab.tsx` (634L), `MaterialesCatalogoTab.tsx` (761L), `DirectorioCatalogoTab.tsx` (796L).

> [!success] Ola 3 (2026-12-29) — `POSExpressView.tsx`
> Orquestador (**584L**) + `POSCustomerPickerSection.tsx` (323L), `POSModalsHost.tsx` (395L), `POSSaleCard.tsx` (525L), `POSNewSaleForm.tsx` (1,173L).

> [!success] Ola 4A + 4B (2026-12-29) — `App.tsx`
> Orquestador (**1,380L**, -80.4%) + `AppGlobalModals.tsx` (196L), `AppTabContent.tsx` (823L), `revertirMaterialesDeOTs.ts` (144L), `useAppCloudSync.ts` (971L), `useCatalogosAndWorkspaceHandlers.ts` (962L), `useFinanzasHandlers.ts` (673L), `useCotizacionesHandlers.ts` (1,019L), `useCotizacionApprovalAndPayments.ts` (498L), `useTallerHandlers.ts` (828L), `useConsumosRealesHandlers.ts` (263L), `usePosHandlers.ts` (628L), `usePosUpdateHandler.ts` (459L).

## Criterio de verificación
- `tsc --noEmit`: **0 errores**.
- `npm run test`: **61/61 archivos, 320/320 tests en verde**.
- `npm run build` (`tsc && vite build`): compilación limpia de producción.
