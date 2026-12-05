import { describe, expect, it } from 'vitest';
import { DEFAULT_MESSAGE_TEMPLATES } from '../data/defaultTemplates';
import {
  formatWhatsAppMarkdownToSafeHtml,
  getTemplateByKey,
  getTemplatesForActivity,
  renderPlantilla,
  resolveDeliveryTemplateKey,
  resolveOTClientTemplateKey,
  resolvePaymentReceiptTemplateKey,
  resolvePosReceiptTemplateKey,
  validateTemplateCriticalVars,
} from '../utils/templateEngine';
import { PlantillaMensaje } from '../types/templates.types';

describe('messagingTemplates templateEngine', () => {
  it('resuelve correctamente las plantillas de entrega según abono y saldo pendiente', () => {
    expect(resolveDeliveryTemplateKey(100000, 0)).toBe('entrega_pagada');
    expect(resolveDeliveryTemplateKey(50000, 50000)).toBe('entrega_con_saldo');
    expect(resolveDeliveryTemplateKey(0, 100000)).toBe('entrega_sin_pago');
  });

  it('nunca envía email tipo pago_total cuando se entrega con saldo pendiente o sin pago', () => {
    const entregaConSaldo = getTemplateByKey(resolveDeliveryTemplateKey(40000, 60000), DEFAULT_MESSAGE_TEMPLATES);
    const entregaSinPago = getTemplateByKey(resolveDeliveryTemplateKey(0, 100000), DEFAULT_MESSAGE_TEMPLATES);
    const entregaPagada = getTemplateByKey(resolveDeliveryTemplateKey(100000, 0), DEFAULT_MESSAGE_TEMPLATES);

    expect(entregaConSaldo.email_tipo).toBe('entrega_con_saldo');
    expect(entregaSinPago.email_tipo).toBe('entrega_sin_pago');
    expect(entregaPagada.email_tipo).toBe('entrega_pagada');

    const renderedSaldo = renderPlantilla(entregaConSaldo, {
      cliente_nombre: 'Laura',
      numero_doc: 'OT-099',
      item_nombre: 'Estatua 20cm',
      total: '$100.000 COP',
      abono: '$40.000 COP',
      saldo_pendiente: '$60.000 COP',
      bre_b: '0090778625',
      nequi: '3202796115',
      titular_cuenta: 'Germán Reyes',
    });

    expect(renderedSaldo.emailType).toBe('entrega_con_saldo');
    expect(renderedSaldo.whatsappText).toContain('$60.000 COP');
    expect(renderedSaldo.whatsappText).not.toContain('PAGADO 100%');
  });

  it('resuelve correctamente las plantillas POS y recibos de pago', () => {
    expect(resolvePosReceiptTemplateKey(120000, 0)).toBe('pos_recibo_pagado');
    expect(resolvePosReceiptTemplateKey(50000, 70000)).toBe('pos_recibo_abono');
    expect(resolvePosReceiptTemplateKey(0, 120000)).toBe('pos_recibo_pendiente');

    expect(resolvePaymentReceiptTemplateKey(0)).toBe('pago_total');
    expect(resolvePaymentReceiptTemplateKey(35000)).toBe('abono_parcial');
  });

  it('resuelve correctamente el estado de OT para cliente', () => {
    expect(resolveOTClientTemplateKey('Entregado', 0, 80000)).toBe('entrega_sin_pago');
    expect(resolveOTClientTemplateKey('Entregado', 40000, 40000)).toBe('entrega_con_saldo');
    expect(resolveOTClientTemplateKey('Entregado', 80000, 0)).toBe('entrega_pagada');
    expect(resolveOTClientTemplateKey('Listo para Entrega', 40000, 40000)).toBe('ot_listo_entrega');
    expect(resolveOTClientTemplateKey('Pintura y Armado', 40000, 40000)).toBe('ot_avance_cliente');
  });

  it('detecta variables críticas eliminadas tanto en WhatsApp como en Correo', () => {
    const base = getTemplateByKey('entrega_con_saldo', DEFAULT_MESSAGE_TEMPLATES);
    expect(validateTemplateCriticalVars(base)).toEqual([]);

    const editedSinSaldo: PlantillaMensaje = {
      ...base,
      whatsapp_body: 'Hola {{cliente_nombre}}, ya entregamos tu orden {{numero_doc}}.',
      email_body: 'Hola {{cliente_nombre}}, entregamos {{numero_doc}}.',
    };
    expect(validateTemplateCriticalVars(editedSinSaldo)).toEqual(['saldo_pendiente']);
  });

  it('filtra plantillas activas por módulo principal, módulos adicionales y general', () => {
    const customPosExtra: PlantillaMensaje = {
      ...getTemplateByKey('cotizacion_oficial', DEFAULT_MESSAGE_TEMPLATES),
      id: 'custom-1',
      clave: 'custom_promo_pos',
      nombre: 'Custom Promo POS',
      audiencia: 'cliente',
      modulo_actividad: 'cotizaciones',
      modulos_adicionales: ['pos'],
      es_sistema: false,
    };
    const customGeneral: PlantillaMensaje = {
      ...customPosExtra,
      id: 'custom-2',
      clave: 'custom_general_cliente',
      nombre: 'Aviso General Cliente',
      modulo_actividad: 'general',
      modulos_adicionales: [],
    };
    const pool = [...DEFAULT_MESSAGE_TEMPLATES, customPosExtra, customGeneral];
    const posCliente = getTemplatesForActivity('pos', 'cliente', pool);

    expect(posCliente.some(t => t.clave === 'pos_recibo_pagado')).toBe(true);
    expect(posCliente.some(t => t.clave === 'custom_promo_pos')).toBe(true);
    expect(posCliente.some(t => t.clave === 'custom_general_cliente')).toBe(true);
  });

  it('convierte Markdown de WhatsApp a HTML seguro escapando etiquetas XSS', () => {
    const html = formatWhatsAppMarkdownToSafeHtml(
      'Hola *Juan* <script>alert(1)</script>\n_Revisa_ ~antes~ ahora.'
    );
    expect(html).toContain('<strong>Juan</strong>');
    expect(html).toContain('<em>Revisa</em>');
    expect(html).toContain('<del>antes</del>');
    expect(html).toContain('<br>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });
});
