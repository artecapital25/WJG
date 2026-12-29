---
titulo: "Atlas — WJGeeks 3D (WJG)"
proyecto_id: wjg
tipo_proyecto: web-vite
actualizado: 2026-12-23
tags:
  - atlas/index
---

# Atlas — WJGeeks 3D (`wjgeeks-3d` v1.1.0-beta.1)

> [!info] Radiografía rápida del proyecto (auditada en código)
> - **Stack:** Vite 6, React 19, TypeScript, Three.js, Supabase (20 migraciones + 11 Edge Functions), Baileys WhatsApp Gateway (Render), Pino, Recharts, jsPDF, QRCode, Vitest.
> - **Tamaño real:** 288 archivos en `src/`, ERP/MES completo para manufactura aditiva 3D (resina y filamento).
> - **Manuales heredados:** integrados desde `docs/` sin romper su estructura previa.
> - **Focos críticos:** Mega-monolitos (`App.tsx` 6,364L, `cloudSyncService.ts` 5,205L), WhatsApp Gateway en plan free de Render y descuento de stock POS en validación.

## Navegación principal
- 🎨 [[01-MAPA-SISTEMA.canvas|Mapa Visual del Sistema (Canvas)]]
- 📊 [[06-BASES/Tablero-Atascos-y-Errores.base|Tablero de Errores y Atascos (Kanban + Tablas)]]
- 🔀 [[06-BASES/Mapa-Flujos-Usuario.base|Mapa de Flujos del Usuario]]
- ⚙️ [[06-BASES/Inventario-Modulos.base|Inventario de Módulos]]
- 📡 [[05-PRODUCCION/00-Observabilidad-y-Telemetria|Observabilidad y Producción]]

## Flujos documentados
1. [[Flujo-01-Cotizador-3D-y-Aprobacion|Cotizador 3D y Aprobación Comercial]]
2. [[Flujo-02-Taller-Produccion-7-Fases|Taller y Producción (Pipeline 7 Fases)]]
3. [[Flujo-03-POS-Express-y-Stock|POS Express y Catálogo / Stock]]
4. [[Flujo-04-Finanzas-Cartera-y-Abonos|Finanzas, Cartera y Libro de Abonos]]
5. [[Flujo-05-WhatsApp-Gateway-y-Notificaciones|WhatsApp Gateway y Notificaciones]]

## Manuales heredados en `docs/` (referencia)
- `docs/00_ARQUITECTURA_Y_RELACION_INTERMODULAR.md`
- `docs/01_MANUAL_COTIZADOR_Y_CALCULOS.md`
- `docs/02_MANUAL_POS_EXPRESS.md`
- `docs/03_MANUAL_TALLER_Y_PRODUCCION.md`
- `docs/04_MANUAL_FINANZAS_Y_CARTERA.md`
- `docs/05_MANUAL_GESTION_Y_ADMINISTRACION.md`
- `docs/MANUAL_WHATSAPP_GATEWAY_MOVIL.md`
- `PENDIENTES_Y_FUTURAS_VALIDACIONES.md` (en la raíz)

## Errores y atascos abiertos

![[06-BASES/Tablero-Atascos-y-Errores.base#Abiertos por Severidad]]

## Flujos del usuario

![[06-BASES/Mapa-Flujos-Usuario.base#Flujos del Usuario]]

## Módulos de arquitectura

![[06-BASES/Inventario-Modulos.base#Módulos]]
