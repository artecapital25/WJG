import type { Cotizacion, OrdenTrabajo } from '../types';
import type { VentaExpress } from '../types/pos';
import { otMatchesVenta } from '../components/cuentasCobro/cuentasCobroUtils';
import { isConfirmedSaleEstado } from './financeAnalyticsHelper';
import { normalizeVentaItems, summarizeVentaItems } from './posItemsHelper';
import { normalizeOwnerName } from './salesOwnership';

function isCanceledText(raw?: string | null): boolean {
  const clean = String(raw || '').trim().toLowerCase();
  return clean.includes('cancel') || clean.includes('anul') || clean.includes('rechaz') || clean.includes('expir');
}

function getLinkedOTsForVenta(venta: VentaExpress, ordenes: OrdenTrabajo[] = []): OrdenTrabajo[] {
  return ordenes.filter(
    ot =>
      otMatchesVenta(ot, venta) ||
      (Array.isArray(venta.ot_ids) && venta.ot_ids.includes(ot.id)) ||
      (Array.isArray(venta.ot_numeros) && venta.ot_numeros.includes(ot.numero_ot))
  );
}

export function isVentaExpressCanceled(venta?: VentaExpress | null): boolean {
  if (!venta) return false;
  return (
    venta.estado_pago === 'Cancelada' ||
    isCanceledText(venta.estado_pago) ||
    Boolean(venta.cancelada_at)
  );
}

export function isCotizacionCanceled(cot?: Cotizacion | null): boolean {
  if (!cot) return false;
  return (
    cot.estado === 'Rechazada' ||
    cot.estado === 'Cancelada' ||
    isCanceledText(cot.estado)
  );
}

export function isVentaExpressDelivered100(
  venta: VentaExpress,
  ordenes: OrdenTrabajo[] = []
): boolean {
  if (!venta) return false;
  const items = normalizeVentaItems(venta);
  const summary = summarizeVentaItems(items);
  const linkedOTs = getLinkedOTsForVenta(venta, ordenes);

  if (linkedOTs.length > 0) {
    if (linkedOTs.some(ot => ot.estado !== 'Entregado')) {
      return false;
    }
    // Todas las OTs vinculadas están en Entregado: verificar que no haya ítems sin OT pendientes
    const pendingItems = items.filter(it => it.estado_entrega !== 'entregado');
    if (pendingItems.length === 0) return true;
    const allPendingCoveredByDeliveredOTs = pendingItems.every(it => {
      const matched = linkedOTs.find(
        ot =>
          (it.ot_id && ot.id === it.ot_id) ||
          (it.ot_numero && ot.numero_ot === it.ot_numero) ||
          (ot.pos_item_id && ot.pos_item_id === it.id)
      );
      if (matched) return matched.estado === 'Entregado';
      return pendingItems.length === 1 || linkedOTs.length >= pendingItems.length;
    });
    return allPendingCoveredByDeliveredOTs;
  }

  return summary.estadoEntregaGlobal === 'entregado';
}

export function isCotizacionDelivered100(
  cot: Cotizacion,
  ordenes: OrdenTrabajo[] = []
): boolean {
  if (!cot) return false;
  const linkedOTs = ordenes.filter(
    ot =>
      (ot.cotizacion_id && ot.cotizacion_id === cot.id) ||
      (cot.numero_cot && ot.cotizacion_numero === cot.numero_cot)
  );
  return linkedOTs.length > 0 && linkedOTs.every(ot => ot.estado === 'Entregado');
}

/**
 * Regla operativa POS: un pedido POS queda cerrado operativamente (sale de la lista activa POS Express)
 * cuando NO está cancelado, está pagado al 100%, sus ítems figuran entregados y todas sus OTs vinculadas están en "Entregado".
 */
export function isVentaExpressClosed(
  venta: VentaExpress,
  ordenes: OrdenTrabajo[] = []
): boolean {
  if (!venta || isVentaExpressCanceled(venta)) return false;
  const total = Math.max(0, Number(venta.total) || 0);
  if (total <= 0) return false;

  const saldo =
    venta.saldo_pendiente !== undefined
      ? Math.max(0, Number(venta.saldo_pendiente) || 0)
      : Math.max(0, total - (Number(venta.abono) || 0));
  const isPaid100 = venta.estado_pago === 'Pagado Total' || saldo <= 0;
  if (!isPaid100) return false;

  return isVentaExpressDelivered100(venta, ordenes);
}

/**
 * Regla operativa Cotizaciones: una cotización sale de la lista operativa de Cotizaciones
 * cuando está confirmada/facturada, pagada al 100% y todas sus OTs vinculadas en Taller están en "Entregado".
 */
export function isCotizacionClosed(
  cot: Cotizacion,
  ordenes: OrdenTrabajo[] = []
): boolean {
  if (!cot || isCotizacionCanceled(cot) || !isConfirmedSaleEstado(cot.estado)) return false;
  const total = Math.max(0, Number(cot.total) || 0);
  if (total <= 0) return false;

  const saldo =
    cot.saldo_pendiente !== undefined
      ? Math.max(0, Number(cot.saldo_pendiente) || 0)
      : Math.max(0, total - (Number(cot.abono) || 0));
  const isPaid100 = cot.estado_pago === 'Pagado Total' || saldo <= 0;
  if (!isPaid100) return false;

  return isCotizacionDelivered100(cot, ordenes);
}

export function isVentaExpressArchived(
  venta: VentaExpress,
  ordenes: OrdenTrabajo[] = []
): boolean {
  return isVentaExpressClosed(venta, ordenes) || isVentaExpressCanceled(venta);
}

export function isCotizacionArchived(
  cot: Cotizacion,
  ordenes: OrdenTrabajo[] = []
): boolean {
  return isCotizacionClosed(cot, ordenes) || isCotizacionCanceled(cot);
}

/**
 * Regla operativa Taller: una OT sale del flujo activo de Taller
 * únicamente si ya está en "Entregado" y su saldo (y el de su pedido origen) está al 100% saldado.
 * Si se entregó fiada o con saldo pendiente, permanece visible en Taller hasta pagar el 100%.
 */
export function isOrdenTrabajoClosed(
  ot: OrdenTrabajo,
  cotizaciones: Cotizacion[] = [],
  ventasExpress: VentaExpress[] = []
): boolean {
  if (!ot || ot.estado !== 'Entregado') return false;

  const saldoOT =
    ot.saldo_pendiente !== undefined
      ? Math.max(0, Number(ot.saldo_pendiente) || 0)
      : Math.max(0, (Number(ot.precio_cobrado) || 0) - (Number(ot.abono) || 0));

  if (saldoOT > 0 && ot.estado_pago !== 'Pagado Total') return false;

  const parentVenta = ventasExpress.find(v => otMatchesVenta(ot, v));
  if (parentVenta) {
    const saldoParentVenta =
      parentVenta.saldo_pendiente !== undefined
        ? Math.max(0, Number(parentVenta.saldo_pendiente) || 0)
        : Math.max(0, (Number(parentVenta.total) || 0) - (Number(parentVenta.abono) || 0));
    if (saldoParentVenta > 0 && parentVenta.estado_pago !== 'Pagado Total') return false;
  }

  const parentCot = cotizaciones.find(
    c =>
      (ot.cotizacion_id && c.id === ot.cotizacion_id) ||
      (ot.cotizacion_numero && c.numero_cot === ot.cotizacion_numero)
  );
  if (parentCot) {
    const saldoParentCot =
      parentCot.saldo_pendiente !== undefined
        ? Math.max(0, Number(parentCot.saldo_pendiente) || 0)
        : Math.max(0, (Number(parentCot.total) || 0) - (Number(parentCot.abono) || 0));
    if (saldoParentCot > 0 && parentCot.estado_pago !== 'Pagado Total') return false;
  }

  return true;
}

export type ClosedOrderArchiveStatus = 'ENTREGADO_PAGADO' | 'CANCELADO' | 'NO_ACEPTADA';

export interface ClosedOrderArchiveItem {
  id: string;
  origen: 'POS' | 'COTIZACION';
  estadoArchivo: ClosedOrderArchiveStatus;
  numeroDoc: string;
  fecha: string;
  clienteNombre: string;
  clienteTelefono: string;
  descripcion: string;
  total: number;
  metodoPago: string;
  responsable: string;
  otRelacionadas: string[];
  motivoCancelacion?: string;
  abonoRetenido?: number;
  rawVenta?: VentaExpress;
  rawCotizacion?: Cotizacion;
}

export function buildClosedOrdersArchive(params: {
  ventasExpress: VentaExpress[];
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
}): ClosedOrderArchiveItem[] {
  const { ventasExpress, cotizaciones, ordenes } = params;
  const archive: ClosedOrderArchiveItem[] = [];

  for (const v of ventasExpress) {
    const canceled = isVentaExpressCanceled(v);
    const closed = !canceled && isVentaExpressClosed(v, ordenes);
    if (!canceled && !closed) continue;

    const linked = getLinkedOTsForVenta(v, ordenes).map(ot => ot.numero_ot);
    archive.push({
      id: `${canceled ? 'canceled' : 'closed'}-pos-${v.id}`,
      origen: 'POS',
      estadoArchivo: canceled ? 'CANCELADO' : 'ENTREGADO_PAGADO',
      numeroDoc: v.numero_venta,
      fecha: (v.cancelada_at || v.fecha_venta || v.ultima_actividad_at || '').slice(0, 10),
      clienteNombre: v.cliente_nombre || 'Cliente Mostrador',
      clienteTelefono: v.cliente_telefono || '',
      descripcion: v.nombre_producto || 'Venta POS Express',
      total: Math.round(Number(v.total) || 0),
      metodoPago: v.metodo_pago || 'Bre-B',
      responsable: normalizeOwnerName(v.creado_por) || 'Taller',
      otRelacionadas: linked,
      motivoCancelacion: canceled ? v.cancelada_motivo : undefined,
      abonoRetenido: canceled && Number(v.abono) > 0 ? Math.round(Number(v.abono)) : undefined,
      rawVenta: v,
    });
  }

  for (const c of cotizaciones) {
    const canceled = isCotizacionCanceled(c);
    const closed = !canceled && isCotizacionClosed(c, ordenes);
    if (!canceled && !closed) continue;

    const linked = ordenes
      .filter(
        ot =>
          (ot.cotizacion_id && ot.cotizacion_id === c.id) ||
          (c.numero_cot && ot.cotizacion_numero === c.numero_cot)
      )
      .map(ot => ot.numero_ot);
    const desc = (c.items || [])
      .map(it => `${it.nombre_item}${it.cantidad > 1 ? ` (x${it.cantidad})` : ''}`)
      .join(', ');
    const estadoArchivo: ClosedOrderArchiveStatus = canceled
      ? c.estado === 'Rechazada'
        ? 'NO_ACEPTADA'
        : 'CANCELADO'
      : 'ENTREGADO_PAGADO';

    archive.push({
      id: `${canceled ? 'canceled' : 'closed'}-cot-${c.id}`,
      origen: 'COTIZACION',
      estadoArchivo,
      numeroDoc: c.numero_cot,
      fecha: (c.cancelada_at || c.fecha || c.ultima_actividad_at || '').slice(0, 10),
      clienteNombre: c.cliente?.nombre || 'Cliente General',
      clienteTelefono: c.cliente?.telefono || '',
      descripcion: desc || 'Cotización 3D',
      total: Math.round(Number(c.total) || 0),
      metodoPago: c.metodo_pago || 'Bre-B',
      responsable: normalizeOwnerName(c.vendedor) || 'Taller',
      otRelacionadas: linked,
      motivoCancelacion: canceled ? c.cancelada_motivo : undefined,
      abonoRetenido: canceled && Number(c.abono) > 0 ? Math.round(Number(c.abono)) : undefined,
      rawCotizacion: c,
    });
  }

  return archive.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
}
