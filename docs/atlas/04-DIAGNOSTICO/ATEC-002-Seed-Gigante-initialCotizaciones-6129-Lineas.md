---
id: "ATEC-002"
titulo: "Archivo seed gigante src/data/initialCotizaciones.ts (6,129 líneas)"
tipo: atasco-tecnico
severidad: alta
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-01-Cotizador-3D-y-Aprobacion]]"
modulo: "[[Modulo-Core-App-y-Navegacion]]"
archivos:
  - "scripts/seeds/initialCotizaciones.ts"
  - "src/services/storageService.ts"
impacto_usuario: "Infla el código fuente y puede aumentar el tiempo de carga inicial/compilación del bundle SPA si se importa de forma estática."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-002 — Seed gigante `src/data/initialCotizaciones.ts` (6,129 líneas)

## Evidencia en disco
- `src/data/initialCotizaciones.ts` = **6,130 líneas (216,848 bytes)** (segundo archivo más grande de todo `src/`).

## Solución propuesta
1. Confirmar si esos datos históricos ya viven en Supabase.
2. Si solo son respaldo/seed inicial, moverlos a `scripts/seeds/` o cargarlos dinámicamente (`import(...)`) solo cuando la BD esté vacía.

## Criterio de verificación
- `initialCotizaciones.ts` deja de formar parte del bundle inicial de producción.

## Resolución (2026-12-28)
1. **Verificación en Supabase (`WJGeeks3d`):** tabla `cotizaciones` con **21 registros activos** (`26-076` .. `26-096`) y **0** registros `25-*`, confirmando que el archivo era únicamente un respaldo/seed histórico de 2025.
2. **Reubicación sin pérdida de datos:** se movió `src/data/initialCotizaciones.ts` a `scripts/seeds/initialCotizaciones.ts` (6,130 líneas preservadas) y se actualizó su import de tipo a `import type { Cotizacion } from '../../src/types';`.
3. **Eliminación del import estático:** en `src/services/storageService.ts` se retiró el `import` de `COTIZACIONES_INICIALES` y `getCotizaciones()` ahora retorna `loadItem<Cotizacion[]>(STORAGE_KEYS.COTIZACIONES, [])`, consistente con `getOrdenes`, `getCuentas` y `getVentasExpress`.
4. **Evidencia de verificación:**
   - `npm run test`: **59/59 archivos, 313/313 tests en verde** (5.75s).
   - `npm run build`: exitoso (`tsc && vite build`, 3,076 módulos, antes 3,077).
   - Reducción real del chunk principal: `dist/assets/index-DbWjK2eP.js` (**919.97 kB │ gzip: 228.14 kB**) → `dist/assets/index-CTpph7VV.js` (**779.39 kB │ gzip: 212.66 kB**), ahorro de **-140.58 kB raw (-15.3%) / -15.48 kB gzip (-6.8%)**.
   - Búsqueda de `cot-25-001` en `dist/assets/*.js`: **0 coincidencias**.
   - `git grep` de `initialCotizaciones|COTIZACIONES_INICIALES` en `src/`: **0 referencias**.
