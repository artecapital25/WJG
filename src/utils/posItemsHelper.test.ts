import { describe, expect, it } from 'vitest';
import {
  buildResumenEntregaTexto,
  calcularAjustesStockMultiItemPOS,
  calcularStockEsperadoPorProductoPOS,
  createEmptyPosItem,
  distribuirPagoEntreItemsOT,
  markVentaFullyDelivered,
  normalizeVentaItems,
  resolveEstadoPagoPOS,
  summarizeVentaItems,
  syncVentaDeliveryFromDeliveredOTs
} from './posItemsHelper';
import { crearDocPDFReciboPOS } from '../services/pdfService';
import type { ConfiguracionTaller, OrdenTrabajo } from '../types';
import type { VentaExpress } from '../types/pos';

const mockConfig: ConfiguracionTaller = {
  tarifa_kwh: 800,
  margen_merma_resina: 10,
  telefono_contacto: '+57 320 2796115',
  telefono_contacto2: '3503443140',
  correo: 'wjgeeks3d@gmail.com',
  instagram: '@wjgeeks3d',
  nequi: '3202796115',
  bre_b: '0090778625',
  titular_cuenta: 'Germán Reyes'
};

describe('posItemsHelper — POS 2.0 multi-producto, entrega parcial y fiado', () => {
  it('maneja el caso Cascanueces: 2 vendidos, 1 entregado de stock y 1 pendiente para OT', () => {
    const cascanueces = createEmptyPosItem({
      id: 'item-casca',
      nombre_producto: 'Cascanueces Navideño 20cm',
      producto_stock_id: 'stock-casca',
      cantidad: 2,
      cantidad_entregada: 1,
      estado_entrega: 'parcial',
      precio_unitario: 60000,
      subtotal: 120000,
      requiere_ot: true,
      estado_diseno: 'ya_realizado'
    });

    const venta: Partial<VentaExpress> = {
      id: 'pos-casca-1',
      numero_venta: 'POS-050',
      items: [cascanueces],
      total: 120000,
      abono: 60000,
      saldo_pendiente: 60000
    };

    const itemsNorm = normalizeVentaItems(venta);
    expect(itemsNorm).toHaveLength(1);
    expect(itemsNorm[0].cantidad_entregada).toBe(1);
    expect(itemsNorm[0].requiere_ot).toBe(true);

    const summary = summarizeVentaItems(itemsNorm);
    expect(summary.estadoEntregaGlobal).toBe('parcial');
    expect(summary.cantidadEntregadaTotal).toBe(1);
    expect(summary.cantidadPendienteTotal).toBe(1);
    expect(summary.totalBruto).toBe(120000);
    expect(summary.requiereOT).toBe(true);

    // Solo descuenta 1 unidad del inventario físico (la entregada)
    const ajustes = calcularAjustesStockMultiItemPOS(undefined, venta);
    expect(ajustes).toEqual([{ productoId: 'stock-casca', deltaStock: -1 }]);
  });

  it('soporta venta POS multi-producto con 3 ítems y distribuye abonos entre 2 OTs enlazadas', () => {
    const itemA = createEmptyPosItem({
      id: 'it-a',
      nombre_producto: 'Cascanueces Stock',
      producto_stock_id: 'prod-a',
      foto_url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      cantidad: 2,
      cantidad_entregada: 2,
      estado_entrega: 'entregado',
      precio_unitario: 40000,
      requiere_ot: false
    });
    const itemB = createEmptyPosItem({
      id: 'it-b',
      nombre_producto: 'Batman Escala 1:10',
      cantidad: 1,
      cantidad_entregada: 0,
      estado_entrega: 'no_entregado',
      precio_unitario: 120000,
      requiere_ot: true,
      estado_diseno: 'ya_realizado',
      ot_numero: 'OT-0101'
    });
    const itemC = createEmptyPosItem({
      id: 'it-c',
      nombre_producto: 'Busto Personalizado',
      cantidad: 2,
      cantidad_entregada: 1,
      estado_entrega: 'parcial',
      producto_stock_id: 'prod-c',
      precio_unitario: 50000,
      requiere_ot: true,
      estado_diseno: 'requiere_nuevo',
      ot_numero: 'OT-0102'
    });

    const venta: VentaExpress = {
      id: 'pos-multi-1',
      numero_venta: 'POS-051',
      nombre_producto: '',
      cliente_nombre: 'Carlos Prueba',
      cliente_telefono: '3001112233',
      items: [itemA, itemB, itemC],
      total: 300000,
      abono: 150000,
      saldo_pendiente: 150000,
      estado_pago: 'Abono Parcial',
      fecha_venta: '2026-12-08',
      notas: '',
      requiere_ot: true,
      ot_numeros: ['OT-0101', 'OT-0102']
    };

    const summary = summarizeVentaItems(normalizeVentaItems(venta));
    expect(summary.totalBruto).toBe(300000);
    expect(summary.cantidadTotal).toBe(5);
    expect(summary.cantidadEntregadaTotal).toBe(3);
    expect(summary.cantidadPendienteTotal).toBe(2);
    expect(summary.estadoEntregaGlobal).toBe('parcial');

    const deltas = calcularAjustesStockMultiItemPOS(undefined, venta);
    expect(deltas).toEqual(
      expect.arrayContaining([
        { productoId: 'prod-a', deltaStock: -2 },
        { productoId: 'prod-c', deltaStock: -1 }
      ])
    );

    const allocs = distribuirPagoEntreItemsOT([itemB, itemC], venta.total, venta.abono);
    expect(allocs).toHaveLength(2);
    expect(allocs[0].abonoOT + allocs[1].abonoOT).toBe(150000);
    expect(allocs[0].abonoOT).toBeGreaterThan(allocs[1].abonoOT);

    // Rollback debe conocer exactamente qué stock se descontó para devolverlo
    const stockEsperado = calcularStockEsperadoPorProductoPOS(venta);
    expect(stockEsperado.get('prod-a')).toBe(2);
    expect(stockEsperado.get('prod-c')).toBe(1);

    const resumenTxt = buildResumenEntregaTexto(venta);
    expect(resumenTxt).toContain('Cascanueces Stock');
    expect(resumenTxt).toContain('OT-0101');
    expect(resumenTxt).toContain('OT-0102');
  });

  it('resuelve correctamente estado Fiado / Crédito y genera PDF multi-producto en Carta y 80mm', () => {
    expect(resolveEstadoPagoPOS({ total: 100000, abono: 0, esFiado: true })).toBe('Fiado / Crédito');
    expect(resolveEstadoPagoPOS({ total: 100000, abono: 30000, esFiado: true })).toBe('Fiado / Crédito');
    expect(resolveEstadoPagoPOS({ total: 100000, abono: 100000, esFiado: true })).toBe('Pagado Total');

    const ventaFiada: VentaExpress = {
      id: 'pos-fiado-1',
      numero_venta: 'POS-052',
      nombre_producto: 'Cascanueces + Base',
      cliente_nombre: 'Ana Fiado',
      cliente_telefono: '3100001122',
      total: 100000,
      abono: 0,
      saldo_pendiente: 100000,
      estado_pago: 'Fiado / Crédito',
      es_fiado: true,
      fecha_venta: '2026-12-08',
      fecha_prometida_pago: '2026-12-20',
      notas: 'Pago quincenal',
      items: [
        createEmptyPosItem({
          nombre_producto: 'Cascanueces 18cm',
          cantidad: 2,
          cantidad_entregada: 1,
          estado_entrega: 'parcial',
          precio_unitario: 35000,
          ot_numero: 'OT-0200'
        }),
        createEmptyPosItem({
          nombre_producto: 'Base Grabada',
          cantidad: 1,
          cantidad_entregada: 1,
          estado_entrega: 'entregado',
          precio_unitario: 30000
        })
      ]
    };

    const docCarta = crearDocPDFReciboPOS(ventaFiada, mockConfig, 'reciboCarta', null);
    const docTicket = crearDocPDFReciboPOS(ventaFiada, mockConfig, 'ticket80mm', null);
    expect(docCarta.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    expect(docTicket.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('sincroniza entrega desde OT Entregado, marca entrega rápida sin doble descuento y devuelve stock vacío en POS cancelada', () => {
    const itemConOT = createEmptyPosItem({
      id: 'it-ot-1',
      nombre_producto: 'Cascanueces 20cm',
      producto_stock_id: 'prod-casca',
      modo_descuento_stock: 'inmediato',
      cantidad: 2,
      cantidad_entregada: 1,
      estado_entrega: 'parcial',
      precio_unitario: 60000,
      ot_id: 'ot-sync-1',
      ot_numero: 'OT-0501',
    });

    const venta: VentaExpress = {
      id: 'pos-sync-1',
      numero_venta: 'POS-501',
      nombre_producto: 'Cascanueces 20cm',
      cliente_nombre: 'Carlos Sync',
      cliente_telefono: '3005556677',
      total: 120000,
      abono: 120000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      fecha_venta: '2026-12-17',
      items: [itemConOT],
      ot_id: 'ot-sync-1',
      ot_numero: 'OT-0501',
      ot_ids: ['ot-sync-1'],
      ot_numeros: ['OT-0501'],
      estado_entrega: 'parcial',
      cantidad_entregada_total: 1,
      cantidad_pendiente_total: 1,
      requiere_ot: true,
    };

    const otEntregada: OrdenTrabajo = {
      id: 'ot-sync-1',
      numero_ot: 'OT-0501',
      cotizacion_id: '',
      cotizacion_numero: 'POS-501',
      pos_venta_id: 'pos-sync-1',
      pos_item_id: 'it-ot-1',
      cliente_nombre: 'Carlos Sync',
      cliente_telefono: '3005556677',
      item_nombre: 'Cascanueces 20cm',
      cantidad: 1,
      estado: 'Entregado',
      operador_asignado: 'Juan',
      fecha_creacion: '2026-12-17',
      tiempo_impresion_min: 120,
      tiempo_armado_min: 15,
      tiempo_pintura_min: 30,
      resina_nombre: 'Gris',
      maquina_nombre: 'Mono 4',
      detalles_tecnicos: '',
    };

    const { updatedVenta, changed } = syncVentaDeliveryFromDeliveredOTs(venta, [otEntregada]);
    expect(changed).toBe(true);
    expect(updatedVenta.estado_entrega).toBe('entregado');
    expect(updatedVenta.cantidad_entregada_total).toBe(2);
    expect(updatedVenta.cantidad_pendiente_total).toBe(0);
    expect(updatedVenta.requiere_ot).toBe(false);
    expect(updatedVenta.items?.[0].ot_numero).toBe('OT-0501');

    // Delta de stock solo descuenta la 1 unidad faltante (no 2)
    const deltas = calcularAjustesStockMultiItemPOS(venta, updatedVenta);
    expect(deltas).toEqual([{ productoId: 'prod-casca', deltaStock: -1 }]);

    // Marcar entrega rápida sobre una copia y validar idempotencia (sin doble descuento)
    const deliveredDirect = markVentaFullyDelivered(venta);
    expect(deliveredDirect.estado_entrega).toBe('entregado');
    expect(calcularAjustesStockMultiItemPOS(deliveredDirect, deliveredDirect)).toEqual([]);

    // POS cancelada retorna Map vacío en stock esperado
    const cancelada: VentaExpress = { ...deliveredDirect, estado_pago: 'Cancelada' };
    expect(calcularStockEsperadoPorProductoPOS(cancelada).size).toBe(0);
  });
});
