import { supabase, isSupabaseConfigured } from '../supabaseClient';
import type {
  NotificacionAuditRecord
} from '../../types';
import { captureFrontendError } from '../errorMonitoringService';
import {
  type CloudSyncContext,
  type OutboxSyncTask,
  OUTBOX_STORAGE_KEY,
  CLIENT_INSTANCE_ID,
  lastOrderSaveErrorMap,
  isPermanentDbError,
  emitOutboxUpdated,
  getActiveActorName,
  setActiveActorName
} from './syncShared';

let activeRealtimeChannel: any = null;

export const syncCoreMethods = {
  isAvailable: () => isSupabaseConfigured && supabase !== null,

  setActiveActor(this: CloudSyncContext, name?: string): void {
    setActiveActorName(name);
  },

  broadcastChange(this: CloudSyncContext, entity: string, action: string = 'upsert'): void {
    try {
      if (!activeRealtimeChannel) return;
      activeRealtimeChannel.send({
        type: 'broadcast',
        event: 'wjg_entity_changed',
        payload: {
          entity,
          action,
          actor: getActiveActorName(),
          senderId: CLIENT_INSTANCE_ID,
          ts: Date.now()
        }
      });
    } catch (_) {}
  },

  // --- GESTIÓN DE COLA OUTBOX Y RESILIENCIA OFFLINE ---
  getOutboxQueue(this: CloudSyncContext): OutboxSyncTask[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const data = localStorage.getItem(OUTBOX_STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn('Error reading outbox queue:', e);
      return [];
    }
  },

  enqueueOutboxTask(this: CloudSyncContext, task: Omit<OutboxSyncTask, 'id' | 'created_at' | 'retries'>): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const queue = this.getOutboxQueue();
      // Prevenir duplicados de la misma entidad
      const filtered = queue.filter(item => {
        if (item.type !== task.type) return true;
        if (task.type === 'cotizacion') return item.payload?.numero_cot !== task.payload?.numero_cot;
        if (task.type === 'venta_express') return item.payload?.id !== task.payload?.id;
        if (task.type === 'orden') return item.payload?.numero_ot !== task.payload?.numero_ot;
        if (task.type === 'cuenta') return item.payload?.id !== task.payload?.id;
        if (task.type === 'abono') {
          const itemKey = item.payload?.orden_trabajo_id || item.payload?.numero_ot || item.payload?.pos_venta_id || item.payload?.cotizacion_id || item.payload?.cuenta_cobro_id || '';
          const taskKey = task.payload?.orden_trabajo_id || task.payload?.numero_ot || task.payload?.pos_venta_id || task.payload?.cotizacion_id || task.payload?.cuenta_cobro_id || '';
          return !(itemKey && taskKey && itemKey === taskKey);
        }
        return true;
      });

      const newTask: OutboxSyncTask = {
        ...task,
        id: `outbox-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: Date.now(),
        retries: 0
      };

      filtered.push(newTask);
      localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(filtered));
      emitOutboxUpdated(filtered.length);
    } catch (e) {
      console.warn('Error enqueuing outbox task:', e);
    }
  },

  dequeueOutboxTask(this: CloudSyncContext, id: string): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const queue = this.getOutboxQueue();
      const updated = queue.filter(item => item.id !== id);
      localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(updated));
      emitOutboxUpdated(updated.length);
    } catch (e) {
      console.warn('Error dequeuing outbox task:', e);
    }
  },

  clearOutboxQueue(this: CloudSyncContext): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.removeItem(OUTBOX_STORAGE_KEY);
      emitOutboxUpdated(0);
    } catch (e) {
      console.warn('Error clearing outbox queue:', e);
    }
  },

  async flushOutboxQueue(this: CloudSyncContext): Promise<{ synced: number; remaining: number; discarded?: number }> {
    if (!this.isAvailable()) return { synced: 0, remaining: this.getOutboxQueue().length, discarded: 0 };
    const queue = this.getOutboxQueue();
    if (queue.length === 0) return { synced: 0, remaining: 0, discarded: 0 };

    let synced = 0;
    let discarded = 0;
    const discardedDetails: Array<{ type: string; ref: string; reason: string }> = [];

    for (const task of queue) {
      try {
        let success = false;
        let permanentErrMsg: string | null = null;
        let transientErrMsg: string | null = null;

        if (task.type === 'cotizacion') {
          success = await this.saveCotizacion(task.payload, true);
          if (!success) transientErrMsg = 'Error sincronizando cotización';
        } else if (task.type === 'venta_express') {
          const res = await this.saveVentaExpress(task.payload, true);
          success = Boolean(res.success);
          if (!success && res.error) {
            if (isPermanentDbError(res.error)) {
              permanentErrMsg = res.error;
            } else {
              transientErrMsg = res.error;
            }
          }
        } else if (task.type === 'orden') {
          const otKey = task.payload?.numero_ot || task.payload?.id || '';
          if (otKey) lastOrderSaveErrorMap.delete(otKey);
          success = await this.saveOrdenTrabajo(task.payload, true);
          if (!success && otKey) {
            const errInfo = lastOrderSaveErrorMap.get(otKey);
            if (errInfo?.isBusinessError) {
              permanentErrMsg = errInfo.error;
            } else if (errInfo?.error) {
              transientErrMsg = errInfo.error;
            }
          }
        } else if (task.type === 'cuenta') {
          success = await this.saveCuentaCobro(task.payload, true);
          if (!success) transientErrMsg = 'Error sincronizando cuenta de cobro';
        } else if (task.type === 'abono') {
          const resAbono = await this.reconciliarPagoEnLedger(task.payload, true);
          success = Boolean(resAbono.success);
          if (!success && resAbono.error) {
            if (resAbono.isBusinessError) {
              permanentErrMsg = resAbono.error;
            } else {
              transientErrMsg = resAbono.error;
            }
          }
        }

        if (success) {
          this.dequeueOutboxTask(task.id);
          synced++;
        } else if (permanentErrMsg) {
          const refLabel =
            task.payload?.numero_ot ||
            task.payload?.numero_cot ||
            task.payload?.numero_venta ||
            task.payload?.numero_cc ||
            task.id;
          this.dequeueOutboxTask(task.id);
          discarded++;
          discardedDetails.push({ type: task.type, ref: refLabel, reason: permanentErrMsg });
          void captureFrontendError({
            source: task.type === 'venta_express' ? 'pos' : 'cloud_sync',
            severity: 'error',
            module: task.type,
            error: permanentErrMsg,
            metadata: { taskType: task.type, discarded: true }
          });
        } else if (typeof localStorage !== 'undefined') {
          // Nunca descartar errores transitorios de red o timeout; conservar en cola con último error
          const nextRetries = (task.retries || 0) + 1;
          const curQueue = this.getOutboxQueue();
          const bumped = curQueue.map(it =>
            it.id === task.id
              ? { ...it, retries: (it.retries || 0) + 1, lastError: transientErrMsg || task.lastError || 'Pendiente de conexión estable' }
              : it
          );
          localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(bumped));
          if (nextRetries >= 3 && nextRetries % 3 === 0) {
            void captureFrontendError({
              source: task.type === 'venta_express' ? 'pos' : 'cloud_sync',
              severity: 'warning',
              module: task.type,
              error: transientErrMsg || 'Fallo repetido de sincronización',
              metadata: { taskType: task.type, retries: nextRetries }
            });
          }
        }
      } catch (e: any) {
        console.warn(`Error flushing outbox task ${task.id}:`, e);
        if (isPermanentDbError(e)) {
          this.dequeueOutboxTask(task.id);
          discarded++;
          discardedDetails.push({
            type: task.type,
            ref: task.payload?.numero_ot || task.payload?.numero_cot || task.payload?.numero_venta || task.id,
            reason: e?.message || 'Error permanente de base de datos'
          });
          void captureFrontendError({
            source: task.type === 'venta_express' ? 'pos' : 'cloud_sync',
            severity: 'error',
            module: task.type,
            error: e,
            metadata: { taskType: task.type, discarded: true }
          });
        } else if (typeof localStorage !== 'undefined') {
          const nextRetries = (task.retries || 0) + 1;
          const curQueue = this.getOutboxQueue();
          const bumped = curQueue.map(it =>
            it.id === task.id
              ? { ...it, retries: (it.retries || 0) + 1, lastError: e?.message || it.lastError }
              : it
          );
          localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(bumped));
          if (nextRetries >= 3 && nextRetries % 3 === 0) {
            void captureFrontendError({
              source: task.type === 'venta_express' ? 'pos' : 'cloud_sync',
              severity: 'warning',
              module: task.type,
              error: e,
              metadata: { taskType: task.type, retries: nextRetries }
            });
          }
        }
      }
    }

    const remaining = this.getOutboxQueue().length;
    emitOutboxUpdated(remaining);

    if (synced > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('wjg:outbox-flushed', { detail: { synced } }));
    }
    if (discarded > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('wjg:outbox-discarded', { detail: { discarded, details: discardedDetails } })
      );
    }

    return { synced, remaining, discarded };
  },

  initReconnectionListener(this: CloudSyncContext, onSyncedCallback?: () => void): () => void {
    if (typeof window === 'undefined') return () => {};

    const handleOnline = async () => {
      console.log('🌐 Conexión detectada. Vaciando cola outbox hacia Supabase...');
      const conn = await this.checkConnection();
      if (conn.ok) {
        const result = await this.flushOutboxQueue();
        if (result.synced > 0) {
          if (onSyncedCallback) onSyncedCallback();
          window.dispatchEvent(new CustomEvent('wjg:cloud-sync-online', { detail: result }));
        }
      }
    };

    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  },

  // 1. Probar conexión en vivo
  async checkConnection(this: CloudSyncContext): Promise<{ ok: boolean; message: string }> {
    if (!this.isAvailable()) {
      return { ok: false, message: 'Faltan las credenciales VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el entorno' };
    }
    try {
      const { error } = await supabase!.from('configuracion_taller').select('id').limit(1);
      if (error) throw error;
      return { ok: true, message: 'Conexión activa con la base de datos Supabase en la nube.' };
    } catch (e: any) {
      return { ok: false, message: `Error de conexión: ${e.message || e}` };
    }
  },

  // 22. Escucha en tiempo real para sincronización entre dispositivos móviles y PCs (Postgres Changes + Broadcast + Reconexión con canal nuevo)
  subscribeRealtime(
    this: CloudSyncContext,
    onCotizacionChange: () => void, 
    onOTChange: () => void, 
    onCuentaChange: () => void,
    onVentaExpressChange?: () => void,
    onTareaChange?: () => void,
    onSolicitudChange?: () => void,
    onPaymentChange?: () => void,
    onStockChange?: () => void,
    onMaquinaChange?: () => void,
    onCatalogChange?: () => void,
    onClientesChange?: () => void,
    onBacklogChange?: () => void,
    onConsumosRealesChange?: () => void,
    onHerramientasChange?: () => void,
    onCalendarEventsChange?: () => void,
    onPlantillasChange?: () => void,
    options?: {
      onStatusChange?: (status: 'live' | 'reconnecting' | 'offline') => void;
      onRemoteActivity?: (info: { entity: string; actor?: string; action?: string }) => void;
      onFinanceLedgerChange?: () => void;
    }
  ) {
    if (!this.isAvailable()) {
      options?.onStatusChange?.('offline');
      return null;
    }

    // Debounce por entidad (600ms) para propagación ágil evitando tormentas de refetch al guardar lotes o ítems
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const triggerDebounced = (key: string, fn?: () => void) => {
      if (!fn) return;
      const prevTimer = timers.get(key);
      if (prevTimer) clearTimeout(prevTimer);
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          fn();
        }, 600)
      );
    };

    const emitLedgerRefresh = () => {
      triggerDebounced('ledger_refresh', () => {
        options?.onFinanceLedgerChange?.();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('wjg:ledger-updated', { detail: { source: 'realtime' } }));
        }
      });
    };

    let reconnectAttempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let isManuallyUnsubscribed = false;
    let currentChannel: any = null;

    const cleanupChannelInstance = (ch: any) => {
      if (!ch) return;
      try {
        supabase!.removeChannel(ch);
      } catch {
        try {
          ch.unsubscribe?.();
        } catch {}
      }
    };

    const scheduleReconnect = () => {
      if (isManuallyUnsubscribed || reconnectTimer) return;
      options?.onStatusChange?.('reconnecting');
      const delay = Math.min(20000, Math.round(1500 * Math.pow(2, reconnectAttempt)));
      reconnectAttempt += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!isManuallyUnsubscribed) {
          buildAndSubscribeChannel();
        }
      }, delay);
    };

    const buildAndSubscribeChannel = () => {
      if (isManuallyUnsubscribed) return;

      // Limpiar cualquier canal previo con el mismo topic o instancia anterior
      try {
        const existing = supabase!.getChannels().find(c => c.topic === 'realtime:wjgeeks_live_sync');
        if (existing) supabase!.removeChannel(existing);
      } catch {}
      if (currentChannel) {
        cleanupChannelInstance(currentChannel);
        currentChannel = null;
      }

      const ch = supabase!.channel('wjgeeks_live_sync', {
        config: { broadcast: { self: false } }
      })
        .on('broadcast', { event: 'wjg_entity_changed' }, (msg: any) => {
          const payload = msg?.payload;
          if (!payload || payload.senderId === CLIENT_INSTANCE_ID) return;
          const entity = String(payload.entity || '');
          const actor = payload.actor ? String(payload.actor) : undefined;
          const action = payload.action ? String(payload.action) : undefined;

          if (entity === 'cotizacion') {
            triggerDebounced('cotizacion', onCotizacionChange);
            emitLedgerRefresh();
          } else if (entity === 'orden') {
            triggerDebounced('orden', onOTChange);
            triggerDebounced('cuenta', onCuentaChange);
            emitLedgerRefresh();
          } else if (entity === 'cuenta') {
            triggerDebounced('cuenta', onCuentaChange);
            emitLedgerRefresh();
          } else if (entity === 'venta_express') {
            triggerDebounced('venta_express', onVentaExpressChange);
            emitLedgerRefresh();
          } else if (entity === 'payment' || entity === 'egreso' || entity === 'bi_chart') {
            triggerDebounced('payment', onPaymentChange);
            emitLedgerRefresh();
          } else if (entity === 'stock') {
            triggerDebounced('stock', onStockChange);
          } else if (entity === 'cliente') {
            triggerDebounced('cliente', onClientesChange);
            triggerDebounced('catalogo', onCatalogChange);
          } else if (entity === 'consumo_real') {
            triggerDebounced('consumo_real', onConsumosRealesChange);
            emitLedgerRefresh();
          } else if (entity === 'herramienta') {
            triggerDebounced('herramienta', onHerramientasChange);
          } else if (entity === 'calendar_event') {
            triggerDebounced('calendar_event', onCalendarEventsChange);
          } else if (entity === 'plantilla_mensaje') {
            triggerDebounced('plantilla_mensaje', onPlantillasChange);
          } else if (entity === 'tarea') {
            triggerDebounced('tarea', onTareaChange);
          } else if (entity === 'solicitud') {
            triggerDebounced('solicitud', onSolicitudChange);
          } else if (
            entity === 'personal' ||
            entity === 'catalogo' ||
            entity === 'maquina' ||
            entity === 'insumo' ||
            entity === 'resina' ||
            entity === 'filamento' ||
            entity === 'produccion_interna' ||
            entity === 'proveedor' ||
            entity === 'tarifa' ||
            entity === 'configuracion'
          ) {
            if (entity === 'maquina') triggerDebounced('maquina', onMaquinaChange);
            triggerDebounced('catalogo', onCatalogChange);
          }

          options?.onRemoteActivity?.({ entity, actor, action });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cotizaciones' }, (p: any) => {
          triggerDebounced('cotizacion', onCotizacionChange);
          emitLedgerRefresh();
          options?.onRemoteActivity?.({ entity: 'cotizacion', action: p?.eventType });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ordenes_trabajo' }, (p: any) => {
          triggerDebounced('orden', onOTChange);
          triggerDebounced('cuenta', onCuentaChange);
          emitLedgerRefresh();
          options?.onRemoteActivity?.({ entity: 'orden', action: p?.eventType });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'abonos_pagos' }, (p: any) => {
          triggerDebounced('orden', onOTChange);
          triggerDebounced('cuenta', onCuentaChange);
          triggerDebounced('payment', onPaymentChange);
          emitLedgerRefresh();
          options?.onRemoteActivity?.({ entity: 'payment', action: p?.eventType });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'egresos_taller' }, () => {
          emitLedgerRefresh();
          options?.onRemoteActivity?.({ entity: 'egreso' });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ventas_express' }, (p: any) => {
          triggerDebounced('venta_express', onVentaExpressChange);
          emitLedgerRefresh();
          options?.onRemoteActivity?.({ entity: 'venta_express', action: p?.eventType });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tareas_equipo' }, () => {
          triggerDebounced('tarea', onTareaChange);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes_insumos' }, () => {
          triggerDebounced('solicitud', onSolicitudChange);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'productos_stock' }, () => {
          triggerDebounced('stock', onStockChange);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'clientes' }, () => {
          triggerDebounced('cliente', onClientesChange);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events' }, () => {
          triggerDebounced('calendar_event', onCalendarEventsChange);
        });

      currentChannel = ch;
      activeRealtimeChannel = ch;

      ch.subscribe((status: string) => {
        if (isManuallyUnsubscribed) return;
        if (status === 'SUBSCRIBED') {
          reconnectAttempt = 0;
          activeRealtimeChannel = ch;
          options?.onStatusChange?.('live');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          scheduleReconnect();
        }
      });
    };

    const handleBrowserOnline = () => {
      if (isManuallyUnsubscribed) return;
      reconnectAttempt = 0;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      buildAndSubscribeChannel();
    };

    const handleBrowserOffline = () => {
      if (!isManuallyUnsubscribed) {
        options?.onStatusChange?.('offline');
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleBrowserOnline);
      window.addEventListener('offline', handleBrowserOffline);
    }

    buildAndSubscribeChannel();

    return {
      unsubscribe: async () => {
        isManuallyUnsubscribed = true;
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        timers.forEach(t => clearTimeout(t));
        timers.clear();
        if (typeof window !== 'undefined') {
          window.removeEventListener('online', handleBrowserOnline);
          window.removeEventListener('offline', handleBrowserOffline);
        }
        const chToClose = currentChannel;
        currentChannel = null;
        if (activeRealtimeChannel === chToClose) {
          activeRealtimeChannel = null;
        }
        cleanupChannelInstance(chToClose);
      }
    };
  },

  // 23. Encolar Notificación Oficial en la DB para Despacho Asíncrono desde la Línea Central (+57 320 2796115)
  async enqueueNotification(this: CloudSyncContext, notif: {
    orden_trabajo_id?: string;
    destinatario_nombre: string;
    destinatario_telefono: string;
    rol_destinatario: 'CLIENTE' | 'JUAN_TALLER' | 'WENDY_PINTURA' | 'GERMAN_ADMIN' | 'TRIPARTITO';
    mensaje_plano: string;
    plantilla_hsm?: string;
    variables_plantilla?: Record<string, string>;
  }): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const idempotency = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isOtUuid = Boolean(notif.orden_trabajo_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(notif.orden_trabajo_id));

      const { error } = await supabase!.from('registro_notificaciones').insert({
        idempotency_key: idempotency,
        orden_trabajo_id: isOtUuid ? notif.orden_trabajo_id : null,
        destinatario_nombre: notif.destinatario_nombre,
        destinatario_telefono: notif.destinatario_telefono,
        rol_destinatario: notif.rol_destinatario,
        mensaje_plano: notif.mensaje_plano,
        plantilla_hsm: notif.plantilla_hsm || null,
        variables_plantilla: notif.variables_plantilla || null,
        estado: 'PENDIENTE'
      });

      return !error;
    } catch (e) {
      console.warn('Exception queuing notification:', e);
      return false;
    }
  },

  // 24. Subir Fotografía a Supabase Storage (Bucket 'archivos-taller' con fallback WebP)
  async uploadFotoTaller(
    this: CloudSyncContext,
    input: File | string, 
    carpeta: 'piezas' | 'materiales' | 'insumos' | 'maquinas' = 'piezas'
  ): Promise<string> {
    if (typeof input === 'string' && (input.startsWith('http://') || input.startsWith('https://'))) {
      return input;
    }

    try {
      const { processAndOptimizeImage, dataUrlToBlob } = await import('../imageService');
      
      const dataUrl = typeof input === 'string' && input.startsWith('data:image/')
        ? input
        : await processAndOptimizeImage(input, 640, 640, 0.75);

      if (!this.isAvailable()) {
        return dataUrl;
      }

      const blob = dataUrlToBlob(dataUrl);
      const filename = `${carpeta}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.webp`;

      const { error } = await supabase!.storage
        .from('archivos-taller')
        .upload(filename, blob, {
          contentType: 'image/webp',
          cacheControl: '31536000',
          upsert: true
        });

      if (error) {
        console.warn('Supabase storage upload error, fallback a dataUrl:', error.message);
        return dataUrl;
      }

      const { data: pubData } = supabase!.storage
        .from('archivos-taller')
        .getPublicUrl(filename);

      if (pubData?.publicUrl) {
        return pubData.publicUrl;
      }

      return dataUrl;
    } catch (err) {
      console.warn('Error en uploadFotoTaller, fallback a dataUrl:', err);
      if (typeof input === 'string') return input;
      const { processAndOptimizeImage } = await import('../imageService');
      return await processAndOptimizeImage(input, 640, 640, 0.75);
    }
  },

  async fetchNotificacionesAudit(this: CloudSyncContext, limit = 100): Promise<NotificacionAuditRecord[]> {
    if (!this.isAvailable()) return [];
    try {
      const { data, error } = await supabase!
        .from('registro_notificaciones')
        .select('id, idempotency_key, orden_trabajo_id, destinatario_nombre, destinatario_telefono, rol_destinatario, canal, plantilla_hsm, variables_plantilla, mensaje_plano, estado, intentos, ultimo_error, id_externo_meta, created_at, enviado_at, destinatario_correo, entidad_tipo, entidad_id, proveedor')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) {
        console.warn('Error fetching registro_notificaciones audit:', error.message);
        return [];
      }
      return (data || []) as NotificacionAuditRecord[];
    } catch (e) {
      console.warn('Exception in fetchNotificacionesAudit:', e);
      return [];
    }
  }
};
