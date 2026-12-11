import { describe, expect, it } from 'vitest';
import {
  BI_PRESETS,
  buildBiChartDataset,
  buildTrueCarteraAuditItems,
  classifyPipelinePendingQuotes,
  formatBiCompactValue,
  isConfirmedSaleEstado
} from './financeAnalyticsHelper';
import type {
  ConsumoRealProduccion,
  Cotizacion,
  CuentaCobro,
  EgresoTaller,
  OrdenTrabajo
} from '../types';
import type { VentaExpress } from '../types/pos';

describe('financeAnalyticsHelper — Cartera Real, Pipeline >=3d y Analítica BI', () => {
  const fixedNow = new Date('2026-12-08T12:00:00Z'); // 07:00 AM Colombia

  it('separa cotizaciones no confirmadas de Cartera Real y dispara alerta desde el día 3', () => {
    expect(isConfirmedSaleEstado('Aceptada')).toBe(true);
    expect(isConfirmedSaleEstado('Aprobada')).toBe(true);
    expect(isConfirmedSaleEstado('Facturada')).toBe(true);
    expect(isConfirmedSaleEstado('Enviada')).toBe(false);
    expect(isConfirmedSaleEstado('Borrador')).toBe(false);
    expect(isConfirmedSaleEstado('Parcial')).toBe(false);

    const cotizaciones: Cotizacion[] = [
      {
        id: 'cot-env-3d',
        numero_cot: '26-090',
        fecha: '2026-12-05',
        ultima_actividad_at: '2026-12-05T14:00:00Z', // exactamente 3 días
        vendedor: 'Germán',
        cliente: { id: 'c1', codigo: 1, nombre: 'Cliente Mes 3d', telefono: '3001112233', nit_cc: '', correo: '' },
        items: [],
        subtotal: 500000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 500000,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Enviada'
      },
      {
        id: 'cot-env-1d',
        numero_cot: '26-091',
        fecha: '2026-12-07',
        ultima_actividad_at: '2026-12-07T14:00:00Z', // 1 día
        vendedor: 'Wendy',
        cliente: { id: 'c2', codigo: 2, nombre: 'Cliente Reciente', telefono: '3109998877', nit_cc: '', correo: '' },
        items: [],
        subtotal: 200000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 200000,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Borrador'
      },
      {
        id: 'cot-aprobada',
        numero_cot: '26-077',
        fecha: '2026-12-02',
        vendedor: 'Germán',
        cliente: { id: 'c3', codigo: 3, nombre: 'Cliente Confirmado', telefono: '3112223344', nit_cc: '', correo: '' },
        items: [],
        subtotal: 85900,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 85900,
        abono: 0,
        saldo_pendiente: 85900,
        notas: '',
        tiempo_entrega_estimado: '4 días',
        estado: 'Aceptada'
      }
    ];

    const pipeline = classifyPipelinePendingQuotes(cotizaciones, fixedNow);
    expect(pipeline.todas).toHaveLength(2);
    expect(pipeline.delMes).toHaveLength(2);
    expect(pipeline.conAlerta3d).toHaveLength(1);
    expect(pipeline.conAlerta3d[0].numero_cot).toBe('26-090');
    expect(pipeline.conAlerta3d[0].diasSinActividad).toBe(3);
    expect(pipeline.totalPipelineCOP).toBe(700000);
  });

  it('construye Cartera Real deduplicada con saldo total POS parcial + cotizaciones confirmadas + CC independientes', () => {
    const ventasExpress: VentaExpress[] = [
      {
        id: 'pos-046',
        numero_venta: 'POS-046',
        nombre_producto: 'Cascanueces x2',
        cliente_nombre: 'Liliana sanabria',
        cliente_telefono: '3120001122',
        total: 146000,
        abono: 0,
        saldo_pendiente: 146000,
        estado_pago: 'Fiado / Crédito',
        es_fiado: true,
        fecha_venta: '2026-12-02',
        fecha_prometida_pago: '2026-12-12',
        estado_entrega: 'parcial',
        creado_por: 'Wendy'
      }
    ];

    const cotizaciones: Cotizacion[] = [
      {
        id: 'cot-env',
        numero_cot: '26-050',
        fecha: '2026-11-20',
        vendedor: 'Germán',
        cliente: { id: 'c1', codigo: 1, nombre: 'No Aprobada', telefono: '3000000000', nit_cc: '', correo: '' },
        items: [],
        subtotal: 18000000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 18000000,
        notas: '',
        tiempo_entrega_estimado: '5 días',
        estado: 'Enviada'
      },
      {
        id: 'cot-ok',
        numero_cot: '26-077',
        fecha: '2026-12-02',
        vendedor: 'Germán',
        cliente: { id: 'c2', codigo: 2, nombre: 'Confirmada', telefono: '3112223344', nit_cc: '', correo: '' },
        items: [],
        subtotal: 85900,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 85900,
        abono: 0,
        saldo_pendiente: 85900,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Aceptada'
      }
    ];

    const cuentas: CuentaCobro[] = [
      {
        id: 'cc-ligada',
        numero_cc: 'CC-0077',
        cotizacion_id: 'cot-ok',
        cotizacion_numero: '26-077',
        cliente: { id: 'c2', codigo: 2, nombre: 'Confirmada', telefono: '3112223344', nit_cc: '', correo: '' },
        fecha_emision: '2026-12-02',
        items_resumen: 'Ligada a 26-077',
        total: 85900,
        abono: 0,
        saldo_pendiente: 85900,
        estado_pago: 'Pendiente'
      },
      {
        id: 'cc-manual',
        numero_cc: 'CC-0099',
        cotizacion_id: '',
        cotizacion_numero: '',
        cliente: { id: 'c3', codigo: 3, nombre: 'Manual', telefono: '3150001111', nit_cc: '', correo: '' },
        fecha_emision: '2026-12-04',
        items_resumen: 'Servicio independiente',
        total: 50000,
        abono: 10000,
        saldo_pendiente: 40000,
        estado_pago: 'Abono Parcial'
      }
    ];

    const audit = buildTrueCarteraAuditItems({ ventasExpress, cotizaciones, cuentas, now: fixedNow });
    const totalCartera = audit.reduce((acc, it) => acc + it.saldo, 0);

    expect(audit).toHaveLength(3);
    expect(totalCartera).toBe(146000 + 85900 + 40000);
    expect(audit.some(it => it.codigo === '26-050')).toBe(false);
    expect(audit.find(it => it.codigo === 'POS-046')?.esFiado).toBe(true);
  });

  it('calcula métricas BI configurables: clientes frecuentes vs consumo, tiempos promedio y gastos específicos por producto', () => {
    const cotizaciones: Cotizacion[] = [
      {
        id: 'c-1',
        numero_cot: '26-01',
        fecha: '2026-11-10',
        vendedor: 'Germán',
        cliente: { id: 'cl-1', codigo: 1, nombre: 'Ana Frecuente', telefono: '3001112233', nit_cc: '', correo: '' },
        items: [
          {
            id: 'i-1',
            nombre_item: 'Cascanueces 25cm',
            cantidad: 2,
            alto_mm: 250,
            ancho_mm: 100,
            profundidad_mm: 100,
            volumen_cm3: 200,
            peso_estimado_g: 250,
            resina_id: 'r1',
            resina_nombre: 'Gris 8K',
            maquina_id: 'm1',
            maquina_nombre: 'Saturn',
            tiempo_impresion_min: 180,
            tiempo_desarrollo_min: 0,
            tiempo_armado_min: 0,
            tiempo_pintura_min: 0,
            costo_energia: 2000,
            costo_resina: 30000,
            costo_curado: 1000,
            costo_insumos: 0,
            costo_mano_obra: 5000,
            costo_modelo_comprado: 0,
            costo_base_produccion: 38000,
            margen_ganancia: 50,
            precio_unitario: 70000,
            precio_total: 140000,
            tiempo_entrega: '3 días',
            descripcion_tecnica: 'SLA',
            tecnologia: 'SLA_RESINA'
          }
        ],
        subtotal: 140000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 140000,
        abono: 140000,
        saldo_pendiente: 0,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Facturada'
      },
      {
        id: 'c-2',
        numero_cot: '26-02',
        fecha: '2026-12-02',
        vendedor: 'Germán',
        cliente: { id: 'cl-1', codigo: 1, nombre: 'Ana Frecuente', telefono: '3001112233', nit_cc: '', correo: '' },
        items: [
          {
            id: 'i-2',
            nombre_item: 'Cascanueces 25cm',
            cantidad: 1,
            alto_mm: 250,
            ancho_mm: 100,
            profundidad_mm: 100,
            volumen_cm3: 200,
            peso_estimado_g: 200,
            resina_id: 'r1',
            resina_nombre: 'Gris 8K',
            maquina_id: 'm1',
            maquina_nombre: 'Saturn',
            tiempo_impresion_min: 120,
            tiempo_desarrollo_min: 0,
            tiempo_armado_min: 0,
            tiempo_pintura_min: 0,
            costo_energia: 1500,
            costo_resina: 20000,
            costo_curado: 500,
            costo_insumos: 0,
            costo_mano_obra: 4000,
            costo_modelo_comprado: 0,
            costo_base_produccion: 26000,
            margen_ganancia: 50,
            precio_unitario: 60000,
            precio_total: 60000,
            tiempo_entrega: '3 días',
            descripcion_tecnica: 'SLA',
            tecnologia: 'SLA_RESINA'
          }
        ],
        subtotal: 60000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 60000,
        abono: 60000,
        saldo_pendiente: 0,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Aceptada'
      }
    ];

    const egresos: EgresoTaller[] = [
      {
        id: 'eg-1',
        fecha: '2026-12-03',
        categoria: 'INSUMOS_RESINA',
        concepto: 'Resina especial dorado',
        monto: 45000,
        metodo_pago: 'Bre-B',
        producto_referencia: 'Cascanueces 25cm'
      },
      {
        id: 'eg-2',
        fecha: '2026-12-04',
        categoria: 'SERVICIOS_LUZ',
        concepto: 'Factura energía',
        monto: 120000,
        metodo_pago: 'Nequi'
      }
    ];

    const ordenes: OrdenTrabajo[] = [
      {
        id: 'ot-1',
        numero_ot: 'OT-1',
        cotizacion_id: 'c-1',
        cotizacion_numero: '26-01',
        cliente_nombre: 'Ana Frecuente',
        cliente_telefono: '3001112233',
        item_nombre: 'Cascanueces 25cm',
        cantidad: 2,
        estado: 'Imprimiendo',
        operador_asignado: 'Juan',
        fecha_creacion: '2026-12-01',
        tiempo_impresion_min: 300,
        tiempo_armado_min: 0,
        tiempo_pintura_min: 0,
        resina_nombre: 'Gris 8K',
        maquina_nombre: 'Saturn',
        detalles_tecnicos: 'SLA',
        tecnologia: 'SLA_RESINA'
      }
    ];

    const consumosReales: ConsumoRealProduccion[] = [];

    const dsClientesConsumo = buildBiChartDataset({
      xAxis: 'cliente_tipo',
      yMetric: 'consumo_material_g',
      cotizaciones,
      ordenes,
      consumosReales
    });
    expect(dsClientesConsumo.points[0].key).toBe('Clientes Frecuentes');
    expect(dsClientesConsumo.points[0].value).toBe(700); // 250*2 + 200*1

    const dsTiempoProm = buildBiChartDataset({
      xAxis: 'tecnologia',
      yMetric: 'tiempo_promedio_min',
      cotizaciones,
      ordenes
    });
    expect(dsTiempoProm.unit).toBe('min');
    expect(dsTiempoProm.points[0].value).toBe(200); // avg(180, 120, 300) = 200

    const dsGastoProducto = buildBiChartDataset({
      xAxis: 'producto',
      yMetric: 'gasto_especifico_producto_cop',
      cotizaciones,
      egresos
    });
    expect(dsGastoProducto.points[0].key).toBe('Cascanueces 25cm');
    expect(dsGastoProducto.points[0].value).toBe(45000 + 38000 + 26000);

    const dsGastosGen = buildBiChartDataset({
      xAxis: 'categoria_egreso',
      yMetric: 'gastos_generales_cop',
      egresos
    });
    expect(dsGastosGen.totalValue).toBe(165000);
    expect(dsGastosGen.points[0].sharePct).toBeCloseTo(72.7, 1);

    const dsIngVsEgr = buildBiChartDataset({
      xAxis: 'tiempo_mes',
      yMetric: 'facturado_cop',
      cotizaciones,
      egresos
    });
    expect(dsIngVsEgr.secondaryLabel).toBe('Egresos del mes');
    expect(dsIngVsEgr.secondaryUnit).toBe('COP');
    expect(dsIngVsEgr.points).toHaveLength(2);
    expect(dsIngVsEgr.points[0].key).toBe('2026-11');
    expect(dsIngVsEgr.points[0].value).toBe(140000);
    expect(dsIngVsEgr.points[0].sharePct).toBe(70);
    expect(dsIngVsEgr.points[1].key).toBe('2026-12');
    expect(dsIngVsEgr.points[1].value).toBe(60000);
    expect(dsIngVsEgr.points[1].secondaryValue).toBe(165000);
    expect(dsIngVsEgr.points[1].sharePct).toBe(30);

    expect(BI_PRESETS.some(p => p.chartType === 'composed')).toBe(true);
    expect(formatBiCompactValue(1250000, 'COP')).toBe('$1.3M');
    expect(formatBiCompactValue(45000, 'COP')).toBe('$45k');
    expect(formatBiCompactValue(1500, 'g')).toBe('1.5kg');
    expect(formatBiCompactValue(125, 'min')).toBe('2h5m');
  });
});
