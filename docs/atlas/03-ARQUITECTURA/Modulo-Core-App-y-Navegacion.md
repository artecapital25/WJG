---
titulo: "Módulo Core App y Navegación"
tipo_nota: modulo
capa: frontend
riesgo: alto
estado: activo
archivos_clave:
  - "src/App.tsx"
  - "src/components/ui/HubNavigationController.tsx"
  - "src/components/ui/ErrorBoundary.tsx"
  - "src/hooks/useAuthorization.ts"
  - "src/services/alertResolutionService.ts"
  - "src/hooks/app/useAppCloudSync.ts"
  - "src/hooks/app/useCatalogosAndWorkspaceHandlers.ts"
  - "src/hooks/app/useFinanzasHandlers.ts"
  - "src/hooks/app/useCotizacionesHandlers.ts"
  - "src/hooks/app/useCotizacionApprovalAndPayments.ts"
  - "src/hooks/app/useTallerHandlers.ts"
  - "src/hooks/app/useConsumosRealesHandlers.ts"
  - "src/hooks/app/usePosHandlers.ts"
  - "src/hooks/app/usePosUpdateHandler.ts"
  - "src/components/app/AppTabContent.tsx"
  - "src/components/app/AppGlobalModals.tsx"
lineas_aprox: 2500
actualizado: 2026-12-30
tags:
  - atlas/modulo
---

# Módulo Core App y Navegación

## Responsabilidad
Concentra el enrutamiento por pestañas de la SPA (incluyendo las nuevas pestañas en **Ventas**: `radar_comercial` y `envios`), permisos RBAC (`useAuthorization.ts`, `useUsuariosTaller.ts`), tema claro/oscuro, primitivas UI (`src/components/ui`), gestión de alertas descartadas (`alertResolutionService.ts`) y monitoreo global de errores (`errorMonitoringService.ts`).

## Archivos clave
- `src/App.tsx` — **1,423 líneas** *(Resuelto `ATEC-001` — Olas 4A+4B: bajó desde 7,029L con 10 hooks/helpers en `src/hooks/app/` + `AppTabContent.tsx` y `AppGlobalModals.tsx`)*.
- *(Resuelto en `ATEC-002`)* `scripts/seeds/initialCotizaciones.ts` — **6,130 líneas** (movido desde `src/data/` fuera del bundle de producción).
- `src/components/ui/HubNavigationController.tsx`, `HeaderMinimal.tsx`, `BottomNavBar.tsx`, `ErrorBoundary.tsx`.
- `src/components/alerts/ModuleAlertBar.tsx` + `src/services/alertResolutionService.ts`.
- `src/hooks/useAuthorization.ts`, `src/hooks/useUsuariosTaller.ts`.
- Nuevas rutas en **Ventas**: `src/features/seguimientoComercial/` (`radar_comercial`) y `src/features/envios/` (`envios`).

## Hallazgos asociados
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]] — *(Resuelto 2026-12-29)*
- [[ATEC-002-Seed-Gigante-initialCotizaciones-6129-Lineas]] — *(Resuelto 2026-12-28)*
- [[AGES-001-Sin-Monitoreo-Errores-Frontend-Tipo-Sentry]] — *(Resuelto 2026-12-29)*
