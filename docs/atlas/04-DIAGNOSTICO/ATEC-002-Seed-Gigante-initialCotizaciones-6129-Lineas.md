---
id: "ATEC-002"
titulo: "Archivo seed gigante src/data/initialCotizaciones.ts (6,129 líneas)"
tipo: atasco-tecnico
severidad: alta
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-01-Cotizador-3D-y-Aprobacion]]"
modulo: "[[Modulo-Core-App-y-Navegacion]]"
archivos:
  - "src/data/initialCotizaciones.ts"
impacto_usuario: "Infla el código fuente y puede aumentar el tiempo de carga inicial/compilación del bundle SPA si se importa de forma estática."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-002 — Seed gigante `src/data/initialCotizaciones.ts` (6,129 líneas)

## Evidencia en disco
- `src/data/initialCotizaciones.ts` = **6,129 líneas** (segundo archivo más grande de todo `src/`).

## Solución propuesta
1. Confirmar si esos datos históricos ya viven en Supabase.
2. Si solo son respaldo/seed inicial, moverlos a `scripts/seeds/` o cargarlos dinámicamente (`import(...)`) solo cuando la BD esté vacía.

## Criterio de verificación
- `initialCotizaciones.ts` deja de formar parte del bundle inicial de producción.
