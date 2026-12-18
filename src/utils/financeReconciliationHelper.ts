import type { Cotizacion, OrdenTrabajo, PaymentRecord } from '../types';
import type { VentaExpress } from '../types/pos';
import { otMatchesVenta } from '../components/cuentasCobro/cuentasCobroUtils';
import { isVentaExpressCanceled } from './orderClosureHelper';
import { getBogotaDateString } from './processRadarHelper';
import { matchesOwnerFilter, normalizeOwnerName, resolveSaleOwnerForOT } from './salesOwnership';

export type MetodoPagoBucket = 'BRE_B' | 'NEQUI' | 'EFECTIVO' | 'OTROS';

export interface LedgerCashflowSummary {
  totalIngresos: number;
  recaudadoBreB: number;
  recaudadoNequi: number;
  recaudadoEfectivo: number;
  recaudadoOtros: number;
  recaudoPOS: number;
  recaudoCotizaciones: number;
  abonosCount: number;
}

export interface PosLedgerDiscrepancy {
  venta: VentaExpress;
  posAbono: number;
  ledgerSum: number;
  delta: number;
}

/**
 * Normaliza un medio de pago (Bre-B, BRE_B, Nequi, Efectivo, Transferencia) a su caja canónica.
 */
export function normalizeMetodoPagoBucket(metodoRaw?: string | null): MetodoPagoBucket {
  const clean = String(metodoRaw || '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .trim();
  if (clean.includes('bre')) return 'BRE_B';
  if (clean.includes('nequi')) return 'NEQUI';
  if (clean.includes('efect') || clean.includes('cash')) return 'EFECTIVO';
  return 'OTROS';
}

/**
 * Evalúa si un medio de pago almacenado en BD (ej. 'BRE_B') coincide con un filtro de UI (ej. 'Bre-B').
 */
export function matchesMetodoPagoFilter(
  metodoRaw: string | undefined | null,
  filtro: string
): boolean {
  const cleanFiltro = String(filtro || '').trim();
  if (!cleanFiltro || cleanFiltro.toUpperCase() === 'TODOS') return true;
  return normalizeMetodoPagoBucket(metodoRaw) === normalizeMetodoPagoBucket(cleanFiltro);
}

/**
 * Extrae YYYY-MM-DD respetando la zona horaria America/Bogota cuando hay timestamp con hora.
 */
export function extractBogotaDateKey(isoOrDate?: string | null): string {
  const raw = String(isoOrDate || '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const normalizedIso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)
    ? raw.replace(' ', 'T')
    : raw;
  const parsed = new Date(normalizedIso);
  if (!Number.isNaN(parsed.getTime())) {
    return getBogotaDateString(parsed);
  }
  return raw.slice(0, 10);
}

/**
 * Extrae YYYY-MM en zona America/Bogota para agrupar recaudos mensuales por fecha de pago real.
 */
export function extractBogotaMonthKey(isoOrDate?: string | null): string {
  const dateKey = extractBogotaDateKey(isoOrDate);
  return dateKey.length >= 7 ? dateKey.slice(0, 7) : '';
}

/**
 * Construye índices con la última fecha de pago registrada en `abonos_pagos` por POS, Cotización y OT.
 */
export function buildLastPaymentDateMap(abonos: PaymentRecord[]): {
  byPosId: Map<string, string>;
  byCotId: Map<string, string>;
  byOtId: Map<string, string>;
} {
  const byPosId = new Map<string, string>();
  const byCotId = new Map<string, string>();
  const byOtId = new Map<string, string>();

  const setIfNewer = (map: Map<string, string>, key: string | undefined | null, dateKey: string) => {
    const cleanKey = String(key || '').trim();
    if (!cleanKey || !dateKey) return;
    const prev = map.get(cleanKey);
    if (!prev || dateKey > prev) {
      map.set(cleanKey, dateKey);
    }
  };

  for (const ab of abonos) {
    if ((Number(ab.monto) || 0) <= 0) continue;
    const dateKey = extractBogotaDateKey(ab.fecha_pago || ab.created_at);
    if (!dateKey) continue;
    setIfNewer(byPosId, ab.pos_venta_id, dateKey);
    setIfNewer(byCotId, ab.cotizacion_id, dateKey);
    setIfNewer(byOtId, ab.orden_trabajo_id, dateKey);
  }

  return { byPosId, byCotId, byOtId };
}

function buildEntityLookups(params: {
  ventasExpress: VentaExpress[];
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
}) {
  const ventaById = new Map<string, VentaExpress>();
  const ventaByNumero = new Map<string, VentaExpress>();
  for (const v of params.ventasExpress) {
    if (v.id) ventaById.set(v.id, v);
    if (v.numero_venta) ventaByNumero.set(v.numero_venta, v);
  }

  const cotById = new Map<string, Cotizacion>();
  const cotByNumero = new Map<string, Cotizacion>();
  for (const c of params.cotizaciones) {
    if (c.id) cotById.set(c.id, c);
    if (c.numero_cot) cotByNumero.set(c.numero_cot, c);
  }

  const otById = new Map<string, OrdenTrabajo>();
  for (const o of params.ordenes) {
    if (o.id) otById.set(o.id, o);
  }

  return { ventaById, ventaByNumero, cotById, cotByNumero, otById };
}

/**
 * Calcula recaudos e ingresos por medio de pago y canal usando el Libro Central (`abonos_pagos`)
 * bajo criterio de flujo de caja real (`fecha_pago`), garantizando que abonos hechos en un mes
 * sobre ventas de meses anteriores se reflejen en el periodo de cobro.
 */
export function computeLedgerCashflowForFilters(params: {
  abonos: PaymentRecord[];
  ventasExpress: VentaExpress[];
  cotizaciones: Cotizacion[];
  ordenes?: OrdenTrabajo[];
  selectedMonth?: string;
  filterCanal?: 'todos' | 'cotizaciones' | 'pos';
  filterResponsable?: string;
  activeOperator?: string;
}): LedgerCashflowSummary {
  const ordenes = params.ordenes || [];
  const selectedMonth = params.selectedMonth || 'todos';
  const filterCanal = params.filterCanal || 'todos';
  const filterResponsable = params.filterResponsable || 'todos';

  const { ventaById, ventaByNumero, cotById, cotByNumero, otById } = buildEntityLookups({
    ventasExpress: params.ventasExpress,
    cotizaciones: params.cotizaciones,
    ordenes,
  });

  let totalIngresos = 0;
  let recaudadoBreB = 0;
  let recaudadoNequi = 0;
  let recaudadoEfectivo = 0;
  let recaudadoOtros = 0;
  let recaudoPOS = 0;
  let recaudoCotizaciones = 0;
  let abonosCount = 0;

  for (const ab of params.abonos) {
    const monto = Number(ab.monto) || 0;
    if (monto <= 0) continue;

    if (selectedMonth !== 'todos') {
      const payMonth = extractBogotaMonthKey(ab.fecha_pago || ab.created_at);
      if (payMonth !== selectedMonth) continue;
    }

    const otMatch = ab.orden_trabajo_id ? otById.get(ab.orden_trabajo_id) : undefined;
    const ventaMatch =
      (ab.pos_venta_id ? ventaById.get(ab.pos_venta_id) || ventaByNumero.get(ab.pos_venta_id) : undefined) ||
      (otMatch?.pos_venta_id ? ventaById.get(otMatch.pos_venta_id) : undefined);
    const cotMatch =
      (ab.cotizacion_id ? cotById.get(ab.cotizacion_id) : undefined) ||
      (otMatch?.cotizacion_id ? cotById.get(otMatch.cotizacion_id) : undefined) ||
      (otMatch?.cotizacion_numero ? cotByNumero.get(otMatch.cotizacion_numero) : undefined);

    const isPos = Boolean(
      ab.pos_venta_id || ab.origen_modulo === 'pos' || otMatch?.pos_venta_id || ventaMatch
    );

    if (filterCanal === 'pos' && !isPos) continue;
    if (filterCanal === 'cotizaciones' && isPos) continue;

    if (filterResponsable !== 'todos') {
      const resolvedOwner =
        normalizeOwnerName(ventaMatch?.creado_por) ||
        normalizeOwnerName(cotMatch?.vendedor) ||
        (otMatch ? resolveSaleOwnerForOT(otMatch, params.cotizaciones, params.ventasExpress) : null) ||
        normalizeOwnerName(ab.registrado_por);

      if (!matchesOwnerFilter(resolvedOwner, filterResponsable, params.activeOperator)) {
        continue;
      }
    }

    const bucket = normalizeMetodoPagoBucket(ab.metodo_pago);
    if (bucket === 'BRE_B') recaudadoBreB += monto;
    else if (bucket === 'NEQUI') recaudadoNequi += monto;
    else if (bucket === 'EFECTIVO') recaudadoEfectivo += monto;
    else recaudadoOtros += monto;

    totalIngresos += monto;
    if (isPos) recaudoPOS += monto;
    else recaudoCotizaciones += monto;
    abonosCount += 1;
  }

  return {
    totalIngresos: Math.round(totalIngresos),
    recaudadoBreB: Math.round(recaudadoBreB),
    recaudadoNequi: Math.round(recaudadoNequi),
    recaudadoEfectivo: Math.round(recaudadoEfectivo),
    recaudadoOtros: Math.round(recaudadoOtros),
    recaudoPOS: Math.round(recaudoPOS),
    recaudoCotizaciones: Math.round(recaudoCotizaciones),
    abonosCount,
  };
}

/**
 * Compara cada Venta POS activa con la sumatoria real en `abonos_pagos`
 * para detectar desincronizaciones y permitir su reconciliación automática.
 */
export function detectPosLedgerDiscrepancies(params: {
  ventasExpress: VentaExpress[];
  abonos: PaymentRecord[];
  ordenes?: OrdenTrabajo[];
}): {
  discrepancies: PosLedgerDiscrepancy[];
  totalDeltaCOP: number;
} {
  const ordenes = params.ordenes || [];
  const discrepancies: PosLedgerDiscrepancy[] = [];

  for (const v of params.ventasExpress) {
    if (isVentaExpressCanceled(v)) continue;

    const linkedOtIds = new Set<string>();
    if (v.ot_id) linkedOtIds.add(v.ot_id);
    if (Array.isArray(v.ot_ids)) {
      v.ot_ids.forEach(id => {
        if (id) linkedOtIds.add(id);
      });
    }
    for (const o of ordenes) {
      if (otMatchesVenta(o, v)) linkedOtIds.add(o.id);
    }

    const matchedIds = new Set<string>();
    let ledgerRawSum = 0;

    for (const ab of params.abonos) {
      const matchByPos =
        Boolean(ab.pos_venta_id) &&
        (ab.pos_venta_id === v.id || (v.numero_venta && ab.pos_venta_id === v.numero_venta));
      const matchByLinkedOt =
        !ab.pos_venta_id && Boolean(ab.orden_trabajo_id) && linkedOtIds.has(ab.orden_trabajo_id!);

      if ((matchByPos || matchByLinkedOt) && !matchedIds.has(ab.id)) {
        matchedIds.add(ab.id);
        ledgerRawSum += Number(ab.monto) || 0;
      }
    }

    const posAbono = Math.round(Math.max(0, Number(v.abono) || 0));
    const ledgerSum = Math.round(Math.max(0, ledgerRawSum));

    if (posAbono !== ledgerSum) {
      discrepancies.push({
        venta: v,
        posAbono,
        ledgerSum,
        delta: posAbono - ledgerSum,
      });
    }
  }

  return {
    discrepancies,
    totalDeltaCOP: discrepancies.reduce((sum, item) => sum + Math.abs(item.delta), 0),
  };
}
