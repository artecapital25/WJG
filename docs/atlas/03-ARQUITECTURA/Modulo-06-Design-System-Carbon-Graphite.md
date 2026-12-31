---
titulo: "Módulo 06 — Design System Centralizado (Carbon Graphite Craft)"
tipo_nota: modulo
capa: frontend-ui
riesgo: bajo
estado: activo
archivos_clave:
  - "DESIGN.md"
  - "src/index.css"
  - "src/components/ui/index.ts"
  - "src/components/ui/primitives/WjgButton.tsx"
  - "src/components/ui/primitives/WjgLinkButton.tsx"
  - "src/components/ui/alertSystem.ts"
  - "src/dev/qaPreviewFixtures.ts"
lineas_aprox: 7580
actualizado: 2026-12-30
tags:
  - atlas/modulo
---

# Módulo 06 — Design System Centralizado (Carbon Graphite Craft)

## Resumen (Olas 0–5 Completadas — 100%)
Centralización dual-tema (Tema Oscuro `#0a0b0e/#121419/#1a1d24` + Tema Claro `#f7f8fa/#ffffff/#eceff4`) inspirada en los colores oficiales del logo (`#292a2f` + `#1b62b1` + `#ffffff`), con acento quirúrgico `#38bdf8`, tonos semánticos `--wjg-tone-*` WCAG AA/AAA y tokens de movimiento `--wjg-ease-out` (`Emil Motion Craft`).

## Archivos Centralizados
- `src/index.css` — tokens de color, elevación, motion, `.wjg-modal-*`, `.wjg-action-menu-*`, `.wjg-hub-subtab`, `.wjg-select-popover`, `.wjg-alert-surface` dual-tema, `.ot-badge`, `.btn-cyan`, `.status-*`, `.header-status-pill`, `.wjg-progress-bar-track` y endurecimiento Tema Claro WCAG AA/AAA (`--brand-cyan: #0369a1`, `--text-main: #0f172a`, `--text-muted: #334155`, `--text-subtle: #475569`).
- `src/components/ui/alertSystem.ts`, `src/utils/processRadarHelper.ts`, `src/utils/salesOwnership.ts`, `src/components/common/OwnerBadgeSelector.tsx` — migrados de hexadecimales pastel a variables dual-tema `--wjg-tone-*` y `--bg-popover`.
- `src/components/ui/primitives/WjgButton.tsx` — variantes y tamaños centralizados (`WJG_BUTTON_VARIANT_CLASSES` / `WJG_BUTTON_SIZE_CLASSES`) usados en toda la app (`0` `<button className="btn">` restantes).
- `src/components/ui/primitives/WjgLinkButton.tsx` — primitiva para enlaces `<a>`/`mailto:`/`wa.me` con estética unificada de botón (`0` `<a className="btn">` restantes).
- `src/components/ui/primitives/WjgEmptyState.tsx` — título `#ffffff` → `var(--text-main)` (soluciona títulos invisibles en Tema Claro en las 23 pestañas).
- `src/components/ui/primitives/WjgSwitch.tsx` — fondo/texto/borde migrados de oscuro fijo a `var(--bg-elevated)` / `var(--wjg-tone-cyan-bg)` / `var(--text-main)`.
- `src/components/ui/primitives/WjgStatCard.tsx` — tendencias (`trendColor/Bg/Border`) migradas a `--wjg-tone-success/danger-*`.
- `src/components/ui/primitives/WjgModal.tsx` — bloqueo scroll body, botones `42×42px`, dual-tema.
- `src/components/ui/primitives/WjgConfirmModal.tsx` — colores por variables CSS.
- `src/components/ui/primitives/WjgBadge.tsx` — `BADGE_PALETTE` vía `--wjg-tone-*`.
- `src/components/ui/primitives/WjgActionMenu.tsx` — popover `.wjg-action-menu-*` sin colores inline.
- `src/components/ui/primitives/WjgAlertBanner.tsx` — acento/texto vía `--wjg-tone-*` y envoltura responsiva en móvil (`flex: 0 1 auto; maxWidth: 100%; minWidth: 0`) evitando recortes de botones en `390px`.
- `src/index.css` — `.ot-badge` dual-tema vía `--wjg-tone-info-*`.
- `src/components/ui/primitives/WjgCard.tsx` — `variant="subtle"` sobre `var(--bg-surface)`.
- `src/components/ui/HubNavigationController.tsx` — subpestañas `.wjg-hub-subtab`.
- `src/dev/qaPreviewFixtures.ts` — entorno seguro local `?qa_preview=1` (estrictamente `import.meta.env.DEV`, cero llamadas a Supabase) para QA visual con `@playwright/mcp`.

## Hoja de Ruta de Olas Visuales
- [x] **Ola 0:** Tokens centralizados Carbon Graphite Craft + primitivas UI dual-tema + entorno QA Playwright.
- [x] **Ola 1:** Núcleo Comercial (`Inicio`, `Cotizador 3D`, `Cotizaciones`, `POS Express`) — migración de botones a `WjgButton`, `TabLoadingSkeleton` dual-tema, `HeaderMinimal` sin polling Render en QA preview, `.wjg-select-trigger` / `.hub-subtabs-bar` / `.cotizador-section-card` / `.modo-margen-switch` / `.tier-price-btn` en variables CSS y contraste verificado con `@playwright/mcp` (`1440×900` y `390×844`, Oscuro + Claro, 0 errores consola, 0 overflow).
- [x] **Ola 2:** Inicio sincronizado a **23 pestañas** (`radar_comercial` + `envios`) + Núcleo Taller, Bodega, Materiales, Calendario, Tareas y Alertas (`src/features/workshop/*`, `OTCard.tsx`, `ProductosStockView.tsx`, `MaterialesCatalogoTab.tsx`, `MaterialModals.tsx`, `src/components/calendar/*`, `src/components/team/*`, `ModuleAlertBar.tsx`). Migrados botones a `WjgButton`, superficies/badges a tokens `--wjg-tone-*` / `--bg-*`, corregido contraste Claro de `.ot-badge` y chip de filtros en Calendario, y corregido wrapping móvil `390px` en `WjgAlertBanner`. Verificado con `66/66` suites (`341/341` tests), `0` errores TS, build limpio y `@playwright/mcp` (`1440×900` y `390×844`, Oscuro + Claro, `0` errores consola, `0` overflow).
- [x] **Ola 3:** Endurecimiento global Tema Claro WCAG AA/AAA (`src/index.css`, `alertSystem.ts`, `WjgStatCard.tsx`, `WjgEmptyState.tsx`, `WjgSwitch.tsx`, `processRadarHelper.ts`, `salesOwnership.ts`, `OwnerBadgeSelector.tsx`) + Núcleo Finanzas y Analítica (`CuentasCobroList.tsx`, `FinancialReportView.tsx`, `EgresosCashflowTab.tsx`, `ClosedOrdersArchiveTab.tsx`, `FinanceBiAnalyticsTab.tsx`, `ExecutiveDashboardTab.tsx`, `SalesAreaChart.tsx`, `HourlyActivityChart.tsx`, `ProjectPlanView.tsx`) + QA visual de `Envíos Nacionales` y `Seguimiento Comercial` (`isAnimationActive={false}` en gráficas de dashboard para render instantáneo). Verificado con `66/66` suites (`341/341` tests), `0` errores TS, build limpio y `@playwright/mcp` (`1440×900` y `390×844`, Claro + Oscuro, `0` errores consola, `0` overflow).
- [x] **Ola 4:** Gestión, Catálogos y Maquinaria (`src/components/catalogos/*`, horómetro FEP/LCD/boquillas preservado), Personal (`src/components/personal/*`), Marketing (`src/components/marketing/*`), Plantillas (`src/features/messagingTemplates/components/*`, `TemplateLivePreview.tsx` intacto), Manual Gerencial (`ManagerialManualView.tsx`), Observabilidad (`FrontendErrorMonitorPanel.tsx`), Modales Operativos (`DailyBriefingModal.tsx`, `BackupDriveModal.tsx`, `WhatsAppConnectModal.tsx`), Herramientas 3D (`ToolsHubView.tsx`, `Suite3DProView.tsx`, `SlicerInspectorView.tsx`, `Studio3DGeneratorsView.tsx` + fix contraste Claro), Visor STL (`STLAnalyzer.tsx`, WebGL intacto), Portal Cliente (`CustomerTrackingView.tsx` + fix defensivo `.toLowerCase()` detectado por Playwright), Auth (`src/components/auth/*`) y `ErrorBoundary.tsx`. Verificado con `66/66` suites (`341/341` tests), `0` errores TS, build limpio (`index-D4ijIw1C.js: 824.23 kB`) y `@playwright/mcp` (`1440×900` y `390×844`, Claro + Oscuro, `0` errores consola, `0` overflow).
- [x] **Ola 5:** Cierre **100%** de `<button className="btn">` y `<a className="btn">` en Cotizador (`src/features/cotizador/*`), modales compartidos (`ImageUploadField`, `ModalVisualizadorDocumento`, `ModalProduccionInterna`, `ModalRegistrarPago`, `ModalRegistrarDeudaManual`, `ModalConfirmarEliminarCobro`, `OTQuickFilters`, `LegalDocumentsModal`) y vistas (`ProjectPlanView`, `POSNewSaleForm`), más creación de **`WjgLinkButton`** (`src/components/ui/primitives/WjgLinkButton.tsx`) y migración de los 9 enlaces `<a>`/`mailto:`/`wa.me` restantes (`DirectorioCatalogoTab`, `ProjectPlanView`, `STLAnalyzer`, `FinancialReportView`, `TeamTasksView`, `ToolsHubView`, `LegalDocumentsModal`) → **`0` `<button className="btn">`, `0` `<a className="btn">`, `0` `<select>` nativos, `0` `<input type="number">` crudos**. Optimización de bundle (`index-*.js`: `824.23 kB` → **`318.02 kB`**, **`-61.4%`**, `0` advertencias > 600 kB, `0` ciclos), limpieza de escena WebGL en `Studio3DGeneratorsView.tsx`, fixes A11y (`HeaderMinimal.tsx` `.header-status-pill` dual-tema WCAG + `aria-label` en `ProductosStockView.tsx`), barrido `@playwright/mcp` en las **24 pestañas** (`1440×900` y `390×844`) y verificación móvil extrema **`360×780`** Claro + Oscuro (`0` errores consola, `0` overflow, `0` `ErrorBoundary`, `0` imágenes sin `alt`, `0` botones sin etiqueta).
