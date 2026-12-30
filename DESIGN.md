# DESIGN.md — WJGEEKS 3D PRO

Sistema de diseño oficial del taller y plataforma de gestión **WJGEEKS 3D PRO** (formato inspirado en **VoltAgent/awesome-design-md**). Define la dirección visual, tokens de color, jerarquía tipográfica, elevación glassmorphism y reglas de componentes UI para escritorio y móvil.

---

## 1. Visual Theme & Atmosphere
- **Personalidad:** **Estilo 2 — Carbon Graphite Craft** (hereda el grafito `#292a2f`, el azul cobalto `#1b62b1` y la insignia blanca `#ffffff` de `public/wjg_logo_vector.svg`). Diseñado para uso diario en taller 3D (cotización SLA/FDM/Láser/CNC, visor STL WebGL, POS Express y control financiero en tiempo real), priorizando mínima contaminación visual, fatiga visual mínima y visibilidad inmediata de alertas de pago y producción.
- **Principio 90/10:** 90% superficies carbón/grafito puro (`#0a0b0e` / `#121419` / `#1a1d24`) en Tema Oscuro o blanco limpio (`#f7f8fa` / `#ffffff` / `#eceff4`) en Tema Claro; 10% acento quirúrgico azul/cyan únicamente en acciones primarias, foco y estados semánticos.

---

## 2. Color Palette & Surface Elevation

### Superficies y Elevación (`src/index.css` — Carbon Graphite Craft)
| Rol | Oscuro | Claro (`data-theme="light"`) | Uso Principal |
| :--- | :--- | :--- | :--- |
| Fondo Principal (`--bg-main`) | `#0a0b0e` | `#f7f8fa` | Canvas global de la aplicación |
| Superficie Elevada (`--bg-surface`) | `#121419` | `#ffffff` | Contenedores, tablas, modales, barras |
| Superficie Nivel 2 (`--bg-elevated`) | `#1a1d24` | `#eceff4` | Subpestañas, inputs de búsqueda, hover |
| Popover / Menú (`--bg-popover`) | `#14171f` | `#ffffff` | `WjgSelect`, `WjgActionMenu`, menú operador |
| Tarjeta Glass (`--bg-card`) | `rgba(20, 23, 30, 0.94)` | `#ffffff` | Tarjetas `.glass-card` y `.wjg-home-tile` |
| Borde Glass Sutil (`--border-subtle`) | `rgba(255, 255, 255, 0.08)` | `rgba(15, 23, 42, 0.10)` | Delimitación limpia sin ruido visual |

### Tonos Semánticos Dual-Tema (`--wjg-tone-*`), Contraste Claro WCAG AA/AAA & Motion Tokens
- Todas las primitivas centralizadas (`WjgModal`, `WjgConfirmModal`, `WjgBadge`, `WjgActionMenu`, `WjgAlertBanner`, `WjgCard`, `WjgSelect`, `WjgEmptyState`, `WjgSwitch`, `WjgStatCard`, `HubNavigationController`) y helpers semánticos (`alertSystem.ts`, `processRadarHelper.ts`, `salesOwnership.ts`, `OwnerBadgeSelector.tsx`) consumen variables CSS `--wjg-tone-{neutral|info|cyan|success|success-soft|warning|danger|purple|muted}-{text|bg|border|accent}`, garantizando contraste WCAG AA/AAA automático tanto en Tema Oscuro como en Tema Claro.
- **Endurecimiento Tema Claro (`:root[data-theme="light"]`, 2026-12-30):** `--text-main: #0f172a`, `--text-muted: #334155`, `--text-subtle: #475569`, **`--brand-cyan: #0369a1`** (antes `#38bdf8`, ahora `5.9:1` sobre blanco), `--accent-success: #047857`, `--accent-warning: #b45309`, `--accent-purple: #6d28d9`, `--accent-danger: #b91c1c`, gradientes `.wjg-alert-surface.wjg-alert-tone-*` reforzados, `.btn-cyan` con texto blanco sobre `#0284c7 → #0369a1`, `.status-*` / `.header-status-pill` / `.wjg-progress-bar-track` dual-tema y eliminación de `#ffffff` / `rgba(15,23,42,...)` fijos en `WjgEmptyState.tsx` y `WjgSwitch.tsx`.
- **Motion tokens (`Emil Motion Craft`):** `--wjg-ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--wjg-dur-fast: 150ms`, `--wjg-dur-base: 190ms`, `--wjg-dur-modal: 220ms`, con `@media (hover: hover)` y soporte estricto a `prefers-reduced-motion: reduce`.

### Marca y Acentos
| Rol | Valor Hex | Uso |
| :--- | :--- | :--- |
| Azul Institucional (Primary) | `#1b62b1` | Botones primarios, encabezados activos |
| Azul Acento (Interactive) | `#2577d0` | Estados hover, enlaces destacados |
| Cyan Técnico (Highlight) | `#38bdf8` (`--brand-cyan`) | SLA/FDM highlights, KPIs, botones `.btn-cyan` |
| Gris Corporativo | `#292a2f` | Superficies neutras y documentos PDF |

### Semántica Operativa y Financiera
| Estado / Significado | Valor Hex | Aplicación |
| :--- | :--- | :--- |
| Pagado Total / Aprobado / Éxito | `#10b981` | Badges pagado 100%, confirmaciones |
| Abono Parcial / Advertencia / Reversión | `#f59e0b` (`#fbbf24`) | Abonos parciales, alertas de saldo/edición |
| Producción / Proceso Especial / STL | `#8b5cf6` | Estados técnicos, taller y visor 3D |
| Pendiente Crítico / Vencido / Peligro | `#ef4444` | Saldo vencido, eliminación, estado $0 |

---

## 3. Typography & Numeric Hierarchy
- **Display & Títulos / KPIs:** `'Outfit', sans-serif` (pesos `700–800`), optimizada para escaneo rápido de precios COP, totales y números de orden (`#COT`, `#POS`, `#OT`).
- **UI, Tablas y Formularios:** `'Inter', sans-serif` (pesos `400–600`), alta claridad en etiquetas pequeñas (`0.72rem–0.85rem`).
- **Formato Monetario:** Pesos colombianos (`COP`) con `toLocaleString('es-CO')` (ej. `$80.000 COP`).
- **Inputs Móviles:** Tamaño mínimo `16px` en viewports móviles (`<= 768px`) para evitar zoom automático de navegadores iOS/Android.

---

## 4. Layout Rhythm, Components & Patterns

### Cards y Bento Grid (`.glass-card`)
- Padding interno estándar `16px–24px`, esquinas redondeadas `12px–16px`, backdrop blur moderado (`6px–12px` en modales y tarjetas principales).
- **Banners de Desglose 3DPCC (SLA y FDM):** Bloque informativo en tinte cyan translúcido (`rgba(56, 189, 248, 0.08)`, borde `rgba(56, 189, 248, 0.2)`) que muestra en tiempo real duración (`Xh Ym — Z min`) y costos de material, energía, repuestos (FEP/LCD o Boquilla/PEI) y lavado/curado UV.

### Header Superior Limpio y Layout Global (Regla Permanente)
- **Cero elementos flotantes invasivos en el Header:** La barra superior (`HeaderMinimal`) debe permanecer ultra-limpia y despejada (`min-height: calc(56px + env(safe-area-inset-top))`, `padding: 0 14px` en móvil, `0 18px` en escritorio):
  - **Izquierda:** Logotipo oficial `WJGEEKS` (ocultando el badge `3D PRO` en `<= 640px`) con punto de estado discreto (`header-status-dot`: verde online / ámbar local).
  - **Derecha:** Únicamente el botón del operador (`header-user-badge`) mostrando primer nombre compacto en móvil (`shortDisplayName`), contador numérico de alertas (`dailyAlertsCount`) y flecha para el menú desplegable (nombre completo dentro del encabezado del menú).
  - **Menú del Operador (`header-operator-menu`):** Homologado al estilo de desplegable POS (`#0b1329`, borde `rgba(56, 189, 248, 0.45)`, sombra profunda, ítems táctiles `>= 44px`).
  - **Reconexión de servicios externos (WhatsApp / Drive / Supabase):** Prohibido colocar píldoras o botones flotantes externos en la cabecera. La vinculación y el estado QR se ubican dentro del menú del operador (*"WhatsApp y Correo"*) y de forma reactiva en el modal de confirmación de envío ante errores `503`.
- **Subpestañas Contextuales (`HubNavigationController` / `.hub-subtabs-bar`):** Botones tipo píldora deslizables con `min-height: 42px`, gradiente activo cobalt-blue y contraste alto sobre fondo translúcido blur(12px).

### Desplegable Único Reutilizable (`WjgSelect`)
- **Prohibido usar `<select>` nativos del navegador:** Todos los selectores de formularios, filtros y modales deben usar `src/components/ui/WjgSelect.tsx`.
- **Estilo oficial (paridad Clientes POS):** Popover en `#0b1329`, borde `1px solid rgba(56, 189, 248, 0.45)`, sombra `0 12px 28px rgba(0,0,0,0.65)`, filas táctiles `>= 42px` con título + subtítulo/badge opcional y resaltado activo `rgba(56, 189, 248, 0.16)`.
- **Portal + Posicionamiento Inteligente:** Renderizado en `document.body` (`z-index: 100000`) con volteo automático hacia arriba/abajo para nunca cortarse dentro de modales con scroll.
- **Búsqueda Automática:** Activa barra de búsqueda interna (`font-size: 16px` en móvil para evitar auto-zoom) cuando la lista supera `6` opciones (`options.length > 6`), y abre directo sin buscador en listas cortas (`<= 6`).

### Ergonomía de Botones y Modales
- **Librería Única Centralizada (`src/components/ui/index.ts`):** Todos los componentes base comparten una sola definición visual conectada a los tokens CSS (`WjgButton`, `WjgLinkButton`, `WjgSelect`, `WjgActionMenu`, `WjgSearchInput`, `WjgNumberInput`, `WjgTextInput`, `WjgTextArea`, `WjgModal`, `WjgConfirmModal`, `WjgBadge`, `WjgCard`, `WjgAlertSurface`, `WjgAlertBanner`, `WjgProgressBar`, `WjgSectionHeader`, `WjgTabs`, `WjgEmptyState`, `WjgSwitch`, `WjgStatCard`).
- **Simplificación de Tarjetas (`WjgActionMenu`) & Acordeón Inferior (`ArchivedOrdersAccordion`):** En **POS Express** y **Cotizaciones**, las tarjetas priorizan máximo 2–3 botones primarios visibles (`Abonar` / `Entregar` / `Aprobar ➔ Taller` + `Enviar` con guardia de revisión) y agrupan las demás acciones en `WjgActionMenu` (`⋯ Más`, portal `#0b1329` con filas táctiles `>= 42px`); los pedidos entregados y pagados al 100%, junto con los cancelados o no aceptados, salen de la lista activa hacia el acordeón inferior `Entregados y Cancelados` y hacia su espejo en Finanzas (`ClosedOrdersArchiveTab`).

### Patrón Oficial de Alertas Visuales y Sombreados Semánticos (`alertSystem.ts`)
- **Sombreado Equilibrado por Severidad (`WjgAlertSurface` / `WjgAlertBanner` / `.wjg-alert-surface`):** Fondo glass tintado sutil (`8%–14%`), borde perimetral armónico, **barra lateral izquierda de `4px`** y resplandor suave según el estado:
  - `danger` (`#ef4444`): Insumo/resina/filamento/producto en `0` (**Agotado**), pago `$0` (**Sin Pago**) o vencido, tarea urgente/vencida, taller detenido.
  - `warning` (`#f59e0b`): Stock bajo (**Agotándose**: `<= 200g` resina/filamento, `<= 2` insumo/producto), **Abono Parcial**, tarea pendiente o prioridad alta / vence hoy.
  - `success` (`#10b981`): Stock saludable (**Disponible**), **Pagado 100%**, orden lista y pagada.
  - `success-soft` (`#10b981` atenuado, opacidad `0.86`): Tareas, entregas o fases **Completadas** sin ruido visual.
  - `info` (`#38bdf8`): En curso / producción activa / tránsito.
  - `purple` (`#8b5cf6`): Procesos técnicos especiales (Curado, Post-Proceso, Gestión).
  - `muted` (`#64748b`, opacidad `0.68`): Registros **Cancelados / Inactivos** en gris neutro atenuado (cero alertas rojas).
- **Escala Continua `0% → 100%` (`WjgProgressBar` + `resolveProgressScale`):** Interpolación RGB gradual de **Rojo (`#ef4444` en 0%) → Ámbar (`#f59e0b` en 50%) → Verde (`#10b981` en 100%)** para barras de avance de pago, nivel de stock en bodega, avance de tareas, solicitudes S.O.S, OTs y recaudo financiero.
- **Identidad Semántica en `WjgButton`:**
  - `quote`: Acción hero de negocio (**Generar Cotización** / **Agregar Pieza**).
  - `save`: Acción de confirmación de cambios (**Guardar Cambios**, diferenciada visualmente con tono esmeralda/ámbar según contexto).
  - `primary`, `secondary`, `cyan`, `whatsapp`, `danger`, `warning`, `ghost`: Resto de acciones con `minHeight` táctil `40px–48px`.
- **Targets Táctiles:** Controles primarios y segmentadores con altura mínima `42px–44px` en móvil (`.btn-sm` mínimo `40px` en escritorio y `42px` en móvil).
- **Envío Preliminar de Revisión Interna al Equipo (WA):** Desde `CotizadorCostSummary` (antes de agregar la pieza), el botón `Enviar Informe + PDF al Equipo (WA)` despacha por WhatsApp Gateway (a Germán, Juan, Wendy o Grupo Interno) el informe de texto paso a paso + enlace de edición directa (`?tab=cotizador&draft_review=...`) + PDF Preliminar Cliente y/o PDF Interno sellado `NO_ENVIAR_CLIENTE`.
- **Acciones siempre alcanzables:**
  - En **Cotizaciones**, el botón `Modificar` permanece habilitado en todos los estados (`Borrador`, `Enviada`, `Parcial`, `Aceptada`, `Facturada`).
  - En **POS Express**, toda venta muestra el botón `Abonar` (si tiene saldo) o `Cambiar Pago` (si ya está pagada) para corregir pagos o revertir estados de inmediato.
- **Modal de Corrección de Pagos (3 Estados):** Selector directo `Sin Pago ($0)` | `Abono Parcial` | `Pagado 100%`, monto libre acumulado sin bloqueo de múltiplos, selector de método (`Bre-B`, `Nequi`, `Efectivo`, `Transferencia`, `Tarjeta`) y alerta visual ámbar cuando la modificación reduce el abono y ajusta el ledger `abonos_pagos`.

### Regla Estricta para `<input type="number">` y `WjgNumberInput`
- **Prohibido** colocar atributos `step="500"`, `step="1000"` o `step="5000"` sobre montos financieros: provocan errores nativos HTML5 de validez modular al ingresar valores exactos (ej. `$80.000` con `min="1"` o `$78.500`).
- **Primitive Obligatoria (`WjgNumberInput`):** El **100% de la plataforma** (sin excepciones ni `<input type="number">` crudos fuera del primitivo) debe usar `src/components/ui/primitives/WjgNumberInput.tsx` con `step="any"` por defecto y `baseValue` en **marca de agua gris no intrusiva**:
  - **Marca de agua sin interferencia:** Cuando el valor coincide con `baseValue` (ej. `1` en cantidades, `0` en stock/montos/gramos, o bases técnicas como `1000`g / `1.4` merma), el campo se muestra vacío con `placeholder` gris para que al escribir cualquier dígito se reemplace limpiamente sin quedar `15`, `51` ni `05`.
  - **Edición inteligente:** Si el valor guardado difiere de `baseValue`, se muestra normal y se autoselecciona al enfocar (`selectOnFocus`); si el usuario borra el campo y sale (`onBlur`), se restaura `baseValue`.
  - **Validación `min`/`max` en `onBlur`:** Nunca recortar contra `min`/`max` en cada pulsación de tecla (`onChange`), permitiendo escribir cifras como `200` (`min={10}`) o `0.5` sin cortes intermedios.
  - **Rueda del mouse y spinners `▲/▼`:** Se bloquean cambios accidentales con la rueda del mouse (`disableWheel`) y al pulsar `ArrowUp`/`ArrowDown` o los spinners `▲/▼` sobre una marca de agua base se inicia el incremento desde `baseValue`.

### Patrones Cotizador 2.0 & Consumos Reales de Producción
- **Layout 2 Columnas Sticky (`.cotizador-two-col-layout` + `.cotizador-sticky-sidebar`):** En escritorio (`>= 1024px`), el formulario ocupa `60%` a la izquierda y el resumen financiero permanece visible (`position: sticky`) en `40%` a la derecha; en móvil apila en `1fr` acompañado por una barra flotante fija inferior (`.cotizador-mobile-sticky-bar`) con Costo, Utilidad Neta, Precio Unitario y botón Guardar/Agregar.
- **Píldoras por Apartado (`.section-subtotal-pill`):** Cada tarjeta del cotizador muestra en su cabecera su `Costo` interno y su `Cobro` al cliente en tiempo real, con números tabulares (`tabular-nums`).
- **Switch Dual `Margen Bruto` ⇄ `Markup` (`.modo-margen-switch`) & `🔒 USO INTERNO TALLER`:** Selector comparativo en el Cotizador y en las Cotizaciones para alternar fórmulas (`C / (1 - m)` vs `C × (1 + m)`) junto al panel de rentabilidad interna; ningún dato interno (`costo_total_taller`, `utilidad_neta_estimada`, `modo_margen`, `desglose_apartados`) se exporta a PDF ni WhatsApp del cliente.
- **Trazabilidad de Consumos Reales (`ModalConsumoRealOT`):** En Órdenes de Trabajo, pestañas dedicadas para **Taller / Impresión** y **Pintura / Acabados** comparan consumo estimado vs real, registran consumibles no contemplados (guantes, alcohol IPA, filtros, pinturas) y retroalimentan el banner `RealCostFeedbackBanner` en el cotizador.
- **Suite 3D PRO & Estudio Generador 3D (`ToolsHubView` + `Studio3DGeneratorsView` + `Suite3DProView`):** 7 generadores 3D nativos con descarga `.STL`/`.SVG` y envío directo al Cotizador (Llavero 3D, Litofanía 3D, Medallas 3D, Placas & Eventos, Imagen→SVG/STL, Código QR 3D, Cortador & Sello), más 5 calculadoras especializadas integradas con el catálogo del taller y directorio de `herramientas_links` sincronizado bidireccionalmente en Supabase.
- **Calendario Operativo, Google Meet & Alertas por Módulo:**
  - **Calendario (`CalendarOperationalView` + `CalendarTimeGrid` + `CalendarEventModal`):** Construido íntegramente con `src/components/ui` (`WjgSectionHeader`, `WjgStatCard`, `WjgModal`, `WjgConfirmModal`, `WjgSelect`, `WjgSwitch`), rejilla horaria real `07:00–20:00` en vistas Semana/Día, botón táctil `>= 44px` **Unirse a Google Meet** en móvil y escritorio, y filtros separados por dominio (`Reuniones`, `Ventas`, `Finanzas`, `Taller`, `Bodega`).
  - **Conexión Google Calendar (`GoogleCalendarConnectModal`):** Accesible desde la vista de Calendario y dentro del menú del operador (`header-operator-menu`, nunca como píldora flotante en `HeaderMinimal`).
  - **Alertas Contextuales Separadas (`ModuleAlertBar`):** Cada dominio muestra su propia barra contextual (`CotizacionesList`, `POSExpressView`, `CuentasCobroList`, `ProductosStockView`) sin agrupar alertas financieras o de ventas dentro del panel del Calendario, despachando recordatorios AM en Google Calendar + WhatsApp + Correo y cerrándose en espejo (`[RESUELTO ✅]`) al liquidar o aprobar la entidad.
- **Centro de Plantillas de Mensajería (WhatsApp + Correo HTML) & Salvaguarda de Saldo (`src/features/messagingTemplates/` + `PlantillasManagerView`):**
  - **Fuente Única Modular (`plantillas_mensajes` en Supabase + `StorageService`):** Gestiona las 30 plantillas oficiales del sistema (Clientes y Equipo Interno) y plantillas personalizadas creables/editables/eliminables por cualquier administrador (`Germán`, `Juan`, `Wendy`) con sincronización Realtime y trazabilidad `updated_by`.
  - **Canales Separados sin SMS:** Bloque independiente para WhatsApp (Markdown rico `*negrita*`, `_cursiva_`, emojis) y Correo HTML (`email_subject`, `email_badge`, `email_title`, `email_body`, `email_cta_label`, `accent_tone`), con inserción 1-toque de variables `{{...}}`, previsualización en vivo (datos de ejemplo o reales), prueba en vivo real y bitácora de auditoría (`registro_notificaciones`).
  - **Resolución Estricta Entrega vs. Pago & `WjgAlertBanner` Preventivo:** El motor diferencia automáticamente `entrega_pagada`, `entrega_con_saldo` y `entrega_sin_pago` (y los recibos POS equivalentes) y prohíbe disparos silenciosos al guardar; en `WjgMessageDispatcherModal` y `OTStatusTransitionModal`, todo despacho con `saldo_pendiente > 0` muestra un `WjgAlertBanner` (`tone="warning"`), permite cambiar plantilla vía `WjgSelect` y editar puntualmente sin sobreescribir la base.
- **Tablas Compactas Móviles Expandibles (`.wjg-mobile-table`) & Analítica BI Recharts Pro (`FinanceBiAnalyticsTab`):**
  - **Tablas Compactas en Celular (`<= 768px`):** En **Libro de Recaudos**, **Pedidos Cerrados (100%)** y tabla subyacente de **Analítica BI**, el formato móvil por defecto muestra una tabla fija de 3 columnas (`wjg-mobile-table`, filas táctiles `>= 48px`) con fila de totales fija en `<tfoot>` y expansión en acordeón (`wjg-mobile-detail-row`) para detalle completo y acciones rápidas (`Editar`, `Eliminar`, `Ver doc.`, `PDF`), más conmutador `.wjg-mobile-view-toggle` (`Tabla` / `Tarjetas`) y soporte dual Tema Oscuro y Tema Claro (`data-theme="light"`).
  - **Recharts Pro en BI (`FinanceBiAnalyticsTab`):** Gráficas adaptativas con gradientes SVG, etiquetas compactas (`<LabelList>`), línea de promedio (`<ReferenceLine>`), tooltip unificado con `% participación` + serie comparativa y modo dual Barras + Línea (`<ComposedChart>`, ej. *Ingresos vs Egresos*), empleando variables CSS (`var(--text-main)`, `var(--text-muted)`, `var(--bg-surface)`) para paridad total en Tema Claro y Oscuro.

- **Modal de Histórico de Modificaciones Contables (`ModalHistorialAbonos` + `abonos_pagos_historial`):** Botón `"Histórico de cambios"` en **Libro de Recaudos** (`AbonosLedgerTab`) y **Cobranzas** (`CuentasCobroList`) que abre un `WjgModal` consultando `CloudSyncService.fetchAbonosHistorial()`, con filtro por acción (`REVERSO`, `REEMPLAZO`, `AJUSTE`), comparativa `$anterior → $nuevo COP`, responsable, nota y snapshot expandible.
- **Regla Anti-Desborde Móvil en Grids (`WjgSelect` y `WjgNumberInput`):** Todo contenedor Grid con columnas `fr` que aloje `WjgSelect` o `WjgNumberInput` debe declarar `minmax(0, ...)` y `minWidth: 0` en los hijos; `.wjg-select-trigger-text` trunca con `width: 0; flex: 1 1 0%; text-overflow: ellipsis;` y `.dimensions-grid` usa `repeat(3, minmax(0, 1fr))` con badge unitario compacto (`mm`/`cm`).
- **Página Inicial Bento Hub (`src/features/homeHub/` + `TabType = 'inicio'`):**
  - Entrada por defecto al abrir o iniciar sesión (sin afectar deep-links `?tab=`, `?ot=`, `?cot=`, `?portal=cliente`, `?draft_review=`), con retorno desde el logo `WJGEEKS` (`HeaderMinimal`) y el botón `Inicio` (`BottomNavBar`).
  - **Estándar *Precision 3D Studio* (Taste Skill + Impeccable + Emil Motion + Scroll Craft seguro):** Hero compacto con 4 micro-métricas vivas clicables y buscador `WjgSearchInput`, barra sticky de filtro por Hub (`>= 42px`), bloque superior de **6 Accesos Rápidos** (`repeat(3, minmax(0, 1fr))` desktop / `2 cols` móvil) y **5 Hubs completos** con acceso en 1 toque a las **23 pestañas** (incluyendo **Seguimiento Comercial** `radar_comercial` y **Envíos Nacionales** `envios`).
  - **RBAC visible:** Las cajas sin permiso permanecen visibles en estado sereno (`.is-locked`, borde punteado, ícono `Lock`, `aria-disabled="true"`).
  - **Motion & Paridad Dual Tema:** Transiciones GPU-only (`160–240ms cubic-bezier(0.22, 1, 0.36, 1)`), hover protegido en `@media (hover: hover)`, revelado suave por sección con `IntersectionObserver`, soporte estricto a `prefers-reduced-motion` y contraste completo en `:root[data-theme="light"]` (incluyendo `BottomNavBar`).
- **Avance Olas Visuales Carbon Graphite Craft:**
  - **Ola 0–1:** Tokens duales + primitivas `src/components/ui` + Núcleo Comercial (`Inicio`, `Cotizador 3D`, `Cotizaciones`, `POS Express`).
  - **Ola 2 (2026-12-30):** Sincronización de `Inicio` a **23 pestañas** + migración de **Taller & Kanban** (`src/features/workshop/*`, `OTCard.tsx`, `.ot-badge`), **Bodega & Materiales** (`ProductosStockView.tsx`, `MaterialesCatalogoTab.tsx`, `MaterialModals.tsx`), **Calendario** (`src/components/calendar/*`), **Equipo & S.O.S** (`src/components/team/*`) y **Alertas** (`ModuleAlertBar.tsx` + envoltura responsiva móvil `390px` en `WjgAlertBanner.tsx`).

  - **Ola 3 + Endurecimiento Global Tema Claro (2026-12-30):** Contraste global WCAG AA/AAA en `:root[data-theme="light"]` (`--brand-cyan: #0369a1`, `--text-main/muted/subtle`, `alertSystem.ts`, `WjgStatCard.tsx`, `WjgEmptyState.tsx`, `WjgSwitch.tsx`, `processRadarHelper.ts`, `salesOwnership.ts`, `OwnerBadgeSelector.tsx`) + migración de **Cobranzas** (`CuentasCobroList.tsx`), **Finanzas & Cerrados** (`FinancialReportView.tsx`, `EgresosCashflowTab.tsx`, `ClosedOrdersArchiveTab.tsx`, `FinanceBiAnalyticsTab.tsx`), **Analítica Ejecutiva** (`ExecutiveDashboardTab.tsx`, `SalesAreaChart.tsx`, `HourlyActivityChart.tsx`), **Plan WJG** (`ProjectPlanView.tsx`) y QA visual de **Seguimiento Comercial** (`SeguimientoComercialView.tsx`) y **Envíos Nacionales** (`EnviosNacionalesView.tsx`). Verificado con `66/66` suites (`341/341` tests), `0` errores TS, build limpio y `@playwright/mcp` (`1440×900` y `390×844`, Claro + Oscuro, `0` errores consola, `0` overflow).
  - **Ola 4 (2026-12-30):** Migración a `WjgButton` y tokens dual-tema (`--bg-*`, `--text-*`, `--border-subtle`, `--wjg-tone-*`) en **Catálogos & Maquinaria** (`src/components/catalogos/*`, horómetro FEP/LCD/boquillas intacto), **Personal** (`src/components/personal/*`), **Marketing** (`src/components/marketing/*`, incluyendo tarjetas de difusión), **Plantillas** (`src/features/messagingTemplates/components/*`, `TemplateLivePreview.tsx` intacto), **Manual Gerencial** (`ManagerialManualView.tsx`, datos y HTML portable intactos), **Observabilidad** (`FrontendErrorMonitorPanel.tsx`), **Modales Operativos** (`DailyBriefingModal.tsx`, `BackupDriveModal.tsx`, `WhatsAppConnectModal.tsx` con fondo blanco QR intacto), **Herramientas 3D** (`ToolsHubView.tsx`, `Suite3DProView.tsx`, `SlicerInspectorView.tsx`, `Studio3DGeneratorsView.tsx` + fix de contraste Claro en 6 textos/acentos), **Visor STL** (`STLAnalyzer.tsx`, escena WebGL intacta), **Portal Cliente** (`CustomerTrackingView.tsx` + fix defensivo `.toLowerCase()` ante campos opcionales detectado en QA), **Auth** (`src/components/auth/*`, preservando `16px` y touch targets `>= 44px`) y `ErrorBoundary.tsx`. Solo 3 enlaces `<a>` externos conservan `.btn` (`ToolsHubView.tsx`, `DirectorioCatalogoTab.tsx`, `STLAnalyzer.tsx`). Verificado con `66/66` suites (`341/341` tests), `0` errores TS, `vite build` limpio y `@playwright/mcp` (`0` errores consola, `0` overflow en `1440×900` y `390×844`, Claro + Oscuro).
  - **Ola 5 — Cierre 100% Centralización, Bundle & A11y (2026-12-30):** Migración final de todos los `<button className="btn">` en subcomponentes del **Cotizador** (`src/features/cotizador/*`), **Modales Compartidos** (`ImageUploadField.tsx`, `ModalVisualizadorDocumento.tsx`, `ModalProduccionInterna.tsx`, `ModalRegistrarPago.tsx`, `ModalRegistrarDeudaManual.tsx`, `ModalConfirmarEliminarCobro.tsx`, `OTQuickFilters.tsx`, `LegalDocumentsModal.tsx`) y remanentes de `ProjectPlanView.tsx` / `POSNewSaleForm.tsx`, más creación del primitivo **`WjgLinkButton`** (`src/components/ui/primitives/WjgLinkButton.tsx`, reutilizando `WJG_BUTTON_VARIANT_CLASSES` / `WJG_BUTTON_SIZE_CLASSES`) y migración de los 9 enlaces `<a>`/`mailto:`/`wa.me` restantes → auditoría global en **`0` `<button className="btn">`, `0` `<a className="btn">`, `0` `<select>` nativos y `0` `<input type="number">` crudos**. **Optimización del bundle:** eliminación de imports muertos/barrels en `App.tsx` y `AppTabContent.tsx`, lazy-load de `StaffLoginModal`/`CambiarPinModal`/`ModalProduccionInterna` en `AppGlobalModals.tsx` y `manualChunks` sin ciclos en `vite.config.ts` (`index-*.js`: `824.23 kB` → **`318.02 kB`**, **`-61.4%`**, `0` advertencias > 600 kB). **WebGL:** limpieza completa de escena (`scene.traverse` + `dispose()` + remoción de canvas) en `Studio3DGeneratorsView.tsx`. **A11y + Barrido 24 pestañas + Móvil Extremo `360×780`:** fix de contraste WCAG en `.header-status-pill` (`HeaderMinimal.tsx`, `rgb(146, 64, 14)` en Tema Claro) y `aria-label` en botones `Subir Foto` de `ProductosStockView.tsx`. Verificado con `66/66` suites (`341/341` tests), `0` errores TS, `vite build` limpio y barrido `@playwright/mcp` en `1440×900`, `390×844` y **`360×780`** Claro + Oscuro (`0` errores consola, `0` overflow, `0` `ErrorBoundary`, `0` imágenes sin `alt`, `0` botones sin etiqueta).

---

## 5. Do's & Don'ts
- **DO:** Mantener paridad entre tecnologías (SLA y FDM con campo directo de minutos editable + desglose en vivo).
- **DO:** Conservar comentarios de procesos y feedback inmediato (toasts + indicadores visuales) durante la sincronización Supabase.
- **DON'T:** Usar colores de alto brillo fuera del 10% de acentos semánticos ni ocultar botones de corrección en registros ya cerrados/pagados.

