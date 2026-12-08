import { describe, it, expect } from 'vitest';
import {
  MY_RECORDS_FILTER_VALUE,
  UNASSIGNED_OWNER_VALUE,
  matchesOwnerFilter,
  normalizeOwnerName,
  resolveOwnerMeta,
  resolveSaleOwnerForCuenta,
  resolveSaleOwnerForOT,
} from './salesOwnership';
import type { Cotizacion, CuentaCobro, OrdenTrabajo } from '../types';
import type { VentaExpress } from '../types/pos';

describe('salesOwnership', () => {
  it('normaliza variantes reales de usuarios del taller y deja histórico genérico como null', () => {
    expect(normalizeOwnerName('GERMÁN EDUARDO REYES VASQUEZ')).toBe('Germán');
    expect(normalizeOwnerName('Germán Eduardo Reyes Vasquez')).toBe('Germán');
    expect(normalizeOwnerName('german')).toBe('Germán');
    expect(normalizeOwnerName('WENDY')).toBe('Wendy');
    expect(normalizeOwnerName('wendy')).toBe('Wendy');
    expect(normalizeOwnerName('JUAN')).toBe('Juan');
    expect(normalizeOwnerName('Juan (Taller)')).toBe('Juan');

    expect(normalizeOwnerName('Equipo WJGEEKS')).toBeNull();
    expect(normalizeOwnerName('Operador 3D')).toBeNull();
    expect(normalizeOwnerName('Sin asignar')).toBeNull();
    expect(normalizeOwnerName('')).toBeNull();
    expect(normalizeOwnerName(null)).toBeNull();
    expect(normalizeOwnerName(undefined)).toBeNull();
  });

  it('resuelve metadatos visuales diferenciados para equipo e histórico', () => {
    expect(resolveOwnerMeta('GERMÁN EDUARDO REYES VASQUEZ').shortLabel).toBe('Germán');
    expect(resolveOwnerMeta('wendy').shortLabel).toBe('Wendy');
    expect(resolveOwnerMeta('JUAN').shortLabel).toBe('Juan');
    const hist = resolveOwnerMeta('Equipo WJGEEKS');
    expect(hist.isUnassigned).toBe(true);
    expect(hist.shortLabel).toBe('Sin asignar');
  });

  it('filtra correctamente por todos, mis registros, responsable específico y sin asignar', () => {
    expect(matchesOwnerFilter('Wendy', 'todos', 'Germán')).toBe(true);
    expect(matchesOwnerFilter(null, 'todos', 'Germán')).toBe(true);

    expect(matchesOwnerFilter('GERMÁN EDUARDO REYES VASQUEZ', MY_RECORDS_FILTER_VALUE, 'Germán')).toBe(true);
    expect(matchesOwnerFilter('Wendy', MY_RECORDS_FILTER_VALUE, 'Germán')).toBe(false);
    expect(matchesOwnerFilter(null, MY_RECORDS_FILTER_VALUE, 'Germán')).toBe(false);

    expect(matchesOwnerFilter('WENDY', 'Wendy', 'Germán')).toBe(true);
    expect(matchesOwnerFilter('Equipo WJGEEKS', UNASSIGNED_OWNER_VALUE, 'Germán')).toBe(true);
    expect(matchesOwnerFilter('Juan', UNASSIGNED_OWNER_VALUE, 'Germán')).toBe(false);
  });

  it('resuelve responsable comercial de OTs y Cuentas de Cobro con fallback a Cotización y POS', () => {
    const cot: Cotizacion = {
      id: 'cot-1',
      numero_cot: '26-001',
      cliente: { id: 'cli-1', codigo: 1, nombre: 'Cliente Prueba', nit_cc: '', telefono: '3001112233', correo: '' },
      vendedor: 'Wendy',
      fecha: '2026-12-01',
      estado: 'Aceptada',
      items: [],
      subtotal: 100000,
      iva_porcentaje: 0,
      descuento_porcentaje: 0,
      total: 100000,
      tiempo_entrega_estimado: '3 días',
      notas: '',
    };

    const venta: VentaExpress = {
      id: 'pos-1',
      numero_venta: 'POS-001',
      nombre_producto: 'Cascanueces',
      cliente_nombre: 'Cliente POS',
      cliente_telefono: '3002223344',
      total: 80000,
      abono: 40000,
      saldo_pendiente: 40000,
      estado_pago: 'Abono Parcial',
      fecha_venta: '2026-12-01',
      creado_por: 'GERMÁN EDUARDO REYES VASQUEZ',
    };

    const otDesdeCot: OrdenTrabajo = {
      id: 'ot-1',
      numero_ot: 'OT-0001',
      cotizacion_id: 'cot-1',
      cotizacion_numero: '26-001',
      cliente_nombre: 'Cliente Prueba',
      cliente_telefono: '3001112233',
      item_nombre: 'Pieza 1',
      cantidad: 1,
      estado: 'En Cola',
      operador_asignado: 'Juan',
      fecha_creacion: '2026-12-01',
      tiempo_impresion_min: 60,
      tiempo_armado_min: 10,
      tiempo_pintura_min: 20,
      resina_nombre: 'Resina',
      maquina_nombre: 'Mono 4',
      detalles_tecnicos: '',
    };

    const otDesdePos: OrdenTrabajo = {
      ...otDesdeCot,
      id: 'ot-2',
      numero_ot: 'OT-0002',
      cotizacion_id: '',
      cotizacion_numero: 'POS-001',
      pos_venta_id: 'pos-1',
      cliente_nombre: 'Cliente POS',
      item_nombre: 'Cascanueces',
    };

    const cuenta: CuentaCobro = {
      id: 'cc-1',
      numero_cc: 'CC-001',
      cotizacion_id: 'cot-1',
      cotizacion_numero: '26-001',
      cliente: cot.cliente,
      fecha_emision: '2026-12-01',
      items_resumen: 'Pieza 1 (x1)',
      total: 100000,
      abono: 50000,
      saldo_pendiente: 50000,
      estado_pago: 'Abono Parcial',
    };

    expect(resolveSaleOwnerForOT(otDesdeCot, [cot], [venta])).toBe('Wendy');
    expect(resolveSaleOwnerForOT(otDesdePos, [cot], [venta])).toBe('Germán');
    expect(resolveSaleOwnerForCuenta(cuenta, [cot], [otDesdeCot], [venta])).toBe('Wendy');
  });
});
