import { describe, expect, it } from 'vitest';
import { buildExecutiveDashboardMetrics } from './dashboardMetricsHelper';
import type {
  Cliente,
  Cotizacion,
  Filamento,
  OrdenTrabajo,
  PaymentRecord,
  ProductoStock,
  Resina,
} from '../../../types';
import type { VentaExpress } from '../../../types/pos';

describe('buildExecutiveDashboardMetrics', () => {
  const fixedNow = new Date('2026-04-15T18:00:00-05:00'); // 2026-04-15 Bogotá

  it('separa estrictamente ventas facturadas del pipeline por consolidar y calcula ambas utilidades', () => {
    const ventasExpress: VentaExpress[] = [
      {
        id: 'pos-1',
        numero_venta: 'POS-001',
        nombre_producto: 'Busto Goku SLA',
        cliente_nombre: 'Carlos VIP',
        cliente_telefono: '3001112233',
        total: 100000,
        abono: 100000,
        saldo_pendiente: 0,
        estado_pago: 'Pagado Total',
        fecha_venta: '2026-04-15',
        ultima_actividad_at: '2026-04-15T15:20:00-05:00',
        cupon_codigo: 'WJG10',
        cupon_descuento_monto: 10000,
      },
    ];

    const cotizaciones: Cotizacion[] = [
      {
        id: 'cot-1',
        numero_cot: '26-001',
        cliente: { id: 'c1', codigo: 1, nombre: 'Carlos VIP', telefono: '3001112233', nit_cc: '', correo: '' },
        vendedor: 'Germán',
        fecha: '2026-04-10',
        estado: 'Aceptada',
        items: [],
        subtotal: 200000,
        iva_porcentaje: 0,
        descuento_porcentaje: 0,
        total: 200000,
        costo_total_taller: 80000,
        tiempo_entrega_estimado: '3 días',
        notas: '',
        saldo_pendiente: 50000,
      },
      {
        id: 'cot-2',
        numero_cot: '26-002',
        cliente: { id: 'c2', codigo: 2, nombre: 'Laura Prospecto', telefono: '3009998877', nit_cc: '', correo: '' },
        vendedor: 'Wendy',
        fecha: '2026-04-14',
        estado: 'Enviada',
        items: [],
        subtotal: 500000,
        iva_porcentaje: 0,
        descuento_porcentaje: 0,
        total: 500000,
        tiempo_entrega_estimado: '5 días',
        notas: '',
      },
    ];

    const abonos: PaymentRecord[] = [
      {
        id: 'ab-1',
        monto: 100000,
        metodo_pago: 'Bre-B',
        origen_modulo: 'pos',
        fecha_pago: '2026-04-15',
      },
      {
        id: 'ab-2',
        monto: 150000,
        metodo_pago: 'Nequi',
        origen_modulo: 'cotizacion',
        fecha_pago: '2026-04-10',
      },
    ];

    const res = buildExecutiveDashboardMetrics({
      cotizaciones,
      ventasExpress,
      ordenes: [],
      cuentasCobro: [],
      abonos,
      egresos: [
        {
          id: 'eg-1',
          fecha: '2026-04-12',
          categoria: 'INSUMOS_RESINA',
          concepto: 'Resina Lavable',
          monto: 60000,
          metodo_pago: 'Efectivo',
        },
      ],
      consumosReales: [],
      clientes: [],
      productosStock: [],
      resinas: [],
      filamentos: [],
      cupones: [],
      now: fixedNow,
    });

    // Facturado solo incluye POS + Aceptada (100k + 200k = 300k), NO Enviada (500k)
    expect(res.ventasHoy).toBe(100000);
    expect(res.ventasMes).toBe(300000);
    expect(res.pipelineMes).toBe(500000);
    expect(res.pipelineMesCount).toBe(1);

    // Doble utilidad mensual
    expect(res.recaudadoMes).toBe(250000);
    expect(res.egresosMes).toBe(60000);
    expect(res.flujoCajaNetoMes).toBe(190000);
    expect(res.costoProduccionMes).toBe(80000);
    expect(res.margenOperativoMes).toBe(220000);

    // Hora pico (15h Bogotá) y uso de cupones (1 de 2 facturados = 50%)
    expect(res.horaPico?.hora).toBe(15);
    expect(res.tasaUsoCuponPct).toBe(50);
    expect(res.descuentoCuponesTotal).toBe(10000);
  });

  it('clasifica VIP estrictamente con > 3 pedidos (4+) y detecta stock crítico unificado', () => {
    const clientes: Cliente[] = [
      { id: 'c-vip', codigo: 1, nombre: 'Cliente Cuatro Pedidos', telefono: '3110000001', nit_cc: '', correo: '' },
      { id: 'c-rec', codigo: 2, nombre: 'Cliente Tres Pedidos', telefono: '3110000002', nit_cc: '', correo: '' },
    ];

    const ventasExpress: VentaExpress[] = [
      ...[1, 2, 3, 4].map(n => ({
        id: `v-vip-${n}`,
        numero_venta: `POS-${n}`,
        nombre_producto: 'Item',
        cliente_id: 'c-vip',
        cliente_nombre: 'Cliente Cuatro Pedidos',
        cliente_telefono: '3110000001',
        total: 50000,
        abono: 50000,
        saldo_pendiente: 0,
        estado_pago: 'Pagado Total' as const,
        fecha_venta: '2026-04-10',
      })),
      ...[1, 2, 3].map(n => ({
        id: `v-rec-${n}`,
        numero_venta: `POS-R${n}`,
        nombre_producto: 'Item',
        cliente_id: 'c-rec',
        cliente_nombre: 'Cliente Tres Pedidos',
        cliente_telefono: '3110000002',
        total: 40000,
        abono: 40000,
        saldo_pendiente: 0,
        estado_pago: 'Pagado Total' as const,
        fecha_venta: '2026-04-10',
      })),
    ];

    const productosStock: ProductoStock[] = [
      { id: 'p1', nombre: 'Llavero Pikachu', categoria: 'Vitrina', precio_unitario: 15000, stock_actual: 4 },
      { id: 'p2', nombre: 'Busto Batman', categoria: 'Vitrina', precio_unitario: 90000, stock_actual: 12 },
    ];

    const resinas: Resina[] = [
      {
        id: 'r1',
        tipo: 'ABS-Like',
        marca: 'Sunlu',
        color: 'Gris',
        volumen_l: 1,
        densidad_g_cm3: 1.1,
        peso_g: 180,
        precio_compra: 120000,
        costo_gramo: 120,
        velocidad_impresion_mm_h: 25,
        resumen: '',
        activo: true,
      },
    ];

    const filamentos: Filamento[] = [
      {
        id: 'f1',
        marca: 'eSun',
        tipo: 'PLA+',
        color: 'Negro',
        peso_bobina_g: 1000,
        precio_compra: 95000,
        costo_gramo: 95,
        stock_actual_g: 150,
        activo: true,
      },
    ];

    const ordenes: OrdenTrabajo[] = [];

    const res = buildExecutiveDashboardMetrics({
      cotizaciones: [],
      ventasExpress,
      ordenes,
      cuentasCobro: [],
      abonos: [],
      egresos: [],
      consumosReales: [],
      clientes,
      productosStock,
      resinas,
      filamentos,
      now: fixedNow,
    });

    expect(res.clientesVip).toBe(1);
    expect(res.clientesRecurrentes).toBe(1);
    expect(res.stockCritico).toHaveLength(3);
    expect(res.stockCritico.map(s => s.tipo).sort()).toEqual(['filamento', 'resina', 'vitrina']);
  });
});
