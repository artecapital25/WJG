---
titulo: "Observabilidad y Producción — WJGeeks 3D (WJG)"
tipo_nota: produccion
entorno: produccion
actualizado: 2026-12-23
tags:
  - atlas/produccion
---

# Observabilidad y Producción — WJGeeks 3D (WJG)

## Arquitectura desplegada
- **Frontend SPA:** Vercel (`vercel.json`, headers HSTS/X-Frame-Options/CSP con `connect-src` hacia Supabase, Render Gateway y Google Apps Script).
- **WhatsApp Gateway:** Render (`render.yaml`, servicio `wjgeeks-whatsapp-gateway`, `https://wjg.onrender.com/health`, `plan: free` ⚠️ — ver [[ERR-001-WhatsApp-Gateway-En-Render-Plan-Free]]).
- **Backend / Realtime / Crons:** Supabase (20 migraciones, 11 Edge Functions, sesión Baileys en `whatsapp_baileys_sessions`, Cron Radar 7:00 AM Colombia).
- **Backups:** `npm run backup` (`scripts/backup_to_drive.cjs`).
- **Logs actuales:** `pino` en gateway Node. *(Sin Sentry en SPA — ver [[AGES-001-Sin-Monitoreo-Errores-Frontend-Tipo-Sentry]])*

## Playbook ante incidentes
1. **WhatsApp desconectado:** probar `https://wjg.onrender.com/health`, revisar indicador en `HeaderMinimal.tsx` y usar reconexión QR (`WhatsAppConnectModal.tsx`); si persiste, validar `whatsapp_baileys_sessions` en Supabase.
2. **Error de sincronización:** revisar consola del navegador, estado de red y políticas RLS en Supabase.
3. **Respaldo de emergencia:** ejecutar `npm run backup`.
4. Registrar el hallazgo en `04-DIAGNOSTICO/` y correr `node D:\AtlasMaster\kit\atlas-sync.mjs`.
