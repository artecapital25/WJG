import { ConfiguracionTaller } from '../../types';

export interface LegalEmpresaInfo {
  razon_social: string;
  nit_cc: string;
  regimen_tributario: string;
  ciudad: string;
  direccion_notificaciones: string;
  correo_habeas_data: string;
  telefono_contacto: string;
  instagram: string;
  sitio_web: string;
  dias_garantia_fabrica: number;
  dias_validez_cotizacion: number;
  notas_legales_adicionales: string;
}

export type LegalDocTab = 'privacidad' | 'terminos' | 'cookies';

export interface LegalSection {
  titulo: string;
  parrafos: string[];
  bullets?: string[];
}

export interface LegalDocumentBundle {
  privacidad: {
    titulo: string;
    subtitulo: string;
    secciones: LegalSection[];
  };
  terminos: {
    titulo: string;
    subtitulo: string;
    secciones: LegalSection[];
  };
  cookies: {
    titulo: string;
    subtitulo: string;
    secciones: LegalSection[];
  };
}

export function resolveLegalEmpresaInfo(
  config?: Partial<ConfiguracionTaller> & Partial<LegalEmpresaInfo> | null
): LegalEmpresaInfo {
  const razonSocial =
    (config?.razon_social || '').trim() ||
    (config?.titular_cuenta || '').trim() ||
    'WJGEEKS 3D PRO';

  const correoContacto = (config?.correo || '').trim() || 'wjgeeks3d@gmail.com';
  const correoHabeas = (config?.correo_habeas_data || '').trim() || correoContacto;

  const diasGarantia = Math.max(1, Number(config?.dias_garantia_fabrica) || 15);
  const diasValidez = Math.max(1, Number(config?.dias_validez_cotizacion) || 15);

  return {
    razon_social: razonSocial,
    nit_cc: (config?.nit_cc || '').trim(),
    regimen_tributario: (config?.regimen_tributario || '').trim() || 'Régimen Simple / No Responsable de IVA',
    ciudad: (config?.ciudad || '').trim() || 'Bogotá D.C., Colombia',
    direccion_notificaciones: (config?.direccion_notificaciones || '').trim(),
    correo_habeas_data: correoHabeas,
    telefono_contacto: (config?.telefono_contacto || '').trim() || '3202796115',
    instagram: (config?.instagram || '').trim() || '@WJGEEKS3D',
    sitio_web: (config?.sitio_web || '').trim(),
    dias_garantia_fabrica: diasGarantia,
    dias_validez_cotizacion: diasValidez,
    notas_legales_adicionales: (config?.notas_legales_adicionales || '').trim()
  };
}

export function formatIdentidadLegalLine(info: LegalEmpresaInfo): string {
  const parts = [info.razon_social];
  if (info.nit_cc) parts.push(`NIT/CC: ${info.nit_cc}`);
  if (info.regimen_tributario) parts.push(info.regimen_tributario);
  parts.push(info.ciudad);
  return parts.join(' • ');
}

export function buildShortHabeasDataClause(
  config?: Partial<ConfiguracionTaller> & Partial<LegalEmpresaInfo> | null
): string {
  const info = resolveLegalEmpresaInfo(config);
  const nitPart = info.nit_cc ? ` (NIT/CC ${info.nit_cc})` : '';
  return `Tratamiento de datos (Ley 1581/2012): ${info.razon_social}${nitPart} usa sus datos únicamente para cotizar, fabricar, entregar y soportar su pedido. Consultas, corrección o supresión en ${info.correo_habeas_data} o WhatsApp ${info.telefono_contacto}.`;
}

export function buildPdfTermsLines(
  config?: Partial<ConfiguracionTaller> & Partial<LegalEmpresaInfo> | null
): string[] {
  const info = resolveLegalEmpresaInfo(config);
  const lines = [
    `Cotización válida por ${info.dias_validez_cotizacion} días calendario. Los valores pueden ajustarse si cambian especificaciones, dimensiones o costo de insumos.`,
    'La orden ingresa a cola de producción tras confirmar el 50% de anticipo.',
    `Bienes personalizados (Art. 47 num. 3 Ley 1480/2011): las piezas impresas en 3D o pintadas bajo especificaciones del cliente no admiten derecho de retracto una vez iniciada su fabricación.`,
    `Garantía legal de ${info.dias_garantia_fabrica} días por defectos de fabricación, curado o discrepancia técnica frente a lo cotizado (no cubre golpes, caídas, calor extremo ni mal uso).`
  ];
  if (info.notas_legales_adicionales) {
    lines.push(info.notas_legales_adicionales);
  }
  return lines;
}

export function buildLegalDocuments(
  config?: Partial<ConfiguracionTaller> & Partial<LegalEmpresaInfo> | null
): LegalDocumentBundle {
  const info = resolveLegalEmpresaInfo(config);
  const nitLabel = info.nit_cc || 'En actualización / Persona responsable registrada en comprobante';
  const dirLabel = info.direccion_notificaciones || `${info.ciudad} (atención coordinada por canal oficial)`;

  const privacidad: LegalDocumentBundle['privacidad'] = {
    titulo: 'Política de Privacidad y Tratamiento de Datos Personales',
    subtitulo: 'Cumplimiento Ley Estatutaria 1581 de 2012 y Decreto 1377 de 2013 (Colombia)',
    secciones: [
      {
        titulo: '1. Responsable del Tratamiento',
        parrafos: [
          `${info.razon_social} es responsable del tratamiento de los datos personales recolectados con ocasión de cotizaciones, órdenes de trabajo, entregas y atención al cliente.`
        ],
        bullets: [
          `Razón Social / Responsable: ${info.razon_social}`,
          `NIT / Documento: ${nitLabel}`,
          `Ciudad y Dirección de Notificaciones: ${dirLabel}`,
          `Correo oficial Habeas Data & PQR: ${info.correo_habeas_data}`,
          `WhatsApp de Atención: +57 ${info.telefono_contacto.replace(/\D/g, '')}`
        ]
      },
      {
        titulo: '2. Datos Personales Recolectados y Finalidades',
        parrafos: [
          'Únicamente solicitamos los datos estrictamente necesarios para la prestación del servicio de manufactura aditiva, prototipado, acabados y despacho:'
        ],
        bullets: [
          'Identificación y contacto (nombre, cédula/NIT, teléfono/WhatsApp, correo electrónico): para emitir cotizaciones, cuentas de cobro, validar anticipos y notificar avances de fabricación.',
          'Datos de entrega (ciudad, dirección y destinatario): para coordinar envíos urbanos o nacionales por transportadora.',
          'Archivos técnicos 3D y referencias visuales: usados exclusivamente para analizar volumen, tiempo de impresión y ejecutar la pieza contratada.'
        ]
      },
      {
        titulo: '3. Almacenamiento y Seguridad',
        parrafos: [
          'La información operativa se resguarda en infraestructura en la nube con cifrado en tránsito (HTTPS/TLS) y acceso restringido mediante autenticación por roles del equipo de taller. El enlace de seguimiento enviado por WhatsApp muestra únicamente el progreso técnico de la orden sin exponer datos de terceros ni información financiera interna.'
        ]
      },
      {
        titulo: '4. Derechos del Titular (Derechos ARCO) y Plazos Legales',
        parrafos: [
          `Como titular de tus datos personales tienes derecho a Conocer/Acceder, Actualizar/Rectificar, Solicitar Supresión/Cancelación y Revocar la autorización, escribiendo a ${info.correo_habeas_data} o al WhatsApp oficial.`
        ],
        bullets: [
          'Consultas (Derecho de Acceso): respuesta en un máximo de diez (10) días hábiles contados desde el recibo (prorrogables hasta 5 días hábiles adicionales previa notificación).',
          'Reclamos (Corrección, Actualización o Supresión): respuesta en un máximo de quince (15) días hábiles desde el día siguiente a su recepción (prorrogables hasta 8 días hábiles adicionales previa notificación).',
          'Requisito previo: conforme a la Ley 1581 de 2012, el trámite directo ante el responsable es requisito de procedibilidad antes de acudir ante la Superintendencia de Industria y Comercio (SIC).'
        ]
      }
    ]
  };

  const terminos: LegalDocumentBundle['terminos'] = {
    titulo: 'Términos y Condiciones del Servicio de Manufactura 3D',
    subtitulo: 'Conforme al Estatuto del Consumidor — Ley 1480 de 2011 (Colombia)',
    secciones: [
      {
        titulo: '1. Cotizaciones, Precios y Vigencia',
        parrafos: [
          `Toda cotización emitida por ${info.razon_social} tiene una vigencia estándar de ${info.dias_validez_cotizacion} días calendario a partir de su emisión. Los valores pueden variar si el cliente modifica dimensiones, escala, material (resina/filamento), nivel de acabado, pintura o si cambian condiciones técnicas del archivo 3D.`
        ]
      },
      {
        titulo: '2. Anticipo del 50%, Producción y Cancelaciones',
        parrafos: [
          'Los proyectos personalizados bajo demanda requieren confirmación del 50% de anticipo (vía Nequi, Bre-B o medio acordado) para ingresar a cola de impresión, salvo acuerdo expreso por escrito. El saldo restante se cancela antes del despacho o contra entrega según lo pactado en la cotización.'
        ],
        bullets: [
          'Si el cliente desiste antes de iniciar impresión o modelado, podrá solicitar reembolso descontando costos administrativos o de diseño ya ejecutados.',
          'Una vez iniciada la impresión 3D o preparación personalizada, no procede devolución total del anticipo por costos de material, máquina y mano de obra ya consumidos.'
        ]
      },
      {
        titulo: '3. Excepción al Derecho de Retracto en Bienes Personalizados',
        parrafos: [
          'En cumplimiento del numeral 3 del Artículo 47 de la Ley 1480 de 2011, NO aplica el derecho de retracto para bienes confeccionados conforme a las especificaciones del consumidor o claramente personalizados (impresiones 3D por archivo, escala, color, resina/filamento o pintura a pedido).',
          'Para productos estándar de catálogo en stock (sin personalización) adquiridos a distancia, el cliente conserva el derecho de retracto dentro de los cinco (5) días hábiles siguientes a la entrega, devolviendo el producto en las mismas condiciones originales (asumiendo los costos de transporte).'
        ]
      },
      {
        titulo: `4. Garantía Legal de Fabricación (${info.dias_garantia_fabrica} días)`,
        parrafos: [
          `La personalización de una pieza no elimina la garantía legal. ${info.razon_social} otorga ${info.dias_garantia_fabrica} días calendario de garantía a partir de la entrega frente a defectos atribuibles al proceso de fabricación:`
        ],
        bullets: [
          'Cubre: fallas de curado UV, fracturas por delaminación estructural de impresión, piezas incompletas o discrepancias técnicas frente a las dimensiones/material aprobados.',
          'No cubre: daños por caídas, golpes, presión excesiva en partes delgadas de colección, exposición prolongada al sol o temperaturas superiores a 50 °C, ni intervención con químicos/pinturas por terceros.',
          'Respuesta de garantía: reparación técnica, reimpresión/reposición de la pieza o devolución del valor pagado cuando no sea posible reparar o reponer.'
        ]
      },
      {
        titulo: '5. Disponibilidad de Stock, Tiempos de Entrega y Envíos',
        parrafos: [
          'Los tiempos de entrega indicados son estimados en días hábiles y dependen de la complejidad de soportes, curado y secado de pintura. La disponibilidad de productos de inventario inmediato está sujeta a confirmación al momento del pago. En envíos nacionales por transportadora, las piezas viajan con embalaje protector; cualquier novedad de tránsito debe reportarse con evidencia fotográfica al recibir el paquete.'
        ],
        ...(info.notas_legales_adicionales ? { bullets: [info.notas_legales_adicionales] } : {})
      }
    ]
  };

  const cookies: LegalDocumentBundle['cookies'] = {
    titulo: 'Política de Cookies y Almacenamiento Local del Navegador',
    subtitulo: 'Transparencia técnica sobre caché PWA y sesión en tu dispositivo',
    secciones: [
      {
        titulo: '1. ¿Qué guarda el Portal de Seguimiento en tu navegador?',
        parrafos: [
          'En la vista pública de seguimiento de pedidos, la plataforma está diseñada bajo un principio de mínima recolección: no utilizamos cookies de rastreo publicitario ni vendemos perfiles de navegación a terceros.'
        ],
        bullets: [
          'Caché técnica del Service Worker (PWA): almacena recursos estáticos (estilos, logotipo y vista base) para que el seguimiento cargue rápido incluso en redes móviles lentas.',
          'Estado de consulta en memoria: el código o token de tu orden se consulta directamente contra el servidor únicamente mientras tienes abierta la página.'
        ]
      },
      {
        titulo: '2. Almacenamiento operativo para el equipo interno',
        parrafos: [
          'Para el personal autorizado del taller (Germán, Wendy, Juan) que inicia sesión con credenciales seguras, el navegador almacena tokens de sesión cifrados (JWT) y preferencias operativas locales para mantener la continuidad del trabajo ante desconexiones momentáneas, los cuales se purgan al cerrar sesión.'
        ]
      },
      {
        titulo: '3. Cómo gestionar o borrar estos datos',
        parrafos: [
          'Puedes eliminar en cualquier momento el almacenamiento local y la caché desde la configuración de privacidad de tu navegador (Borrar datos de navegación / Almacenamiento de sitios) sin afectar la información de tu pedido en nuestro taller.'
        ]
      }
    ]
  };

  return { privacidad, terminos, cookies };
}
