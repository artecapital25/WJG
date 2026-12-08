import {
  CalendarEvent,
  ConfiguracionTaller,
  Cotizacion,
  CuentaCobro,
  EstadoOT,
  OrdenTrabajo,
  SolicitudInsumo,
  TareaEquipo,
} from '../../../types';
import { VentaExpress } from '../../../types/pos';
import { LEYENDA_IVA_CERO } from '../../cotizador/utils/pricingCalculator';
import { buildResumenEntregaTexto, normalizeVentaItems } from '../../../utils/posItemsHelper';
import { DEFAULT_MESSAGE_TEMPLATES } from '../data/defaultTemplates';
import {
  PlantillaMensaje,
  RenderedTemplateOutput,
  TemplateAudiencia,
  TemplateModuloActividad,
  TemplateRenderContext,
} from '../types/templates.types';

const STORAGE_KEY_TEMPLATES = 'wjg_plantillas_mensajes';

export function formatCop(value?: number | null): string {
  const num = Math.round(Number(value) || 0);
  return `$${num.toLocaleString('es-CO')} COP`;
}

function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://wjg-lyart.vercel.app';
}

export function readStoredTemplatesFromCache(): PlantillaMensaje[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Fusiona las plantillas guardadas en nube/caché con las plantillas base oficiales
 * para garantizar que cualquier nueva plantilla oficial agregada al sistema aparezca siempre.
 */
export function mergeTemplatesWithDefaults(stored?: PlantillaMensaje[] | null): PlantillaMensaje[] {
  const list = Array.isArray(stored) ? stored : [];
  const byKey = new Map<string, PlantillaMensaje>();

  for (const def of DEFAULT_MESSAGE_TEMPLATES) {
    byKey.set(def.clave, { ...def });
  }

  for (const item of list) {
    if (!item || !item.clave) continue;
    const base = byKey.get(item.clave);
    if (base) {
      byKey.set(item.clave, {
        ...base,
        ...item,
        modulos_adicionales: Array.isArray(item.modulos_adicionales)
          ? item.modulos_adicionales
          : base.modulos_adicionales,
        variables_sugeridas:
          Array.isArray(item.variables_sugeridas) && item.variables_sugeridas.length > 0
            ? item.variables_sugeridas
            : base.variables_sugeridas,
        variables_criticas:
          Array.isArray(item.variables_criticas) && item.variables_criticas.length > 0
            ? item.variables_criticas
            : base.variables_criticas,
        es_sistema: base.es_sistema,
      });
    } else {
      byKey.set(item.clave, {
        ...item,
        modulos_adicionales: Array.isArray(item.modulos_adicionales) ? item.modulos_adicionales : [],
        variables_sugeridas: Array.isArray(item.variables_sugeridas) ? item.variables_sugeridas : [],
        variables_criticas: Array.isArray(item.variables_criticas) ? item.variables_criticas : [],
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => (a.orden ?? 100) - (b.orden ?? 100));
}

export function getDefaultTemplateByKey(clave: string): PlantillaMensaje | undefined {
  return DEFAULT_MESSAGE_TEMPLATES.find(t => t.clave === clave);
}

export function getTemplateByKey(clave: string, templates?: PlantillaMensaje[] | null): PlantillaMensaje {
  const pool =
    templates && templates.length > 0
      ? mergeTemplatesWithDefaults(templates)
      : mergeTemplatesWithDefaults(readStoredTemplatesFromCache());

  const exact = pool.find(t => t.clave === clave);
  if (exact) return exact;

  const def = DEFAULT_MESSAGE_TEMPLATES.find(t => t.clave === clave);
  if (def) return def;

  return DEFAULT_MESSAGE_TEMPLATES[0];
}

export function getTemplatesForActivity(
  modulo: TemplateModuloActividad,
  audiencia?: TemplateAudiencia,
  templates?: PlantillaMensaje[] | null
): PlantillaMensaje[] {
  const pool =
    templates && templates.length > 0
      ? mergeTemplatesWithDefaults(templates)
      : mergeTemplatesWithDefaults(readStoredTemplatesFromCache());

  return pool
    .filter(t => t.activo !== false)
    .filter(t => !audiencia || t.audiencia === audiencia)
    .filter(
      t =>
        t.modulo_actividad === modulo ||
        t.modulo_actividad === 'general' ||
        (Array.isArray(t.modulos_adicionales) && t.modulos_adicionales.includes(modulo))
    )
    .sort((a, b) => {
      const aDirect = a.modulo_actividad === modulo ? 0 : 1;
      const bDirect = b.modulo_actividad === modulo ? 0 : 1;
      if (aDirect !== bDirect) return aDirect - bDirect;
      return (a.orden ?? 100) - (b.orden ?? 100);
    });
}

export function resolveDeliveryTemplateKey(
  abono: number,
  saldoPendiente: number
): 'entrega_pagada' | 'entrega_con_saldo' | 'entrega_sin_pago' {
  const saldo = Math.max(0, Number(saldoPendiente) || 0);
  const abonoVal = Math.max(0, Number(abono) || 0);
  if (saldo <= 0) return 'entrega_pagada';
  if (abonoVal > 0) return 'entrega_con_saldo';
  return 'entrega_sin_pago';
}

export function resolvePosReceiptTemplateKey(
  abono: number,
  saldoPendiente: number
): 'pos_recibo_pagado' | 'pos_recibo_abono' | 'pos_recibo_pendiente' {
  const saldo = Math.max(0, Number(saldoPendiente) || 0);
  const abonoVal = Math.max(0, Number(abono) || 0);
  if (saldo <= 0) return 'pos_recibo_pagado';
  if (abonoVal > 0) return 'pos_recibo_abono';
  return 'pos_recibo_pendiente';
}

export function resolvePaymentReceiptTemplateKey(
  saldoPendiente: number
): 'pago_total' | 'abono_parcial' {
  const saldo = Math.max(0, Number(saldoPendiente) || 0);
  return saldo <= 0 ? 'pago_total' : 'abono_parcial';
}

export function resolveOTClientTemplateKey(
  estado: EstadoOT | string,
  abono: number,
  saldoPendiente: number
): string {
  const norm = String(estado || '').trim().toLowerCase();
  if (norm === 'entregado') {
    return resolveDeliveryTemplateKey(abono, saldoPendiente);
  }
  if (norm === 'listo para entrega' || norm === 'terminado') {
    return 'ot_listo_entrega';
  }
  return 'ot_avance_cliente';
}

/**
 * Reemplaza marcadores `{{clave}}` sin dejar corchetes sueltos y limpiando saltos múltiples innecesarios.
 */
export function interpolateTemplateText(text: string, ctx: TemplateRenderContext): string {
  if (!text) return '';
  const map = ctx as Record<string, unknown>;
  return text
    .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
      const val = map[key];
      if (val === undefined || val === null) return '';
      return String(val);
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function validateTemplateCriticalVars(plantilla: Pick<PlantillaMensaje, 'variables_criticas' | 'whatsapp_body' | 'email_body'>): string[] {
  const criticas = plantilla.variables_criticas || [];
  if (criticas.length === 0) return [];
  const missing: string[] = [];
  for (const v of criticas) {
    const token = `{{${v}}}`;
    const inWa = (plantilla.whatsapp_body || '').includes(token);
    const inEmail = (plantilla.email_body || '').includes(token);
    if (!inWa && !inEmail) {
      missing.push(v);
    }
  }
  return missing;
}

export function formatWhatsAppMarkdownToSafeHtml(text: string): string {
  const escaped = String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  return escaped
    .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(>])_([^_\n]+)_([\s).,!?:;<]|$)/g, '$1<em>$2</em>$3')
    .replace(/~([^~\n]+)~/g, '<del>$1</del>')
    .replace(/\r?\n/g, '<br>');
}

export function renderPlantilla(
  plantilla: PlantillaMensaje,
  ctx: TemplateRenderContext
): RenderedTemplateOutput {
  const whatsappText = interpolateTemplateText(plantilla.whatsapp_body, ctx);
  const emailSubject = interpolateTemplateText(plantilla.email_subject, ctx);
  const emailBadge = interpolateTemplateText(plantilla.email_badge, ctx);
  const emailTitle = interpolateTemplateText(plantilla.email_title, ctx);
  const emailBody = interpolateTemplateText(plantilla.email_body, ctx);
  const emailCtaLabel = interpolateTemplateText(plantilla.email_cta_label, ctx);

  return {
    clave: plantilla.clave,
    whatsappText,
    emailSubject,
    emailBadge,
    emailTitle,
    emailBody,
    emailCtaLabel,
    emailType: plantilla.email_tipo,
    accentTone: plantilla.accent_tone,
    trackingUrl: ctx.link_rastreo || undefined,
    emailData: {
      numero_doc: ctx.numero_doc,
      item_nombre: ctx.item_nombre,
      estado_ot: ctx.estado_ot,
      total: ctx.total_num,
      abono: ctx.abono_num,
      saldo_pendiente: ctx.saldo_num,
      metodo_pago: ctx.metodo_pago,
      fecha: ctx.fecha,
      fecha_limite: ctx.fecha_limite,
      titulo: ctx.titulo,
      asignado_a: ctx.asignado_a,
      prioridad: ctx.prioridad,
      tipo_tarea: ctx.tipo_tarea,
      progreso: typeof ctx.progreso === 'number' ? ctx.progreso : undefined,
      autor_avance: ctx.autor_avance,
      urgencia: ctx.urgencia,
      cantidad: typeof ctx.cantidad === 'number' ? ctx.cantidad : undefined,
      unidad: ctx.unidad,
      enlace_compra: ctx.enlace_compra,
      mensaje_personalizado: emailBody || whatsappText,
    },
  };
}

function buildIvaLine(ivaPorcentaje?: number, ivaMonto?: number): string {
  const pct = Number(ivaPorcentaje) || 0;
  const monto = Number(ivaMonto) || 0;
  if (pct > 0) {
    return `🏛️ *IVA (${pct}%):* +${formatCop(monto)}\n`;
  }
  return `🏛️ *IVA (0%):* $0 COP _(${LEYENDA_IVA_CERO})_\n`;
}

function formatDueDateAlertLabel(fechaPrometida?: string, saldoPendiente: number = 0): string {
  if (saldoPendiente <= 0) return 'Pagado Total ✓';
  if (!fechaPrometida) return 'Sin fecha límite';
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const [y, m, d] = fechaPrometida.split('-').map(Number);
  const fechaObj = new Date(y, (m || 1) - 1, d || 1);
  fechaObj.setHours(0, 0, 0, 0);
  const diffDias = Math.round((fechaObj.getTime() - hoy.getTime()) / 86_400_000);
  if (diffDias < 0) {
    const dv = Math.abs(diffDias);
    return `Vencido hace ${dv} día${dv > 1 ? 's' : ''}`;
  }
  if (diffDias === 0) return '¡Paga Hoy!';
  if (diffDias <= 2) return `Próximo (en ${diffDias} día${diffDias > 1 ? 's' : ''})`;
  return `Al día (en ${diffDias} días)`;
}

export function buildContextFromCotizacion(
  cotizacion: Cotizacion,
  config: ConfiguracionTaller
): TemplateRenderContext {
  const itemsText = cotizacion.items
    .map(item => {
      let descMaterial = `Material: ${item.resina_nombre}`;
      let tagTec = '';
      if (item.tecnologia === 'FDM_FILAMENTO') {
        tagTec = ' [🧵 FDM]';
        descMaterial = `Filamento: ${item.filamento_nombre || item.material_filamento || item.resina_nombre} (${item.peso_filamento_g || item.peso_estimado_g}g)`;
      } else if (item.tecnologia === 'CORTE_LASER' || item.tecnologia === 'GRABADO_LASER') {
        tagTec = ' [⚡ Láser]';
        descMaterial = `Lámina: ${item.material_lamina || item.resina_nombre} (${item.espesor_lamina_mm || 3}mm) • Proceso: ${item.tipo_proceso_laser || 'corte'}`;
      } else if (item.tecnologia === 'CNC_ROUTER') {
        tagTec = ' [🪵 CNC]';
        descMaterial = `Bloque: ${item.material_bloque || item.resina_nombre} • Mecanizado: ${item.tiempo_mecanizado_min || 45}m`;
      }

      const descMedidas = item.datos_pendientes
        ? `_[Medidas y material pendientes de confirmar en software]_`
        : `_${item.alto_mm}x${item.ancho_mm}x${item.profundidad_mm}mm • ${descMaterial}_`;
      const txtPintura = item.va_pintado ? '🎨 Pintado: Sí' : '⚪ Pintado: No';
      const txtEmpaque = item.ocultar_desglose_insumos_cliente
        ? (item.tiene_empaque ? '📦 Empaque: Presentación incluida' : '📦 Empaque: Sin empaque especial')
        : item.tiene_empaque
          ? item.lista_empaques && item.lista_empaques.length > 0
            ? `📦 Empaque: ${item.lista_empaques.map(e => e.nombre).join(', ')}`
            : '📦 Empaque: Sí'
          : '📦 Empaque: Sin empaque especial';

      const procesosVisibles = (item.maquinas_involucradas || [])
        .filter(
          m =>
            Boolean(m.mostrar_en_cliente) &&
            m.proceso &&
            m.proceso.trim() !== '' &&
            !m.proceso.toLowerCase().includes('proceso adicional') &&
            !m.proceso.toLowerCase().includes('proceso extra') &&
            m.proceso.trim().toLowerCase() !== 'impresión 3d' &&
            m.proceso.trim().toLowerCase() !== 'lavado y curado uv'
        )
        .map(m => m.proceso.trim());
      const txtProcesos = procesosVisibles.length > 0 ? `\n  ⚙️ _${procesosVisibles.join(' • ')}_` : '';

      return `• *${item.nombre_item}${tagTec}* (Cant: ${item.cantidad}) - ${formatCop(item.precio_total)}\n  ${descMedidas}\n  _(${txtPintura} • ${txtEmpaque})_${txtProcesos}`;
    })
    .join('\n');

  const lineasNotas = (cotizacion.notas || 'No incluye transporte fuera del perímetro urbano.')
    .split('\n')
    .map(l => l.trim().replace(/-{2,}/g, '-').replace(/-\s*-+/g, '-').replace(/^[-•*–—\s]+/, '').trim())
    .filter(Boolean);

  const notasFormateadas =
    lineasNotas.length > 0
      ? lineasNotas.map(l => `• ${l}`).join('\n')
      : '• No incluye transporte fuera del perímetro urbano.\n• Fabricación inicia tras confirmación del 50% de anticipo.';

  const descuentoMonto =
    cotizacion.descuento_monto ?? Math.round((cotizacion.subtotal * (cotizacion.descuento_porcentaje || 0)) / 100);
  const descuentoLine =
    cotizacion.descuento_porcentaje > 0
      ? `🏷️ *Descuento comercial (${cotizacion.descuento_porcentaje}%):* -${formatCop(descuentoMonto)}\n`
      : '';

  const ivaMonto =
    cotizacion.iva_monto ??
    Math.round(((cotizacion.subtotal - descuentoMonto) * (cotizacion.iva_porcentaje || 0)) / 100);

  const abonoVal = Number(cotizacion.abono) || 0;
  const saldoVal =
    cotizacion.saldo_pendiente !== undefined
      ? Number(cotizacion.saldo_pendiente)
      : Math.max(0, (cotizacion.total || 0) - abonoVal);

  return {
    cliente_nombre: cotizacion.cliente?.nombre || 'Cliente',
    numero_doc: cotizacion.numero_cot,
    numero_cot: cotizacion.numero_cot,
    item_nombre:
      cotizacion.items.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || 'Proyecto 3D',
    items_detalle: itemsText,
    cantidad: cotizacion.items.reduce((acc, i) => acc + (i.cantidad || 1), 0),
    subtotal: formatCop(cotizacion.subtotal),
    descuento: descuentoLine,
    iva_texto: buildIvaLine(cotizacion.iva_porcentaje, ivaMonto),
    total: formatCop(cotizacion.total),
    abono: formatCop(abonoVal),
    saldo_pendiente: formatCop(saldoVal),
    estado_pago: cotizacion.estado_pago || (saldoVal <= 0 ? 'Pagado Total' : abonoVal > 0 ? 'Abono Parcial' : 'Pendiente'),
    metodo_pago: cotizacion.metodo_pago || 'Bre-B',
    fecha: cotizacion.fecha,
    tiempo_entrega: cotizacion.tiempo_entrega_estimado,
    notas: notasFormateadas,
    bre_b: config.bre_b || '0090778625',
    nequi: config.nequi || '3202796115',
    titular_cuenta: config.titular_cuenta || 'Germán Reyes',
    telefono_taller: config.telefono_contacto || '+57 320 2796115',
    instagram: config.instagram || '@wjgeeks3d',
    link_rastreo: cotizacion.tracking_token
      ? `${getAppOrigin()}/?portal=cliente&token=${encodeURIComponent(cotizacion.tracking_token)}`
      : `${getAppOrigin()}/?portal=cliente&cot=${encodeURIComponent(cotizacion.numero_cot)}`,
    total_num: cotizacion.total,
    abono_num: abonoVal,
    saldo_num: saldoVal,
  };
}

export function buildContextFromVentaPOS(
  venta: VentaExpress,
  config: ConfiguracionTaller
): TemplateRenderContext {
  const saldo = Math.max(0, Number(venta.saldo_pendiente ?? (venta.total - venta.abono)) || 0);
  const abono = Math.max(0, Number(venta.abono) || 0);
  const subtotalVenta = venta.subtotal || venta.total;
  const alertaTexto = formatDueDateAlertLabel(venta.fecha_prometida_pago, saldo);
  const itemsNorm = normalizeVentaItems(venta);
  const esFiado = (Boolean(venta.es_fiado) || venta.estado_pago === 'Fiado / Crédito') && saldo > 0;
  const otsTexto = venta.ot_numeros?.length ? venta.ot_numeros.join(', ') : (venta.ot_numero || 'En Proceso');
  const itemsDetalle = buildResumenEntregaTexto(venta);
  const cantidadTotal = itemsNorm.reduce((acc, it) => acc + (it.cantidad || 1), 0) || venta.cantidad_vendida || 1;

  const bloqueOT = (venta.requiere_ot || itemsNorm.some(it => it.cantidad - it.cantidad_entregada > 0))
    ? `\n🛠️ *Orden(es) de Trabajo:* ${otsTexto}\n🎨 *Estado de Diseño:* ${
        venta.estado_diseno === 'requiere_nuevo'
          ? '⏳ Requiere Modelado Nuevo (Germán)'
          : '🟢 Diseño Listo (Para Producción)'
      }`
    : '\n📦 *Entrega:* Completa en mostrador';

  const bloqueFechaLimite =
    saldo > 0 && venta.fecha_prometida_pago
      ? `\n📌 *${esFiado ? 'Modalidad Fiado / Crédito — Fecha pactada' : 'Fecha límite acordada'}:* ${venta.fecha_prometida_pago} (${alertaTexto})\n`
      : '';

  const saludoTiempoCobro = `Te recordamos cordialmente que tienes un saldo pendiente${
    esFiado ? ' (Fiado / Crédito)' : ''
  }${
    venta.fecha_prometida_pago ? ` (Fecha acordada: ${venta.fecha_prometida_pago} — ${alertaTexto})` : ''
  }`;

  return {
    cliente_nombre: venta.cliente_nombre || 'Cliente',
    numero_doc: venta.numero_venta,
    numero_ot: venta.ot_numeros?.join(', ') || venta.ot_numero || '',
    item_nombre: itemsNorm.length > 1 ? `${venta.nombre_producto}\n${itemsDetalle}` : venta.nombre_producto,
    items_detalle: itemsDetalle,
    cantidad: cantidadTotal,
    subtotal: formatCop(subtotalVenta),
    iva_texto: buildIvaLine(venta.iva_porcentaje, venta.iva_monto),
    total: formatCop(venta.total),
    abono: formatCop(abono),
    saldo_pendiente: formatCop(saldo),
    estado_pago:
      saldo <= 0 ? 'Pagado Total' : esFiado ? '🤝 Fiado / Crédito' : abono > 0 ? 'Abono Parcial' : 'Sin Pago ($0)',
    metodo_pago: venta.metodo_pago || 'Bre-B',
    fecha: venta.fecha_venta,
    fecha_limite: venta.fecha_prometida_pago || 'Por acordar',
    bloque_ot_pos: bloqueOT,
    bloque_fecha_limite: bloqueFechaLimite,
    saludo_tiempo_cobro: saludoTiempoCobro,
    bre_b: config.bre_b || '0090778625',
    nequi: config.nequi || '3202796115',
    titular_cuenta: config.titular_cuenta || 'Germán Reyes',
    telefono_taller: config.telefono_contacto || '+57 320 2796115',
    instagram: config.instagram || '@wjgeeks3d',
    link_rastreo: venta.ot_numero
      ? `${getAppOrigin()}/?portal=cliente&ot=${encodeURIComponent(venta.ot_numero)}`
      : `${getAppOrigin()}/?portal=cliente`,
    total_num: venta.total,
    abono_num: abono,
    saldo_num: saldo,
  };
}

export function buildContextFromOT(
  ot: OrdenTrabajo,
  config?: ConfiguracionTaller | null,
  trackingUrl?: string,
  destinatarioNombre?: string
): TemplateRenderContext {
  const cfg = config || ({} as Partial<ConfiguracionTaller>);
  const abono = Math.max(0, Number(ot.abono) || 0);
  const saldo = Math.max(
    0,
    Number(ot.saldo_pendiente ?? Math.max(0, (ot.precio_cobrado || 0) - abono)) || 0
  );
  const total = ot.precio_cobrado && ot.precio_cobrado > 0 ? ot.precio_cobrado : abono + saldo;

  const etapaDetalle =
    ot.estado === 'Imprimiendo'
      ? `⏳ La pieza se encuentra en la *${ot.maquina_nombre || 'Anycubic MONO 4'}* en proceso de impresión.`
      : ot.estado === 'Curado'
      ? '☀️ La pieza pasó a lavado químico y curado UV para máxima resistencia mecánica.'
      : ot.estado === 'Pintura y Armado'
      ? '🎨 Nuestro equipo artístico está aplicando los acabados y pintura de detalle.'
      : ot.estado === 'Control de Calidad'
      ? '🔍 La pieza está en inspección final de tolerancias, acabado y empaque.'
      : ot.estado === 'Listo para Entrega'
      ? '🎉 ¡Tu pedido superó control de calidad y está listo para entrega!'
      : ot.estado === 'Entregado'
      ? '📦 Tu pedido fue entregado.'
      : '📋 Tu orden está programada en nuestra cola de producción.';

  const bloqueMediosPago =
    saldo > 0
      ? `📲 *Cuentas Oficiales para Transferencia:*\n• *Bre-B (Llave única):* ${cfg.bre_b || '0090778625'}\n• *Nequi:* ${cfg.nequi || '3202796115'} (${cfg.titular_cuenta || 'Germán Reyes'})\n_Por favor envíanos tu soporte de pago para coordinar la entrega._`
      : '✅ *Estado de Pago:* Pagado Total (100%) — ¡Gracias por tu compra!';

  const resolvedLink =
    trackingUrl ||
    (ot.tracking_token
      ? `${getAppOrigin()}/?portal=cliente&token=${encodeURIComponent(ot.tracking_token)}`
      : `${getAppOrigin()}/?portal=cliente&ot=${encodeURIComponent(ot.numero_ot)}`);

  return {
    cliente_nombre: ot.cliente_nombre || 'Cliente',
    destinatario_nombre: destinatarioNombre || ot.cliente_nombre || 'Equipo',
    numero_doc: ot.numero_ot,
    numero_ot: ot.numero_ot,
    numero_cot: ot.cotizacion_numero || ot.numero_ot,
    item_nombre: ot.item_nombre,
    items_detalle: `${ot.item_nombre} (x${ot.cantidad || 1})`,
    cantidad: ot.cantidad || 1,
    total: formatCop(total),
    abono: formatCop(abono),
    saldo_pendiente: formatCop(saldo),
    estado_pago:
      saldo <= 0 ? 'Pagado Total' : abono > 0 ? 'Abono Parcial' : 'Sin Pago ($0)',
    metodo_pago: ot.metodo_pago || 'Bre-B',
    fecha: (ot.fecha_creacion || new Date().toISOString()).slice(0, 10),
    estado_ot: ot.estado,
    etapa_detalle: etapaDetalle,
    resina_material: ot.filamento_nombre || ot.resina_nombre || 'Standard',
    maquina_nombre: ot.maquina_nombre || 'Anycubic',
    stl_url: ot.stl_url ? `🔗 *Enlace STL:* ${ot.stl_url}\n` : '',
    va_pintado: ot.va_pintado ? 'Sí' : 'No',
    tiene_empaque: ot.tiene_empaque ? 'Sí' : 'Sin empaque especial',
    detalles_tecnicos: ot.detalles_tecnicos ? `📝 *Detalles:* ${ot.detalles_tecnicos}\n` : '',
    bloque_medios_pago: bloqueMediosPago,
    bre_b: cfg.bre_b || '0090778625',
    nequi: cfg.nequi || '3202796115',
    titular_cuenta: cfg.titular_cuenta || 'Germán Reyes',
    telefono_taller: ot.cliente_telefono || cfg.telefono_contacto || '+57 320 2796115',
    instagram: cfg.instagram || '@wjgeeks3d',
    link_rastreo: resolvedLink,
    total_num: total,
    abono_num: abono,
    saldo_num: saldo,
  };
}

export function buildContextFromCuentaCobro(
  cuenta: CuentaCobro,
  config: ConfiguracionTaller,
  diasParaVencer: number = 0
): TemplateRenderContext {
  const subtotalCc = cuenta.subtotal || cuenta.total;
  const saludoTiempo =
    diasParaVencer === 0
      ? 'Te escribimos para recordarte amablemente que *hoy* es la fecha programada para el pago de tu saldo'
      : diasParaVencer < 0
      ? `Te recordamos amablemente que tu cuenta presenta un retraso de *${Math.abs(diasParaVencer)} días*`
      : `Te recordamos amablemente que en *${diasParaVencer} días* vencerá el saldo de tu pedido`;

  return {
    cliente_nombre: cuenta.cliente?.nombre || 'Cliente',
    numero_doc: cuenta.numero_cc,
    numero_cot: cuenta.cotizacion_numero || cuenta.numero_cc,
    item_nombre: cuenta.items_resumen || 'Impresión 3D y acabados',
    items_detalle: cuenta.items_resumen || 'Impresión 3D y acabados',
    subtotal: formatCop(subtotalCc),
    iva_texto: buildIvaLine(cuenta.iva_porcentaje, cuenta.iva_monto),
    total: formatCop(cuenta.total),
    abono: formatCop(cuenta.abono),
    saldo_pendiente: formatCop(cuenta.saldo_pendiente),
    estado_pago:
      cuenta.saldo_pendiente <= 0
        ? 'Pagado Total'
        : cuenta.abono > 0
        ? 'Abono Parcial'
        : 'Pendiente',
    metodo_pago: cuenta.metodo_pago || 'Bre-B',
    fecha: cuenta.fecha_emision,
    saludo_tiempo_cobro: saludoTiempo,
    bre_b: config.bre_b || '0090778625',
    nequi: config.nequi || '3202796115',
    titular_cuenta: config.titular_cuenta || 'WJGEEKS 3D PRO',
    telefono_taller: config.telefono_contacto || '+57 320 2796115',
    instagram: config.instagram || '@wjgeeks3d',
    link_rastreo: `${getAppOrigin()}/?portal=cliente&cot=${encodeURIComponent(cuenta.cotizacion_numero || '')}`,
    total_num: cuenta.total,
    abono_num: cuenta.abono,
    saldo_num: cuenta.saldo_pendiente,
  };
}

export function buildContextFromDeudor(
  deudor: {
    cliente_nombre: string;
    total_deuda: number;
    total_abonos: number;
    saldo_pendiente: number;
    items: Array<{ codigo: string; descripcion: string; saldo: number; estado_taller?: string }>;
  },
  config: ConfiguracionTaller
): TemplateRenderContext {
  const conceptos = deudor.items
    .map(
      it =>
        `• *${it.codigo}*: ${it.descripcion} — Saldo: *${formatCop(it.saldo)}*${
          it.estado_taller ? ` [${it.estado_taller}]` : ''
        }`
    )
    .join('\n');

  return {
    cliente_nombre: deudor.cliente_nombre,
    numero_doc: `CARTERA-${deudor.items.length}`,
    numero_cot: deudor.items.map(i => i.codigo).join(', '),
    item_nombre: `${deudor.items.length} pedido(s) pendientes`,
    items_detalle: conceptos,
    subtotal: formatCop(deudor.total_deuda),
    iva_texto: '',
    total: formatCop(deudor.total_deuda),
    abono: formatCop(deudor.total_abonos),
    saldo_pendiente: formatCop(deudor.saldo_pendiente),
    estado_pago: deudor.total_abonos > 0 ? 'Abono Parcial' : 'Pendiente',
    fecha: new Date().toISOString().slice(0, 10),
    saludo_tiempo_cobro: 'Te compartimos el resumen oficial de tu saldo pendiente consolidado',
    bre_b: config.bre_b || '0090778625',
    nequi: config.nequi || '3202796115',
    titular_cuenta: config.titular_cuenta || 'Germán Reyes',
    telefono_taller: config.telefono_contacto || '+57 320 2796115',
    instagram: config.instagram || '@wjgeeks3d',
    link_rastreo: `${getAppOrigin()}/?portal=cliente`,
    total_num: deudor.total_deuda,
    abono_num: deudor.total_abonos,
    saldo_num: deudor.saldo_pendiente,
  };
}

export function buildContextFromTarea(
  tarea: TareaEquipo,
  avance?: { nota: string; porcentaje: number; autor: string },
  trackingUrl?: string,
  destinatarioSaludo?: string
): TemplateRenderContext {
  const prioridadTexto =
    tarea.prioridad === 'urgente'
      ? '🔥 URGENTE'
      : tarea.prioridad === 'alta'
      ? '⚠️ ALTA'
      : tarea.prioridad === 'baja'
      ? '🟢 Baja'
      : '📌 Normal';

  const tipoTexto =
    tarea.tipo === 'periodica'
      ? `🔄 Rutina ${tarea.frecuencia || 'periódica'}`
      : '🎯 Tarea Puntual';

  const dest =
    destinatarioSaludo || (tarea.asignado_a === 'Todos' ? 'Equipo WJGEEKS 3D' : tarea.asignado_a);

  return {
    destinatario_nombre: dest,
    numero_doc: tarea.id,
    titulo: tarea.titulo,
    asignado_a: tarea.asignado_a,
    prioridad: prioridadTexto,
    tipo_tarea: tipoTexto,
    fecha: tarea.fecha_creacion,
    fecha_limite: tarea.fecha_limite || '',
    fecha_limite_linea: tarea.fecha_limite ? `📅 *Fecha límite:* ${tarea.fecha_limite}\n` : '',
    notas: tarea.descripcion || `Tarea ${tipoTexto} asignada a ${tarea.asignado_a}.`,
    notas_linea: tarea.descripcion ? `📝 *Detalles:* ${tarea.descripcion}\n` : '',
    progreso: avance?.porcentaje ?? 0,
    autor_avance: avance?.autor || '',
    nota_avance: avance?.nota || '',
    link_rastreo: trackingUrl || `${getAppOrigin()}/?tab=tareas`,
  };
}

export function buildContextFromSolicitudInsumo(
  solicitud: SolicitudInsumo,
  trackingUrl?: string
): TemplateRenderContext {
  const urgenciaTexto =
    solicitud.urgencia === 'taller_detenido'
      ? '🚨 ¡TALLER DETENIDO!'
      : solicitud.urgencia === 'urgente'
      ? '⚠️ URGENTE'
      : '📦 Normal';

  return {
    numero_doc: solicitud.id,
    insumo_nombre: solicitud.insumo_nombre,
    item_nombre: solicitud.insumo_nombre,
    cantidad: solicitud.cantidad,
    unidad: solicitud.unidad,
    urgencia: urgenciaTexto,
    solicitado_por: solicitud.solicitado_por,
    encargado_compra: solicitud.encargado_compra,
    asignado_a: solicitud.encargado_compra,
    numero_guia: solicitud.numero_guia || '',
    guia_linea: solicitud.numero_guia ? `📦 *Guía:* ${solicitud.numero_guia}\n` : '',
    enlace_compra: solicitud.enlace_compra || '',
    enlace_compra_linea: solicitud.enlace_compra ? `🔗 *Enlace compra:* ${solicitud.enlace_compra}\n` : '',
    notas: solicitud.notas || '',
    notas_linea: solicitud.notas ? `📝 *Notas:* ${solicitud.notas}\n` : '',
    fecha: solicitud.fecha_solicitud,
    link_rastreo: trackingUrl || `${getAppOrigin()}/?tab=tareas`,
  };
}

export function buildContextFromStockBajoBatch(
  solicitudes: SolicitudInsumo[],
  trackingUrl?: string
): TemplateRenderContext {
  const itemsLines = solicitudes
    .map(
      s =>
        `• *${s.insumo_nombre}* (${s.cantidad} ${s.unidad}) — ${
          s.urgencia === 'taller_detenido' ? '🚨 AGOTADO' : '⚠️ Stock bajo'
        }`
    )
    .join('\n');

  return {
    numero_doc: solicitudes.map(s => s.insumo_nombre).join(', ').slice(0, 60),
    cantidad_items: solicitudes.length,
    items_stock_bajo: itemsLines,
    encargado_compra: solicitudes[0]?.encargado_compra || 'Wendy',
    asignado_a: solicitudes[0]?.encargado_compra || 'Wendy',
    urgencia: solicitudes.some(s => s.urgencia === 'taller_detenido') ? 'taller_detenido' : 'urgente',
    fecha: new Date().toLocaleString('es-CO'),
    link_rastreo: trackingUrl || `${getAppOrigin()}/?tab=tareas`,
  };
}

export function buildContextFromCalendarEvent(
  event: CalendarEvent,
  actionLabel: string
): TemplateRenderContext {
  const fechaTexto = event.todo_el_dia
    ? `${event.fecha_inicio.slice(0, 10)} (Todo el día)`
    : `${event.fecha_inicio.slice(0, 10)} ${
        event.fecha_inicio.includes('T') ? event.fecha_inicio.slice(11, 16) : event.hora || ''
      }`;

  return {
    numero_doc: event.id,
    alerta_titulo: actionLabel,
    titulo: event.titulo,
    fecha_hora_evento: fechaTexto,
    asignado_a: event.responsable || 'Todos',
    lugar_evento: event.ubicacion || '',
    lugar_linea: event.ubicacion ? `📍 *Lugar:* ${event.ubicacion}\n` : '',
    meet_link: event.meet_link || '',
    meet_linea: event.meet_link ? `🎥 *Google Meet:* ${event.meet_link}\n` : '',
    notas: event.descripcion || '',
    notas_linea: event.descripcion ? `📝 *Detalle:* ${event.descripcion}\n` : '',
    link_rastreo: event.meet_link || event.google_html_link || '',
  };
}

/**
 * Genera datos de ejemplo realistas para previsualizar cualquier plantilla en el editor.
 */
export function buildSampleContext(
  clave: string,
  config: ConfiguracionTaller
): TemplateRenderContext {
  const esPagada = clave.includes('pagad') || clave === 'pago_total';
  const esSinPago = clave.includes('sin_pago') || clave.includes('pendiente');
  const totalNum = 120000;
  const abonoNum = esPagada ? 120000 : esSinPago ? 0 : 60000;
  const saldoNum = Math.max(0, totalNum - abonoNum);

  return {
    cliente_nombre: 'Carlos Andrés Gómez',
    destinatario_nombre: 'Juan',
    numero_doc: clave.startsWith('pos_') ? 'POS-048' : clave.startsWith('cot') ? '26-089' : clave.includes('cuenta') ? 'CC-055' : 'OT-0042',
    numero_cot: '26-089',
    numero_ot: 'OT-0042',
    item_nombre: 'Figura Goku SSJ4 Resina 8K (18 cm)',
    items_detalle:
      '• *Figura Goku SSJ4 Resina 8K* (Cant: 1) - $120.000 COP\n  _180x110x95mm • Material: Resina Standard Grey 8K_\n  _(🎨 Pintado: Sí • 📦 Empaque: Caja Coleccionista)_',
    cantidad: 1,
    subtotal: formatCop(totalNum),
    descuento: '',
    iva_texto: `🏛️ *IVA (0%):* $0 COP _(${LEYENDA_IVA_CERO})_\n`,
    total: formatCop(totalNum),
    abono: formatCop(abonoNum),
    saldo_pendiente: formatCop(saldoNum),
    estado_pago: esPagada ? 'Pagado Total' : esSinPago ? 'Pendiente ($0)' : 'Abono Parcial',
    metodo_pago: 'Bre-B',
    fecha: new Date().toISOString().slice(0, 10),
    fecha_limite: '2026-12-12',
    tiempo_entrega: '4 días hábiles',
    notas: '• Incluye base imantada.\n• No incluye transporte fuera del perímetro urbano.',
    estado_ot: clave === 'ot_listo_entrega' ? 'Listo para Entrega' : 'Pintura y Armado',
    etapa_detalle: '🎨 Nuestro equipo artístico está aplicando los acabados y pintura de detalle.',
    resina_material: 'Anycubic Standard Grey 8K',
    maquina_nombre: 'Anycubic MONO 4',
    stl_url: '🔗 *Enlace STL:* https://drive.google.com/file/d/ejemplo\n',
    va_pintado: 'Sí',
    tiene_empaque: 'Sí',
    detalles_tecnicos: '📝 *Detalles:* Acabado mate con sombreado aerógrafo.\n',
    bre_b: config.bre_b || '0090778625',
    nequi: config.nequi || '3202796115',
    titular_cuenta: config.titular_cuenta || 'Germán Reyes',
    telefono_taller: config.telefono_contacto || '+57 320 2796115',
    instagram: config.instagram || '@wjgeeks3d',
    link_rastreo: `${getAppOrigin()}/?portal=cliente&ot=OT-0042`,
    bloque_fecha_limite: saldoNum > 0 ? '\n📌 *Fecha límite acordada:* 2026-12-12 (Próximo)\n' : '',
    bloque_medios_pago:
      saldoNum > 0
        ? `📲 *Cuentas Oficiales para Transferencia:*\n• *Bre-B (Llave única):* ${config.bre_b || '0090778625'}\n• *Nequi:* ${config.nequi || '3202796115'}`
        : '✅ *Estado de Pago:* Pagado Total (100%)',
    bloque_ot_pos: '\n🛠️ *Orden de Trabajo:* OT-0042\n🎨 *Estado de Diseño:* 🟢 Diseño Listo (Para Producción)',
    saludo_tiempo_cobro: 'Te recordamos amablemente que hoy es la fecha programada para el pago de tu saldo',
    titulo: 'Calibrar nivelación Anycubic Mono 4',
    asignado_a: 'Juan',
    prioridad: '🔥 URGENTE',
    tipo_tarea: '🎯 Tarea Puntual',
    progreso: 75,
    autor_avance: 'Wendy',
    nota_avance: 'Aplicada primera capa de imprimación y sombras base.',
    insumo_nombre: 'Alcohol Isopropílico 99%',
    unidad: 'L',
    urgencia: '⚠️ URGENTE',
    solicitado_por: 'Juan',
    encargado_compra: 'Wendy',
    items_stock_bajo: '• *Alcohol Isopropílico 99%* (2 L) — ⚠️ Stock bajo\n• *Resina Standard Grey* (150 g) — 🚨 AGOTADO',
    cantidad_items: 2,
    alerta_titulo: '📅 Nueva Reunión / Evento Agendado',
    fecha_hora_evento: '2026-12-05 09:00',
    meet_linea: '🎥 *Google Meet:* https://meet.google.com/abc-defg-hij\n',
    modulo_alerta: 'FINANZAS',
    alerta_descripcion: 'Saldo vencido de cuenta CC-055 ($60.000 COP)',
    calendar_link_linea: '🔗 *Ver en Google Calendar:* https://calendar.google.com',
    hora_actual: new Date().toLocaleTimeString('es-CO'),
    total_num: totalNum,
    abono_num: abonoNum,
    saldo_num: saldoNum,
  };
}
