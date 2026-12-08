import { describe, expect, it } from 'vitest';
import { buildExecutiveKpiReport } from './executiveKpiHelper';
import {
  WORKFLOW_DIAGRAMS,
  buildCanvaOutlineText,
  buildPortableManualHtml
} from '../features/manual/data/manualWorkflowsData';
import { crearDocPDFManualGerencialKPI } from '../services/pdfService';
import type { ConfiguracionTaller, Cotizacion, CuentaCobro, Filamento, Insumo, OrdenTrabajo } from '../types';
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

describe('executiveKpiHelper & Manual Gerencial / Flujos Dinámicos', () => {
  const fixedNow = new Date('2026-12-08T12:00:00Z'); // 07:00 AM Colombia

  it('consolida ingresos, tasa de recaudo, fiados vencidos, top productos multi-item, faltantes POS y responsables', () => {
    const cotizaciones: Cotizacion[] = [
      {
        id: 'cot-1',
        numero_cot: '26-200',
        fecha: '2026-12-01',
        ultima_actividad_at: '2026-12-02T14:00:00Z',
        vendedor: 'Germán',
        cliente: { id: 'c1', codigo: 1, nombre: 'Estudio Alpha', telefono: '3001112233', nit_cc: '', correo: '' },
        items: [
          {
            id: 'it-1',
            nombre_item: 'Busto Batman 25cm',
            cantidad: 2,
            alto_mm: 250,
            ancho_mm: 140,
            profundidad_mm: 140,
            volumen_cm3: 320,
            peso_estimado_g: 360,
            resina_id: 'r1',
            resina_nombre: 'Gris 8K',
            maquina_id: 'm1',
            maquina_nombre: 'Saturn 3 Ultra',
            tiempo_impresion_min: 480,
            tiempo_desarrollo_min: 30,
            tiempo_armado_min: 20,
            tiempo_pintura_min: 60,
            costo_energia: 5000,
            costo_resina: 45000,
            costo_curado: 2000,
            costo_insumos: 3000,
            costo_mano_obra: 15000,
            costo_modelo_comprado: 0,
            costo_base_produccion: 70000,
            margen_ganancia: 50,
            precio_unitario: 150000,
            precio_total: 300000,
            tiempo_entrega: '4 días',
            descripcion_tecnica: 'Resina 8K'
          }
        ],
        subtotal: 300000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 300000,
        abono: 150000,
        saldo_pendiente: 150000,
        estado_pago: 'Abono Parcial',
        metodo_pago: 'Bre-B',
        notas: '',
        tiempo_entrega_estimado: '4 días',
        estado: 'Aceptada'
      },
      {
        id: 'cot-2',
        numero_cot: '26-201',
        fecha: '2026-12-01',
        ultima_actividad_at: '2026-12-01T10:00:00Z',
        vendedor: 'Wendy',
        cliente: { id: 'c2', codigo: 2, nombre: 'Cliente Pendiente', telefono: '3109998877', nit_cc: '', correo: '' },
        items: [],
        subtotal: 120000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 120000,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Enviada'
      }
    ];

    const ventasExpress: VentaExpress[] = [
      {
        id: 'pos-1',
        numero_venta: 'POS-100',
        nombre_producto: 'Cascanueces + Base',
        cliente_nombre: 'Carlos Fiado',
        cliente_telefono: '3112223344',
        total: 200000,
        abono: 50000,
        saldo_pendiente: 150000,
        estado_pago: 'Fiado / Crédito',
        es_fiado: true,
        fecha_venta: '2026-12-01',
        fecha_prometida_pago: '2026-12-05', // vencido respecto a 2026-12-08
        metodo_pago: 'Nequi',
        ultima_actividad_at: '2026-12-03T12:00:00Z',
        estado_entrega: 'parcial',
        cantidad_entregada_total: 1,
        cantidad_pendiente_total: 2,
        creado_por: 'Wendy',
        items: [
          {
            id: 'vi-1',
            nombre_producto: 'Cascanueces Dorado',
            cantidad: 2,
            precio_unitario: 75000,
            subtotal: 150000,
            estado_entrega: 'parcial',
            cantidad_entregada: 1,
            cantidad_pendiente_produccion: 1,
            requiere_ot: true
          },
          {
            id: 'vi-2',
            nombre_producto: 'Base Madera 3D',
            cantidad: 1,
            precio_unitario: 50000,
            subtotal: 50000,
            estado_entrega: 'no_entregado',
            cantidad_entregada: 0,
            cantidad_pendiente_produccion: 1,
            requiere_ot: true
          }
        ]
      }
    ];

    const ordenes: OrdenTrabajo[] = [
      {
        id: 'ot-1',
        numero_ot: 'OT-301',
        cotizacion_id: 'cot-1',
        cotizacion_numero: '26-200',
        cliente_nombre: 'Estudio Alpha',
        cliente_telefono: '3001112233',
        item_nombre: 'Busto Batman 25cm',
        cantidad: 2,
        estado: 'En Cola',
        operador_asignado: 'Juan',
        vendedor_responsable: 'Germán',
        fecha_creacion: '2026-12-02',
        ultima_actividad_at: '2026-12-03T10:00:00Z',
        tiempo_impresion_min: 200,
        tiempo_armado_min: 30,
        tiempo_pintura_min: 40,
        resina_nombre: 'Gris 8K',
        maquina_nombre: 'Saturn 3 Ultra',
        detalles_tecnicos: 'SOP',
        stl_estado: 'Modelado Pendiente'
      },
      {
        id: 'ot-2',
        numero_ot: 'OT-302',
        cotizacion_id: 'pos-1',
        cotizacion_numero: 'POS-100',
        cliente_nombre: 'Carlos Fiado',
        cliente_telefono: '3112223344',
        item_nombre: 'Cascanueces Dorado',
        cantidad: 1,
        estado: 'En Cola',
        operador_asignado: 'Juan',
        vendedor_responsable: 'Wendy',
        fecha_creacion: '2026-12-03',
        ultima_actividad_at: '2026-12-03T10:00:00Z',
        tiempo_impresion_min: 180,
        tiempo_armado_min: 15,
        tiempo_pintura_min: 30,
        resina_nombre: 'PLA+ Dorado',
        maquina_nombre: 'Bambu A1',
        detalles_tecnicos: 'POS 2.0',
        stl_estado: 'Laminado por Juan'
      }
    ];

    const cuentas: CuentaCobro[] = [
      {
        id: 'cc-1',
        numero_cc: 'CC-050',
        cotizacion_id: '',
        cotizacion_numero: '',
        cliente: { id: 'c3', codigo: 3, nombre: 'Colegio Norte', telefono: '3150001122', nit_cc: '', correo: '' },
        fecha_emision: '2026-12-01',
        items_resumen: 'Trofeos anuales',
        total: 100000,
        abono: 20000,
        saldo_pendiente: 80000,
        estado_pago: 'Abono Parcial'
      }
    ];

    const filamentos: Filamento[] = [
      {
        id: 'f-1',
        marca: 'eSun',
        tipo: 'PLA+',
        color: 'Dorado',
        peso_bobina_g: 150,
        precio_compra: 90000,
        costo_gramo: 90,
        stock_actual_g: 150,
        activo: true
      }
    ];

    const insumos: Insumo[] = [
      {
        id: 'i-1',
        codigo: 1,
        nombre: 'Alcohol Isopropílico',
        marca: 'Genérico',
        categoria: 'Limpieza',
        presentacion: 1,
        costo_total: 25000,
        costo_unitario: 25000,
        stock_actual: 1
      }
    ];

    const report = buildExecutiveKpiReport({
      cotizaciones,
      ventasExpress,
      ordenes,
      cuentas,
      filamentos,
      insumos,
      now: fixedNow
    });

    // Facturado = 300k (cot aprobada) + 200k (POS) = 500k
    expect(report.ingresosPagos.totalFacturado).toBe(500000);
    // Recaudado = 150k + 50k = 200k
    expect(report.ingresosPagos.totalRecaudado).toBe(200000);
    expect(report.ingresosPagos.tasaRecaudoPct).toBe(40);
    // Por cobrar = 150k (cot) + 150k (POS) + 80k (CC manual) = 380k
    expect(report.ingresosPagos.totalPorCobrar).toBe(380000);
    expect(report.ingresosPagos.totalFiadosCOP).toBe(150000);
    expect(report.ingresosPagos.cantidadFiados).toBe(1);
    expect(report.ingresosPagos.cobrosVencidosCount).toBe(1);

    expect(report.produccionFaltantes.unidadesFaltantesEntregaPOS).toBe(2);
    expect(report.produccionFaltantes.entregasParcialesActivas).toBe(1);
    expect(report.produccionFaltantes.colaImpresionJuan).toBe(1);
    expect(report.produccionFaltantes.modeladosPendientesGerman).toBe(1);

    expect(report.productos.topProductos[0].nombre).toBe('Busto Batman 25cm');
    expect(report.productos.topProductos.some(p => p.nombre === 'Cascanueces Dorado' && p.pendientes === 1)).toBe(true);
    expect(report.productos.topProductos.some(p => p.nombre === 'Base Madera 3D' && p.pendientes === 1)).toBe(true);

    expect(report.inventario.filamentosCriticos).toBe(1);
    expect(report.inventario.insumosCriticos).toBe(1);

    expect(report.porResponsable.Germán.facturadoCOP).toBe(300000);
    expect(report.porResponsable.Wendy.facturadoCOP).toBe(200000);
    expect(report.cartera.topDeudores.length).toBeGreaterThanOrEqual(3);
  });

  it('genera los 4 diagramas dinámicos, HTML portable con SVG/flechas, guion Canva y PDF gerencial', () => {
    const report = buildExecutiveKpiReport({ now: fixedNow });
    expect(WORKFLOW_DIAGRAMS).toHaveLength(4);
    expect(WORKFLOW_DIAGRAMS.every(d => d.nodos.length >= 4)).toBe(true);

    const html = buildPortableManualHtml(report, mockConfig);
    expect(html).toContain('Manual Gerencial, Flujos Dinámicos &amp; KPIs');
    expect(html).toContain('<svg');
    expect(html).toContain('marker id="arrow-');
    expect(html).toContain('0090778625');
    expect(html).toContain('@media print');

    const canvaOutline = buildCanvaOutlineText(report);
    expect(canvaOutline).toContain('PRESENTACIÓN GERENCIAL — WJGEEKS 3D PRO');
    expect(canvaOutline).toContain('SLIDES 2-5');
    expect(canvaOutline).toContain('SLIDE 6: ROLES DEL EQUIPO');

    const pdf = crearDocPDFManualGerencialKPI(report, mockConfig, null);
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2);
  });
});
