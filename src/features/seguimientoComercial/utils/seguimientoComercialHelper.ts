import type { Cotizacion, OrdenTrabajo, VentaExpress } from '../../../types';
import {
  isCotizacionCanceled,
  isCotizacionClosed,
  isVentaExpressCanceled,
  isVentaExpressClosed
} from '../../../utils/orderClosureHelper';
import { otMatchesVenta } from '../../../components/cuentasCobro/cuentasCobroUtils';
import { normalizeOwnerName } from '../../../utils/salesOwnership';

export type TipoRegistroComercial = 'cotizacion' | 'pos';
export type NivelInactividad = 'ok' | 'atencion' | 'critico';

export interface RegistroComercialUnificado {
  id: string;
  tipo: TipoRegistroComercial;
  codigo: string;
  clienteNombre: string;
  clienteTelefono: string;
  resumen: string;
  estadoLabel: string;
  estadoPago: string;
  responsable: string;
  total: number;
  abono: number;
  saldoPendiente: number;
  fechaCreacion: string;
  ultimaActividadIso: string;
  horasSinMovimiento: number;
  diasSinMovimiento: number;
  nivelInactividad: NivelInactividad;
  esCerrado: boolean;
  esCancelado: boolean;
  esAprobadaSinCerrar: boolean;
  otsVinculadas: string[];
  cotizacionRef?: Cotizacion;
  ventaRef?: VentaExpress;
}

export interface ResumenSeguimientoComercial {
  totalActivos: number;
  cotizacionesActivas: number;
  posActivos: number;
  criticos: number;
  atencion: number;
  cotizacionesSinMovimiento: number;
  valorEnRiesgoCotizaciones: number;
  saldoPendienteActivo: number;
}

export function resolverFechaUltimaActividad(params: {
  ultima_actividad_at?: string;
  fecha?: string;
  fecha_venta?: string;
}): string {
  const candidates = [params.ultima_actividad_at, params.fecha, params.fecha_venta];
  for (const raw of candidates) {
    if (!raw) continue;
    const str = String(raw).trim();
    if (!str) continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const dt = new Date(`${str}T12:00:00-05:00`);
      if (!Number.isNaN(dt.getTime())) return dt.toISOString();
    }
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }
  return new Date().toISOString();
}

export function calcularHorasSinMovimiento(ultimaActividadIso: string, now: Date = new Date()): number {
  const ts = new Date(ultimaActividadIso).getTime();
  if (!Number.isFinite(ts)) return 0;
  const diffMs = now.getTime() - ts;
  if (diffMs <= 0) return 0;
  return Math.round((diffMs / 3_600_000) * 10) / 10;
}

export function evaluarNivelInactividad(params: {
  tipo: TipoRegistroComercial;
  esCotizacionSinAprobar: boolean;
  esCerradoOCancelado: boolean;
  horasSinMovimiento: number;
}): NivelInactividad {
  if (params.esCerradoOCancelado) return 'ok';

  if (params.tipo === 'cotizacion' && params.esCotizacionSinAprobar) {
    if (params.horasSinMovimiento >= 96) return 'critico';
    if (params.horasSinMovimiento >= 48) return 'atencion';
    return 'ok';
  }

  // Cotización aprobada abierta o Venta POS activa
  if (params.horasSinMovimiento >= 144) return 'critico';
  if (params.horasSinMovimiento >= 72) return 'atencion';
  return 'ok';
}

export function formatearTiempoSinMovimiento(horas: number): string {
  const h = Math.max(0, Number(horas) || 0);
  if (h < 1) return 'Hoy';
  if (h < 24) return `Hace ${Math.round(h)} h`;
  const dias = Math.floor(h / 24);
  return dias === 1 ? 'Hace 1 día' : `Hace ${dias} días`;
}

export function buildMensajeSeguimientoComercial(item: RegistroComercialUnificado): string {
  const tiempoTxt = item.diasSinMovimiento >= 2 ? ` (${formatearTiempoSinMovimiento(item.horasSinMovimiento)})` : '';
  if (item.tipo === 'cotizacion') {
    if (item.esAprobadaSinCerrar) {
      return `Hola *${item.clienteNombre}*, te escribimos de *WJGEEKS 3D PRO* sobre tu pedido *${item.codigo}*${tiempoTxt}. Saldo pendiente: *$${item.saldoPendiente.toLocaleString('es-CO')} COP*. ¿Te podemos ayudar con alguna duda para avanzar?`;
    }
    return `Hola *${item.clienteNombre}*, te escribimos de *WJGEEKS 3D PRO* para hacer seguimiento a tu cotización *${item.codigo}* por *$${item.total.toLocaleString('es-CO')} COP*${tiempoTxt}. ¿Te gustaría confirmar medidas o aprobar para iniciar producción?`;
  }
  const saldoMsg =
    item.saldoPendiente > 0
      ? ` Tiene un saldo pendiente de *$${item.saldoPendiente.toLocaleString('es-CO')} COP*.`
      : ' Ya se encuentra pagada al 100%.';
  return `Hola *${item.clienteNombre}*, te escribimos de *WJGEEKS 3D PRO* sobre tu compra *${item.codigo}* (${item.resumen})${tiempoTxt}.${saldoMsg} ¿Coordinamos la entrega o envío?`;
}

const PRIORIDAD_ORDEN: Record<NivelInactividad, number> = {
  critico: 0,
  atencion: 1,
  ok: 2
};

export function buildSeguimientoComercial(params: {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  now?: Date;
  incluirCerrados?: boolean;
}): {
  items: RegistroComercialUnificado[];
  resumen: ResumenSeguimientoComercial;
} {
  const now = params.now || new Date();
  const incluirCerrados = Boolean(params.incluirCerrados);
  const allItems: RegistroComercialUnificado[] = [];

  for (const cot of params.cotizaciones) {
    const esCancelado = isCotizacionCanceled(cot);
    const esCerrado = isCotizacionClosed(cot, params.ordenes);
    const esCotizacionSinAprobar = cot.estado === 'Borrador' || cot.estado === 'Enviada' || cot.estado === 'Parcial';
    const ultimaActividadIso = resolverFechaUltimaActividad({
      ultima_actividad_at: cot.ultima_actividad_at,
      fecha: cot.fecha
    });
    const horasSinMovimiento = calcularHorasSinMovimiento(ultimaActividadIso, now);
    const nivelInactividad = evaluarNivelInactividad({
      tipo: 'cotizacion',
      esCotizacionSinAprobar,
      esCerradoOCancelado: esCerrado || esCancelado,
      horasSinMovimiento
    });
    const total = Math.max(0, Number(cot.total) || 0);
    const abono = Math.max(0, Number(cot.abono) || 0);
    const saldoPendiente =
      cot.saldo_pendiente !== undefined ? Math.max(0, Number(cot.saldo_pendiente) || 0) : Math.max(0, total - abono);
    const otsVinculadas = params.ordenes
      .filter(ot => (ot.cotizacion_id && ot.cotizacion_id === cot.id) || (cot.numero_cot && ot.cotizacion_numero === cot.numero_cot))
      .map(ot => `${ot.numero_ot} (${ot.estado})`);

    allItems.push({
      id: cot.id,
      tipo: 'cotizacion',
      codigo: cot.numero_cot || cot.id,
      clienteNombre: cot.cliente?.nombre || 'Cliente sin nombre',
      clienteTelefono: cot.cliente?.telefono || '',
      resumen:
        (cot.items || []).length > 0
          ? cot.items.map(i => `${i.nombre_item}${i.cantidad > 1 ? ` x${i.cantidad}` : ''}`).join(' + ')
          : 'Cotización 3D',
      estadoLabel: cot.estado,
      estadoPago: cot.estado_pago || (saldoPendiente <= 0 && total > 0 ? 'Pagado Total' : abono > 0 ? 'Abono Parcial' : 'Pendiente'),
      responsable: normalizeOwnerName(cot.vendedor) || 'Sin asignar',
      total,
      abono,
      saldoPendiente,
      fechaCreacion: cot.fecha || '',
      ultimaActividadIso,
      horasSinMovimiento,
      diasSinMovimiento: Math.floor(horasSinMovimiento / 24),
      nivelInactividad,
      esCerrado,
      esCancelado,
      esAprobadaSinCerrar: !esCotizacionSinAprobar && !esCerrado && !esCancelado,
      otsVinculadas,
      cotizacionRef: cot
    });
  }

  for (const v of params.ventasExpress) {
    const esCancelado = isVentaExpressCanceled(v);
    const esCerrado = isVentaExpressClosed(v, params.ordenes);
    const ultimaActividadIso = resolverFechaUltimaActividad({
      ultima_actividad_at: v.ultima_actividad_at,
      fecha_venta: v.fecha_venta
    });
    const horasSinMovimiento = calcularHorasSinMovimiento(ultimaActividadIso, now);
    const nivelInactividad = evaluarNivelInactividad({
      tipo: 'pos',
      esCotizacionSinAprobar: false,
      esCerradoOCancelado: esCerrado || esCancelado,
      horasSinMovimiento
    });
    const total = Math.max(0, Number(v.total) || 0);
    const abono = Math.max(0, Number(v.abono) || 0);
    const saldoPendiente =
      v.saldo_pendiente !== undefined ? Math.max(0, Number(v.saldo_pendiente) || 0) : Math.max(0, total - abono);
    const otsVinculadas = params.ordenes
      .filter(ot => otMatchesVenta(ot, v))
      .map(ot => `${ot.numero_ot} (${ot.estado})`);

    allItems.push({
      id: v.id,
      tipo: 'pos',
      codigo: v.numero_venta || v.id,
      clienteNombre: v.cliente_nombre || 'Cliente POS',
      clienteTelefono: v.cliente_telefono || '',
      resumen: v.nombre_producto || 'Venta POS Express',
      estadoLabel: esCancelado ? 'Cancelada' : v.estado_entrega === 'entregado' ? 'Entregado' : v.estado_entrega === 'parcial' ? 'Entrega parcial' : 'Pendiente entrega',
      estadoPago: v.estado_pago || 'Pendiente',
      responsable: normalizeOwnerName(v.creado_por) || 'Sin asignar',
      total,
      abono,
      saldoPendiente,
      fechaCreacion: v.fecha_venta || '',
      ultimaActividadIso,
      horasSinMovimiento,
      diasSinMovimiento: Math.floor(horasSinMovimiento / 24),
      nivelInactividad,
      esCerrado,
      esCancelado,
      esAprobadaSinCerrar: !esCerrado && !esCancelado,
      otsVinculadas,
      ventaRef: v
    });
  }

  const activos = allItems.filter(it => !it.esCerrado && !it.esCancelado);
  const cotizacionesActivasList = activos.filter(it => it.tipo === 'cotizacion');
  const posActivosList = activos.filter(it => it.tipo === 'pos');

  const resumen: ResumenSeguimientoComercial = {
    totalActivos: activos.length,
    cotizacionesActivas: cotizacionesActivasList.length,
    posActivos: posActivosList.length,
    criticos: activos.filter(it => it.nivelInactividad === 'critico').length,
    atencion: activos.filter(it => it.nivelInactividad === 'atencion').length,
    cotizacionesSinMovimiento: cotizacionesActivasList.filter(it => it.nivelInactividad !== 'ok').length,
    valorEnRiesgoCotizaciones: cotizacionesActivasList
      .filter(it => it.nivelInactividad !== 'ok' && !it.esAprobadaSinCerrar)
      .reduce((sum, it) => sum + it.total, 0),
    saldoPendienteActivo: activos.reduce((sum, it) => sum + it.saldoPendiente, 0)
  };

  const visibles = (incluirCerrados ? allItems : activos).sort((a, b) => {
    const pa = PRIORIDAD_ORDEN[a.nivelInactividad];
    const pb = PRIORIDAD_ORDEN[b.nivelInactividad];
    if (pa !== pb) return pa - pb;
    return b.horasSinMovimiento - a.horasSinMovimiento;
  });

  return { items: visibles, resumen };
}
