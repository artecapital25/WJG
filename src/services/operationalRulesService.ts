import { ConfiguracionTaller, EstadoOT, OrdenTrabajo } from '../types';
import { ModoDescuentoStockPOS } from '../types/pos';

export type ReglaAnticipo50 = 'flexible' | 'estricto';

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
 * Opción B: Las OTs originadas en POS o autorizadas como Fiado / Crédito
 * están exentas del bloqueo automático de pago en Taller y Supabase.
 */
export function isOtExemptFromPaymentBlock(
  ot: Partial<Pick<OrdenTrabajo, 'estado_pago' | 'pos_venta_id' | 'cotizacion_numero'>>
): boolean {
  if (ot.pos_venta_id && String(ot.pos_venta_id).trim().length > 0) return true;
  if (ot.cotizacion_numero && String(ot.cotizacion_numero).trim().toUpperCase().startsWith('POS-')) return true;
  if (/fiado|cr[eé]dito/i.test(ot.estado_pago || '')) return true;
  return false;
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
  config?: Partial<ConfiguracionTaller> | null
): OtAdvance50Evaluation {
  const esEtapaProduccion =
    nextStage === 'Imprimiendo' ||
    nextStage === 'Curado' ||
    nextStage === 'Pintura y Armado';
  const aplica = esEtapaProduccion;
  const abono = Math.max(0, Number(ot.abono) || 0);
  const saldo = Math.max(0, Number(ot.saldo_pendiente) || 0);
  const total = Number(ot.precio_cobrado) > 0 ? Number(ot.precio_cobrado) : abono + saldo;
  const requerido50 = Math.round(total * 0.5);
  const cumple50 = total <= 0 || abono >= requerido50;
  const modo: ReglaAnticipo50 = config?.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible';
  const exentaPorPosOFia = isOtExemptFromPaymentBlock(ot);

  const requiereAutorizacionFiado = esEtapaProduccion && !exentaPorPosOFia && total > 0 && !cumple50;
  const esEntregaSinPagoCompleto = nextStage === 'Entregado' && !exentaPorPosOFia && total > 0 && abono < total;
  const bloquea = requiereAutorizacionFiado || esEntregaSinPagoCompleto;
  const alertaFlexible = exentaPorPosOFia && total > 0 && (!cumple50 || abono < total);
  const faltantePara50 = Math.max(0, requerido50 - abono);
  const porcentajePagado = total > 0 ? Math.min(100, Math.round((abono / total) * 100)) : 100;

  let motivoBloqueo: string | undefined;
  if (requiereAutorizacionFiado) {
    motivoBloqueo = `No se puede pasar a "${nextStage}" porque no tiene al menos el 50% de anticipo ($${requerido50.toLocaleString('es-CO')} COP). Debes registrar el pago o autorizarla como Fiado / Crédito.`;
  } else if (esEntregaSinPagoCompleto) {
    motivoBloqueo = `No se puede marcar como "Entregado" con saldo pendiente ($${Math.max(0, total - abono).toLocaleString('es-CO')} COP). Registra el pago restante o autoriza la entrega como Fiado / Crédito.`;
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
