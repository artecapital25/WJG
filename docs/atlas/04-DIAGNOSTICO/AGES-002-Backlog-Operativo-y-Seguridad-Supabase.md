---
id: "AGES-002"
titulo: "Backlog operativo y de seguridad pendiente en Supabase Auth"
tipo: atasco-gestion
severidad: media
estado: detectado
origen: manual
flujo_afectado: "[[Flujo-04-Finanzas-Cartera-y-Abonos]]"
modulo: "[[Modulo-Finanzas-Taller-y-Equipo]]"
archivos:
  - "PENDIENTES_Y_FUTURAS_VALIDACIONES.md"
impacto_usuario: "Pendientes administrativos de datos legales, higiene de base de datos histórica y protección de contraseñas filtradas en Auth."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-gestion
---

# AGES-002 — Backlog operativo y de seguridad en Supabase

## Ítems pendientes (de `PENDIENTES_Y_FUTURAS_VALIDACIONES.md`)
- [ ] Activar *Leaked Password Protection* en Supabase Auth.
- [ ] Depurar los 2 abonos duplicados históricos y 5 clientes vacíos.
- [ ] Completar `nit_cc`, `direccion_notificaciones` y `sitio_web` en Configuración.
- [ ] Horómetro de impresoras / mantenimiento preventivo (FEP, LCD, boquillas) y facturación DIAN.

## Criterio de verificación
- Todos los ítems de seguridad y depuración marcados como resueltos y verificados en Supabase.
