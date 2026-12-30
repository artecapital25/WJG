import { supabase } from '../supabaseClient';
import type {
  Resina,
  VentaExpress,
  EstadoRevisionDocumento,
  ModoDescuentoStockPOS,
  ProductoStock,
  CuponDescuento,
  TratamientoAbonoOT
} from '../../types';
import { normalizarNitCc, normalizarCorreo } from '../../utils/customerClassification';
import { normalizeOwnerName } from '../../utils/salesOwnership';
import { uploadPaymentProof } from '../paymentProofStorageService';
import {
  type CloudSyncContext,
  UUID_REGEX,
  ensureValidUuid
} from './syncShared';

export const syncPOSMethods = {
  // 10. Traer Ventas Express (POS) desde Supabase
  async fetchVentasExpress(this: CloudSyncContext): Promise<VentaExpress[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('ventas_express')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        // Si la tabla aún no existe en Supabase, retorna null sin romper
        console.warn('Tabla ventas_express pendiente de migración en Supabase:', error.message);
        return null;
      }

      if (!data || data.length === 0) return [];

      return data.map((row: any): VentaExpress => {
        let subtotalVal = Number(row.subtotal) || Number(row.total) || 0;
        let ivaPorcentajeVal = Number(row.iva_porcentaje) || 0;
        let ivaMontoVal = Number(row.iva_monto) || 0;
        let notasLimpia = row.notas || '';
        let snapshotMeta: Record<string, any> = {};

        if (row.notas && row.notas.includes('<!-- WJ_POS_FISCAL:')) {
          try {
            const start = row.notas.indexOf('<!-- WJ_POS_FISCAL:') + '<!-- WJ_POS_FISCAL:'.length;
            const end = row.notas.indexOf(':WJ_POS_FISCAL -->');
            if (end > start) {
              const parsed = JSON.parse(decodeURIComponent(row.notas.substring(start, end)));
              snapshotMeta = parsed || {};
              subtotalVal = parsed.subtotal ?? subtotalVal;
              ivaPorcentajeVal = parsed.iva_porcentaje ?? ivaPorcentajeVal;
              ivaMontoVal = parsed.iva_monto ?? ivaMontoVal;
              notasLimpia = row.notas.replace(/<!-- WJ_POS_FISCAL:[\s\S]*?:WJ_POS_FISCAL -->/g, '').trim();
            }
          } catch (_) {}
        }

        const totalFinal = (row.total !== null && row.total !== undefined) ? Number(row.total) : (snapshotMeta.total !== undefined ? Number(snapshotMeta.total) : 0);
        const abonoFinal = (row.abono !== null && row.abono !== undefined) ? Number(row.abono) : (snapshotMeta.abono !== undefined ? Number(snapshotMeta.abono) : 0);
        const saldoFinal = (row.saldo_pendiente !== null && row.saldo_pendiente !== undefined)
          ? Number(row.saldo_pendiente)
          : (snapshotMeta.saldo_pendiente !== undefined ? Number(snapshotMeta.saldo_pendiente) : Math.max(0, totalFinal - abonoFinal));
        const estadoPagoFinal = row.estado_pago || snapshotMeta.estado_pago || (saldoFinal <= 0 && totalFinal > 0 ? 'Pagado Total' : abonoFinal > 0 ? 'Abono Parcial' : 'Pendiente');

        return {
          id: row.id,
          numero_venta: row.numero_venta,
          foto_url: row.foto_url || undefined,
          nombre_producto: row.nombre_producto || snapshotMeta.nombre_producto,
          cliente_id: row.cliente_id || snapshotMeta.cliente_id || undefined,
          cliente_nombre: row.cliente_nombre || snapshotMeta.cliente_nombre,
          cliente_telefono: row.cliente_telefono ?? snapshotMeta.cliente_telefono ?? '',
          cliente_nit_cc: row.cliente_nit_cc || snapshotMeta.cliente_nit_cc || undefined,
          cliente_correo: row.cliente_correo || snapshotMeta.cliente_correo || undefined,
          subtotal: subtotalVal,
          iva_porcentaje: ivaPorcentajeVal,
          iva_monto: ivaMontoVal,
          iva_regimen_nota: ivaPorcentajeVal === 0 ? 'Régimen Simple / No Responsable' : undefined,
          total: totalFinal,
          abono: abonoFinal,
          saldo_pendiente: saldoFinal,
          estado_pago: estadoPagoFinal as any,
          fecha_venta: row.fecha_venta || snapshotMeta.fecha_venta || new Date().toISOString().slice(0, 10),
          fecha_prometida_pago: row.fecha_prometida_pago || snapshotMeta.fecha_prometida_pago || undefined,
          cupon_codigo: row.cupon_codigo || snapshotMeta.cupon_codigo || undefined,
          cupon_descuento_monto: row.cupon_descuento_monto !== undefined ? Number(row.cupon_descuento_monto) : (snapshotMeta.cupon_descuento_monto !== undefined ? Number(snapshotMeta.cupon_descuento_monto) : undefined),
          notas: notasLimpia,
          metodo_pago: row.metodo_pago || snapshotMeta.metodo_pago || 'Bre-B',
          referencia_pago: row.referencia_pago || snapshotMeta.referencia_pago || undefined,
          comprobante_url: row.comprobante_url || snapshotMeta.comprobante_url || undefined,
          creado_por: normalizeOwnerName(row.creado_por ?? snapshotMeta.creado_por) || '',
          creado_por_id: snapshotMeta.creado_por_id || row.creado_por_id || undefined,
          ultima_actividad_at: row.ultima_actividad_at || snapshotMeta.ultima_actividad_at || row.updated_at || row.created_at || undefined,
          requiere_ot: snapshotMeta.requiere_ot !== undefined ? Boolean(snapshotMeta.requiere_ot) : Boolean(row.requiere_ot),
          estado_diseno: snapshotMeta.estado_diseno !== undefined ? (snapshotMeta.estado_diseno || undefined) : (row.estado_diseno || undefined),
          ot_id: snapshotMeta.ot_id !== undefined ? (snapshotMeta.ot_id || undefined) : (row.ot_id || undefined),
          ot_numero: snapshotMeta.ot_numero !== undefined ? (snapshotMeta.ot_numero || undefined) : (row.ot_numero || undefined),
          enlace_diseno: row.enlace_diseno || undefined,
          notas_diseno: row.notas_diseno || undefined,
          producto_stock_id: row.producto_stock_id || undefined,
          descontar_stock: row.descontar_stock !== undefined ? Boolean(row.descontar_stock) : undefined,
          modo_descuento_stock: (snapshotMeta.modo_descuento_stock || row.modo_descuento_stock || (row.descontar_stock ? 'inmediato' : 'ninguno')) as ModoDescuentoStockPOS,
          stock_descontado_definitivo: snapshotMeta.stock_descontado_definitivo !== undefined
            ? Boolean(snapshotMeta.stock_descontado_definitivo)
            : (row.stock_descontado_definitivo !== undefined ? Boolean(row.stock_descontado_definitivo) : Boolean(row.descontar_stock)),
          cantidad_vendida: row.cantidad_vendida !== undefined ? Number(row.cantidad_vendida) : undefined,
          tematica_ocasion: snapshotMeta.tematica_ocasion || row.tematica_ocasion || undefined,
          tarifa_id: snapshotMeta.tarifa_id || row.tarifa_id || undefined,
          estado_revision: (snapshotMeta.estado_revision || row.estado_revision || 'pendiente') as EstadoRevisionDocumento,
          revisado_por: snapshotMeta.revisado_por || row.revisado_por || undefined,
          revisado_at: snapshotMeta.revisado_at || row.revisado_at || undefined,
          items: Array.isArray(row.items_detalle) && row.items_detalle.length > 0
            ? row.items_detalle
            : (Array.isArray(snapshotMeta.items) && snapshotMeta.items.length > 0 ? snapshotMeta.items : undefined),
          estado_entrega: snapshotMeta.estado_entrega || row.estado_entrega || undefined,
          cantidad_entregada_total: snapshotMeta.cantidad_entregada_total !== undefined
            ? Number(snapshotMeta.cantidad_entregada_total)
            : (row.cantidad_entregada_total !== undefined && row.cantidad_entregada_total !== null ? Number(row.cantidad_entregada_total) : undefined),
          cantidad_pendiente_total: snapshotMeta.cantidad_pendiente_total !== undefined
            ? Number(snapshotMeta.cantidad_pendiente_total)
            : (row.cantidad_pendiente_total !== undefined && row.cantidad_pendiente_total !== null ? Number(row.cantidad_pendiente_total) : undefined),
          es_fiado: row.es_fiado !== undefined && row.es_fiado !== null ? Boolean(row.es_fiado) : Boolean(snapshotMeta.es_fiado),
          ot_ids: Array.isArray(row.ot_ids) && row.ot_ids.length > 0
            ? row.ot_ids
            : (Array.isArray(snapshotMeta.ot_ids) && snapshotMeta.ot_ids.length > 0 ? snapshotMeta.ot_ids : undefined),
          ot_numeros: Array.isArray(row.ot_numeros) && row.ot_numeros.length > 0
            ? row.ot_numeros
            : (Array.isArray(snapshotMeta.ot_numeros) && snapshotMeta.ot_numeros.length > 0 ? snapshotMeta.ot_numeros : undefined),
          cancelada_motivo: snapshotMeta.cancelada_motivo || undefined,
          cancelada_at: snapshotMeta.cancelada_at || undefined,
          cancelada_por: snapshotMeta.cancelada_por || undefined,
          tratamiento_abono_cancelacion: snapshotMeta.tratamiento_abono_cancelacion || undefined
        };
      });
    } catch (e) {
      console.warn('Exception in fetchVentasExpress:', e);
      return null;
    }
  },

  // 11. Guardar o Actualizar una Venta Express en Supabase (Persistencia Canónica Directa)
  async saveVentaExpress(this: CloudSyncContext, venta: VentaExpress, isFlushingQueue: boolean = false): Promise<{ success: boolean; data?: any; error?: string }> {
    if (!this.isAvailable()) {
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'venta_express', payload: venta });
      return { success: false, error: 'Supabase no está configurado o sin conexión.' };
    }

    try {
      const creadorCanonico = normalizeOwnerName(venta.creado_por) || '';
      const nowIsoPos = new Date().toISOString();

      // Migrar automáticamente fotos Base64 a Supabase Storage antes de persistir
      const uploadedDataUrlCache = new Map<string, string>();
      const uploadIfBase64 = async (src?: string): Promise<string | undefined> => {
        if (!src || typeof src !== 'string') return src;
        if (!src.startsWith('data:image/')) return src;
        const cached = uploadedDataUrlCache.get(src);
        if (cached) return cached;
        const url = await this.uploadFotoTaller(src, 'piezas');
        uploadedDataUrlCache.set(src, url);
        return url;
      };

      const fotoPrincipalUrl = await uploadIfBase64(venta.foto_url);
      let comprobanteUrlFinal = venta.comprobante_url;
      if (comprobanteUrlFinal && comprobanteUrlFinal.startsWith('data:image/')) {
        comprobanteUrlFinal = await uploadPaymentProof(comprobanteUrlFinal, venta.numero_venta || venta.id);
      }
      let itemsLimpias = Array.isArray(venta.items) ? venta.items : undefined;
      if (itemsLimpias && itemsLimpias.length > 0) {
        itemsLimpias = await Promise.all(
          itemsLimpias.map(async it => ({
            ...it,
            foto_url: await uploadIfBase64(it.foto_url)
          }))
        );
      }

      const snapshotPrefix = '<!-- WJ_POS_FISCAL:';
      const snapshotSuffix = ':WJ_POS_FISCAL -->';
      const rawNotas = (venta.notas || '').replace(/<!-- WJ_POS_FISCAL:[\s\S]*?:WJ_POS_FISCAL -->/g, '').trim();
      const fiscalData = {
        subtotal: venta.subtotal || venta.total,
        iva_porcentaje: venta.iva_porcentaje || 0,
        iva_monto: venta.iva_monto || 0,
        iva_regimen_nota: venta.iva_regimen_nota || 'Régimen Simple / No Responsable',
        referencia_pago: venta.referencia_pago || undefined,
        comprobante_url: comprobanteUrlFinal || undefined,
        cancelada_motivo: venta.cancelada_motivo || undefined,
        cancelada_at: venta.cancelada_at || undefined,
        cancelada_por: venta.cancelada_por || undefined,
        tratamiento_abono_cancelacion: venta.tratamiento_abono_cancelacion || undefined
      };
      const notasConFiscal = `${rawNotas ? `${rawNotas}\n` : ''}${snapshotPrefix}${encodeURIComponent(JSON.stringify(fiscalData))}${snapshotSuffix}`;

      const corePayload = {
        id: venta.id,
        numero_venta: venta.numero_venta,
        foto_url: fotoPrincipalUrl || null,
        nombre_producto: venta.nombre_producto,
        cliente_nombre: venta.cliente_nombre,
        cliente_telefono: venta.cliente_telefono || null,
        total: Number(venta.total) || 0,
        abono: Number(venta.abono) || 0,
        saldo_pendiente: Number(venta.saldo_pendiente) || 0,
        estado_pago: venta.estado_pago,
        fecha_venta: venta.fecha_venta,
        fecha_prometida_pago: venta.fecha_prometida_pago || null,
        notas: notasConFiscal,
        metodo_pago: venta.metodo_pago || 'Bre-B',
        creado_por: creadorCanonico,
        requiere_ot: Boolean(venta.requiere_ot),
        estado_diseno: venta.estado_diseno || null,
        ot_id: venta.ot_id || null,
        ot_numero: venta.ot_numero || null,
        tematica_ocasion: venta.tematica_ocasion || null,
        tarifa_id: venta.tarifa_id || null,
        modo_descuento_stock: venta.modo_descuento_stock || (venta.descontar_stock ? 'inmediato' : 'ninguno'),
        stock_descontado_definitivo: Boolean(venta.stock_descontado_definitivo),
        estado_revision: venta.estado_revision || 'pendiente',
        revisado_por: venta.revisado_por || null,
        revisado_at: venta.revisado_at || null
      };

      const fullPayload = {
        ...corePayload,
        cliente_id: (venta.cliente_id && UUID_REGEX.test(venta.cliente_id)) ? venta.cliente_id : null,
        cliente_nit_cc: normalizarNitCc(venta.cliente_nit_cc) || null,
        cliente_correo: normalizarCorreo(venta.cliente_correo) || null,
        enlace_diseno: venta.enlace_diseno || null,
        notas_diseno: venta.notas_diseno || null,
        producto_stock_id: venta.producto_stock_id || null,
        descontar_stock: Boolean(venta.descontar_stock),
        modo_descuento_stock: venta.modo_descuento_stock || (venta.descontar_stock ? 'inmediato' : 'ninguno'),
        stock_descontado_definitivo: Boolean(venta.stock_descontado_definitivo),
        cantidad_vendida: venta.cantidad_vendida || 1,
        tematica_ocasion: venta.tematica_ocasion || null,
        tarifa_id: venta.tarifa_id || null,
        estado_revision: venta.estado_revision || 'pendiente',
        revisado_por: venta.revisado_por || null,
        revisado_at: venta.revisado_at || null,
        creado_por_id: (venta.creado_por_id && UUID_REGEX.test(venta.creado_por_id)) ? venta.creado_por_id : null,
        ultima_actividad_at: venta.ultima_actividad_at || nowIsoPos,
        items_detalle: Array.isArray(itemsLimpias) ? itemsLimpias : [],
        estado_entrega: venta.estado_entrega || (venta.requiere_ot ? 'no_entregado' : 'entregado'),
        cantidad_entregada_total: venta.cantidad_entregada_total ?? (venta.requiere_ot ? 0 : (venta.cantidad_vendida || 1)),
        cantidad_pendiente_total: venta.cantidad_pendiente_total ?? (venta.requiere_ot ? (venta.cantidad_vendida || 1) : 0),
        es_fiado: Boolean(venta.es_fiado),
        cupon_codigo: venta.cupon_codigo || null,
        cupon_descuento_monto: Number(venta.cupon_descuento_monto) || 0,
        ot_ids: Array.isArray(venta.ot_ids) ? venta.ot_ids : (venta.ot_id ? [venta.ot_id] : []),
        ot_numeros: Array.isArray(venta.ot_numeros) ? venta.ot_numeros : (venta.ot_numero ? [venta.ot_numero] : []),
        referencia_pago: venta.referencia_pago || null,
        comprobante_url: comprobanteUrlFinal || null,
        updated_at: nowIsoPos
      };

      let { error } = await supabase!
        .from('ventas_express')
        .upsert(fullPayload, { onConflict: 'id' });

      if (error) {
        console.warn('Primary upsert venta_express falló, intentando corePayload:', error.message);
        const fallbackRes = await supabase!
          .from('ventas_express')
          .upsert(corePayload, { onConflict: 'id' });
        error = fallbackRes.error;
      }

      if (error) {
        console.warn('Error saving venta_express in Supabase:', error.message);
        if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'venta_express', payload: venta });
        return { success: false, error: error.message };
      }
      this.broadcastChange('venta_express', 'upsert');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated', { detail: { source: 'venta_express' } }));
      }
      return { success: true };
    } catch (e: any) {
      console.warn('Exception in saveVentaExpress:', e);
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'venta_express', payload: venta });
      return { success: false, error: e?.message || 'Error guardando venta' };
    }
  },

  // Eliminar Venta Express en Supabase (con rollback configurable de abonos contables y OTs vinculadas)
  async deleteVentaExpress(
    this: CloudSyncContext,
    id: string,
    numero_venta?: string,
    ot_id?: string,
    ot_numero?: string,
    opciones?: {
      cancelarOTs?: boolean;
      tratamientoAbono?: TratamientoAbonoOT;
      otIds?: string[];
      otNumeros?: string[];
    }
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.isAvailable()) return { success: false, error: 'Offline' };

    const tratamiento: TratamientoAbonoOT = opciones?.tratamientoAbono || 'purgar_prueba';
    const cancelarOTs = opciones?.cancelarOTs !== false;
    const allOtIds = Array.from(new Set([ot_id, ...(opciones?.otIds || [])].filter((v): v is string => Boolean(v))));
    const allOtNums = Array.from(new Set([ot_numero, ...(opciones?.otNumeros || [])].filter((v): v is string => Boolean(v))));

    try {
      // 1. Tratamiento de abonos en el Ledger Contable (abonos_pagos)
      try {
        const conds: string[] = [`pos_venta_id.eq.${id}`];
        if (numero_venta) conds.push(`pos_venta_id.eq.${numero_venta}`);
        allOtIds.forEach(oid => {
          if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(oid)) {
            conds.push(`orden_trabajo_id.eq.${oid}`);
          }
        });

        if (tratamiento === 'purgar_prueba') {
          await supabase!.from('abonos_pagos').delete().or(conds.join(','));
          if (numero_venta) {
            await supabase!.from('abonos_pagos').delete().ilike('nota', `%${numero_venta}%`);
          }
        } else if (tratamiento === 'retener_abono') {
          await supabase!
            .from('abonos_pagos')
            .update({ tipo_movimiento: 'RETENIDO_CANCELACION', pos_venta_id: null, orden_trabajo_id: null })
            .or(conds.join(','));
        } else {
          // devolver_abono: desvincula de la venta eliminada para conservar el historial contable de ingreso + egreso
          await supabase!
            .from('abonos_pagos')
            .update({ pos_venta_id: null, orden_trabajo_id: null })
            .or(conds.join(','));
        }
      } catch (eLedger) {
        console.warn('[deleteVentaExpress] Advertencia tratando abonos contables:', eLedger);
      }

      // 2. Eliminar OTs asociadas (todas las del grupo POS) si cancelarOTs es true
      if (cancelarOTs) {
        try {
          const otConds: string[] = [`pos_venta_id.eq.${id}`];
          if (numero_venta) otConds.push(`grupo_vinculado_id.eq.${numero_venta}`);
          allOtNums.forEach(num => otConds.push(`numero_ot.eq.${num}`));
          allOtIds.forEach(oid => {
            if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(oid)) {
              otConds.push(`id.eq.${oid}`);
            }
          });
          await supabase!.from('ordenes_trabajo').delete().or(otConds.join(','));
        } catch (eOT) {
          console.warn('[deleteVentaExpress] Advertencia limpiando OTs asociadas:', eOT);
        }
      }

      // 3. Eliminar la venta de la tabla ventas_express
      const { error } = await supabase!
        .from('ventas_express')
        .delete()
        .eq('id', id);

      if (error) {
        console.warn('Error deleting venta_express in Supabase:', error.message);
        return { success: false, error: error.message };
      }
      this.broadcastChange('venta_express', 'delete');
      this.broadcastChange('orden', 'delete');
      return { success: true };
    } catch (e: any) {
      console.warn('Exception in deleteVentaExpress:', e);
      return { success: false, error: e?.message || 'Error eliminando venta' };
    }
  },

  // Reconciliar cancelación (archivo sin borrado) de Venta POS en abonos_pagos y ordenes_trabajo
  async reconciliarCancelacionVentaPOS(this: CloudSyncContext, params: {
    id: string;
    numero_venta?: string;
    ot_id?: string;
    ot_numero?: string;
    cancelarOTs?: boolean;
    tratamientoAbono?: TratamientoAbonoOT;
    otIds?: string[];
    otNumeros?: string[];
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.isAvailable()) return { success: false, error: 'Offline' };
    const tratamiento: TratamientoAbonoOT = params.tratamientoAbono || 'purgar_prueba';
    const cancelarOTs = params.cancelarOTs !== false;
    const allOtIds = Array.from(new Set([params.ot_id, ...(params.otIds || [])].filter((v): v is string => Boolean(v))));
    const allOtNums = Array.from(new Set([params.ot_numero, ...(params.otNumeros || [])].filter((v): v is string => Boolean(v))));

    try {
      try {
        const conds: string[] = [`pos_venta_id.eq.${params.id}`];
        if (params.numero_venta) conds.push(`pos_venta_id.eq.${params.numero_venta}`);
        allOtIds.forEach(oid => {
          if (UUID_REGEX.test(oid)) conds.push(`orden_trabajo_id.eq.${oid}`);
        });

        if (tratamiento === 'purgar_prueba') {
          await supabase!.from('abonos_pagos').delete().or(conds.join(','));
          if (params.numero_venta) {
            await supabase!.from('abonos_pagos').delete().ilike('nota', `%${params.numero_venta}%`);
          }
        } else if (tratamiento === 'retener_abono') {
          await supabase!
            .from('abonos_pagos')
            .update({ tipo_movimiento: 'RETENIDO_CANCELACION', orden_trabajo_id: null })
            .or(conds.join(','));
        } else {
          await supabase!
            .from('abonos_pagos')
            .update({ orden_trabajo_id: null })
            .or(conds.join(','));
        }
      } catch (eLedger) {
        console.warn('[reconciliarCancelacionVentaPOS] Advertencia en abonos_pagos:', eLedger);
      }

      if (cancelarOTs) {
        try {
          const otConds: string[] = [`pos_venta_id.eq.${params.id}`];
          if (params.numero_venta) otConds.push(`grupo_vinculado_id.eq.${params.numero_venta}`);
          allOtNums.forEach(num => otConds.push(`numero_ot.eq.${num}`));
          allOtIds.forEach(oid => {
            if (UUID_REGEX.test(oid)) otConds.push(`id.eq.${oid}`);
          });
          await supabase!.from('ordenes_trabajo').delete().or(otConds.join(','));
          this.broadcastChange('orden', 'delete');
        } catch (eOT) {
          console.warn('[reconciliarCancelacionVentaPOS] Advertencia limpiando OTs:', eOT);
        }
      }
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Error reconciliando cancelación POS' };
    }
  },

  // 18. Traer Productos en Stock desde Supabase
  async fetchProductosStock(this: CloudSyncContext): Promise<ProductoStock[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('productos_stock')
        .select('*')
        .or('activo.eq.true,activo.is.null')
        .order('nombre', { ascending: true });

      if (error) {
        console.warn('Error fetching productos_stock:', error.message);
        return null;
      }
      return (data || []).map((row: any): ProductoStock => ({
        id: row.id,
        codigo: row.codigo || undefined,
        nombre: row.nombre,
        categoria: row.categoria || 'Figuras & Miniaturas',
        precio_unitario: Number(row.precio_unitario ?? row.precio_venta) || 0,
        stock_actual: Number(row.stock_actual) || 0,
        stock_minimo: row.stock_minimo !== undefined && row.stock_minimo !== null ? Number(row.stock_minimo) : undefined,
        descripcion: row.descripcion || '',
        dimensiones: row.dimensiones || '',
        material: row.material || 'Resina UV Alta Definición',
        imagen_url: row.imagen_url || '',
        fecha_actualizacion: row.fecha_actualizacion || row.updated_at || new Date().toISOString()
      }));
    } catch (e) {
      console.warn('Exception in fetchProductosStock:', e);
      return null;
    }
  },

  // 19. Guardar o Actualizar Producto en Stock
  async saveProductoStock(this: CloudSyncContext, prod: ProductoStock): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      let imagenUrlFinal = prod.imagen_url || null;
      if (imagenUrlFinal && imagenUrlFinal.startsWith('data:image/')) {
        imagenUrlFinal = await this.uploadFotoTaller(imagenUrlFinal, 'piezas');
      }
      const payload = {
        id: prod.id,
        codigo: String(prod.codigo || ''),
        nombre: prod.nombre,
        categoria: prod.categoria,
        precio_unitario: prod.precio_unitario,
        stock_actual: prod.stock_actual,
        descripcion: prod.descripcion || null,
        dimensiones: prod.dimensiones || null,
        material: prod.material || null,
        imagen_url: imagenUrlFinal,
        fecha_actualizacion: new Date().toISOString()
      };

      const { error } = await supabase!
        .from('productos_stock')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        console.warn('Error saving producto_stock in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('stock', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveProductoStock:', e);
      return false;
    }
  },

  // 19.1 Eliminar Producto en Stock de Supabase
  async deleteProductoStock(this: CloudSyncContext, id: string): Promise<{ success: boolean; error?: string }> {
    if (!this.isAvailable()) {
      return { success: false, error: 'Supabase no está disponible en este momento.' };
    }
    const cleanId = String(id || '').trim();
    if (!cleanId) {
      return { success: false, error: 'ID de producto inválido.' };
    }
    try {
      // Nota: productos_stock.id es tipo TEXT (puede ser UUID o 'prod-...'), NO filtrar por UUID_REGEX.
      const { data: deletedRows, error } = await supabase!
        .from('productos_stock')
        .delete()
        .eq('id', cleanId)
        .select('id');

      if (error) {
        console.warn('Error deleting producto_stock in Supabase:', error.message);
        return { success: false, error: error.message };
      }

      // Si PostgREST devolvió 0 filas, validar si el registro aún existe (bloqueo silencioso por RLS)
      if (!deletedRows || deletedRows.length === 0) {
        const { data: stillThere, error: checkError } = await supabase!
          .from('productos_stock')
          .select('id')
          .eq('id', cleanId)
          .maybeSingle();

        if (checkError) {
          console.warn('Error verifying producto_stock deletion:', checkError.message);
          return { success: false, error: checkError.message };
        }
        if (stillThere) {
          return {
            success: false,
            error: 'Supabase rechazó la eliminación del producto (verifica permisos de sesión/RLS).'
          };
        }
      }

      this.broadcastChange('stock', 'delete');
      return { success: true };
    } catch (e: any) {
      console.warn('Exception in deleteProductoStock:', e);
      return { success: false, error: e?.message || 'Error inesperado eliminando producto de stock.' };
    }
  },

  async fetchCupones(this: CloudSyncContext): Promise<CuponDescuento[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('cupones_descuento')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.warn('Error fetching cupones_descuento:', error.message);
        return null;
      }
      return (data || []).map((row: any): CuponDescuento => ({
        id: row.id,
        codigo: String(row.codigo || '').toUpperCase(),
        tipo: row.tipo === 'monto_fijo' ? 'monto_fijo' : 'porcentaje',
        valor: Number(row.valor) || 0,
        minimo_compra: Number(row.minimo_compra) || 0,
        usos_maximos: row.usos_maximos !== null && row.usos_maximos !== undefined ? Number(row.usos_maximos) : null,
        usos_actuales: Number(row.usos_actuales) || 0,
        fecha_expiracion: row.fecha_expiracion ? String(row.fecha_expiracion).slice(0, 10) : null,
        activo: row.activo !== false,
        notas: row.notas || undefined,
        created_at: row.created_at,
        updated_at: row.updated_at
      }));
    } catch (e) {
      console.warn('Exception in fetchCupones:', e);
      return null;
    }
  },

  async saveCupon(this: CloudSyncContext, cupon: CuponDescuento): Promise<CuponDescuento | null> {
    if (!this.isAvailable()) return null;
    try {
      const payload: any = {
        id: ensureValidUuid(cupon.id),
        codigo: String(cupon.codigo || '').trim().toUpperCase().replace(/\s+/g, ''),
        tipo: cupon.tipo === 'monto_fijo' ? 'monto_fijo' : 'porcentaje',
        valor: Math.max(1, Number(cupon.valor) || 0),
        minimo_compra: Math.max(0, Number(cupon.minimo_compra) || 0),
        usos_maximos: cupon.usos_maximos !== null && cupon.usos_maximos !== undefined && Number(cupon.usos_maximos) > 0
          ? Math.round(Number(cupon.usos_maximos))
          : null,
        usos_actuales: Math.max(0, Math.round(Number(cupon.usos_actuales) || 0)),
        fecha_expiracion: cupon.fecha_expiracion ? cupon.fecha_expiracion.slice(0, 10) : null,
        activo: cupon.activo !== false,
        notas: cupon.notas?.trim() || null,
        updated_at: new Date().toISOString()
      };
      const { data, error } = await supabase!
        .from('cupones_descuento')
        .upsert(payload, { onConflict: 'codigo' })
        .select('*')
        .single();
      if (error) {
        console.warn('Error saving cupon:', error.message);
        return null;
      }
      this.broadcastChange('cupon', 'upsert');
      return {
        id: data.id,
        codigo: data.codigo,
        tipo: data.tipo,
        valor: Number(data.valor) || 0,
        minimo_compra: Number(data.minimo_compra) || 0,
        usos_maximos: data.usos_maximos ?? null,
        usos_actuales: Number(data.usos_actuales) || 0,
        fecha_expiracion: data.fecha_expiracion ? String(data.fecha_expiracion).slice(0, 10) : null,
        activo: data.activo !== false,
        notas: data.notas || undefined,
        created_at: data.created_at,
        updated_at: data.updated_at
      };
    } catch (e) {
      console.warn('Exception in saveCupon:', e);
      return null;
    }
  },

  async deleteCupon(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable() || !id) return false;
    try {
      const { error } = await supabase!.from('cupones_descuento').delete().eq('id', id);
      if (error) {
        console.warn('Error deleting cupon:', error.message);
        return false;
      }
      this.broadcastChange('cupon', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception in deleteCupon:', e);
      return false;
    }
  },

  async incrementarUsoCupon(this: CloudSyncContext, codigo: string): Promise<void> {
    if (!this.isAvailable() || !codigo) return;
    try {
      const code = String(codigo).trim().toUpperCase().replace(/\s+/g, '');
      const { data } = await supabase!
        .from('cupones_descuento')
        .select('id, usos_actuales')
        .eq('codigo', code)
        .maybeSingle();
      if (data?.id) {
        await supabase!
          .from('cupones_descuento')
          .update({ usos_actuales: (Number(data.usos_actuales) || 0) + 1, updated_at: new Date().toISOString() })
          .eq('id', data.id);
      }
    } catch (e) {
      console.warn('Exception in incrementarUsoCupon:', e);
    }
  }
};
