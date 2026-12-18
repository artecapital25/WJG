import { describe, expect, it } from 'vitest';
import {
  buildClosedOrdersArchive,
  isCotizacionArchived,
  isCotizacionCanceled,
  isCotizacionClosed,
  isOrdenTrabajoClosed,
  isVentaExpressArchived,
  isVentaExpressCanceled,
  isVentaExpressClosed,
  isVentaExpressDelivered100,
} from './orderClosureHelper';
import type { Cotizacion, OrdenTrabajo } from '../types';
import type { VentaExpress } from '../types/pos';

describe('orderClosureHelper', () => {
  const baseVenta: VentaExpress = {
    id: 'pos-1',
    numero_venta: 'POS-001',
    nombre_producto: 'Busto Spider-Man',
    cliente_nombre: 'Ana Gómez',
    cliente_telefono: '3001112233',
    total: 120000,
    abono: 120000,
    saldo_pendiente: 0,
    estado_pago: 'Pagado Total',
    fecha_venta: '2026-04-12',
    estado_entrega: 'entregado',
    requiere_ot: false,
  };

  const baseOT: OrdenTrabajo = {
    id: 'ot-1',
    numero_ot: 'OT-0010',
    cotizacion_id: 'cot-1',
    cotizacion_numero: '26-010',
    cliente_nombre: 'Luis Pérez',
    cliente_telefono: '3112223344',
    item_nombre: 'Figura Dragón',
    cantidad: 1,
    estado: 'Entregado',
    operador_asignado: 'Juan',
    fecha_creacion: '2026-04-08',
    tiempo_impresion_min: 180,
    tiempo_armado_min: 30,
    tiempo_pintura_min: 60,
    resina_nombre: 'Gris ABS',
    maquina_nombre: 'Saturn 4 Ultra',
    detalles_tecnicos: '',
    precio_cobrado: 200000,
    abono: 200000,
    saldo_pendiente: 0,
    estado_pago: 'Pagado Total',
  };

  const baseCot: Cotizacion = {
    id: 'cot-1',
    numero_cot: '26-010',
    cliente: { id: 'c1', codigo: 1, nombre: 'Luis Pérez', telefono: '3112223344', nit_cc: '', correo: '' },
    vendedor: 'Germán',
    fecha: '2026-04-08',
    estado: 'Facturada',
    items: [],
    subtotal: 200000,
    iva_porcentaje: 0,
    descuento_porcentaje: 0,
    total: 200000,
    tiempo_entrega_estimado: '3 días',
    notas: '',
    abono: 200000,
    saldo_pendiente: 0,
    estado_pago: 'Pagado Total',
  };

  it('cierra POS únicamente cuando está 100% pagada, entregada y sus OTs vinculadas están en Entregado', () => {
    expect(isVentaExpressClosed(baseVenta, [])).toBe(true);

    // Con saldo pendiente -> NO cierra
    expect(
      isVentaExpressClosed(
        { ...baseVenta, abono: 60000, saldo_pendiente: 60000, estado_pago: 'Abono Parcial' },
        []
      )
    ).toBe(false);

    // Con OT vinculada en Imprimiendo -> NO cierra
    const ventaConOT: VentaExpress = {
      ...baseVenta,
      id: 'pos-ot',
      numero_venta: 'POS-002',
      ot_id: 'ot-pos-1',
      ot_numero: 'OT-0020',
      estado_entrega: 'no_entregado',
      requiere_ot: true,
    };
    const otImprimiendo: OrdenTrabajo = {
      ...baseOT,
      id: 'ot-pos-1',
      numero_ot: 'OT-0020',
      cotizacion_id: 'pos-ot',
      cotizacion_numero: 'POS-002',
      estado: 'Imprimiendo',
    };
    expect(isVentaExpressClosed(ventaConOT, [otImprimiendo])).toBe(false);
  });

  it('cierra Cotización únicamente cuando está confirmada, saldada al 100% y todas sus OTs están en Entregado', () => {
    expect(isCotizacionClosed(baseCot, [baseOT])).toBe(true);

    // Sin OTs asociadas -> sigue abierta
    expect(isCotizacionClosed(baseCot, [])).toBe(false);

    // Con saldo > 0 -> sigue abierta
    expect(
      isCotizacionClosed({ ...baseCot, saldo_pendiente: 40000, estado_pago: 'Abono Parcial' }, [baseOT])
    ).toBe(false);
  });

  it('cierra OT en Taller si está Entregado y saldada al 100%, y revierte visibilidad si vuelve a tener saldo', () => {
    expect(isOrdenTrabajoClosed(baseOT, [baseCot], [])).toBe(true);

    // Entregada pero fiada / con saldo -> NO se oculta de Taller
    expect(
      isOrdenTrabajoClosed(
        { ...baseOT, saldo_pendiente: 50000, abono: 150000, estado_pago: 'Fiado / Crédito' },
        [{ ...baseCot, saldo_pendiente: 50000, estado_pago: 'Fiado / Crédito' }],
        []
      )
    ).toBe(false);

    // En proceso (no entregada) -> aunque esté pagada 100%, sigue en Taller
    expect(isOrdenTrabajoClosed({ ...baseOT, estado: 'Listo para Entrega' }, [baseCot], [])).toBe(false);
  });

  it('consolida en buildClosedOrdersArchive los POS y Cotizaciones cerradas', () => {
    const archive = buildClosedOrdersArchive({
      ventasExpress: [baseVenta],
      cotizaciones: [baseCot],
      ordenes: [baseOT],
    });
    expect(archive).toHaveLength(2);
    expect(archive.map(a => a.origen).sort()).toEqual(['COTIZACION', 'POS']);
    expect(archive.every(a => a.estadoArchivo === 'ENTREGADO_PAGADO')).toBe(true);
  });

  it('cierra POS cuando su OT vinculada pasa a Entregado (retrocompatibilidad), y la mantiene activa si tiene saldo', () => {
    const ventaConOTDesincronizada: VentaExpress = {
      ...baseVenta,
      id: 'pos-ot-entregada',
      numero_venta: 'POS-090',
      estado_entrega: 'no_entregado',
      requiere_ot: true,
      ot_id: 'ot-pos-90',
      ot_numero: 'OT-0090',
    };
    const otEntregada: OrdenTrabajo = {
      ...baseOT,
      id: 'ot-pos-90',
      numero_ot: 'OT-0090',
      pos_venta_id: 'pos-ot-entregada',
      cotizacion_id: '',
      cotizacion_numero: 'POS-090',
      estado: 'Entregado',
    };
    expect(isVentaExpressDelivered100(ventaConOTDesincronizada, [otEntregada])).toBe(true);
    expect(isVentaExpressClosed(ventaConOTDesincronizada, [otEntregada])).toBe(true);

    // Entregada pero con saldo pendiente > 0 -> sigue activa en POS
    const ventaEntregadaConSaldo: VentaExpress = {
      ...ventaConOTDesincronizada,
      abono: 50000,
      saldo_pendiente: 70000,
      estado_pago: 'Abono Parcial',
    };
    expect(isVentaExpressDelivered100(ventaEntregadaConSaldo, [otEntregada])).toBe(true);
    expect(isVentaExpressClosed(ventaEntregadaConSaldo, [otEntregada])).toBe(false);
  });

  it('evita falsos positivos en notas en español y archiva correctamente POS canceladas y cotizaciones rechazadas/canceladas', () => {
    const ventaConNotaCancelarPago: VentaExpress = {
      ...baseVenta,
      id: 'pos-nota',
      abono: 60000,
      saldo_pendiente: 60000,
      estado_pago: 'Abono Parcial',
      notas: 'Cliente cancela saldo mañana en efectivo',
    };
    expect(isVentaExpressCanceled(ventaConNotaCancelarPago)).toBe(false);
    expect(isVentaExpressArchived(ventaConNotaCancelarPago, [])).toBe(false);

    const ventaCancelada: VentaExpress = {
      ...baseVenta,
      id: 'pos-canc',
      numero_venta: 'POS-099',
      estado_pago: 'Cancelada',
      abono: 0,
      saldo_pendiente: 0,
      cancelada_motivo: 'Cliente canceló',
      cancelada_at: '2026-12-17T20:00:00Z',
    };
    expect(isVentaExpressCanceled(ventaCancelada)).toBe(true);
    expect(isVentaExpressArchived(ventaCancelada, [])).toBe(true);

    const cotRechazada: Cotizacion = {
      ...baseCot,
      id: 'cot-rech',
      numero_cot: '26-098',
      estado: 'Rechazada',
      saldo_pendiente: 0,
      cancelada_motivo: 'Fuera de presupuesto',
    };
    const cotCancelada: Cotizacion = {
      ...baseCot,
      id: 'cot-canc',
      numero_cot: '26-099',
      estado: 'Cancelada',
      saldo_pendiente: 0,
      cancelada_motivo: 'Detenida por el cliente',
    };
    expect(isCotizacionCanceled(cotRechazada)).toBe(true);
    expect(isCotizacionArchived(cotRechazada, [])).toBe(true);
    expect(isCotizacionCanceled(cotCancelada)).toBe(true);
    expect(isCotizacionArchived(cotCancelada, [])).toBe(true);

    const archive = buildClosedOrdersArchive({
      ventasExpress: [ventaCancelada],
      cotizaciones: [cotRechazada, cotCancelada],
      ordenes: [],
    });
    expect(archive).toHaveLength(3);
    expect(archive.find(a => a.numeroDoc === 'POS-099')?.estadoArchivo).toBe('CANCELADO');
    expect(archive.find(a => a.numeroDoc === '26-098')?.estadoArchivo).toBe('NO_ACEPTADA');
    expect(archive.find(a => a.numeroDoc === '26-099')?.estadoArchivo).toBe('CANCELADO');
  });
});
