import {
  CalendarEvent,
  ConfiguracionTaller,
  Cotizacion,
  CuentaCobro,
  Filamento,
  GoogleCalendarAlertSettings,
  Insumo,
  InvitadoCalendario,
  OperationalAlertCandidate,
  OrdenTrabajo,
  ProductoStock,
  Resina,
  SolicitudInsumo,
} from '../types';
import { VentaExpress } from '../types/pos';
import { UsuarioTaller } from '../types/usuarios.types';
import { CloudSyncService } from './cloudSyncService';
import { StorageService } from './storageService';
import { GoogleCalendarService } from './googleCalendarService';
import { isVentaExpressCanceled } from '../utils/orderClosureHelper';
import {
  DispatchSummary,
  MessagingHubService,
  getTeamContacts,
  resolveGroupDestination,
} from './messaging';
import { getTemplateByKey, renderPlantilla } from '../features/messagingTemplates';

const DEFAULT_SETTINGS: GoogleCalendarAlertSettings = {
  enabled: true,
  cotizacion_dias_sin_produccion: 2,
  hora_alerta_am: '09:00',
  recordatorio_dia_antes_min: 1440,
  recordatorio_mismo_dia_min: 30,
  dispatch_whatsapp: true,
  dispatch_email: true,
  auto_close_resolved: true,
};

function toBogotaYmd(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() - 5 * 3600_000);
  return shifted.toISOString().slice(0, 10);
}

function addDaysToYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function daysBetweenYmd(olderYmd: string, newerYmd: string): number {
  const a = new Date(`${olderYmd.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${newerYmd.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.floor((b - a) / 86_400_000);
}

/**
 * Calcula horario AM (-05:00 Colombia) para alertas operativas en Google Calendar
 * con recordatorios 1 día antes (1440 min) y el mismo día (30 min antes).
 */
export function computeAlertScheduleAM(
  targetDateStr: string,
  horaAm: string = '09:00',
  referenceNow: Date = new Date(),
  recordatoriosMin: number[] = [1440, 30]
): {
  fecha_inicio: string;
  fecha_fin: string;
  hora: string;
  recordatorios_min: number[];
} {
  const [rawH, rawM] = String(horaAm || '09:00').split(':').map(Number);
  const hh = Number.isFinite(rawH) ? Math.min(23, Math.max(0, rawH)) : 9;
  const mm = Number.isFinite(rawM) ? Math.min(59, Math.max(0, rawM)) : 0;
  const hhStr = String(hh).padStart(2, '0');
  const mmStr = String(mm).padStart(2, '0');

  const todayBogota = toBogotaYmd(referenceNow);
  let chosenYmd = targetDateStr ? targetDateStr.slice(0, 10) : todayBogota;

  if (chosenYmd < todayBogota) {
    chosenYmd = todayBogota;
  }

  // Si corresponde hoy pero la hora AM ya pasó en Colombia (-05:00), programar para mañana AM
  if (chosenYmd === todayBogota) {
    const bogotaShifted = new Date(referenceNow.getTime() - 5 * 3600_000);
    const nowMinutes = bogotaShifted.getUTCHours() * 60 + bogotaShifted.getUTCMinutes();
    const targetMinutes = hh * 60 + mm;
    if (nowMinutes >= targetMinutes) {
      chosenYmd = addDaysToYmd(todayBogota, 1);
    }
  }

  const endTotalMin = hh * 60 + mm + 30;
  const endH = String(Math.floor(endTotalMin / 60) % 24).padStart(2, '0');
  const endM = String(endTotalMin % 60).padStart(2, '0');

  return {
    fecha_inicio: `${chosenYmd}T${hhStr}:${mmStr}:00-05:00`,
    fecha_fin: `${chosenYmd}T${endH}:${endM}:00-05:00`,
    hora: `${hhStr}:${mmStr}`,
    recordatorios_min: recordatoriosMin.length > 0 ? recordatoriosMin : [1440, 30],
  };
}

export function buildCotizacionAlertCandidate(
  cot: Cotizacion,
  settings: GoogleCalendarAlertSettings = DEFAULT_SETTINGS,
  nowDate: Date = new Date()
): OperationalAlertCandidate {
  const todayYmd = toBogotaYmd(nowDate);
  const diasSinProd = Math.max(0, daysBetweenYmd(cot.fecha || todayYmd, todayYmd));
  const recordatorios = [
    settings.recordatorio_dia_antes_min ?? 1440,
    settings.recordatorio_mismo_dia_min ?? 30,
  ];

  return {
    alertKey: `alert:ventas:cot:${cot.id}`,
    modulo: 'ventas',
    tipoEvento: 'vencimiento_cotizacion',
    entidadTipo: 'cotizacion',
    entidadId: cot.id,
    titulo: `Cotización sin producción: ${cot.numero_cot} • ${cot.cliente?.nombre || 'Cliente'}`,
    descripcion: `Estado: ${cot.estado} (${diasSinProd} día(s) sin pasar a taller) • Total: $${Number(cot.total || 0).toLocaleString('es-CO')} COP • Vendedor: ${cot.vendedor || 'Equipo'}`,
    fechaReferencia: todayYmd,
    horaAm: settings.hora_alerta_am || '09:00',
    responsable: 'Todos',
    monto: cot.total || 0,
    clienteNombre: cot.cliente?.nombre,
    severidad: diasSinProd >= 4 ? 'danger' : 'warning',
    etiquetaEstado: `${diasSinProd}d sin OT`,
    recordatoriosMin: recordatorios,
  };
}

export function evaluateVentasCotizacionAlerts(
  cotizaciones: Cotizacion[],
  ordenes: OrdenTrabajo[],
  settings: GoogleCalendarAlertSettings = DEFAULT_SETTINGS,
  nowDate: Date = new Date(),
  options?: { incluirRecientes?: boolean }
): OperationalAlertCandidate[] {
  const todayYmd = toBogotaYmd(nowDate);
  const minDias = options?.incluirRecientes ? 0 : (settings.cotizacion_dias_sin_produccion ?? 2);

  return cotizaciones
    .filter(cot => {
      if (cot.estado !== 'Borrador' && cot.estado !== 'Enviada') return false;
      const tieneOT = ordenes.some(
        ot => ot.cotizacion_id === cot.id || (cot.numero_cot && ot.cotizacion_id === cot.numero_cot)
      );
      if (tieneOT) return false;
      const dias = daysBetweenYmd(cot.fecha || todayYmd, todayYmd);
      return dias >= minDias;
    })
    .map(cot => buildCotizacionAlertCandidate(cot, settings, nowDate));
}

export function buildPosAlertCandidate(
  venta: VentaExpress,
  settings: GoogleCalendarAlertSettings = DEFAULT_SETTINGS,
  nowDate: Date = new Date()
): OperationalAlertCandidate {
  const todayYmd = toBogotaYmd(nowDate);
  const saldo = venta.saldo_pendiente ?? Math.max(0, (venta.total || 0) - (venta.abono || 0));
  const recordatorios = [
    settings.recordatorio_dia_antes_min ?? 1440,
    settings.recordatorio_mismo_dia_min ?? 30,
  ];

  return {
    alertKey: `alert:ventas:pos:${venta.id}`,
    modulo: 'ventas',
    tipoEvento: 'alerta_pos',
    entidadTipo: 'venta_express',
    entidadId: venta.id,
    titulo: `POS sin pagar: ${venta.numero_venta} • $${saldo.toLocaleString('es-CO')}`,
    descripcion: `Cliente: ${venta.cliente_nombre || 'Cliente'} • Producto: ${venta.nombre_producto} • Total: $${Number(venta.total || 0).toLocaleString('es-CO')} • Estado: ${venta.estado_pago}`,
    fechaReferencia: venta.fecha_prometida_pago ? venta.fecha_prometida_pago.slice(0, 10) : todayYmd,
    horaAm: settings.hora_alerta_am || '09:00',
    responsable: 'Todos',
    monto: saldo,
    clienteNombre: venta.cliente_nombre,
    severidad: (venta.abono || 0) <= 0 ? 'danger' : 'warning',
    etiquetaEstado: (venta.abono || 0) <= 0 ? 'Sin Pago $0' : 'Abono Parcial',
    recordatoriosMin: recordatorios,
  };
}

export function evaluateVentasPosAlerts(
  ventasExpress: VentaExpress[],
  settings: GoogleCalendarAlertSettings = DEFAULT_SETTINGS,
  nowDate: Date = new Date()
): OperationalAlertCandidate[] {
  return ventasExpress
    .filter(v => {
      if (isVentaExpressCanceled(v)) return false;
      const saldo = v.saldo_pendiente ?? Math.max(0, (v.total || 0) - (v.abono || 0));
      return saldo > 0 && v.estado_pago !== 'Pagado Total';
    })
    .map(v => buildPosAlertCandidate(v, settings, nowDate));
}

export function evaluateFinanzasCuentasAlerts(
  cuentas: CuentaCobro[],
  settings: GoogleCalendarAlertSettings = DEFAULT_SETTINGS,
  nowDate: Date = new Date()
): OperationalAlertCandidate[] {
  const todayYmd = toBogotaYmd(nowDate);
  const recordatorios = [
    settings.recordatorio_dia_antes_min ?? 1440,
    settings.recordatorio_mismo_dia_min ?? 30,
  ];

  return cuentas
    .filter(cc => {
      const saldo = cc.saldo_pendiente ?? Math.max(0, (cc.total || 0) - (cc.abono || 0));
      return saldo > 0 && cc.estado_pago !== 'Pagado Total';
    })
    .map(cc => {
      const saldo = cc.saldo_pendiente ?? Math.max(0, (cc.total || 0) - (cc.abono || 0));
      const baseFecha = (cc.fecha_emision || todayYmd).slice(0, 10);
      const fechaVenc = addDaysToYmd(baseFecha, 15);
      const alertaFecha = fechaVenc > todayYmd ? addDaysToYmd(fechaVenc, -1) : todayYmd;
      return {
        alertKey: `alert:finanzas:cc:${cc.id}`,
        modulo: 'finanzas' as const,
        tipoEvento: 'vencimiento_cobro' as const,
        entidadTipo: 'cuenta_cobro' as const,
        entidadId: cc.id,
        titulo: `Cobro pendiente: ${cc.numero_cc} • $${saldo.toLocaleString('es-CO')}`,
        descripcion: `Cliente: ${cc.cliente?.nombre || 'Cliente'} • Emisión: ${baseFecha} • Vencimiento estimado: ${fechaVenc}`,
        fechaReferencia: alertaFecha,
        horaAm: settings.hora_alerta_am || '09:00',
        responsable: 'Todos',
        monto: saldo,
        clienteNombre: cc.cliente?.nombre,
        severidad: fechaVenc <= todayYmd ? 'danger' : 'warning',
        etiquetaEstado: fechaVenc <= todayYmd ? 'Vencido / Hoy' : `Vence ${fechaVenc}`,
        recordatoriosMin: recordatorios,
      };
    });
}

export function evaluateTallerOTAlerts(
  ordenes: OrdenTrabajo[],
  settings: GoogleCalendarAlertSettings = DEFAULT_SETTINGS,
  nowDate: Date = new Date()
): OperationalAlertCandidate[] {
  const todayYmd = toBogotaYmd(nowDate);
  const recordatorios = [
    settings.recordatorio_dia_antes_min ?? 1440,
    settings.recordatorio_mismo_dia_min ?? 30,
  ];

  return ordenes
    .filter(ot => ot.estado !== 'Entregado')
    .filter(ot => {
      const total = ot.precio_cobrado || 0;
      const abono = ot.abono || 0;
      const faltaAnticipo = total > 0 && abono < total * 0.5;
      const fechaEntrega = ot.fecha_finalizacion ? ot.fecha_finalizacion.slice(0, 10) : '';
      const entregaProxima = Boolean(fechaEntrega && daysBetweenYmd(todayYmd, fechaEntrega) <= 1);
      return faltaAnticipo || entregaProxima;
    })
    .map(ot => {
      const total = ot.precio_cobrado || 0;
      const abono = ot.abono || 0;
      const faltaAnticipo = total > 0 && abono < total * 0.5;
      const fechaEntrega = ot.fecha_finalizacion ? ot.fecha_finalizacion.slice(0, 10) : todayYmd;
      return {
        alertKey: `alert:taller:ot:${ot.id}`,
        modulo: 'taller' as const,
        tipoEvento: 'entrega_pedido' as const,
        entidadTipo: 'orden_trabajo' as const,
        entidadId: ot.id,
        titulo: `${faltaAnticipo ? 'OT sin 50% anticipo' : 'Entrega OT'}: ${ot.numero_ot} • ${ot.item_nombre}`,
        descripcion: `Cliente: ${ot.cliente_nombre} • Estado: ${ot.estado} • Abono: $${abono.toLocaleString('es-CO')} / $${total.toLocaleString('es-CO')}`,
        fechaReferencia: fechaEntrega > todayYmd ? addDaysToYmd(fechaEntrega, -1) : todayYmd,
        horaAm: settings.hora_alerta_am || '09:00',
        responsable: ot.operador_asignado || 'Todos',
        monto: ot.saldo_pendiente || 0,
        clienteNombre: ot.cliente_nombre,
        severidad: faltaAnticipo ? 'danger' : 'warning',
        etiquetaEstado: faltaAnticipo ? 'Sin 50% Anticipo' : ot.estado,
        recordatoriosMin: recordatorios,
      };
    });
}

export function evaluateBodegaStockAlerts(
  productosStock: ProductoStock[] = [],
  resinas: Resina[] = [],
  filamentos: Filamento[] = [],
  insumos: Insumo[] = [],
  solicitudesInsumos: SolicitudInsumo[] = [],
  settings: GoogleCalendarAlertSettings = DEFAULT_SETTINGS,
  nowDate: Date = new Date()
): OperationalAlertCandidate[] {
  const todayYmd = toBogotaYmd(nowDate);
  const recordatorios = [
    settings.recordatorio_dia_antes_min ?? 1440,
    settings.recordatorio_mismo_dia_min ?? 30,
  ];
  const items: OperationalAlertCandidate[] = [];

  for (const p of productosStock) {
    const actual = p.stock_actual || 0;
    const min = p.stock_minimo ?? 2;
    if (actual <= min) {
      items.push({
        alertKey: `alert:bodega:producto:${p.id}`,
        modulo: 'bodega',
        tipoEvento: 'alerta_stock',
        entidadTipo: 'producto_stock',
        entidadId: p.id,
        titulo: `Stock ${actual <= 0 ? 'AGOTADO' : 'Crítico'}: ${p.nombre} (${actual} und)`,
        descripcion: `Categoría: ${p.categoria} • Stock actual: ${actual} und • Mínimo recomendado: ${min} und`,
        fechaReferencia: todayYmd,
        horaAm: settings.hora_alerta_am || '09:00',
        responsable: 'Todos',
        severidad: actual <= 0 ? 'danger' : 'warning',
        etiquetaEstado: actual <= 0 ? 'Agotado (0)' : `Quedan ${actual}`,
        recordatoriosMin: recordatorios,
      });
    }
  }

  for (const r of resinas) {
    if (r.activo === false) continue;
    if ((r.peso_g || 0) <= 200) {
      items.push({
        alertKey: `alert:bodega:resina:${r.id}`,
        modulo: 'bodega',
        tipoEvento: 'alerta_stock',
        entidadTipo: 'producto_stock',
        entidadId: r.id,
        titulo: `Resina baja: ${r.marca} ${r.color} (${r.peso_g}g)`,
        descripcion: `Tipo: ${r.tipo} • Disponible: ${r.peso_g}g (umbral mínimo 200g)`,
        fechaReferencia: todayYmd,
        horaAm: settings.hora_alerta_am || '09:00',
        responsable: 'Todos',
        severidad: (r.peso_g || 0) <= 0 ? 'danger' : 'warning',
        etiquetaEstado: `${r.peso_g}g`,
        recordatoriosMin: recordatorios,
      });
    }
  }

  for (const f of filamentos) {
    if (f.activo === false) continue;
    if ((f.stock_actual_g || 0) <= 200) {
      items.push({
        alertKey: `alert:bodega:filamento:${f.id}`,
        modulo: 'bodega',
        tipoEvento: 'alerta_stock',
        entidadTipo: 'producto_stock',
        entidadId: f.id,
        titulo: `Filamento bajo: ${f.marca} ${f.tipo} ${f.color} (${f.stock_actual_g}g)`,
        descripcion: `Stock actual: ${f.stock_actual_g}g (umbral mínimo 200g)`,
        fechaReferencia: todayYmd,
        horaAm: settings.hora_alerta_am || '09:00',
        responsable: 'Todos',
        severidad: (f.stock_actual_g || 0) <= 0 ? 'danger' : 'warning',
        etiquetaEstado: `${f.stock_actual_g}g`,
        recordatoriosMin: recordatorios,
      });
    }
  }

  for (const ins of insumos) {
    if (ins.activo === false) continue;
    if (ins.stock_actual !== undefined && ins.stock_actual <= 2) {
      items.push({
        alertKey: `alert:bodega:insumo:${ins.id}`,
        modulo: 'bodega',
        tipoEvento: 'alerta_stock',
        entidadTipo: 'producto_stock',
        entidadId: ins.id,
        titulo: `Insumo crítico: ${ins.nombre} (${ins.stock_actual} ${ins.unidad_medida || 'und'})`,
        descripcion: `Categoría: ${ins.categoria} • Disponible: ${ins.stock_actual} ${ins.unidad_medida || 'und'}`,
        fechaReferencia: todayYmd,
        horaAm: settings.hora_alerta_am || '09:00',
        responsable: 'Todos',
        severidad: ins.stock_actual <= 0 ? 'danger' : 'warning',
        etiquetaEstado: `${ins.stock_actual} ${ins.unidad_medida || 'und'}`,
        recordatoriosMin: recordatorios,
      });
    }
  }

  for (const sol of solicitudesInsumos) {
    if (sol.estado === 'pendiente') {
      items.push({
        alertKey: `alert:bodega:solicitud:${sol.id}`,
        modulo: 'bodega',
        tipoEvento: 'llegada_insumo',
        entidadTipo: 'solicitud_insumo',
        entidadId: sol.id,
        titulo: `Compra S.O.S pendiente: ${sol.insumo_nombre} (${sol.cantidad} ${sol.unidad})`,
        descripcion: `Urgencia: ${sol.urgencia} • Solicitó: ${sol.solicitado_por} • Encargado: ${sol.encargado_compra}`,
        fechaReferencia: sol.fecha_estimada_llegada || todayYmd,
        horaAm: settings.hora_alerta_am || '09:00',
        responsable: sol.encargado_compra || 'Wendy',
        severidad: sol.urgencia === 'urgente' || sol.urgencia === 'taller_detenido' ? 'danger' : 'warning',
        etiquetaEstado: `S.O.S ${sol.urgencia}`,
        recordatoriosMin: recordatorios,
      });
    }
  }

  return items;
}

/**
 * Identifica qué eventos de alerta abiertos en el calendario ya fueron resueltos en la entidad origen.
 */
export function findResolvedAlertEvents(
  existingEvents: CalendarEvent[],
  state: {
    cotizaciones: Cotizacion[];
    ventasExpress: VentaExpress[];
    cuentas: CuentaCobro[];
    ordenes: OrdenTrabajo[];
    productosStock: ProductoStock[];
    resinas: Resina[];
    filamentos: Filamento[];
    insumos: Insumo[];
    solicitudesInsumos: SolicitudInsumo[];
  }
): CalendarEvent[] {
  return existingEvents.filter(ev => {
    if (!ev.alert_key) return false;
    if (ev.estado === 'completado' || ev.estado === 'cancelado') return false;

    const key = ev.alert_key;

    if (key.startsWith('alert:ventas:cot:')) {
      const id = key.replace('alert:ventas:cot:', '');
      const cot = state.cotizaciones.find(c => c.id === id);
      if (!cot) return true;
      if (cot.estado === 'Aceptada' || cot.estado === 'Facturada' || cot.estado === 'Rechazada') return true;
      const tieneOT = state.ordenes.some(
        ot => ot.cotizacion_id === cot.id || (cot.numero_cot && ot.cotizacion_id === cot.numero_cot)
      );
      return tieneOT;
    }

    if (key.startsWith('alert:ventas:pos:')) {
      const id = key.replace('alert:ventas:pos:', '');
      const venta = state.ventasExpress.find(v => v.id === id);
      if (!venta) return true;
      const saldo = venta.saldo_pendiente ?? Math.max(0, (venta.total || 0) - (venta.abono || 0));
      return saldo <= 0 || venta.estado_pago === 'Pagado Total';
    }

    if (key.startsWith('alert:finanzas:cc:')) {
      const id = key.replace('alert:finanzas:cc:', '');
      const cc = state.cuentas.find(c => c.id === id);
      if (!cc) return true;
      const saldo = cc.saldo_pendiente ?? Math.max(0, (cc.total || 0) - (cc.abono || 0));
      return saldo <= 0 || cc.estado_pago === 'Pagado Total';
    }

    if (key.startsWith('alert:taller:ot:')) {
      const id = key.replace('alert:taller:ot:', '');
      const ot = state.ordenes.find(o => o.id === id);
      if (!ot) return true;
      return ot.estado === 'Entregado';
    }

    if (key.startsWith('alert:bodega:producto:')) {
      const id = key.replace('alert:bodega:producto:', '');
      const prod = state.productosStock.find(p => p.id === id);
      if (!prod) return true;
      return (prod.stock_actual || 0) > (prod.stock_minimo ?? 2);
    }

    if (key.startsWith('alert:bodega:resina:')) {
      const id = key.replace('alert:bodega:resina:', '');
      const res = state.resinas.find(r => r.id === id);
      if (!res || res.activo === false) return true;
      return (res.peso_g || 0) > 200;
    }

    if (key.startsWith('alert:bodega:filamento:')) {
      const id = key.replace('alert:bodega:filamento:', '');
      const fil = state.filamentos.find(f => f.id === id);
      if (!fil || fil.activo === false) return true;
      return (fil.stock_actual_g || 0) > 200;
    }

    if (key.startsWith('alert:bodega:insumo:')) {
      const id = key.replace('alert:bodega:insumo:', '');
      const ins = state.insumos.find(i => i.id === id);
      if (!ins || ins.activo === false) return true;
      return ins.stock_actual === undefined || ins.stock_actual > 2;
    }

    if (key.startsWith('alert:bodega:solicitud:')) {
      const id = key.replace('alert:bodega:solicitud:', '');
      const sol = state.solicitudesInsumos.find(s => s.id === id);
      if (!sol) return true;
      return sol.estado === 'recibido';
    }

    return false;
  });
}

export interface DispatchAlertResult {
  event: CalendarEvent;
  googleSynced: boolean;
  googleError?: string;
  messagingSummary?: DispatchSummary;
  skippedDuplicateNotify: boolean;
}

export async function dispatchOperationalAlert(
  candidate: OperationalAlertCandidate,
  context: {
    existingEvents: CalendarEvent[];
    usuarios?: UsuarioTaller[];
    config?: ConfiguracionTaller | null;
    activeOperator?: string;
    activeOperatorId?: string;
    googleConnected?: boolean;
    forceNotify?: boolean;
  }
): Promise<DispatchAlertResult> {
  const existing = context.existingEvents.find(ev => ev.alert_key === candidate.alertKey);
  const contacts = getTeamContacts(context.usuarios);
  const invitados: InvitadoCalendario[] = contacts
    .filter(c => c.correo)
    .map(c => ({
      email: c.correo,
      nombre: c.nombreCorto,
      userId: c.id,
      responseStatus: 'accepted',
    }));

  const schedule = computeAlertScheduleAM(
    candidate.fechaReferencia,
    candidate.horaAm,
    new Date(),
    candidate.recordatoriosMin
  );

  const eventId =
    existing?.id ||
    (typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  let eventObj: CalendarEvent = {
    ...(existing || {}),
    id: eventId,
    titulo: candidate.titulo,
    descripcion: candidate.descripcion,
    fecha_inicio: existing?.fecha_inicio && existing.estado === 'pendiente' ? existing.fecha_inicio : schedule.fecha_inicio,
    fecha_fin: existing?.fecha_fin && existing.estado === 'pendiente' ? existing.fecha_fin : schedule.fecha_fin,
    hora: schedule.hora,
    todo_el_dia: false,
    tipo_evento: candidate.tipoEvento,
    color: candidate.severidad === 'danger' ? '#ef4444' : '#f59e0b',
    monto: candidate.monto,
    cliente_nombre: candidate.clienteNombre,
    responsable: candidate.responsable || 'Todos',
    estado: 'pendiente',
    entidad_origen_tipo: candidate.entidadTipo,
    entidad_origen_id: candidate.entidadId,
    modulo_origen: candidate.modulo,
    invitados,
    recordatorios_min: schedule.recordatorios_min,
    creado_por_id: existing?.creado_por_id || context.activeOperatorId,
    creado_por_nombre: existing?.creado_por_nombre || context.activeOperator || 'Sistema WJGEEKS',
    alert_key: candidate.alertKey,
    sync_status: existing?.sync_status || 'pending',
    updated_at: new Date().toISOString(),
    created_at: existing?.created_at || new Date().toISOString(),
  };

  // 1. Guardar en Supabase / local primero
  await CloudSyncService.saveCalendarEvent(eventObj);

  // 2. Sincronizar con Google Calendar si está conectado
  let googleSynced = false;
  let googleError: string | undefined;
  if (context.googleConnected) {
    const gRes = eventObj.google_event_id
      ? await GoogleCalendarService.updateEvent(eventObj.google_event_id, eventObj, { localEventId: eventObj.id })
      : await GoogleCalendarService.createEvent(eventObj, eventObj.id);

    if (gRes.success) {
      googleSynced = true;
      eventObj = {
        ...eventObj,
        google_event_id: gRes.google_event_id || eventObj.google_event_id,
        google_calendar_id: gRes.google_calendar_id || eventObj.google_calendar_id,
        google_html_link: gRes.google_html_link || eventObj.google_html_link,
        meet_link: gRes.meet_link || eventObj.meet_link,
        sync_status: 'synced',
        sync_error: undefined,
        last_synced_at: gRes.last_synced_at || new Date().toISOString(),
        es_evento_google: true,
      };
      await CloudSyncService.saveCalendarEvent(eventObj);
    } else {
      googleError = gRes.error;
      eventObj = {
        ...eventObj,
        sync_status: 'error',
        sync_error: gRes.error,
      };
      await CloudSyncService.saveCalendarEvent(eventObj);
    }
  }

  // 3. Despacho idempotente por WhatsApp + Correo verificado (ventana anti-spam 18h salvo forceNotify)
  const lastNotifiedMs = Math.max(
    eventObj.notificado_whatsapp_at ? new Date(eventObj.notificado_whatsapp_at).getTime() : 0,
    eventObj.notificado_email_at ? new Date(eventObj.notificado_email_at).getTime() : 0
  );
  const recentlyNotified = !context.forceNotify && lastNotifiedMs > 0 && Date.now() - lastNotifiedMs < 18 * 3600_000;

  let messagingSummary: DispatchSummary | undefined;
  if (!recentlyNotified) {
    const groupTarget = resolveGroupDestination('general', context.config);
    const waTargets = groupTarget?.jid
      ? [{
          type: 'group' as const,
          label: groupTarget.nombre || groupTarget.etiqueta || 'Grupo WJGEEKS',
          whatsappTarget: groupTarget.jid,
          groupChannel: 'general' as const,
        }]
      : contacts.map(c => ({
          type: 'individual' as const,
          label: c.nombreCorto,
          whatsappTarget: c.telefonoE164,
          correo: c.correo,
        }));
    const emailTargets = contacts
      .filter(c => c.correo)
      .map(c => ({ correo: c.correo, nombre: c.nombreCorto }));

    const waTextFallback = [
      `🚨 *ALERTA ${candidate.modulo.toUpperCase()} — WJGEEKS 3D*`,
      `📌 *${candidate.titulo}*`,
      `📝 ${candidate.descripcion}`,
      `🗓️ *Recordatorio Google Calendar:* ${eventObj.fecha_inicio.slice(0, 10)} ${schedule.hora} AM (aviso 1 día antes y 30 min antes)`,
      eventObj.google_html_link ? `🔗 *Ver en Google Calendar:* ${eventObj.google_html_link}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const tplAlerta = getTemplateByKey('alerta_operativa');
    const renderedAlerta = tplAlerta
      ? renderPlantilla(tplAlerta, {
          modulo_alerta: candidate.modulo.toUpperCase(),
          alerta_titulo: candidate.titulo,
          alerta_descripcion: candidate.descripcion,
          fecha_hora_evento: `${eventObj.fecha_inicio.slice(0, 10)} ${schedule.hora}`,
          google_calendar_link: eventObj.google_html_link || '',
          calendar_link_linea: eventObj.google_html_link ? `🔗 *Ver en Google Calendar:* ${eventObj.google_html_link}` : '',
          link_rastreo: eventObj.google_html_link || '',
          numero_doc: candidate.entidadId || candidate.alertKey,
          asignado_a: 'Todo el equipo',
          fecha: `${eventObj.fecha_inicio.slice(0, 10)} ${schedule.hora} AM`,
        })
      : null;

    messagingSummary = await MessagingHubService.dispatch({
      context: 'general',
      entidadTipo: candidate.entidadTipo,
      entidadId: candidate.entidadId,
      whatsappEnabled: true,
      emailEnabled: true,
      whatsappTargets: waTargets,
      emailTargets,
      whatsappText: renderedAlerta?.whatsappText || waTextFallback,
      emailSubject: renderedAlerta?.emailSubject || `🚨 Alerta ${candidate.modulo.toUpperCase()}: ${candidate.titulo}`,
      emailType: renderedAlerta?.emailType || 'alerta_equipo',
      emailBadge: renderedAlerta?.emailBadge,
      emailTitle: renderedAlerta?.emailTitle,
      emailBody: renderedAlerta?.emailBody,
      emailCtaLabel: renderedAlerta?.emailCtaLabel,
      accentTone: renderedAlerta?.accentTone,
      templateKey: 'alerta_operativa',
      emailData: {
        ...(renderedAlerta?.emailData || {}),
        titulo: candidate.titulo,
        asignado_a: 'Todo el equipo',
        fecha: `${eventObj.fecha_inicio.slice(0, 10)} ${schedule.hora} AM`,
        descripcion: candidate.descripcion,
      },
      trackingUrl: eventObj.google_html_link,
      tallerConfig: context.config,
      usuarios: context.usuarios,
      allowWakeUpRetry: true,
    });

    const nowIso = new Date().toISOString();
    eventObj = {
      ...eventObj,
      notificado_whatsapp_at: messagingSummary.whatsappOkCount > 0 ? nowIso : eventObj.notificado_whatsapp_at,
      notificado_email_at: messagingSummary.emailOkCount > 0 ? nowIso : eventObj.notificado_email_at,
    };
    await CloudSyncService.saveCalendarEvent(eventObj);
  }

  return {
    event: eventObj,
    googleSynced,
    googleError,
    messagingSummary,
    skippedDuplicateNotify: recentlyNotified,
  };
}

export async function reconcileResolvedOperationalAlerts(context: {
  existingEvents: CalendarEvent[];
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  cuentas: CuentaCobro[];
  ordenes: OrdenTrabajo[];
  productosStock: ProductoStock[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  solicitudesInsumos: SolicitudInsumo[];
  googleConnected?: boolean;
}): Promise<CalendarEvent[]> {
  const toResolve = findResolvedAlertEvents(context.existingEvents, context);
  if (toResolve.length === 0) return context.existingEvents;

  const resolvedIds = new Set(toResolve.map(e => e.id));
  const nowIso = new Date().toISOString();

  const updatedList = context.existingEvents.map(ev => {
    if (!resolvedIds.has(ev.id)) return ev;
    return {
      ...ev,
      titulo: ev.titulo.startsWith('[RESUELTO') ? ev.titulo : `[RESUELTO ✅] ${ev.titulo}`,
      estado: 'completado' as const,
      resuelto_at: nowIso,
      updated_at: nowIso,
    };
  });

  StorageService.saveCalendarEvents(updatedList);

  await Promise.allSettled(
    toResolve.map(async ev => {
      const updatedEv: CalendarEvent = {
        ...ev,
        titulo: ev.titulo.startsWith('[RESUELTO') ? ev.titulo : `[RESUELTO ✅] ${ev.titulo}`,
        estado: 'completado',
        resuelto_at: nowIso,
        updated_at: nowIso,
      };
      await CloudSyncService.saveCalendarEvent(updatedEv);
      if (context.googleConnected && ev.google_event_id) {
        await GoogleCalendarService.resolveEvent(ev.google_event_id, updatedEv);
      }
    })
  );

  return updatedList;
}
