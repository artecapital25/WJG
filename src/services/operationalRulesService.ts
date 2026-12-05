import { ConfiguracionTaller, EstadoOT, OrdenTrabajo } from '../types';
import { ModoDescuentoStockPOS } from '../types/pos';

export type ReglaAnticipo50 = 'flexible' | 'estricto';

export interface OtAdvance50Evaluation {
  aplica: boolean;
  cumple50: boolean;
  modo: ReglaAnticipo50;
  bloquea: boolean;
  alertaFlexible: boolean;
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

export function evaluateOtAdvance50Rule(
  ot: Pick<OrdenTrabajo, 'estado' | 'precio_cobrado' | 'abono' | 'saldo_pendiente'>,
  nextStage: EstadoOT | null | undefined,
  config?: Partial<ConfiguracionTaller> | null
): OtAdvance50Evaluation {
  const aplica = ot.estado === 'En Cola' && nextStage === 'Imprimiendo';
  const abono = Math.max(0, Number(ot.abono) || 0);
  const saldo = Math.max(0, Number(ot.saldo_pendiente) || 0);
  const total = Number(ot.precio_cobrado) > 0 ? Number(ot.precio_cobrado) : abono + saldo;
  const requerido50 = Math.round(total * 0.5);
  const cumple50 = total <= 0 || abono >= requerido50;
  const modo: ReglaAnticipo50 = config?.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible';
  const bloquea = aplica && !cumple50 && modo === 'estricto';
  const alertaFlexible = aplica && !cumple50 && modo === 'flexible';
  const faltantePara50 = Math.max(0, requerido50 - abono);
  const porcentajePagado = total > 0 ? Math.min(100, Math.round((abono / total) * 100)) : 100;

  return {
    aplica,
    cumple50,
    modo,
    bloquea,
    alertaFlexible,
    total,
    abono,
    requerido50,
    faltantePara50,
    porcentajePagado
  };
}
