export type TemplateModuloActividad =
  | 'cotizaciones'
  | 'pos'
  | 'taller_ot'
  | 'cobranzas'
  | 'equipo_interno'
  | 'general';

export type TemplateAudiencia = 'cliente' | 'equipo';

export type TemplateCondicionPago = 'cualquiera' | 'pagado_total' | 'abono_parcial' | 'sin_pago';

export type TemplateAccentTone = 'cyan' | 'emerald' | 'amber' | 'danger' | 'purple';

export type TemplateEmailTipo =
  | 'tarea_asignada'
  | 'tarea_actualizada'
  | 'tarea_avance'
  | 'tarea_completada'
  | 'sos_insumo'
  | 'stock_bajo'
  | 'prueba_conexion'
  | 'cotizacion'
  | 'abono'
  | 'abono_parcial'
  | 'pago_total'
  | 'pieza_terminada'
  | 'avance_ot'
  | 'entrega_pagada'
  | 'entrega_con_saldo'
  | 'entrega_sin_pago'
  | 'cuenta_cobro'
  | 'alerta_equipo';

export interface PlantillaMensaje {
  id: string;
  clave: string;
  nombre: string;
  descripcion: string;
  audiencia: TemplateAudiencia;
  modulo_actividad: TemplateModuloActividad;
  modulos_adicionales: TemplateModuloActividad[];
  condicion_pago: TemplateCondicionPago;
  email_tipo: TemplateEmailTipo;
  accent_tone: TemplateAccentTone;
  whatsapp_body: string;
  email_subject: string;
  email_badge: string;
  email_title: string;
  email_body: string;
  email_cta_label: string;
  variables_sugeridas: string[];
  variables_criticas: string[];
  es_sistema: boolean;
  activo: boolean;
  orden: number;
  updated_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface TemplateRenderContext {
  cliente_nombre?: string;
  numero_doc?: string;
  numero_cot?: string;
  numero_ot?: string;
  item_nombre?: string;
  items_detalle?: string;
  cantidad?: number | string;
  subtotal?: string;
  descuento?: string;
  iva_texto?: string;
  total?: string;
  abono?: string;
  saldo_pendiente?: string;
  estado_pago?: string;
  metodo_pago?: string;
  fecha?: string;
  fecha_limite?: string;
  tiempo_entrega?: string;
  notas?: string;
  estado_ot?: string;
  etapa_detalle?: string;
  resina_material?: string;
  maquina_nombre?: string;
  stl_url?: string;
  va_pintado?: string;
  tiene_empaque?: string;
  detalles_tecnicos?: string;
  bre_b?: string;
  nequi?: string;
  titular_cuenta?: string;
  telefono_taller?: string;
  instagram?: string;
  link_rastreo?: string;
  bloque_aviso_parcial?: string;
  bloque_fecha_limite?: string;
  bloque_medios_pago?: string;
  bloque_ot_pos?: string;
  saludo_tiempo_cobro?: string;
  // Campos internos de equipo
  destinatario_nombre?: string;
  titulo?: string;
  asignado_a?: string;
  prioridad?: string;
  tipo_tarea?: string;
  progreso?: number | string;
  autor_avance?: string;
  nota_avance?: string;
  insumo_nombre?: string;
  unidad?: string;
  urgencia?: string;
  solicitado_por?: string;
  encargado_compra?: string;
  numero_guia?: string;
  enlace_compra?: string;
  items_stock_bajo?: string;
  cantidad_items?: number | string;
  fecha_hora_evento?: string;
  lugar_evento?: string;
  meet_link?: string;
  modulo_alerta?: string;
  alerta_titulo?: string;
  alerta_descripcion?: string;
  google_calendar_link?: string;
  hora_actual?: string;
  fecha_limite_linea?: string;
  notas_linea?: string;
  guia_linea?: string;
  enlace_compra_linea?: string;
  lugar_linea?: string;
  meet_linea?: string;
  calendar_link_linea?: string;
  // Valores numéricos crudos para payload de Edge Function y alertas
  total_num?: number;
  abono_num?: number;
  saldo_num?: number;
}

export interface RenderedTemplateOutput {
  clave: string;
  whatsappText: string;
  emailSubject: string;
  emailBadge: string;
  emailTitle: string;
  emailBody: string;
  emailCtaLabel: string;
  emailType: TemplateEmailTipo;
  accentTone: TemplateAccentTone;
  trackingUrl?: string;
  emailData: Record<string, any>;
}

export interface TemplateVariableMeta {
  key: string;
  label: string;
  example: string;
  group: 'Cliente & Doc' | 'Finanzas & Pago' | 'Taller & Pieza' | 'Equipo & Agenda';
}

export interface NotificacionAuditRecord {
  id: string;
  idempotency_key: string;
  orden_trabajo_id?: string | null;
  destinatario_nombre: string;
  destinatario_telefono: string;
  destinatario_correo?: string | null;
  rol_destinatario: string;
  canal: string;
  plantilla_hsm?: string | null;
  mensaje_plano: string;
  estado: string;
  ultimo_error?: string | null;
  entidad_tipo?: string | null;
  entidad_id?: string | null;
  proveedor?: string | null;
  created_at: string;
  enviado_at?: string | null;
}
