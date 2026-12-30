import { supabase } from '../supabaseClient';
import type {
  PaymentRecord,
  EgresoTaller,
  CategoriaEgresoTaller
} from '../../types';
import { uploadPaymentProof } from '../paymentProofStorageService';
import {
  type CloudSyncContext,
  UUID_REGEX,
  ensureValidUuid,
  type BalanceTaller,
  recentPaymentsCache,
  isPermanentDbError,
  getActiveActorName
} from './syncShared';

export const syncFinanzasMethods = {
  // 21.1 Guardar transacción centralizada en Ledger Inmutable (abonos_pagos Core V3) con Anti-Double-Click 5s
  async savePayment(this: CloudSyncContext, payment: PaymentRecord, skipDedup: boolean = false): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const montoNum = Number(payment.monto);
      if (isNaN(montoNum) || montoNum <= 0) {
        console.warn(`[savePayment] Monto inválido ($${payment.monto}). Debe ser mayor a 0 para el ledger.`);
        return false;
      }

      // Prevención de doble clic y cobros duplicados en intervalo menor a 5 segundos (excepto en reconciliación manual)
      if (!skipDedup) {
        const dedupKey = `${payment.orden_trabajo_id || payment.cotizacion_id || payment.cuenta_cobro_id || payment.pos_venta_id || 'ot'}_${montoNum}_${(payment.referencia_pago || '').trim().toLowerCase()}`;
        const lastSaved = recentPaymentsCache.get(dedupKey);
        const now = Date.now();
        if (lastSaved && (now - lastSaved) < 5000) {
          const segRestantes = Math.round((5000 - (now - lastSaved)) / 1000);
          console.warn(`[Anti-Double-Click] Cobro idéntico prevenido: ${dedupKey} (${segRestantes}s restantes antes de reintento).`);
          return false;
        }
        recentPaymentsCache.set(dedupKey, now);

        // Limpieza periódica de llaves antiguas en caché
        if (recentPaymentsCache.size > 200) {
          for (const [key, ts] of recentPaymentsCache.entries()) {
            if (now - ts > 10000) recentPaymentsCache.delete(key);
          }
        }
      }

      // Normalización estricta al ENUM tipo_metodo_pago de PostgreSQL
      const normalizarMetodoPago = (metodo?: string): 'NEQUI' | 'BRE_B' | 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA' => {
        if (!metodo) return 'BRE_B';
        const m = metodo.toUpperCase().trim();
        if (m.includes('NEQUI')) return 'NEQUI';
        if (m.includes('EFECTIVO') || m.includes('CASH')) return 'EFECTIVO';
        if (m.includes('TRANSF') || m.includes('BANCO') || m.includes('DAVIPLATA')) return 'TRANSFERENCIA';
        if (m.includes('TARJETA') || m.includes('DATAFONO') || m.includes('DATÁFONO') || m.includes('CARD') || m.includes('CREDITO') || m.includes('DEBITO')) return 'TARJETA';
        return 'BRE_B';
      };

      const metodoFinal = normalizarMetodoPago(payment.metodo_pago);
      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      // Validación estricta de UUID para cotizacion_id
      const cotUuid = (payment.cotizacion_id && UUID_REGEX.test(payment.cotizacion_id)) ? payment.cotizacion_id : null;

      // Validación estricta de UUID para orden_trabajo_id
      let otUuid: string | null = null;
      let posVentaId = payment.pos_venta_id || null;

      if (payment.orden_trabajo_id) {
        if (UUID_REGEX.test(payment.orden_trabajo_id)) {
          otUuid = payment.orden_trabajo_id;
        } else {
          // Búsqueda segura por numero_ot
          try {
            const { data: otRow } = await supabase!
              .from('ordenes_trabajo')
              .select('id')
              .eq('numero_ot', payment.orden_trabajo_id)
              .maybeSingle();
            if (otRow?.id && UUID_REGEX.test(otRow.id)) {
              otUuid = otRow.id;
            } else {
              // Si no es UUID ni se encuentra como OT, almacenar como referencia en pos_venta_id
              if (!posVentaId) posVentaId = payment.orden_trabajo_id;
            }
          } catch (_) {}
        }
      }

      // Si aún no tenemos otUuid pero sí posVentaId, intentar resolver la OT por pos_venta_id
      if (!otUuid && posVentaId) {
        try {
          const { data: otRow } = await supabase!
            .from('ordenes_trabajo')
            .select('id')
            .eq('pos_venta_id', posVentaId)
            .maybeSingle();
          if (otRow?.id && UUID_REGEX.test(otRow.id)) {
            otUuid = otRow.id;
          }
        } catch (_) {}
      }

      const cuentaReceptora = metodoFinal === 'NEQUI' 
        ? 'Nequi 3217273025 (Juan)' 
        : metodoFinal === 'EFECTIVO'
        ? 'Caja Efectivo Taller'
        : 'Bre-B 0090778625 (Germán)';

      // Ventana anti-duplicados en Supabase (120s): evita registrar dos pagos idénticos sobre la misma entidad
      if (!skipDedup && (posVentaId || payment.cuenta_cobro_id || otUuid || cotUuid)) {
        try {
          const twoMinsAgo = new Date(Date.now() - 120000).toISOString();
          const dedupFilters: string[] = [];
          if (posVentaId) dedupFilters.push(`pos_venta_id.eq.${posVentaId}`);
          if (payment.cuenta_cobro_id) dedupFilters.push(`cuenta_cobro_id.eq.${payment.cuenta_cobro_id}`);
          if (otUuid) dedupFilters.push(`orden_trabajo_id.eq.${otUuid}`);
          if (cotUuid) dedupFilters.push(`cotizacion_id.eq.${cotUuid}`);

          if (dedupFilters.length > 0) {
            const { data: recentDups } = await supabase!
              .from('abonos_pagos')
              .select('id, monto, created_at')
              .or(dedupFilters.join(','))
              .gte('created_at', twoMinsAgo)
              .eq('monto', montoNum)
              .limit(1);

            if (recentDups && recentDups.length > 0) {
              console.warn(`[Anti-Duplicado BD] Se omitió inserción repetida de $${montoNum} sobre entidad vinculada.`);
              return true;
            }
          }
        } catch (_) {}
      }

      let comprobanteUrlSafe = payment.comprobante_url || null;
      if (comprobanteUrlSafe && comprobanteUrlSafe.startsWith('data:image/')) {
        comprobanteUrlSafe = await uploadPaymentProof(comprobanteUrlSafe, payment.referencia_pago || 'ledger');
      }

      const payload = {
        orden_trabajo_id: otUuid,
        cotizacion_id: cotUuid,
        pos_venta_id: posVentaId,
        cuenta_cobro_id: payment.cuenta_cobro_id || null,
        cliente_id: payment.cliente_id && UUID_REGEX.test(payment.cliente_id) ? payment.cliente_id : null,
        cliente_nombre: payment.cliente_nombre || null,
        origen_modulo: payment.origen_modulo || (posVentaId ? 'pos' : payment.cuenta_cobro_id ? 'cuenta_cobro' : cotUuid ? 'cotizacion' : 'taller'),
        tipo_movimiento: payment.tipo_movimiento || 'INGRESO',
        monto: montoNum,
        metodo_pago: metodoFinal,
        referencia_transaccion: payment.referencia_pago || 'Registro Sistema',
        comprobante_url: comprobanteUrlSafe,
        cuenta_receptora: cuentaReceptora,
        nota: payment.nota || null
      };

      let { error: insertError } = await supabase!
        .from('abonos_pagos')
        .insert(payload);

      // Fallback compatible si pos_venta_id o cuenta_cobro_id aún no existen en el esquema
      if (insertError && (insertError.code === 'PGRST204' || insertError.code === '42703' || /column/i.test(insertError.message || ''))) {
        const corePayPayload = {
          orden_trabajo_id: otUuid,
          cotizacion_id: cotUuid,
          monto: montoNum,
          metodo_pago: metodoFinal,
          referencia_transaccion: payment.referencia_pago || 'Registro Sistema',
          comprobante_url: payment.comprobante_url || null,
          cuenta_receptora: cuentaReceptora,
          nota: payment.nota || null
        };
        const retryRes = await supabase!.from('abonos_pagos').insert(corePayPayload);
        insertError = retryRes.error;
      }

      if (insertError) {
        console.warn('Error asentando en abonos_pagos ledger:', insertError.message);
        return false;
      }

      this.broadcastChange('payment', 'insert');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      return true;
    } catch (e: any) {
      console.warn('Exception saving payment in ledger:', e?.message || e);
      return false;
    }
  },

  // 21.1b Reconciliación Atómica de Abonos en abonos_pagos (RPC ACID + Auditoría + Outbox)
  async reconciliarPagoEnLedger(
    this: CloudSyncContext,
    params: {
      pos_venta_id?: string;
      numero_venta?: string;
      cotizacion_id?: string;
      numero_cot?: string;
      orden_trabajo_id?: string;
      numero_ot?: string;
      cuenta_cobro_id?: string;
      nuevoAbonoTotal: number;
      metodo_pago?: string;
      referencia_pago?: string;
      comprobante_url?: string | null;
      actualizar_soporte?: boolean;
      nota?: string;
      es_fiado?: boolean;
      cliente_id?: string;
      cliente_nombre?: string;
      origen_modulo?: string;
      actor?: string;
    },
    isFlushingQueue: boolean = false
  ): Promise<{ success: boolean; error?: string; queued?: boolean; isBusinessError?: boolean }> {
    const nuevoAbono = Math.max(0, Math.round(Number(params.nuevoAbonoTotal) || 0));
    let resolvedComprobanteUrl: string | null = params.comprobante_url ?? null;
    if (resolvedComprobanteUrl && resolvedComprobanteUrl.startsWith('data:image/')) {
      resolvedComprobanteUrl = await uploadPaymentProof(
        resolvedComprobanteUrl,
        params.numero_venta || params.numero_cot || params.numero_ot || 'abono'
      );
    }

    if (!this.isAvailable()) {
      if (!isFlushingQueue) {
        this.enqueueOutboxTask({
          type: 'abono',
          payload: { ...params, comprobante_url: resolvedComprobanteUrl }
        });
      }
      return { success: false, error: 'Sin conexión a Supabase.', queued: !isFlushingQueue, isBusinessError: false };
    }

    try {
      const otUuidArg = (params.orden_trabajo_id && UUID_REGEX.test(params.orden_trabajo_id))
        ? params.orden_trabajo_id
        : null;
      const numeroOtArg = params.numero_ot || (params.orden_trabajo_id && !UUID_REGEX.test(params.orden_trabajo_id) ? params.orden_trabajo_id : null);
      const cotUuidArg = (params.cotizacion_id && UUID_REGEX.test(params.cotizacion_id))
        ? params.cotizacion_id
        : null;
      const cliUuidArg = (params.cliente_id && UUID_REGEX.test(params.cliente_id))
        ? params.cliente_id
        : null;

      if (typeof (supabase as any).rpc === 'function') {
        const { error: rpcErr } = await supabase!.rpc('rpc_reconciliar_abono', {
          p_nuevo_abono_total: nuevoAbono,
          p_orden_trabajo_id: otUuidArg,
          p_numero_ot: numeroOtArg || null,
          p_pos_venta_id: params.pos_venta_id || null,
          p_numero_venta: params.numero_venta || null,
          p_cotizacion_id: cotUuidArg,
          p_numero_cot: params.numero_cot || null,
          p_cuenta_cobro_id: params.cuenta_cobro_id || null,
          p_metodo_pago: params.metodo_pago || 'BRE_B',
          p_comprobante_url: resolvedComprobanteUrl,
          p_nota: params.nota || null,
          p_actor: params.actor || getActiveActorName() || 'Equipo WJGEEKS',
          p_es_fiado: params.es_fiado ?? null,
          p_cliente_id: cliUuidArg,
          p_cliente_nombre: params.cliente_nombre || null,
          p_origen_modulo: params.origen_modulo || null,
          p_referencia_pago: params.referencia_pago ?? null,
          p_actualizar_soporte: Boolean(params.actualizar_soporte),
        });

        if (!rpcErr) {
          this.broadcastChange('payment', 'upsert');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
          }
          return { success: true };
        }

        const missingRpc =
          rpcErr.code === '42883' ||
          rpcErr.code === 'PGRST202' ||
          /function .*rpc_reconciliar_abono.* does not exist/i.test(rpcErr.message || '');

        if (!missingRpc) {
          const isPerm = isPermanentDbError(rpcErr);
          if (!isPerm && !isFlushingQueue) {
            this.enqueueOutboxTask({ type: 'abono', payload: params });
          }
          return {
            success: false,
            error: rpcErr.message || 'Error conciliando abono en Supabase',
            queued: !isPerm && !isFlushingQueue,
            isBusinessError: isPerm,
          };
        }
      }

      // Fallback legacy si la RPC aún no estuviera disponible en el entorno
      let otUuid: string | undefined = otUuidArg || undefined;
      if (!otUuid && numeroOtArg) {
        try {
          const { data: otRow } = await supabase!
            .from('ordenes_trabajo')
            .select('id')
            .eq('numero_ot', numeroOtArg)
            .maybeSingle();
          if (otRow?.id && UUID_REGEX.test(otRow.id)) {
            otUuid = otRow.id;
          }
        } catch (_) {}
      }

      let cotUuid: string | undefined = cotUuidArg || undefined;
      if (!cotUuid && params.numero_cot) {
        try {
          const { data: cotRow } = await supabase!
            .from('cotizaciones')
            .select('id')
            .eq('numero_cot', params.numero_cot)
            .maybeSingle();
          if (cotRow?.id && UUID_REGEX.test(cotRow.id)) {
            cotUuid = cotRow.id;
          }
        } catch (_) {}
      }

      const matchedMap = new Map<string, any>();
      const conds: string[] = [];
      if (params.pos_venta_id) conds.push(`pos_venta_id.eq.${params.pos_venta_id}`);
      if (params.numero_venta) conds.push(`pos_venta_id.eq.${params.numero_venta}`);
      if (otUuid) conds.push(`orden_trabajo_id.eq.${otUuid}`);
      if (cotUuid) conds.push(`cotizacion_id.eq.${cotUuid}`);
      if (params.cuenta_cobro_id && UUID_REGEX.test(params.cuenta_cobro_id)) {
        conds.push(`cuenta_cobro_id.eq.${params.cuenta_cobro_id}`);
      }

      if (conds.length > 0) {
        const { data: directRows, error: directErr } = await supabase!
          .from('abonos_pagos')
          .select('*')
          .or(conds.join(','));
        if (!directErr && directRows) {
          directRows.forEach((r: any) => {
            if (r?.id) matchedMap.set(r.id, r);
          });
        } else if (directErr) {
          const safeConds: string[] = [];
          if (otUuid) safeConds.push(`orden_trabajo_id.eq.${otUuid}`);
          if (cotUuid) safeConds.push(`cotizacion_id.eq.${cotUuid}`);
          if (safeConds.length > 0) {
            const { data: fallbackRows } = await supabase!
              .from('abonos_pagos')
              .select('*')
              .or(safeConds.join(','));
            (fallbackRows || []).forEach((r: any) => {
              if (r?.id) matchedMap.set(r.id, r);
            });
          }
        }
      }

      const refsTexto = [params.numero_venta, params.numero_ot, params.numero_cot].filter(Boolean) as string[];
      for (const ref of refsTexto) {
        try {
          const { data: noteRows } = await supabase!
            .from('abonos_pagos')
            .select('*')
            .ilike('nota', `%${ref}%`);
          (noteRows || []).forEach((r: any) => {
            if (r?.id) matchedMap.set(r.id, r);
          });
        } catch (_) {}
      }

      const matchingRows = Array.from(matchedMap.values());
      const sumaActual = Math.round(matchingRows.reduce((sum, r) => sum + (Number(r.monto) || 0), 0));

      if (nuevoAbono === sumaActual) {
        if (params.actualizar_soporte && matchingRows.length > 0) {
          const latestRow = [...matchingRows].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0];
          if (latestRow?.id) {
            await this.updateAbono(latestRow.id, {
              metodo_pago: params.metodo_pago || latestRow.metodo_pago,
              referencia_pago: params.referencia_pago ?? latestRow.referencia_transaccion,
              comprobante_url: resolvedComprobanteUrl === null ? '' : resolvedComprobanteUrl,
              nota: params.nota || latestRow.nota,
            });
          }
        }
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
        return { success: true };
      }

      let legacyOk = false;
      if (nuevoAbono <= 0 || nuevoAbono < sumaActual) {
        const idsToDelete = matchingRows.map(r => r.id).filter(Boolean);
        if (idsToDelete.length > 0) {
          await supabase!.from('abonos_pagos').delete().in('id', idsToDelete);
          this.broadcastChange('payment', 'delete');
        }
        if (nuevoAbono <= 0) {
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
          return { success: true };
        }
        legacyOk = await this.savePayment({
          id: `pay-adj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          monto: nuevoAbono,
          metodo_pago: params.metodo_pago || 'Bre-B',
          referencia_pago: params.referencia_pago || 'Corrección / Ajuste de Abono',
          comprobante_url: resolvedComprobanteUrl || undefined,
          cotizacion_id: cotUuid || params.cotizacion_id,
          orden_trabajo_id: otUuid || params.orden_trabajo_id,
          pos_venta_id: params.pos_venta_id || params.numero_venta,
          cuenta_cobro_id: params.cuenta_cobro_id,
          origen_modulo: params.pos_venta_id ? 'pos' : (params.cuenta_cobro_id ? 'cuenta_cobro' : 'taller'),
          nota: params.nota || `Ajuste de abono a $${nuevoAbono.toLocaleString('es-CO')} (${params.numero_venta || params.numero_ot || params.numero_cot || 'Registro'})`
        }, true);
      } else {
        const delta = nuevoAbono - sumaActual;
        legacyOk = await this.savePayment({
          id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          monto: delta,
          metodo_pago: params.metodo_pago || 'Bre-B',
          referencia_pago: params.referencia_pago || 'Registro Sistema',
          comprobante_url: resolvedComprobanteUrl || undefined,
          cotizacion_id: cotUuid || params.cotizacion_id,
          orden_trabajo_id: otUuid || params.orden_trabajo_id,
          pos_venta_id: params.pos_venta_id || params.numero_venta,
          cuenta_cobro_id: params.cuenta_cobro_id,
          origen_modulo: params.pos_venta_id ? 'pos' : (params.cuenta_cobro_id ? 'cuenta_cobro' : 'taller'),
          nota: params.nota || `Abono de $${delta.toLocaleString('es-CO')} (${params.numero_venta || params.numero_ot || params.numero_cot || 'Registro'})`
        }, true);
      }

      if (!legacyOk && !isFlushingQueue) {
        this.enqueueOutboxTask({ type: 'abono', payload: params });
      }
      return legacyOk
        ? { success: true }
        : { success: false, error: 'No se pudo asentar el abono en Supabase.', queued: !isFlushingQueue };
    } catch (e: any) {
      console.warn('Exception in reconciliarPagoEnLedger:', e?.message || e);
      const isPerm = isPermanentDbError(e);
      if (!isPerm && !isFlushingQueue) {
        this.enqueueOutboxTask({ type: 'abono', payload: params });
      }
      return {
        success: false,
        error: e?.message || 'Error de conexión conciliando abono',
        queued: !isPerm && !isFlushingQueue,
        isBusinessError: isPerm,
      };
    }
  },

  async fetchAbonosHistorial(this: CloudSyncContext, filtro?: { orden_trabajo_id?: string; pos_venta_id?: string; cotizacion_id?: string }): Promise<any[]> {
    if (!this.isAvailable()) return [];
    try {
      let query = supabase!.from('abonos_pagos_historial').select('*').order('created_at', { ascending: false }).limit(150);
      if (filtro?.orden_trabajo_id) query = query.eq('orden_trabajo_id', filtro.orden_trabajo_id);
      if (filtro?.pos_venta_id) query = query.eq('pos_venta_id', filtro.pos_venta_id);
      if (filtro?.cotizacion_id) query = query.eq('cotizacion_id', filtro.cotizacion_id);
      const { data, error } = await query;
      if (error) return [];
      return data || [];
    } catch {
      return [];
    }
  },

  // 21.2 Consultar Balance Canónico del Taller desde Vista Central
  async fetchBalanceTaller(this: CloudSyncContext): Promise<BalanceTaller | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('vista_balance_taller')
        .select('*')
        .maybeSingle();

      if (error) {
        console.warn('Error fetching vista_balance_taller:', error.message);
        return null;
      }
      if (!data) return null;
      return {
        total_ingresos_recaudados: Number(data.total_ingresos_recaudados) || 0,
        recaudado_nequi: Number(data.recaudado_nequi) || 0,
        recaudado_bre_b: Number(data.recaudado_bre_b) || 0,
        recaudado_efectivo: Number(data.recaudado_efectivo) || 0,
        total_por_cobrar: Number(data.total_por_cobrar) || 0,
        total_egresos: Number(data.total_egresos) || 0,
        egresos_nequi: Number(data.egresos_nequi) || 0,
        egresos_bre_b: Number(data.egresos_bre_b) || 0,
        egresos_efectivo: Number(data.egresos_efectivo) || 0,
        flujo_caja_neto:
          data.flujo_caja_neto !== undefined
            ? Number(data.flujo_caja_neto)
            : (Number(data.total_ingresos_recaudados) || 0) - (Number(data.total_egresos) || 0)
      };
    } catch (e) {
      console.warn('Exception in fetchBalanceTaller:', e);
      return null;
    }
  },

  // 21.2 Eliminar Cobro o Abono Duplicado Atómicamente
  async eliminarCobroDuplicado(
    this: CloudSyncContext,
    cobroId: string, 
    otId?: string, 
    monto?: number
  ): Promise<{ success: boolean; message: string }> {
    if (!this.isAvailable()) {
      return { success: false, message: 'Supabase no está conectado' };
    }
    try {
      const isUuid = Boolean(cobroId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cobroId));

      // 1. Invocar función RPC atómica en Supabase si está disponible
      if (isUuid) {
        const { data: rpcRes, error: rpcErr } = await supabase!.rpc('fn_eliminar_cobro_duplicado', {
          p_cobro_id: cobroId
        });
        if (!rpcErr && rpcRes && rpcRes.success) {
          return { success: true, message: rpcRes.message || 'Cobro duplicado eliminado' };
        }
      }

      // 2. Eliminación directa en ledger único abonos_pagos
      if (isUuid) {
        await supabase!
          .from('abonos_pagos')
          .delete()
          .eq('id', cobroId);
      }

      // 3. Recálculo defensivo en ordenes_trabajo si no se activó el trigger
      if (otId && monto && monto > 0) {
        const isOtUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(otId);
        let otQuery = supabase!.from('ordenes_trabajo').select('id, total_ot, total_abonado, precio_cobrado, abono');
        if (isOtUuid) {
          otQuery = otQuery.eq('id', otId);
        } else {
          otQuery = otQuery.eq('numero_ot', otId);
        }
        const { data: otData } = await otQuery.maybeSingle();

        if (otData) {
          const totalOT = Number(otData.total_ot) || Number(otData.precio_cobrado) || 0;
          const abonoActual = Number(otData.total_abonado) || Number(otData.abono) || 0;
          const nuevoAbono = Math.max(0, abonoActual - monto);
          const nuevoSaldo = Math.max(0, totalOT - nuevoAbono);
          const nuevoEstado = nuevoSaldo <= 0 ? 'Pagado Total' : (nuevoAbono > 0 ? 'Abono Parcial' : 'Pendiente');

          await supabase!
            .from('ordenes_trabajo')
            .update({
              total_abonado: nuevoAbono,
              abono: nuevoAbono,
              estado_pago: nuevoEstado,
              updated_at: new Date().toISOString()
            })
            .eq('id', otData.id);
        }
      }

      this.broadcastChange('payment', 'delete');
      return {
        success: true,
        message: 'Cobro duplicado eliminado y saldos recalculados correctamente'
      };
    } catch (e: any) {
      console.error('Error al eliminar cobro duplicado:', e);
      return { success: false, message: e?.message || 'Error en la eliminación del cobro' };
    }
  },

  // 21.3 Consultar historial de abonos y pagos centralizados en abonos_pagos
  async fetchAbonos(this: CloudSyncContext, filtro?: { orden_trabajo_id?: string; cotizacion_id?: string }): Promise<Array<{
    id: string;
    orden_trabajo_id: string;
    cotizacion_id?: string;
    monto: number;
    metodo_pago: string;
    referencia_transaccion?: string;
    fecha_pago?: string;
    created_at?: string;
    nota?: string;
  }>> {
    if (!this.isAvailable()) return [];
    try {
      let query = supabase!.from('abonos_pagos').select('*').order('created_at', { ascending: false });
      if (filtro?.orden_trabajo_id) query = query.eq('orden_trabajo_id', filtro.orden_trabajo_id);
      if (filtro?.cotizacion_id) query = query.eq('cotizacion_id', filtro.cotizacion_id);
      const { data, error } = await query;
      if (!error && data) return data;
      return [];
    } catch (e) {
      return [];
    }
  },

  // 21.4 Consultar historial financiero unificado (mapeado desde el ledger canónico abonos_pagos)
  async fetchPayments(this: CloudSyncContext, filtro?: {
    cotizacion_id?: string;
    pos_venta_id?: string;
    cliente_id?: string;
    orden_trabajo_id?: string;
    cuenta_cobro_id?: string;
    numero_doc?: string;
  }): Promise<PaymentRecord[]> {
    if (!this.isAvailable()) return [];
    try {
      const orConds: string[] = [];
      if (filtro?.cotizacion_id && UUID_REGEX.test(filtro.cotizacion_id)) {
        orConds.push(`cotizacion_id.eq.${filtro.cotizacion_id}`);
      }
      if (filtro?.orden_trabajo_id && UUID_REGEX.test(filtro.orden_trabajo_id)) {
        orConds.push(`orden_trabajo_id.eq.${filtro.orden_trabajo_id}`);
      }
      if (filtro?.pos_venta_id) {
        orConds.push(`pos_venta_id.eq.${filtro.pos_venta_id}`);
      }
      if (filtro?.cuenta_cobro_id) {
        orConds.push(`cuenta_cobro_id.eq.${filtro.cuenta_cobro_id}`);
      }

      let rows: any[] = [];
      if (orConds.length > 0) {
        const { data, error } = await supabase!
          .from('abonos_pagos')
          .select('*')
          .or(orConds.join(','))
          .order('created_at', { ascending: false });
        if (error) throw error;
        rows = data || [];
      } else {
        const { data, error } = await supabase!
          .from('abonos_pagos')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);
        if (error) throw error;
        rows = data || [];
      }

      if (rows.length === 0 && filtro?.numero_doc) {
        const { data: noteRows } = await supabase!
          .from('abonos_pagos')
          .select('*')
          .ilike('nota', `%${filtro.numero_doc}%`)
          .order('created_at', { ascending: false });
        if (Array.isArray(noteRows)) rows = noteRows;
      }

      return rows.map((row: any) => ({
        id: row.id,
        monto: Number(row.monto) || 0,
        metodo_pago: row.metodo_pago || 'Bre-B',
        referencia_pago: row.referencia_transaccion || '',
        comprobante_url: row.comprobante_url || undefined,
        nota: row.nota || row.notas || undefined,
        cliente_id: row.cliente_id || undefined,
        cliente_nombre: row.cliente_nombre || undefined,
        cotizacion_id: row.cotizacion_id || undefined,
        orden_trabajo_id: row.orden_trabajo_id || undefined,
        pos_venta_id: row.pos_venta_id || undefined,
        cuenta_cobro_id: row.cuenta_cobro_id || undefined,
        origen_modulo: row.origen_modulo || (row.pos_venta_id ? 'pos' : (row.cuenta_cobro_id ? 'cuenta_cobro' : row.cotizacion_id ? 'cotizacion' : 'taller')),
        tipo_movimiento: row.tipo_movimiento || 'INGRESO',
        registrado_por: row.registrado_por_nombre || 'Equipo WJGEEKS',
        fecha_pago: row.fecha_pago || row.created_at,
        created_at: row.created_at,
        updated_at: row.updated_at || undefined
      }));
    } catch (e) {
      console.warn('Exception in fetchPayments:', e);
      return [];
    }
  },

  async fetchAbonosDetallado(this: CloudSyncContext, limit: number = 250): Promise<PaymentRecord[]> {
    if (!this.isAvailable()) return [];
    try {
      const { data, error } = await supabase!
        .from('abonos_pagos')
        .select('*')
        .order('fecha_pago', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data || []).map((row: any) => ({
        id: row.id,
        monto: Number(row.monto) || 0,
        metodo_pago: row.metodo_pago || 'BRE_B',
        referencia_pago: row.referencia_transaccion || '',
        comprobante_url: row.comprobante_url || undefined,
        nota: row.nota || undefined,
        cliente_id: row.cliente_id || undefined,
        cliente_nombre: row.cliente_nombre || undefined,
        cotizacion_id: row.cotizacion_id || undefined,
        orden_trabajo_id: row.orden_trabajo_id || undefined,
        pos_venta_id: row.pos_venta_id || undefined,
        cuenta_cobro_id: row.cuenta_cobro_id || undefined,
        origen_modulo: row.origen_modulo || (row.pos_venta_id ? 'pos' : (row.cuenta_cobro_id ? 'cuenta_cobro' : row.cotizacion_id ? 'cotizacion' : 'taller')),
        tipo_movimiento: row.tipo_movimiento || 'INGRESO',
        registrado_por: row.registrado_por || 'Equipo WJGEEKS',
        fecha_pago: row.fecha_pago || row.created_at,
        created_at: row.created_at,
        updated_at: row.updated_at || undefined
      }));
    } catch (e) {
      console.warn('Exception in fetchAbonosDetallado:', e);
      return [];
    }
  },

  async syncParentEntitiesFromAbonos(this: CloudSyncContext, refs: {
    orden_trabajo_id?: string | null;
    pos_venta_id?: string | null;
    cotizacion_id?: string | null;
  }): Promise<void> {
    if (!this.isAvailable()) return;

    if (refs.orden_trabajo_id) {
      try {
        const [{ data: rows }, { data: otRow }] = await Promise.all([
          supabase!.from('abonos_pagos').select('monto').eq('orden_trabajo_id', refs.orden_trabajo_id),
          supabase!.from('ordenes_trabajo').select('total_ot').eq('id', refs.orden_trabajo_id).maybeSingle(),
        ]);
        const suma = Math.round((rows || []).reduce((acc: number, r: any) => acc + (Number(r.monto) || 0), 0));
        const totalOt = Number(otRow?.total_ot || 0);
        const estado_pago =
          totalOt > 0 && suma >= totalOt ? 'Pagado Total' : suma > 0 ? 'Abono Parcial' : 'Pendiente';
        await supabase!
          .from('ordenes_trabajo')
          .update({
            abono: suma,
            total_abonado: suma,
            estado_pago,
            updated_at: new Date().toISOString(),
          })
          .eq('id', refs.orden_trabajo_id);
      } catch (e) {
        console.warn('No se pudo resincronizar ordenes_trabajo desde abonos_pagos:', e);
      }
    }

    if (refs.pos_venta_id) {
      try {
        const [{ data: rows }, { data: posRow }] = await Promise.all([
          supabase!.from('abonos_pagos').select('monto').eq('pos_venta_id', refs.pos_venta_id),
          supabase!.from('ventas_express').select('total').eq('id', refs.pos_venta_id).maybeSingle(),
        ]);
        const suma = Math.round((rows || []).reduce((acc: number, r: any) => acc + (Number(r.monto) || 0), 0));
        const totalPos = Number(posRow?.total || 0);
        const saldo = Math.max(0, Math.round(totalPos - suma));
        const estado_pago =
          totalPos > 0 && saldo <= 0 ? 'Pagado Total' : suma > 0 ? 'Abono Parcial' : 'Pendiente';
        await supabase!
          .from('ventas_express')
          .update({
            abono: suma,
            saldo_pendiente: saldo,
            estado_pago,
          })
          .eq('id', refs.pos_venta_id);
      } catch (e) {
        console.warn('No se pudo resincronizar ventas_express desde abonos_pagos:', e);
      }
    }

    if (refs.cotizacion_id) {
      try {
        const [{ data: rows }, { data: cotRow }] = await Promise.all([
          supabase!.from('abonos_pagos').select('monto').eq('cotizacion_id', refs.cotizacion_id),
          supabase!.from('cotizaciones').select('total').eq('id', refs.cotizacion_id).maybeSingle(),
        ]);
        const suma = Math.round((rows || []).reduce((acc: number, r: any) => acc + (Number(r.monto) || 0), 0));
        const totalCot = Number(cotRow?.total || 0);
        const saldo = Math.max(0, Math.round(totalCot - suma));
        const estado_pago =
          totalCot > 0 && saldo <= 0 ? 'Pagado Total' : suma > 0 ? 'Abono Parcial' : 'Pendiente';
        await supabase!
          .from('cotizaciones')
          .update({
            abono: suma,
            estado_pago,
          })
          .eq('id', refs.cotizacion_id);
      } catch (e) {
        console.warn('No se pudo resincronizar cotizaciones desde abonos_pagos:', e);
      }
    }
  },

  async updateAbono(
    this: CloudSyncContext,
    id: string,
    patch: Partial<Omit<PaymentRecord, 'comprobante_url'>> & { comprobante_url?: string | null }
  ): Promise<boolean> {
    if (!this.isAvailable() || !id) return false;
    try {
      let refsRow: any = null;
      try {
        const { data: existing } = await supabase!
          .from('abonos_pagos')
          .select('orden_trabajo_id, pos_venta_id, cotizacion_id')
          .eq('id', id)
          .maybeSingle();
        refsRow = existing;
      } catch (_) {}

      const updateBody: Record<string, any> = { updated_at: new Date().toISOString() };
      if (patch.monto !== undefined) updateBody.monto = Math.max(0.01, Number(patch.monto));
      if (patch.metodo_pago !== undefined) {
        const m = String(patch.metodo_pago).toUpperCase().trim();
        updateBody.metodo_pago = m.includes('NEQUI')
          ? 'NEQUI'
          : m.includes('EFECTIVO')
          ? 'EFECTIVO'
          : m.includes('TRANSF')
          ? 'TRANSFERENCIA'
          : m.includes('TARJETA')
          ? 'TARJETA'
          : 'BRE_B';
        updateBody.cuenta_receptora =
          updateBody.metodo_pago === 'NEQUI'
            ? 'Nequi 3217273025 (Juan)'
            : updateBody.metodo_pago === 'EFECTIVO'
            ? 'Caja Efectivo Taller'
            : 'Bre-B 0090778625 (Germán)';
      }
      if (patch.nota !== undefined) updateBody.nota = patch.nota;
      if (patch.cliente_nombre !== undefined) updateBody.cliente_nombre = patch.cliente_nombre;
      if (patch.referencia_pago !== undefined) updateBody.referencia_transaccion = patch.referencia_pago;
      if (patch.comprobante_url !== undefined) {
        let nextCompUrl = patch.comprobante_url ? patch.comprobante_url : null;
        if (nextCompUrl && nextCompUrl.startsWith('data:image/')) {
          nextCompUrl = await uploadPaymentProof(nextCompUrl, patch.referencia_pago || id);
        }
        updateBody.comprobante_url = nextCompUrl;
      }
      if (patch.tipo_movimiento !== undefined) updateBody.tipo_movimiento = patch.tipo_movimiento;
      if (patch.fecha_pago !== undefined) updateBody.fecha_pago = patch.fecha_pago;

      const { error } = await supabase!.from('abonos_pagos').update(updateBody).eq('id', id);
      if (error) {
        console.warn('Error updating abono:', error.message);
        return false;
      }
      if (refsRow) {
        await this.syncParentEntitiesFromAbonos(refsRow);
      }
      this.broadcastChange('payment', 'upsert');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated', { detail: { resyncEntities: true } }));
      }
      return true;
    } catch {
      return false;
    }
  },

  async deleteAbono(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable() || !id) return false;
    try {
      let refsRow: any = null;
      try {
        const { data: existing } = await supabase!
          .from('abonos_pagos')
          .select('orden_trabajo_id, pos_venta_id, cotizacion_id')
          .eq('id', id)
          .maybeSingle();
        refsRow = existing;
      } catch (_) {}

      const { error } = await supabase!.from('abonos_pagos').delete().eq('id', id);
      if (error) {
        console.warn('Error deleting abono:', error.message);
        return false;
      }
      if (refsRow) {
        await this.syncParentEntitiesFromAbonos(refsRow);
      }
      this.broadcastChange('payment', 'delete');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated', { detail: { resyncEntities: true } }));
      }
      return true;
    } catch {
      return false;
    }
  },

  async fetchEgresos(this: CloudSyncContext): Promise<EgresoTaller[]> {
    if (!this.isAvailable()) return [];
    try {
      const { data, error } = await supabase!
        .from('egresos_taller')
        .select('*')
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) {
        console.warn('Info fetching egresos_taller:', error.message);
        return [];
      }
      return (data || []).map((row: any): EgresoTaller => ({
        id: row.id,
        fecha: row.fecha ? String(row.fecha).slice(0, 10) : new Date().toISOString().slice(0, 10),
        categoria: (row.categoria || 'OTROS') as CategoriaEgresoTaller,
        concepto: row.concepto || 'Gasto operativo',
        monto: Number(row.monto) || 0,
        metodo_pago: row.metodo_pago || 'BRE_B',
        proveedor_o_beneficiario: row.proveedor_o_beneficiario || undefined,
        orden_trabajo_id: row.orden_trabajo_id || undefined,
        solicitud_insumo_id: row.solicitud_insumo_id || undefined,
        producto_referencia: row.producto_referencia || undefined,
        comprobante_url: row.comprobante_url || undefined,
        registrado_por: row.registrado_por || undefined,
        notas: row.notas || undefined,
        created_at: row.created_at,
        updated_at: row.updated_at
      }));
    } catch {
      return [];
    }
  },

  async saveEgreso(this: CloudSyncContext, egreso: EgresoTaller): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(egreso.id);
      egreso.id = validId;
      const otUuid = egreso.orden_trabajo_id && UUID_REGEX.test(egreso.orden_trabajo_id)
        ? egreso.orden_trabajo_id
        : null;
      const payload = {
        id: validId,
        fecha: (egreso.fecha || new Date().toISOString()).slice(0, 10),
        categoria: egreso.categoria || 'OTROS',
        concepto: egreso.concepto,
        monto: Math.max(1, Number(egreso.monto) || 0),
        metodo_pago: egreso.metodo_pago || 'BRE_B',
        proveedor_o_beneficiario: egreso.proveedor_o_beneficiario || null,
        orden_trabajo_id: otUuid,
        solicitud_insumo_id: egreso.solicitud_insumo_id || null,
        producto_referencia: egreso.producto_referencia || null,
        comprobante_url: egreso.comprobante_url || null,
        registrado_por: egreso.registrado_por || null,
        notas: egreso.notas || null,
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase!.from('egresos_taller').upsert(payload, { onConflict: 'id' });
      if (error) {
        console.warn('Error saving egreso:', error.message);
        return false;
      }
      this.broadcastChange('egreso', 'upsert');
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      return true;
    } catch {
      return false;
    }
  },

  async deleteEgreso(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable() || !id) return false;
    try {
      const { error } = await supabase!.from('egresos_taller').delete().eq('id', id);
      if (error) return false;
      this.broadcastChange('egreso', 'delete');
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      return true;
    } catch {
      return false;
    }
  }
};
