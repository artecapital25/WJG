import { describe, it, expect } from 'vitest';
import { buildHomeHubModel } from './buildHomeHubMetrics';
import type { HomeHubLiveData } from '../types/homeHub.types';

function makeEmptyData(): HomeHubLiveData {
  return {
    cotizaciones: [],
    ventasExpress: [],
    ordenes: [],
    cuentas: [],
    productosStock: [],
    resinas: [],
    filamentos: [],
    insumos: [],
    tareas: [],
    solicitudesInsumos: [],
    calendarEvents: [],
    clientes: [],
    proveedores: [],
    plantillasMensajes: [],
    herramientas: [],
    usuariosTaller: [],
    draftPiecesCount: 0,
  };
}

describe('buildHomeHubModel', () => {
  it('expone los 5 hubs y cubre las 23 pestañas operativas', () => {
    const model = buildHomeHubModel(makeEmptyData());
    expect(model.groups.map(g => g.id)).toEqual([
      'ventas',
      'taller',
      'finanzas',
      'gestion',
      'herramientas',
    ]);

    const uniqueTabs = new Set(model.groups.flatMap(g => g.tiles.map(t => t.tab)));
    expect(uniqueTabs.size).toBe(23);
    expect(uniqueTabs.has('cotizador')).toBe(true);
    expect(uniqueTabs.has('pos')).toBe(true);
    expect(uniqueTabs.has('radar_comercial')).toBe(true);
    expect(uniqueTabs.has('envios')).toBe(true);
    expect(uniqueTabs.has('workflow')).toBe(true);
    expect(uniqueTabs.has('cuentas')).toBe(true);
    expect(uniqueTabs.has('manual')).toBe(true);
    expect(uniqueTabs.has('plantillas')).toBe(true);
    expect(uniqueTabs.has('herramientas')).toBe(true);
    expect(uniqueTabs.has('stl')).toBe(true);
    expect(model.quickAccess).toHaveLength(6);
  });

  it('calcula métricas en vivo y tonos de alerta reales', () => {
    const data = makeEmptyData();
    data.cotizaciones = [
      { id: 'c1', numero_cot: 'COT-1', estado: 'Enviada', total: 100000, abono: 0, saldo_pendiente: 100000 } as any,
      { id: 'c2', numero_cot: 'COT-2', estado: 'Borrador', total: 50000, abono: 0, saldo_pendiente: 50000 } as any,
    ];
    data.cuentas = [
      { id: 'cc1', saldo_pendiente: 250000 } as any,
      { id: 'cc2', saldo_pendiente: 0 } as any,
    ];
    data.productosStock = [
      { id: 'p1', nombre: 'Figura A', stock_actual: 0, stock_minimo: 2 } as any,
      { id: 'p2', nombre: 'Figura B', stock_actual: 1, stock_minimo: 2 } as any,
      { id: 'p3', nombre: 'Figura C', stock_actual: 10, stock_minimo: 2 } as any,
    ];
    data.filamentos = [
      { id: 'f1', activo: true, stock_actual_g: 0 } as any,
    ];
    data.ordenes = [
      { id: 'o1', estado: 'Imprimiendo' } as any,
      { id: 'o2', estado: 'Listo para Entrega' } as any,
    ];
    data.tareas = [
      { id: 't1', titulo: 'Calibrar', completada: false, prioridad: 'urgente' } as any,
    ];
    data.solicitudesInsumos = [
      { id: 's1', estado: 'pendiente', urgencia: 'taller_detenido' } as any,
    ];
    data.draftPiecesCount = 3;

    const model = buildHomeHubModel(data);
    expect(model.summary.pendingQuotesCount).toBe(2);
    expect(model.summary.pendingDebtsCount).toBe(1);
    expect(model.summary.pendingDebtsTotalCOP).toBe(250000);
    expect(model.summary.stockOutCount).toBe(2);
    expect(model.summary.stockAlertsCount).toBe(3);
    expect(model.summary.activeOTsCount).toBe(1);
    expect(model.summary.readyToDeliverCount).toBe(1);
    expect(model.summary.pendingTasksCount).toBe(1);
    expect(model.summary.pendingSuppliesCount).toBe(1);

    const tallerGroup = model.groups.find(g => g.id === 'taller');
    const stockTile = tallerGroup?.tiles.find(t => t.tab === 'stock');
    const tareasTile = tallerGroup?.tiles.find(t => t.tab === 'tareas');
    expect(stockTile?.alertTone).toBe('danger');
    expect(tareasTile?.alertTone).toBe('danger');

    const ventasGroup = model.groups.find(g => g.id === 'ventas');
    const cotizadorTile = ventasGroup?.tiles.find(t => t.tab === 'cotizador');
    expect(cotizadorTile?.metricValue).toBe('3');
  });
});
