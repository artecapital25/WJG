import { describe, it, expect } from 'vitest';
import {
  computeAlertScheduleAM,
  evaluateVentasCotizacionAlerts,
  evaluateVentasPosAlerts,
  evaluateFinanzasCuentasAlerts,
  evaluateBodegaStockAlerts,
  findResolvedAlertEvents,
} from '../operationalAlertsService';
import type {
  CalendarEvent,
  Cotizacion,
  CuentaCobro,
  OrdenTrabajo,
  ProductoStock,
} from '../../types';
import type { VentaExpress } from '../../types/pos';

describe('operationalAlertsService', () => {
  it('calcula horario AM en Colombia (-05:00) y recordatorios de 1 día antes + 30 min antes', () => {
    // 2026-11-29 07:30 AM Bogotá = 12:30 UTC
    const morningRef = new Date('2026-11-29T12:30:00.000Z');
    const sameDay = computeAlertScheduleAM('2026-11-29', '09:00', morningRef);
    expect(sameDay.fecha_inicio).toBe('2026-11-29T09:00:00-05:00');
    expect(sameDay.fecha_fin).toBe('2026-11-29T09:30:00-05:00');
    expect(sameDay.recordatorios_min).toEqual([1440, 30]);

    // 2026-11-29 10:15 AM Bogotá = 15:15 UTC -> ya pasaron las 09:00 AM, debe agendar para mañana 09:00 AM
    const lateRef = new Date('2026-11-29T15:15:00.000Z');
    const nextDay = computeAlertScheduleAM('2026-11-29', '09:00', lateRef);
    expect(nextDay.fecha_inicio).toBe('2026-11-30T09:00:00-05:00');
  });

  it('detecta cotizaciones sin pasar a producción (>= 2 días) y excluye las que ya tienen OT o están aceptadas', () => {
    const now = new Date('2026-11-29T15:00:00.000Z');
    const cotizaciones: Cotizacion[] = [
      {
        id: 'cot-1',
        numero_cot: 'COT-001',
        fecha: '2026-11-26',
        cliente: { id: 'c1', codigo: 1, nombre: 'Carlos', nit_cc: '', telefono: '', correo: '' },
        vendedor: 'Germán',
        items: [],
        subtotal: 100000,
        iva_porcentaje: 0,
        iva_monto: 0,
        descuento_porcentaje: 0,
        descuento_monto: 0,
        total: 100000,
        tiempo_entrega_estimado: '3 días',
        notas: '',
        estado: 'Enviada',
      },
      {
        id: 'cot-2',
        numero_cot: 'COT-002',
        fecha: '2026-11-25',
        cliente: { id: 'c2', codigo: 2, nombre: 'Ana', nit_cc: '', telefono: '', correo: '' },
        vendedor: 'Wendy',
        items: [],
        subtotal: 80000,
        iva_porcentaje: 0,
        iva_monto: 0,
        descuento_porcentaje: 0,
        descuento_monto: 0,
        total: 80000,
        tiempo_entrega_estimado: '3 días',
        notas: '',
        estado: 'Enviada',
      },
      {
        id: 'cot-3',
        numero_cot: 'COT-003',
        fecha: '2026-11-29',
        cliente: { id: 'c3', codigo: 3, nombre: 'Luis', nit_cc: '', telefono: '', correo: '' },
        vendedor: 'Juan',
        items: [],
        subtotal: 50000,
        iva_porcentaje: 0,
        iva_monto: 0,
        descuento_porcentaje: 0,
        descuento_monto: 0,
        total: 50000,
        tiempo_entrega_estimado: '2 días',
        notas: '',
        estado: 'Borrador',
      },
    ];
    const ordenes: OrdenTrabajo[] = [
      {
        id: 'ot-1',
        numero_ot: 'OT-001',
        cotizacion_id: 'cot-2',
        cotizacion_numero: 'COT-002',
        cliente_id: 'c2',
        cliente_nombre: 'Ana',
        cliente_telefono: '3001234567',
        item_nombre: 'Figura',
        cantidad: 1,
        estado: 'En Cola',
        operador_asignado: 'Juan',
        fecha_creacion: '2026-11-26',
        tiempo_impresion_min: 120,
        tiempo_armado_min: 15,
        tiempo_pintura_min: 0,
        resina_nombre: 'Anycubic Gris',
        maquina_nombre: 'M7 Max',
        detalles_tecnicos: '',
      },
    ];

    const alerts = evaluateVentasCotizacionAlerts(cotizaciones, ordenes, undefined, now);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].entidadId).toBe('cot-1');
    expect(alerts[0].modulo).toBe('ventas');
  });

  it('detecta ventas POS sin pagar o con abono parcial y excluye pagadas al 100%', () => {
    const ventas: VentaExpress[] = [
      {
        id: 'pos-1',
        numero_venta: 'POS-001',
        fecha_venta: '2026-11-28',
        cliente_nombre: 'Cliente Pendiente',
        cliente_telefono: '3001112233',
        nombre_producto: 'Estatua 8K',
        total: 120000,
        abono: 0,
        saldo_pendiente: 120000,
        estado_pago: 'Pendiente',
        metodo_pago: 'Efectivo',
        creado_por: 'Germán',
      },
      {
        id: 'pos-2',
        numero_venta: 'POS-002',
        fecha_venta: '2026-11-28',
        cliente_nombre: 'Cliente Pago',
        cliente_telefono: '3004445566',
        nombre_producto: 'Llavero',
        total: 25000,
        abono: 25000,
        saldo_pendiente: 0,
        estado_pago: 'Pagado Total',
        metodo_pago: 'Nequi',
        creado_por: 'Wendy',
      },
    ];

    const alerts = evaluateVentasPosAlerts(ventas);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].alertKey).toBe('alert:ventas:pos:pos-1');
    expect(alerts[0].monto).toBe(120000);
  });

  it('detecta cuentas de cobro pendientes y stock crítico en bodega', () => {
    const cuentas: CuentaCobro[] = [
      {
        id: 'cc-1',
        numero_cc: 'CC-001',
        cotizacion_id: 'cot-99',
        cotizacion_numero: 'COT-099',
        fecha_emision: '2026-11-10',
        cliente: { id: 'c1', codigo: 1, nombre: 'Empresa X', nit_cc: '900', telefono: '300', correo: '' },
        items_resumen: 'Proyecto 3D',
        total: 300000,
        abono: 100000,
        saldo_pendiente: 200000,
        estado_pago: 'Abono Parcial',
        metodo_pago: 'Bre-B',
      },
    ];
    const productos: ProductoStock[] = [
      { id: 'p-1', nombre: 'Goku SSJ', categoria: 'Figuras', precio_unitario: 80000, stock_actual: 0, stock_minimo: 2 },
      { id: 'p-2', nombre: 'Aretes', categoria: 'Joyería', precio_unitario: 20000, stock_actual: 8, stock_minimo: 2 },
    ];

    const ccAlerts = evaluateFinanzasCuentasAlerts(cuentas);
    expect(ccAlerts).toHaveLength(1);
    expect(ccAlerts[0].modulo).toBe('finanzas');

    const stockAlerts = evaluateBodegaStockAlerts(productos);
    expect(stockAlerts).toHaveLength(1);
    expect(stockAlerts[0].modulo).toBe('bodega');
  });

  it('identifica alertas resueltas para auto-cierre cuando el POS se paga y la cotización se acepta', () => {
    const existingEvents: CalendarEvent[] = [
      {
        id: 'ev-1',
        titulo: 'POS sin pagar: POS-001',
        fecha_inicio: '2026-11-29T09:00:00-05:00',
        tipo_evento: 'alerta_pos',
        color: '#ef4444',
        responsable: 'Todos',
        estado: 'pendiente',
        alert_key: 'alert:ventas:pos:pos-1',
      },
      {
        id: 'ev-2',
        titulo: 'Cotización sin producción: COT-001',
        fecha_inicio: '2026-11-29T09:00:00-05:00',
        tipo_evento: 'vencimiento_cotizacion',
        color: '#f59e0b',
        responsable: 'Todos',
        estado: 'pendiente',
        alert_key: 'alert:ventas:cot:cot-1',
      },
    ];

    const toResolve = findResolvedAlertEvents(existingEvents, {
      cotizaciones: [
        {
          id: 'cot-1',
          numero_cot: 'COT-001',
          fecha: '2026-11-26',
          cliente: { id: 'c1', codigo: 1, nombre: 'Carlos', nit_cc: '', telefono: '', correo: '' },
          vendedor: 'Germán',
          items: [],
          subtotal: 100000,
          iva_porcentaje: 0,
          iva_monto: 0,
          descuento_porcentaje: 0,
          descuento_monto: 0,
          total: 100000,
          tiempo_entrega_estimado: '3 días',
          notas: '',
          estado: 'Aceptada',
        },
      ],
      ventasExpress: [
        {
          id: 'pos-1',
          numero_venta: 'POS-001',
          fecha_venta: '2026-11-28',
          cliente_nombre: 'Cliente',
          cliente_telefono: '3001112233',
          nombre_producto: 'Figura',
          total: 100000,
          abono: 100000,
          saldo_pendiente: 0,
          estado_pago: 'Pagado Total',
          metodo_pago: 'Nequi',
          creado_por: 'Germán',
        },
      ],
      cuentas: [],
      ordenes: [],
      productosStock: [],
      resinas: [],
      filamentos: [],
      insumos: [],
      solicitudesInsumos: [],
    });

    expect(toResolve.map(e => e.id)).toEqual(['ev-1', 'ev-2']);
  });
});
