import { describe, expect, it } from 'vitest';
import {
  PAYMENT_PROOF_BUCKET,
  PRIVATE_PROOF_PREFIX,
  extractPrivateProofPath,
  isImageProofRef,
} from '../paymentProofStorageService';
import {
  buildInitialPaymentModalState,
  computeEffectivePaymentValues,
  resolveCotizacionEstadoTrasPago,
  shouldInitializePaymentModal,
} from '../../components/payments/paymentModalState';
import { AREA_ADMIN_ROLES, canRoleManagePayments } from '../../hooks/useAuthorization';

describe('Unificación de pagos, referencias y soportes privados', () => {
  describe('paymentProofStorageService (bóveda privada comprobantes-pago)', () => {
    it('identifica correctamente referencias de imagen privadas, URLs HTTP(S) y DataURLs frente a texto legado', () => {
      expect(PAYMENT_PROOF_BUCKET).toBe('comprobantes-pago');
      expect(isImageProofRef(`${PRIVATE_PROOF_PREFIX}pagos/2026-12/cot-26-001.webp`)).toBe(true);
      expect(isImageProofRef('https://example.supabase.co/storage/v1/object/sign/comprobantes-pago/a.webp?token=1')).toBe(true);
      expect(isImageProofRef('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
      expect(isImageProofRef('Ref Nequi 0091283')).toBe(false);
      expect(isImageProofRef('')).toBe(false);
      expect(isImageProofRef(null)).toBe(false);
    });

    it('extrae el path relativo del objeto tanto de private:// como de URLs de storage', () => {
      expect(extractPrivateProofPath('private://comprobantes-pago/pagos/2026-12/pos-010.webp')).toBe(
        'pagos/2026-12/pos-010.webp'
      );
      expect(
        extractPrivateProofPath(
          'https://brjzpbqxjakihpsbkqfh.supabase.co/storage/v1/object/sign/comprobantes-pago/pagos/2026-12/ot-12.webp?token=abc'
        )
      ).toBe('pagos/2026-12/ot-12.webp');
      expect(extractPrivateProofPath('Ref texto plano')).toBeNull();
    });
  });

  describe('paymentModalState (fix selección "Pago Total" e inicialización controlada)', () => {
    it('solo inicializa al abrir o cambiar de entidad, evitando revertir "Pagado Total" tras re-renders del padre', () => {
      expect(shouldInitializePaymentModal({ isOpen: false, entityKey: 'cot-1', lastInitKey: null })).toBe(false);
      expect(shouldInitializePaymentModal({ isOpen: true, entityKey: 'cot-1', lastInitKey: null })).toBe(true);
      // Re-render con nuevo literal pagoActual={} pero mismo entityKey: NO re-inicializa
      expect(shouldInitializePaymentModal({ isOpen: true, entityKey: 'cot-1', lastInitKey: 'cot-1' })).toBe(false);
      // Cambio real a otra entidad mientras el modal sigue abierto: SÍ re-inicializa
      expect(shouldInitializePaymentModal({ isOpen: true, entityKey: 'cot-2', lastInitKey: 'cot-1' })).toBe(true);
    });

    it('conserva modo incremental con saldo restante sugerido cuando existe abono previo y liquida 100% en Pagado Total', () => {
      const init = buildInitialPaymentModalState({
        montoTotal: 200000,
        pagoActual: {
          estado_pago: 'Abono Parcial',
          abono: 80000,
          comprobante_pago: 'REF-BREB-991',
        },
        esAprobacionCotizacion: false,
      });

      expect(init.tipoPago).toBe('Abono Parcial');
      expect(init.modoIngreso).toBe('incremental');
      expect(init.montoIncremental).toBe(120000);
      expect(init.referencia).toBe('REF-BREB-991');
      expect(init.comprobanteUrl).toBeNull();

      // Al seleccionar "Pagado Total", debe computar abono = total y saldo = 0 sin revertirse
      const pagadoTotal = computeEffectivePaymentValues({
        tipoPago: 'Pagado Total',
        montoTotal: 200000,
        abonoPrevioExistente: 80000,
        tieneAbonoPrevio: true,
        modoIngreso: 'incremental',
        montoIncremental: 0,
        montoAbono: 80000,
        eraFiadoPrevio: false,
      });
      expect(pagadoTotal).toEqual({
        abonoEfectivo: 200000,
        saldoPendiente: 0,
        estadoPagoFinal: 'Pagado Total',
      });
    });

    it('respeta abono incremental y transición automática a Pagado Total al completar el 100%', () => {
      const parcial = computeEffectivePaymentValues({
        tipoPago: 'Abono Parcial',
        montoTotal: 150000,
        abonoPrevioExistente: 50000,
        tieneAbonoPrevio: true,
        modoIngreso: 'incremental',
        montoIncremental: 40000,
        montoAbono: 50000,
        eraFiadoPrevio: false,
      });
      expect(parcial).toEqual({
        abonoEfectivo: 90000,
        saldoPendiente: 60000,
        estadoPagoFinal: 'Abono Parcial',
      });

      const completado = computeEffectivePaymentValues({
        tipoPago: 'Abono Parcial',
        montoTotal: 150000,
        abonoPrevioExistente: 50000,
        tieneAbonoPrevio: true,
        modoIngreso: 'incremental',
        montoIncremental: 100000,
        montoAbono: 50000,
        eraFiadoPrevio: false,
      });
      expect(completado).toEqual({
        abonoEfectivo: 150000,
        saldoPendiente: 0,
        estadoPagoFinal: 'Pagado Total',
      });
    });
  });

  describe('resolveCotizacionEstadoTrasPago (reflejo inmediato en Facturación)', () => {
    it('transiciona automáticamente a Facturada al 100% y revierte a Aceptada si baja del 100%', () => {
      expect(resolveCotizacionEstadoTrasPago('Aceptada', 180000, 0, false)).toBe('Facturada');
      expect(resolveCotizacionEstadoTrasPago('Facturada', 180000, 45000, false)).toBe('Aceptada');
      expect(resolveCotizacionEstadoTrasPago('Borrador', 180000, 90000, true)).toBe('Aceptada');
      expect(resolveCotizacionEstadoTrasPago('Borrador', 180000, 90000, false)).toBe('Borrador');
    });
  });

  describe('RBAC de administradores de área para cobros y reversiones', () => {
    it('autoriza a los administradores de área activos (Germán, Wendy, Juan) y bloquea roles operativos o inactivos', () => {
      expect(AREA_ADMIN_ROLES).toEqual([
        'ADMIN_COBRANZAS',
        'PINTURA_ACABADOS',
        'IMPRESION_MANTENIMIENTO',
      ]);
      expect(canRoleManagePayments('ADMIN_COBRANZAS', true)).toBe(true);
      expect(canRoleManagePayments('PINTURA_ACABADOS', true)).toBe(true);
      expect(canRoleManagePayments('IMPRESION_MANTENIMIENTO', true)).toBe(true);
      expect(canRoleManagePayments('ADMIN_COBRANZAS', false)).toBe(false);
      expect(canRoleManagePayments('AUXILIAR_TALLER', true)).toBe(false);
      expect(canRoleManagePayments(undefined, true)).toBe(false);
    });
  });
});
