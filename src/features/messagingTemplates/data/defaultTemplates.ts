import {
  PlantillaMensaje,
  TemplateModuloActividad,
  TemplateVariableMeta,
} from '../types/templates.types';

export const MODULOS_ACTIVIDAD_META: Record<
  TemplateModuloActividad,
  { label: string; badge: string; descripcion: string }
> = {
  cotizaciones: {
    label: '📄 Cotizaciones',
    badge: 'Cotizaciones',
    descripcion: 'Envío de cotizaciones oficiales, parciales y revisión interna',
  },
  pos: {
    label: '⚡ POS Express',
    badge: 'POS Express',
    descripcion: 'Recibos de venta rápida (pagada, abono parcial o pendiente)',
  },
  taller_ot: {
    label: '🛠️ Taller & Entregas (OT)',
    badge: 'Taller / OT',
    descripcion: 'Avances al cliente, entregas (pagada/saldo/sin pago) y pases de turno',
  },
  cobranzas: {
    label: '💳 Cobranzas & Cuentas',
    badge: 'Cobranzas',
    descripcion: 'Cuentas de cobro, abonos parciales, pagos totales y recordatorios',
  },
  equipo_interno: {
    label: '👥 Equipo & Operaciones',
    badge: 'Equipo',
    descripcion: 'Tareas, bitácora, S.O.S insumos, stock bajo, calendario y alertas',
  },
  general: {
    label: '🌐 General (Disponible en Todos)',
    badge: 'General',
    descripcion: 'Plantillas transversales reutilizables desde cualquier módulo',
  },
};

export const TEMPLATE_VARIABLES_CATALOG: TemplateVariableMeta[] = [
  // Cliente & Doc
  { key: 'cliente_nombre', label: 'Nombre Cliente', example: 'Carlos Andrés Gómez', group: 'Cliente & Doc' },
  { key: 'numero_doc', label: 'N° Documento', example: 'OT-0042', group: 'Cliente & Doc' },
  { key: 'numero_cot', label: 'Ref. Cotización', example: '26-085', group: 'Cliente & Doc' },
  { key: 'numero_ot', label: 'Ref. Orden (OT)', example: 'OT-0042', group: 'Cliente & Doc' },
  { key: 'fecha', label: 'Fecha', example: '2026-12-04', group: 'Cliente & Doc' },
  { key: 'fecha_limite', label: 'Fecha Límite', example: '2026-12-10', group: 'Cliente & Doc' },
  { key: 'link_rastreo', label: 'Link Rastreo / Panel', example: 'https://wjg-lyart.vercel.app/?portal=cliente&ot=OT-0042', group: 'Cliente & Doc' },
  // Finanzas & Pago
  { key: 'total', label: 'Valor Total', example: '$120.000 COP', group: 'Finanzas & Pago' },
  { key: 'abono', label: 'Valor Abonado', example: '$60.000 COP', group: 'Finanzas & Pago' },
  { key: 'saldo_pendiente', label: 'Saldo Pendiente', example: '$60.000 COP', group: 'Finanzas & Pago' },
  { key: 'estado_pago', label: 'Estado de Pago', example: 'Abono Parcial', group: 'Finanzas & Pago' },
  { key: 'metodo_pago', label: 'Método de Pago', example: 'Bre-B', group: 'Finanzas & Pago' },
  { key: 'subtotal', label: 'Subtotal', example: '$120.000 COP', group: 'Finanzas & Pago' },
  { key: 'iva_texto', label: 'Línea IVA', example: '🏛️ *IVA (0%):* $0 COP _(No responsable de IVA)_', group: 'Finanzas & Pago' },
  { key: 'bre_b', label: 'Llave Bre-B', example: '0090778625', group: 'Finanzas & Pago' },
  { key: 'nequi', label: 'Cuenta Nequi', example: '3202796115', group: 'Finanzas & Pago' },
  { key: 'titular_cuenta', label: 'Titular Cuenta', example: 'Germán Reyes', group: 'Finanzas & Pago' },
  // Taller & Pieza
  { key: 'item_nombre', label: 'Pieza / Producto', example: 'Figura Goku SSJ4 Resina 8K (18 cm)', group: 'Taller & Pieza' },
  { key: 'items_detalle', label: 'Listado de Ítems', example: '• Figura Goku SSJ4 (Cant: 1) - $120.000 COP', group: 'Taller & Pieza' },
  { key: 'cantidad', label: 'Cantidad', example: '1', group: 'Taller & Pieza' },
  { key: 'estado_ot', label: 'Estado en Taller', example: 'Listo para Entrega', group: 'Taller & Pieza' },
  { key: 'tiempo_entrega', label: 'Tiempo Entrega', example: '4 días hábiles', group: 'Taller & Pieza' },
  { key: 'resina_material', label: 'Material / Resina', example: 'Anycubic Standard Grey 8K', group: 'Taller & Pieza' },
  { key: 'maquina_nombre', label: 'Máquina', example: 'Anycubic MONO 4', group: 'Taller & Pieza' },
  { key: 'notas', label: 'Notas / Detalles', example: 'Incluye base imantada y caja protectora', group: 'Taller & Pieza' },
  // Equipo & Agenda
  { key: 'destinatario_nombre', label: 'Destinatario', example: 'Juan', group: 'Equipo & Agenda' },
  { key: 'titulo', label: 'Título / Asunto', example: 'Calibrar eje Z Mono 4', group: 'Equipo & Agenda' },
  { key: 'asignado_a', label: 'Responsable', example: 'Wendy', group: 'Equipo & Agenda' },
  { key: 'prioridad', label: 'Prioridad', example: '🔥 URGENTE', group: 'Equipo & Agenda' },
  { key: 'progreso', label: 'Progreso %', example: '75', group: 'Equipo & Agenda' },
  { key: 'insumo_nombre', label: 'Insumo', example: 'Alcohol Isopropílico 99%', group: 'Equipo & Agenda' },
  { key: 'fecha_hora_evento', label: 'Fecha / Hora Reunión', example: '2026-12-05 09:00', group: 'Equipo & Agenda' },
  { key: 'meet_link', label: 'Link Google Meet', example: 'https://meet.google.com/abc-defg-hij', group: 'Equipo & Agenda' },
];

export const DEFAULT_MESSAGE_TEMPLATES: PlantillaMensaje[] = [
  // ============================================================================
  // OLA 1 — PLANTILLAS DE CARA AL CLIENTE (14 PLANTILLAS OFICIALES)
  // ============================================================================
  {
    id: '11111111-1111-4111-8111-000000000001',
    clave: 'cotizacion_oficial',
    nombre: 'Cotización Oficial al Cliente',
    descripcion: 'Propuesta formal con detalle de piezas, medidas, tiempos y totales.',
    audiencia: 'cliente',
    modulo_actividad: 'cotizaciones',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'cotizacion',
    accent_tone: 'cyan',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*!

Te compartimos la *cotización oficial* de *WJGEEKS 3D* 🚀:

📄 *Cotización N°:* {{numero_doc}}
📅 *Fecha:* {{fecha}}
⏱️ *Tiempo estimado de entrega:* {{tiempo_entrega}}

🛠️ *Detalle de piezas:*
{{items_detalle}}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal ítems:* {{subtotal}}
{{descuento}}{{iva_texto}}💵 *TOTAL:* *{{total}}*
━━━━━━━━━━━━━━━━━━━━

📝 *Notas y Condiciones:*
{{notas}}

📲 *Contacto:* {{telefono_taller}} | Instagram: {{instagram}}
_¡Quedamos atentos a tus comentarios para iniciar tu proyecto!_ ✨🖨️`,
    email_subject: '📄 Cotización Oficial N° {{numero_doc}} — WJGEEKS 3D',
    email_badge: '📄 Cotización de Manufactura 3D',
    email_title: 'Cotización Oficial {{numero_doc}}',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Compartimos el detalle técnico y financiero de tu proyecto en *WJGEEKS 3D*.

🛠️ *Detalle de piezas:*
{{items_detalle}}

⏱️ *Tiempo estimado de entrega:* {{tiempo_entrega}}
📝 *Notas:* {{notas}}`,
    email_cta_label: '🔍 Ver Cotización y Rastreo en Vivo',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'fecha', 'tiempo_entrega', 'items_detalle', 'subtotal', 'total', 'notas'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'total'],
    es_sistema: true,
    activo: true,
    orden: 10,
  },
  {
    id: '11111111-1111-4111-8111-000000000002',
    clave: 'cotizacion_parcial',
    nombre: 'Cotización Preliminar / Parcial',
    descripcion: 'Estimación inicial cuando aún faltan dimensiones o peso final del slicer.',
    audiencia: 'cliente',
    modulo_actividad: 'cotizaciones',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'cotizacion',
    accent_tone: 'amber',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*!

Te compartimos la *cotización preliminar/parcial* de *WJGEEKS 3D* 🚀:

📄 *Cotización N°:* {{numero_doc}} _(🟡 Parcial / Pendiente Slicer)_
📅 *Fecha:* {{fecha}}
⏱️ *Tiempo estimado de entrega:* {{tiempo_entrega}}

🛠️ *Detalle preliminar de piezas:*
{{items_detalle}}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal ítems:* {{subtotal}}
{{descuento}}{{iva_texto}}💵 *TOTAL ESTIMADO:* *{{total}}*
━━━━━━━━━━━━━━━━━━━━

⚠️ *AVISO:* _Cotización preliminar. Los gramos de material y dimensiones finales se confirmarán al abrir y laminar los modelos 3D en el software de corte._

📝 *Notas y Condiciones:*
{{notas}}

📲 *Contacto:* {{telefono_taller}} | Instagram: {{instagram}}
¡Quedamos muy atentos! ✨🖨️`,
    email_subject: '🟡 Cotización Preliminar N° {{numero_doc}} — WJGEEKS 3D',
    email_badge: '🟡 Cotización Preliminar / Parcial',
    email_title: 'Cotización Preliminar {{numero_doc}}',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Esta es una *cotización preliminar* sujeta a confirmación final de medidas y peso en slicer:

{{items_detalle}}

⚠️ _Los valores finales se confirmarán al laminar tu modelo 3D._`,
    email_cta_label: '🔍 Ver Detalle Preliminar',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'items_detalle', 'total', 'tiempo_entrega', 'notas'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'total'],
    es_sistema: true,
    activo: true,
    orden: 20,
  },
  {
    id: '11111111-1111-4111-8111-000000000003',
    clave: 'pos_recibo_pagado',
    nombre: 'Recibo POS — Pagado Total (100%)',
    descripcion: 'Comprobante de venta POS cuando el cliente ya liquidó el 100% del valor.',
    audiencia: 'cliente',
    modulo_actividad: 'pos',
    modulos_adicionales: [],
    condicion_pago: 'pagado_total',
    email_tipo: 'pago_total',
    accent_tone: 'emerald',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! 🎨📦
Te compartimos el comprobante oficial de tu compra en *WJGEEKS 3D*:

🏷️ *Recibo N°:* {{numero_doc}}
🛠️ *Figura / Producto:* {{item_nombre}}
📅 *Fecha:* {{fecha}}{{bloque_ot_pos}}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal:* {{subtotal}}
{{iva_texto}}💵 *Total:* *{{total}}*
✅ *Valor Pagado:* *{{abono}}* ({{metodo_pago}})
🎉 *ESTADO:* *¡PAGADO TOTAL (100%)!*
━━━━━━━━━━━━━━━━━━━━

_¡Muchísimas gracias por tu compra! Esperamos que disfrutes muchísimo tu figura._ ✨🚀`,
    email_subject: '🧾 Comprobante de Compra Pagada {{numero_doc}} — WJGEEKS 3D',
    email_badge: '✅ Compra Pagada al 100%',
    email_title: '¡Gracias por tu compra! Pago Confirmado',
    email_body:
`¡Hola *{{cliente_nombre}}*! 🎉

Confirmamos tu compra *{{numero_doc}}* por *{{item_nombre}}* con pago *100% liquidado* mediante *{{metodo_pago}}*.

_¡Muchas gracias por apoyar nuestro taller de impresión 3D!_ ✨`,
    email_cta_label: '🔍 Ver Comprobante',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'fecha', 'total', 'abono', 'metodo_pago'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'total', 'abono'],
    es_sistema: true,
    activo: true,
    orden: 30,
  },
  {
    id: '11111111-1111-4111-8111-000000000004',
    clave: 'pos_recibo_abono',
    nombre: 'Recibo POS — Con Abono Parcial',
    descripcion: 'Comprobante POS cuando el cliente dio un abono inicial y queda saldo pendiente.',
    audiencia: 'cliente',
    modulo_actividad: 'pos',
    modulos_adicionales: [],
    condicion_pago: 'abono_parcial',
    email_tipo: 'abono_parcial',
    accent_tone: 'amber',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! 🎨📦
Te compartimos el comprobante de tu pedido en *WJGEEKS 3D*:

🏷️ *Recibo N°:* {{numero_doc}}
🛠️ *Figura / Producto:* {{item_nombre}}
📅 *Fecha:* {{fecha}}{{bloque_ot_pos}}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal:* {{subtotal}}
{{iva_texto}}💵 *Total del Pedido:* {{total}}
✅ *Abono Recibido:* *{{abono}}* ({{metodo_pago}})
⏳ *SALDO PENDIENTE:* *{{saldo_pendiente}}*
━━━━━━━━━━━━━━━━━━━━
{{bloque_fecha_limite}}
💳 *Medios de Pago Oficiales:*
• *Bre-B (Llave única):* {{bre_b}}
• *Nequi:* {{nequi}} ({{titular_cuenta}})

_Por favor envíanos tu soporte una vez completes el saldo pendiente. ¡Gracias por tu confianza!_ ✨🚀`,
    email_subject: '💳 Recibo {{numero_doc}} — Abono Parcial y Saldo Pendiente',
    email_badge: '💳 Abono Parcial • Saldo Pendiente',
    email_title: 'Comprobante de Pedido con Saldo Pendiente',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Registramos tu pedido *{{numero_doc}}* (*{{item_nombre}}*) con un abono parcial de *{{abono}}* ({{metodo_pago}}).

⏳ *Saldo pendiente por cancelar:* *{{saldo_pendiente}}*

📲 *Medios de pago:* Bre-B *{{bre_b}}* o Nequi *{{nequi}}* ({{titular_cuenta}}).`,
    email_cta_label: '🔍 Ver Detalle de Pedido',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'abono', 'saldo_pendiente', 'fecha_limite', 'bre_b', 'nequi'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'abono', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 40,
  },
  {
    id: '11111111-1111-4111-8111-000000000005',
    clave: 'pos_recibo_pendiente',
    nombre: 'Recibo POS — Sin Pago / Crédito ($0 Abonado)',
    descripcion: 'Comprobante POS cuando la venta se registra a crédito sin abono inicial.',
    audiencia: 'cliente',
    modulo_actividad: 'pos',
    modulos_adicionales: [],
    condicion_pago: 'sin_pago',
    email_tipo: 'cuenta_cobro',
    accent_tone: 'danger',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! 🎨📦
Te compartimos el resumen de tu pedido registrado en *WJGEEKS 3D*:

🏷️ *Recibo N°:* {{numero_doc}}
🛠️ *Figura / Producto:* {{item_nombre}}
📅 *Fecha:* {{fecha}}{{bloque_ot_pos}}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal:* {{subtotal}}
{{iva_texto}}💵 *Total del Pedido:* {{total}}
⚪ *Abono Recibido:* $0 COP
🔴 *SALDO PENDIENTE TOTAL:* *{{saldo_pendiente}}*
━━━━━━━━━━━━━━━━━━━━
{{bloque_fecha_limite}}
💳 *Medios de Pago Oficiales:*
• *Bre-B (Llave única):* {{bre_b}}
• *Nequi:* {{nequi}} ({{titular_cuenta}})

_Este documento corresponde a un pedido con pago pendiente. Por favor envíanos el comprobante cuando realices la transferencia._ ✨`,
    email_subject: '📋 Resumen de Pedido {{numero_doc}} — Pago Pendiente ({{saldo_pendiente}})',
    email_badge: '⏳ Pago Pendiente ($0 Abonado)',
    email_title: 'Resumen de Pedido con Pago Pendiente',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Registramos tu pedido *{{numero_doc}}* (*{{item_nombre}}*) en modalidad pendiente de pago.

🔴 *Saldo total pendiente:* *{{saldo_pendiente}}*

📲 *Medios de pago:* Bre-B *{{bre_b}}* o Nequi *{{nequi}}* ({{titular_cuenta}}).
_Por favor envíanos el soporte cuando efectúes el pago._`,
    email_cta_label: '💳 Ver Resumen y Medios de Pago',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'saldo_pendiente', 'fecha_limite', 'bre_b', 'nequi'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 50,
  },
  {
    id: '11111111-1111-4111-8111-000000000006',
    clave: 'ot_avance_cliente',
    nombre: 'Avance de Producción en Taller (Cliente)',
    descripcion: 'Informa al cliente el estado actual de su pieza durante impresión, curado, pintura o calidad.',
    audiencia: 'cliente',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'avance_ot',
    accent_tone: 'purple',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*!
Desde el taller de *WJGEEKS 3D* te informamos sobre el avance de tu orden:

📦 *Orden de Trabajo:* {{numero_doc}} ({{numero_cot}})
🛠️ *Pieza:* {{item_nombre}} (Cant: {{cantidad}})
🚦 *Estado Actual:* *{{estado_ot}}* ✨

{{etapa_detalle}}

🔍 *Sigue el avance de tu pieza en vivo aquí:*
{{link_rastreo}}

_¡Te mantendremos al tanto de cada etapa!_ 🚀`,
    email_subject: '🛠️ Avance de tu Pedido {{numero_doc}} ({{estado_ot}}) — WJGEEKS 3D',
    email_badge: '🛠️ Avance de Producción 3D',
    email_title: 'Actualización de tu Pedido {{numero_doc}}',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Tu pieza *{{item_nombre}}* se encuentra actualmente en la etapa *{{estado_ot}}*.

{{etapa_detalle}}

Puedes seguir el progreso en tiempo real desde nuestro portal de rastreo.`,
    email_cta_label: '🔍 Seguir Pieza en Vivo',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'estado_ot', 'etapa_detalle', 'link_rastreo'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'estado_ot'],
    es_sistema: true,
    activo: true,
    orden: 60,
  },
  {
    id: '11111111-1111-4111-8111-000000000007',
    clave: 'ot_listo_entrega',
    nombre: 'Pedido Terminado — Listo para Entrega',
    descripcion: 'Notifica al cliente cuando la pieza supera control de calidad y está lista para recoger o despachar.',
    audiencia: 'cliente',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'pieza_terminada',
    accent_tone: 'cyan',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! Un cordial saludo desde *WJGEEKS 3D* 🚀

🎉 *¡Tu pedido está terminado y LISTO PARA ENTREGA!*
📋 *Orden:* {{numero_doc}}
🛠️ *Pieza:* {{item_nombre}} (Cant: {{cantidad}})
💰 *Total:* {{total}}
💵 *Abonado:* {{abono}}
⏳ *Saldo pendiente:* *{{saldo_pendiente}}*

{{bloque_medios_pago}}
🔍 *Ver rastreo:* {{link_rastreo}}
_¡Escríbenos para coordinar la entrega o envío inmediato!_ ✨📦`,
    email_subject: '🎉 ¡Tu pieza 3D está lista para entrega! — Orden {{numero_doc}}',
    email_badge: '✨ ¡Producción Finalizada 100%!',
    email_title: '¡Tu Pedido está Listo para Entrega!',
    email_body:
`¡Hola *{{cliente_nombre}}*! 🎉

Tu pieza *{{item_nombre}}* superó nuestro control de calidad y ya está *lista para entrega*.

💰 *Estado de cuenta:* Abonado *{{abono}}* • Saldo pendiente: *{{saldo_pendiente}}*.

Escríbenos por WhatsApp para coordinar la entrega o despacho.`,
    email_cta_label: '🔍 Ver Detalle de Entrega',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'abono', 'saldo_pendiente', 'link_rastreo', 'bre_b', 'nequi'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 70,
  },
  {
    id: '11111111-1111-4111-8111-000000000008',
    clave: 'entrega_pagada',
    nombre: 'Entrega Confirmada — Pagado 100%',
    descripcion: 'Confirmación final de entrega cuando el cliente ya canceló la totalidad del pedido.',
    audiencia: 'cliente',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['pos'],
    condicion_pago: 'pagado_total',
    email_tipo: 'entrega_pagada',
    accent_tone: 'emerald',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! Un saludo muy especial desde *WJGEEKS 3D* 🚀

✅ *ENTREGA CONFIRMADA — PAGADO 100%*
Confirmamos la entrega satisfactoria de tu pedido:

📋 *Orden / Ref:* {{numero_doc}}
🛠️ *Pieza:* {{item_nombre}} (Cant: {{cantidad}})
💵 *Total Pagado:* *{{total}}* ({{metodo_pago}})
🎉 *Saldo Pendiente:* *$0 COP*

_¡Muchísimas gracias por confiar en nuestro arte y manufactura 3D! Si compartes fotos en redes etiquétanos en @wjgeeks3d._ ✨📸`,
    email_subject: '✅ Pedido Entregado (Pagado 100%) {{numero_doc}} — WJGEEKS 3D',
    email_badge: '✅ Entrega Confirmada • Pagado 100%',
    email_title: '¡Pedido Entregado! Gracias por tu compra',
    email_body:
`¡Hola *{{cliente_nombre}}*! 🎉

Confirmamos la entrega de tu pieza *{{item_nombre}}* (*{{numero_doc}}*) con pago *100% liquidado* (*{{total}}*).

_¡Muchas gracias por confiar en WJGEEKS 3D! Esperamos que disfrutes muchísimo tu figura._ ✨`,
    email_cta_label: '🔍 Ver Resumen de tu Pedido',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'metodo_pago'],
    variables_criticas: ['cliente_nombre', 'numero_doc'],
    es_sistema: true,
    activo: true,
    orden: 80,
  },
  {
    id: '11111111-1111-4111-8111-000000000009',
    clave: 'entrega_con_saldo',
    nombre: 'Entrega Realizada — Con Saldo Pendiente',
    descripcion: 'Constancia de entrega cuando el cliente ya recibió su pieza pero aún tiene un saldo pendiente.',
    audiencia: 'cliente',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['pos', 'cobranzas'],
    condicion_pago: 'abono_parcial',
    email_tipo: 'entrega_con_saldo',
    accent_tone: 'amber',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! Un cordial saludo desde *WJGEEKS 3D* 🚀

📦 *CONSTANCIA DE ENTREGA (CON SALDO PENDIENTE)*
Confirmamos que tu pedido ha sido entregado hoy:

📋 *Orden / Ref:* {{numero_doc}}
🛠️ *Pieza:* {{item_nombre}} (Cant: {{cantidad}})
━━━━━━━━━━━━━━━━━━━━
💰 *Valor Total:* {{total}}
✅ *Abono Previo:* {{abono}}
⏳ *SALDO PENDIENTE POR PAGAR:* *{{saldo_pendiente}}*
━━━━━━━━━━━━━━━━━━━━

📲 *Cuentas Oficiales para Liquidar el Saldo:*
• *Bre-B (Llave única):* {{bre_b}}
• *Nequi:* {{nequi}} ({{titular_cuenta}})

_Por favor envíanos tu comprobante una vez realices el pago del saldo pendiente. ¡Disfruta tu figura y gracias por tu confianza!_ ✨🎨`,
    email_subject: '📦 Constancia de Entrega (Saldo Pendiente {{saldo_pendiente}}) — {{numero_doc}}',
    email_badge: '📦 Entrega Realizada • Saldo Pendiente',
    email_title: 'Constancia de Entrega (Con Saldo Pendiente)',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Confirmamos que hemos realizado la entrega de tu pedido *{{numero_doc}}* (*{{item_nombre}}*).

⚠️ *Importante:* Esta entrega registra un *saldo pendiente de {{saldo_pendiente}}* (Total: {{total}} | Abonado: {{abono}}).

📲 *Medios de Pago Oficiales:*
• *Bre-B:* {{bre_b}}
• *Nequi:* {{nequi}} ({{titular_cuenta}})

_Por favor compártenos tu soporte una vez realices el pago del saldo._`,
    email_cta_label: '🔍 Ver Detalle de Entrega y Saldo',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'abono', 'saldo_pendiente', 'bre_b', 'nequi', 'titular_cuenta'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 90,
  },
  {
    id: '11111111-1111-4111-8111-000000000010',
    clave: 'entrega_sin_pago',
    nombre: 'Entrega a Crédito — Sin Pago ($0 Abonado)',
    descripcion: 'Constancia de entrega cuando se entrega la pieza sin pago previo y queda el 100% pendiente.',
    audiencia: 'cliente',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['pos', 'cobranzas'],
    condicion_pago: 'sin_pago',
    email_tipo: 'entrega_sin_pago',
    accent_tone: 'danger',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! Un cordial saludo desde *WJGEEKS 3D* 🚀

📦 *CONSTANCIA DE ENTREGA (PAGO PENDIENTE)*
Confirmamos la entrega de tu pedido en modalidad de pago pendiente:

📋 *Orden / Ref:* {{numero_doc}}
🛠️ *Pieza:* {{item_nombre}} (Cant: {{cantidad}})
━━━━━━━━━━━━━━━━━━━━
💰 *Valor Total del Trabajo:* {{total}}
⚪ *Abono Recibido a la Fecha:* $0 COP
🔴 *SALDO TOTAL PENDIENTE:* *{{saldo_pendiente}}*
━━━━━━━━━━━━━━━━━━━━
{{bloque_fecha_limite}}
📲 *Cuentas Oficiales para Transferencia:*
• *Bre-B (Llave única):* {{bre_b}}
• *Nequi:* {{nequi}} ({{titular_cuenta}})

_Este aviso certifica la entrega física del pedido con el valor total pendiente por cancelar. ¡Gracias por enviarnos tu comprobante al realizar el pago!_ ✨`,
    email_subject: '📦 Constancia de Entrega (Pago Pendiente {{saldo_pendiente}}) — {{numero_doc}}',
    email_badge: '📦 Entrega a Crédito • Pago Pendiente',
    email_title: 'Constancia de Entrega (Saldo Total Pendiente)',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Confirmamos la entrega de tu pedido *{{numero_doc}}* (*{{item_nombre}}*).

🔴 *Importante:* A la fecha no se registran abonos ($0 COP), por lo que el *saldo total pendiente es de {{saldo_pendiente}}*.

📲 *Medios de Pago Oficiales:*
• *Bre-B:* {{bre_b}}
• *Nequi:* {{nequi}} ({{titular_cuenta}})

_Agradecemos nos envíes el soporte de pago tan pronto realices la transferencia._`,
    email_cta_label: '💳 Ver Cuenta y Medios de Pago',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'saldo_pendiente', 'fecha_limite', 'bre_b', 'nequi', 'titular_cuenta'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 100,
  },
  {
    id: '11111111-1111-4111-8111-000000000011',
    clave: 'abono_parcial',
    nombre: 'Comprobante de Abono Parcial',
    descripcion: 'Recibo enviado al cliente únicamente cuando realiza un abono parcial y aún queda saldo.',
    audiencia: 'cliente',
    modulo_actividad: 'cobranzas',
    modulos_adicionales: ['taller_ot', 'pos'],
    condicion_pago: 'abono_parcial',
    email_tipo: 'abono_parcial',
    accent_tone: 'amber',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! Un saludo desde *WJGEEKS 3D* 🚀

💳 *COMPROBANTE DE ABONO PARCIAL*
Hemos registrado correctamente tu abono:

📋 *Referencia:* {{numero_doc}}
🛠️ *Concepto:* {{item_nombre}}
━━━━━━━━━━━━━━━━━━━━
💰 *Valor Total:* {{total}}
✅ *Abono Registrado:* *{{abono}}* ({{metodo_pago}})
⏳ *Saldo Pendiente:* *{{saldo_pendiente}}*
━━━━━━━━━━━━━━━━━━━━

_¡Muchas gracias! Seguimos avanzando con todo el detalle en tu proyecto._ ✨🖨️`,
    email_subject: '💳 Comprobante de Abono Parcial — {{numero_doc}} (WJGEEKS 3D)',
    email_badge: '💳 Abono Parcial Confirmado',
    email_title: '¡Abono Parcial Registrado!',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Hemos asentado tu abono parcial de *{{abono}}* ({{metodo_pago}}) para la referencia *{{numero_doc}}*.

⏳ *Saldo pendiente restante:* *{{saldo_pendiente}}*

_¡Gracias por tu abono!_ ✨`,
    email_cta_label: '🔍 Ver Estado de tu Pedido',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'abono', 'saldo_pendiente', 'metodo_pago'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'abono', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 110,
  },
  {
    id: '11111111-1111-4111-8111-000000000012',
    clave: 'pago_total',
    nombre: 'Comprobante de Pago Total (100%)',
    descripcion: 'Confirmación oficial cuando un pago liquida el saldo a $0 COP.',
    audiencia: 'cliente',
    modulo_actividad: 'cobranzas',
    modulos_adicionales: ['taller_ot', 'pos'],
    condicion_pago: 'pagado_total',
    email_tipo: 'pago_total',
    accent_tone: 'emerald',
    whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! Un saludo desde *WJGEEKS 3D* 🚀

✅ *PAGO TOTAL CONFIRMADO (100%)*
Confirmamos que tu orden quedó completamente pagada:

📋 *Referencia:* {{numero_doc}}
🛠️ *Concepto:* {{item_nombre}}
━━━━━━━━━━━━━━━━━━━━
💵 *Total Liquidado:* *{{total}}* ({{metodo_pago}})
🎉 *Saldo Pendiente:* *$0 COP*
━━━━━━━━━━━━━━━━━━━━

_¡Muchas gracias por tu pago y por confiar en nuestro taller!_ ✨🚀`,
    email_subject: '✅ Pago Total Confirmado (100%) — {{numero_doc}} (WJGEEKS 3D)',
    email_badge: '✅ Pago Total Confirmado (100%)',
    email_title: '¡Tu Pedido Quedó Pagado al 100%!',
    email_body:
`¡Hola *{{cliente_nombre}}*! 🎉

Confirmamos la recepción del pago total por *{{total}}* mediante *{{metodo_pago}}* para la referencia *{{numero_doc}}*.

✅ *Saldo pendiente:* *$0 COP*.

_¡Muchas gracias por tu compra!_ ✨`,
    email_cta_label: '🔍 Ver Estado de tu Pedido',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'metodo_pago'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'total'],
    es_sistema: true,
    activo: true,
    orden: 120,
  },
  {
    id: '11111111-1111-4111-8111-000000000013',
    clave: 'cuenta_cobro',
    nombre: 'Cuenta de Cobro Oficial',
    descripcion: 'Estado de cuenta formal o cobro de saldo pendiente con medios de pago.',
    audiencia: 'cliente',
    modulo_actividad: 'cobranzas',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'cuenta_cobro',
    accent_tone: 'amber',
    whatsapp_body:
`👋 Estimado/a *{{cliente_nombre}}*,

Te enviamos la cuenta de cobro correspondiente a tu pedido en *WJGEEKS 3D* 🎨📦:

📋 *Cuenta de Cobro N°:* {{numero_doc}}
🔖 *Ref. Cotización:* {{numero_cot}}
📅 *Fecha:* {{fecha}}
🛠️ *Concepto:* {{items_detalle}}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal:* {{subtotal}}
{{iva_texto}}💵 *Total del Pedido:* {{total}}
✅ *Abono Realizado:* {{abono}}
⏳ *SALDO PENDIENTE:* *{{saldo_pendiente}}*
━━━━━━━━━━━━━━━━━━━━

📲 *Medios de Pago Oficiales:*
• *Bre-B (Llave única):* {{bre_b}} (Titular: {{titular_cuenta}})
• *Nequi:* {{nequi}} (Titular: {{titular_cuenta}})
• *Régimen:* Régimen Simple / No Responsable de IVA

_Por favor envíanos tu comprobante para actualizar tu estado de cuenta. ¡Muchas gracias por tu compra!_ ✨🚀`,
    email_subject: '📋 Cuenta de Cobro {{numero_doc}} — Saldo {{saldo_pendiente}} (WJGEEKS 3D)',
    email_badge: '📋 Cuenta de Cobro Oficial',
    email_title: 'Cuenta de Cobro {{numero_doc}}',
    email_body:
`Estimado/a *{{cliente_nombre}}*, 👋

Te compartimos la cuenta de cobro correspondiente a:
{{items_detalle}}

⏳ *Saldo pendiente por cancelar:* *{{saldo_pendiente}}*

📲 *Medios de Pago:* Bre-B *{{bre_b}}* o Nequi *{{nequi}}* ({{titular_cuenta}}).`,
    email_cta_label: '💳 Ver Detalle de Cuenta',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'numero_cot', 'items_detalle', 'total', 'abono', 'saldo_pendiente', 'bre_b', 'nequi'],
    variables_criticas: ['cliente_nombre', 'numero_doc', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 130,
  },
  {
    id: '11111111-1111-4111-8111-000000000014',
    clave: 'recordatorio_cobro',
    nombre: 'Recordatorio Amable de Saldo / Vencimiento',
    descripcion: 'Recordatorio cordial de saldo pendiente o fecha de vencimiento en cartera.',
    audiencia: 'cliente',
    modulo_actividad: 'cobranzas',
    modulos_adicionales: ['pos'],
    condicion_pago: 'cualquiera',
    email_tipo: 'cuenta_cobro',
    accent_tone: 'amber',
    whatsapp_body:
`👋 Hola *{{cliente_nombre}}*, un saludo cordial desde *WJGEEKS 3D* 🚀

{{saludo_tiempo_cobro}}:

📋 *Referencia:* {{numero_doc}}
🛠️ *Concepto:* {{item_nombre}}
💰 *Total del Trabajo:* {{total}}
💵 *Abono previo:* {{abono}}
🔴 *SALDO PENDIENTE:* *{{saldo_pendiente}}*

📲 *Cuentas Oficiales para Transferencia:*
• *Bre-B (Llave única):* {{bre_b}}
• *Nequi:* {{nequi}} ({{titular_cuenta}})

_Agradecemos nos compartas el comprobante una vez realices el pago para mantener tu cuenta al día. ¡Muchas gracias por tu confianza!_ ✨🎨`,
    email_subject: '💳 Recordatorio Amable de Saldo {{numero_doc}} ({{saldo_pendiente}}) — WJGEEKS 3D',
    email_badge: '💳 Recordatorio de Saldo Pendiente',
    email_title: 'Recordatorio de Saldo {{numero_doc}}',
    email_body:
`¡Hola *{{cliente_nombre}}*! 👋

{{saludo_tiempo_cobro}} respecto a *{{item_nombre}}* (*{{numero_doc}}*).

🔴 *Saldo pendiente:* *{{saldo_pendiente}}*

📲 *Medios de Pago:* Bre-B *{{bre_b}}* o Nequi *{{nequi}}* ({{titular_cuenta}}).`,
    email_cta_label: '💳 Ver Medios de Pago',
    variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'abono', 'saldo_pendiente', 'saludo_tiempo_cobro', 'bre_b', 'nequi'],
    variables_criticas: ['cliente_nombre', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 140,
  },

  // ============================================================================
  // OLA 2 — PLANTILLAS INTERNAS DEL EQUIPO Y SISTEMA (16 PLANTILLAS OFICIALES)
  // ============================================================================
  {
    id: '11111111-1111-4111-8111-000000000015',
    clave: 'revision_interna_doc',
    nombre: 'Revisión Interna (Grupo Cotizaciones / POS)',
    descripcion: 'Envío preliminar al grupo interno para validar precios, tiempos y foto antes de mandar al cliente.',
    audiencia: 'equipo',
    modulo_actividad: 'cotizaciones',
    modulos_adicionales: ['pos', 'equipo_interno'],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'purple',
    whatsapp_body:
`🔎 *REVISIÓN INTERNA — {{numero_doc}}*
_Por favor validar valores, medidas, abono y foto antes de aprobar y enviar al cliente._

👤 *Cliente:* {{cliente_nombre}}
🛠️ *Detalle:* {{item_nombre}}
💵 *Total:* {{total}} • *Abono:* {{abono}} • *Saldo:* {{saldo_pendiente}}

{{items_detalle}}`,
    email_subject: '🔎 Revisión Interna {{numero_doc}} ({{cliente_nombre}}) — WJGEEKS 3D',
    email_badge: '🔎 Revisión Interna del Equipo',
    email_title: 'Revisión Previa {{numero_doc}}',
    email_body:
`Se envió *{{numero_doc}}* de *{{cliente_nombre}}* a revisión interna antes de despachar al cliente.

Total: *{{total}}* • Abono: *{{abono}}* • Saldo: *{{saldo_pendiente}}*`,
    email_cta_label: '🔎 Revisar en Plataforma',
    variables_sugeridas: ['numero_doc', 'cliente_nombre', 'item_nombre', 'total', 'abono', 'saldo_pendiente', 'items_detalle'],
    variables_criticas: ['numero_doc'],
    es_sistema: true,
    activo: true,
    orden: 200,
  },
  {
    id: '11111111-1111-4111-8111-000000000016',
    clave: 'ot_pase_impresion',
    nombre: 'Pase OT → Juan (Preparación e Impresión)',
    descripcion: 'Notifica a Juan para laminar en slicer y montar la pieza en impresora.',
    audiencia: 'equipo',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['equipo_interno'],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'cyan',
    whatsapp_body:
`👋 ¡Hola *{{destinatario_nombre}}*! 🖨️
Te paso la orden *{{numero_doc}}* para preparación en slicer e impresión en *WJGEEKS 3D*:

📦 *Orden:* {{numero_doc}}
🛠️ *Pieza:* {{item_nombre}} (Cant: {{cantidad}})
🧪 *Material:* {{resina_material}}
🖨️ *Máquina sugerida:* {{maquina_nombre}}
{{stl_url}}💰 *Abono registrado:* {{abono}}

_¡Por favor confirmar montaje en máquina!_ 🚀`,
    email_subject: '🖨️ Taller OT {{numero_doc}} para Impresión — {{item_nombre}}',
    email_badge: '🖨️ Pase a Impresión 3D',
    email_title: 'OT {{numero_doc}} lista para Slicer e Impresión',
    email_body:
`Hola *{{destinatario_nombre}}*, la orden *{{numero_doc}}* (*{{item_nombre}}*, Cant: {{cantidad}}) pasa a tu cola de impresión en *{{maquina_nombre}}* con *{{resina_material}}*.`,
    email_cta_label: '🛠️ Ver OT en Taller',
    variables_sugeridas: ['destinatario_nombre', 'numero_doc', 'item_nombre', 'cantidad', 'resina_material', 'maquina_nombre', 'abono'],
    variables_criticas: ['numero_doc', 'item_nombre'],
    es_sistema: true,
    activo: true,
    orden: 210,
  },
  {
    id: '11111111-1111-4111-8111-000000000017',
    clave: 'ot_pase_curado',
    nombre: 'Pase OT → Juan (Lavado IPA y Curado UV)',
    descripcion: 'Aviso para desmonte de máquina, lavado químico y curado UV.',
    audiencia: 'equipo',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['equipo_interno'],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'cyan',
    whatsapp_body:
`👋 ¡Hola *{{destinatario_nombre}}*! ☀️🧪
La pieza de la orden *{{numero_doc}}* (*{{item_nombre}}*) finaliza o avanza en impresión.
Por favor realizar lavado con IPA y curado en la cámara UV:

📦 *Orden:* {{numero_doc}}
🛠️ *Pieza:* {{item_nombre}}
🧪 *Material:* {{resina_material}}
🖨️ *Máquina:* {{maquina_nombre}}

_¡Confirmar cuando esté lista para acabados y pintura!_ 🚀`,
    email_subject: '☀️ Curado UV OT {{numero_doc}} — {{item_nombre}}',
    email_badge: '☀️ Pase a Lavado y Curado UV',
    email_title: 'OT {{numero_doc}} pasa a Curado UV',
    email_body:
`Hola *{{destinatario_nombre}}*, la pieza *{{item_nombre}}* (*{{numero_doc}}*) pasa a desmonte, lavado IPA y curado UV.`,
    email_cta_label: '🛠️ Abrir Kanban de Taller',
    variables_sugeridas: ['destinatario_nombre', 'numero_doc', 'item_nombre', 'resina_material', 'maquina_nombre'],
    variables_criticas: ['numero_doc', 'item_nombre'],
    es_sistema: true,
    activo: true,
    orden: 220,
  },
  {
    id: '11111111-1111-4111-8111-000000000018',
    clave: 'ot_pase_pintura',
    nombre: 'Pase OT → Wendy (Pintura y Armado)',
    descripcion: 'Entrega la pieza curada al área de lijado, pintura y armado artesanal.',
    audiencia: 'equipo',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['equipo_interno'],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'purple',
    whatsapp_body:
`👋 ¡Hola *{{destinatario_nombre}}*! 🎨✨
La pieza de la orden *{{numero_doc}}* completó impresión y curado UV. Pasa a tu área de acabados y pintura en *WJGEEKS 3D*:

📦 *Orden:* {{numero_doc}}
🛠️ *Pieza:* {{item_nombre}} (Cant: {{cantidad}})
🎨 *Va pintado:* {{va_pintado}}
📦 *Empaque:* {{tiene_empaque}}
{{detalles_tecnicos}}
_¡Quedamos atentos a los acabados!_ ✨`,
    email_subject: '🎨 Pintura y Armado OT {{numero_doc}} — {{item_nombre}}',
    email_badge: '🎨 Pase a Pintura y Acabados',
    email_title: 'OT {{numero_doc}} pasa a Pintura y Armado',
    email_body:
`Hola *{{destinatario_nombre}}*, la orden *{{numero_doc}}* (*{{item_nombre}}*, Cant: {{cantidad}}) completó curado y pasa a pintura/armado. Pintado: *{{va_pintado}}* • Empaque: *{{tiene_empaque}}*.`,
    email_cta_label: '🛠️ Ver OT en Taller',
    variables_sugeridas: ['destinatario_nombre', 'numero_doc', 'item_nombre', 'cantidad', 'va_pintado', 'tiene_empaque'],
    variables_criticas: ['numero_doc', 'item_nombre'],
    es_sistema: true,
    activo: true,
    orden: 230,
  },
  {
    id: '11111111-1111-4111-8111-000000000019',
    clave: 'ot_pase_calidad',
    nombre: 'Pase OT → Control de Calidad (Equipo)',
    descripcion: 'Notifica al grupo de taller para inspección tripartita de calidad.',
    audiencia: 'equipo',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['equipo_interno'],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'purple',
    whatsapp_body:
`🚨 *[CONTROL DE CALIDAD WJG]* 🔍
La orden *{{numero_doc}}* (*{{item_nombre}}*) ha terminado el proceso de pintura y armado.
Se requiere inspección de calidad antes de entrega:

📦 *Orden:* {{numero_doc}}
👤 *Cliente:* {{cliente_nombre}}
💰 *Saldo Pendiente:* {{saldo_pendiente}}

_Equipo (Juan, Wendy, Germán): Por favor verificar tolerancias, curado y acabados._ 🚀`,
    email_subject: '🔍 Control de Calidad OT {{numero_doc}} — {{item_nombre}}',
    email_badge: '🔍 Inspección de Calidad',
    email_title: 'OT {{numero_doc}} lista para Control de Calidad',
    email_body:
`La orden *{{numero_doc}}* (*{{item_nombre}}*) del cliente *{{cliente_nombre}}* terminó pintura y armado. Saldo pendiente: *{{saldo_pendiente}}*.`,
    email_cta_label: '🔍 Revisar Calidad en Taller',
    variables_sugeridas: ['numero_doc', 'item_nombre', 'cliente_nombre', 'saldo_pendiente'],
    variables_criticas: ['numero_doc'],
    es_sistema: true,
    activo: true,
    orden: 240,
  },
  {
    id: '11111111-1111-4111-8111-000000000020',
    clave: 'ot_pase_cobranzas',
    nombre: 'Pase OT → Germán (Cobro y Despacho)',
    descripcion: 'Avisa a Germán que la pieza aprobó calidad para liquidar saldo y coordinar entrega.',
    audiencia: 'equipo',
    modulo_actividad: 'taller_ot',
    modulos_adicionales: ['equipo_interno'],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'amber',
    whatsapp_body:
`👋 ¡Hola *{{destinatario_nombre}}*! 💼📦
La orden *{{numero_doc}}* (*{{item_nombre}}*) superó exitosamente el control de calidad.

👤 *Cliente:* {{cliente_nombre}} ({{telefono_taller}})
💰 *Saldo Pendiente:* *{{saldo_pendiente}}*
📲 *Medios oficiales:* Bre-B {{bre_b}} / Nequi {{nequi}}

_Lista para cobrar saldo y autorizar despacho._ ✨`,
    email_subject: '💼 OT {{numero_doc}} Aprobada — Lista para Cobro y Despacho',
    email_badge: '💼 Cobranzas & Despacho',
    email_title: 'OT {{numero_doc}} aprobada en Calidad',
    email_body:
`Hola *{{destinatario_nombre}}*, la OT *{{numero_doc}}* (*{{item_nombre}}*) de *{{cliente_nombre}}* aprobó calidad. Saldo pendiente: *{{saldo_pendiente}}*.`,
    email_cta_label: '💼 Gestionar Entrega y Cobro',
    variables_sugeridas: ['destinatario_nombre', 'numero_doc', 'item_nombre', 'cliente_nombre', 'saldo_pendiente', 'bre_b', 'nequi'],
    variables_criticas: ['numero_doc', 'saldo_pendiente'],
    es_sistema: true,
    activo: true,
    orden: 250,
  },
  {
    id: '11111111-1111-4111-8111-000000000021',
    clave: 'tarea_asignada',
    nombre: 'Tarea de Equipo — Nueva Asignación',
    descripcion: 'Notificación al crear y asignar una tarea individual o grupal.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'tarea_asignada',
    accent_tone: 'cyan',
    whatsapp_body:
`👋 ¡Hola *{{destinatario_nombre}}*!
📋 *NUEVA TAREA ASIGNADA* en *WJGEEKS 3D*:

📌 *Título:* {{titulo}}
👤 *Responsable:* {{asignado_a}}
🚦 *Prioridad:* {{prioridad}}
🏷️ *Tipo:* {{tipo_tarea}}
{{fecha_limite_linea}}{{notas_linea}}
📲 *Gestionar en el panel:* {{link_rastreo}}`,
    email_subject: '📋 Nueva Tarea ({{asignado_a}}): {{titulo}}',
    email_badge: '📋 Nueva Tarea Asignada',
    email_title: '{{titulo}}',
    email_body:
`Hola *{{destinatario_nombre}}*, se registró una nueva tarea asignada a *{{asignado_a}}* (Prioridad: *{{prioridad}}*).

{{notas}}`,
    email_cta_label: '📋 Ver en Tablero de Tareas',
    variables_sugeridas: ['destinatario_nombre', 'titulo', 'asignado_a', 'prioridad', 'tipo_tarea', 'fecha_limite', 'notas', 'link_rastreo'],
    variables_criticas: ['titulo', 'asignado_a'],
    es_sistema: true,
    activo: true,
    orden: 260,
  },
  {
    id: '11111111-1111-4111-8111-000000000022',
    clave: 'tarea_actualizada',
    nombre: 'Tarea de Equipo — Actualizada',
    descripcion: 'Aviso cuando cambian los detalles, prioridad o responsable de una tarea.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'tarea_actualizada',
    accent_tone: 'amber',
    whatsapp_body:
`👋 ¡Hola *{{destinatario_nombre}}*!
✏️ *TAREA ACTUALIZADA* en *WJGEEKS 3D*:

📌 *Título:* {{titulo}}
👤 *Responsable:* {{asignado_a}}
🚦 *Prioridad:* {{prioridad}}
🏷️ *Tipo:* {{tipo_tarea}}
{{fecha_limite_linea}}{{notas_linea}}
📲 *Gestionar en el panel:* {{link_rastreo}}`,
    email_subject: '✏️ Tarea Actualizada ({{asignado_a}}): {{titulo}}',
    email_badge: '✏️ Tarea Actualizada',
    email_title: '{{titulo}}',
    email_body:
`Hola *{{destinatario_nombre}}*, la tarea asignada a *{{asignado_a}}* fue actualizada (Prioridad: *{{prioridad}}*).

{{notas}}`,
    email_cta_label: '📋 Revisar Tarea Actualizada',
    variables_sugeridas: ['destinatario_nombre', 'titulo', 'asignado_a', 'prioridad', 'fecha_limite', 'notas', 'link_rastreo'],
    variables_criticas: ['titulo'],
    es_sistema: true,
    activo: true,
    orden: 270,
  },
  {
    id: '11111111-1111-4111-8111-000000000023',
    clave: 'tarea_completada',
    nombre: 'Tarea de Equipo — Completada',
    descripcion: 'Confirmación cuando una tarea es marcada como finalizada.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'tarea_completada',
    accent_tone: 'emerald',
    whatsapp_body:
`👋 ¡Hola *{{destinatario_nombre}}*!
✅ *TAREA COMPLETADA* en *WJGEEKS 3D*:

📌 *Título:* {{titulo}}
👤 *Responsable:* {{asignado_a}}
🏷️ *Tipo:* {{tipo_tarea}}
{{notas_linea}}
📲 *Ver en tablero:* {{link_rastreo}}`,
    email_subject: '✅ Tarea Completada: {{titulo}}',
    email_badge: '✅ Tarea Completada',
    email_title: '{{titulo}}',
    email_body:
`Hola *{{destinatario_nombre}}*, la tarea *{{titulo}}* asignada a *{{asignado_a}}* fue marcada como completada.`,
    email_cta_label: '✅ Ver en Tablero',
    variables_sugeridas: ['destinatario_nombre', 'titulo', 'asignado_a', 'link_rastreo'],
    variables_criticas: ['titulo'],
    es_sistema: true,
    activo: true,
    orden: 280,
  },
  {
    id: '11111111-1111-4111-8111-000000000024',
    clave: 'tarea_avance',
    nombre: 'Bitácora de Tarea — Nuevo Avance',
    descripcion: 'Notificación de progreso y nota técnica registrada en una tarea.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'tarea_avance',
    accent_tone: 'purple',
    whatsapp_body:
`📈 *NUEVO AVANCE EN TAREA — WJGEEKS 3D*
📌 *Tarea:* {{titulo}}
👤 *Responsable:* {{asignado_a}}
✍️ *Reportó:* {{autor_avance}}
📊 *Progreso:* *{{progreso}}%*
📝 *Nota:* {{nota_avance}}

📲 *Ver bitácora:* {{link_rastreo}}`,
    email_subject: '📈 Avance {{progreso}}% en "{{titulo}}" ({{autor_avance}})',
    email_badge: '📈 Bitácora • {{progreso}}%',
    email_title: 'Nuevo avance en: {{titulo}}',
    email_body:
`*{{autor_avance}}* reportó un avance del *{{progreso}}%* en la tarea *{{titulo}}*:

{{nota_avance}}`,
    email_cta_label: '📈 Abrir Bitácora de Tarea',
    variables_sugeridas: ['titulo', 'asignado_a', 'autor_avance', 'progreso', 'nota_avance', 'link_rastreo'],
    variables_criticas: ['titulo', 'progreso'],
    es_sistema: true,
    activo: true,
    orden: 290,
  },
  {
    id: '11111111-1111-4111-8111-000000000025',
    clave: 'sos_insumo_creada',
    nombre: 'S.O.S Insumos — Nueva Orden de Compra',
    descripcion: 'Solicitud urgente de reposición de resina, filamento o consumibles.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'sos_insumo',
    accent_tone: 'danger',
    whatsapp_body:
`🚨 *S.O.S INSUMOS — NUEVA ORDEN DE COMPRA*
🛒 *Insumo:* {{insumo_nombre}}
🔢 *Cantidad:* {{cantidad}} {{unidad}}
🚦 *Urgencia:* {{urgencia}}
👤 *Solicita:* {{solicitado_por}}
💼 *Encargado compra:* {{encargado_compra}}
{{guia_linea}}{{enlace_compra_linea}}{{notas_linea}}
📲 *Gestionar orden:* {{link_rastreo}}`,
    email_subject: '🚨 S.O.S Insumo ({{urgencia}}): {{insumo_nombre}}',
    email_badge: '🚨 S.O.S Bodega & Compras',
    email_title: 'Solicitud de Insumo: {{insumo_nombre}}',
    email_body:
`Se requiere gestionar la compra de *{{insumo_nombre}}* ({{cantidad}} {{unidad}}).
Solicita: *{{solicitado_por}}* • Encargado: *{{encargado_compra}}* • Urgencia: *{{urgencia}}*.`,
    email_cta_label: '🛒 Gestionar Orden de Insumo',
    variables_sugeridas: ['insumo_nombre', 'cantidad', 'unidad', 'urgencia', 'solicitado_por', 'encargado_compra', 'link_rastreo'],
    variables_criticas: ['insumo_nombre', 'cantidad'],
    es_sistema: true,
    activo: true,
    orden: 300,
  },
  {
    id: '11111111-1111-4111-8111-000000000026',
    clave: 'sos_insumo_seguimiento',
    nombre: 'S.O.S Insumos — Seguimiento de Compra',
    descripcion: 'Seguimiento de estado o guía de una orden de compra de insumos.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'sos_insumo',
    accent_tone: 'amber',
    whatsapp_body:
`🔎 *SEGUIMIENTO DE ORDEN DE INSUMO*
🛒 *Insumo:* {{insumo_nombre}}
🔢 *Cantidad:* {{cantidad}} {{unidad}}
🚦 *Urgencia:* {{urgencia}}
👤 *Solicita:* {{solicitado_por}}
💼 *Encargado compra:* {{encargado_compra}}
{{guia_linea}}{{enlace_compra_linea}}{{notas_linea}}
📲 *Gestionar orden:* {{link_rastreo}}`,
    email_subject: '🔎 Seguimiento Insumo: {{insumo_nombre}}',
    email_badge: '🔎 Seguimiento de Compra',
    email_title: 'Seguimiento Insumo: {{insumo_nombre}}',
    email_body:
`Seguimiento para la orden de *{{insumo_nombre}}* ({{cantidad}} {{unidad}}) a cargo de *{{encargado_compra}}*.`,
    email_cta_label: '🛒 Revisar Orden en S.O.S',
    variables_sugeridas: ['insumo_nombre', 'cantidad', 'unidad', 'encargado_compra', 'numero_guia', 'link_rastreo'],
    variables_criticas: ['insumo_nombre'],
    es_sistema: true,
    activo: true,
    orden: 310,
  },
  {
    id: '11111111-1111-4111-8111-000000000027',
    clave: 'stock_bajo_batch',
    nombre: 'Alerta Automática de Stock Bajo en Bodega',
    descripcion: 'Resumen consolidado cuando materiales o insumos caen por debajo del mínimo.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'stock_bajo',
    accent_tone: 'amber',
    whatsapp_body:
`⚠️ *ALERTA AUTOMÁTICA DE BODEGA — WJGEEKS 3D*
Se generaron *{{cantidad_items}}* orden(es) de reposición S.O.S por stock mínimo:

{{items_stock_bajo}}

💼 *Encargado sugerido:* {{encargado_compra}}
📲 *Revisar en S.O.S Insumos:* {{link_rastreo}}`,
    email_subject: '⚠️ Alerta Stock Bajo ({{cantidad_items}} ítems) — WJGEEKS 3D',
    email_badge: '⚠️ Alerta Automática de Bodega',
    email_title: 'Reposición requerida ({{cantidad_items}} ítems)',
    email_body:
`El sistema detectó *{{cantidad_items}}* material(es) por debajo del stock mínimo:

{{items_stock_bajo}}`,
    email_cta_label: '📦 Revisar Reposición en S.O.S',
    variables_sugeridas: ['cantidad_items', 'items_stock_bajo', 'encargado_compra', 'link_rastreo'],
    variables_criticas: ['items_stock_bajo'],
    es_sistema: true,
    activo: true,
    orden: 320,
  },
  {
    id: '11111111-1111-4111-8111-000000000028',
    clave: 'reunion_calendario',
    nombre: 'Reunión / Evento Google Calendar & Meet',
    descripcion: 'Notificación multicanal al agendar, actualizar o cancelar reuniones del equipo.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'cyan',
    whatsapp_body:
`*{{alerta_titulo}}*
📌 *Título:* {{titulo}}
🗓️ *Fecha y Hora:* {{fecha_hora_evento}}
👤 *Responsable:* {{asignado_a}}
{{lugar_linea}}{{meet_linea}}{{notas_linea}}
_Enviado desde WJGEEKS 3D PRO_`,
    email_subject: '{{alerta_titulo}}: {{titulo}}',
    email_badge: '📅 Agenda & Google Meet',
    email_title: '{{titulo}}',
    email_body:
`Evento: *{{alerta_titulo}}*
🗓️ *Fecha y Hora:* {{fecha_hora_evento}}
👤 *Responsable:* {{asignado_a}}
{{notas}}`,
    email_cta_label: '🎥 Abrir Google Meet / Calendar',
    variables_sugeridas: ['alerta_titulo', 'titulo', 'fecha_hora_evento', 'asignado_a', 'meet_link', 'notas'],
    variables_criticas: ['titulo', 'fecha_hora_evento'],
    es_sistema: true,
    activo: true,
    orden: 330,
  },
  {
    id: '11111111-1111-4111-8111-000000000029',
    clave: 'alerta_operativa',
    nombre: 'Alerta Operativa de Módulo (Recordatorio AM)',
    descripcion: 'Aviso de alertas pendientes de Ventas, Finanzas, Taller o Bodega con recordatorio en Calendar.',
    audiencia: 'equipo',
    modulo_actividad: 'equipo_interno',
    modulos_adicionales: [],
    condicion_pago: 'cualquiera',
    email_tipo: 'alerta_equipo',
    accent_tone: 'amber',
    whatsapp_body:
`🚨 *ALERTA {{modulo_alerta}} — WJGEEKS 3D*
📌 *{{alerta_titulo}}*
📝 {{alerta_descripcion}}
🗓️ *Recordatorio Google Calendar:* {{fecha_hora_evento}} AM _(aviso 1 día antes y 30 min antes)_
{{calendar_link_linea}}`,
    email_subject: '🚨 Alerta {{modulo_alerta}}: {{alerta_titulo}}',
    email_badge: '🚨 Alerta Operativa',
    email_title: '{{alerta_titulo}}',
    email_body:
`Módulo: *{{modulo_alerta}}*
{{alerta_descripcion}}
🗓️ Recordatorio programado: *{{fecha_hora_evento}} AM*`,
    email_cta_label: '🗓️ Ver en Google Calendar',
    variables_sugeridas: ['modulo_alerta', 'alerta_titulo', 'alerta_descripcion', 'fecha_hora_evento', 'google_calendar_link'],
    variables_criticas: ['alerta_titulo'],
    es_sistema: true,
    activo: true,
    orden: 340,
  },
  {
    id: '11111111-1111-4111-8111-000000000030',
    clave: 'prueba_conexion',
    nombre: 'Prueba de Canal Oficial (WhatsApp & Correo)',
    descripcion: 'Mensaje de diagnóstico en vivo para verificar conectividad de WhatsApp y Correo.',
    audiencia: 'equipo',
    modulo_actividad: 'general',
    modulos_adicionales: ['equipo_interno'],
    condicion_pago: 'cualquiera',
    email_tipo: 'prueba_conexion',
    accent_tone: 'cyan',
    whatsapp_body:
`🧪 *WJGEEKS 3D PRO — Prueba de Canal Oficial*

¡Hola *{{destinatario_nombre}}*! Esta es una verificación en vivo del motor centralizado de mensajería (+57 320 2796115).
🕒 *Hora:* {{hora_actual}}

_Enviado automáticamente desde WJGEEKS 3D PRO._`,
    email_subject: '🧪 Verificación de Correo WJGEEKS 3D (wjgeeks3d@gmail.com)',
    email_badge: '🧪 Prueba de Canal Oficial',
    email_title: 'Canal de Correo Verificado',
    email_body:
`¡Hola *{{destinatario_nombre}}*! 👋

Este correo certifica la entrega real y verificada desde *WJGEEKS 3D PRO* sin falsos positivos.`,
    email_cta_label: '🔍 Abrir WJGEEKS 3D PRO',
    variables_sugeridas: ['destinatario_nombre', 'hora_actual'],
    variables_criticas: ['destinatario_nombre'],
    es_sistema: true,
    activo: true,
    orden: 350,
  },
];
