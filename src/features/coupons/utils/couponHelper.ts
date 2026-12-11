import { CuponDescuento, ResultadoAplicacionCupon } from '../types/coupons.types';

/**
 * Normaliza un código de cupón a mayúsculas sin espacios laterales.
 */
export function normalizeCouponCode(raw?: string | null): string {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Valida reglas de vigencia, mínimo de compra, usos máximos y calcula el descuento real en COP.
 */
export function validarYAplicarCupon(
  codigoRaw: string,
  subtotalCop: number,
  cupones: CuponDescuento[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): ResultadoAplicacionCupon {
  const codigo = normalizeCouponCode(codigoRaw);
  const subtotal = Math.max(0, Number(subtotalCop) || 0);

  if (!codigo) {
    return {
      valido: false,
      descuentoCop: 0,
      descuentoPorcentajeEquivalente: 0,
      totalFinal: subtotal,
      mensaje: 'Ingresa un código de cupón.'
    };
  }

  const cupon = cupones.find(c => normalizeCouponCode(c.codigo) === codigo);
  if (!cupon) {
    return {
      valido: false,
      descuentoCop: 0,
      descuentoPorcentajeEquivalente: 0,
      totalFinal: subtotal,
      mensaje: `El cupón "${codigo}" no existe.`
    };
  }

  if (!cupon.activo) {
    return {
      valido: false,
      cupon,
      descuentoCop: 0,
      descuentoPorcentajeEquivalente: 0,
      totalFinal: subtotal,
      mensaje: `El cupón "${codigo}" está desactivado.`
    };
  }

  if (cupon.fecha_expiracion && cupon.fecha_expiracion.slice(0, 10) < todayIso) {
    return {
      valido: false,
      cupon,
      descuentoCop: 0,
      descuentoPorcentajeEquivalente: 0,
      totalFinal: subtotal,
      mensaje: `El cupón "${codigo}" expiró el ${cupon.fecha_expiracion.slice(0, 10)}.`
    };
  }

  if (
    cupon.usos_maximos !== null &&
    cupon.usos_maximos !== undefined &&
    cupon.usos_maximos > 0 &&
    (cupon.usos_actuales || 0) >= cupon.usos_maximos
  ) {
    return {
      valido: false,
      cupon,
      descuentoCop: 0,
      descuentoPorcentajeEquivalente: 0,
      totalFinal: subtotal,
      mensaje: `El cupón "${codigo}" alcanzó su límite de usos (${cupon.usos_maximos}).`
    };
  }

  const minimo = Math.max(0, Number(cupon.minimo_compra) || 0);
  if (subtotal < minimo) {
    return {
      valido: false,
      cupon,
      descuentoCop: 0,
      descuentoPorcentajeEquivalente: 0,
      totalFinal: subtotal,
      mensaje: `Compra mínima requerida de $${minimo.toLocaleString('es-CO')} COP para aplicar "${codigo}".`
    };
  }

  const rawValor = Math.max(0, Number(cupon.valor) || 0);
  const descuentoBruto =
    cupon.tipo === 'porcentaje'
      ? Math.round((subtotal * Math.min(100, rawValor)) / 100)
      : Math.round(rawValor);
  const descuentoCop = Math.min(subtotal, Math.max(0, descuentoBruto));
  const totalFinal = Math.max(0, subtotal - descuentoCop);
  const descuentoPorcentajeEquivalente =
    subtotal > 0 ? Math.min(100, Number(((descuentoCop / subtotal) * 100).toFixed(2))) : 0;

  return {
    valido: true,
    cupon,
    descuentoCop,
    descuentoPorcentajeEquivalente,
    totalFinal,
    mensaje:
      cupon.tipo === 'porcentaje'
        ? `Cupón ${codigo} aplicado (-${rawValor}% • -$${descuentoCop.toLocaleString('es-CO')} COP).`
        : `Cupón ${codigo} aplicado (-$${descuentoCop.toLocaleString('es-CO')} COP).`
  };
}
