---
titulo: "Módulo Cotizador 3D y STL"
tipo_nota: modulo
capa: dominio
riesgo: medio
estado: activo
archivos_clave:
  - "src/components/stl/STLAnalyzer.tsx"
  - "src/services/calculationEngine.ts"
  - "src/features/cotizador/hooks/useCotizadorForm.ts"
  - "src/services/stlService.ts"
  - "src/services/gcodeService.ts"
  - "src/services/slicerParserService.ts"
lineas_aprox: 6000
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo Cotizador 3D y STL

## Responsabilidad
Analiza mallas 3D (`Three.js`), interpreta G-code y parámetros de slicer, y calcula costos exactos de fabricación aditiva (FDM y SLA), tiempos de máquina, merma y márgenes comerciales.

## Archivos clave
- `src/components/stl/STLAnalyzer.tsx` — **1,759 líneas**.
- `src/services/calculationEngine.ts` — **1,539 líneas**.
- `src/features/cotizador/hooks/useCotizadorForm.ts` — **1,497 líneas**.
- `src/services/stlService.ts`, `gcodeService.ts`, `slicerParserService.ts`, `meshGeneratorsService.ts`, `suite3dCalculators.ts`.
