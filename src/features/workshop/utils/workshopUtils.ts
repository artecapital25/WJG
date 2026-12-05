import { 
  OrdenTrabajo, 
  EstadoOT, 
  EstadoSTL, 
  ConfiguracionTaller, 
  Cotizacion,
  EnlaceReferenciaCompra
} from '../../../types';
import { formatWhatsAppPhone } from '../../../services/whatsappService';
import { findTeamContactByName } from '../../../services/messaging';
import { UsuarioTaller } from '../../../types/usuarios.types';
import { HandoffConfig } from '../types/workshop.types';
import {
  buildContextFromOT,
  getTemplateByKey,
  renderPlantilla,
  resolveDeliveryTemplateKey,
  resolveOTClientTemplateKey
} from '../../messagingTemplates';

export const ETAPAS: EstadoOT[] = [
  'En Cola',
  'Imprimiendo',
  'Curado',
  'Pintura y Armado',
  'Control de Calidad',
  'Listo para Entrega'
];

export const TODAS_LAS_ETAPAS: EstadoOT[] = [
  ...ETAPAS,
  'Entregado'
];

export const ESTADOS_STL: EstadoSTL[] = [
  'Modelado Pendiente',
  'Diseñado por Germán',
  'Laminado por Juan',
  'En Impresora',
  'Impreso'
];

export function normalizarEstadoOT(estado: any): EstadoOT {
  if (!estado) return 'En Cola';
  const s = String(estado).toUpperCase().trim();
  if (s === 'ENTREGADO') return 'Entregado';
  if (s === 'EN_COLA_OT' || s === 'EN COLA' || s === 'COTIZACION') return 'En Cola';
  if (s === 'IMPRESION' || s === 'IMPRIMIENDO') return 'Imprimiendo';
  if (s === 'CURADO' || s === 'LAVADO_CURADO') return 'Curado';
  if (s === 'PINTADO_ARMADO' || s === 'PINTURA Y ARMADO' || s === 'PINTURA') return 'Pintura y Armado';
  if (s === 'CONTROL_CALIDAD' || s === 'CONTROL DE CALIDAD') return 'Control de Calidad';
  if (s === 'LISTO PARA ENTREGA' || s === 'TERMINADO') return 'Listo para Entrega';
  return 'En Cola';
}

export function getSiguienteEstado(actual: any): EstadoOT | null {
  const norm = normalizarEstadoOT(actual);
  if (norm === 'Listo para Entrega') return 'Entregado';
  if (norm === 'Entregado') return null;
  const idx = ETAPAS.indexOf(norm);
  if (idx >= 0 && idx < ETAPAS.length - 1) {
    return ETAPAS[idx + 1];
  }
  return null;
}

export function getHandoffConfig(
  ot: OrdenTrabajo,
  config: ConfiguracionTaller,
  usuarios?: UsuarioTaller[]
): HandoffConfig {
  const juan = findTeamContactByName('Juan', usuarios);
  const wendy = findTeamContactByName('Wendy', usuarios);
  const german = findTeamContactByName('Germán', usuarios);
  const telJuan = juan?.telefonoE164 || '573217273025';
  const telWendy = wendy?.telefonoE164 || '573204814702';
  const telGerman = german?.telefonoE164 || '573503443140';

  const estadoNorm = normalizarEstadoOT(ot.estado || (ot as any).estado_actual);
  switch (estadoNorm) {
    case 'En Cola': {
      const destNombre = juan?.nombreCorto || 'Juan';
      const tpl = getTemplateByKey('ot_pase_impresion');
      const rendered = tpl
        ? renderPlantilla(tpl, buildContextFromOT(ot, config, undefined, destNombre))
        : null;
      return {
        label: 'Pasar a Juan (Impresión)',
        nombre: destNombre,
        telefono: telJuan,
        correo: juan?.correo,
        icono: '🖨️',
        title: `Notificar a ${destNombre} (+${telJuan}) para preparar archivo e iniciar impresión 3D`,
        templateKey: 'ot_pase_impresion',
        emailSubject: rendered?.emailSubject,
        emailType: rendered?.emailType,
        emailBadge: rendered?.emailBadge,
        emailTitle: rendered?.emailTitle,
        emailBody: rendered?.emailBody,
        emailCtaLabel: rendered?.emailCtaLabel,
        accentTone: rendered?.accentTone,
        mensaje:
          rendered?.whatsappText ||
          `👋 ¡Hola ${destNombre}! 🖨️\nTe paso la orden *${ot.numero_ot}* (*${ot.item_nombre}*) para impresión en *WJGEEKS 3D*.`
      };
    }

    case 'Imprimiendo': {
      const destNombre = juan?.nombreCorto || 'Juan';
      const tpl = getTemplateByKey('ot_pase_curado');
      const rendered = tpl
        ? renderPlantilla(tpl, buildContextFromOT(ot, config, undefined, destNombre))
        : null;
      return {
        label: 'Avisar Curado (Juan)',
        nombre: destNombre,
        telefono: telJuan,
        correo: juan?.correo,
        icono: '☀️',
        title: `Notificar a ${destNombre} (+${telJuan}) para desmonte de máquina, lavado y curado UV`,
        templateKey: 'ot_pase_curado',
        emailSubject: rendered?.emailSubject,
        emailType: rendered?.emailType,
        emailBadge: rendered?.emailBadge,
        emailTitle: rendered?.emailTitle,
        emailBody: rendered?.emailBody,
        emailCtaLabel: rendered?.emailCtaLabel,
        accentTone: rendered?.accentTone,
        mensaje:
          rendered?.whatsappText ||
          `👋 ¡Hola ${destNombre}! ☀️🧪\nLa pieza de la orden *${ot.numero_ot}* (${ot.item_nombre}) pasa a lavado y curado UV.`
      };
    }

    case 'Curado': {
      const destNombre = wendy?.nombreCorto || 'Wendy';
      const tpl = getTemplateByKey('ot_pase_pintura');
      const rendered = tpl
        ? renderPlantilla(tpl, buildContextFromOT(ot, config, undefined, destNombre))
        : null;
      return {
        label: 'Pasar a Wendy (Pintura)',
        nombre: destNombre,
        telefono: telWendy,
        correo: wendy?.correo,
        icono: '🎨',
        title: `Notificar a ${destNombre} (+${telWendy}) para lijado, acabados y pintura`,
        templateKey: 'ot_pase_pintura',
        emailSubject: rendered?.emailSubject,
        emailType: rendered?.emailType,
        emailBadge: rendered?.emailBadge,
        emailTitle: rendered?.emailTitle,
        emailBody: rendered?.emailBody,
        emailCtaLabel: rendered?.emailCtaLabel,
        accentTone: rendered?.accentTone,
        mensaje:
          rendered?.whatsappText ||
          `👋 ¡Hola ${destNombre}! 🎨✨\nLa pieza de la orden *${ot.numero_ot}* completó curado UV y pasa a acabados y pintura.`
      };
    }

    case 'Pintura y Armado': {
      const tpl = getTemplateByKey('ot_pase_calidad');
      const rendered = tpl
        ? renderPlantilla(tpl, buildContextFromOT(ot, config, undefined, 'Equipo Taller'))
        : null;
      return {
        label: 'Pasar a Calidad (Equipo)',
        nombre: 'Equipo Tripartito (Grupo Taller)',
        telefono: telGerman,
        correo: german?.correo,
        isGrupoEquipo: true,
        icono: '🔍',
        title: 'Notificar al Grupo Taller / Equipo (Juan, Wendy, Germán) para control de calidad',
        templateKey: 'ot_pase_calidad',
        emailSubject: rendered?.emailSubject,
        emailType: rendered?.emailType,
        emailBadge: rendered?.emailBadge,
        emailTitle: rendered?.emailTitle,
        emailBody: rendered?.emailBody,
        emailCtaLabel: rendered?.emailCtaLabel,
        accentTone: rendered?.accentTone,
        mensaje:
          rendered?.whatsappText ||
          `🚨 [CONTROL DE CALIDAD WJG] 🔍\nLa orden *${ot.numero_ot}* (${ot.item_nombre}) requiere inspección de calidad.`
      };
    }

    case 'Control de Calidad': {
      const destNombre = german?.nombreCorto || 'Germán';
      const tpl = getTemplateByKey('ot_pase_cobranzas');
      const rendered = tpl
        ? renderPlantilla(tpl, buildContextFromOT(ot, config, undefined, destNombre))
        : null;
      return {
        label: 'Pasar a Germán (Cobranzas)',
        nombre: destNombre,
        telefono: telGerman,
        correo: german?.correo,
        icono: '💰',
        title: `Notificar a ${destNombre} (+${telGerman}) para cobro y despacho`,
        templateKey: 'ot_pase_cobranzas',
        emailSubject: rendered?.emailSubject,
        emailType: rendered?.emailType,
        emailBadge: rendered?.emailBadge,
        emailTitle: rendered?.emailTitle,
        emailBody: rendered?.emailBody,
        emailCtaLabel: rendered?.emailCtaLabel,
        accentTone: rendered?.accentTone,
        mensaje:
          rendered?.whatsappText ||
          `👋 ¡Hola ${destNombre}! 💼📦\nLa orden *${ot.numero_ot}* (${ot.item_nombre}) superó calidad. Saldo pendiente: $${(ot.saldo_pendiente || 0).toLocaleString('es-CO')} COP.`
      };
    }

    default: { // 'Listo para Entrega' -> Entrega al cliente (diferencia si pagó total, abono parcial o sin pago)
      const deliveryKey = resolveDeliveryTemplateKey(ot.abono || 0, ot.saldo_pendiente || 0);
      const tpl = getTemplateByKey(deliveryKey);
      const ctx = buildContextFromOT(ot, config);
      const rendered = tpl ? renderPlantilla(tpl, ctx) : null;
      return {
        label: 'Avisar a Cliente',
        nombre: ot.cliente_nombre || 'Cliente',
        telefono: formatWhatsAppPhone(ot.cliente_telefono || ''),
        isCliente: true,
        icono: '📦',
        title:
          (ot.saldo_pendiente || 0) > 0
            ? 'Notificar entrega al cliente CON SALDO PENDIENTE (WhatsApp y Correo)'
            : 'Enviar aviso de entrega pagada al cliente por WhatsApp y Correo',
        templateKey: deliveryKey,
        emailSubject: rendered?.emailSubject,
        emailType: rendered?.emailType,
        emailBadge: rendered?.emailBadge,
        emailTitle: rendered?.emailTitle,
        emailBody: rendered?.emailBody,
        emailCtaLabel: rendered?.emailCtaLabel,
        accentTone: rendered?.accentTone,
        mensaje:
          rendered?.whatsappText ||
          `👋 ¡Hola *${ot.cliente_nombre || 'Cliente'}*! Un cordial saludo desde *WJGEEKS 3D* 🚀\n\nTe informamos que tu pedido está *LISTO PARA ENTREGA*:\n📋 *Orden:* ${ot.numero_ot}\n🛠️ *Pieza:* ${ot.item_nombre}\n💰 *Saldo pendiente:* $${(ot.saldo_pendiente || 0).toLocaleString('es-CO')} COP`
      };
    }
  }
}

export function buildClienteNotificationMessage(
  ot: OrdenTrabajo,
  trackingUrl: string,
  config?: ConfiguracionTaller
): string {
  const tplKey = resolveOTClientTemplateKey(ot.estado, ot.abono || 0, ot.saldo_pendiente || 0);
  const tpl = getTemplateByKey(tplKey);
  if (tpl) {
    const ctx = buildContextFromOT(ot, config, trackingUrl);
    return renderPlantilla(tpl, ctx).whatsappText;
  }

  return `👋 ¡Hola *${ot.cliente_nombre}*! 
Desde el taller de *WJGEEKS 3D* te informamos sobre el avance de tu orden:

📦 *Orden de Trabajo:* ${ot.numero_ot} (${ot.cotizacion_numero})
🛠️ *Pieza:* ${ot.item_nombre} (Cant: ${ot.cantidad})
🚦 *Estado Actual:* *${ot.estado}* ✨

🔍 Sigue el avance de tu pieza en vivo aquí:
${trackingUrl}

¡Te mantendremos al tanto! 🚀`;
}

export function resolveLinksDeOT(ot: OrdenTrabajo, cotizaciones: Cotizacion[] = []): EnlaceReferenciaCompra[] {
  if (ot.enlaces_compra && ot.enlaces_compra.length > 0) {
    return ot.enlaces_compra;
  }
  if (ot.cotizacion_numero || ot.cotizacion_id) {
    const parentCot = cotizaciones.find(c => 
      (ot.cotizacion_id && c.id === ot.cotizacion_id) || 
      (ot.cotizacion_numero && c.numero_cot === ot.cotizacion_numero)
    );
    if (parentCot && parentCot.items) {
      const matchingItem = parentCot.items.find(it => 
        it.nombre_item?.toLowerCase().trim() === ot.item_nombre?.toLowerCase().trim()
      );
      if (matchingItem?.enlaces_compra && matchingItem.enlaces_compra.length > 0) {
        return matchingItem.enlaces_compra;
      }
    }
  }
  return [];
}
