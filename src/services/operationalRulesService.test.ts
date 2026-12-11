import { describe, expect, it } from 'vitest';
import {
  evaluateOtAdvance50Rule,
  isEstadoPagoFiado,
  isOtExemptFromPaymentBlock,
  requiresFiadoConversionBy50Rule,
  resolveFiadoFechaPrometida
} from './operationalRulesService';

describe('operationalRulesService — regla unificada 50% -> Fiado', () => {
  it('bloquea una sola vez al salir de En Cola sin 50% tanto para POS como para Cotización', () => {
    const otPos = {
      estado: 'En Cola' as const,
      pos_venta_id: 'pos-123',
      cotizacion_numero: 'POS-056',
      precio_cobrado: 100000,
      abono: 0,
      saldo_pendiente: 100000,
      estado_pago: 'Pendiente' as const
    };
    const otCot = {
      estado: 'En Cola' as const,
      cotizacion_numero: '26-080',
      precio_cobrado: 100000,
      abono: 20000,
      saldo_pendiente: 80000,
      estado_pago: 'Abono Parcial' as const
    };

    expect(isOtExemptFromPaymentBlock(otPos)).toBe(false);
    expect(isOtExemptFromPaymentBlock(otCot)).toBe(false);

    for (const fase of ['Imprimiendo', 'Curado', 'Pintura y Armado', 'Control de Calidad', 'Listo para Entrega', 'Entregado'] as const) {
      const rPos = evaluateOtAdvance50Rule(otPos, fase, null);
      const rCot = evaluateOtAdvance50Rule(otCot, fase, null);
      expect(rPos.bloquea).toBe(true);
      expect(rPos.requiereAutorizacionFiado).toBe(true);
      expect(rCot.bloquea).toBe(true);
      expect(rCot.requiereAutorizacionFiado).toBe(true);
    }
  });

  it('una vez en Fiado / Crédito, no vuelve a bloquear ni muestra alertas repetitivas en ninguna fase', () => {
    const otFiado = {
      estado: 'Imprimiendo' as const,
      pos_venta_id: 'pos-123',
      precio_cobrado: 100000,
      abono: 20000,
      saldo_pendiente: 80000,
      estado_pago: 'Fiado / Crédito' as const
    };

    for (const fase of ['Curado', 'Pintura y Armado', 'Control de Calidad', 'Listo para Entrega', 'Entregado'] as const) {
      const res = evaluateOtAdvance50Rule(otFiado, fase, null);
      expect(res.bloquea).toBe(false);
      expect(res.alertaFlexible).toBe(false);
      expect(res.exentaPorPosOFia).toBe(true);
    }
  });

  it('reconoce Fiado heredado de la venta POS vinculada sin volver a bloquear', () => {
    const otSinSync = {
      estado: 'En Cola' as const,
      pos_venta_id: 'pos-999',
      precio_cobrado: 90000,
      abono: 0,
      saldo_pendiente: 90000,
      estado_pago: 'Pendiente' as const
    };
    const res = evaluateOtAdvance50Rule(otSinSync, 'Imprimiendo', null, {
      ventaVinculada: { estado_pago: 'Fiado / Crédito', es_fiado: true }
    });
    expect(res.bloquea).toBe(false);
    expect(res.alertaFlexible).toBe(false);
  });

  it('resolveFiadoFechaPrometida conserva fecha existente y usa +7 días calendario si no existe', () => {
    expect(resolveFiadoFechaPrometida('2026-12-20')).toBe('2026-12-20');
    const base = new Date(2026, 11, 10); // 2026-12-10
    expect(resolveFiadoFechaPrometida('', base)).toBe('2026-12-17');
    expect(resolveFiadoFechaPrometida(undefined, base)).toBe('2026-12-17');
  });

  it('requiresFiadoConversionBy50Rule y isEstadoPagoFiado evalúan correctamente los umbrales', () => {
    expect(isEstadoPagoFiado('Fiado / Crédito', false)).toBe(true);
    expect(isEstadoPagoFiado('Pendiente', true)).toBe(true);
    expect(requiresFiadoConversionBy50Rule({ total: 100000, abono: 49999, estadoPago: 'Abono Parcial' })).toBe(true);
    expect(requiresFiadoConversionBy50Rule({ total: 100000, abono: 50000, estadoPago: 'Abono Parcial' })).toBe(false);
    expect(requiresFiadoConversionBy50Rule({ total: 100000, abono: 0, estadoPago: 'Fiado / Crédito' })).toBe(false);
  });
});
