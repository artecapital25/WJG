import type { EstadoCotizacion, EstadoPago } from '../../types';
import { isEstadoPagoFiado, resolveFiadoFechaPrometida } from '../../services/operationalRulesService';
import { isImageProofRef } from '../../services/paymentProofStorageService';

export interface PagoActualInput {
  estado_pago?: EstadoPago;
  abono?: number;
  saldo_pendiente?: number;
  metodo_pago?: string;
  comprobante_pago?: string;
  referencia_pago?: string;
  comprobante_url?: string;
  fecha_prometida_pago?: string;
}

export interface InitialPaymentModalState {
  tipoPago: EstadoPago;
  modoIngreso: 'incremental' | 'acumulado';
  montoIncremental: number;
  montoAbono: number;
  metodoPago: string;
  referencia: string;
  comprobanteUrl: string | null;
  fechaPrometida: string;
  initialReferencia: string;
  initialComprobanteUrl: string | null;
}

export function normalizeInitialMethod(metodo?: string): string {
  if (!metodo) return 'Bre-B';
  const clean = metodo.trim();
  if (!clean || clean === 'Daviplata' || clean === 'Bancolombia') return 'Bre-B';
  if (clean === 'Tarjeta') return 'Tarjeta / Datáfono';
  return clean;
}

export function buildInitialPaymentModalState(params: {
  montoTotal: number;
  pagoActual?: PagoActualInput;
  esAprobacionCotizacion?: boolean;
}): InitialPaymentModalState {
  const { montoTotal, pagoActual, esAprobacionCotizacion = false } = params;
  const prevAbono = Math.max(0, Number(pagoActual?.abono) || 0);
  const prevTiene = prevAbono > 0 && prevAbono < montoTotal;
  const prevSaldo = Math.max(0, montoTotal - prevAbono);

  let tipoPago: EstadoPago;
  let montoAbono: number;

  if (pagoActual?.estado_pago) {
    tipoPago = pagoActual.estado_pago;
    montoAbono =
      pagoActual.abono !== undefined
        ? Math.max(0, Number(pagoActual.abono) || 0)
        : tipoPago === 'Pagado Total'
        ? montoTotal
        : 0;
  } else if (pagoActual?.abono !== undefined) {
    if (prevAbono >= montoTotal && montoTotal > 0) {
      tipoPago = 'Pagado Total';
      montoAbono = montoTotal;
    } else if (prevAbono > 0) {
      tipoPago = 'Abono Parcial';
      montoAbono = prevAbono;
    } else {
      tipoPago = esAprobacionCotizacion ? 'Abono Parcial' : 'Pendiente';
      montoAbono = esAprobacionCotizacion ? Math.round(montoTotal * 0.5) : 0;
    }
  } else {
    tipoPago = esAprobacionCotizacion ? 'Abono Parcial' : 'Pendiente';
    montoAbono = esAprobacionCotizacion ? Math.round(montoTotal * 0.5) : 0;
  }

  // Fallback retrocompatible: si solo existe comprobante_pago legado, clasificar si es URL/imagen o referencia texto
  const rawLegacy = (pagoActual?.comprobante_pago || '').trim();
  const initialReferencia =
    (pagoActual?.referencia_pago || (!isImageProofRef(rawLegacy) ? rawLegacy : '')).trim();
  const initialComprobanteUrl =
    pagoActual?.comprobante_url ||
    (isImageProofRef(rawLegacy) ? rawLegacy : null);

  return {
    tipoPago,
    modoIngreso: prevTiene ? 'incremental' : 'acumulado',
    montoIncremental: prevSaldo,
    montoAbono,
    metodoPago: normalizeInitialMethod(pagoActual?.metodo_pago),
    referencia: initialReferencia,
    comprobanteUrl: initialComprobanteUrl,
    fechaPrometida: pagoActual?.fecha_prometida_pago || resolveFiadoFechaPrometida(),
    initialReferencia,
    initialComprobanteUrl,
  };
}

export function computeEffectivePaymentValues(params: {
  tipoPago: EstadoPago;
  montoTotal: number;
  abonoPrevioExistente: number;
  tieneAbonoPrevio: boolean;
  modoIngreso: 'incremental' | 'acumulado';
  montoIncremental: number;
  montoAbono: number;
  eraFiadoPrevio: boolean;
}): {
  abonoEfectivo: number;
  saldoPendiente: number;
  estadoPagoFinal: EstadoPago;
} {
  const {
    tipoPago,
    montoTotal,
    abonoPrevioExistente,
    tieneAbonoPrevio,
    modoIngreso,
    montoIncremental,
    montoAbono,
    eraFiadoPrevio,
  } = params;

  let abonoEfectivo = 0;
  if (tipoPago === 'Pagado Total') {
    abonoEfectivo = montoTotal;
  } else if (tipoPago === 'Pendiente') {
    abonoEfectivo = 0;
  } else if (tieneAbonoPrevio && modoIngreso === 'incremental') {
    abonoEfectivo = Math.min(montoTotal, abonoPrevioExistente + Math.max(0, Number(montoIncremental) || 0));
  } else {
    abonoEfectivo = Math.min(montoTotal, Math.max(0, Number(montoAbono) || 0));
  }

  const saldoPendiente = Math.max(0, montoTotal - abonoEfectivo);
  const mantenerFiadoEnAbono =
    saldoPendiente > 0 && (tipoPago === 'Fiado / Crédito' || (tipoPago === 'Abono Parcial' && eraFiadoPrevio));

  const estadoPagoFinal: EstadoPago =
    saldoPendiente <= 0 && montoTotal > 0
      ? 'Pagado Total'
      : mantenerFiadoEnAbono
      ? 'Fiado / Crédito'
      : abonoEfectivo > 0
      ? 'Abono Parcial'
      : 'Pendiente';

  return {
    abonoEfectivo,
    saldoPendiente,
    estadoPagoFinal,
  };
}

/**
 * Sincroniza el estado comercial UI de una Cotización tras actualizar su pago:
 * - Si llega al 100% (`saldo <= 0` con `total > 0`), pasa automáticamente a `'Facturada'`.
 * - Si estaba `'Facturada'` y se revierte por debajo del 100%, regresa a `'Aceptada'`.
 */
export function resolveCotizacionEstadoTrasPago(
  estadoActual: EstadoCotizacion | undefined,
  total: number,
  saldoPendiente: number,
  esAprobacion: boolean = false
): EstadoCotizacion {
  if (total > 0 && saldoPendiente <= 0) {
    return 'Facturada';
  }
  if (estadoActual === 'Facturada' && saldoPendiente > 0) {
    return 'Aceptada';
  }
  if (esAprobacion) {
    return 'Aceptada';
  }
  return estadoActual || 'Aceptada';
}

export function shouldInitializePaymentModal(params: {
  isOpen: boolean;
  entityKey: string;
  lastInitKey: string | null;
}): boolean {
  if (!params.isOpen) return false;
  return params.lastInitKey !== params.entityKey;
}

export { isEstadoPagoFiado };
