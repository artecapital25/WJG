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

  describe('OT 50% advance rule', () => {
    const lowAdvanceOt = {
      estado: 'En Cola' as const,
      precio_cobrado: 100000,
      abono: 20000,
      saldo_pendiente: 80000
    };

    it('returns alertaFlexible without blocking in flexible mode when paid < 50% on En Cola -> Imprimiendo', () => {
      const evalRes = evaluateOtAdvance50Rule(lowAdvanceOt, 'Imprimiendo', {
        ot_regla_anticipo_50: 'flexible'
      });
      expect(evalRes.aplica).toBe(true);
      expect(evalRes.cumple50).toBe(false);
      expect(evalRes.alertaFlexible).toBe(true);
      expect(evalRes.bloquea).toBe(false);
      expect(evalRes.requerido50).toBe(50000);
      expect(evalRes.faltantePara50).toBe(30000);
      expect(evalRes.porcentajePagado).toBe(20);
    });

    it('blocks in estricto mode when paid < 50% and passes when >= 50% or on later transitions', () => {
      const blocked = evaluateOtAdvance50Rule(lowAdvanceOt, 'Imprimiendo', {
        ot_regla_anticipo_50: 'estricto'
      });
      expect(blocked.bloquea).toBe(true);
      expect(blocked.alertaFlexible).toBe(false);

      const paidOk = evaluateOtAdvance50Rule(
        { estado: 'En Cola', precio_cobrado: 100000, abono: 50000, saldo_pendiente: 50000 },
        'Imprimiendo',
        { ot_regla_anticipo_50: 'estricto' }
      );
      expect(paidOk.cumple50).toBe(true);
      expect(paidOk.bloquea).toBe(false);

      const laterStage = evaluateOtAdvance50Rule(
        { estado: 'Imprimiendo', precio_cobrado: 100000, abono: 0, saldo_pendiente: 100000 },
        'Curado',
        { ot_regla_anticipo_50: 'estricto' }
      );
      expect(laterStage.aplica).toBe(false);
      expect(laterStage.bloquea).toBe(false);
    });
  });
});
