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
  - "src/data/initialCotizaciones.ts"
lineas_aprox: 13500
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo Core App y Navegación

## Responsabilidad
Concentra el enrutamiento por pestañas de la SPA, permisos RBAC (`useAuthorization.ts`, `useUsuariosTaller.ts`), tema claro/oscuro, primitivas UI (`WjgSelect`, `ToastProvider`, `ErrorBoundary`) y datos seed iniciales.

## Archivos clave
- `src/App.tsx` — **6,364 líneas** (archivo más grande del repositorio).
- `src/data/initialCotizaciones.ts` — **6,129 líneas** (seed histórico dentro de `src/`).
- `src/components/ui/HubNavigationController.tsx`, `HeaderMinimal.tsx`, `BottomNavBar.tsx`, `ErrorBoundary.tsx`.
- `src/hooks/useAuthorization.ts`, `src/hooks/useUsuariosTaller.ts`.

## Hallazgos asociados
- [[ATEC-001-Mega-Monolitos-App-CloudSync-y-Catalogos]]
- [[ATEC-002-Seed-Gigante-initialCotizaciones-6129-Lineas]]
- [[AGES-001-Sin-Monitoreo-Errores-Frontend-Tipo-Sentry]]
