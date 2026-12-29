import type { EstadoPago, OrdenTrabajo } from '../types';
import { isEstadoPagoFiado } from '../services/operationalRulesService';

export interface DistributeParentPaymentParams {
  parentTotal: number;
  parentAbono: number;
  parentSaldo?: number;
  parentEstadoPago?: EstadoPago | string;
  esFiado?: boolean;
  metodoPago?: string;
  referenciaPago?: string;
  /**
   * Si es `null`, se limpia `comprobante_url` en las OTs.
   * Si es `undefined`, se preserva el valor actual de cada OT.
   */
  comprobanteUrl?: string | null;
  comprobantePago?: string;
  linkedOTs: OrdenTrabajo[];
  nowIso?: string;
}

export interface ReconcileParentPaymentParams {
  updatedOT: OrdenTrabajo;
  prevOT?: OrdenTrabajo;
  siblingOTs: OrdenTrabajo[];
  parentTotal: number;
  parentPrevAbono: number;
  parentEsFiado?: boolean;
  parentEstadoPago?: EstadoPago | string;
}

export interface ReconciledParentPayment {
  abono: number;
  saldo_pendiente: number;
  estado_pago: EstadoPago;
  es_fiado: boolean;
}

/**
 * Distribuye de forma exacta y proporcional el pago de un documento padre (POS o Cotización)
 * hacia TODAS sus OTs vinculadas (en producción o ya entregadas).
 *
 * REGLA DE ORO: nunca modifica `ot.estado` (no salta etapas de Taller).
 */
export function distributeParentPaymentToOTs(
  params: DistributeParentPaymentParams
): Map<string, OrdenTrabajo> {
  const result = new Map<string, OrdenTrabajo>();
  const { linkedOTs } = params;
  if (!linkedOTs || linkedOTs.length === 0) return result;

  const parentTotal = Math.max(0, Math.round(Number(params.parentTotal) || 0));
  const parentAbonoRaw = Math.max(0, Math.round(Number(params.parentAbono) || 0));
  const parentAbono = parentTotal > 0 ? Math.min(parentAbonoRaw, parentTotal) : parentAbonoRaw;
  const parentSaldo =
    params.parentSaldo !== undefined
      ? Math.max(0, Math.round(Number(params.parentSaldo) || 0))
      : Math.max(0, parentTotal - parentAbono);
  const parentPaid100 =
    (parentTotal > 0 && parentSaldo <= 0) || params.parentEstadoPago === 'Pagado Total';
  const esFiado =
    !parentPaid100 &&
    Boolean(params.esFiado || isEstadoPagoFiado(params.parentEstadoPago));
  const nowIso = params.nowIso || new Date().toISOString();

  const precios = linkedOTs.map(ot => {
    const raw = Number(ot.precio_cobrado) || 0;
    if (raw > 0) return Math.round(raw);
    return linkedOTs.length === 1 ? parentTotal : 0;
  });
  const sumPrecioOTs = precios.reduce((acc, p) => acc + p, 0);

  let abonoRestante = 0;
  if (!parentPaid100 && parentAbono > 0 && sumPrecioOTs > 0) {
    if (sumPrecioOTs >= parentTotal || parentTotal <= 0) {
      abonoRestante = Math.min(parentAbono, sumPrecioOTs);
    } else {
      // POS mixto: parte del total corresponde a ítems de stock inmediato sin OT
      abonoRestante = Math.min(
        sumPrecioOTs,
        Math.round(parentAbono * (sumPrecioOTs / parentTotal))
      );
    }
  }
  const abonoParaOTs = abonoRestante;

  linkedOTs.forEach((ot, idx) => {
    const precioOT = precios[idx];
    const isLast = idx === linkedOTs.length - 1;

    let abonoOT = 0;
    let saldoOT = 0;
    let estadoPagoOT: EstadoPago = 'Pendiente';

    if (parentPaid100) {
      abonoOT = precioOT;
      saldoOT = 0;
      estadoPagoOT = 'Pagado Total';
    } else if (parentAbono <= 0 || abonoParaOTs <= 0) {
      abonoOT = 0;
      saldoOT = precioOT;
      estadoPagoOT = esFiado ? 'Fiado / Crédito' : 'Pendiente';
    } else {
      if (isLast) {
        abonoOT = Math.min(precioOT, Math.max(0, abonoRestante));
      } else {
        const share =
          sumPrecioOTs > 0
            ? Math.round((abonoParaOTs * precioOT) / sumPrecioOTs)
            : 0;
        abonoOT = Math.min(precioOT, Math.max(0, Math.min(share, abonoRestante)));
      }
      abonoRestante = Math.max(0, abonoRestante - abonoOT);
      saldoOT = Math.max(0, precioOT - abonoOT);
      estadoPagoOT =
        saldoOT <= 0 && precioOT > 0
          ? 'Pagado Total'
          : esFiado
            ? 'Fiado / Crédito'
            : abonoOT > 0
              ? 'Abono Parcial'
              : 'Pendiente';
    }

    const nextComprobanteUrl =
      params.comprobanteUrl === null
        ? undefined
        : params.comprobanteUrl !== undefined
          ? params.comprobanteUrl
          : ot.comprobante_url;
    const nextReferenciaPago =
      params.referenciaPago !== undefined ? params.referenciaPago : ot.referencia_pago;
    const nextComprobantePago =
      params.comprobantePago !== undefined
        ? params.comprobantePago
        : nextReferenciaPago || nextComprobanteUrl || ot.comprobante_pago;

    result.set(ot.id, {
      ...ot,
      // Preservar siempre la etapa actual de producción en Taller
      estado: ot.estado,
      precio_cobrado: precioOT > 0 ? precioOT : ot.precio_cobrado,
      abono: abonoOT,
      saldo_pendiente: saldoOT,
      estado_pago: estadoPagoOT,
      metodo_pago: params.metodoPago || ot.metodo_pago,
      referencia_pago: nextReferenciaPago,
      comprobante_url: nextComprobanteUrl,
      comprobante_pago: nextComprobantePago,
      ultima_actividad_at: nowIso
    });
  });

  return result;
}

/**
 * Reconcilia el pago consolidado de un documento padre (POS o Cotización)
 * cuando se registra o ajusta un abono directamente en una de sus OTs.
 *
 * - En lotes multi-OT completos (`sumPrecioOTs >= parentTotal`): suma los abonos de todas las OTs hermanas.
 * - En ventas mixtas (`sumPrecioOTs < parentTotal`, ej. stock inmediato + OT): aplica el delta de la OT
 *   sin borrar el pago correspondiente a los ítems ya entregados de mostrador.
 */
export function reconcileParentPaymentFromOT(
  params: ReconcileParentPaymentParams
): ReconciledParentPayment {
  const parentTotal = Math.max(0, Math.round(Number(params.parentTotal) || 0));
  const parentPrevAbono = Math.max(0, Math.round(Number(params.parentPrevAbono) || 0));
  const { updatedOT, prevOT } = params;

  const baseSiblings = Array.isArray(params.siblingOTs) ? params.siblingOTs : [];
  const mergedSiblings: OrdenTrabajo[] = [];
  let foundUpdated = false;
  for (const sib of baseSiblings) {
    if (sib.id === updatedOT.id) {
      mergedSiblings.push(updatedOT);
      foundUpdated = true;
    } else {
      mergedSiblings.push(sib);
    }
  }
  if (!foundUpdated) {
    mergedSiblings.push(updatedOT);
  }

  const sumPrecioOTs = mergedSiblings.reduce(
    (acc, o) => acc + Math.max(0, Math.round(Number(o.precio_cobrado) || 0)),
    0
  );
  const sumAbonosOTs = mergedSiblings.reduce(
    (acc, o) => acc + Math.max(0, Math.round(Number(o.abono) || 0)),
    0
  );

  let abonoConsolidado = 0;
  if (
    parentTotal <= 0 ||
    sumPrecioOTs >= parentTotal ||
    (mergedSiblings.length === 1 && sumPrecioOTs <= 0)
  ) {
    abonoConsolidado =
      parentTotal > 0 ? Math.min(parentTotal, sumAbonosOTs) : sumAbonosOTs;
  } else {
    // POS mixto: conservar el abono previo de los ítems sin OT aplicando únicamente el delta de esta OT
    const prevAbonoOT = Math.max(0, Math.round(Number(prevOT?.abono) || 0));
    const nuevoAbonoOT = Math.max(0, Math.round(Number(updatedOT.abono) || 0));
    const deltaOT = nuevoAbonoOT - prevAbonoOT;
    const rawCandidate = parentPrevAbono + deltaOT;
    const minFloor = Math.min(parentTotal, sumAbonosOTs);
    if (deltaOT < 0 && rawCandidate < minFloor) {
      abonoConsolidado = Math.max(0, rawCandidate);
    } else {
      abonoConsolidado = Math.min(parentTotal, Math.max(minFloor, rawCandidate));
    }
  }

  const saldoConsolidado = Math.max(0, Math.round(parentTotal - abonoConsolidado));
  const esFiadoFinal =
    saldoConsolidado > 0 &&
    Boolean(
      params.parentEsFiado ||
        isEstadoPagoFiado(params.parentEstadoPago) ||
        isEstadoPagoFiado(updatedOT.estado_pago)
    );

  const estadoPagoConsolidado: EstadoPago =
    saldoConsolidado <= 0 && parentTotal > 0
      ? 'Pagado Total'
      : esFiadoFinal
        ? 'Fiado / Crédito'
        : abonoConsolidado > 0
          ? 'Abono Parcial'
          : 'Pendiente';

  return {
    abono: abonoConsolidado,
    saldo_pendiente: saldoConsolidado,
    estado_pago: estadoPagoConsolidado,
    es_fiado: esFiadoFinal
  };
}
