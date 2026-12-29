---
id: "AGES-001"
titulo: "Sin monitoreo centralizado de errores en frontend SPA (tipo Sentry)"
tipo: atasco-gestion
severidad: alta
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Taller-Produccion-7-Fases]]"
modulo: "[[Modulo-Core-App-y-Navegacion]]"
archivos:
  - "package.json"
  - "src/components/ui/ErrorBoundary.tsx"
impacto_usuario: "Con 288 archivos y uso diario en taller/POS, los errores de sincronización o UI en producción no generan alertas automáticas."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-gestion
---

# AGES-001 — Sin monitoreo centralizado de errores en frontend

> [!important] Brecha frente a `limpieza-rr-v2`
> `package.json` incluye `pino` (logs en el gateway WhatsApp), pero no cuenta con Sentry ni otro tracker de excepciones para la aplicación React/Vite de 288 archivos.

## Solución propuesta
1. Integrar `@sentry/react` (conectado a `src/components/ui/ErrorBoundary.tsx` y capturando errores de `cloudSyncService.ts`).
2. Configurar alertas de fallos repetidos en `sync` o `POS`.

## Criterio de verificación
- Una excepción controlada en `ErrorBoundary` llega con contexto (módulo/rol, sin PII) al panel de observabilidad.
