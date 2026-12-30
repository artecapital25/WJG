import { supabase } from '../supabaseClient';
import { RESINAS_INICIALES, INSUMOS_INICIALES, MAQUINAS_INICIALES, PERSONAL_INICIAL, CLIENTES_INICIALES, CONFIGURACION_INICIAL } from '../../data/initialData';
import type {
  Resina,
  Personal,
  Cliente,
  Cotizacion,
  PiezaCotizada,
  EstadoRevisionDocumento,
  EstadoCotizacion,
  ModoMargen,
  TratamientoAbonoOT
} from '../../types';
import { normalizarNitCc, normalizarCorreo, buscarCoincidenciasCliente, enriquecerClienteExistente } from '../../utils/customerClassification';
import { normalizeOwnerName } from '../../utils/salesOwnership';
import { isImageProofRef } from '../paymentProofStorageService';
import {
  type CloudSyncContext,
  UUID_REGEX
} from './syncShared';

export const syncCotizacionesMethods = {
  // 2. Traer Cotizaciones desde la Nube (con clientes e ítems anidados)
  async fetchCotizaciones(this: CloudSyncContext): Promise<Cotizacion[] | null> {
    if (!this.isAvailable()) return null;
    try {
      // 1. Intento primario con relación explícita única canónica
      let { data, error } = await supabase!
        .from('cotizaciones')
        .select('*, cliente:clientes!fk_cotizaciones_cliente_unica(*), items:cotizacion_items(*)')
        .order('numero_cot', { ascending: false });

      // Fallback 1: Si la relación por nombre fk aún no recargó en cache, usar relación por columna cliente_id
      if (error && (error.code === 'PGRST200' || error.message?.includes('relationship') || error.message?.includes('fk_cotizaciones_cliente_unica'))) {
        const fallbackRel = await supabase!
          .from('cotizaciones')
          .select('*, cliente:clientes!cliente_id(*), items:cotizacion_items(*)')
          .order('numero_cot', { ascending: false });
        data = fallbackRel.data;
        error = fallbackRel.error;
      }

      // Fallback 2: si cotizacion_items no existe como tabla relacional
      if (error && (error.code === 'PGRST200' || error.message?.includes('cotizacion_items'))) {
        const fallback = await supabase!
          .from('cotizaciones')
          .select('*, cliente:clientes!cliente_id(*)')
          .order('numero_cot', { ascending: false });
        data = fallback.data;
        error = fallback.error;
      }

      // Fallback 3 (Desacoplado Ultra-Resiliente): Si PostgREST tiene ambigüedad de relaciones en cache,
      // consultar cotizaciones directamente y ensamblar en memoria con clientes e items
      if (error && (error.code === 'PGRST200' || error.message?.includes('relationship') || error.message?.includes('embed'))) {
        try {
          const { data: rawCot, error: errCot } = await supabase!
            .from('cotizaciones')
            .select('*')
            .order('numero_cot', { ascending: false });

          if (!errCot && rawCot) {
            const { data: rawClientes } = await supabase!.from('clientes').select('*');
            const { data: rawItems } = await supabase!.from('cotizacion_items').select('*');

            const clientMap = new Map((rawClientes || []).map((c: any) => [c.id, c]));
            const itemsMap = new Map<string, any[]>();
            (rawItems || []).forEach((it: any) => {
              const list = itemsMap.get(it.cotizacion_id) || [];
              list.push(it);
              itemsMap.set(it.cotizacion_id, list);
            });

            data = rawCot.map((c: any) => ({
              ...c,
              cliente: clientMap.get(c.cliente_id) || null,
              items: itemsMap.get(c.id) || []
            }));
            error = null;
          }
        } catch (_) {}
      }

      if (error) {
        console.warn('Error fetching cotizaciones from Supabase:', error.message);
        return null;
      }

      if (!data || data.length === 0) return [];

      return data.map((row: any): Cotizacion => {
        const clienteMapeado: Cliente = row.cliente ? {
          id: row.cliente.id,
          codigo: row.cliente.codigo || 1,
          nombre: row.cliente.nombre || 'Cliente General',
          nit_cc: row.cliente.nit_cc || '',
          telefono: row.cliente.telefono || '',
          correo: row.cliente.correo || ''
        } : {
          id: row.cliente_id || `cli-${Date.now()}`,
          codigo: 1,
          nombre: 'Cliente General',
          nit_cc: '',
          telefono: '',
          correo: ''
        };

        const itemsMapeados: PiezaCotizada[] = (row.items || []).map((it: any): PiezaCotizada => ({
          id: it.id,
          nombre_item: it.nombre_item || it.nombre_pieza || 'Pieza 3D',
          cantidad: Number(it.cantidad) || 1,
          alto_mm: Number(it.alto_mm) || 0,
          ancho_mm: Number(it.ancho_mm) || 0,
          profundidad_mm: Number(it.profundidad_mm) || 0,
          volumen_cm3: Number(it.volumen_cm3) || 0,
          peso_estimado_g: Number(it.peso_estimado_g ?? it.peso_gramos) || 0,
          resina_id: it.resina_id || 'res-1',
          resina_nombre: it.resina_nombre || 'Resina Standard',
          maquina_id: it.maquina_id || 'maq-1',
          maquina_nombre: it.maquina_nombre || 'Anycubic MONO 4',
          tiempo_impresion_min: Number(it.tiempo_impresion_min) || Math.round((Number(it.tiempo_horas) || 0) * 60),
          tiempo_desarrollo_min: Number(it.tiempo_desarrollo_min) || 0,
          tiempo_armado_min: Number(it.tiempo_armado_min) || 0,
          tiempo_pintura_min: Number(it.tiempo_pintura_min) || 0,
          costo_energia: Number(it.costo_energia) || 0,
          costo_resina: Number(it.costo_resina) || 0,
          costo_curado: Number(it.costo_curado) || 0,
          costo_insumos: Number(it.costo_insumos) || 0,
          costo_mano_obra: Number(it.costo_mano_obra) || 0,
          costo_modelo_comprado: Number(it.costo_modelo_comprado) || 0,
          costo_base_produccion: Number(it.costo_base_produccion) || 0,
          margen_ganancia: Number(it.margen_ganancia) || 0.4,
          precio_unitario: Number(it.precio_unitario) || 0,
          precio_total: Number(it.precio_total ?? it.subtotal) || 0,
          tiempo_entrega: row.tiempo_entrega_estimado || '(3) Días hábiles',
          descripcion_tecnica: it.descripcion_tecnica || '',
          imagen_url: it.imagen_url || undefined
        }));

        let notasLimpia = row.notas || 'No incluye transporte fuera del perímetro urbano.';
        let itemsRestaurados: PiezaCotizada[] | null = null;
        let metaFinanciera: {
          iva_porcentaje?: number;
          iva_monto?: number;
          descuento_porcentaje?: number;
          descuento_monto?: number;
          ahorro_volumen_total?: number;
          subtotal?: number;
          total?: number;
          estado_ui?: EstadoCotizacion;
          vendedor?: string;
          fecha?: string;
          tiempo_entrega_estimado?: string;
          estado_pago?: any;
          abono?: number;
          saldo_pendiente?: number;
          metodo_pago?: string;
          comprobante_pago?: string;
          referencia_pago?: string;
          comprobante_url?: string;
          modo_margen?: ModoMargen;
          costo_total_taller?: number;
          utilidad_neta_estimada?: number;
          estado_revision?: EstadoRevisionDocumento;
          revisado_por?: string;
          revisado_at?: string;
          creado_por_id?: string;
          ultima_actividad_at?: string;
          cancelada_motivo?: string;
          cancelada_at?: string;
          cancelada_por?: string;
        } = {};
        if (row.notas && row.notas.includes('<!-- WJ_ITEMS_SNAPSHOT:')) {
          try {
            const start = row.notas.indexOf('<!-- WJ_ITEMS_SNAPSHOT:') + '<!-- WJ_ITEMS_SNAPSHOT:'.length;
            const end = row.notas.indexOf(':WJ_ITEMS_SNAPSHOT -->');
            if (end > start) {
              const encoded = row.notas.substring(start, end);
              const parsed = JSON.parse(decodeURIComponent(encoded));
              if (Array.isArray(parsed)) {
                itemsRestaurados = parsed;
              } else if (parsed && typeof parsed === 'object') {
                if (Array.isArray(parsed.items)) {
                  itemsRestaurados = parsed.items;
                }
                metaFinanciera = {
                  iva_porcentaje: parsed.iva_porcentaje,
                  iva_monto: parsed.iva_monto,
                  descuento_porcentaje: parsed.descuento_porcentaje,
                  descuento_monto: parsed.descuento_monto,
                  ahorro_volumen_total: parsed.ahorro_volumen_total,
                  subtotal: parsed.subtotal,
                  total: parsed.total,
                  estado_ui: parsed.estado_ui,
                  vendedor: parsed.vendedor,
                  fecha: parsed.fecha,
                  tiempo_entrega_estimado: parsed.tiempo_entrega_estimado,
                  estado_pago: parsed.estado_pago,
                  abono: parsed.abono,
                  saldo_pendiente: parsed.saldo_pendiente,
                  metodo_pago: parsed.metodo_pago,
                  comprobante_pago: parsed.comprobante_pago,
                  referencia_pago: parsed.referencia_pago,
                  comprobante_url: parsed.comprobante_url,
                  modo_margen: parsed.modo_margen,
                  costo_total_taller: parsed.costo_total_taller,
                  utilidad_neta_estimada: parsed.utilidad_neta_estimada,
                  estado_revision: parsed.estado_revision,
                  revisado_por: parsed.revisado_por,
                  revisado_at: parsed.revisado_at,
                  creado_por_id: parsed.creado_por_id,
                  ultima_actividad_at: parsed.ultima_actividad_at,
                  cancelada_motivo: parsed.cancelada_motivo,
                  cancelada_at: parsed.cancelada_at,
                  cancelada_por: parsed.cancelada_por
                };
              }
              notasLimpia = row.notas.replace(/<!-- WJ_ITEMS_SNAPSHOT:[\s\S]*?:WJ_ITEMS_SNAPSHOT -->/g, '').trim();
            }
          } catch (e) {
            console.warn('Error parseando items_snapshot de notas:', e);
          }
        }

        const normalizarEstadoDbParaUI = (dbEstado?: string): EstadoCotizacion => {
          if (!dbEstado) return 'Borrador';
          const e = dbEstado.toUpperCase().trim();
          if (e === 'FACTURADA' || e.includes('FACTUR')) return 'Facturada';
          if (e === 'APROBADA' || e === 'ACEPTADA' || e.includes('APROB') || e.includes('ACEPT')) return 'Aceptada';
          if (e === 'PARCIAL' || e.includes('PARCIAL')) return 'Parcial';
          if (e === 'ENVIADA' || e.includes('ENVIAD')) return 'Enviada';
          if (e === 'CANCELADA' || e === 'RECHAZADA' || e.includes('RECHAZ')) return 'Rechazada';
          return 'Borrador';
        };

        const totalFinal = (row.total !== null && row.total !== undefined)
          ? Number(row.total)
          : (metaFinanciera.total !== undefined ? Number(metaFinanciera.total) : 0);
        const abonoFinal = (row.abono !== null && row.abono !== undefined)
          ? Number(row.abono)
          : (metaFinanciera.abono !== undefined ? Number(metaFinanciera.abono) : 0);
        const saldoFinal = (row.saldo_pendiente !== null && row.saldo_pendiente !== undefined)
          ? Number(row.saldo_pendiente)
          : (metaFinanciera.saldo_pendiente !== undefined ? Number(metaFinanciera.saldo_pendiente) : Math.max(0, totalFinal - abonoFinal));
        const estadoPagoFinal = row.estado_pago || metaFinanciera.estado_pago || (abonoFinal > 0 ? (abonoFinal >= totalFinal && totalFinal > 0 ? 'Pagado Total' : 'Abono Parcial') : 'Pendiente');

        return {
          id: row.id,
          numero_cot: row.numero_cot,
          cliente: clienteMapeado,
          vendedor: normalizeOwnerName(row.vendedor_nombre || metaFinanciera.vendedor) || '',
          creado_por_id: row.creado_por_id || metaFinanciera.creado_por_id || undefined,
          ultima_actividad_at: row.ultima_actividad_at || metaFinanciera.ultima_actividad_at || row.updated_at || row.created_at || undefined,
          fecha: row.fecha_emision || row.fecha || metaFinanciera.fecha || new Date().toISOString().slice(0, 10),
          estado:
            row.estado === 'CANCELADA'
              ? (metaFinanciera.estado_ui === 'Cancelada' ? 'Cancelada' : 'Rechazada')
              : metaFinanciera.estado_ui === 'Facturada' ||
            (row.estado === 'APROBADA' && estadoPagoFinal === 'Pagado Total' && totalFinal > 0)
              ? 'Facturada'
              : metaFinanciera.estado_ui === 'Parcial' && row.estado === 'BORRADOR'
              ? 'Parcial'
              : row.estado
              ? normalizarEstadoDbParaUI(row.estado)
              : (metaFinanciera.estado_ui || 'Borrador'),
          items: (itemsRestaurados && itemsRestaurados.length > 0) ? itemsRestaurados : itemsMapeados,
          subtotal: (row.subtotal !== null && row.subtotal !== undefined) ? Number(row.subtotal) : (metaFinanciera.subtotal !== undefined ? Number(metaFinanciera.subtotal) : 0),
          iva_porcentaje: (row.iva_porcentaje !== null && row.iva_porcentaje !== undefined) ? Number(row.iva_porcentaje) : (metaFinanciera.iva_porcentaje !== undefined ? metaFinanciera.iva_porcentaje : 0),
          iva_monto: metaFinanciera.iva_monto,
          descuento_porcentaje: (row.descuento_porcentaje !== null && row.descuento_porcentaje !== undefined) ? Number(row.descuento_porcentaje) : (metaFinanciera.descuento_porcentaje !== undefined ? Number(metaFinanciera.descuento_porcentaje) : 0),
          descuento_monto: metaFinanciera.descuento_monto,
          cupon_codigo: row.cupon_codigo || (metaFinanciera as any).cupon_codigo || undefined,
          cupon_descuento_monto: row.cupon_descuento_monto !== undefined && row.cupon_descuento_monto !== null ? Number(row.cupon_descuento_monto) : (metaFinanciera as any).cupon_descuento_monto,
          ahorro_volumen_total: metaFinanciera.ahorro_volumen_total,
          total: totalFinal,
          tiempo_entrega_estimado: row.tiempo_entrega_estimado || metaFinanciera.tiempo_entrega_estimado || '(3) Días hábiles',
          notas: notasLimpia,
          // Sincronización Financiera Unificada (Columnas SQL como SSOT)
          abono: abonoFinal,
          saldo_pendiente: saldoFinal,
          estado_pago: estadoPagoFinal,
          metodo_pago: row.metodo_pago || metaFinanciera.metodo_pago || 'Bre-B',
          comprobante_pago: metaFinanciera.comprobante_pago || row.comprobante_pago || undefined,
          referencia_pago: row.referencia_pago || metaFinanciera.referencia_pago || (!isImageProofRef(metaFinanciera.comprobante_pago || row.comprobante_pago) ? (metaFinanciera.comprobante_pago || row.comprobante_pago || undefined) : undefined),
          comprobante_url: row.comprobante_url || metaFinanciera.comprobante_url || (isImageProofRef(metaFinanciera.comprobante_pago || row.comprobante_pago) ? (metaFinanciera.comprobante_pago || row.comprobante_pago || undefined) : undefined),
          modo_margen: (metaFinanciera as any).modo_margen || row.modo_margen || 'margen_bruto',
          costo_total_taller: (metaFinanciera as any).costo_total_taller ?? (row.costo_total_taller !== undefined ? Number(row.costo_total_taller) : undefined),
          utilidad_neta_estimada: (metaFinanciera as any).utilidad_neta_estimada ?? (row.utilidad_neta_estimada !== undefined ? Number(row.utilidad_neta_estimada) : undefined),
          estado_revision: (metaFinanciera.estado_revision || row.estado_revision || 'pendiente') as EstadoRevisionDocumento,
          revisado_por: metaFinanciera.revisado_por || row.revisado_por || undefined,
          revisado_at: metaFinanciera.revisado_at || row.revisado_at || undefined,
          cancelada_motivo: metaFinanciera.cancelada_motivo || undefined,
          cancelada_at: metaFinanciera.cancelada_at || undefined,
          cancelada_por: metaFinanciera.cancelada_por || undefined
        };
      });
    } catch (e) {
      console.warn('Exception in fetchCotizaciones:', e);
      return null;
    }
  },

  // 3. Traer Clientes desde la Nube (Ordenados Alfabéticamente, Normalizados y Sin Duplicados Fusionados)
  async fetchClientes(this: CloudSyncContext): Promise<Cliente[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('clientes')
        .select('*')
        .order('nombre', { ascending: true });

      if (error) {
        console.warn('Error fetching clientes:', error);
        return null;
      }

      const DUPLICADOS_FUSIONADOS_IDS = new Set([
        '3de944ee-5ea2-407d-bb8b-dc1770c3817a',
        'a0051b46-0a99-443b-ba2d-e53741f0bea5',
        'c947e6da-cc42-4363-b7c9-da457216565f',
        '0240f537-b629-42a3-9d64-789a3ad7f599',
        '0a445b4b-a065-4c87-8f5d-ae8f7d607c98',
        '2ad30c73-c78e-4148-b9ff-d82b27880e9c'
      ]);

      const rows = data || [];
      const duplicadosPresentes = rows
        .map((r: any) => r.id)
        .filter((id: string) => DUPLICADOS_FUSIONADOS_IDS.has(id));

      if (duplicadosPresentes.length > 0) {
        supabase!
          .from('clientes')
          .delete()
          .in('id', duplicadosPresentes)
          .then(({ error: delErr }) => {
            if (delErr) console.debug('Limpieza diferida de duplicados:', delErr.message);
          });
      }

      return rows
        .filter((row: any) => !DUPLICADOS_FUSIONADOS_IDS.has(row.id))
        .map((row: any): Cliente => ({
          id: row.id,
          codigo: Number(row.codigo) || 1,
          nombre: (row.nombre || 'Cliente General').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(),
          nit_cc: normalizarNitCc(row.nit_cc),
          telefono: (row.telefono || '').replace(/[\u00a0\u202c\s]/g, '').trim(),
          correo: row.correo || ''
        }))
        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    } catch (e) {
      console.warn('Exception in fetchClientes:', e);
      return null;
    }
  },

  // 5. Guardar o Actualizar una Cotización en Supabase
  async saveCotizacion(this: CloudSyncContext, cot: Cotizacion, isFlushingQueue: boolean = false): Promise<boolean> {
    if (!this.isAvailable()) {
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'cotizacion', payload: cot });
      return false;
    }
    try {
      // 5.1 Asegurar que el cliente exista en la tabla clientes mediante Upsert Inteligente (anti-duplicados)
      let clienteId: string | null = null;
      if (cot.cliente) {
        clienteId = await this.saveCliente(cot.cliente);
      }

      const normalizarEstadoCotizacion = (estado?: string): string => {
        if (!estado) return 'BORRADOR';
        const e = estado.toUpperCase().trim();
        if (e.includes('APROB') || e.includes('FACTUR') || e.includes('ACEPT')) return 'APROBADA';
        if (e.includes('CANCEL') || e.includes('RECHAZ')) return 'CANCELADA';
        if (e.includes('EXPIR')) return 'EXPIRADA';
        if (e.includes('ENVIAD')) return 'ENVIADA';
        return 'BORRADOR';
      };

      // Serializar snapshot completo de items y metadatos financieros/estado dentro de notas para garantizar permanencia 100%
      const snapshotPrefix = '<!-- WJ_ITEMS_SNAPSHOT:';
      const snapshotSuffix = ':WJ_ITEMS_SNAPSHOT -->';
      const rawNotas = (cot.notas || '').replace(/<!-- WJ_ITEMS_SNAPSHOT:[\s\S]*?:WJ_ITEMS_SNAPSHOT -->/g, '').trim();
      const totalCot = Number(cot.total) || 0;
      const abonoCot = Number(cot.abono) || 0;
      const saldoCot = cot.saldo_pendiente !== undefined ? Number(cot.saldo_pendiente) : Math.max(0, totalCot - abonoCot);
      // Light-weight safety check para ítems con imágenes inline extremadamente grandes en redes móviles
      const itemsParaSnapshot = (cot.items || []).map(it => {
        if (it.imagen_url && it.imagen_url.startsWith('data:image/') && it.imagen_url.length > 400000) {
          return { ...it, imagen_url: undefined };
        }
        return it;
      });
      const vendedorCanonico = normalizeOwnerName(cot.vendedor) || '';
      const nowIso = new Date().toISOString();
      const payloadSnapshot = {
        items: itemsParaSnapshot,
        iva_porcentaje: cot.iva_porcentaje || 0,
        iva_monto: cot.iva_monto || 0,
        descuento_porcentaje: cot.descuento_porcentaje || 0,
        descuento_monto: cot.descuento_monto || 0,
        cupon_codigo: cot.cupon_codigo || undefined,
        cupon_descuento_monto: cot.cupon_descuento_monto || 0,
        ahorro_volumen_total: cot.ahorro_volumen_total || 0,
        subtotal: Number(cot.subtotal) || 0,
        total: totalCot,
        estado_ui: cot.estado,
        vendedor: vendedorCanonico,
        creado_por_id: cot.creado_por_id || undefined,
        ultima_actividad_at: cot.ultima_actividad_at || nowIso,
        fecha: cot.fecha || new Date().toISOString().slice(0, 10),
        tiempo_entrega_estimado: cot.tiempo_entrega_estimado || '(3) Días hábiles',
        estado_pago: cot.estado_pago || (saldoCot <= 0 && totalCot > 0 ? 'Pagado Total' : abonoCot > 0 ? 'Abono Parcial' : 'Pendiente'),
        abono: abonoCot,
        saldo_pendiente: saldoCot,
        metodo_pago: cot.metodo_pago || 'Bre-B',
        comprobante_pago: cot.comprobante_pago || undefined,
        referencia_pago: cot.referencia_pago || undefined,
        comprobante_url: cot.comprobante_url || undefined,
        modo_margen: cot.modo_margen || 'margen_bruto',
        costo_total_taller: Number(cot.costo_total_taller) || 0,
        utilidad_neta_estimada: Number(cot.utilidad_neta_estimada) || 0,
        estado_revision: cot.estado_revision || 'pendiente',
        revisado_por: cot.revisado_por || undefined,
        revisado_at: cot.revisado_at || undefined,
        cancelada_motivo: cot.cancelada_motivo || undefined,
        cancelada_at: cot.cancelada_at || undefined,
        cancelada_por: cot.cancelada_por || undefined
      };
      const encodedSnapshot = encodeURIComponent(JSON.stringify(payloadSnapshot));
      const notasConSnapshot = `${rawNotas}\n${snapshotPrefix}${encodedSnapshot}${snapshotSuffix}`;

      // 5.2 Upsert directo con columnas canónicas compatibles (y campos extendidos con fallback defensivo)
      const clienteNombreSafe = (cot.cliente?.nombre || '').trim() || 'Cliente General';
      const clienteTelSafe = (cot.cliente?.telefono || '').trim() || '0000000000';

      const canonicalPayload: any = {
        numero_cot: cot.numero_cot,
        cliente_id: clienteId,
        cliente_nombre: clienteNombreSafe,
        cliente_telefono: clienteTelSafe,
        fecha_emision: cot.fecha || new Date().toISOString().slice(0, 10),
        estado: normalizarEstadoCotizacion(cot.estado),
        subtotal: Number(cot.subtotal) || 0,
        descuento_porcentaje: cot.descuento_porcentaje || 0,
        total: totalCot,
        tiempo_entrega_estimado: cot.tiempo_entrega_estimado || '3 a 5 días hábiles',
        notas: notasConSnapshot
      };

      const extendedPayload = {
        ...canonicalPayload,
        vendedor_nombre: vendedorCanonico || null,
        creado_por_id: (cot.creado_por_id && UUID_REGEX.test(cot.creado_por_id)) ? cot.creado_por_id : null,
        ultima_actividad_at: cot.ultima_actividad_at || nowIso,
        iva_porcentaje: Number(cot.iva_porcentaje) || 0,
        iva_monto: Number(cot.iva_monto) || 0,
        descuento_monto: Number(cot.descuento_monto) || 0,
        abono: abonoCot,
        estado_pago: payloadSnapshot.estado_pago,
        metodo_pago: payloadSnapshot.metodo_pago,
        comprobante_pago: cot.comprobante_pago || null,
        referencia_pago: cot.referencia_pago || null,
        comprobante_url: cot.comprobante_url || null,
        costo_total_taller: Number(cot.costo_total_taller) || 0,
        utilidad_neta_estimada: Number(cot.utilidad_neta_estimada) || 0,
        modo_margen: cot.modo_margen || 'margen_bruto',
        cupon_codigo: cot.cupon_codigo || null,
        cupon_descuento_monto: Number(cot.cupon_descuento_monto) || 0,
        estado_revision: cot.estado_revision || 'pendiente',
        revisado_por: cot.revisado_por || null,
        revisado_at: cot.revisado_at || null
      };

      let { data: cotData, error: cotErr } = await supabase!
        .from('cotizaciones')
        .upsert(extendedPayload, { onConflict: 'numero_cot' })
        .select('id')
        .single();

      if (cotErr && (cotErr.code === 'PGRST204' || cotErr.code === '42703' || /column/i.test(cotErr.message || ''))) {
        const retryCot = await supabase!
          .from('cotizaciones')
          .upsert(canonicalPayload, { onConflict: 'numero_cot' })
          .select('id')
          .single();
        cotData = retryCot.data;
        cotErr = retryCot.error;
      }

      if (cotErr) {
        console.warn('Error saving cotizacion in Supabase:', cotErr);
        if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'cotizacion', payload: cot });
        return false;
      }

      // 5.3 Actualizar piezas / items de la cotización
      if (cotData?.id) {
        // Limpiar ítems anteriores de esta cotización para evitar duplicados o piezas borradas
        await supabase!.from('cotizacion_items').delete().eq('cotizacion_id', cotData.id);

        if (cot.items && cot.items.length > 0) {
          const itemsPayload = cot.items.map(it => ({
            cotizacion_id: cotData.id,
            nombre_pieza: it.nombre_item || 'Pieza 3D',
            cantidad: Number(it.cantidad) || 1,
            precio_unitario: Number(it.precio_unitario) || 0,
            subtotal: Number(it.precio_total) || 0,
            tiempo_horas: Number(((it.tiempo_impresion_min || 0) / 60).toFixed(2)),
            peso_gramos: Number((it.peso_estimado_g || 0).toFixed(2)),
            tecnologia: it.tecnologia === 'FDM_FILAMENTO'
              ? 'FDM'
              : (it.tecnologia === 'CORTE_LASER' || it.tecnologia === 'GRABADO_LASER')
              ? 'LASER'
              : it.tecnologia === 'CNC_ROUTER'
              ? 'CNC'
              : 'SLA'
          }));

          await supabase!.from('cotizacion_items').insert(itemsPayload);
        }
      }

      this.broadcastChange('cotizacion', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveCotizacion to cloud:', e);
      if (!isFlushingQueue) this.enqueueOutboxTask({ type: 'cotizacion', payload: cot });
      return false;
    }
  },

  // 8. Guardar o Actualizar un Cliente en Supabase (Upsert Inteligente Anti-Duplicados)
  async saveCliente(this: CloudSyncContext, cliente: Cliente, opciones?: { allowShorterName?: boolean }): Promise<string | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data: rows } = await supabase!
        .from('clientes')
        .select('id, codigo, nombre, nit_cc, telefono, correo');

      const existingRows: Cliente[] = (rows || []).map((r: any) => ({
        id: r.id,
        codigo: Number(r.codigo) || 1,
        nombre: (r.nombre || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(),
        nit_cc: normalizarNitCc(r.nit_cc),
        telefono: (r.telefono || '').replace(/[\u00a0\u202c\s]/g, '').trim(),
        correo: r.correo || ''
      }));

      const { exactMatch } = buscarCoincidenciasCliente(cliente, existingRows);

      if (exactMatch) {
        const { clienteActualizado, huboCambios } = enriquecerClienteExistente(exactMatch, cliente, opciones);
        if (huboCambios) {
          const { error: updErr } = await supabase!
            .from('clientes')
            .update({
              nombre: clienteActualizado.nombre,
              telefono: clienteActualizado.telefono || '',
              nit_cc: normalizarNitCc(clienteActualizado.nit_cc) || null,
              correo: normalizarCorreo(clienteActualizado.correo) || null
            })
            .eq('id', exactMatch.id);

          if (updErr) {
            console.warn('Error updating existing cliente in Supabase:', updErr);
          } else {
            this.broadcastChange('cliente', 'upsert');
          }
        }
        return exactMatch.id;
      }

      const { data, error } = await supabase!
        .from('clientes')
        .insert([{
          nombre: (cliente.nombre || 'Cliente General').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(),
          telefono: (cliente.telefono || '').trim(),
          nit_cc: normalizarNitCc(cliente.nit_cc) || null,
          correo: normalizarCorreo(cliente.correo) || null
        }])
        .select('id')
        .single();

      if (error) {
        console.warn('Error saving cliente in Supabase:', error);
        return null;
      }
      this.broadcastChange('cliente', 'upsert');
      return data?.id || null;
    } catch (e) {
      console.warn('Exception saving cliente in Supabase:', e);
      return null;
    }
  },

  // 8.1 Eliminar Cliente en Supabase (Desvinculando FKs en cotizaciones, OTs, abonos y ventas POS)
  async deleteCliente(this: CloudSyncContext, id: string, nombre?: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const idsToDelete: string[] = [];
      if (UUID_REGEX.test(id)) {
        idsToDelete.push(id);
      } else if (nombre && nombre.trim()) {
        const { data: matched } = await supabase!
          .from('clientes')
          .select('id')
          .ilike('nombre', nombre.trim());
        (matched || []).forEach((r: any) => {
          if (r?.id && UUID_REGEX.test(r.id)) idsToDelete.push(r.id);
        });
      }

      if (idsToDelete.length === 0) return false;

      // Desvincular cliente_id antes de borrar para garantizar integridad y 0 errores FK
      await Promise.all([
        supabase!.from('cotizaciones').update({ cliente_id: null }).in('cliente_id', idsToDelete),
        supabase!.from('ordenes_trabajo').update({ cliente_id: null }).in('cliente_id', idsToDelete),
        supabase!.from('abonos_pagos').update({ cliente_id: null }).in('cliente_id', idsToDelete),
        supabase!.from('ventas_express').update({ cliente_id: null }).in('cliente_id', idsToDelete)
      ]);

      const { error } = await supabase!.from('clientes').delete().in('id', idsToDelete);
      if (error) {
        console.warn('Error deleting cliente in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('cliente', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception deleting cliente in Supabase:', e);
      return false;
    }
  },

  // 9. Sembrar datos iniciales del Excel a Supabase
  async seedInitialData(this: CloudSyncContext): Promise<{ success: boolean; message: string }> {
    if (!this.isAvailable()) {
      return { success: false, message: 'Supabase no está configurado.' };
    }

    try {
      // Configuración de taller
      const { data: existingCfg } = await supabase!.from('configuracion_taller').select('id').limit(1);
      if (!existingCfg || existingCfg.length === 0) {
        await supabase!.from('configuracion_taller').insert([CONFIGURACION_INICIAL]);
      }

      // Resinas
      const { data: existingRes } = await supabase!.from('resinas').select('id').limit(1);
      if (!existingRes || existingRes.length === 0) {
        const payloadRes = RESINAS_INICIALES.map(r => ({
          tipo: r.tipo,
          marca: r.marca,
          color: r.color,
          volumen_l: r.volumen_l,
          densidad_g_cm3: r.densidad_g_cm3,
          peso_g: r.peso_g,
          precio_compra: r.precio_compra,
          costo_gramo: r.costo_gramo,
          velocidad_impresion_mm_h: r.velocidad_impresion_mm_h
        }));
        await supabase!.from('resinas').insert(payloadRes);
      }

      // Maquinaria
      const { data: existingMaq } = await supabase!.from('maquinas').select('id').limit(1);
      if (!existingMaq || existingMaq.length === 0) {
        const payloadMaq = MAQUINAS_INICIALES.map(m => ({
          nombre: m.nombre,
          tipo: m.tipo,
          consumo_kwh: m.consumo_kwh,
          costo_minuto: m.costo_minuto,
          estado: m.estado
        }));
        await supabase!.from('maquinas').insert(payloadMaq);
      }

      // Insumos
      const { data: existingIns } = await supabase!.from('insumos').select('id').limit(1);
      if (!existingIns || existingIns.length === 0) {
        const payloadIns = INSUMOS_INICIALES.map(i => ({
          codigo_item: i.codigo,
          nombre: i.nombre,
          marca: i.marca,
          categoria: i.categoria,
          cantidad_presentacion: i.presentacion,
          costo_total: i.costo_total,
          costo_unitario: i.costo_unitario,
          enlace_compra: i.enlace_compra
        }));
        await supabase!.from('insumos').insert(payloadIns);
      }

      // Personal
      const { data: existingPer } = await supabase!.from('tarifas_personal').select('id').limit(1);
      if (!existingPer || existingPer.length === 0) {
        const payloadPer = PERSONAL_INICIAL.map(p => ({
          rol: p.rol,
          costo_hora: p.costo_hora,
          costo_minuto: p.costo_minuto
        }));
        await supabase!.from('tarifas_personal').insert(payloadPer);
      }

      // Clientes
      if (CLIENTES_INICIALES.length > 0) {
        const { data: existingCli } = await supabase!.from('clientes').select('id').limit(1);
        if (!existingCli || existingCli.length === 0) {
          const payloadCli = CLIENTES_INICIALES.map(c => ({
            nombre: c.nombre,
            nit_cc: c.nit_cc,
            telefono: c.telefono,
            correo: c.correo
          }));
          await supabase!.from('clientes').insert(payloadCli);
        }
      }

      return { success: true, message: 'Todos los datos maestros fueron verificados/sincronizados en Supabase.' };
    } catch (e: any) {
      console.error('Error seeding data:', e);
      return { success: false, message: `Error sembrando datos: ${e.message || e}` };
    }
  },

  // Eliminar Cotización en Supabase (con purga estricta de abonos en Ledger, ítems y OTs vinculadas)
  async deleteCotizacion(this: CloudSyncContext, id: string, numero_cot?: string): Promise<{ success: boolean; error?: string }> {
    if (!this.isAvailable()) return { success: false, error: 'Offline' };

    try {
      const isUuid = Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

      // 1. Purgar abonos contables en abonos_pagos asociados a esta cotización
      try {
        let abonoQuery = supabase!.from('abonos_pagos').delete();
        if (isUuid) {
          abonoQuery = abonoQuery.eq('cotizacion_id', id);
        } else if (numero_cot) {
          abonoQuery = abonoQuery.ilike('nota', `%${numero_cot}%`);
        }
        await abonoQuery;

        if (numero_cot) {
          await supabase!.from('abonos_pagos').delete().ilike('nota', `%${numero_cot}%`);
        }
      } catch (eAbono) {
        console.warn('[deleteCotizacion] Advertencia purgando abonos de cotización:', eAbono);
      }

      // 2. Eliminar OTs asociadas en ordenes_trabajo
      try {
        let otQuery = supabase!.from('ordenes_trabajo').delete();
        if (isUuid && numero_cot) {
          otQuery = otQuery.or(`cotizacion_id.eq.${id},cotizacion_numero.eq.${numero_cot}`);
        } else if (isUuid) {
          otQuery = otQuery.eq('cotizacion_id', id);
        } else if (numero_cot) {
          otQuery = otQuery.eq('cotizacion_numero', numero_cot);
        }
        await otQuery;
      } catch (eOT) {
        console.warn('[deleteCotizacion] Advertencia eliminando OTs vinculadas:', eOT);
      }

      // 3. Eliminar piezas / ítems de la cotización
      try {
        if (isUuid) {
          await supabase!.from('cotizacion_items').delete().eq('cotizacion_id', id);
        }
      } catch (eItems) {
        console.warn('[deleteCotizacion] Advertencia eliminando ítems:', eItems);
      }

      // 4. Eliminar el registro en la tabla cotizaciones
      let deleteQuery = supabase!.from('cotizaciones').delete();
      if (isUuid) {
        deleteQuery = deleteQuery.eq('id', id);
      } else if (numero_cot) {
        deleteQuery = deleteQuery.eq('numero_cot', numero_cot);
      } else {
        return { success: false, error: 'ID o número de cotización no válido' };
      }

      const { error } = await deleteQuery;
      if (error) {
        console.warn('Error deleting cotizacion in Supabase:', error.message);
        return { success: false, error: error.message };
      }

      this.broadcastChange('cotizacion', 'delete');
      return { success: true };
    } catch (e: any) {
      console.warn('Exception in deleteCotizacion:', e);
      return { success: false, error: e?.message || 'Error eliminando cotización' };
    }
  },

  // Reconciliar cancelación (archivo sin borrado) de Cotización en abonos_pagos y ordenes_trabajo
  async reconciliarCancelacionCotizacion(this: CloudSyncContext, params: {
    id: string;
    numero_cot?: string;
    cancelarOTs?: boolean;
    tratamientoAbono?: TratamientoAbonoOT;
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.isAvailable()) return { success: false, error: 'Offline' };
    const isUuid = Boolean(params.id && UUID_REGEX.test(params.id));
    const tratamiento: TratamientoAbonoOT = params.tratamientoAbono || 'purgar_prueba';
    const cancelarOTs = params.cancelarOTs !== false;

    try {
      try {
        const conds: string[] = [];
        if (isUuid) conds.push(`cotizacion_id.eq.${params.id}`);

        if (tratamiento === 'purgar_prueba') {
          if (conds.length > 0) {
            await supabase!.from('abonos_pagos').delete().or(conds.join(','));
          }
          if (params.numero_cot) {
            await supabase!.from('abonos_pagos').delete().ilike('nota', `%${params.numero_cot}%`);
          }
        } else if (tratamiento === 'retener_abono') {
          if (conds.length > 0) {
            await supabase!
              .from('abonos_pagos')
              .update({ tipo_movimiento: 'RETENIDO_CANCELACION', orden_trabajo_id: null })
              .or(conds.join(','));
          }
        } else {
          if (conds.length > 0) {
            await supabase!
              .from('abonos_pagos')
              .update({ orden_trabajo_id: null })
              .or(conds.join(','));
          }
        }
      } catch (eLedger) {
        console.warn('[reconciliarCancelacionCotizacion] Advertencia en abonos_pagos:', eLedger);
      }

      if (cancelarOTs) {
        try {
          let otQuery = supabase!.from('ordenes_trabajo').delete();
          if (isUuid && params.numero_cot) {
            otQuery = otQuery.or(`cotizacion_id.eq.${params.id},cotizacion_numero.eq.${params.numero_cot}`);
          } else if (isUuid) {
            otQuery = otQuery.eq('cotizacion_id', params.id);
          } else if (params.numero_cot) {
            otQuery = otQuery.eq('cotizacion_numero', params.numero_cot);
          }
          await otQuery;
          this.broadcastChange('orden', 'delete');
        } catch (eOT) {
          console.warn('[reconciliarCancelacionCotizacion] Advertencia limpiando OTs:', eOT);
        }
      }
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Error reconciliando cancelación de cotización' };
    }
  }
};
