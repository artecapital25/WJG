---
titulo: "Módulo 06 — Design System Centralizado (Carbon Graphite Craft)"
tipo_nota: arquitectura
capa: frontend-ui
salud: saludable
actualizado: 2026-12-30
tags:
  - atlas/arquitectura
---

# Módulo 06 — Design System Centralizado (Carbon Graphite Craft)

## Resumen (Ola 0 Completada)
Centralización dual-tema (Tema Oscuro `#0a0b0e/#121419/#1a1d24` + Tema Claro `#f7f8fa/#ffffff/#eceff4`) inspirada en los colores oficiales del logo (`#292a2f` + `#1b62b1` + `#ffffff`), con acento quirúrgico `#38bdf8`, tonos semánticos `--wjg-tone-*` WCAG AA/AAA y tokens de movimiento `--wjg-ease-out` (`Emil Motion Craft`).

## Archivos Centralizados
- `src/index.css` — tokens de color, elevación, motion, `.wjg-modal-*`, `.wjg-action-menu-*`, `.wjg-hub-subtab`, `.wjg-select-popover`, `.wjg-alert-surface` dual-tema y `.wjg-home-*`.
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
- [ ] **Ola 3:** Núcleo Finanzas y Analítica (`KPIs & BI`, `Cobranzas`, `Finanzas & Cerrados`, `Plan WJG`) + QA visual de `Envíos Nacionales` y `Seguimiento Comercial`.
- [ ] **Ola 4:** Gestión, Maquinaria (Horómetro FEP/LCD/boquillas), Herramientas 3D, Observabilidad, Auth, Portal Cliente y `ErrorBoundary`.
- [ ] **Ola 5:** Cierre 100% remanentes `.btn` en Cotizador secundario, optimización de bundle (`index.js < 600 kB`), A11y, memoria WebGL y cierre Atlas.
