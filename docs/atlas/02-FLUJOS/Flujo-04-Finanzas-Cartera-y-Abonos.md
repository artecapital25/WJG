---
titulo: "Flujo 04 — Finanzas, Cartera y Abonos"
tipo_nota: flujo
rol: finanzas
salud: atencion
friccion: media
rutas_principales:
  - "Tab Cuentas de Cobro"
  - "Tab Reportes / BI"
actualizado: 2026-12-23
tags:
  - atlas/flujo
---

# Flujo 04 — Finanzas, Cartera y Abonos

## Resumen
Centraliza el seguimiento de cuentas de cobro, abonos y saldos (`Nequi`, `Bre-B`, `Efectivo`), conciliación de ingresos vs egresos, analítica BI interactiva con `Recharts` y comprobantes de pago.

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Venta POS o Cotización aprobada"] --> B["CuentasCobroList.tsx"]
    B --> C["Registro abono manual + comprobante"]
    C --> D["paymentProofStorageService.ts + AbonosLedgerTab.tsx"]
    D --> E["financeReconciliationHelper.ts"]
    E --> F["FinancialReportView.tsx (Recharts BI)"]
    F --> G["Desbloqueo Taller / Archivo pedido 100%"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Motor | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Cartera y cuentas | `src/components/cuentasCobro/CuentasCobroList.tsx` | `cloudSyncService.ts` | `cuentas_cobro` |
| 2 | Libro unificado de abonos | `src/components/reports/AbonosLedgerTab.tsx` | `paymentProofStorageService.ts` | `abonos_pagos` |
| 3 | Conciliación y BI | `src/components/reports/FinancialReportView.tsx` | `financeReconciliationHelper.ts`, `financeAnalyticsHelper.ts` | `vista_balance_taller` |
| 4 | Recibos PDF | `src/services/pdfService.ts` | `jsPDF` | — |

## Riesgos y hallazgos vinculados
- [[AUX-001-Cobro-Sin-Pasarela-Automatica-Ni-Guias-Envio]] — Conciliación manual por falta de pasarela Wompi/Bold/PSE.
- [[AGES-002-Backlog-Operativo-y-Seguridad-Supabase]] — Existen 2 abonos duplicados históricos pendientes de depuración.
