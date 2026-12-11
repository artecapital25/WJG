import { ConfiguracionTaller, EstadoOT, OrdenTrabajo } from '../types';
import { ModoDescuentoStockPOS } from '../types/pos';

export type ReglaAnticipo50 = 'flexible' | 'estricto';

export const FIADO_DEFAULT_DAYS = 7;

export interface OtAdvance50Evaluation {
  aplica: boolean;
  cumple50: boolean;
  modo: ReglaAnticipo50;
  bloquea: boolean;
  alertaFlexible: boolean;
  exentaPorPosOFia: boolean;
  requiereAutorizacionFiado: boolean;
  esEntregaSinPagoCompleto: boolean;
  motivoBloqueo?: string;
  total: number;
  abono: number;
  requerido50: number;
  faltantePara50: number;
  porcentajePagado: number;
}

export function isEstadoPagoFiado(
  estadoPago?: string | null,
  esFiado?: boolean | null
): boolean {
  return Boolean(esFiado) || /fiado|cr[eé]dito/i.test(estadoPago || '');
}

/**
 * Conserva la fecha prometida preestablecida (YYYY-MM-DD) si es válida;
 * de lo contrario asigna +7 días calendario a partir de la fecha local.
 */
export function resolveFiadoFechaPrometida(
  fechaExistente?: string | null,
  baseDate: Date = new Date()
): string {
  const clean = (fechaExistente || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    return clean.slice(0, 10);
  }
  const target = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + FIADO_DEFAULT_DAYS
  );
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function requiresFiadoConversionBy50Rule(params: {
  total: number;
  abono: number;
  estadoPago?: string | null;
  esFiado?: boolean | null;
}): boolean {
  const total = Math.max(0, Number(params.total) || 0);
  const abono = Math.max(0, Number(params.abono) || 0);
  if (total <= 0) return false;
  if (isEstadoPagoFiado(params.estadoPago, params.esFiado)) return false;
  return abono < Math.round(total * 0.5);
}

export function resolveDefaultPosStockMode(
  config?: Partial<ConfiguracionTaller> | null
): ModoDescuentoStockPOS {
  const mode: ModoDescuentoStockPOS = config?.pos_descuento_stock_default || 'inmediato';
  if (config?.pos_bloquear_sin_descuento && mode === 'ninguno') {
    return 'inmediato';
  }
  return mode;
}

export function isPosNoDeductionAllowed(
  config?: Partial<ConfiguracionTaller> | null
): boolean {
  return !Boolean(config?.pos_bloquear_sin_descuento);
}

/**
 * Una OT solo queda exenta del bloqueo por anticipo/saldo cuando ya fue autorizada como Fiado / Crédito.
 * Aplica por igual a OTs originadas en POS o en Cotizaciones.
 */
export function isOtExemptFromPaymentBlock(
  ot: Partial<Pick<OrdenTrabajo, 'estado_pago' | 'pos_venta_id' | 'cotizacion_numero'>>
): boolean {
  return isEstadoPagoFiado(ot.estado_pago);
}

export function evaluateOtAdvance50Rule(
  ot: Pick<OrdenTrabajo, 'estado'> &
    Partial<
      Pick<
        OrdenTrabajo,
        'precio_cobrado' | 'abono' | 'saldo_pendiente' | 'estado_pago' | 'pos_venta_id' | 'cotizacion_numero'
      >
    >,
  nextStage: EstadoOT | null | undefined,
  config?: Partial<ConfiguracionTaller> | null,
  opciones?: { ventaVinculada?: { estado_pago?: string; es_fiado?: boolean } | null }
): OtAdvance50Evaluation {
  const esFaseActiva = Boolean(nextStage && nextStage !== 'En Cola');
  const aplica = esFaseActiva;
  const abono = Math.max(0, Number(ot.abono) || 0);
  const saldo = Math.max(0, Number(ot.saldo_pendiente) || 0);
  const total = Number(ot.precio_cobrado) > 0 ? Number(ot.precio_cobrado) : abono + saldo;
  const requerido50 = Math.round(total * 0.5);
  const cumple50 = total <= 0 || abono >= requerido50;
  const modo: ReglaAnticipo50 = config?.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible';
  const yaEsFiado =
    isEstadoPagoFiado(ot.estado_pago) ||
    isEstadoPagoFiado(opciones?.ventaVinculada?.estado_pago, opciones?.ventaVinculada?.es_fiado);
  const exentaPorPosOFia = yaEsFiado;

  const requiereAutorizacionFiado = esFaseActiva && !yaEsFiado && total > 0 && !cumple50;
  const esEntregaSinPagoCompleto = nextStage === 'Entregado' && !yaEsFiado && total > 0 && abono < total;
  const bloquea = requiereAutorizacionFiado || esEntregaSinPagoCompleto;
  const alertaFlexible = false;
  const faltantePara50 = Math.max(0, requerido50 - abono);
  const porcentajePagado = total > 0 ? Math.min(100, Math.round((abono / total) * 100)) : 100;

  let motivoBloqueo: string | undefined;
  if (requiereAutorizacionFiado) {
    motivoBloqueo = `El pedido tiene menos del 50% de anticipo ($${requerido50.toLocaleString('es-CO')} COP). Al confirmar una sola vez pasará a Fiado / Crédito para "${nextStage}" y no volverá a alertar en las siguientes fases.`;
  } else if (esEntregaSinPagoCompleto) {
    motivoBloqueo = `El pedido tiene saldo pendiente ($${Math.max(0, total - abono).toLocaleString('es-CO')} COP) al intentar marcar como "Entregado". Registra el pago restante o confirma 1 sola vez el paso a Fiado / Crédito.`;
  }

  return {
    aplica,
    cumple50,
    modo,
    bloquea,
    alertaFlexible,
    exentaPorPosOFia,
    requiereAutorizacionFiado,
    esEntregaSinPagoCompleto,
    motivoBloqueo,
    total,
    abono,
    requerido50,
    faltantePara50,
    porcentajePagado
  };
}
