import { describe, expect, it } from 'vitest';
import {
  buildLastPaymentDateMap,
  computeLedgerCashflowForFilters,
  detectPosLedgerDiscrepancies,
  extractBogotaDateKey,
  extractBogotaMonthKey,
  matchesMetodoPagoFilter,
  normalizeMetodoPagoBucket,
} from './financeReconciliationHelper';
import type { Cotizacion, PaymentRecord } from '../types';
import type { VentaExpress } from '../types/pos';

describe('financeReconciliationHelper', () => {
  const ventaKratos: VentaExpress = {
    id: 'pos-1795453108821',
    numero_venta: 'POS-021',
    nombre_producto: 'Kit para pintar navideño',
    cliente_nombre: 'Kratos',
    cliente_telefono: '3000000000',
    total: 40000,
    abono: 40000,
    saldo_pendiente: 0,
    estado_pago: 'Pagado Total',
    fecha_venta: '2026-11-23',
    metodo_pago: 'Bre-B',
    estado_entrega: 'entregado',
    creado_por: 'Wendy',
    ot_id: 'f0a230a6-33bf-45c3-83d5-a1e4f960f1f7',
    ot_numero: 'OT-0025',
  };

  const abonoKratosDiciembre: PaymentRecord = {
    id: '020527b9-5af9-47bd-9d15-cce7ea7ff11b',
    monto: 40000,
    metodo_pago: 'BRE_B',
    pos_venta_id: 'pos-1795453108821',
    orden_trabajo_id: 'f0a230a6-33bf-45c3-83d5-a1e4f960f1f7',
    cliente_nombre: 'Kratos',
    origen_modulo: 'pos',
    tipo_movimiento: 'INGRESO',
    fecha_pago: '2026-12-18T17:23:47.992643+00:00',
  };

  it('normaliza y compara correctamente métodos de pago entre BD (BRE_B) y UI (Bre-B)', () => {
    expect(normalizeMetodoPagoBucket('BRE_B')).toBe('BRE_B');
    expect(normalizeMetodoPagoBucket('Bre-B')).toBe('BRE_B');
    expect(matchesMetodoPagoFilter('BRE_B', 'Bre-B')).toBe(true);
    expect(matchesMetodoPagoFilter('NEQUI', 'Nequi')).toBe(true);
    expect(matchesMetodoPagoFilter('EFECTIVO', 'Efectivo')).toBe(true);
    expect(matchesMetodoPagoFilter('TRANSFERENCIA', 'Transferencia')).toBe(true);
    expect(matchesMetodoPagoFilter('BRE_B', 'Nequi')).toBe(false);
    expect(matchesMetodoPagoFilter('BRE_B', 'TODOS')).toBe(true);
  });

  it('extrae fecha y mes respetando zona horaria America/Bogota', () => {
    expect(extractBogotaDateKey('2026-11-23')).toBe('2026-11-23');
    expect(extractBogotaMonthKey('2026-12-18T17:23:47.992643+00:00')).toBe('2026-12');
    // 2026-12-01 02:00 UTC son las 21:00 del 2026-11-30 en Bogotá
    expect(extractBogotaDateKey('2026-12-01T02:00:00Z')).toBe('2026-11-30');
    expect(extractBogotaMonthKey('2026-12-01T02:00:00Z')).toBe('2026-11');
  });

  it('refleja en diciembre el pago completo de Kratos (POS-021 vendida en noviembre)', () => {
    const abonoCotNov: PaymentRecord = {
      id: 'pay-cot-1',
      monto: 60000,
      metodo_pago: 'NEQUI',
      cotizacion_id: 'cot-nov',
      cliente_nombre: 'Ana',
      origen_modulo: 'cotizacion',
      fecha_pago: '2026-11-15T15:00:00Z',
    };

    const cotNov: Cotizacion = {
      id: 'cot-nov',
      numero_cot: '26-050',
      cliente: { id: 'c1', codigo: 1, nombre: 'Ana', telefono: '310', nit_cc: '', correo: '' },
      vendedor: 'Germán',
      fecha: '2026-11-15',
      items: [],
      subtotal: 60000,
      descuento_porcentaje: 0,
      iva_porcentaje: 0,
      iva_monto: 0,
      total: 60000,
      estado: 'Facturada',
      abono: 60000,
      saldo_pendiente: 0,
      notas: '',
      tiempo_entrega_estimado: '3 días',
    };

    const resDiciembre = computeLedgerCashflowForFilters({
      abonos: [abonoKratosDiciembre, abonoCotNov],
      ventasExpress: [ventaKratos],
      cotizaciones: [cotNov],
      selectedMonth: '2026-12',
      filterCanal: 'todos',
      filterResponsable: 'todos',
    });

    expect(resDiciembre.totalIngresos).toBe(40000);
    expect(resDiciembre.recaudadoBreB).toBe(40000);
    expect(resDiciembre.recaudoPOS).toBe(40000);
    expect(resDiciembre.recaudoCotizaciones).toBe(0);
    expect(resDiciembre.abonosCount).toBe(1);

    const resHistorico = computeLedgerCashflowForFilters({
      abonos: [abonoKratosDiciembre, abonoCotNov],
      ventasExpress: [ventaKratos],
      cotizaciones: [cotNov],
      selectedMonth: 'todos',
    });
    expect(resHistorico.totalIngresos).toBe(100000);
    expect(resHistorico.recaudoPOS).toBe(40000);
    expect(resHistorico.recaudoCotizaciones).toBe(60000);

    const lastPayMap = buildLastPaymentDateMap([abonoKratosDiciembre]);
    expect(lastPayMap.byPosId.get(ventaKratos.id)).toBe('2026-12-18');
  });

  it('detecta discrepancias cuando una POS dice Pagado Total pero abonos_pagos tiene $0', () => {
    const sinLedger = detectPosLedgerDiscrepancies({
      ventasExpress: [ventaKratos],
      abonos: [],
    });
    expect(sinLedger.discrepancies).toHaveLength(1);
    expect(sinLedger.discrepancies[0].posAbono).toBe(40000);
    expect(sinLedger.discrepancies[0].ledgerSum).toBe(0);
    expect(sinLedger.totalDeltaCOP).toBe(40000);

    const conciliada = detectPosLedgerDiscrepancies({
      ventasExpress: [ventaKratos],
      abonos: [abonoKratosDiciembre],
    });
    expect(conciliada.discrepancies).toHaveLength(0);
    expect(conciliada.totalDeltaCOP).toBe(0);
  });
});
