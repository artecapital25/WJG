---
titulo: "Flujo 04 — Finanzas, Cartera y Abonos"
tipo_nota: flujo
rol: finanzas
salud: atencion
friccion: media
rutas_principales:
  - "Tab Cuentas de Cobro"
  - "Tab Reportes / BI"
actualizado: 2026-12-30
tags:
  - atlas/flujo
---

# Flujo 04 — Finanzas, Cartera y Abonos

## Resumen
Centraliza el seguimiento de cuentas de cobro, abonos y saldos (`Nequi`, `Bre-B`, `Efectivo`), conciliación de ingresos vs egresos, analítica BI interactiva con `Recharts` (`isAnimationActive={false}` para render instantáneo en dashboard) y comprobantes de pago. Migrado al tema dual Carbon Graphite Craft WCAG AA/AAA con enlaces unificados mediante `WjgLinkButton` (Olas 3 y 5).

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
- [[AUX-001-Cobro-Sin-Pasarela-Automatica-Ni-Guias-Envio]] — *(En progreso)* Envíos Nacionales + rótulo PDF A6 y Seguimiento Comercial ya activos; pasarela automática Wompi/Bold/PSE diferida.
- [[AGES-002-Backlog-Operativo-y-Seguridad-Supabase]] — *(En progreso)* Verificados `0` abonos duplicados, depurados `5` clientes huérfanos y `vista_balance_taller` corregida a `security_invoker = true`; pendientes datos legales manuales y *Leaked Password Protection* en plan Pro.
- [[AGES-003-Facturacion-Electronica-DIAN]] — *(Detectado)* Integración futura con proveedor tecnológico autorizado ante la DIAN.
