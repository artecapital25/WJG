---
titulo: "Módulo Finanzas, Taller y Equipo"
tipo_nota: modulo
capa: dominio
riesgo: medio
estado: activo
archivos_clave:
  - "src/components/cuentasCobro/CuentasCobroList.tsx"
  - "src/components/reports/FinancialReportView.tsx"
  - "src/components/reports/AbonosLedgerTab.tsx"
  - "src/components/team/TeamTasksView.tsx"
  - "src/components/calendar/CalendarOperationalView.tsx"
  - "src/features/envios/components/EnviosNacionalesView.tsx"
  - "src/features/seguimientoComercial/components/SeguimientoComercialView.tsx"
  - "src/services/pdfService.ts"
  - "src/services/operationalRulesService.ts"
lineas_aprox: 11800
actualizado: 2026-12-30
tags:
  - atlas/modulo
---

# Módulo Finanzas, Taller y Equipo

## Responsabilidad
Integra cartera (`CuentasCobroList`), analítica financiera (`FinancialReportView`), libro de recaudos (`AbonosLedgerTab`), Kanban de taller (`src/features/workshop/`), **Envíos Nacionales y rótulo PDF A6 frágil** (`src/features/envios/`), **Seguimiento Comercial Unificado Cotizaciones + POS** (`src/features/seguimientoComercial/`), calendario con limpieza de alertas, tarifario, tareas de equipo, reglas operativas y generación de PDFs.

## Archivos clave
- `src/components/cuentasCobro/CuentasCobroList.tsx` — **2,163 líneas**.
- `src/components/reports/FinancialReportView.tsx` — **2,070 líneas**.
- `src/components/team/TeamTasksView.tsx` — **1,823 líneas**.
- `src/services/pdfService.ts` — **1,605 líneas**.
- `src/components/reports/AbonosLedgerTab.tsx` — **1,596 líneas**.
- `src/features/envios/` — `EnviosNacionalesView.tsx`, `enviosService.ts`, `rotuloFragilPdfService.ts`.
- `src/features/seguimientoComercial/` — `SeguimientoComercialView.tsx`, `seguimientoComercialHelper.ts`.
- `src/components/calendar/CalendarOperationalView.tsx` — limpieza masiva de alertas acumuladas (`alert_key`).
- `src/services/operationalRulesService.ts`, `operationalAlertsService.ts`, `src/utils/financeReconciliationHelper.ts`.

## Hallazgos asociados
- [[AUX-001-Cobro-Sin-Pasarela-Automatica-Ni-Guias-Envio]] — *(En progreso: Envíos implementado; pasarela Wompi/Bold/PSE pendiente)*
- [[AGES-002-Backlog-Operativo-y-Seguridad-Supabase]] — *(En progreso: horómetro implementado; datos legales manuales y Leaked Password Protection diferidos)*
- [[AGES-003-Facturacion-Electronica-DIAN]] — *(Detectado / separado de `AGES-002`)*
