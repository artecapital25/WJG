import { describe, it, expect } from 'vitest';
import type { CuentaCobro, OrdenTrabajo } from '../../types';
import type { VentaExpress } from '../../types/pos';
import {
  otMatchesCuenta,
  otMatchesVenta,
  ventaMatchesCuenta
} from '../../components/cuentasCobro/cuentasCobroUtils';
import {
  isVentaExpressArchived,
  isVentaExpressClosed,
  isVentaExpressDelivered100
} from '../orderClosureHelper';
import { syncVentaDeliveryFromDeliveredOTs } from '../posItemsHelper';
import { generarConsecutivoPOS } from '../../services/posService';

function makeVentaPOS061(): VentaExpress {
  return {
    id: 'pos-1797095835733',
    numero_venta: 'POS-061',
    nombre_producto: 'Figura 12 cm en resina + Figura 12 cm en resina',
    cliente_id: '5a2ac8cf-bfc6-4ed5-8643-f243ade73ca0',
    cliente_nombre: 'Constansa Bravo',
    cliente_telefono: '3000000000',
    total: 240000,
    abono: 240000,
    saldo_pendiente: 0,
    estado_pago: 'Pagado Total',
    estado_entrega: 'entregado',
    cantidad_vendida: 2,
    cantidad_entregada_total: 2,
    cantidad_pendiente_total: 0,
    requiere_ot: false,
    es_fiado: false,
    fecha_venta: '2026-12-12',
    metodo_pago: 'Bre-B',
    creado_por: 'Juan',
    ot_id: '2546b41e-a1f8-465d-a9bc-252dc44743d8',
    ot_numero: 'OT-0073',
    ot_ids: [
      '2546b41e-a1f8-465d-a9bc-252dc44743d8',
      'd8380e50-429c-4f9d-831d-f4e81d78b0d0'
    ],
    ot_numeros: ['OT-0073', 'OT-0072'],
    items: [
      {
        id: 'pos-it-1797095689425-bt690',
        nombre_producto: 'Figura 12 cm en resina',
        cantidad: 1,
        precio_unitario: 120000,
        subtotal: 120000,
        estado_entrega: 'entregado',
        cantidad_entregada: 1,
        cantidad_pendiente_produccion: 0,
        requiere_ot: false,
        ot_id: 'ot-pos-1797095841280-0-3bnz',
        ot_numero: 'OT-0072'
      },
      {
        id: 'pos-it-1797095765072-myglr',
        nombre_producto: 'Figura 12 cm en resina',
        cantidad: 1,
        precio_unitario: 120000,
        subtotal: 120000,
        estado_entrega: 'entregado',
        cantidad_entregada: 1,
        cantidad_pendiente_produccion: 0,
        requiere_ot: false,
        ot_id: 'ot-pos-1797095841280-1-gdyx',
        ot_numero: 'OT-0073'
      }
    ]
  };
}

function makeOTBase(overrides: Partial<OrdenTrabajo>): OrdenTrabajo {
  return {
    id: 'ot-base',
    numero_ot: 'OT-0001',
    cotizacion_id: '',
    cotizacion_numero: '',
    cliente_nombre: 'Cliente Base',
    cliente_telefono: '3000000000',
    item_nombre: 'Pieza 3D',
    cantidad: 1,
    estado: 'En Cola',
    operador_asignado: 'Juan',
    fecha_creacion: '2026-12-12T17:00:00Z',
    tiempo_impresion_min: 120,
    tiempo_armado_min: 15,
    tiempo_pintura_min: 30,
    resina_nombre: 'Anycubic Standard Grey',
    maquina_nombre: 'Anycubic MONO 4',
    detalles_tecnicos: '',
    precio_cobrado: 120000,
    abono: 120000,
    saldo_pendiente: 0,
    estado_pago: 'Pagado Total',
    ...overrides
  };
}

describe('Colisión de consecutivo POS-061 y enlace autoritativo OT ↔ POS ↔ CuentaCobro', () => {
  const ventaPos061 = makeVentaPOS061();

  const ot0072 = makeOTBase({
    id: 'd8380e50-429c-4f9d-831d-f4e81d78b0d0',
    numero_ot: 'OT-0072',
    cliente_nombre: 'Constansa Bravo',
    item_nombre: 'Figura 12 cm en resina',
    estado: 'Entregado',
    pos_venta_id: 'pos-1797095835733',
    cotizacion_numero: 'POS-061',
    pos_item_id: 'pos-it-1797095689425-bt690'
  });

  const ot0073 = makeOTBase({
    id: '2546b41e-a1f8-465d-a9bc-252dc44743d8',
    numero_ot: 'OT-0073',
    cliente_nombre: 'Constansa Bravo',
    item_nombre: 'Figura 12 cm en resina',
    estado: 'Entregado',
    pos_venta_id: 'pos-1797095835733',
    cotizacion_numero: 'POS-061',
    pos_item_id: 'pos-it-1797095765072-myglr'
  });

  // OT huérfana de una venta anterior eliminada que reutilizaba el consecutivo POS-061
  const ot0071Pavlova = makeOTBase({
    id: 'a1bd5d8f-8573-46f9-868e-47577b20c6c2',
    numero_ot: 'OT-0071',
    cliente_nombre: 'Pavlova',
    item_nombre: 'Medalla de halloween',
    estado: 'Listo para Entrega',
    pos_venta_id: 'pos-1797040470158',
    cotizacion_numero: 'POS-061',
    precio_cobrado: 15000,
    abono: 0,
    saldo_pendiente: 15000,
    estado_pago: 'Fiado / Crédito'
  });

  const todasLasOTs = [ot0071Pavlova, ot0072, ot0073];

  it('no vincula la OT huérfana OT-0071 (Pavlova) a POS-061 (Constansa Bravo)', () => {
    expect(otMatchesVenta(ot0071Pavlova, ventaPos061)).toBe(false);
    expect(otMatchesVenta(ot0072, ventaPos061)).toBe(true);
    expect(otMatchesVenta(ot0073, ventaPos061)).toBe(true);
  });

  it('permite cerrar y archivar POS-061 cuando sus OTs reales están entregadas y pagadas al 100%', () => {
    expect(isVentaExpressDelivered100(ventaPos061, todasLasOTs)).toBe(true);
    expect(isVentaExpressClosed(ventaPos061, todasLasOTs)).toBe(true);
    expect(isVentaExpressArchived(ventaPos061, todasLasOTs)).toBe(true);
  });

  it('no cruza CC-0071 (Pavlova) con OT-0072/OT-0073 ni con POS-061 (Constansa Bravo)', () => {
    const cc0071: CuentaCobro = {
      id: ot0071Pavlova.id,
      numero_cc: 'CC-0071',
      cotizacion_id: '',
      cotizacion_numero: 'POS-061',
      pos_venta_id: ot0071Pavlova.pos_venta_id,
      cliente: {
        id: 'cli-pavlova',
        codigo: 1,
        nombre: 'Pavlova',
        nit_cc: '',
        telefono: '3000000000',
        correo: ''
      },
      fecha_emision: '2026-12-12',
      items_resumen: 'Medalla de halloween',
      total: 15000,
      abono: 0,
      saldo_pendiente: 15000,
      estado_pago: 'Fiado / Crédito'
    };

    expect(otMatchesCuenta(ot0071Pavlova, cc0071)).toBe(true);
    expect(otMatchesCuenta(ot0072, cc0071)).toBe(false);
    expect(otMatchesCuenta(ot0073, cc0071)).toBe(false);
    expect(ventaMatchesCuenta(ventaPos061, cc0071)).toBe(false);
  });

  it('mantiene compatibilidad con OTs legadas sin pos_venta_id', () => {
    const otLegada = makeOTBase({
      id: 'ot-legacy-1',
      numero_ot: 'OT-0024',
      pos_venta_id: undefined,
      cotizacion_numero: 'POS-020',
      cliente_nombre: 'Pavlova',
      item_nombre: 'Aretes y anillo mariposa'
    });
    const ventaLegada: VentaExpress = {
      ...ventaPos061,
      id: 'pos-1795453073404',
      numero_venta: 'POS-020',
      ot_id: 'ot-legacy-1',
      ot_numero: 'OT-0024',
      ot_ids: [],
      ot_numeros: [],
      cliente_nombre: 'Pavlova',
      nombre_producto: 'Aretes y anillo mariposa'
    };

    expect(otMatchesVenta(otLegada, ventaLegada)).toBe(true);
  });

  it('syncVentaDeliveryFromDeliveredOTs no se bloquea por la OT huérfana OT-0071', () => {
    const posPendiente: VentaExpress = {
      ...ventaPos061,
      estado_entrega: 'no_entregado',
      cantidad_entregada_total: 0,
      cantidad_pendiente_total: 2,
      requiere_ot: true,
      items: ventaPos061.items!.map(it => ({
        ...it,
        estado_entrega: 'no_entregado',
        cantidad_entregada: 0,
        cantidad_pendiente_produccion: 1,
        requiere_ot: true
      }))
    };

    const { updatedVenta, changed } = syncVentaDeliveryFromDeliveredOTs(posPendiente, todasLasOTs);
    expect(changed).toBe(true);
    expect(updatedVenta.estado_entrega).toBe('entregado');
    expect(updatedVenta.cantidad_pendiente_total).toBe(0);
    expect(updatedVenta.requiere_ot).toBe(false);
  });

  it('generarConsecutivoPOS no reutiliza POS-061 si existe una OT referenciando POS-061', () => {
    const ventasSinPos061: VentaExpress[] = [
      { ...ventaPos061, id: 'pos-060', numero_venta: 'POS-060' }
    ];
    expect(generarConsecutivoPOS(ventasSinPos061, [ot0071Pavlova])).toBe('POS-062');
  });
});
