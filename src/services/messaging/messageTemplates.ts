import { SolicitudInsumo, TareaEquipo } from '../../types';
import { EmailTipo } from './messagingTypes';
import {
  buildContextFromSolicitudInsumo,
  buildContextFromStockBajoBatch,
  buildContextFromTarea,
  getTemplateByKey,
  renderPlantilla,
} from '../../features/messagingTemplates';

export interface BuiltUnifiedMessage {
  whatsappText: string;
  emailSubject: string;
  emailType: EmailTipo;
  emailBadge?: string;
  emailTitle?: string;
  emailBody?: string;
  emailCtaLabel?: string;
  accentTone?: string;
  templateKey?: string;
  emailData: Record<string, any>;
  trackingUrl: string;
}

function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://wjg-lyart.vercel.app';
}

export function buildTareaMessage(
  tarea: TareaEquipo,
  evento: 'asignada' | 'actualizada' | 'completada' = 'asignada',
  opts?: { destinatarioSaludo?: string }
): BuiltUnifiedMessage {
  const tipoTexto =
    tarea.tipo === 'periodica'
      ? `🔄 Rutina ${tarea.frecuencia || 'periódica'}`
      : '🎯 Tarea Puntual';

  const trackingUrl = `${getAppOrigin()}/?tab=tareas`;
  const tplKey =
    evento === 'completada'
      ? 'tarea_completada'
      : evento === 'actualizada'
      ? 'tarea_actualizada'
      : 'tarea_asignada';

  const emailSubjectFallback =
    evento === 'completada'
      ? `✅ Tarea Completada: ${tarea.titulo}`
      : evento === 'actualizada'
      ? `✏️ Tarea Actualizada (${tarea.asignado_a}): ${tarea.titulo}`
      : tarea.asignado_a === 'Todos'
      ? `👥 Nueva Tarea Grupal: ${tarea.titulo}`
      : `📋 Nueva Tarea para ${tarea.asignado_a}: ${tarea.titulo}`;

  const emailType: EmailTipo =
    evento === 'completada'
      ? 'tarea_completada'
      : evento === 'actualizada'
      ? 'tarea_actualizada'
      : 'tarea_asignada';

  const tpl = getTemplateByKey(tplKey);
  const ctx = buildContextFromTarea(tarea, undefined, trackingUrl, opts?.destinatarioSaludo);
  const rendered = tpl ? renderPlantilla(tpl, ctx) : null;

  return {
    whatsappText: rendered?.whatsappText || `📋 *${tarea.titulo}* (${tarea.asignado_a}) — ${trackingUrl}`,
    emailSubject:
      evento === 'asignada' && tarea.asignado_a === 'Todos'
        ? emailSubjectFallback
        : rendered?.emailSubject || emailSubjectFallback,
    emailType: rendered?.emailType || emailType,
    emailBadge: rendered?.emailBadge,
    emailTitle: rendered?.emailTitle,
    emailBody: rendered?.emailBody,
    emailCtaLabel: rendered?.emailCtaLabel,
    accentTone: rendered?.accentTone,
    templateKey: tplKey,
    trackingUrl,
    emailData: {
      ...(rendered?.emailData || {}),
      numero_doc: tarea.id,
      titulo: tarea.titulo,
      descripcion: tarea.descripcion || '',
      asignado_a: tarea.asignado_a,
      prioridad: tarea.prioridad,
      tipo_tarea: tipoTexto,
      fecha_limite: tarea.fecha_limite || '',
      fecha: tarea.fecha_creacion,
      mensaje_personalizado: tarea.descripcion || `Tarea ${tipoTexto} asignada a ${tarea.asignado_a}.`,
    },
  };
}

export function buildTareaAvanceMessage(
  tarea: TareaEquipo,
  avance: { nota: string; porcentaje: number; autor: string }
): BuiltUnifiedMessage {
  const trackingUrl = `${getAppOrigin()}/?tab=tareas`;
  const tpl = getTemplateByKey('tarea_avance');
  const ctx = buildContextFromTarea(tarea, avance, trackingUrl);
  const rendered = tpl ? renderPlantilla(tpl, ctx) : null;

  return {
    whatsappText:
      rendered?.whatsappText ||
      `📈 *NUEVO AVANCE EN TAREA*: ${tarea.titulo} (${avance.porcentaje}%) — ${avance.nota}`,
    emailSubject:
      rendered?.emailSubject ||
      `📈 Avance ${avance.porcentaje}% en "${tarea.titulo}" (${avance.autor})`,
    emailType: rendered?.emailType || 'tarea_avance',
    emailBadge: rendered?.emailBadge,
    emailTitle: rendered?.emailTitle,
    emailBody: rendered?.emailBody,
    emailCtaLabel: rendered?.emailCtaLabel,
    accentTone: rendered?.accentTone,
    templateKey: 'tarea_avance',
    trackingUrl,
    emailData: {
      ...(rendered?.emailData || {}),
      numero_doc: tarea.id,
      titulo: tarea.titulo,
      asignado_a: tarea.asignado_a,
      progreso: avance.porcentaje,
      autor_avance: avance.autor,
      mensaje_personalizado: avance.nota,
      fecha: new Date().toLocaleString('es-CO'),
    },
  };
}

export function buildSOSInsumoMessage(
  solicitud: SolicitudInsumo,
  evento: 'creada' | 'seguimiento' = 'creada'
): BuiltUnifiedMessage {
  const trackingUrl = `${getAppOrigin()}/?tab=tareas`;
  const tplKey = evento === 'seguimiento' ? 'sos_insumo_seguimiento' : 'sos_insumo_creada';
  const tpl = getTemplateByKey(tplKey);
  const ctx = buildContextFromSolicitudInsumo(solicitud, trackingUrl);
  const rendered = tpl ? renderPlantilla(tpl, ctx) : null;

  const fallbackSubject =
    evento === 'seguimiento'
      ? `🔎 Seguimiento Insumo: ${solicitud.insumo_nombre}`
      : `🚨 S.O.S Insumo (${(solicitud.urgencia || 'urgente').toUpperCase()}): ${solicitud.insumo_nombre}`;

  return {
    whatsappText:
      rendered?.whatsappText ||
      `🚨 *S.O.S Insumo:* ${solicitud.insumo_nombre} (${solicitud.cantidad} ${solicitud.unidad})`,
    emailSubject: rendered?.emailSubject || fallbackSubject,
    emailType: rendered?.emailType || 'sos_insumo',
    emailBadge: rendered?.emailBadge,
    emailTitle: rendered?.emailTitle,
    emailBody: rendered?.emailBody,
    emailCtaLabel: rendered?.emailCtaLabel,
    accentTone: rendered?.accentTone,
    templateKey: tplKey,
    trackingUrl,
    emailData: {
      ...(rendered?.emailData || {}),
      numero_doc: solicitud.id,
      item_nombre: solicitud.insumo_nombre,
      cantidad: solicitud.cantidad,
      unidad: solicitud.unidad,
      urgencia: solicitud.urgencia,
      asignado_a: solicitud.encargado_compra,
      enlace_compra: solicitud.enlace_compra || '',
      mensaje_personalizado:
        solicitud.notas ||
        `Solicitado por ${solicitud.solicitado_por}. Cantidad: ${solicitud.cantidad} ${solicitud.unidad}.`,
      fecha: solicitud.fecha_solicitud,
    },
  };
}

export function buildStockBajoBatchMessage(solicitudes: SolicitudInsumo[]): BuiltUnifiedMessage {
  const trackingUrl = `${getAppOrigin()}/?tab=tareas`;
  const itemsLines = solicitudes.map(
    s =>
      `• *${s.insumo_nombre}* (${s.cantidad} ${s.unidad}) — ${
        s.urgencia === 'taller_detenido' ? '🚨 AGOTADO' : '⚠️ Stock bajo'
      }`
  );
  const tpl = getTemplateByKey('stock_bajo_batch');
  const ctx = buildContextFromStockBajoBatch(solicitudes, trackingUrl);
  const rendered = tpl ? renderPlantilla(tpl, ctx) : null;

  return {
    whatsappText:
      rendered?.whatsappText ||
      `⚠️ *ALERTA AUTOMÁTICA DE BODEGA*\n${itemsLines.join('\n')}`,
    emailSubject:
      rendered?.emailSubject ||
      `⚠️ Alerta Stock Bajo (${solicitudes.length} ítem${solicitudes.length > 1 ? 's' : ''}) — WJGEEKS 3D`,
    emailType: rendered?.emailType || 'stock_bajo',
    emailBadge: rendered?.emailBadge,
    emailTitle: rendered?.emailTitle,
    emailBody: rendered?.emailBody,
    emailCtaLabel: rendered?.emailCtaLabel,
    accentTone: rendered?.accentTone,
    templateKey: 'stock_bajo_batch',
    trackingUrl,
    emailData: {
      ...(rendered?.emailData || {}),
      numero_doc: solicitudes.map(s => s.insumo_nombre).join(', ').slice(0, 60),
      titulo: `Reposición automática requerida (${solicitudes.length} ítem(s))`,
      asignado_a: solicitudes[0]?.encargado_compra || 'Wendy',
      urgencia: solicitudes.some(s => s.urgencia === 'taller_detenido') ? 'taller_detenido' : 'urgente',
      mensaje_personalizado: itemsLines.join('\n'),
      fecha: new Date().toLocaleString('es-CO'),
    },
  };
}

export function buildTestConnectionMessage(destinatarioNombre: string = 'Equipo WJGEEKS'): BuiltUnifiedMessage {
  const trackingUrl = getAppOrigin();
  const hora = new Date().toLocaleTimeString('es-CO');
  const tpl = getTemplateByKey('prueba_conexion');
  const rendered = tpl
    ? renderPlantilla(tpl, {
        destinatario_nombre: destinatarioNombre,
        hora_actual: hora,
        link_rastreo: trackingUrl,
      })
    : null;

  return {
    whatsappText:
      rendered?.whatsappText ||
      `🧪 *WJGEEKS 3D PRO — Prueba de Canal Oficial* (${destinatarioNombre} - ${hora})`,
    emailSubject:
      rendered?.emailSubject ||
      '🧪 Verificación de Correo WJGEEKS 3D (wjgeeks3d@gmail.com)',
    emailType: rendered?.emailType || 'prueba_conexion',
    emailBadge: rendered?.emailBadge,
    emailTitle: rendered?.emailTitle,
    emailBody: rendered?.emailBody,
    emailCtaLabel: rendered?.emailCtaLabel,
    accentTone: rendered?.accentTone,
    templateKey: 'prueba_conexion',
    trackingUrl,
    emailData: {
      ...(rendered?.emailData || {}),
      numero_doc: `TEST-${Date.now().toString().slice(-4)}`,
      mensaje_personalizado:
        'Este correo certifica la entrega real y verificada desde WJGEEKS 3D PRO sin falsos positivos.',
      fecha: new Date().toLocaleString('es-CO'),
    },
  };
}
