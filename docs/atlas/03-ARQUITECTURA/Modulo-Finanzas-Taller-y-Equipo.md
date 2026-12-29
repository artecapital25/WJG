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
  - "src/services/pdfService.ts"
  - "src/services/operationalRulesService.ts"
lineas_aprox: 10500
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo Finanzas, Taller y Equipo

## Responsabilidad
Integra cartera (`CuentasCobroList`), analítica financiera (`FinancialReportView`), libro de recaudos (`AbonosLedgerTab`), Kanban de taller (`src/features/workshop/`), tarifario, tareas de equipo, reglas operativas y generación de PDFs.

## Archivos clave
- `src/components/cuentasCobro/CuentasCobroList.tsx` — **2,163 líneas**.
- `src/components/reports/FinancialReportView.tsx` — **2,070 líneas**.
- `src/components/team/TeamTasksView.tsx` — **1,823 líneas**.
- `src/services/pdfService.ts` — **1,605 líneas**.
- `src/components/reports/AbonosLedgerTab.tsx` — **1,596 líneas**.
- `src/services/operationalRulesService.ts`, `operationalAlertsService.ts`, `src/utils/financeReconciliationHelper.ts`.

## Hallazgos asociados
- [[AUX-001-Cobro-Sin-Pasarela-Automatica-Ni-Guias-Envio]]
- [[AGES-002-Backlog-Operativo-y-Seguridad-Supabase]]
