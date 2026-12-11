import { describe, expect, it } from 'vitest';
import { normalizeCouponCode, validarYAplicarCupon } from './couponHelper';
import type { CuponDescuento } from '../types/coupons.types';

describe('couponHelper', () => {
  const cuponesBase: CuponDescuento[] = [
    {
      id: 'cup-1',
      codigo: 'WJG10',
      tipo: 'porcentaje',
      valor: 10,
      minimo_compra: 50000,
      usos_maximos: 10,
      usos_actuales: 2,
      fecha_expiracion: '2026-12-31',
      activo: true,
    },
    {
      id: 'cup-2',
      codigo: 'FIJO20K',
      tipo: 'monto_fijo',
      valor: 20000,
      minimo_compra: 0,
      usos_maximos: null,
      usos_actuales: 0,
      fecha_expiracion: null,
      activo: true,
    },
    {
      id: 'cup-inactivo',
      codigo: 'PAUSADO',
      tipo: 'porcentaje',
      valor: 15,
      minimo_compra: 0,
      usos_actuales: 0,
      activo: false,
    },
    {
      id: 'cup-expirado',
      codigo: 'OLD2025',
      tipo: 'porcentaje',
      valor: 20,
      minimo_compra: 0,
      usos_actuales: 0,
      fecha_expiracion: '2025-12-31',
      activo: true,
    },
    {
      id: 'cup-agotado',
      codigo: 'MAX2',
      tipo: 'porcentaje',
      valor: 15,
      minimo_compra: 0,
      usos_maximos: 2,
      usos_actuales: 2,
      activo: true,
    },
  ];

  it('normaliza códigos eliminando espacios y convirtiendo a mayúsculas', () => {
    expect(normalizeCouponCode('  wjg 10 ')).toBe('WJG10');
  });

  it('aplica descuento porcentual respetando mínimo de compra y vigencia', () => {
    const res = validarYAplicarCupon('wjg10', 100000, cuponesBase, '2026-04-15');
    expect(res.valido).toBe(true);
    expect(res.descuentoCop).toBe(10000);
    expect(res.totalFinal).toBe(90000);
  });

  it('aplica descuento de monto fijo sin exceder el subtotal', () => {
    const res = validarYAplicarCupon('FIJO20K', 15000, cuponesBase, '2026-04-15');
    expect(res.valido).toBe(true);
    expect(res.descuentoCop).toBe(15000);
    expect(res.totalFinal).toBe(0);
  });

  it('rechaza código inexistente, inactivo, expirado, agotado o bajo el mínimo', () => {
    expect(validarYAplicarCupon('NOEXISTE', 100000, cuponesBase, '2026-04-15').valido).toBe(false);
    expect(validarYAplicarCupon('PAUSADO', 100000, cuponesBase, '2026-04-15').valido).toBe(false);
    expect(validarYAplicarCupon('OLD2025', 100000, cuponesBase, '2026-04-15').valido).toBe(false);
    expect(validarYAplicarCupon('MAX2', 100000, cuponesBase, '2026-04-15').valido).toBe(false);
    expect(validarYAplicarCupon('WJG10', 30000, cuponesBase, '2026-04-15').valido).toBe(false);
  });
});
