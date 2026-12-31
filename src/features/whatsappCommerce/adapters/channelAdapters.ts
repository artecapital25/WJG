import type {
  WaChannelProvider,
  WaInteractiveButton,
} from '../types/waCommerce.types';

export interface OutboundChannelPayload {
  provider: WaChannelProvider;
  text: string;
  buttons?: WaInteractiveButton[];
  nativePayload: unknown;
}

/**
 * Formatea una misma respuesta del bot para cualquiera de los 3 adaptadores:
 * - `meta_cloud_api`: botones interactivos nativos de WhatsApp Cloud API (máx. 3 botones) o lista interactiva.
 * - `baileys_gateway`: menú numerado limpio (`1.`, `2.`, `3.`) compatible con WhatsApp tradicional.
 * - `simulator`: objeto enriquecido para el simulador visual dentro de la app.
 */
export function formatOutboundForChannel(
  body: string,
  provider: WaChannelProvider,
  buttons: WaInteractiveButton[] = [],
  listTitle = 'Opciones disponibles'
): OutboundChannelPayload {
  if (provider === 'meta_cloud_api') {
    if (buttons.length > 0 && buttons.length <= 3) {
      return {
        provider,
        text: body,
        buttons,
        nativePayload: {
          messaging_product: 'whatsapp',
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: body },
            action: {
              buttons: buttons.map(b => ({
                type: 'reply',
                reply: { id: b.id, title: b.title.slice(0, 20) },
              })),
            },
          },
        },
      };
    }

    if (buttons.length > 3) {
      return {
        provider,
        text: body,
        buttons,
        nativePayload: {
          messaging_product: 'whatsapp',
          type: 'interactive',
          interactive: {
            type: 'list',
            body: { text: body },
            action: {
              button: listTitle.slice(0, 20),
              sections: [
                {
                  title: listTitle.slice(0, 24),
                  rows: buttons.slice(0, 10).map(b => ({
                    id: b.id,
                    title: b.title.slice(0, 24),
                    description: (b.description || '').slice(0, 72),
                  })),
                },
              ],
            },
          },
        },
      };
    }

    return {
      provider,
      text: body,
      nativePayload: {
        messaging_product: 'whatsapp',
        type: 'text',
        text: { body },
      },
    };
  }

  if (provider === 'baileys_gateway') {
    const numbered =
      buttons.length > 0
        ? `\n\n${buttons.map((b, i) => `${i + 1}. ${b.title}`).join('\n')}\n\nResponde con el número de tu opción.`
        : '';
    return {
      provider,
      text: `${body}${numbered}`,
      buttons,
      nativePayload: { text: `${body}${numbered}` },
    };
  }

  return {
    provider: 'simulator',
    text: body,
    buttons,
    nativePayload: { body, buttons, listTitle },
  };
}
