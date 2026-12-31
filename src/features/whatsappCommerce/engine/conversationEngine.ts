import type { OrdenTrabajo, TarifaTamano, TarifarioCategoria } from '../../../types';
import type {
  WaBotConfig,
  WaCatalogItem,
  WaConversation,
  WaFollowupItem,
  WaInteractiveButton,
  WaMessage,
  WaPaymentMethod,
  WaRequest,
} from '../types/waCommerce.types';
import { formatOutboundForChannel } from '../adapters/channelAdapters';
import {
  addItemToWaCart,
  calculateCartTotals,
  filterCatalogItems,
  formatCartSummaryText,
  getCatalogCategories,
} from './catalogEngine';
import { calculatePreliminary3DQuote } from './preliminaryQuoteEngine';
import { buildFollowupSchedule, cancelPendingFollowupsForRequest } from './followupScheduler';
import { extractIntentHeuristic } from './aiAssistantService';
import { makeWaUuid } from '../services/waCommerceSyncService';

export interface ProcessMessageInput {
  conversation: WaConversation;
  text: string;
  buttonId?: string;
  mediaUrl?: string;
  mediaKind?: 'reference' | 'receipt';
  config: WaBotConfig;
  catalogItems: WaCatalogItem[];
  tarifasTamanos: TarifaTamano[];
  tarifarioCategorias: TarifarioCategoria[];
  paymentMethods: WaPaymentMethod[];
  ordenes: OrdenTrabajo[];
  requests: WaRequest[];
  followups: WaFollowupItem[];
  webCatalogUrl?: string;
  now?: Date;
}

export interface ProcessMessageOutput {
  conversation: WaConversation;
  inboundMessage: WaMessage;
  outboundMessages: WaMessage[];
  createdRequest?: WaRequest;
  updatedRequest?: WaRequest;
  followups: WaFollowupItem[];
  suppressedByHumanMode: boolean;
}

function generateRequestCode(prefix: 'PRE' | 'PED' | 'COT'): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tail = String(Date.now()).slice(-3);
  return `WA-${prefix}-${tail}${rand.slice(0, 2)}`;
}

export function buildMainMenuButtons(config: WaBotConfig): WaInteractiveButton[] {
  const buttons: WaInteractiveButton[] = [];
  if (config.capabilities.catalog_retail) {
    buttons.push({ id: 'MENU_CATALOGO', title: 'Ver catálogo stock', description: 'Entrega inmediata' });
  }
  if (config.capabilities.custom_quote) {
    buttons.push({ id: 'MENU_COT3D', title: 'Cotizar figura 3D', description: 'Precio preliminar rápido' });
  }
  if (config.capabilities.order_tracking) {
    buttons.push({ id: 'MENU_RASTREO', title: 'Estado de mi pedido', description: 'Consulta por OT o celular' });
  }
  buttons.push({ id: 'MENU_HUMANO', title: 'Hablar con asesor', description: 'Atención del equipo' });
  return buttons;
}

export function formatPaymentMethodsMessage(methods: WaPaymentMethod[]): string {
  const active = methods.filter(m => m.activo);
  if (active.length === 0) {
    return 'Aún no hay llaves de pago activas configuradas. Un asesor te compartirá los datos de pago por este mismo chat.';
  }
  const lines = ['Medios y llaves de pago disponibles:'];
  active.forEach(m => {
    lines.push(`• ${m.nombre}${m.titular ? ` (${m.titular})` : ''}: ${m.identificador || m.payment_link}`);
    if (m.instrucciones) lines.push(`  _${m.instrucciones}_`);
    if (m.payment_link && m.identificador) lines.push(`  Link: ${m.payment_link}`);
  });
  lines.push('');
  lines.push('Cuando realices el pago, envíanos la foto del comprobante por aquí para validación manual.');
  return lines.join('\n');
}

function makeBotMsg(
  convId: string,
  body: string,
  config: WaBotConfig,
  buttons: WaInteractiveButton[] = [],
  nowIso: string,
  extraMeta: Record<string, unknown> = {}
): WaMessage {
  const formatted = formatOutboundForChannel(body, config.channel_provider, buttons);
  return {
    id: makeWaUuid(),
    conversation_id: convId,
    direction: 'outbound',
    sender_type: 'bot',
    sender_name: config.store_name,
    message_type: buttons.length > 0 ? 'interactive' : 'text',
    body: formatted.text,
    metadata_json: {
      buttons,
      channel_payload: formatted.nativePayload,
      ...extraMeta,
    },
    created_at: nowIso,
  };
}

function resolveNumberedMenuChoice(
  text: string,
  options: WaInteractiveButton[]
): string | undefined {
  const trimmed = (text || '').trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const idx = Number(trimmed) - 1;
  return options[idx]?.id;
}

export function processIncomingCustomerMessage(input: ProcessMessageInput): ProcessMessageOutput {
  const now = input.now || new Date();
  const nowIso = now.toISOString();
  const { config } = input;
  const cleanText = (input.text || '').trim();
  const lower = cleanText.toLowerCase();

  let conv: WaConversation = {
    ...input.conversation,
    context_json: { ...(input.conversation.context_json || {}) },
  };
  let followups = [...input.followups];
  const outboundMessages: WaMessage[] = [];
  let createdRequest: WaRequest | undefined;
  let updatedRequest: WaRequest | undefined;

  const inboundMessage: WaMessage = {
    id: makeWaUuid(),
    conversation_id: conv.id,
    direction: 'inbound',
    sender_type: 'client',
    sender_name: conv.customer_name,
    message_type: input.mediaUrl ? 'image' : 'text',
    body: cleanText || (input.mediaKind === 'receipt' ? 'Comprobante de pago adjunto' : 'Imagen adjunta'),
    media_url: input.mediaUrl || null,
    metadata_json: input.buttonId ? { source: 'button', button_id: input.buttonId } as any : {},
    created_at: nowIso,
  };

  // Verificar si el control humano ya superó auto_resume_hours
  if (conv.control_mode === 'HUMANO' && conv.handoff_at) {
    const resumeHours = Math.max(1, Number(config.handoff_config.auto_resume_hours || 24));
    const elapsedHours = (now.getTime() - new Date(conv.handoff_at).getTime()) / 3600_000;
    if (elapsedHours >= resumeHours) {
      conv.control_mode = 'BOT';
      conv.handoff_reason = '';
      conv.handoff_at = null;
      conv.current_step = 'MENU_PRINCIPAL';
    }
  }

  // Si está en control humano o el bot está apagado, no interrumpir
  if (conv.control_mode === 'HUMANO' || !config.enabled) {
    conv.unread_count = (conv.unread_count || 0) + 1;
    conv.last_message_preview = inboundMessage.body.slice(0, 120);
    conv.last_message_at = nowIso;
    return {
      conversation: conv,
      inboundMessage,
      outboundMessages,
      followups,
      suppressedByHumanMode: conv.control_mode === 'HUMANO',
    };
  }

  const menuButtons = buildMainMenuButtons(config);
  let effectiveAction = input.buttonId || '';
  if (!effectiveAction && conv.current_step === 'MENU_PRINCIPAL') {
    effectiveAction = resolveNumberedMenuChoice(cleanText, menuButtons) || '';
  }

  const reply = (body: string, buttons: WaInteractiveButton[] = [], meta: Record<string, unknown> = {}) => {
    const msg = makeBotMsg(conv.id, body, config, buttons, nowIso, meta);
    outboundMessages.push(msg);
  };

  const triggerHandoff = (reason: string, customerReply: string) => {
    conv.control_mode = 'HUMANO';
    conv.current_step = 'ATENCION_HUMANA';
    conv.handoff_reason = reason;
    conv.handoff_at = nowIso;
    conv.assigned_to = config.handoff_config.notify_operator_name || 'Germán';
    conv.unread_count = (conv.unread_count || 0) + 1;
    reply(customerReply);
  };

  const showMenu = (prefix?: string) => {
    conv.current_step = 'MENU_PRINCIPAL';
    const welcome = prefix ? `${prefix}\n\n${config.welcome_message}` : config.welcome_message;
    reply(welcome, menuButtons);
  };

  // Comando universal para volver al menú principal
  if (effectiveAction === 'MENU_INICIO' || /^(menu|menú|inicio|hola|buenas|cancelar)$/i.test(lower)) {
    if (/^(hola|buenas|menu|menú|inicio|cancelar)$/i.test(lower) || effectiveAction === 'MENU_INICIO') {
      showMenu();
      conv.last_message_preview = outboundMessages[outboundMessages.length - 1]?.body.slice(0, 120) || '';
      conv.last_message_at = nowIso;
      return { conversation: conv, inboundMessage, outboundMessages, followups, suppressedByHumanMode: false };
    }
  }

  // Recepción de comprobante de pago desde cualquier paso
  const heuristic = extractIntentHeuristic(cleanText);
  if (
    input.mediaKind === 'receipt' ||
    (input.mediaUrl && conv.current_step === 'ESPERANDO_COMPROBANTE') ||
    (heuristic.intent === 'payment_receipt' && conv.context_json.active_request_id)
  ) {
    const targetReq = input.requests.find(r => r.id === conv.context_json.active_request_id);
    if (targetReq) {
      updatedRequest = {
        ...targetReq,
        estado: 'PAGO_POR_VERIFICAR',
        comprobante_url: input.mediaUrl || targetReq.comprobante_url || 'comprobante-pendiente',
        updated_at: nowIso,
      };
      followups = cancelPendingFollowupsForRequest(followups, targetReq.id);
    }
    triggerHandoff(
      `Comprobante de pago recibido (${conv.context_json.active_request_code || 'sin código'})`,
      `¡Gracias! Recibimos tu comprobante${conv.context_json.active_request_code ? ` para ${conv.context_json.active_request_code}` : ''}. ${config.handoff_config.notify_operator_name || 'Nuestro equipo'} lo validará manualmente y te confirmará por este chat.`
    );
    conv.last_message_preview = outboundMessages[outboundMessages.length - 1]?.body.slice(0, 120) || '';
    conv.last_message_at = nowIso;
    return {
      conversation: conv,
      inboundMessage,
      outboundMessages,
      updatedRequest,
      followups,
      suppressedByHumanMode: false,
    };
  }

  // Atajos globales (botones menú o intención heurística)
  if (effectiveAction === 'MENU_HUMANO' || heuristic.intent === 'human') {
    triggerHandoff(
      'Cliente solicitó hablar con un asesor',
      `¡Listo! Ya pausé el asistente automático y notifiqué a ${config.handoff_config.notify_operator_name || 'un asesor'}. En breve te responderá por aquí.`
    );
  } else if (effectiveAction === 'MENU_RASTREO' || (conv.current_step === 'MENU_PRINCIPAL' && heuristic.intent === 'order_status' && !heuristic.slots.order_code)) {
    conv.current_step = 'RASTREO_PEDIDO';
    reply('Escríbeme el número de tu orden (ej: OT-012) o simplemente "buscar" para revisar con tu número de teléfono.', [
      { id: 'MENU_INICIO', title: 'Volver al menú' },
    ]);
  } else if (
    conv.current_step === 'RASTREO_PEDIDO' ||
    (!effectiveAction && conv.current_step === 'MENU_PRINCIPAL' && heuristic.slots.order_code)
  ) {
    const codeQuery = (heuristic.slots.order_code || cleanText).trim().toUpperCase();
    const digits = conv.phone.replace(/\D/g, '').slice(-7);
    const matches = input.ordenes.filter(o => {
      const num = String(o.numero_ot || '').toUpperCase();
      const tel = String(o.cliente_telefono || '').replace(/\D/g, '');
      return (codeQuery && num.includes(codeQuery)) || (digits.length >= 7 && tel.endsWith(digits));
    });
    if (matches.length > 0) {
      const lines = matches.slice(0, 3).map(o => {
        const saldo = Number(o.saldo_pendiente || 0);
        return `• ${o.numero_ot} — Estado: *${o.estado}*${saldo > 0 ? ` | Saldo: $${saldo.toLocaleString('es-CO')}` : ' | Pagado'}`;
      });
      reply(`Esto encontré sobre tu pedido:\n${lines.join('\n')}`, [
        { id: 'MENU_HUMANO', title: 'Hablar con asesor' },
        { id: 'MENU_INICIO', title: 'Volver al menú' },
      ]);
    } else {
      reply(`No encontré una orden activa con "${cleanText}". Si quieres, te paso con un asesor para revisarlo.`, [
        { id: 'MENU_HUMANO', title: 'Hablar con asesor' },
        { id: 'MENU_INICIO', title: 'Volver al menú' },
      ]);
    }
    conv.current_step = 'MENU_PRINCIPAL';
  } else if (effectiveAction === 'MENU_CATALOGO' || (conv.current_step === 'MENU_PRINCIPAL' && heuristic.intent === 'catalog')) {
    if (!config.capabilities.catalog_retail) {
      showMenu('Por ahora esta tienda no tiene catálogo en stock habilitado.');
    } else {
      const cats = getCatalogCategories(input.catalogItems);
      if (cats.length === 0) {
        reply('En este momento no tenemos unidades disponibles en stock inmediato. ¿Quieres cotizar algo personalizado o hablar con un asesor?', [
          { id: 'MENU_COT3D', title: 'Cotizar figura 3D' },
          { id: 'MENU_HUMANO', title: 'Hablar con asesor' },
        ]);
      } else {
        conv.current_step = 'CATALOGO_CATEGORIAS';
        const webHint =
          config.capabilities.catalog_web_bridge && input.webCatalogUrl
            ? `\n\nTambién puedes ver fotos y armar tu carrito en nuestro mini-catálogo web:\n${input.webCatalogUrl}`
            : '';
        reply(
          `Estos productos tienen stock disponible. Elige una categoría:${webHint}`,
          cats.slice(0, 8).map(c => ({ id: `CAT_${c}`, title: c }))
        );
      }
    }
  } else if (conv.current_step === 'CATALOGO_CATEGORIAS' || effectiveAction.startsWith('CAT_')) {
    const selectedCat = effectiveAction.startsWith('CAT_')
      ? effectiveAction.replace(/^CAT_/, '')
      : cleanText.toUpperCase();
    const items = filterCatalogItems(input.catalogItems, { category: selectedCat });
    if (items.length === 0) {
      reply(`No hay stock en "${selectedCat}". Elige otra categoría o vuelve al menú.`, [
        { id: 'MENU_CATALOGO', title: 'Ver categorías' },
        { id: 'MENU_INICIO', title: 'Volver al menú' },
      ]);
    } else {
      conv.context_json.selected_category = selectedCat;
      conv.current_step = 'CATALOGO_PRODUCTOS';
      const lines = items.slice(0, 6).map(
        i => `• ${i.nombre} — $${i.precio_unitario.toLocaleString('es-CO')} (disp: ${i.stock_actual})`
      );
      reply(
        `Disponibles en *${selectedCat}*:\n${lines.join('\n')}\n\nToca un producto para agregarlo al carrito:`,
        [
          ...items.slice(0, 6).map(i => ({ id: `ADD_${i.id}`, title: i.nombre.slice(0, 20) })),
          { id: 'CART_VIEW', title: 'Ver carrito' },
        ]
      );
    }
  } else if (effectiveAction.startsWith('ADD_') || conv.current_step === 'CATALOGO_PRODUCTOS') {
    const prodId = effectiveAction.startsWith('ADD_') ? effectiveAction.replace(/^ADD_/, '') : '';
    const product = prodId
      ? input.catalogItems.find(i => i.id === prodId)
      : filterCatalogItems(input.catalogItems, {
          category: conv.context_json.selected_category,
          query: cleanText,
        })[0];

    if (effectiveAction === 'CART_VIEW') {
      const cart = conv.context_json.cart || [];
      conv.current_step = 'CATALOGO_CARRITO';
      reply(formatCartSummaryText(cart, 'POR_DEFINIR', config.delivery_config), [
        { id: 'CART_CHECKOUT', title: 'Continuar' },
        { id: 'MENU_CATALOGO', title: 'Seguir viendo' },
        { id: 'CART_CLEAR', title: 'Vaciar carrito' },
      ]);
    } else if (!product) {
      reply('No encontré ese producto con stock disponible. Elige uno de los botones o escribe el nombre exacto.', [
        { id: 'MENU_CATALOGO', title: 'Ver categorías' },
        { id: 'MENU_INICIO', title: 'Volver al menú' },
      ]);
    } else {
      const cart = addItemToWaCart(
        conv.context_json.cart || [],
        product,
        1,
        conv.customer_tier,
        config.capabilities.customer_tiers
      );
      conv.context_json.cart = cart;
      conv.current_step = 'CATALOGO_CARRITO';
      reply(
        `Agregado: *${product.nombre}*.\n\n${formatCartSummaryText(cart, 'POR_DEFINIR', config.delivery_config)}`,
        [
          { id: 'CART_CHECKOUT', title: 'Cotizar o comprar' },
          { id: 'MENU_CATALOGO', title: 'Agregar otro' },
          { id: 'CART_CLEAR', title: 'Vaciar carrito' },
        ]
      );
    }
  } else if (effectiveAction === 'CART_CLEAR') {
    conv.context_json.cart = [];
    showMenu('Carrito vaciado.');
  } else if (effectiveAction === 'CART_CHECKOUT' || conv.current_step === 'CATALOGO_CARRITO') {
    const cart = conv.context_json.cart || [];
    if (cart.length === 0) {
      showMenu('Tu carrito aún está vacío.');
    } else {
      conv.current_step = 'CATALOGO_TIPO_ACCION';
      reply('¿Qué deseas hacer con tu selección?', [
        { id: 'INTENT_PEDIDO', title: 'Confirmar compra ahora' },
        { id: 'INTENT_COTIZACION', title: 'Solo cotización' },
        { id: 'MENU_CATALOGO', title: 'Agregar más' },
      ]);
    }
  } else if (effectiveAction === 'INTENT_PEDIDO' || effectiveAction === 'INTENT_COTIZACION' || conv.current_step === 'CATALOGO_TIPO_ACCION') {
    conv.context_json.action_intent =
      effectiveAction === 'INTENT_COTIZACION' ? 'COTIZACION_CATALOGO' : 'PEDIDO_CATALOGO';
    conv.current_step = 'CATALOGO_ENTREGA';
    const buttons: WaInteractiveButton[] = [];
    if (config.delivery_config.enabled) {
      buttons.push({
        id: 'DELIV_DOMICILIO',
        title: `Domicilio (+$${Number(config.delivery_config.default_fee || 0).toLocaleString('es-CO')})`.slice(0, 24),
      });
    }
    if (config.delivery_config.allow_pickup) {
      buttons.push({ id: 'DELIV_RECOGER', title: 'Recoger en tienda' });
    }
    reply('¿Cómo prefieres recibir tu pedido?', buttons);
  } else if (effectiveAction === 'DELIV_DOMICILIO' || effectiveAction === 'DELIV_RECOGER' || conv.current_step === 'CATALOGO_ENTREGA') {
    const isDomicilio = effectiveAction === 'DELIV_DOMICILIO' || /domicilio|env[ií]o/i.test(lower);
    conv.context_json.delivery_type = isDomicilio ? 'DOMICILIO' : 'RECOGER_TIENDA';
    if (isDomicilio) {
      conv.current_step = 'CATALOGO_DIRECCION';
      reply('Compárteme tu dirección y barrio/ciudad para calcular el envío y registrar tu solicitud.');
    } else {
      const cart = conv.context_json.cart || [];
      const { subtotal, deliveryFee, total } = calculateCartTotals(cart, 'RECOGER_TIENDA', config.delivery_config);
      const isOrder = conv.context_json.action_intent !== 'COTIZACION_CATALOGO';
      const code = generateRequestCode(isOrder ? 'PED' : 'COT');
      createdRequest = {
        id: makeWaUuid(),
        code,
        conversation_id: conv.id,
        phone: conv.phone,
        customer_name: conv.customer_name,
        tipo: isOrder ? 'PEDIDO_CATALOGO' : 'COTIZACION_CATALOGO',
        estado: isOrder ? 'PENDIENTE_PAGO' : 'NUEVA',
        items_json: cart,
        custom_specs_json: {},
        entrega_tipo: 'RECOGER_TIENDA',
        direccion_entrega: '',
        barrio_ciudad: '',
        costo_domicilio: deliveryFee,
        subtotal,
        rango_min: 0,
        rango_max: 0,
        total_estimado: total,
        notas_internas: '',
        assigned_to: config.handoff_config.notify_operator_name || 'Germán',
        expires_at: new Date(now.getTime() + (config.followup_config.expiry_hours || 36) * 3600_000).toISOString(),
        created_at: nowIso,
      };
      followups = [...followups, ...buildFollowupSchedule(conv.id, createdRequest.id, config.followup_config, now)];
      conv.context_json.active_request_id = createdRequest.id;
      conv.context_json.active_request_code = code;
      conv.context_json.cart = [];
      conv.current_step = isOrder ? 'ESPERANDO_COMPROBANTE' : 'SEGUIMIENTO_SOLICITUD';
      const summary = formatCartSummaryText(cart, 'RECOGER_TIENDA', config.delivery_config);
      const paymentInfo = isOrder ? `\n\n${formatPaymentMethodsMessage(input.paymentMethods)}` : '';
      reply(
        `¡Solicitud registrada con código *${code}*!\n\n${summary}\nPunto de recogida: ${config.delivery_config.pickup_address}${paymentInfo}`,
        [{ id: 'MENU_INICIO', title: 'Volver al menú' }],
        { request_id: createdRequest.id, request_code: code }
      );
    }
  } else if (conv.current_step === 'CATALOGO_DIRECCION') {
    const cart = conv.context_json.cart || [];
    const { subtotal, deliveryFee, total } = calculateCartTotals(cart, 'DOMICILIO', config.delivery_config);
    const isOrder = conv.context_json.action_intent !== 'COTIZACION_CATALOGO';
    const code = generateRequestCode(isOrder ? 'PED' : 'COT');
    createdRequest = {
      id: makeWaUuid(),
      code,
      conversation_id: conv.id,
      phone: conv.phone,
      customer_name: conv.customer_name,
      tipo: isOrder ? 'PEDIDO_CATALOGO' : 'COTIZACION_CATALOGO',
      estado: isOrder ? 'PENDIENTE_PAGO' : 'NUEVA',
      items_json: cart,
      custom_specs_json: {},
      entrega_tipo: 'DOMICILIO',
      direccion_entrega: cleanText,
      barrio_ciudad: '',
      costo_domicilio: deliveryFee,
      subtotal,
      rango_min: 0,
      rango_max: 0,
      total_estimado: total,
      notas_internas: '',
      assigned_to: config.handoff_config.notify_operator_name || 'Germán',
      expires_at: new Date(now.getTime() + (config.followup_config.expiry_hours || 36) * 3600_000).toISOString(),
      created_at: nowIso,
    };
    followups = [...followups, ...buildFollowupSchedule(conv.id, createdRequest.id, config.followup_config, now)];
    conv.context_json.active_request_id = createdRequest.id;
    conv.context_json.active_request_code = code;
    conv.context_json.cart = [];
    conv.current_step = isOrder ? 'ESPERANDO_COMPROBANTE' : 'SEGUIMIENTO_SOLICITUD';
    const summary = formatCartSummaryText(cart, 'DOMICILIO', config.delivery_config);
    const paymentInfo = isOrder ? `\n\n${formatPaymentMethodsMessage(input.paymentMethods)}` : '';
    reply(
      `¡Listo! Registramos tu solicitud *${code}*.\nDirección: ${cleanText}\n\n${summary}${paymentInfo}`,
      [{ id: 'MENU_INICIO', title: 'Volver al menú' }],
      { request_id: createdRequest.id, request_code: code }
    );
  } else if (effectiveAction === 'MENU_COT3D' || (conv.current_step === 'MENU_PRINCIPAL' && heuristic.intent === 'custom_3d')) {
    if (!config.capabilities.custom_quote) {
      showMenu('Esta tienda no tiene cotización personalizada habilitada.');
    } else {
      conv.context_json.custom_3d = {
        ...(conv.context_json.custom_3d || {}),
        ...(heuristic.slots.altura_cm ? { altura_cm: heuristic.slots.altura_cm } : {}),
        ...(heuristic.slots.tecnologia ? { tecnologia: heuristic.slots.tecnologia } : {}),
        ...(heuristic.slots.acabado ? { acabado: heuristic.slots.acabado } : {}),
        ...(heuristic.slots.cantidad ? { cantidad: heuristic.slots.cantidad } : {}),
        ...(cleanText && effectiveAction !== 'MENU_COT3D' ? { descripcion_referencia: cleanText } : {}),
      };
      conv.current_step = 'COT3D_CATEGORIA';
      const cats = input.tarifarioCategorias.filter(c => c.activo !== false);
      const buttons =
        cats.length > 0
          ? cats.slice(0, 6).map(c => ({ id: `COTCAT_${c.slug}`, title: c.nombre.slice(0, 20) }))
          : [
              { id: 'COTCAT_figuras', title: 'Figura coleccionable' },
              { id: 'COTCAT_bustos', title: 'Busto / Escultura' },
              { id: 'COTCAT_llaveros', title: 'Llavero / Accesorio' },
            ];
      reply('¡Genial! Para darte una cotización preliminar rápida, elige la categoría del proyecto:', buttons);
    }
  } else if (conv.current_step === 'COT3D_CATEGORIA' || effectiveAction.startsWith('COTCAT_')) {
    const slug = effectiveAction.startsWith('COTCAT_')
      ? effectiveAction.replace(/^COTCAT_/, '')
      : cleanText.toLowerCase();
    const cat = input.tarifarioCategorias.find(c => c.slug.toLowerCase() === slug.toLowerCase());
    conv.context_json.custom_3d = {
      ...(conv.context_json.custom_3d || {}),
      categoria_slug: cat?.slug || slug,
      categoria_nombre: cat?.nombre || cleanText || slug,
    };
    if (conv.context_json.custom_3d.descripcion_referencia && conv.context_json.custom_3d.altura_cm) {
      conv.current_step = 'COT3D_TECNOLOGIA';
      reply('¿En qué material prefieres imprimirla?', [
        { id: 'TEC_SLA', title: 'Resina UV (HD)' },
        { id: 'TEC_FDM', title: 'Filamento (FDM)' },
      ]);
    } else {
      conv.current_step = 'COT3D_REFERENCIA';
      reply('Envíanos una foto de referencia o cuéntanos qué personaje/pieza quieres (si tienes link o STL también sirve).');
    }
  } else if (conv.current_step === 'COT3D_REFERENCIA') {
    conv.context_json.custom_3d = {
      ...(conv.context_json.custom_3d || {}),
      descripcion_referencia: cleanText || 'Referencia enviada por imagen',
      ...(input.mediaUrl ? { referencia_imagen_url: input.mediaUrl } : {}),
    };
    conv.current_step = 'COT3D_ALTURA';
    reply('¿Qué altura aproximada deseas en centímetros? (ej: 10, 15, 20, 25)');
  } else if (conv.current_step === 'COT3D_ALTURA') {
    const numMatch = cleanText.match(/(\d+(?:[.,]\d+)?)/);
    const altura = numMatch ? Math.max(2, Math.min(80, Number(numMatch[1].replace(',', '.')))) : 12;
    conv.context_json.custom_3d = { ...(conv.context_json.custom_3d || {}), altura_cm: altura };
    conv.current_step = 'COT3D_TECNOLOGIA';
    reply(`Perfecto (${altura} cm). ¿En qué material la prefieres?`, [
      { id: 'TEC_SLA', title: 'Resina UV (HD)' },
      { id: 'TEC_FDM', title: 'Filamento (FDM)' },
    ]);
  } else if (conv.current_step === 'COT3D_TECNOLOGIA' || effectiveAction === 'TEC_SLA' || effectiveAction === 'TEC_FDM') {
    conv.context_json.custom_3d = {
      ...(conv.context_json.custom_3d || {}),
      tecnologia: effectiveAction === 'TEC_FDM' || /filamento|fdm|pla/i.test(lower) ? 'FDM_FILAMENTO' : 'SLA_RESINA',
    };
    conv.current_step = 'COT3D_ACABADO';
    reply('¿Qué acabado deseas?', [
      { id: 'ACAB_PINTADO', title: 'Pintado a mano' },
      { id: 'ACAB_CRUDO', title: 'Sin pintar (Crudo)' },
    ]);
  } else if (conv.current_step === 'COT3D_ACABADO' || effectiveAction === 'ACAB_PINTADO' || effectiveAction === 'ACAB_CRUDO') {
    conv.context_json.custom_3d = {
      ...(conv.context_json.custom_3d || {}),
      acabado: effectiveAction === 'ACAB_CRUDO' || /crudo|sin pintar/i.test(lower) ? 'CRUDO' : 'PINTADO',
    };
    conv.current_step = 'COT3D_TIENE_STL';
    reply('¿Ya tienes el archivo 3D (.STL / .OBJ)?', [
      { id: 'STL_SI', title: 'Sí tengo STL' },
      { id: 'STL_NO', title: 'No, buscar/modelar' },
    ]);
  } else if (conv.current_step === 'COT3D_TIENE_STL' || effectiveAction === 'STL_SI' || effectiveAction === 'STL_NO') {
    conv.context_json.custom_3d = {
      ...(conv.context_json.custom_3d || {}),
      tiene_stl: effectiveAction === 'STL_SI' || /^s[ií]/i.test(lower),
    };
    conv.current_step = 'COT3D_CANTIDAD';
    reply('¿Cuántas unidades necesitas? (escribe un número, ej: 1)');
  } else if (conv.current_step === 'COT3D_CANTIDAD') {
    const qtyMatch = cleanText.match(/(\d+)/);
    const cantidad = qtyMatch ? Math.max(1, Math.min(500, Number(qtyMatch[1]))) : 1;
    conv.context_json.custom_3d = { ...(conv.context_json.custom_3d || {}), cantidad };
    conv.current_step = 'COT3D_CIUDAD_URGENCIA';
    reply('Último dato: ¿desde qué ciudad nos escribes y si tienes fecha límite / urgencia? (ej: Bogotá, sin afán)');
  } else if (conv.current_step === 'COT3D_CIUDAD_URGENCIA') {
    const urgente = /urgente|mañana|r[aá]pido|esta semana|express|ya/i.test(lower);
    const specs = {
      ...(conv.context_json.custom_3d || {}),
      ciudad: cleanText,
      urgente,
    };
    const quote = calculatePreliminary3DQuote(specs, input.tarifasTamanos, input.tarifarioCategorias);
    specs.tarifa_referencia_id = quote.tarifa_referencia_id;
    specs.tarifa_referencia_nombre = quote.tarifa_referencia_nombre;
    specs.tiempo_estimado = quote.tiempo_estimado;

    const code = generateRequestCode('PRE');
    createdRequest = {
      id: makeWaUuid(),
      code,
      conversation_id: conv.id,
      phone: conv.phone,
      customer_name: conv.customer_name,
      tipo: 'COTIZACION_PRELIMINAR',
      estado: 'NUEVA',
      items_json: [],
      custom_specs_json: specs,
      entrega_tipo: 'POR_DEFINIR',
      direccion_entrega: '',
      barrio_ciudad: cleanText,
      costo_domicilio: 0,
      subtotal: quote.precio_sugerido_base,
      rango_min: quote.rango_min,
      rango_max: quote.rango_max,
      total_estimado: quote.precio_sugerido_base,
      notas_internas: quote.desglose_factores.join(' | '),
      assigned_to: config.handoff_config.notify_operator_name || 'Germán',
      expires_at: new Date(now.getTime() + (config.followup_config.expiry_hours || 36) * 3600_000).toISOString(),
      created_at: nowIso,
    };
    followups = [...followups, ...buildFollowupSchedule(conv.id, createdRequest.id, config.followup_config, now)];
    conv.context_json.active_request_id = createdRequest.id;
    conv.context_json.active_request_code = code;
    conv.context_json.custom_3d = {};
    conv.current_step = 'SEGUIMIENTO_SOLICITUD';
    conv.unread_count = (conv.unread_count || 0) + 1;

    reply(
      `✅ Solicitud *${code}* enviada a revisión de ${config.handoff_config.notify_operator_name || 'nuestro equipo'}.\n\n${quote.mensaje_cliente}`,
      [
        { id: 'MENU_HUMANO', title: 'Hablar con asesor' },
        { id: 'MENU_INICIO', title: 'Volver al menú' },
      ],
      { request_id: createdRequest.id, request_code: code }
    );
  } else {
    showMenu('No estoy seguro de haberte entendido, pero aquí tienes las opciones rápidas:');
  }

  conv.last_message_preview = outboundMessages[outboundMessages.length - 1]?.body.slice(0, 120) || inboundMessage.body.slice(0, 120);
  conv.last_message_at = nowIso;

  return {
    conversation: conv,
    inboundMessage,
    outboundMessages,
    createdRequest,
    updatedRequest,
    followups,
    suppressedByHumanMode: false,
  };
}
