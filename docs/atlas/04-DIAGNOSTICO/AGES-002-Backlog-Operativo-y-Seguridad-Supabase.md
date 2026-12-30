---
id: "AGES-002"
titulo: "Backlog operativo y de seguridad pendiente en Supabase Auth"
tipo: atasco-gestion
severidad: media
estado: en-progreso
origen: manual
flujo_afectado: "[[Flujo-04-Finanzas-Cartera-y-Abonos]]"
modulo: "[[Modulo-Finanzas-Taller-y-Equipo]]"
archivos:
  - "PENDIENTES_Y_FUTURAS_VALIDACIONES.md"
  - "supabase/migrations/20261229_observability_and_view_security.sql"
  - "supabase/migrations/20261230_maquinas_horometro_y_mantenimiento.sql"
  - "src/services/printerHorometerService.ts"
  - "src/services/__tests__/printerHorometerService.test.ts"
  - "src/components/catalogos/MaquinariaCatalogoTab.tsx"
  - "src/components/catalogos/MaquinaModal.tsx"
impacto_usuario: "Pendientes administrativos de datos legales para ingreso manual en Configuración y protección de contraseñas filtradas diferida al plan Pro de Supabase."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-gestion
---

# AGES-002 — Backlog operativo y de seguridad en Supabase

## Avance verificado
- [x] **2026-12-29:** Corregido Security Advisor `ERROR`: `public.vista_balance_taller` cambiada a `security_invoker = true` (`get_advisors(type: "security")` sin errores `ERROR`).
- [x] **2026-12-29:** Depurados los **5 clientes huérfanos** sin datos de contacto (verificados con `0` cotizaciones, OTs, cuentas, abonos y ventas POS; `clientes_vacios = 0`).
- [x] **2026-12-29:** Verificados **0 abonos duplicados** del mismo día/hora en `public.abonos_pagos`.
- [x] **2026-12-30:** Implementado **Horómetro de Impresoras y vida útil de componentes (FEP / LCD / boquillas / PEI)** con migración `20261230_maquinas_horometro_y_mantenimiento.sql`, `printerHorometerService.ts`, registro automático desde Taller al salir de impresión, alertas preventivas ≥80% / ≥95%, ajuste manual `+1h`/`+5h` y reinicio por componente en Maquinaria.
- [x] **2026-12-30:** Facturación electrónica DIAN separada en hallazgo independiente: [[AGES-003-Facturacion-Electronica-DIAN]].

## Ítems diferidos por decisión del usuario (2026-12-30)
- [ ] Ingresar manualmente en **Configuración** los datos legales (`nit_cc` = cédula de Juan y `direccion_notificaciones`); `sitio_web` no aplica por ahora.
- [ ] Activar *Leaked Password Protection* en el Dashboard de Supabase Auth (diferido mientras el proyecto continúe en el plan **Free** de Supabase).

## Criterio de verificación
- Todos los ítems de seguridad y depuración marcados como resueltos y verificados en Supabase.
