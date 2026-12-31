---
titulo: "Flujo 02 — Taller y Producción (7 Fases)"
tipo_nota: flujo
rol: taller
salud: saludable
friccion: baja
rutas_principales:
  - "Tab Taller (src/features/workshop/)"
actualizado: 2026-12-30
tags:
  - atlas/flujo
---

# Flujo 02 — Taller y Producción (7 Fases)

## Resumen
Gestiona el ciclo operativo de manufactura aditiva desde que se valida la regla de oro de anticipo ≥ 50% hasta el empaque y despacho final. Las órdenes pasan por un Kanban de 7 fases con seguimiento de tareas de equipo y verificación de saldo `$0` antes de entregar.

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Orden creada: PENDIENTE_ANTICIPO"] --> B{"Anticipo >= 50%?"}
    B -->|"No"| A
    B -->|"Sí"| C["operationalRulesService.ts libera a Kanban"]
    C --> D["Pipeline 7 fases (Preparación -> Impresión -> Curado -> Pintura -> Empaque)"]
    D --> E["TeamTasksView + useTareaAvances"]
    E --> F{"Saldo == $0?"}
    F -->|"No"| G["Alerta cobro en Finanzas (Flujo 04)"]
    F -->|"Sí"| H["Cierre OT y notificación WhatsApp (Flujo 05)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Motor | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Validación regla 50% | `src/services/operationalRulesService.ts` | `operationalAlertsService.ts` | `ordenes_trabajo`, `abonos_pagos` |
| 2 | Kanban y avances | `src/features/workshop/index.tsx` | `src/hooks/useTareaAvances.ts` | `ordenes_trabajo`, `tareas_equipo` |
| 3 | Gestión operadores | `src/components/team/TeamTasksView.tsx` | `useUsuariosTaller.ts` | `usuarios_taller`, `bitacora_taller` |
| 4 | Cierre y despacho | `src/utils/orderClosureHelper.ts` | `messagingHubService.ts` | `ordenes_trabajo` |

## Riesgos y hallazgos vinculados
- [[AGES-001-Sin-Monitoreo-Errores-Frontend-Tipo-Sentry]] — *(Resuelto 2026-12-29)* Monitoreo frontend centralizado sin PII en `public.frontend_error_logs` conectado a `ErrorBoundary`, errores globales y cola `outbox`.
- [[ERR-002-Descuentos-Inventario-POS-Desactivados-En-Validacion]] — *(Resuelto 2026-12-30)* Descuento de material activo desde fase `Imprimiendo` y conservación si una OT se cancela estando en producción.

## Mejoras operativas recientes (dic-2026)
- **Horómetro automático FEP / LCD / boquillas:** acumulación de horas al salir de impresión (`src/services/printerHorometerService.ts`) con alertas preventivas ≥80% / ≥95% en Maquinaria.
- **Portal cliente (`CustomerTrackingView.tsx`):** migrado a tema dual Carbon Graphite Craft con fix defensivo `.toLowerCase()` ante búsquedas vacías o campos `undefined` (detectado por Playwright).
