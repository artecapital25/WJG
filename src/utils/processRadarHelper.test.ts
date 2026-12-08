import { describe, expect, it } from 'vitest';
import {
  buildGroupGeneralBriefingMessage,
  buildGroupTallerBriefingMessage,
  buildPersonalBriefingMessage,
  buildProcessRadarSnapshot,
  calcularDiasSinActividad,
  resolveRadarSemaforo
} from './processRadarHelper';
import type { ConfiguracionTaller, Cotizacion, OrdenTrabajo } from '../types';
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

describe('processRadarHelper — Radar de Inactividad (>3d), Semáforos y Briefing 7:00 AM', () => {
  const fixedNow = new Date('2026-12-08T12:00:00Z'); // 07:00 AM Colombia

  it('calcula días sin actividad y asigna colores de semáforo correctamente', () => {
    expect(calcularDiasSinActividad('2026-12-08T10:00:00Z', null, fixedNow)).toBe(0);
    expect(calcularDiasSinActividad('2026-12-06T12:00:00Z', null, fixedNow)).toBe(2);
    expect(calcularDiasSinActividad('2026-12-04T12:00:00Z', null, fixedNow)).toBe(4);

    expect(resolveRadarSemaforo(0).nivel).toBe('en_flujo');
    expect(resolveRadarSemaforo(2).nivel).toBe('atencion');
    expect(resolveRadarSemaforo(4).nivel).toBe('critico');
    expect(resolveRadarSemaforo(4, { listoEntrega: true }).nivel).toBe('listo');
  });

  it('detecta cotizaciones huérfanas, POS estancados, cola de impresión de Juan y modelados de Germán', () => {
    const cotizaciones: Cotizacion[] = [
      {
        id: 'cot-1',
        numero_cot: '26-101',
        fecha: '2026-12-02',
        ultima_actividad_at: '2026-12-03T15:00:00Z', // 5 días (>3d)
        vendedor: 'Wendy',
        cliente: { id: 'c1', codigo: 1, nombre: 'Cliente Huerfano', telefono: '3001112233', nit_cc: '', correo: '' },
        items: [],
        subtotal: 100000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 100000,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Enviada'
      },
      {
        id: 'cot-2',
        numero_cot: '26-102',
        fecha: '2026-12-07',
        ultima_actividad_at: '2026-12-07T18:00:00Z', // 1 día
        vendedor: 'Germán',
        cliente: { id: 'c2', codigo: 2, nombre: 'Cliente Reciente', telefono: '3009998877', nit_cc: '', correo: '' },
        items: [],
        subtotal: 80000,
        descuento_porcentaje: 0,
        iva_porcentaje: 0,
        total: 80000,
        notas: '',
        tiempo_entrega_estimado: '3 días',
        estado: 'Borrador'
      }
    ];

    const ventasExpress: VentaExpress[] = [
      {
        id: 'pos-1',
        numero_venta: 'POS-070',
        nombre_producto: 'Cascanueces x2',
        cliente_nombre: 'Laura Fiado',
        cliente_telefono: '3102223344',
        total: 120000,
        abono: 0,
        saldo_pendiente: 120000,
        estado_pago: 'Fiado / Crédito',
        es_fiado: true,
        fecha_venta: '2026-12-01',
        fecha_prometida_pago: '2026-12-15',
        ultima_actividad_at: '2026-12-02T14:00:00Z', // 6 días (>3d)
        estado_entrega: 'parcial',
        cantidad_entregada_total: 1,
        cantidad_pendiente_total: 1,
        creado_por: 'Wendy',
        notas: ''
      }
    ];

    const ordenes: OrdenTrabajo[] = [
      {
        id: 'ot-1',
        numero_ot: 'OT-0500',
        cotizacion_id: '',
        cotizacion_numero: 'POS-070',
        pos_venta_id: 'pos-1',
        cliente_nombre: 'Laura Fiado',
        cliente_telefono: '3102223344',
        item_nombre: 'Cascanueces Navideño',
        cantidad: 1,
        estado: 'En Cola',
        stl_estado: 'Diseñado por Germán',
        operador_asignado: 'Juan',
        vendedor_responsable: 'Wendy',
        fecha_creacion: '2026-12-02T10:00:00Z',
        ultima_actividad_at: '2026-12-02T10:00:00Z', // 6 días (>3d)
        tiempo_impresion_min: 120,
        tiempo_armado_min: 10,
        tiempo_pintura_min: 20,
        resina_nombre: 'Standard',
        maquina_nombre: 'MONO 4',
        va_pintado: true,
        tiene_empaque: true,
        detalles_tecnicos: ''
      },
      {
        id: 'ot-2',
        numero_ot: 'OT-0501',
        cotizacion_id: '',
        cotizacion_numero: '26-099',
        cliente_nombre: 'Pedro Diseño',
        cliente_telefono: '3112223344',
        item_nombre: 'Trofeo Personalizado',
        cantidad: 1,
        estado: 'En Cola',
        stl_estado: 'Modelado Pendiente',
        operador_asignado: 'Juan',
        vendedor_responsable: 'Germán',
        fecha_creacion: '2026-12-07T10:00:00Z',
        ultima_actividad_at: '2026-12-07T10:00:00Z',
        tiempo_impresion_min: 180,
        tiempo_armado_min: 15,
        tiempo_pintura_min: 30,
        resina_nombre: 'Standard',
        maquina_nombre: 'MONO 4',
        va_pintado: true,
        tiene_empaque: true,
        detalles_tecnicos: ''
      }
    ];

    const snapshot = buildProcessRadarSnapshot({ cotizaciones, ventasExpress, ordenes, now: fixedNow });

    expect(snapshot.cotizacionesActivas).toHaveLength(2);
    expect(snapshot.cotizacionesEstancadas.map(c => c.numero_cot)).toEqual(['26-101']);
    expect(snapshot.posActivas).toHaveLength(1);
    expect(snapshot.posEstancadas.map(p => p.numero_venta)).toEqual(['POS-070']);
    expect(snapshot.colaImpresion.map(o => o.numero_ot)).toEqual(['OT-0500']);
    expect(snapshot.modeladoPendiente.map(o => o.numero_ot)).toEqual(['OT-0501']);
    expect(snapshot.ordenesEstancadas.map(o => o.numero_ot)).toEqual(['OT-0500']);

    const msgWendy = buildPersonalBriefingMessage('Wendy', snapshot, mockConfig);
    expect(msgWendy).toContain('26-101');
    expect(msgWendy).toContain('POS-070');
    expect(msgWendy).toContain('Fiado paga 2026-12-15');

    const msgJuan = buildPersonalBriefingMessage('Juan', snapshot, mockConfig);
    expect(msgJuan).toContain('OT-0500');
    expect(msgJuan).toContain('COLA DE IMPRESIÓN');

    const msgGerman = buildPersonalBriefingMessage('Germán', snapshot, mockConfig);
    expect(msgGerman).toContain('OT-0501');

    const msgGeneral = buildGroupGeneralBriefingMessage(snapshot, mockConfig);
    expect(msgGeneral).toContain('Cotizaciones huérfanas: *1*');
    expect(msgGeneral).toContain('Fiados vigentes: *1*');

    const msgTaller = buildGroupTallerBriefingMessage(snapshot);
    expect(msgTaller).toContain('OT-0500');
    expect(msgTaller).toContain('OT-0501');
  });
});
