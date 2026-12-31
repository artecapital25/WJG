---
titulo: "Atlas — WJGeeks 3D (WJG)"
proyecto_id: wjg
tipo_proyecto: web-vite
actualizado: 2026-12-30
tags:
  - atlas/index
---

# Atlas — WJGeeks 3D (`wjgeeks-3d` v1.1.0-beta.1)

> [!info] Radiografía rápida del proyecto (actualizada 2026-12-30)
> - **Stack:** Vite 6, React 19, TypeScript, Three.js, Supabase (25 migraciones + 6 Edge Functions `ACTIVE`), Baileys WhatsApp Gateway (Render), Pino, Recharts, jsPDF, QRCode, Vitest.
> - **Tamaño real:** 347 archivos en `src/`, **66 suites / 341 pruebas automatizadas** en verde, ERP/MES completo para manufactura aditiva 3D (resina y filamento).
> - **Design System Carbon Graphite Craft (Olas 0–5 — 100%):** centralización UI total (`0` `<button className="btn">`, `0` `<a className="btn">`, `0` `<select>`, `0` `<input type="number">`, nuevo `WjgLinkButton`), endurecimiento Tema Claro WCAG AA/AAA, optimización de bundle (`index-*.js`: `824.23 kB` → **`318.02 kB`**, **`-61.4%`**, `0` advertencias > 600 kB), limpieza de escena WebGL en `Studio3DGeneratorsView.tsx`, y **24 pestañas** (`inicio` + 23 operativas) verificadas con `@playwright/mcp` (`1440×900`, `390×844` y móvil extremo `360×780` Claro/Oscuro).
> - **Seguridad DB:** `0 ERROR` en Security Advisors (hardening aplicado en vistas y funciones `SECURITY DEFINER`).
> - **Manuales heredados:** integrados desde `docs/` sin romper su estructura previa.
> - **Estado tras olas dic-2026:** Mega-monolitos refactorizados (`ATEC-001`), seed movido fuera del bundle (`ATEC-002`), Edge Functions depuradas (`ATEC-003`), observabilidad frontend (`AGES-001`), inventario POS/Taller (`ERR-002`), horómetro FEP/LCD/boquillas, Envíos Nacionales + Rótulo PDF Frágil y Seguimiento Comercial Unificado activos. Pendientes diferidos en `ERR-001`, `AUX-001`, `AGES-002` y `AGES-003`.

## Navegación principal
- 🎨 [[01-MAPA-SISTEMA.canvas|Mapa Visual del Sistema (Canvas)]]
- 📊 [[06-BASES/Tablero-Atascos-y-Errores.base|Tablero de Errores y Atascos (Kanban + Tablas)]]
- 🔀 [[06-BASES/Mapa-Flujos-Usuario.base|Mapa de Flujos del Usuario]]
- ⚙️ [[06-BASES/Inventario-Modulos.base|Inventario de Módulos]]
- 📡 [[05-PRODUCCION/00-Observabilidad-y-Telemetria|Observabilidad y Producción]]
- 🧾 [[05-PRODUCCION/01-Registro-Cierres-Diciembre-2026|Registro de Cierres y Auditoría (Dic 2026)]]
- 🚀 [[05-PRODUCCION/02-Guia-Replicacion-WhatsApp-Otras-Tiendas|Guía Replicación WhatsApp Comercial (Multi-Tienda)]]

## Flujos documentados
1. [[Flujo-01-Cotizador-3D-y-Aprobacion|Cotizador 3D y Aprobación Comercial]]
2. [[Flujo-02-Taller-Produccion-7-Fases|Taller y Producción (Pipeline 7 Fases)]]
3. [[Flujo-03-POS-Express-y-Stock|POS Express y Catálogo / Stock]]
4. [[Flujo-04-Finanzas-Cartera-y-Abonos|Finanzas, Cartera y Libro de Abonos]]
5. [[Flujo-05-WhatsApp-Gateway-y-Notificaciones|WhatsApp Gateway y Notificaciones]]
6. [[Flujo-06-Pagina-Inicial-Hub-Cajas|Página Inicial — Hub de Cajas Bento]]
7. [[Flujo-07-WhatsApp-Comercial-Cotizaciones-y-POS|WhatsApp Comercial, Cotizaciones y POS]]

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
- [[Modulo-06-Design-System-Carbon-Graphite|Módulo 06 — Design System Carbon Graphite Craft (Olas 0–5 — 100%)]]
- [[Modulo-07-WhatsApp-Commerce-Kit-Multitienda|Módulo 07 — WhatsApp Commerce Kit Multi-Tienda]]

![[06-BASES/Inventario-Modulos.base#Módulos]]
