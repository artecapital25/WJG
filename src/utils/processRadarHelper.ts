import type {
  ConfiguracionTaller,
  Cotizacion,
  OrdenTrabajo
} from '../types';
import type { VentaExpress } from '../types/pos';
import {
  DEFAULT_WORKSHOP_OPERATOR,
  normalizeOwnerName,
  resolveSaleOwnerForOT
} from './salesOwnership';

export const STALE_DAYS_THRESHOLD = 3;

export type RadarSemaforoNivel = 'critico' | 'atencion' | 'en_flujo' | 'listo';

export interface RadarSemaforoInfo {
  nivel: RadarSemaforoNivel;
  emoji: string;
  label: string;
  color: string;
  bg: string;
  border: string;
}

export interface RadarCotizacionItem {
  cotizacion: Cotizacion;
  numero_cot: string;
  cliente_nombre: string;
  estado: string;
  total: number;
  responsable: string;
  diasSinActividad: number;
  estancada: boolean;
  semaforo: RadarSemaforoInfo;
}

export interface RadarPosItem {
  venta: VentaExpress;
  numero_venta: string;
  cliente_nombre: string;
  nombre_producto: string;
  saldo_pendiente: number;
  es_fiado: boolean;
  fecha_prometida_pago?: string;
  pendientes_taller: number;
  entregadas: number;
  total_unidades: number;
  responsable: string;
  diasSinActividad: number;
  estancada: boolean;
  semaforo: RadarSemaforoInfo;
}

export interface RadarOrdenItem {
  ot: OrdenTrabajo;
  numero_ot: string;
  cliente_nombre: string;
  item_nombre: string;
  cantidad: number;
  estado: string;
  stl_estado: string;
  vendedorResponsable: string;
  operador: string;
  diasSinActividad: number;
  estancada: boolean;
  semaforo: RadarSemaforoInfo;
}

export type EquipoResponsableKey = 'Germán' | 'Wendy' | 'Juan' | 'Sin asignar';

export interface RadarResponsableSummary {
  nombre: EquipoResponsableKey;
  cotizacionesTotal: number;
  cotizacionesEstancadas: number;
  cotizaciones: RadarCotizacionItem[];
  posTotal: number;
  posEstancadas: number;
  pos: RadarPosItem[];
  otsTotal: number;
  otsEstancadas: number;
  ordenes: RadarOrdenItem[];
  requierenTrabajo: Array<{
    tipo: 'cotizacion' | 'pos' | 'ot';
    codigo: string;
    titulo: string;
    cliente: string;
    diasSinActividad: number;
    estancado: boolean;
    motivo: string;
  }>;
}

export interface ProcessRadarSnapshot {
  fechaBogota: string;
  cotizacionesActivas: RadarCotizacionItem[];
  cotizacionesEstancadas: RadarCotizacionItem[];
  posActivas: RadarPosItem[];
  posEstancadas: RadarPosItem[];
  ordenesActivas: RadarOrdenItem[];
  ordenesEstancadas: RadarOrdenItem[];
  colaImpresion: RadarOrdenItem[];
  modeladoPendiente: RadarOrdenItem[];
  acabadosCalidad: RadarOrdenItem[];
  listasEntrega: RadarOrdenItem[];
  porResponsable: Record<EquipoResponsableKey, RadarResponsableSummary>;
}

/**
 * Formatea un Date como YYYY-MM-DD en zona horaria Colombia (America/Bogota).
 */
export function getBogotaDateString(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  } catch {
    const bogotaMs = date.getTime() - 5 * 60 * 60 * 1000;
    return new Date(bogotaMs).toISOString().slice(0, 10);
  }
}

function extractBogotaDayKey(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    const prefix = trimmed.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : null;
  }
  return getBogotaDateString(parsed);
}

/**
 * Calcula días calendario transcurridos en zona Colombia desde última actividad o fecha respaldo.
 */
export function calcularDiasSinActividad(
  ultimaActividadIso?: string | null,
  fallbackDate?: string | null,
  now: Date = new Date()
): number {
  const refKey = extractBogotaDayKey(ultimaActividadIso) || extractBogotaDayKey(fallbackDate);
  if (!refKey) return 0;

  const todayKey = getBogotaDateString(now);
  const [ry, rm, rd] = refKey.split('-').map(Number);
  const [ty, tm, td] = todayKey.split('-').map(Number);
  if (!ry || !rm || !rd || !ty || !tm || !td) return 0;

  const refUtc = Date.UTC(ry, rm - 1, rd);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const diffDays = Math.floor((todayUtc - refUtc) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Resuelve el semáforo visual unificado para Kanban, Radar y Reportes.
 */
export function resolveRadarSemaforo(
  diasSinActividad: number,
  opts?: { listoEntrega?: boolean; requiereDiseno?: boolean }
): RadarSemaforoInfo {
  if (opts?.listoEntrega) {
    return {
      nivel: 'listo',
      emoji: '🔵',
      label: 'Listo entrega',
      color: 'var(--wjg-tone-info-text)',
      bg: 'var(--wjg-tone-info-bg)',
      border: 'var(--wjg-tone-info-border)'
    };
  }

  if (diasSinActividad >= STALE_DAYS_THRESHOLD) {
    return {
      nivel: 'critico',
      emoji: '🔴',
      label: `${diasSinActividad}d sin mov.`,
      color: 'var(--wjg-tone-danger-text)',
      bg: 'var(--wjg-tone-danger-bg)',
      border: 'var(--wjg-tone-danger-border)'
    };
  }

  if (diasSinActividad >= 2 || opts?.requiereDiseno) {
    return {
      nivel: 'atencion',
      emoji: '🟡',
      label: opts?.requiereDiseno ? `Diseño (${diasSinActividad}d)` : `${diasSinActividad}d`,
      color: 'var(--wjg-tone-warning-text)',
      bg: 'var(--wjg-tone-warning-bg)',
      border: 'var(--wjg-tone-warning-border)'
    };
  }

  return {
    nivel: 'en_flujo',
    emoji: '🟢',
    label: diasSinActividad === 0 ? 'Hoy' : '1d',
    color: 'var(--wjg-tone-success-text)',
    bg: 'var(--wjg-tone-success-bg)',
    border: 'var(--wjg-tone-success-border)'
  };
}

function toResponsableKey(raw?: string | null): EquipoResponsableKey {
  const norm = normalizeOwnerName(raw);
  if (norm === 'Germán' || norm === 'Wendy' || norm === 'Juan') return norm;
  return 'Sin asignar';
}

function createEmptyResponsableSummary(nombre: EquipoResponsableKey): RadarResponsableSummary {
  return {
    nombre,
    cotizacionesTotal: 0,
    cotizacionesEstancadas: 0,
    cotizaciones: [],
    posTotal: 0,
    posEstancadas: 0,
    pos: [],
    otsTotal: 0,
    otsEstancadas: 0,
    ordenes: [],
    requierenTrabajo: []
  };
}

/**
 * Construye la instantánea completa del Radar Operativo de WJGEEKS 3D PRO.
 */
export function buildProcessRadarSnapshot(params: {
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  now?: Date;
}): ProcessRadarSnapshot {
  const now = params.now || new Date();
  const fechaBogota = getBogotaDateString(now);
  const cotizaciones = params.cotizaciones || [];
  const ventasExpress = params.ventasExpress || [];
  const ordenes = params.ordenes || [];

  const cotizacionesActivas: RadarCotizacionItem[] = cotizaciones
    .filter(c => {
      const est = String(c.estado || 'Borrador').trim();
      return est === 'Borrador' || est === 'Enviada';
    })
    .map(c => {
      const diasSinActividad = calcularDiasSinActividad(c.ultima_actividad_at, c.fecha, now);
      const estancada = diasSinActividad >= STALE_DAYS_THRESHOLD;
      return {
        cotizacion: c,
        numero_cot: c.numero_cot,
        cliente_nombre: c.cliente?.nombre || 'Cliente sin nombre',
        estado: c.estado || 'Borrador',
        total: Number(c.total) || 0,
        responsable: toResponsableKey(c.vendedor),
        diasSinActividad,
        estancada,
        semaforo: resolveRadarSemaforo(diasSinActividad)
      };
    })
    .sort((a, b) => b.diasSinActividad - a.diasSinActividad);

  const posActivas: RadarPosItem[] = ventasExpress
    .filter(v => {
      const pendienteEntrega =
        v.estado_entrega === 'parcial' ||
        v.estado_entrega === 'no_entregado' ||
        (v.cantidad_pendiente_total || 0) > 0;
      return (Number(v.saldo_pendiente) || 0) > 0 || pendienteEntrega;
    })
    .map(v => {
      const diasSinActividad = calcularDiasSinActividad(v.ultima_actividad_at, v.fecha_venta, now);
      const estancada = diasSinActividad >= STALE_DAYS_THRESHOLD;
      const totalUnid = (v.cantidad_entregada_total || 0) + (v.cantidad_pendiente_total || 0) || v.cantidad_vendida || 1;
      const pend = v.cantidad_pendiente_total || (v.estado_entrega === 'no_entregado' ? totalUnid : 0);
      const entr = v.cantidad_entregada_total ?? Math.max(0, totalUnid - pend);
      const esFiado = Boolean(v.es_fiado || v.estado_pago === 'Fiado / Crédito') && (Number(v.saldo_pendiente) || 0) > 0;
      return {
        venta: v,
        numero_venta: v.numero_venta,
        cliente_nombre: v.cliente_nombre || 'Cliente POS',
        nombre_producto: v.nombre_producto,
        saldo_pendiente: Number(v.saldo_pendiente) || 0,
        es_fiado: esFiado,
        fecha_prometida_pago: v.fecha_prometida_pago,
        pendientes_taller: pend,
        entregadas: entr,
        total_unidades: totalUnid,
        responsable: toResponsableKey(v.creado_por),
        diasSinActividad,
        estancada,
        semaforo: resolveRadarSemaforo(diasSinActividad)
      };
    })
    .sort((a, b) => b.diasSinActividad - a.diasSinActividad);

  const ordenesActivas: RadarOrdenItem[] = ordenes
    .filter(o => o.estado !== 'Entregado' && String(o.estado) !== 'Cancelado')
    .map(o => {
      const diasSinActividad = calcularDiasSinActividad(o.ultima_actividad_at, o.fecha_creacion, now);
      const estancada = diasSinActividad >= STALE_DAYS_THRESHOLD;
      const stlEstado = o.stl_estado || 'Modelado Pendiente';
      const ownerResolved = resolveSaleOwnerForOT(o, cotizaciones, ventasExpress);
      return {
        ot: o,
        numero_ot: o.numero_ot,
        cliente_nombre: o.cliente_nombre || 'Cliente',
        item_nombre: o.item_nombre,
        cantidad: Math.max(1, Number(o.cantidad) || 1),
        estado: o.estado,
        stl_estado: stlEstado,
        vendedorResponsable: toResponsableKey(ownerResolved),
        operador: normalizeOwnerName(o.operador_asignado) || DEFAULT_WORKSHOP_OPERATOR,
        diasSinActividad,
        estancada,
        semaforo: resolveRadarSemaforo(diasSinActividad, {
          listoEntrega: o.estado === 'Listo para Entrega',
          requiereDiseno: stlEstado === 'Modelado Pendiente'
        })
      };
    })
    .sort((a, b) => b.diasSinActividad - a.diasSinActividad);

  const cotizacionesEstancadas = cotizacionesActivas.filter(c => c.estancada);
  const posEstancadas = posActivas.filter(p => p.estancada);
  const ordenesEstancadas = ordenesActivas.filter(o => o.estancada);

  const modeladoPendiente = ordenesActivas.filter(o => o.stl_estado === 'Modelado Pendiente');
  const colaImpresion = ordenesActivas.filter(
    o =>
      (o.estado === 'En Cola' || o.estado === 'Imprimiendo') &&
      o.stl_estado !== 'Modelado Pendiente'
  );
  const acabadosCalidad = ordenesActivas.filter(
    o => o.estado === 'Curado' || o.estado === 'Lavado y Curado' || o.estado === 'Pintura y Armado' || o.estado === 'Control de Calidad'
  );
  const listasEntrega = ordenesActivas.filter(o => o.estado === 'Listo para Entrega');

  const porResponsable: Record<EquipoResponsableKey, RadarResponsableSummary> = {
    Germán: createEmptyResponsableSummary('Germán'),
    Wendy: createEmptyResponsableSummary('Wendy'),
    Juan: createEmptyResponsableSummary('Juan'),
    'Sin asignar': createEmptyResponsableSummary('Sin asignar')
  };

  cotizacionesActivas.forEach(item => {
    const key = toResponsableKey(item.responsable);
    const bucket = porResponsable[key];
    bucket.cotizaciones.push(item);
    bucket.cotizacionesTotal += 1;
    if (item.estancada) bucket.cotizacionesEstancadas += 1;
    bucket.requierenTrabajo.push({
      tipo: 'cotizacion',
      codigo: item.numero_cot,
      titulo: `Cotización ${item.estado}`,
      cliente: item.cliente_nombre,
      diasSinActividad: item.diasSinActividad,
      estancado: item.estancada,
      motivo: item.estancada ? `Huérfana >3d (${item.diasSinActividad}d)` : `Seguimiento (${item.diasSinActividad}d)`
    });
  });

  posActivas.forEach(item => {
    const key = toResponsableKey(item.responsable);
    const bucket = porResponsable[key];
    bucket.pos.push(item);
    bucket.posTotal += 1;
    if (item.estancada) bucket.posEstancadas += 1;
    const motivoParts: string[] = [];
    if (item.pendientes_taller > 0) motivoParts.push(`${item.pendientes_taller} und. en taller`);
    if (item.saldo_pendiente > 0) {
      motivoParts.push(
        item.es_fiado
          ? `Fiado $${item.saldo_pendiente.toLocaleString('es-CO')}`
          : `Saldo $${item.saldo_pendiente.toLocaleString('es-CO')}`
      );
    }
    bucket.requierenTrabajo.push({
      tipo: 'pos',
      codigo: item.numero_venta,
      titulo: item.nombre_producto,
      cliente: item.cliente_nombre,
      diasSinActividad: item.diasSinActividad,
      estancado: item.estancada,
      motivo: motivoParts.join(' • ') || 'Seguimiento POS'
    });
  });

  ordenesActivas.forEach(item => {
    const assignedTargets = new Set<EquipoResponsableKey>();
    // Juan recibe operativamente toda la cola activa de taller
    assignedTargets.add('Juan');
    // Germán atiende todo lo que esté en Modelado Pendiente o Control de Calidad + sus propias ventas
    if (item.stl_estado === 'Modelado Pendiente' || item.estado === 'Control de Calidad') {
      assignedTargets.add('Germán');
    }
    // Wendy recibe alertas cuando está en Pintura y Armado o es su venta
    if (item.estado === 'Pintura y Armado') {
      assignedTargets.add('Wendy');
    }
    const vendorKey = toResponsableKey(item.vendedorResponsable);
    assignedTargets.add(vendorKey);

    assignedTargets.forEach(key => {
      const bucket = porResponsable[key];
      bucket.ordenes.push(item);
      bucket.otsTotal += 1;
      if (item.estancada) bucket.otsEstancadas += 1;
      bucket.requierenTrabajo.push({
        tipo: 'ot',
        codigo: item.numero_ot,
        titulo: `${item.item_nombre} (x${item.cantidad})`,
        cliente: item.cliente_nombre,
        diasSinActividad: item.diasSinActividad,
        estancado: item.estancada,
        motivo: `${item.estado} • ${item.stl_estado}`
      });
    });
  });

  return {
    fechaBogota,
    cotizacionesActivas,
    cotizacionesEstancadas,
    posActivas,
    posEstancadas,
    ordenesActivas,
    ordenesEstancadas,
    colaImpresion,
    modeladoPendiente,
    acabadosCalidad,
    listasEntrega,
    porResponsable
  };
}

function formatListaCorta<T>(items: T[], max: number, formatter: (item: T) => string): string {
  if (items.length === 0) return '• Ninguno pendiente 🎉';
  const lines = items.slice(0, max).map(formatter);
  if (items.length > max) {
    lines.push(`• ... y ${items.length - max} más en plataforma`);
  }
  return lines.join('\n');
}

/**
 * Construye el reporte individual de las 7:00 AM para Germán, Wendy o Juan.
 */
export function buildPersonalBriefingMessage(
  memberName: 'Germán' | 'Wendy' | 'Juan',
  snapshot: ProcessRadarSnapshot,
  config?: ConfiguracionTaller | null
): string {
  const resumen = snapshot.porResponsable[memberName];
  const breB = config?.bre_b || '0090778625';

  const bloqueComercial =
    `📊 *Tu Cartera Comercial Asignada:*\n` +
    `• Cotizaciones activas: *${resumen.cotizacionesTotal}* (${resumen.cotizacionesEstancadas} con >${STALE_DAYS_THRESHOLD} días sin mov.)\n` +
    `• Ventas POS activas: *${resumen.posTotal}* (${resumen.posEstancadas} con >${STALE_DAYS_THRESHOLD} días sin mov.)\n` +
    `• OTs vinculadas / asignadas: *${resumen.otsTotal}* (${resumen.otsEstancadas} estancadas >${STALE_DAYS_THRESHOLD}d)\n`;

  const estancadosPropios = [
    ...resumen.cotizaciones.filter(c => c.estancada).map(c => ({
      codigo: c.numero_cot,
      texto: `${c.cliente_nombre} — ${c.estado} (*${c.diasSinActividad}d*)`
    })),
    ...resumen.pos.filter(p => p.estancada).map(p => ({
      codigo: p.numero_venta,
      texto: `${p.cliente_nombre} — ${p.nombre_producto} (*${p.diasSinActividad}d*)`
    }))
  ];

  const bloqueHuerfanos =
    estancadosPropios.length > 0
      ? `\n🔴 *Alerta >${STALE_DAYS_THRESHOLD} días sin actividad (Requieren gestión hoy):*\n` +
        formatListaCorta(estancadosPropios, 6, it => `• *${it.codigo}:* ${it.texto}`) +
        '\n'
      : `\n🟢 *Sin cotizaciones ni POS huérfanos >${STALE_DAYS_THRESHOLD} días a tu cargo.*\n`;

  let bloqueOperativo = '';
  if (memberName === 'Juan') {
    bloqueOperativo =
      `\n🖨️ *TU COLA DE IMPRESIÓN HOY (${snapshot.colaImpresion.length} lista(s) para imprimir/en curso):*\n` +
      formatListaCorta(
        snapshot.colaImpresion,
        8,
        o => `• ${o.semaforo.emoji} *${o.numero_ot}* (${o.item_nombre} x${o.cantidad}) — ${o.estado} (${o.diasSinActividad}d)`
      ) +
      (snapshot.modeladoPendiente.length > 0
        ? `\n\n⏳ *En espera de diseño por Germán (${snapshot.modeladoPendiente.length}):*\n` +
          formatListaCorta(snapshot.modeladoPendiente, 4, o => `• *${o.numero_ot}* — ${o.item_nombre} (${o.diasSinActividad}d)`)
        : '');
  } else if (memberName === 'Germán') {
    const calidad = snapshot.ordenesActivas.filter(o => o.estado === 'Control de Calidad');
    bloqueOperativo =
      `\n🎨 *DISEÑOS / MODELADOS PENDIENTES PARA TI (${snapshot.modeladoPendiente.length}):*\n` +
      formatListaCorta(
        snapshot.modeladoPendiente,
        6,
        o => `• ${o.semaforo.emoji} *${o.numero_ot}* — ${o.item_nombre} (${o.cliente_nombre}, ${o.diasSinActividad}d)`
      ) +
      `\n\n🔍 *Control de Calidad por aprobar (${calidad.length}):*\n` +
      formatListaCorta(calidad, 4, o => `• *${o.numero_ot}* — ${o.item_nombre}`);
  } else {
    const pintura = snapshot.ordenesActivas.filter(o => o.estado === 'Pintura y Armado');
    bloqueOperativo =
      `\n🎨 *PIEZAS EN PINTURA Y ARMADO (${pintura.length}):*\n` +
      formatListaCorta(
        pintura,
        6,
        o => `• ${o.semaforo.emoji} *${o.numero_ot}* — ${o.item_nombre} (${o.cliente_nombre}, ${o.diasSinActividad}d)`
      ) +
      `\n\n💰 *Tus POS con saldo / Fiado (${resumen.pos.length}):*\n` +
      formatListaCorta(
        resumen.pos,
        5,
        p =>
          `• *${p.numero_venta}* (${p.cliente_nombre}): $${p.saldo_pendiente.toLocaleString('es-CO')}` +
          (p.es_fiado && p.fecha_prometida_pago ? ` [Fiado paga ${p.fecha_prometida_pago}]` : '')
      );
  }

  return (
    `🌅 *BUENOS DÍAS ${memberName.toUpperCase()} — WJGEEKS 3D PRO (7:00 AM)*\n` +
    `📅 *Fecha:* ${snapshot.fechaBogota}\n` +
    `─────────────────────────\n` +
    bloqueComercial +
    bloqueHuerfanos +
    bloqueOperativo +
    `\n\n📲 *Llave Bre-B oficial:* ${breB}\n` +
    `✨ _Revisa la pestaña Radar & Cola en Taller para mantener el flujo al día._ 🚀`
  );
}

/**
 * Resumen gerencial para el grupo General de la empresa.
 */
export function buildGroupGeneralBriefingMessage(
  snapshot: ProcessRadarSnapshot,
  config?: ConfiguracionTaller | null
): string {
  const carteraPorCobrarPos = snapshot.posActivas.reduce((acc, p) => acc + p.saldo_pendiente, 0);
  const fiadosActivos = snapshot.posActivas.filter(p => p.es_fiado);

  return (
    `🌅 *WJGEEKS 3D PRO — RADAR GERENCIAL DIARIO (7:00 AM)*\n` +
    `📅 *Fecha:* ${snapshot.fechaBogota} | 🏭 *Línea:* +57 320 2796115\n` +
    `─────────────────────────\n\n` +
    `1️⃣ 🚨 *PROCESOS ESTANCADOS (> ${STALE_DAYS_THRESHOLD} DÍAS SIN ACTIVIDAD):*\n` +
    `• 🔴 Cotizaciones huérfanas: *${snapshot.cotizacionesEstancadas.length}* (de ${snapshot.cotizacionesActivas.length} activas)\n` +
    `• 🔴 Ventas POS sin movimiento: *${snapshot.posEstancadas.length}* (de ${snapshot.posActivas.length} activas)\n` +
    `• 🔴 OTs detenidas en Taller: *${snapshot.ordenesEstancadas.length}* (de ${snapshot.ordenesActivas.length} activas)\n\n` +
    `2️⃣ 👥 *CARGA POR INTEGRANTE:*\n` +
    `• *Germán:* ${snapshot.porResponsable.Germán.cotizacionesTotal} cot (${snapshot.porResponsable.Germán.cotizacionesEstancadas} >3d) | ${snapshot.porResponsable.Germán.posTotal} POS | ${snapshot.modeladoPendiente.length} modelados\n` +
    `• *Wendy:* ${snapshot.porResponsable.Wendy.cotizacionesTotal} cot (${snapshot.porResponsable.Wendy.cotizacionesEstancadas} >3d) | ${snapshot.porResponsable.Wendy.posTotal} POS (${snapshot.porResponsable.Wendy.posEstancadas} >3d)\n` +
    `• *Juan (Taller):* ${snapshot.colaImpresion.length} en cola impresión | ${snapshot.ordenesEstancadas.length} OTs >3d\n` +
    (snapshot.porResponsable['Sin asignar'].cotizacionesTotal + snapshot.porResponsable['Sin asignar'].posTotal > 0
      ? `• ⚠️ *Sin asignar (Histórico):* ${snapshot.porResponsable['Sin asignar'].cotizacionesTotal} cot + ${snapshot.porResponsable['Sin asignar'].posTotal} POS\n`
      : '') +
    `\n3️⃣ 💰 *POS, ENTREGAS PARCIALES Y FIADOS:*\n` +
    `• Saldo pendiente POS: *$${carteraPorCobrarPos.toLocaleString('es-CO')} COP*\n` +
    `• Créditos / Fiados vigentes: *${fiadosActivos.length}*\n` +
    `📲 *Bre-B:* ${config?.bre_b || '0090778625'}\n\n` +
    `✨ _Consulta el detalle por colores 🔴🟡🟢🔵 en el Kanban Radar de la app._ 🚀`
  );
}

/**
 * Resumen de planta para el grupo Taller y Producción.
 */
export function buildGroupTallerBriefingMessage(snapshot: ProcessRadarSnapshot): string {
  return (
    `🖨️ *WJGEEKS 3D — COLA DE PRODUCCIÓN TALLER (7:00 AM)*\n` +
    `📅 *Fecha:* ${snapshot.fechaBogota} | 🛠️ *Responsable Planta:* Juan\n` +
    `─────────────────────────\n\n` +
    `🖨️ *LISTAS PARA IMPRIMIR / IMPRIMIENDO (${snapshot.colaImpresion.length}):*\n` +
    formatListaCorta(
      snapshot.colaImpresion,
      8,
      o => `• ${o.semaforo.emoji} *${o.numero_ot}* — ${o.item_nombre} (x${o.cantidad}) [${o.estado} • ${o.diasSinActividad}d]`
    ) +
    `\n\n🎨 *MODELADO 3D PENDIENTE — GERMÁN (${snapshot.modeladoPendiente.length}):*\n` +
    formatListaCorta(
      snapshot.modeladoPendiente,
      5,
      o => `• ${o.semaforo.emoji} *${o.numero_ot}* — ${o.item_nombre} (${o.diasSinActividad}d)`
    ) +
    `\n\n🧪 *ACABADOS, PINTURA Y CALIDAD (${snapshot.acabadosCalidad.length}):*\n` +
    formatListaCorta(
      snapshot.acabadosCalidad,
      5,
      o => `• *${o.numero_ot}* — ${o.item_nombre} (${o.estado})`
    ) +
    (snapshot.listasEntrega.length > 0
      ? `\n\n🔵 *LISTAS PARA ENTREGA AL CLIENTE (${snapshot.listasEntrega.length}):*\n` +
        formatListaCorta(snapshot.listasEntrega, 4, o => `• *${o.numero_ot}* — ${o.cliente_nombre} (${o.item_nombre})`)
      : '') +
    `\n\n🔴 *OTs >${STALE_DAYS_THRESHOLD} días sin movimiento:* *${snapshot.ordenesEstancadas.length}*\n` +
    `🚀 _¡Arrancamos producción con toda!_`
  );
}
