import { describe, it, expect } from 'vitest';
import {
  calcularAjusteStockEdicionPOS,
  calcularUnidadesComprometidasCredito,
  debeDescontarStockDefinitivo,
  resolveModoDescuentoStockPOS,
  ventaTieneStockDescontado
} from '../inventoryDeductionHelper';
import type { VentaExpress } from '../../types/pos';

const baseVenta = (overrides: Partial<VentaExpress> = {}): VentaExpress => ({
  id: 'pos-test-1',
  numero_venta: 'POS-999',
  nombre_producto: 'Figura Goku 5cm',
  cliente_nombre: 'Cliente Confianza',
  cliente_telefono: '3001234567',
  total: 45000,
  abono: 20000,
  saldo_pendiente: 25000,
  estado_pago: 'Abono Parcial',
  fecha_venta: '2026-12-01',
  producto_stock_id: 'prod-1',
  cantidad_vendida: 2,
  modo_descuento_stock: 'parcial_al_liquidar',
  stock_descontado_definitivo: false,
  descontar_stock: true,
  ...overrides
});

describe('inventoryDeductionHelper - Stock Crédito (parcial_al_liquidar) & Edición', () => {
  it('resuelve retrocompatibilidad cuando modo_descuento_stock es undefined', () => {
    expect(resolveModoDescuentoStockPOS({ producto_stock_id: 'p1', descontar_stock: true })).toBe('inmediato');
    expect(resolveModoDescuentoStockPOS({ producto_stock_id: 'p1', descontar_stock: false })).toBe('ninguno');
    expect(resolveModoDescuentoStockPOS({ descontar_stock: true })).toBe('ninguno');
  });

  it('NO descuenta stock definitivo mientras la venta a crédito tenga saldo pendiente > 0', () => {
    const ventaCredito = baseVenta({ saldo_pendiente: 25000, stock_descontado_definitivo: false });
    expect(debeDescontarStockDefinitivo(ventaCredito)).toBe(false);
    expect(ventaTieneStockDescontado(ventaCredito)).toBe(false);

    const ajustes = calcularAjusteStockEdicionPOS(undefined, ventaCredito);
    expect(ajustes).toEqual([]);

    const comprometidas = calcularUnidadesComprometidasCredito([ventaCredito]);
    expect(comprometidas.get('prod-1')).toBe(2);
  });

  it('descuenta stock exactamente una vez cuando la venta a crédito se liquida al 100%', () => {
    const prev = baseVenta({ abono: 20000, saldo_pendiente: 25000, stock_descontado_definitivo: false });
    const liquidada = baseVenta({
      abono: 45000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      stock_descontado_definitivo: true
    });

    const ajustesAlLiquidar = calcularAjusteStockEdicionPOS(prev, liquidada);
    expect(ajustesAlLiquidar).toEqual([{ productoId: 'prod-1', deltaStock: -2 }]);

    // Edición posterior sin cambios de cantidad ya estando liquidada -> 0 delta (sin doble descuento)
    const editPostLiquidacion = { ...liquidada, notas: 'Entregado' };
    const ajustesPost = calcularAjusteStockEdicionPOS(liquidada, editPostLiquidacion);
    expect(ajustesPost).toEqual([]);

    expect(calcularUnidadesComprometidasCredito([liquidada]).size).toBe(0);
  });

  it('repone stock si una venta liquidada en modo parcial_al_liquidar se revierte a saldo pendiente', () => {
    const liquidada = baseVenta({
      abono: 45000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      stock_descontado_definitivo: true
    });
    const revertida = baseVenta({
      abono: 15000,
      saldo_pendiente: 30000,
      estado_pago: 'Abono Parcial',
      stock_descontado_definitivo: false
    });

    const ajustes = calcularAjusteStockEdicionPOS(liquidada, revertida);
    expect(ajustes).toEqual([{ productoId: 'prod-1', deltaStock: 2 }]);
  });

  it('ajusta delta correcto al editar cantidad en modo inmediato', () => {
    const prev = baseVenta({
      modo_descuento_stock: 'inmediato',
      stock_descontado_definitivo: true,
      cantidad_vendida: 2
    });
    const next = baseVenta({
      modo_descuento_stock: 'inmediato',
      stock_descontado_definitivo: true,
      cantidad_vendida: 5
    });

    expect(calcularAjusteStockEdicionPOS(prev, next)).toEqual([{ productoId: 'prod-1', deltaStock: -3 }]);
  });
});
