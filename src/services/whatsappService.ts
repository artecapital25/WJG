import { Cotizacion, CuentaCobro, ConfiguracionTaller } from '../types';
import { LEYENDA_IVA_CERO } from '../features/cotizador/utils/pricingCalculator';
import { WhatsAppGatewayService } from './whatsappGatewayService';
import { WhatsAppNotificationService } from './whatsappNotificationService';
import { toast } from '../components/ui/ToastProvider';
import {
  buildContextFromCotizacion,
  buildContextFromCuentaCobro,
  buildContextFromSolicitudInsumo,
  buildContextFromTarea,
  getTemplateByKey,
  renderPlantilla
} from '../features/messagingTemplates';

export function formatWhatsAppPhone(phone: string): string {
  // Strip non-digits
  const clean = phone.replace(/\D/g, '');
  // If Colombia without country code, prepend 57
  if (clean.length === 10 && clean.startsWith('3')) {
    return `57${clean}`;
  }
  return clean;
}

export function generateCotizacionWhatsAppText(
  cotizacion: Cotizacion,
  config: ConfiguracionTaller
): string {
  const esParcial = cotizacion.estado === 'Parcial' || cotizacion.items.some(i => i.datos_pendientes);
  const tplKey = esParcial ? 'cotizacion_parcial' : 'cotizacion_oficial';
  const tpl = getTemplateByKey(tplKey);
  if (tpl) {
    return renderPlantilla(tpl, buildContextFromCotizacion(cotizacion, config)).whatsappText;
  }

  const itemsText = cotizacion.items
    .map((item) => {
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
          ? (item.lista_empaques && item.lista_empaques.length > 0 ? `📦 Empaque: ${item.lista_empaques.map(e => e.nombre).join(', ')}` : '📦 Empaque: Sí')
          : '📦 Empaque: Sin empaque especial';

      const procesosVisibles = (item.maquinas_involucradas || [])
        .filter(m => 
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

      return `• *${item.nombre_item}${tagTec}* (Cant: ${item.cantidad}) - $${item.precio_total.toLocaleString('es-CO')} COP\n  ${descMedidas}\n  _(${txtPintura} • ${txtEmpaque})_${txtProcesos}`;
    })
    .join('\n');

  const lineasNotas = (cotizacion.notas || 'No incluye transporte fuera del perímetro urbano.')
    .split('\n')
    .map(l => l.trim())
    .map(l => l.replace(/-{2,}/g, '-').replace(/-\s*-+/g, '-'))
    .map(l => l.replace(/^[-•*–—\s]+/, '').trim())
    .filter(Boolean);

  const notasFormateadas = lineasNotas.length > 0
    ? lineasNotas.map(l => `• ${l}`).join('\n')
    : '• No incluye transporte fuera del perímetro urbano.\n• Fabricación inicia tras confirmación del 50% de anticipo.';

  return `👋 ¡Hola *${cotizacion.cliente.nombre}*!

Te compartimos la ${esParcial ? '*cotización preliminar/parcial*' : '*cotización oficial*'} de *WJGEEKS 3D* 🚀:

📄 *Cotización N°:* ${cotizacion.numero_cot}${esParcial ? ' _(🟡 Parcial / Pendiente Slicer)_' : ''}
📅 *Fecha:* ${cotizacion.fecha}
⏱️ *Tiempo estimado de entrega:* ${cotizacion.tiempo_entrega_estimado}

🛠️ *Detalle de piezas:*
${itemsText}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal ítems:* $${cotizacion.subtotal.toLocaleString('es-CO')} COP
${cotizacion.descuento_porcentaje > 0 ? `🏷️ *Descuento comercial (${cotizacion.descuento_porcentaje}%):* -$${(cotizacion.descuento_monto ?? Math.round((cotizacion.subtotal * cotizacion.descuento_porcentaje) / 100)).toLocaleString('es-CO')} COP\n` : ''}${cotizacion.iva_porcentaje && cotizacion.iva_porcentaje > 0 ? `🏛️ *IVA (${cotizacion.iva_porcentaje}%):* +$${(cotizacion.iva_monto ?? Math.round(((cotizacion.subtotal - (cotizacion.descuento_monto || 0)) * cotizacion.iva_porcentaje) / 100)).toLocaleString('es-CO')} COP\n` : `🏛️ *IVA (0%):* $0 COP _(${LEYENDA_IVA_CERO})_\n`}💵 *TOTAL:* $${cotizacion.total.toLocaleString('es-CO')} COP
━━━━━━━━━━━━━━━━━━━━
${esParcial ? '\n⚠️ *AVISO:* Cotización preliminar. Los gramos de resina y dimensiones finales se confirmarán al abrir y laminar los modelos 3D en el programa de corte.\n' : ''}
📝 *Notas y Condiciones:*
${notasFormateadas}

📲 *Contacto:* ${config.telefono_contacto} | Instagram: ${config.instagram}
¡Quedamos atentos a tus comentarios! ✨🖨️`;
}

export function generateCotizacionWhatsAppUrl(
  cotizacion: Cotizacion,
  config: ConfiguracionTaller
): string {
  const phone = formatWhatsAppPhone(cotizacion.cliente.telefono);
  const mensaje = generateCotizacionWhatsAppText(cotizacion, config);
  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`;
}

export function generateCuentaCobroWhatsAppText(
  cuenta: CuentaCobro,
  config: ConfiguracionTaller
): string {
  const tpl = getTemplateByKey('cuenta_cobro');
  if (tpl) {
    return renderPlantilla(tpl, buildContextFromCuentaCobro(cuenta, config)).whatsappText;
  }
  const subtotalCc = cuenta.subtotal || cuenta.total;
  const ivaPct = cuenta.iva_porcentaje || 0;
  const ivaMonto = cuenta.iva_monto || 0;

  return `👋 Estimado/a *${cuenta.cliente.nombre}*,

Te enviamos la cuenta de cobro correspondiente a tu pedido en *WJGEEKS 3D* 🎨📦:

📋 *Cuenta de Cobro N°:* ${cuenta.numero_cc}
🔖 *Ref. Cotización:* ${cuenta.cotizacion_numero}
📅 *Fecha:* ${cuenta.fecha_emision}
🛠️ *Concepto:* ${cuenta.items_resumen}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal:* $${subtotalCc.toLocaleString('es-CO')} COP
${ivaPct > 0 ? `🏛️ *IVA (${ivaPct}%):* +$${ivaMonto.toLocaleString('es-CO')} COP\n` : `🏛️ *IVA (0%):* $0 COP _(${LEYENDA_IVA_CERO})_\n`}💵 *Total del Pedido:* $${cuenta.total.toLocaleString('es-CO')} COP
✅ *Abono Realizado:* $${cuenta.abono.toLocaleString('es-CO')} COP
⏳ *SALDO PENDIENTE:* $${cuenta.saldo_pendiente.toLocaleString('es-CO')} COP
━━━━━━━━━━━━━━━━━━━━

📲 *Medios de Pago Oficiales:*
• *Bre-B (Llave única):* ${config.bre_b || '0090778625'} (Titular: ${config.titular_cuenta || 'WJGEEKS 3D PRO'})
• *Nequi:* ${config.nequi || '3202796115'} (Titular: ${config.titular_cuenta || 'WJGEEKS 3D PRO'})
• *Régimen:* Régimen Simple / No Responsable de IVA

Por favor envíanos tu comprobante para coordinar el despacho inmediato. ¡Muchas gracias por tu compra! ✨🚀`;
}

export function generateCuentaCobroWhatsAppUrl(
  cuenta: CuentaCobro,
  config: ConfiguracionTaller
): string {
  const phone = formatWhatsAppPhone(cuenta.cliente.telefono);
  const mensaje = generateCuentaCobroWhatsAppText(cuenta, config);
  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`;
}

export async function openWhatsApp(
  url: string, 
  explicitPhone?: string, 
  explicitMsg?: string
): Promise<boolean> {
  let targetPhone = explicitPhone;
  let targetMsg = explicitMsg;

  if (!targetPhone || !targetMsg) {
    try {
      // 1. Caso wa.me/12345?text=...
      const matchWaMe = url.match(/wa\.me\/([0-9+]+)(?:\?text=([^&#]*))?/);
      if (matchWaMe) {
        targetPhone = matchWaMe[1]?.replace(/\D/g, '');
        if (matchWaMe[2]) {
          targetMsg = decodeURIComponent(matchWaMe[2].replace(/\+/g, '%20'));
        }
      }
      // 2. Caso api.whatsapp.com/send?phone=...&text=...
      if (!targetPhone || !targetMsg) {
        try {
          const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
          const p = parsed.searchParams.get('phone');
          const t = parsed.searchParams.get('text');
          if (p && !targetPhone) targetPhone = p.replace(/\D/g, '');
          if (t && !targetMsg) targetMsg = t;
        } catch (_) {}
      }
    } catch (_) {}
  }

  // Si el envío automático está habilitado, intentar despachar en segundo plano
  if (targetPhone && targetMsg) {
    try {
      const cfg = WhatsAppGatewayService.getConfig();
      if (cfg.autoSendEnabled) {
        const res = await WhatsAppGatewayService.sendTextMessage(targetPhone, targetMsg);
        if (res.success) {
          toast.success(`WhatsApp despachado automáticamente (+57 320 2796115)`);

          // Registrar en auditoría de base de datos
          try {
            await WhatsAppNotificationService.registrarAuditoriaEnvio(
              {
                destinatarioTelefono: targetPhone,
                contenido: targetMsg,
                tipo: 'general'
              },
              'enviado',
              'whatsapp_qr_gateway'
            );
          } catch (_) {}

          return true;
        }
      }
    } catch (_) {}
  }

  // Fallback transparente al navegador / app móvil
  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return false;
}

export interface MiembroEquipoWJG {
  id: string;
  nombre: 'Germán' | 'Juan' | 'Wendy';
  telefono: string;
  telefonoLimpio: string;
  rol: string;
}

export const EQUIPO_WJG: Record<'german' | 'juan' | 'wendy', MiembroEquipoWJG> = {
  german: {
    id: 'german',
    nombre: 'Germán',
    telefono: '3503443140',
    telefonoLimpio: '573503443140',
    rol: 'Dirección & Modelado 3D'
  },
  juan: {
    id: 'juan',
    nombre: 'Juan',
    telefono: '3217273025',
    telefonoLimpio: '573217273025',
    rol: 'Taller & Impresión 3D'
  },
  wendy: {
    id: 'wendy',
    nombre: 'Wendy',
    telefono: '3204814702',
    telefonoLimpio: '573204814702',
    rol: 'Administración & Compras'
  }
};

export const LISTA_MIEMBROS_WJG: MiembroEquipoWJG[] = [
  EQUIPO_WJG.german,
  EQUIPO_WJG.juan,
  EQUIPO_WJG.wendy
];

export function generateTareaWhatsAppUrl(
  tarea: { titulo: string; descripcion?: string; asignado_a: string; prioridad: string; tipo: string; frecuencia?: string; fecha_creacion?: string },
  telefonoDestino: string,
  destinatarioNombre?: string
): string {
  const tpl = getTemplateByKey('tarea_asignada');
  let mensaje = '';
  if (tpl) {
    const ctx = buildContextFromTarea(
      {
        id: 'tarea-wa',
        titulo: tarea.titulo,
        descripcion: tarea.descripcion,
        asignado_a: tarea.asignado_a as any,
        prioridad: tarea.prioridad as any,
        tipo: tarea.tipo as any,
        frecuencia: tarea.frecuencia as any,
        completada: false,
        fecha_creacion: tarea.fecha_creacion || new Date().toISOString().slice(0, 10),
      },
      undefined,
      undefined,
      destinatarioNombre
    );
    mensaje = renderPlantilla(tpl, ctx).whatsappText;
  } else {
    const prioridadEmoji = tarea.prioridad === 'urgente' ? '🔥 URGENTE' : tarea.prioridad === 'alta' ? '⚠️ ALTA' : '📌 Normal';
    const tipoTexto = tarea.tipo === 'periodica' ? `🔄 Rutina ${tarea.frecuencia || 'periódica'}` : '🎯 Tarea Puntual';
    mensaje =
`👋 ¡Hola${destinatarioNombre ? ` *${destinatarioNombre}*` : ''}!
Desde el panel de *WJGEEKS 3D* te compartimos esta tarea de equipo:

📋 *Tarea:* ${tarea.titulo}
👤 *Asignado a:* ${tarea.asignado_a}
🚦 *Prioridad:* ${prioridadEmoji}
🏷️ *Tipo:* ${tipoTexto}
📅 *Fecha:* ${tarea.fecha_creacion || new Date().toISOString().slice(0, 10)}
${tarea.descripcion ? `\n📝 *Detalles:* \n${tarea.descripcion}\n` : ''}
¡Muchas gracias por mantener la producción al 100%! 🚀🖨️`;
  }

  const phoneFormatted = formatWhatsAppPhone(telefonoDestino);
  return `https://wa.me/${phoneFormatted}?text=${encodeURIComponent(mensaje)}`;
}

export function generateSOSInsumoWhatsAppUrl(
  solicitud: { insumo_nombre: string; cantidad: number; unidad: string; urgencia: string; solicitado_por: string; encargado_compra: string; enlace_compra?: string; notas?: string },
  telefonoDestino: string,
  destinatarioNombre?: string
): string {
  const tpl = getTemplateByKey('sos_insumo_creada');
  let mensaje = '';
  if (tpl) {
    const ctx = buildContextFromSolicitudInsumo({
      id: 'sos-wa',
      insumo_nombre: solicitud.insumo_nombre,
      cantidad: solicitud.cantidad,
      unidad: solicitud.unidad,
      urgencia: solicitud.urgencia as any,
      estado: 'pendiente',
      solicitado_por: solicitud.solicitado_por as any,
      encargado_compra: solicitud.encargado_compra as any,
      enlace_compra: solicitud.enlace_compra,
      notas: solicitud.notas,
      fecha_solicitud: new Date().toISOString().slice(0, 10),
    });
    if (destinatarioNombre) ctx.destinatario_nombre = destinatarioNombre;
    mensaje = renderPlantilla(tpl, ctx).whatsappText;
  } else {
    const urgenciaEmoji = solicitud.urgencia === 'taller_detenido' ? '🚨 ¡TALLER DETENIDO!' : solicitud.urgencia === 'urgente' ? '⚠️ URGENTE' : '📦 Normal';
    mensaje =
`👋 ¡Hola${destinatarioNombre ? ` *${destinatarioNombre}*` : ''}!
Desde el taller de *WJGEEKS 3D* te enviamos una solicitud de insumos / orden de compra:

🛒 *Insumo requerido:* ${solicitud.insumo_nombre}
🔢 *Cantidad:* ${solicitud.cantidad} ${solicitud.unidad}
🚦 *Nivel de Urgencia:* ${urgenciaEmoji}
👤 *Solicitado por:* ${solicitud.solicitado_por}
💼 *Encargado:* ${solicitud.encargado_compra}

${solicitud.enlace_compra ? `🔗 *Enlace de compra sugerido:* ${solicitud.enlace_compra}\n` : ''}${solicitud.notas ? `📝 *Observación:* ${solicitud.notas}\n` : ''}
Por favor confirmar la compra para mantener la producción al día. ¡Muchas gracias! ✨🚀`;
  }

  const phoneFormatted = formatWhatsAppPhone(telefonoDestino);
  return `https://wa.me/${phoneFormatted}?text=${encodeURIComponent(mensaje)}`;
}

