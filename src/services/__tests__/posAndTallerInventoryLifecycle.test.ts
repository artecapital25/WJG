import { describe, it, expect } from 'vitest';
import {
  calcularAjusteStockEdicionPOS,
  calcularDeltasMaterialesOT,
  evaluarPoliticaCancelacionOT,
  otYaInicioProduccion
} from '../inventoryDeductionHelper';
import {
  calcularAjustesStockMultiItemPOS,
  calcularStockEsperadoPorProductoPOS,
  createEmptyPosItem,
  markVentaFullyDelivered
} from '../../utils/posItemsHelper';
import type { Filamento, Insumo, OrdenTrabajo, Resina, VentaExpress } from '../../types';

function applyStockAdjustments(
  stock: Record<string, number>,
  adjustments: Array<{ productoId: string; deltaStock: number }>
): Record<string, number> {
  const next = { ...stock };
  for (const adj of adjustments) {
    next[adj.productoId] = Math.max(0, (next[adj.productoId] || 0) + adj.deltaStock);
  }
  return next;
}

describe('ERR-002 — Ciclo de vida de inventario POS y Taller', () => {
  it('POS 1 producto entregado: crear -> editar cantidad -> cambiar producto -> cancelar deja stock exacto', () => {
    const stockInicial: Record<string, number> = { 'prod-A': 10, 'prod-B': 7 };
    let stock: Record<string, number> = { ...stockInicial };

    const ventaCreada: VentaExpress = {
      id: 'pos-1',
      numero_venta: 'POS-100',
      nombre_producto: 'Figura A',
      cliente_nombre: 'Cliente Test',
      cliente_telefono: '3001112233',
      total: 100000,
      abono: 100000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      fecha_venta: '2026-12-30',
      producto_stock_id: 'prod-A',
      cantidad_vendida: 2,
      estado_entrega: 'entregado',
      descontar_stock: true,
      modo_descuento_stock: 'inmediato',
      stock_descontado_definitivo: true,
      items: [
        createEmptyPosItem({
          id: 'it-1',
          nombre_producto: 'Figura A',
          producto_stock_id: 'prod-A',
          cantidad: 2,
          precio_unitario: 50000,
          estado_entrega: 'entregado',
          cantidad_entregada: 2,
          modo_descuento_stock: 'inmediato'
        })
      ]
    };

    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(undefined, ventaCreada));
    expect(stock).toEqual({ 'prod-A': 8, 'prod-B': 7 });

    // Editar cantidad de 2 a 4
    const ventaEditadaCant: VentaExpress = {
      ...ventaCreada,
      cantidad_vendida: 4,
      items: [
        {
          ...ventaCreada.items![0],
          cantidad: 4,
          cantidad_entregada: 4,
          subtotal: 200000
        }
      ]
    };
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaCreada, ventaEditadaCant));
    expect(stock).toEqual({ 'prod-A': 6, 'prod-B': 7 });

    // Cambiar producto A (4) -> producto B (3)
    const ventaEditadaProd: VentaExpress = {
      ...ventaEditadaCant,
      producto_stock_id: 'prod-B',
      cantidad_vendida: 3,
      items: [
        createEmptyPosItem({
          id: 'it-1',
          nombre_producto: 'Figura B',
          producto_stock_id: 'prod-B',
          cantidad: 3,
          precio_unitario: 50000,
          estado_entrega: 'entregado',
          cantidad_entregada: 3,
          modo_descuento_stock: 'inmediato'
        })
      ]
    };
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaEditadaCant, ventaEditadaProd));
    expect(stock).toEqual({ 'prod-A': 10, 'prod-B': 4 });

    // Cancelar venta repone producto B exactamente al stock inicial
    const ventaCancelada: VentaExpress = {
      ...ventaEditadaProd,
      estado_pago: 'Cancelada',
      cancelada_at: '2026-12-30T12:00:00Z'
    };
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaEditadaProd, ventaCancelada));
    expect(stock).toEqual(stockInicial);
  });

  it('POS multi-producto entregado: descuenta ambos y revierte ambos al eliminar', () => {
    const stockInicial: Record<string, number> = { 'prod-A': 5, 'prod-B': 8 };
    let stock: Record<string, number> = { ...stockInicial };

    const ventaMulti: VentaExpress = {
      id: 'pos-multi',
      numero_venta: 'POS-101',
      nombre_producto: 'Figura A + Figura B',
      cliente_nombre: 'Cliente Multi',
      cliente_telefono: '3002223344',
      total: 180000,
      abono: 180000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      fecha_venta: '2026-12-30',
      descontar_stock: true,
      modo_descuento_stock: 'inmediato',
      items: [
        createEmptyPosItem({
          id: 'm-1',
          nombre_producto: 'Figura A',
          producto_stock_id: 'prod-A',
          cantidad: 2,
          precio_unitario: 40000,
          estado_entrega: 'entregado',
          cantidad_entregada: 2,
          modo_descuento_stock: 'inmediato'
        }),
        createEmptyPosItem({
          id: 'm-2',
          nombre_producto: 'Figura B',
          producto_stock_id: 'prod-B',
          cantidad: 1,
          precio_unitario: 100000,
          estado_entrega: 'entregado',
          cantidad_entregada: 1,
          modo_descuento_stock: 'inmediato'
        })
      ]
    };

    stock = applyStockAdjustments(stock, calcularAjustesStockMultiItemPOS(undefined, ventaMulti));
    expect(stock).toEqual({ 'prod-A': 3, 'prod-B': 7 });

    // Eliminar / cancelar -> restitución completa
    stock = applyStockAdjustments(stock, calcularAjustesStockMultiItemPOS(ventaMulti, undefined));
    expect(stock).toEqual(stockInicial);
  });

  it('POS no_entregado (bajo pedido): NO descuenta al crear, descuenta al entregar y repone al cancelar', () => {
    const stockInicial: Record<string, number> = { 'prod-A': 4 };
    let stock: Record<string, number> = { ...stockInicial };

    const ventaPendiente: VentaExpress = {
      id: 'pos-pend',
      numero_venta: 'POS-102',
      nombre_producto: 'Figura Bajo Pedido',
      cliente_nombre: 'Cliente Pedido',
      cliente_telefono: '3003334455',
      total: 80000,
      abono: 40000,
      saldo_pendiente: 40000,
      estado_pago: 'Abono Parcial',
      fecha_venta: '2026-12-30',
      producto_stock_id: 'prod-A',
      cantidad_vendida: 2,
      estado_entrega: 'no_entregado',
      descontar_stock: true,
      modo_descuento_stock: 'ninguno',
      items: [
        createEmptyPosItem({
          id: 'p-1',
          nombre_producto: 'Figura Bajo Pedido',
          producto_stock_id: 'prod-A',
          cantidad: 2,
          precio_unitario: 40000,
          estado_entrega: 'no_entregado',
          cantidad_entregada: 0,
          modo_descuento_stock: 'ninguno'
        })
      ]
    };

    // Crear no descuenta nada
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(undefined, ventaPendiente));
    expect(stock).toEqual(stockInicial);

    // También en modo legado con estado_entrega = 'no_entregado'
    const esperadaLegado = calcularStockEsperadoPorProductoPOS({
      producto_stock_id: 'prod-A',
      cantidad_vendida: 2,
      estado_entrega: 'no_entregado',
      descontar_stock: true,
      modo_descuento_stock: 'inmediato'
    });
    expect(esperadaLegado.size).toBe(0);

    // Al marcar como entregada, promueve modo_descuento_stock y descuenta 2 unidades
    const ventaEntregada = markVentaFullyDelivered(ventaPendiente, 'inmediato');
    expect(ventaEntregada.modo_descuento_stock).toBe('inmediato');
    expect(ventaEntregada.items![0].modo_descuento_stock).toBe('inmediato');
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaPendiente, ventaEntregada));
    expect(stock).toEqual({ 'prod-A': 2 });

    // Al cancelar, vuelve a 4
    const ventaCancelada: VentaExpress = { ...ventaEntregada, estado_pago: 'Cancelada' };
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaEntregada, ventaCancelada));
    expect(stock).toEqual(stockInicial);
  });

  it('POS entrega parcial: descuenta solo lo entregado, completa al entregar todo sin doble descuento y revierte exacto', () => {
    const stockInicial: Record<string, number> = { 'prod-P': 10 };
    let stock: Record<string, number> = { ...stockInicial };

    const ventaParcial: VentaExpress = {
      id: 'pos-parcial',
      numero_venta: 'POS-103',
      nombre_producto: 'Figura Serie',
      cliente_nombre: 'Cliente Parcial',
      cliente_telefono: '3004445566',
      total: 150000,
      abono: 150000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      fecha_venta: '2026-12-30',
      producto_stock_id: 'prod-P',
      cantidad_vendida: 3,
      estado_entrega: 'parcial',
      descontar_stock: true,
      modo_descuento_stock: 'inmediato',
      items: [
        createEmptyPosItem({
          id: 'par-1',
          nombre_producto: 'Figura Serie',
          producto_stock_id: 'prod-P',
          cantidad: 3,
          precio_unitario: 50000,
          estado_entrega: 'parcial',
          cantidad_entregada: 1,
          modo_descuento_stock: 'inmediato'
        })
      ]
    };

    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(undefined, ventaParcial));
    expect(stock).toEqual({ 'prod-P': 9 });

    const ventaTotal = markVentaFullyDelivered(ventaParcial, 'inmediato');
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaParcial, ventaTotal));
    expect(stock).toEqual({ 'prod-P': 7 });

    // Re-ejecutar markVentaFullyDelivered no debe descontar doble
    const ventaTotalRep = markVentaFullyDelivered(ventaTotal, 'inmediato');
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaTotal, ventaTotalRep));
    expect(stock).toEqual({ 'prod-P': 7 });

    // Eliminar repone las 3 unidades completas
    stock = applyStockAdjustments(stock, calcularAjusteStockEdicionPOS(ventaTotal, { ...ventaTotal, estado_pago: 'Cancelada' }));
    expect(stock).toEqual(stockInicial);
  });

  it('Política de cancelación de OT en producción vs antes de producción', () => {
    expect(otYaInicioProduccion({ estado: 'En Cola' })).toBe(false);
    expect(otYaInicioProduccion({ estado: 'Imprimiendo' })).toBe(true);
    expect(otYaInicioProduccion({ estado: 'Curado' })).toBe(true);

    // En Cola sin descuento previo
    expect(evaluarPoliticaCancelacionOT({ estado: 'En Cola', inventario_descontado: false })).toEqual({
      enProduccion: false,
      yaDescontado: false,
      debeDescontarAlCancelar: false,
      puedeRevertirMaterialesPorDefecto: false
    });

    // En Cola con descuento previo accidental -> se permite revertir por defecto
    expect(evaluarPoliticaCancelacionOT({ estado: 'En Cola', inventario_descontado: true })).toEqual({
      enProduccion: false,
      yaDescontado: true,
      debeDescontarAlCancelar: false,
      puedeRevertirMaterialesPorDefecto: true
    });

    // Imprimiendo sin descuento previo -> debe descontar al cancelar y NO revertir por defecto
    expect(evaluarPoliticaCancelacionOT({ estado: 'Imprimiendo', inventario_descontado: false })).toEqual({
      enProduccion: true,
      yaDescontado: false,
      debeDescontarAlCancelar: true,
      puedeRevertirMaterialesPorDefecto: false
    });

    // Curado / Listo para Entrega ya descontado -> no doble descuento y no revertir por defecto
    expect(evaluarPoliticaCancelacionOT({ estado: 'Curado', inventario_descontado: true })).toEqual({
      enProduccion: true,
      yaDescontado: true,
      debeDescontarAlCancelar: false,
      puedeRevertirMaterialesPorDefecto: false
    });
    expect(evaluarPoliticaCancelacionOT({ estado: 'Listo para Entrega', inventario_descontado: false }, true)).toEqual({
      enProduccion: true,
      yaDescontado: true,
      debeDescontarAlCancelar: false,
      puedeRevertirMaterialesPorDefecto: false
    });
  });

  it('calcularDeltasMaterialesOT: calcula consumos decimales exactos para SLA (con IPA) y FDM (sin IPA)', () => {
    const resinas: Resina[] = [
      {
        id: 'res-1',
        marca: 'Anycubic',
        tipo: 'Standard',
        color: 'Grey',
        volumen_l: 1,
        densidad_g_cm3: 1.1,
        peso_g: 1000,
        precio_compra: 120000,
        costo_gramo: 120,
        velocidad_impresion_mm_h: 25,
        resumen: 'Anycubic Standard Grey'
      }
    ];
    const filamentos: Filamento[] = [
      {
        id: 'fil-1',
        marca: 'Bambu',
        tipo: 'PLA',
        color: 'Negro',
        peso_bobina_g: 1000,
        precio_compra: 90000,
        costo_gramo: 90,
        stock_actual_g: 1000,
        activo: true
      }
    ];
    const insumos: Insumo[] = [
      {
        id: 'ins-ipa',
        codigo: 1,
        nombre: 'Alcohol Isopropílico 99%',
        marca: 'Genérico',
        categoria: 'Químicos',
        presentacion: 1000,
        stock_actual: 1000,
        costo_total: 25000,
        costo_unitario: 25,
        unidad_medida: 'ml'
      },
      {
        id: 'ins-caja',
        codigo: 2,
        nombre: 'Caja Rígida',
        marca: 'Genérico',
        categoria: 'Empaque',
        presentacion: 50,
        stock_actual: 50,
        costo_total: 100000,
        costo_unitario: 2000,
        unidad_medida: 'und'
      },
      {
        id: 'ins-pint',
        codigo: 3,
        nombre: 'Pintura Acrílica Negra',
        marca: 'Vallejo',
        categoria: 'Pintura',
        presentacion: 60,
        stock_actual: 60,
        costo_total: 18000,
        costo_unitario: 300,
        unidad_medida: 'ml'
      }
    ];

    const otSLA: OrdenTrabajo = {
      id: 'ot-sla',
      numero_ot: 'OT-500',
      cotizacion_id: '',
      cotizacion_numero: 'COT-1',
      cliente_nombre: 'Ana',
      cliente_telefono: '3000000000',
      item_nombre: 'Figura SLA',
      cantidad: 2,
      estado: 'Imprimiendo',
      operador_asignado: 'Juan',
      fecha_creacion: '2026-12-30',
      tiempo_impresion_min: 120,
      tiempo_armado_min: 10,
      tiempo_pintura_min: 20,
      resina_id: 'res-1',
      resina_nombre: 'Anycubic Standard Grey',
      maquina_nombre: 'Anycubic MONO 4',
      detalles_tecnicos: '',
      peso_estimado_g: 35.5,
      lista_empaques: [{ insumo_id: 'ins-caja', nombre: 'Caja Rígida', cantidad: 1, costo: 2000 }],
      lista_pinturas: [{ insumo_id: 'ins-pint', nombre: 'Pintura Acrílica Negra', cantidad_ml: 4.5, costo: 1350 }]
    };

    const deltasSLA = calcularDeltasMaterialesOT(otSLA, { resinas, filamentos, insumos });
    expect(deltasSLA.resinasDelta.get('res-1')).toBeCloseTo(71, 5);
    expect(deltasSLA.filamentosDelta.size).toBe(0);
    expect(deltasSLA.insumosDelta.get('ins-ipa')).toBe(60); // 30ml * 2 und
    expect(deltasSLA.insumosDelta.get('ins-caja')).toBe(2);
    expect(deltasSLA.insumosDelta.get('ins-pint')).toBeCloseTo(9, 5);

    const otFDM: OrdenTrabajo = {
      ...otSLA,
      id: 'ot-fdm',
      numero_ot: 'OT-501',
      tecnologia: 'FDM_FILAMENTO',
      filamento_id: 'fil-1',
      filamento_nombre: 'Bambu PLA Negro',
      maquina_nombre: 'Bambu Lab A1',
      peso_estimado_g: 42.3,
      lista_pinturas: []
    };

    const deltasFDM = calcularDeltasMaterialesOT(otFDM, { resinas, filamentos, insumos });
    expect(deltasFDM.filamentosDelta.get('fil-1')).toBeCloseTo(84.6, 5);
    expect(deltasFDM.resinasDelta.size).toBe(0);
    expect(deltasFDM.insumosDelta.has('ins-ipa')).toBe(false); // FDM no descuenta alcohol IPA
    expect(deltasFDM.insumosDelta.get('ins-caja')).toBe(2);
  });
});
