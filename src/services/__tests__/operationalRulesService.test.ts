import { describe, it, expect } from 'vitest';
import {
  resolveDefaultPosStockMode,
  isPosNoDeductionAllowed,
  evaluateOtAdvance50Rule
} from '../operationalRulesService';

describe('operationalRulesService (Ola 3)', () => {
  describe('POS auto-stock rules', () => {
    it('defaults to inmediato and respects parcial_al_liquidar when not blocked', () => {
      expect(resolveDefaultPosStockMode()).toBe('inmediato');
      expect(resolveDefaultPosStockMode({ pos_descuento_stock_default: 'parcial_al_liquidar' })).toBe(
        'parcial_al_liquidar'
      );
      expect(resolveDefaultPosStockMode({ pos_descuento_stock_default: 'ninguno' })).toBe('ninguno');
    });

    it('coerces ninguno to inmediato when pos_bloquear_sin_descuento is true', () => {
      expect(
        resolveDefaultPosStockMode({
          pos_descuento_stock_default: 'ninguno',
          pos_bloquear_sin_descuento: true
        })
      ).toBe('inmediato');
    });

    it('reports whether no-deduction mode is allowed based on pos_bloquear_sin_descuento', () => {
      expect(isPosNoDeductionAllowed()).toBe(true);
      expect(isPosNoDeductionAllowed({ pos_bloquear_sin_descuento: false })).toBe(true);
      expect(isPosNoDeductionAllowed({ pos_bloquear_sin_descuento: true })).toBe(false);
    });
  });

  describe('OT 50% advance rule & POS/Fiado exemption (Opción B)', () => {
    const lowAdvanceStandardOt = {
      estado: 'En Cola' as const,
      precio_cobrado: 100000,
      abono: 0,
      saldo_pendiente: 100000,
      estado_pago: 'Pendiente' as const
    };

    it('bloquea y solicita autorización a Fiado cuando una OT estándar con $0 intenta pasar a Imprimiendo/Curado/Pintura', () => {
      for (const stage of ['Imprimiendo', 'Curado', 'Pintura y Armado'] as const) {
        const evalRes = evaluateOtAdvance50Rule(lowAdvanceStandardOt, stage);
        expect(evalRes.aplica).toBe(true);
        expect(evalRes.cumple50).toBe(false);
        expect(evalRes.exentaPorPosOFia).toBe(false);
        expect(evalRes.requiereAutorizacionFiado).toBe(true);
        expect(evalRes.bloquea).toBe(true);
        expect(evalRes.requerido50).toBe(50000);
        expect(evalRes.faltantePara50).toBe(50000);
        expect(evalRes.porcentajePagado).toBe(0);
      }
    });

    it('permite avanzar una OT estándar a Imprimiendo cuando tiene >= 50% abonado', () => {
      const paidOk = evaluateOtAdvance50Rule(
        {
          estado: 'En Cola',
          precio_cobrado: 100000,
          abono: 50000,
          saldo_pendiente: 50000,
          estado_pago: 'Abono Parcial'
        },
        'Imprimiendo'
      );
      expect(paidOk.cumple50).toBe(true);
      expect(paidOk.requiereAutorizacionFiado).toBe(false);
      expect(paidOk.bloquea).toBe(false);
    });

    it('exime del bloqueo a OTs originadas en POS o autorizadas como Fiado / Crédito incluso con $0', () => {
      const posOt = {
        ...lowAdvanceStandardOt,
        pos_venta_id: 'pos-123',
        cotizacion_numero: 'POS-0045'
      };
      for (const stage of ['Imprimiendo', 'Curado', 'Pintura y Armado', 'Entregado'] as const) {
        const resPos = evaluateOtAdvance50Rule(posOt, stage);
        expect(resPos.exentaPorPosOFia).toBe(true);
        expect(resPos.bloquea).toBe(false);
        expect(resPos.requiereAutorizacionFiado).toBe(false);
        expect(resPos.esEntregaSinPagoCompleto).toBe(false);
      }

      const fiadoOt = {
        ...lowAdvanceStandardOt,
        estado_pago: 'Fiado / Crédito' as const
      };
      for (const stage of ['Imprimiendo', 'Curado', 'Pintura y Armado', 'Entregado'] as const) {
        const resFiado = evaluateOtAdvance50Rule(fiadoOt, stage);
        expect(resFiado.exentaPorPosOFia).toBe(true);
        expect(resFiado.bloquea).toBe(false);
        expect(resFiado.alertaFlexible).toBe(true);
      }
    });

    it('bloquea entrega de OT estándar con saldo pendiente solicitando pago o pase a Fiado', () => {
      const deliveryBlocked = evaluateOtAdvance50Rule(
        {
          estado: 'Control de Calidad',
          precio_cobrado: 100000,
          abono: 50000,
          saldo_pendiente: 50000,
          estado_pago: 'Abono Parcial'
        },
        'Entregado'
      );
      expect(deliveryBlocked.esEntregaSinPagoCompleto).toBe(true);
      expect(deliveryBlocked.bloquea).toBe(true);
      expect(deliveryBlocked.motivoBloqueo).toMatch(/Entregado/i);
    });
  });
});
