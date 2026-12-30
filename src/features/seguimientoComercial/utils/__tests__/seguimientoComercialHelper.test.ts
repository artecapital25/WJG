import { describe, it, expect } from 'vitest';
import {
  buildMensajeSeguimientoComercial,
  buildSeguimientoComercial,
  evaluarNivelInactividad,
  formatearTiempoSinMovimiento
} from '../seguimientoComercialHelper';
import type { Cotizacion, OrdenTrabajo, VentaExpress } from '../../../../types';

const now = new Date('2026-12-30T17:00:00.000Z'); // 12:00 PM Bogotá

const makeCot = (overrides: Partial<Cotizacion> = {}): Cotizacion => ({
  id: 'cot-1',
  numero_cot: '26-100',
  fecha: '2026-12-25',
  cliente: { id: 'c1', codigo: 1, nombre: 'Carlos Ruiz', nit_cc: '', telefono: '3001112233', correo: '' },
  items: [],
  subtotal: 120000,
  descuento_porcentaje: 0,
  descuento_monto: 0,
  iva_porcentaje: 0,
  iva_monto: 0,
  total: 120000,
  tiempo_entrega_estimado: '5 días hábiles',
  estado: 'Enviada',
  notas: '',
  vendedor: 'Germán',
  ultima_actividad_at: '2026-12-25T17:00:00.000Z', // 120h = 5 días -> crítico
  ...overrides
});

const makePos = (overrides: Partial<VentaExpress> = {}): VentaExpress => ({
  id: 'pos-1',
  numero_venta: 'POS-200',
  nombre_producto: 'Figura Pikachu',
  cliente_nombre: 'Sofía Díaz',
  cliente_telefono: '3109998877',
  total: 80000,
  abono: 40000,
  saldo_pendiente: 40000,
  estado_pago: 'Abono Parcial',
  estado_entrega: 'no_entregado',
  fecha_venta: '2026-12-26',
  creado_por: 'Wendy',
  ultima_actividad_at: '2026-12-26T17:00:00.000Z', // 96h = 4 días -> atención
  ...overrides
});

describe('seguimientoComercialHelper — Radar Cotizaciones + POS', () => {
  it('evalúa umbrales diferenciados para cotización sin aprobar vs POS', () => {
    expect(evaluarNivelInactividad({ tipo: 'cotizacion', esCotizacionSinAprobar: true, esCerradoOCancelado: false, horasSinMovimiento: 30 })).toBe('ok');
    expect(evaluarNivelInactividad({ tipo: 'cotizacion', esCotizacionSinAprobar: true, esCerradoOCancelado: false, horasSinMovimiento: 50 })).toBe('atencion');
    expect(evaluarNivelInactividad({ tipo: 'cotizacion', esCotizacionSinAprobar: true, esCerradoOCancelado: false, horasSinMovimiento: 100 })).toBe('critico');

    expect(evaluarNivelInactividad({ tipo: 'pos', esCotizacionSinAprobar: false, esCerradoOCancelado: false, horasSinMovimiento: 60 })).toBe('ok');
    expect(evaluarNivelInactividad({ tipo: 'pos', esCotizacionSinAprobar: false, esCerradoOCancelado: false, horasSinMovimiento: 80 })).toBe('atencion');
    expect(evaluarNivelInactividad({ tipo: 'pos', esCotizacionSinAprobar: false, esCerradoOCancelado: false, horasSinMovimiento: 150 })).toBe('critico');

    expect(evaluarNivelInactividad({ tipo: 'cotizacion', esCotizacionSinAprobar: true, esCerradoOCancelado: true, horasSinMovimiento: 500 })).toBe('ok');
  });

  it('unifica cotizaciones y POS, ordena críticos primero y calcula valor en riesgo', () => {
    const cotCritica = makeCot({ id: 'cot-crit', numero_cot: '26-101', total: 200000 });
    const cotReciente = makeCot({
      id: 'cot-ok',
      numero_cot: '26-102',
      total: 50000,
      ultima_actividad_at: '2026-12-30T15:00:00.000Z'
    });
    const cotRechazada = makeCot({ id: 'cot-rej', numero_cot: '26-103', estado: 'Rechazada', total: 999999 });
    const posAtencion = makePos({ id: 'pos-at', numero_venta: 'POS-201', saldo_pendiente: 40000 });
    const posCerrada = makePos({
      id: 'pos-closed',
      numero_venta: 'POS-202',
      abono: 80000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      estado_entrega: 'entregado'
    });

    const ordenes: OrdenTrabajo[] = [];
    const { items, resumen } = buildSeguimientoComercial({
      cotizaciones: [cotReciente, cotRechazada, cotCritica],
      ventasExpress: [posAtencion, posCerrada],
      ordenes,
      now
    });

    expect(items.map(i => i.codigo)).toEqual(['26-101', 'POS-201', '26-102']);
    expect(resumen.totalActivos).toBe(3);
    expect(resumen.cotizacionesActivas).toBe(2);
    expect(resumen.posActivos).toBe(1);
    expect(resumen.criticos).toBe(1);
    expect(resumen.atencion).toBe(1);
    expect(resumen.cotizacionesSinMovimiento).toBe(1);
    expect(resumen.valorEnRiesgoCotizaciones).toBe(200000);
    expect(resumen.saldoPendienteActivo).toBe(290000);
  });

  it('formatea tiempo sin movimiento y genera mensajes de seguimiento WhatsApp', () => {
    expect(formatearTiempoSinMovimiento(0.4)).toBe('Hoy');
    expect(formatearTiempoSinMovimiento(6)).toBe('Hace 6 h');
    expect(formatearTiempoSinMovimiento(26)).toBe('Hace 1 día');
    expect(formatearTiempoSinMovimiento(96)).toBe('Hace 4 días');

    const { items } = buildSeguimientoComercial({
      cotizaciones: [makeCot()],
      ventasExpress: [makePos()],
      ordenes: [],
      now
    });
    const msgCot = buildMensajeSeguimientoComercial(items.find(i => i.tipo === 'cotizacion')!);
    expect(msgCot).toContain('26-100');
    expect(msgCot).toContain('Carlos Ruiz');
    expect(msgCot).toContain('Hace 5 días');

    const msgPos = buildMensajeSeguimientoComercial(items.find(i => i.tipo === 'pos')!);
    expect(msgPos).toContain('POS-200');
    expect(msgPos).toContain('40.000');
  });
});
