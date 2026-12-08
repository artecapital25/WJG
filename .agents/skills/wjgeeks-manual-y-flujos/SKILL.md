---
name: wjgeeks-manual-y-flujos
description: Skill maestro del Manual Gerencial, Flujos Dinámicos con colores/flechas, Roles del equipo (Germán, Wendy, Juan) y KPIs en vivo de WJGEEKS 3D PRO. Consultar siempre que se modifiquen procesos comerciales, taller, cartera, POS o KPIs ejecutivos para mantener alineados la vista in-app, el PDF gerencial, el manual HTML portable y la exportación a Canva.
---

# WJGEEKS 3D PRO — Manual Gerencial, Flujos Dinámicos & KPIs

Este skill gobierna la documentación viva, los diagramas de flujo codificados por color y el tablero de KPIs gerenciales de **WJGEEKS 3D PRO**.

## 1. Arquitectura de Fuentes de Verdad

1. **Motor de KPIs en vivo:** [executiveKpiHelper.ts](file:///d:/WJG/src/utils/executiveKpiHelper.ts) (`buildExecutiveKpiReport`)
   - Consolida ingresos facturados, recaudo real, tasa de recaudo, cartera & fiados vencidos, métodos de pago, cola de impresión de Juan, modelado de Germán, alertas >3 días sin actividad, top productos multi-ítem, faltantes de entrega POS 2.0, salud de vitrina/materiales y métricas por responsable.
2. **Definición de Flujos, Roles y Diccionario KPI:** [manualWorkflowsData.ts](file:///d:/WJG/src/features/manual/data/manualWorkflowsData.ts)
   - `WORKFLOW_DIAGRAMS`: 4 flujos con colores semánticos (`ventas` azul `#38bdf8`, `caja` esmeralda `#34d399`, `taller` violeta `#a855f7`, `stock` cyan `#22d3ee`, `cartera` ámbar `#fbbf24`, `alerta` rojo `#f87171`), flechas y bifurcaciones Sí/No.
   - `ROLES_PLAYBOOK`: Responsabilidades exactas de **Germán**, **Wendy** y **Juan**.
   - `KPI_DICTIONARY`: Fórmula, meta saludable y decisión gerencial de cada métrica.
   - `buildPortableManualHtml`: Generador HTML5 autocontenido con SVGs vectoriales de flechas y soporte `@media print`.
   - `buildCanvaOutlineText`: Guion estructurado diapositiva por diapositiva para presentaciones en Canva.
3. **Vista Interactiva In-App:** [ManagerialManualView.tsx](file:///d:/WJG/src/features/manual/ManagerialManualView.tsx) (pestaña `manual` en el Hub `Gestión`).
4. **PDF Gerencial Ejecutable:** `generarPDFManualGerencialKPI` / `crearDocPDFManualGerencialKPI` en [pdfService.ts](file:///d:/WJG/src/services/pdfService.ts).
5. **Manual HTML Portable:** [manual-gerencial-wjgeeks-3d-pro.html](file:///d:/WJG/docs/manual-gerencial-wjgeeks-3d-pro.html) (se puede abrir en cualquier navegador o imprimir a PDF).

---

## 2. Código de Colores Oficial de Procesos

| Color | Área / Proceso | Qué representa en WJGEEKS 3D PRO |
| :--- | :--- | :--- |
| 🔵 Azul `#38bdf8` | **Comercial / Cotización / POS** | Entrada de cotizaciones, dueño automático, POS 2.0 multi-producto |
| 🟢 Verde `#34d399` | **Caja / Bre-B / Margen** | Anticipos 50%, recaudo en `abonos_pagos`, Bre-B `0090778625`, cierre financiero |
| 🟣 Morado `#a855f7` | **Taller & Producción 3D** | Órdenes de trabajo de Juan, modelado STL de Germán, consumo de resina/filamento |
| 💠 Cyan `#22d3ee` | **Inventario & Vitrina** | Descuento atómico en vitrina, stock crítico, devolución por cancelación |
| 🟡 Ámbar `#fbbf24` | **Cartera & Fiados** | Cuentas de cobro, modalidad `Fiado / Crédito` con fecha prometida y recordatorios |
| 🔴 Rojo `#f87171` | **Radar >3 Días & Bloqueos** | Ítems huérfanos >3 días hábiles Colombia, vencidos y briefing 7:00 AM |

---

## 3. Regla de Mantenimiento Continuo

Cada vez que se agregue o cambie un proceso en Ventas, POS, Taller, Stock, Cartera o Radar 7:00 AM:
1. Actualizar `WORKFLOW_DIAGRAMS` en `src/features/manual/data/manualWorkflowsData.ts`.
2. Si cambia una fórmula financiera o umbral operativo, actualizar `buildExecutiveKpiReport` en `src/utils/executiveKpiHelper.ts` y `KPI_DICTIONARY`.
3. Regenerar `docs/manual-gerencial-wjgeeks-3d-pro.html` ejecutando el generador portátil (`buildPortableManualHtml`) y validar `npm run test` + `npm run build`.
4. Si el plugin de **Canva** está conectado, usar `canva` + `buildCanvaOutlineText` para refrescar la presentación visual del equipo.
