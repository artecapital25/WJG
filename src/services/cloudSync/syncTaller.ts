import { supabase } from '../supabaseClient';
import type {
  Resina,
  RegistroProduccionInterna,
  Insumo,
  Cliente,
  OrdenTrabajo,
  CuentaCobro,
  TareaEquipo,
  SolicitudInsumo,
  EstadoOT,
  ConsumoRealProduccion,
  PromedioConsumoReal
} from '../../types';
import { normalizeOwnerName, DEFAULT_WORKSHOP_OPERATOR } from '../../utils/salesOwnership';
import { isImageProofRef } from '../paymentProofStorageService';
import {
  type CloudSyncContext,
  UUID_REGEX,
  ensureValidUuid,
  lastOrderSaveErrorMap,
  isPermanentDbError
} from './syncShared';

export const syncTallerMethods = {
  // 4. Traer Órdenes de Trabajo desde la Nube
  async fetchOrdenes(this: CloudSyncContext): Promise<OrdenTrabajo[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('ordenes_trabajo')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Error fetching ordenes_trabajo:', error);
        return null;
      }

      if (!data || data.length === 0) return [];

      const dbToUiEstadoMap: Record<string, EstadoOT> = {
        'COTIZACION': 'En Cola',
        'EN_COLA_OT': 'En Cola',
        'IMPRESION': 'Imprimiendo',
        'CURADO': 'Curado',
        'PINTADO_ARMADO': 'Pintura y Armado',
        'CONTROL_CALIDAD': 'Control de Calidad',
        'ENTREGADO': 'Entregado',
        'CANCELADO': 'Listo para Entrega',
        'En Cola': 'En Cola',
        'Imprimiendo': 'Imprimiendo',
        'Curado': 'Curado',
        'Pintura y Armado': 'Pintura y Armado',
        'Control de Calidad': 'Control de Calidad',
        'Listo para Entrega': 'Listo para Entrega',
        'Entregado': 'Entregado'
      };

      const parseOtMeta = (rawText?: string | null): { clean: string; meta: Record<string, any> } => {
        if (!rawText || typeof rawText !== 'string') return { clean: '', meta: {} };
        const prefix = '<!-- WJ_OT_META:';
        const suffix = ':WJ_OT_META -->';
        const start = rawText.indexOf(prefix);
        const end = rawText.indexOf(suffix);
        if (start !== -1 && end > start) {
          try {
            const parsed = JSON.parse(decodeURIComponent(rawText.substring(start + prefix.length, end)));
            const clean = rawText.replace(/<!-- WJ_OT_META:[\s\S]*?:WJ_OT_META -->/g, '').trim();
            return { clean, meta: parsed || {} };
          } catch (_) {}
        }
        return { clean: rawText, meta: {} };
      };

      return data.map((row: any): OrdenTrabajo => {
        const descParsed = parseOtMeta(row.item_descripcion);
        const obsParsed = parseOtMeta(row.observaciones);
        const meta = { ...obsParsed.meta, ...descParsed.meta };

        const dbEstadoRaw = row.estado_actual || row.estado;
        let estadoFinal: EstadoOT;
        if (dbEstadoRaw) {
          if (dbEstadoRaw === 'CONTROL_CALIDAD' && meta.estado_ui === 'Listo para Entrega') {
            estadoFinal = 'Listo para Entrega';
          } else {
            estadoFinal = dbToUiEstadoMap[dbEstadoRaw] || (meta.estado_ui as EstadoOT) || 'En Cola';
          }
        } else {
          estadoFinal = dbToUiEstadoMap[meta.estado_ui] || 'En Cola';
        }

        const rawTotal = (row.total_ot !== null && row.total_ot !== undefined)
          ? Number(row.total_ot)
          : (row.precio_cobrado !== null && row.precio_cobrado !== undefined
            ? Number(row.precio_cobrado)
            : (meta.total !== undefined ? Number(meta.total) : 0));
        // Resolución estricta de abono desde columnas SQL reales primero (SSOT), preservando 0 tras reversiones
        const rawAbono = (row.total_abonado !== null && row.total_abonado !== undefined)
          ? Number(row.total_abonado)
          : (row.abono !== null && row.abono !== undefined
            ? Number(row.abono)
            : (meta.abono !== undefined ? Number(meta.abono) : 0));
        const total = isNaN(rawTotal) ? 0 : rawTotal;
        const abono = isNaN(rawAbono) ? 0 : Math.max(0, rawAbono);
        const saldo = (row.saldo_pendiente !== null && row.saldo_pendiente !== undefined)
          ? Math.max(0, Number(row.saldo_pendiente))
          : (meta.saldo_pendiente !== undefined ? Math.max(0, Number(meta.saldo_pendiente)) : Math.max(0, total - abono));

        const estadoPagoFinal: any = row.estado_pago || meta.estado_pago || (saldo <= 0 && total > 0 ? 'Pagado Total' : (abono > 0 ? 'Abono Parcial' : 'Pendiente'));

        const rawOperador = String(row.operador_asignado || '').trim();
        const operadorNormalizado = !rawOperador || ['Operador 3D', 'Juan (Taller)'].includes(rawOperador)
          ? DEFAULT_WORKSHOP_OPERATOR
          : rawOperador;

        return {
          id: row.id,
          numero_ot: row.numero_ot,
          cotizacion_id: meta.cotizacion_id || row.cotizacion_id || '',
          cotizacion_numero: meta.cotizacion_numero || row.cotizacion_numero || '',
          cliente_id: row.cliente_id || undefined,
          cliente_nombre: row.cliente_nombre || 'Cliente General',
          cliente_telefono: row.cliente_telefono || '',
          item_nombre: row.item_nombre || descParsed.clean || 'Pieza 3D',
          cantidad: Number(row.cantidad) || 1,
          estado: estadoFinal,
          operador_asignado: operadorNormalizado,
          vendedor_responsable: normalizeOwnerName(meta.vendedor_responsable || row.vendedor_responsable) || undefined,
          vendedor_responsable_id: meta.vendedor_responsable_id || row.vendedor_responsable_id || undefined,
          ultima_actividad_at: row.ultima_actividad_at || meta.ultima_actividad_at || row.updated_at || row.created_at || undefined,
          tracking_token: row.tracking_token || undefined,
          stl_url: row.stl_url || undefined,
          fecha_creacion: row.created_at || new Date().toISOString(),
          tiempo_impresion_min: meta.tiempo_impresion_min !== undefined ? Number(meta.tiempo_impresion_min) : 0,
          tiempo_armado_min: meta.tiempo_armado_min !== undefined ? Number(meta.tiempo_armado_min) : 0,
          tiempo_pintura_min: meta.tiempo_pintura_min !== undefined ? Number(meta.tiempo_pintura_min) : 0,
          peso_estimado_g: meta.peso_estimado_g !== undefined ? Number(meta.peso_estimado_g) : 0,
          tecnologia: meta.tecnologia || undefined,
          resina_id: meta.resina_id || undefined,
          resina_nombre: meta.resina_nombre || 'Resina Standard',
          filamento_id: meta.filamento_id || undefined,
          filamento_nombre: meta.filamento_nombre || undefined,
          maquina_nombre: meta.maquina_nombre || 'Anycubic MONO 4',
          va_pintado: Boolean(meta.va_pintado),
          tiene_empaque: Boolean(meta.tiene_empaque),
          detalles_tecnicos: descParsed.clean || obsParsed.clean || '',
          pos_venta_id: meta.pos_venta_id || row.pos_venta_id || undefined,
          pos_item_id: meta.pos_item_id || row.pos_item_id || undefined,
          grupo_vinculado_id: meta.grupo_vinculado_id || row.grupo_vinculado_id || undefined,
          grupo_vinculado_indice: meta.grupo_vinculado_indice ?? row.grupo_vinculado_indice ?? undefined,
          grupo_vinculado_total: meta.grupo_vinculado_total ?? row.grupo_vinculado_total ?? undefined,
          precio_cobrado: total,
          abono,
          saldo_pendiente: saldo,
          estado_pago: estadoPagoFinal,
          metodo_pago: meta.metodo_pago || row.metodo_pago || 'Bre-B',
          comprobante_pago: row.comprobante_pago || undefined,
          referencia_pago: row.referencia_pago || meta.referencia_pago || (!isImageProofRef(row.comprobante_pago) ? (row.comprobante_pago || undefined) : undefined),
          comprobante_url: row.comprobante_url || meta.comprobante_url || (isImageProofRef(row.comprobante_pago) ? (row.comprobante_pago || undefined) : undefined),
          inventario_descontado: meta.inventario_descontado !== undefined ? Boolean(meta.inventario_descontado) : Boolean(row.inventario_descontado),
          horometro_registrado: meta.horometro_registrado !== undefined ? Boolean(meta.horometro_registrado) : Boolean(row.horometro_registrado),
          costo_real_acumulado: meta.costo_real_acumulado !== undefined ? Number(meta.costo_real_acumulado) : (row.costo_real_acumulado !== undefined ? Number(row.costo_real_acumulado) : 0),
          fotos_avance: Array.isArray(row.fotos_avance)
            ? row.fotos_avance
            : (Array.isArray(meta.fotos_avance) ? meta.fotos_avance : undefined)
        };
      });
    } catch (e) {
      console.warn('Exception in fetchOrdenes:', e);
      return null;
    }
  },

  // 5. Derivar Cuentas de Cobro desde Órdenes de Trabajo (Ledger Unificado sin doble consulta)
  mapOrdenesToCuentas(this: CloudSyncContext, ordenes: OrdenTrabajo[]): CuentaCobro[] {
    return ordenes.map((ot): CuentaCobro => {
      const total = Number(ot.precio_cobrado) || 0;
      const abono = Math.max(0, Number(ot.abono) || 0);
      const saldo = ot.saldo_pendiente !== undefined ? Math.max(0, Number(ot.saldo_pendiente)) : Math.max(0, total - abono);
      const numOT = ot.numero_ot || 'OT-000';
      const numCC = numOT.startsWith('CC-') ? numOT : `CC-${numOT.replace(/^OT-/, '')}`;

      return {
        id: ot.id,
        numero_cc: numCC,
        cotizacion_id: ot.cotizacion_id || '',
        cotizacion_numero: ot.cotizacion_numero || '',
        pos_venta_id: ot.pos_venta_id || undefined,
        cliente: {
          id: ot.cliente_id || `cli-${ot.id}`,
          codigo: 1,
          nombre: ot.cliente_nombre || 'Cliente General',
          nit_cc: '',
          telefono: ot.cliente_telefono || '',
          correo: ''
        },
        fecha_emision: (ot.fecha_creacion || new Date().toISOString()).slice(0, 10),
        items_resumen: ot.item_nombre || ot.detalles_tecnicos || 'Servicios de Impresión 3D y Manufactura',
        total,
        abono,
        saldo_pendiente: saldo,
        estado_pago: ot.estado_pago || (saldo <= 0 && total > 0 ? 'Pagado Total' : (abono > 0 ? 'Abono Parcial' : 'Pendiente')),
        metodo_pago: ot.metodo_pago || 'Bre-B',
        referencia_pago: ot.referencia_pago || (!isImageProofRef(ot.comprobante_pago) ? (ot.comprobante_pago || undefined) : undefined),
        comprobante_url: ot.comprobante_url || (isImageProofRef(ot.comprobante_pago) ? (ot.comprobante_pago || undefined) : undefined),
        vendedor_responsable: ot.vendedor_responsable || undefined,
        ultima_actividad_at: ot.ultima_actividad_at || ot.fecha_creacion || undefined
      };
    });
  },

  async fetchCuentas(this: CloudSyncContext): Promise<CuentaCobro[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const ordenes = await this.fetchOrdenes();
      if (ordenes === null) return null;
      return this.mapOrdenesToCuentas(ordenes);
    } catch (e) {
      console.warn('Exception in fetchCuentas:', e);
      return [];
    }
  },

  // 6. Guardar o Actualizar una Orden de Trabajo (OT) en Supabase (Core V3 + Exención POS/Fiado + Diagnóstico de error)
  async saveOrdenTrabajoDetailed(
    this: CloudSyncContext,
    ot: OrdenTrabajo,
    isFlushingQueue: boolean = false
  ): Promise<{ success: boolean; error?: string; isBusinessError?: boolean }> {
    const otKey = ot.numero_ot || ot.id || '';
    if (!this.isAvailable()) {
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'orden', payload: ot });
      return { success: false, error: 'Sin conexión a Supabase.', isBusinessError: false };
    }
    try {
      const totalOtCalc = Number(ot.precio_cobrado || (ot.abono || 0) + (ot.saldo_pendiente || 0) || 0);
      const totalAbonadoCalc = Math.max(0, Number(ot.abono ?? 0));
      const saldoCalc = ot.saldo_pendiente !== undefined ? Math.max(0, Number(ot.saldo_pendiente)) : Math.max(0, totalOtCalc - totalAbonadoCalc);
      const esExentaCredito = /fiado|cr[eé]dito/i.test(ot.estado_pago || '');

      const estadoMap: Record<string, string> = {
        'En Cola': 'EN_COLA_OT',
        'Imprimiendo': 'IMPRESION',
        'Curado': 'CURADO',
        'Pintura y Armado': 'PINTADO_ARMADO',
        'Control de Calidad': 'CONTROL_CALIDAD',
        'Listo para Entrega': 'CONTROL_CALIDAD',
        'Entregado': 'ENTREGADO',
        'Cancelado': 'CANCELADO'
      };

      let estadoDb = estadoMap[ot.estado] || 'EN_COLA_OT';
      // Regla de integridad DB (Opción B): solo restringir ENTREGADO si NO es POS ni Fiado / Crédito
      if (estadoDb === 'ENTREGADO' && saldoCalc > 0 && !esExentaCredito) {
        estadoDb = 'CONTROL_CALIDAD';
      }

      const vendedorRespCanonico = normalizeOwnerName(ot.vendedor_responsable);
      const operadorOt = !ot.operador_asignado || ['Operador 3D', 'Juan (Taller)'].includes(ot.operador_asignado)
        ? DEFAULT_WORKSHOP_OPERATOR
        : ot.operador_asignado;
      const nowIsoOt = new Date().toISOString();

      const rawDesc = (ot.detalles_tecnicos || ot.item_nombre || 'Pieza 3D').replace(/<!-- WJ_OT_META:[\s\S]*?:WJ_OT_META -->/g, '').trim();
      const otMeta = {
        cotizacion_id: ot.cotizacion_id || '',
        cotizacion_numero: ot.cotizacion_numero || '',
        pos_venta_id: ot.pos_venta_id || '',
        pos_item_id: ot.pos_item_id || undefined,
        grupo_vinculado_id: ot.grupo_vinculado_id || undefined,
        grupo_vinculado_indice: ot.grupo_vinculado_indice ?? undefined,
        grupo_vinculado_total: ot.grupo_vinculado_total ?? undefined,
        vendedor_responsable: vendedorRespCanonico || undefined,
        vendedor_responsable_id: ot.vendedor_responsable_id || undefined,
        ultima_actividad_at: ot.ultima_actividad_at || nowIsoOt,
        total: totalOtCalc,
        abono: totalAbonadoCalc,
        saldo_pendiente: saldoCalc,
        estado_ui: ot.estado,
        estado_pago: ot.estado_pago || (saldoCalc <= 0 && totalOtCalc > 0 ? 'Pagado Total' : (totalAbonadoCalc > 0 ? 'Abono Parcial' : 'Pendiente')),
        metodo_pago: ot.metodo_pago || 'Bre-B',
        referencia_pago: ot.referencia_pago || undefined,
        comprobante_url: ot.comprobante_url || undefined,
        tiempo_impresion_min: ot.tiempo_impresion_min || 0,
        tiempo_armado_min: ot.tiempo_armado_min || 0,
        tiempo_pintura_min: ot.tiempo_pintura_min || 0,
        peso_estimado_g: ot.peso_estimado_g || 0,
        tecnologia: ot.tecnologia || undefined,
        resina_id: ot.resina_id || undefined,
        resina_nombre: ot.resina_nombre || undefined,
        filamento_id: ot.filamento_id || undefined,
        filamento_nombre: ot.filamento_nombre || undefined,
        maquina_nombre: ot.maquina_nombre || undefined,
        va_pintado: Boolean(ot.va_pintado),
        tiene_empaque: Boolean(ot.tiene_empaque),
        inventario_descontado: Boolean(ot.inventario_descontado),
        horometro_registrado: Boolean(ot.horometro_registrado),
        costo_real_acumulado: Number(ot.costo_real_acumulado) || 0,
        fotos_avance: Array.isArray(ot.fotos_avance) && ot.fotos_avance.length > 0 ? ot.fotos_avance.slice(0, 6) : undefined
      };
      const metaTag = `<!-- WJ_OT_META:${encodeURIComponent(JSON.stringify(otMeta))}:WJ_OT_META -->`;
      const descConMeta = `${rawDesc}\n${metaTag}`.trim();

      const payloadV3: any = {
        numero_ot: ot.numero_ot,
        cliente_id: (ot.cliente_id && UUID_REGEX.test(ot.cliente_id)) ? ot.cliente_id : null,
        cliente_nombre: ot.cliente_nombre || 'Cliente',
        cliente_telefono: ot.cliente_telefono || 'Sin teléfono',
        item_nombre: ot.item_nombre || null,
        item_descripcion: descConMeta,
        cantidad: Number(ot.cantidad) || 1,
        total_ot: totalOtCalc,
        abono: totalAbonadoCalc,
        total_abonado: totalAbonadoCalc,
        estado_actual: estadoDb,
        estado_pago: otMeta.estado_pago,
        pos_venta_id: ot.pos_venta_id || null,
        stl_url: ot.stl_url || null,
        cotizacion_id: (ot.cotizacion_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ot.cotizacion_id)) ? ot.cotizacion_id : null
      };

      if (ot.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ot.id)) {
        payloadV3.id = ot.id;
      }

      const payloadV3Extended = {
        ...payloadV3,
        operador_asignado: operadorOt,
        vendedor_responsable: vendedorRespCanonico || null,
        vendedor_responsable_id: (ot.vendedor_responsable_id && UUID_REGEX.test(ot.vendedor_responsable_id)) ? ot.vendedor_responsable_id : null,
        ultima_actividad_at: ot.ultima_actividad_at || nowIsoOt,
        pos_item_id: ot.pos_item_id || null,
        grupo_vinculado_id: ot.grupo_vinculado_id || null,
        grupo_vinculado_indice: ot.grupo_vinculado_indice ?? null,
        grupo_vinculado_total: ot.grupo_vinculado_total ?? null,
        inventario_descontado: Boolean(ot.inventario_descontado),
        horometro_registrado: Boolean(ot.horometro_registrado),
        costo_real_acumulado: Number(ot.costo_real_acumulado) || 0,
        fotos_avance: Array.isArray(ot.fotos_avance) ? ot.fotos_avance.slice(0, 6) : [],
        referencia_pago: ot.referencia_pago || null,
        comprobante_url: ot.comprobante_url || null,
        comprobante_pago: ot.comprobante_pago || ot.referencia_pago || null
      };

      // Intento en Core V3 (con columnas extendidas y fallback limpio ante columnas faltantes)
      let { error: errV3 } = await supabase!
        .from('ordenes_trabajo')
        .upsert(payloadV3Extended, { onConflict: 'numero_ot' });

      if (errV3 && (errV3.code === 'PGRST204' || errV3.code === '42703' || /column/i.test(errV3.message || ''))) {
        const retryV3 = await supabase!
          .from('ordenes_trabajo')
          .upsert(payloadV3, { onConflict: 'numero_ot' });
        errV3 = retryV3.error;
      }

      if (!errV3) {
        if (otKey) lastOrderSaveErrorMap.delete(otKey);
        this.broadcastChange('orden', 'upsert');
        return { success: true };
      }

      // Si Supabase rechazó por regla de negocio / RLS / validación, NO reintentar ni encolar en Outbox
      if (isPermanentDbError(errV3)) {
        const errMsg = errV3.message || 'Operación rechazada por la base de datos.';
        if (otKey) lastOrderSaveErrorMap.set(otKey, { error: errMsg, isBusinessError: true });
        console.warn('[saveOrdenTrabajo] Error permanente de negocio/esquema:', errMsg);
        return { success: false, error: errMsg, isBusinessError: true };
      }

      // Fallback para esquema legado solo si el fallo NO fue de negocio
      const payloadLegacy: any = {
        numero_ot: ot.numero_ot,
        cliente_nombre: ot.cliente_nombre,
        cliente_telefono: ot.cliente_telefono || null,
        item_nombre: ot.item_nombre,
        cantidad: ot.cantidad,
        estado: ot.estado,
        operador_asignado: operadorOt,
        observaciones: descConMeta,
        cotizacion_id: (ot.cotizacion_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ot.cotizacion_id)) ? ot.cotizacion_id : null,
        pos_venta_id: ot.pos_venta_id || null,
        precio_cobrado: ot.precio_cobrado || null,
        abono: totalAbonadoCalc,
        estado_pago: otMeta.estado_pago,
        metodo_pago: ot.metodo_pago || 'Bre-B',
        comprobante_pago: ot.comprobante_pago || null
      };

      const { error: errLegacy } = await supabase!
        .from('ordenes_trabajo')
        .upsert(payloadLegacy, { onConflict: 'numero_ot' });

      if (!errLegacy) {
        if (otKey) lastOrderSaveErrorMap.delete(otKey);
        this.broadcastChange('orden', 'upsert');
        return { success: true };
      }

      if (isPermanentDbError(errLegacy)) {
        const errMsg = errLegacy.message || errV3.message || 'Operación rechazada por la base de datos.';
        if (otKey) lastOrderSaveErrorMap.set(otKey, { error: errMsg, isBusinessError: true });
        return { success: false, error: errMsg, isBusinessError: true };
      }

      if (!isFlushingQueue) {
        this.enqueueOutboxTask({ type: 'orden', payload: ot });
      }
      return { success: false, error: errLegacy.message || errV3.message, isBusinessError: false };
    } catch (e: any) {
      console.warn('Exception saving OT to cloud:', e);
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'orden', payload: ot });
      return { success: false, error: e?.message || 'Error de conexión guardando OT', isBusinessError: false };
    }
  },

  async saveOrdenTrabajo(this: CloudSyncContext, ot: OrdenTrabajo, isFlushingQueue: boolean = false): Promise<boolean> {
    const res = await this.saveOrdenTrabajoDetailed(ot, isFlushingQueue);
    return res.success;
  },

  // 6.1 Eliminar una Orden de Trabajo (OT) de Supabase
  async deleteOrdenTrabajo(this: CloudSyncContext, id: string, numero_ot?: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const isUuid = Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));
      let query = supabase!.from('ordenes_trabajo').delete();
      if (numero_ot && isUuid) {
        query = query.or(`id.eq.${id},numero_ot.eq.${numero_ot}`);
      } else if (numero_ot) {
        query = query.eq('numero_ot', numero_ot);
      } else if (isUuid) {
        query = query.eq('id', id);
      } else {
        return false;
      }
      const { error } = await query;
      if (error) {
        console.warn('Error deleting OT from cloud:', error);
        return false;
      }
      this.broadcastChange('orden', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception deleting OT from cloud:', e);
      return false;
    }
  },

  // 7. Guardar o Actualizar una Cuenta de Cobro en Supabase (vinculación exacta sin inventar códigos OT)
  async saveCuentaCobro(this: CloudSyncContext, cc: CuentaCobro, isFlushingQueue: boolean = false): Promise<boolean> {
    if (!this.isAvailable()) {
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'cuenta', payload: cc });
      return false;
    }
    try {
      const updatePayload: any = {
        total_abonado: Math.max(0, Number(cc.abono) || 0),
        estado_pago: cc.estado_pago,
        updated_at: new Date().toISOString()
      };

      const isUuidId = Boolean(cc.id && UUID_REGEX.test(cc.id));
      const explicitOtInResumen = cc.items_resumen?.match(/\b(OT-\d+)\b/i)?.[1];
      const explicitNumeroOt = cc.numero_cc?.startsWith('OT-') ? cc.numero_cc : explicitOtInResumen;

      if (isUuidId) {
        const { error } = await supabase!
          .from('ordenes_trabajo')
          .update(updatePayload)
          .eq('id', cc.id);
        if (error && !isFlushingQueue) {
          this.enqueueOutboxTask({ type: 'cuenta', payload: cc });
        }
        if (!error) this.broadcastChange('cuenta', 'upsert');
        return !error;
      }

      if (explicitNumeroOt) {
        const { error } = await supabase!
          .from('ordenes_trabajo')
          .update(updatePayload)
          .eq('numero_ot', explicitNumeroOt);
        if (error && !isFlushingQueue) {
          this.enqueueOutboxTask({ type: 'cuenta', payload: cc });
        }
        if (!error) this.broadcastChange('cuenta', 'upsert');
        return !error;
      }

      // Cuenta de cobro independiente sin OT específica: no sobrescribir órdenes ajenas
      this.broadcastChange('cuenta', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception saving CC to cloud:', e);
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'cuenta', payload: cc });
      return false;
    }
  },

  // Eliminar Cuenta de Cobro en Supabase (sincronizado con ordenes_trabajo / abonos_pagos)
  async deleteCuentaCobro(this: CloudSyncContext, _id: string, numero_cc?: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const numeroOT = numero_cc?.replace(/^CC-/, 'OT-') || numero_cc;
      if (numeroOT) {
        // En el esquema canónico v3, las cuentas de cobro se derivan de ordenes_trabajo y abonos_pagos.
        // Si se elimina una cuenta, limpiamos los abonos registrados con esa referencia
        await supabase!
          .from('abonos_pagos')
          .delete()
          .eq('referencia_transaccion', numero_cc);
      }
      this.broadcastChange('cuenta', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception in deleteCuentaCobro:', e);
      return false;
    }
  },

  // 13. Traer Tareas de Equipo desde Supabase
  async fetchTareasEquipo(this: CloudSyncContext): Promise<TareaEquipo[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('tareas_equipo')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Tabla tareas_equipo en Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];

      return data.map((row: any): TareaEquipo => ({
        id: row.id,
        titulo: row.titulo,
        descripcion: row.descripcion || '',
        asignado_a: row.asignado_a as any,
        tipo: (row.tipo_tarea || 'puntual') as any,
        frecuencia: row.frecuencia as any,
        prioridad: (row.prioridad || 'media') as any,
        completada: row.estado === 'completada',
        fecha_limite: row.fecha_limite || undefined,
        fecha_creacion: row.created_at ? row.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10),
        porcentaje_completado: typeof row.porcentaje_completado === 'number' ? row.porcentaje_completado : 0,
        ultimo_avance_at: row.ultimo_avance_at || undefined
      }));
    } catch (e) {
      console.warn('Exception in fetchTareasEquipo:', e);
      return null;
    }
  },

  // 14. Guardar o Actualizar una Tarea de Equipo en Supabase
  async saveTareaEquipo(this: CloudSyncContext, tarea: TareaEquipo): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const payload: Record<string, any> = {
        id: tarea.id,
        titulo: tarea.titulo,
        descripcion: tarea.descripcion || null,
        asignado_a: tarea.asignado_a,
        tipo_tarea: tarea.tipo,
        frecuencia: tarea.frecuencia || null,
        prioridad: tarea.prioridad,
        estado: tarea.completada ? 'completada' : 'pendiente',
        fecha_limite: tarea.fecha_limite || null,
        porcentaje_completado: typeof tarea.porcentaje_completado === 'number' ? tarea.porcentaje_completado : 0,
        ultimo_avance_at: tarea.ultimo_avance_at || null,
        creado_por: 'Equipo WJGEEKS',
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase!
        .from('tareas_equipo')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        console.warn('Error saving tarea_equipo in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('tarea', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveTareaEquipo:', e);
      return false;
    }
  },

  // 15. Eliminar una Tarea de Equipo en Supabase
  async deleteTareaEquipo(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!
        .from('tareas_equipo')
        .delete()
        .eq('id', id);

      if (error) {
        console.warn('Error deleting tarea_equipo in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('tarea', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception in deleteTareaEquipo:', e);
      return false;
    }
  },

  // 16. Traer Solicitudes de Insumos (S.O.S) desde Supabase
  async fetchSolicitudesInsumos(this: CloudSyncContext): Promise<SolicitudInsumo[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('solicitudes_insumos')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Tabla solicitudes_insumos en Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];

      return data.map((row: any): SolicitudInsumo => ({
        id: row.id,
        insumo_nombre: row.insumo_nombre,
        categoria: row.categoria || undefined,
        cantidad: Number(row.cantidad) || 1,
        unidad: row.unidad || 'und',
        urgencia: (row.urgencia || 'normal') as any,
        solicitado_por: row.solicitado_por as any,
        encargado_compra: (row.encargado_compra || 'Wendy') as any,
        estado: (row.estado || 'pendiente') as any,
        enlace_compra: row.enlace_compra || undefined,
        proveedor_sugerido: row.proveedor_sugerido || undefined,
        notas: row.notas || undefined,
        fecha_solicitud: row.created_at ? row.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10),
        fecha_atendida: row.fecha_atendida || undefined,
        tipo_compra: (row.tipo_compra || undefined) as any,
        plataforma_tienda: row.plataforma_tienda || undefined,
        numero_pedido: row.numero_pedido || undefined,
        transportadora: row.transportadora || undefined,
        numero_guia: row.numero_guia || undefined,
        enlace_rastreo: row.enlace_rastreo || undefined,
        fecha_estimada_llegada: row.fecha_estimada_llegada || undefined,
        costo_estimado: row.costo_estimado !== undefined && row.costo_estimado !== null ? Number(row.costo_estimado) : undefined,
        costo_real: row.costo_real !== undefined && row.costo_real !== null ? Number(row.costo_real) : undefined,
        origen_tipo: (row.origen_tipo || 'manual') as any,
        catalogo_tipo: (row.catalogo_tipo || undefined) as any,
        catalogo_item_id: row.catalogo_item_id || undefined,
        stock_reabastecido: Boolean(row.stock_reabastecido)
      }));
    } catch (e) {
      console.warn('Exception in fetchSolicitudesInsumos:', e);
      return null;
    }
  },

  // 17. Guardar o Actualizar Solicitud de Insumo en Supabase (con fallback defensivo ante columnas pendientes)
  async saveSolicitudInsumo(this: CloudSyncContext, solicitud: SolicitudInsumo): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const basePayload = {
        id: solicitud.id,
        insumo_nombre: solicitud.insumo_nombre,
        cantidad: solicitud.cantidad,
        unidad: solicitud.unidad,
        urgencia: solicitud.urgencia,
        solicitado_por: solicitud.solicitado_por,
        estado: solicitud.estado,
        enlace_compra: solicitud.enlace_compra || null,
        proveedor_sugerido: solicitud.proveedor_sugerido || null,
        notas: solicitud.notas || null,
        updated_at: new Date().toISOString()
      };

      const extendedPayload = {
        ...basePayload,
        encargado_compra: solicitud.encargado_compra || 'Wendy',
        categoria: solicitud.categoria || null,
        tipo_compra: solicitud.tipo_compra || 'internet',
        plataforma_tienda: solicitud.plataforma_tienda || null,
        numero_pedido: solicitud.numero_pedido || null,
        transportadora: solicitud.transportadora || null,
        numero_guia: solicitud.numero_guia || null,
        enlace_rastreo: solicitud.enlace_rastreo || null,
        fecha_estimada_llegada: solicitud.fecha_estimada_llegada || null,
        costo_estimado: Number(solicitud.costo_estimado) || 0,
        costo_real: Number(solicitud.costo_real) || 0,
        fecha_atendida: solicitud.fecha_atendida || null,
        origen_tipo: solicitud.origen_tipo || 'manual',
        catalogo_tipo: solicitud.catalogo_tipo || null,
        catalogo_item_id: solicitud.catalogo_item_id || null,
        stock_reabastecido: Boolean(solicitud.stock_reabastecido)
      };

      let { error } = await supabase!
        .from('solicitudes_insumos')
        .upsert(extendedPayload, { onConflict: 'id' });

      if (error && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message || ''))) {
        const retry = await supabase!
          .from('solicitudes_insumos')
          .upsert(basePayload, { onConflict: 'id' });
        error = retry.error;
      }

      if (error) {
        console.warn('Error saving solicitud_insumo in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('solicitud', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveSolicitudInsumo:', e);
      return false;
    }
  },

  // 17.1 Eliminar Solicitud de Insumo en Supabase
  async deleteSolicitudInsumo(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!
        .from('solicitudes_insumos')
        .delete()
        .eq('id', id);

      if (error) {
        console.warn('Error deleting solicitud_insumo in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('solicitud', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception in deleteSolicitudInsumo:', e);
      return false;
    }
  },

  // 20.04 Guardar Registro de Producción Interna en Supabase
  async saveProduccionInterna(this: CloudSyncContext, reg: RegistroProduccionInterna): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(reg.id);
      reg.id = validId;
      const payload = {
        id: validId,
        nombre_pieza: reg.nombre_pieza,
        motivo: reg.motivo,
        tecnologia: reg.tecnologia,
        material_id: reg.material_id,
        material_nombre: reg.material_nombre,
        peso_consumido_g: Number(reg.peso_consumido_g) || 0,
        tiempo_minutos: Number(reg.tiempo_minutos) || 0,
        costo_total_estimado: Number(reg.costo_total_estimado) || 0,
        maquina_id: reg.maquina_id || null,
        maquina_nombre: reg.maquina_nombre || null,
        fecha: reg.fecha || new Date().toISOString(),
        responsable: reg.responsable || 'Germán',
        notas: reg.notas || null
      };
      const { error } = await supabase!.from('produccion_interna').upsert(payload, { onConflict: 'id' });
      if (!error) this.broadcastChange('produccion_interna', 'upsert');
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 20.05 Traer Registros de Producción Interna desde Supabase
  async fetchProduccionInterna(this: CloudSyncContext): Promise<RegistroProduccionInterna[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('produccion_interna')
        .select('*')
        .order('fecha', { ascending: false });

      if (error) {
        console.warn('Info fetching produccion_interna from Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];
      return data.map((row: any): RegistroProduccionInterna => ({
        id: row.id,
        nombre_pieza: row.nombre_pieza || 'Pieza Interna',
        motivo: row.motivo || 'EXHIBICION',
        tecnologia: row.tecnologia || 'FDM_FILAMENTO',
        material_id: row.material_id || '',
        material_nombre: row.material_nombre || '',
        peso_consumido_g: Number(row.peso_consumido_g) || 0,
        tiempo_minutos: Number(row.tiempo_minutos) || 0,
        costo_total_estimado: Number(row.costo_total_estimado) || 0,
        maquina_id: row.maquina_id || undefined,
        maquina_nombre: row.maquina_nombre || undefined,
        fecha: row.fecha || new Date().toISOString(),
        responsable: row.responsable || 'Taller',
        notas: row.notas || ''
      }));
    } catch (e) {
      return null;
    }
  },

  async deleteProduccionInterna(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable() || !id) return false;
    try {
      const { error } = await supabase!.from('produccion_interna').delete().eq('id', id);
      if (error) {
        console.warn('Error deleting produccion_interna:', error.message);
        return false;
      }
      this.broadcastChange('produccion_interna', 'delete');
      return true;
    } catch {
      return false;
    }
  },

  // 26. Consumos Reales de Producción (Taller + Pintor) & Promedios para el Cotizador
  async fetchConsumosReales(this: CloudSyncContext): Promise<ConsumoRealProduccion[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('consumos_reales_produccion')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Info fetching consumos_reales_produccion:', error.message);
        return null;
      }
      return (data || []).map((row: any): ConsumoRealProduccion => ({
        id: row.id,
        orden_trabajo_id: row.orden_trabajo_id || '',
        cotizacion_id: row.cotizacion_id || undefined,
        numero_referencia: row.numero_referencia || '',
        etapa: row.etapa || 'TALLER_IMPRESION',
        tecnologia: row.tecnologia || 'SLA_RESINA',
        altura_referencia_mm: Number(row.altura_referencia_mm) || 0,
        cantidad_piezas: Number(row.cantidad_piezas) || 1,
        registrado_por_id: row.registrado_por_id || undefined,
        registrado_por_nombre: row.registrado_por_nombre || 'Equipo WJGEEKS',
        material_id: row.material_id || undefined,
        material_nombre: row.material_nombre || undefined,
        material_estimado_g: Number(row.material_estimado_g) || 0,
        material_real_g: Number(row.material_real_g) || 0,
        tiempo_real_impresion_min: Number(row.tiempo_real_impresion_min) || 0,
        tiempo_real_mano_obra_min: Number(row.tiempo_real_mano_obra_min) || 0,
        hubo_fallo: Boolean(row.hubo_fallo),
        piezas_fallidas: Number(row.piezas_fallidas) || 0,
        insumos_consumidos: Array.isArray(row.insumos_consumidos) ? row.insumos_consumidos : [],
        costo_material_real: Number(row.costo_material_real) || 0,
        costo_insumos_reales: Number(row.costo_insumos_reales) || 0,
        costo_mano_obra_real: Number(row.costo_mano_obra_real) || 0,
        costo_total_real: Number(row.costo_total_real) || 0,
        descontado_de_inventario: Boolean(row.descontado_de_inventario),
        notas: row.notas || undefined,
        created_at: row.created_at,
        updated_at: row.updated_at
      }));
    } catch (e) {
      console.warn('Exception in fetchConsumosReales:', e);
      return null;
    }
  },

  async saveConsumoReal(this: CloudSyncContext, consumo: ConsumoRealProduccion): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(consumo.id);
      consumo.id = validId;
      const payload = {
        id: validId,
        orden_trabajo_id: (consumo.orden_trabajo_id && UUID_REGEX.test(consumo.orden_trabajo_id)) ? consumo.orden_trabajo_id : null,
        cotizacion_id: (consumo.cotizacion_id && UUID_REGEX.test(consumo.cotizacion_id)) ? consumo.cotizacion_id : null,
        numero_referencia: consumo.numero_referencia,
        etapa: consumo.etapa,
        tecnologia: consumo.tecnologia || 'SLA_RESINA',
        altura_referencia_mm: Number(consumo.altura_referencia_mm) || 0,
        cantidad_piezas: Math.max(1, Number(consumo.cantidad_piezas) || 1),
        registrado_por_id: (consumo.registrado_por_id && UUID_REGEX.test(consumo.registrado_por_id)) ? consumo.registrado_por_id : null,
        registrado_por_nombre: consumo.registrado_por_nombre || 'Equipo WJGEEKS',
        material_id: consumo.material_id || null,
        material_nombre: consumo.material_nombre || null,
        material_estimado_g: Number(consumo.material_estimado_g) || 0,
        material_real_g: Number(consumo.material_real_g) || 0,
        tiempo_real_impresion_min: Math.round(Number(consumo.tiempo_real_impresion_min) || 0),
        tiempo_real_mano_obra_min: Math.round(Number(consumo.tiempo_real_mano_obra_min) || 0),
        hubo_fallo: Boolean(consumo.hubo_fallo),
        piezas_fallidas: Math.round(Number(consumo.piezas_fallidas) || 0),
        insumos_consumidos: Array.isArray(consumo.insumos_consumidos) ? consumo.insumos_consumidos : [],
        costo_material_real: Number(consumo.costo_material_real) || 0,
        costo_insumos_reales: Number(consumo.costo_insumos_reales) || 0,
        costo_mano_obra_real: Number(consumo.costo_mano_obra_real) || 0,
        costo_total_real: Number(consumo.costo_total_real) || 0,
        descontado_de_inventario: Boolean(consumo.descontado_de_inventario),
        notas: consumo.notas || null,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase!
        .from('consumos_reales_produccion')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        console.warn('Error saving consumo_real in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('consumo_real', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveConsumoReal:', e);
      return false;
    }
  },

  async deleteConsumoReal(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!
        .from('consumos_reales_produccion')
        .delete()
        .eq('id', id);
      if (!error) this.broadcastChange('consumo_real', 'delete');
      return !error;
    } catch (e) {
      console.warn('Exception in deleteConsumoReal:', e);
      return false;
    }
  },

  async fetchPromediosConsumoReal(this: CloudSyncContext): Promise<PromedioConsumoReal[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('vista_promedios_consumo_real')
        .select('*');
      if (error || !data) return null;
      return data.map((row: any): PromedioConsumoReal => ({
        tecnologia: row.tecnologia || 'SLA_RESINA',
        etapa: row.etapa || 'TALLER_IMPRESION',
        rango_altura: row.rango_altura || 'GENERAL',
        total_registros: Number(row.total_registros) || 0,
        desviacion_material_pct: Number(row.desviacion_material_pct) || 0,
        promedio_material_real_g: Number(row.promedio_material_real_g) || 0,
        promedio_insumos_extras_por_pieza: Number(row.promedio_insumos_extras_por_pieza) || 0,
        promedio_mano_obra_min_por_pieza: Number(row.promedio_mano_obra_min_por_pieza) || 0,
        tasa_fallo_real_pct: Number(row.tasa_fallo_real_pct) || 0
      }));
    } catch (e) {
      return null;
    }
  }
};
