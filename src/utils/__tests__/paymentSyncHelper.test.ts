import { describe, it, expect } from 'vitest';
import type { OrdenTrabajo } from '../../types';
import type { VentaExpress } from '../../types/pos';
import {
  distributeParentPaymentToOTs,
  reconcileParentPaymentFromOT
} from '../paymentSyncHelper';
import { isOrdenTrabajoClosed, isVentaExpressClosed } from '../orderClosureHelper';

function makeOT(overrides: Partial<OrdenTrabajo>): OrdenTrabajo {
  return {
    id: 'ot-1',
    numero_ot: 'OT-0001',
    cotizacion_id: '',
    cotizacion_numero: '',
    cliente_nombre: 'Cliente Demo',
    cliente_telefono: '3000000000',
    item_nombre: 'Figura 3D',
    cantidad: 1,
    estado: 'En Cola',
    operador_asignado: 'Juan',
    fecha_creacion: '2026-12-20T12:00:00Z',
    tiempo_impresion_min: 120,
    tiempo_armado_min: 15,
    tiempo_pintura_min: 30,
    resina_nombre: 'Anycubic Standard Grey',
    maquina_nombre: 'Anycubic MONO 4',
    detalles_tecnicos: '',
    precio_cobrado: 100000,
    abono: 0,
    saldo_pendiente: 100000,
    estado_pago: 'Pendiente',
    ...overrides
  };
}

describe('paymentSyncHelper — Armonía bidireccional POS ↔ Cotización ↔ OT sin saltar etapas', () => {
  it('POS multi-OT en producción pagado al 100%: marca todas las OTs como Pagado Total SIN cambiar etapa hasta entregar', () => {
    const ot1 = makeOT({
      id: 'ot-a',
      numero_ot: 'OT-0101',
      pos_venta_id: 'pos-100',
      estado: 'En Cola',
      precio_cobrado: 120000,
      abono: 0,
      saldo_pendiente: 120000,
      estado_pago: 'Fiado / Crédito'
    });
    const ot2 = makeOT({
      id: 'ot-b',
      numero_ot: 'OT-0102',
      pos_venta_id: 'pos-100',
      estado: 'Pintura y Armado',
      precio_cobrado: 80000,
      abono: 40000,
      saldo_pendiente: 40000,
      estado_pago: 'Abono Parcial'
    });

    const map = distributeParentPaymentToOTs({
      parentTotal: 200000,
      parentAbono: 200000,
      parentSaldo: 0,
      parentEstadoPago: 'Pagado Total',
      metodoPago: 'Bre-B',
      referenciaPago: 'REF-999',
      linkedOTs: [ot1, ot2]
    });

    const res1 = map.get('ot-a')!;
    const res2 = map.get('ot-b')!;

    // Ambas quedan pagadas al 100%
    expect(res1.abono).toBe(120000);
    expect(res1.saldo_pendiente).toBe(0);
    expect(res1.estado_pago).toBe('Pagado Total');
    expect(res1.referencia_pago).toBe('REF-999');

    expect(res2.abono).toBe(80000);
    expect(res2.saldo_pendiente).toBe(0);
    expect(res2.estado_pago).toBe('Pagado Total');

    // NO saltan de etapa en Taller
    expect(res1.estado).toBe('En Cola');
    expect(res2.estado).toBe('Pintura y Armado');

    const ventaPagada: VentaExpress = {
      id: 'pos-100',
      numero_venta: 'POS-100',
      nombre_producto: 'Lote 2 figuras',
      cliente_nombre: 'Cliente Demo',
      cliente_telefono: '3000000000',
      total: 200000,
      abono: 200000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      estado_entrega: 'no_entregado',
      fecha_venta: '2026-12-20'
    };

    // Mientras no se entreguen, NO caen en Entregados y Cancelados
    expect(isOrdenTrabajoClosed(res1, [], [ventaPagada])).toBe(false);
    expect(isOrdenTrabajoClosed(res2, [], [ventaPagada])).toBe(false);
    expect(isVentaExpressClosed(ventaPagada, [res1, res2])).toBe(false);

    // Al completar su flujo normal a Entregado, ambas y la venta quedan cerradas
    const res1Ent: OrdenTrabajo = { ...res1, estado: 'Entregado' };
    const res2Ent: OrdenTrabajo = { ...res2, estado: 'Entregado' };
    expect(isOrdenTrabajoClosed(res1Ent, [], [ventaPagada])).toBe(true);
    expect(isOrdenTrabajoClosed(res2Ent, [], [ventaPagada])).toBe(true);
    expect(isVentaExpressClosed(ventaPagada, [res1Ent, res2Ent])).toBe(true);
  });

  it('Regresión POS-053 (OT-0059 + OT-0060 ya entregadas): pagar 100% en POS liquida todas las OTs hermanas', () => {
    const ot0059 = makeOT({
      id: 'cd14638f-c9b4-41b8-87df-d7bfe832c30c',
      numero_ot: 'OT-0059',
      pos_venta_id: 'pos-1796833752926',
      estado: 'Entregado',
      precio_cobrado: 152000,
      abono: 0,
      saldo_pendiente: 152000,
      estado_pago: 'Fiado / Crédito'
    });
    const ot0060 = makeOT({
      id: '64362f2b-d02a-461c-b7b7-ab7f0dd0a49b',
      numero_ot: 'OT-0060',
      pos_venta_id: 'pos-1796833752926',
      estado: 'Entregado',
      precio_cobrado: 38000,
      abono: 38000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total'
    });

    const map = distributeParentPaymentToOTs({
      parentTotal: 190000,
      parentAbono: 190000,
      parentSaldo: 0,
      parentEstadoPago: 'Pagado Total',
      linkedOTs: [ot0059, ot0060]
    });

    expect(map.get(ot0059.id)!.abono).toBe(152000);
    expect(map.get(ot0059.id)!.saldo_pendiente).toBe(0);
    expect(map.get(ot0059.id)!.estado_pago).toBe('Pagado Total');
    expect(map.get(ot0060.id)!.abono).toBe(38000);
    expect(map.get(ot0060.id)!.saldo_pendiente).toBe(0);
    expect(map.get(ot0060.id)!.estado_pago).toBe('Pagado Total');
  });

  it('Cotización multi-OT con abono parcial y redondeo exacto en la última OT', () => {
    const ot1 = makeOT({ id: 'c-ot-1', cotizacion_id: 'cot-1', estado: 'Imprimiendo', precio_cobrado: 10000 });
    const ot2 = makeOT({ id: 'c-ot-2', cotizacion_id: 'cot-1', estado: 'Curado', precio_cobrado: 10000 });
    const ot3 = makeOT({ id: 'c-ot-3', cotizacion_id: 'cot-1', estado: 'Control de Calidad', precio_cobrado: 10000 });

    const map = distributeParentPaymentToOTs({
      parentTotal: 30000,
      parentAbono: 10000,
      linkedOTs: [ot1, ot2, ot3]
    });

    const a1 = map.get('c-ot-1')!;
    const a2 = map.get('c-ot-2')!;
    const a3 = map.get('c-ot-3')!;

    expect((a1.abono ?? 0) + (a2.abono ?? 0) + (a3.abono ?? 0)).toBe(10000);
    expect((a1.saldo_pendiente ?? 0) + (a2.saldo_pendiente ?? 0) + (a3.saldo_pendiente ?? 0)).toBe(20000);
    expect(a1.estado).toBe('Imprimiendo');
    expect(a2.estado).toBe('Curado');
    expect(a3.estado).toBe('Control de Calidad');
    expect(a1.estado_pago).toBe('Abono Parcial');
  });

  it('Pago registrado en una OT individual de un lote multi-OT consolida el total en el padre sin tocar las hermanas', () => {
    const prevOT1 = makeOT({
      id: 'lote-1',
      precio_cobrado: 120000,
      abono: 60000,
      saldo_pendiente: 60000,
      estado_pago: 'Abono Parcial'
    });
    const ot2 = makeOT({
      id: 'lote-2',
      precio_cobrado: 80000,
      abono: 80000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total'
    });
    const updatedOT1: OrdenTrabajo = {
      ...prevOT1,
      abono: 120000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total'
    };

    const rec = reconcileParentPaymentFromOT({
      updatedOT: updatedOT1,
      prevOT: prevOT1,
      siblingOTs: [prevOT1, ot2],
      parentTotal: 200000,
      parentPrevAbono: 140000
    });

    expect(rec.abono).toBe(200000);
    expect(rec.saldo_pendiente).toBe(0);
    expect(rec.estado_pago).toBe('Pagado Total');
    expect(rec.es_fiado).toBe(false);
  });

  it('POS mixto (ítem de stock ya pagado/entregado + 1 OT): abonar en la OT conserva el pago del ítem de stock', () => {
    const prevOT = makeOT({
      id: 'mix-ot',
      precio_cobrado: 100000,
      abono: 0,
      saldo_pendiente: 100000,
      estado_pago: 'Fiado / Crédito'
    });
    const updatedOT: OrdenTrabajo = {
      ...prevOT,
      abono: 100000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total'
    };

    // POS total $150.000: $50.000 de stock entregado (ya abonados) + $100.000 en OT
    const rec = reconcileParentPaymentFromOT({
      updatedOT,
      prevOT,
      siblingOTs: [prevOT],
      parentTotal: 150000,
      parentPrevAbono: 50000,
      parentEsFiado: true,
      parentEstadoPago: 'Fiado / Crédito'
    });

    expect(rec.abono).toBe(150000);
    expect(rec.saldo_pendiente).toBe(0);
    expect(rec.estado_pago).toBe('Pagado Total');
    expect(rec.es_fiado).toBe(false);
  });

  it('Reversión de pago ($0) y Fiado/Crédito se propagan en armonía en ambos sentidos', () => {
    const ot1 = makeOT({
      id: 'rev-1',
      precio_cobrado: 100000,
      abono: 100000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      estado: 'Control de Calidad'
    });

    const mapRevert = distributeParentPaymentToOTs({
      parentTotal: 100000,
      parentAbono: 0,
      parentSaldo: 100000,
      parentEstadoPago: 'Fiado / Crédito',
      esFiado: true,
      comprobanteUrl: null,
      linkedOTs: [ot1]
    });

    const reverted = mapRevert.get('rev-1')!;
    expect(reverted.abono).toBe(0);
    expect(reverted.saldo_pendiente).toBe(100000);
    expect(reverted.estado_pago).toBe('Fiado / Crédito');
    expect(reverted.estado).toBe('Control de Calidad');
    expect(reverted.comprobante_url).toBeUndefined();

    const recFromOt = reconcileParentPaymentFromOT({
      updatedOT: reverted,
      prevOT: ot1,
      siblingOTs: [ot1],
      parentTotal: 100000,
      parentPrevAbono: 100000
    });
    expect(recFromOt.abono).toBe(0);
    expect(recFromOt.saldo_pendiente).toBe(100000);
    expect(recFromOt.estado_pago).toBe('Fiado / Crédito');
    expect(recFromOt.es_fiado).toBe(true);
  });
});
