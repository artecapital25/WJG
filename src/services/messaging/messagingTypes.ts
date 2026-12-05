import { CanalGrupoWhatsApp, ConfiguracionTaller } from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';

export type MessagingContextType =
  | 'tarea'
  | 'sos_insumo'
  | 'stock_bajo'
  | 'general'
  | 'cotizacion'
  | 'pos'
  | 'ot'
  | 'cobro';

export type MessagingChannel = 'whatsapp' | 'email';

export type EmailTipo =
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
  | 'alerta_equipo'
  | 'reunion'
  | 'personalizado';

export interface TeamMemberContact {
  id: string;
  nombre: string;
  nombreCorto: string;
  rol: string;
  telefono: string;
  telefonoE164: string;
  correo: string;
  activo: boolean;
}

export interface RecipientTarget {
  type: 'individual' | 'group' | 'external';
  label: string;
  whatsappTarget?: string;
  correo?: string;
  groupChannel?: CanalGrupoWhatsApp;
}

export interface ChannelDeliveryResult {
  channel: 'whatsapp_individual' | 'whatsapp_group' | 'email';
  targetLabel: string;
  destination: string;
  success: boolean;
  verified?: boolean;
  provider?: string;
  messageId?: string;
  error?: string;
  fallbackUrl?: string;
  wokeAttempted?: boolean;
  needsAppsScriptUpdate?: boolean;
}

export interface PdfAttachmentPayload {
  filename: string;
  base64: string;
  caption?: string;
}

export interface ImageAttachmentPayload {
  imageBase64: string;
  caption?: string;
  mimetype?: string;
}

export interface DispatchRequest {
  context: MessagingContextType;
  entidadTipo?: string;
  entidadId?: string;
  whatsappEnabled?: boolean;
  emailEnabled?: boolean;
  whatsappTargets?: RecipientTarget[];
  emailTargets?: Array<{ correo: string; nombre: string }>;
  whatsappText: string;
  emailSubject: string;
  emailType: EmailTipo;
  emailBadge?: string;
  emailTitle?: string;
  emailBody?: string;
  emailCtaLabel?: string;
  accentTone?: string;
  templateKey?: string;
  emailData?: Record<string, any>;
  trackingUrl?: string;
  tallerConfig?: ConfiguracionTaller | null;
  usuarios?: UsuarioTaller[];
  allowWakeUpRetry?: boolean;
  pdfAttachment?: PdfAttachmentPayload;
  imageAttachment?: ImageAttachmentPayload;
}

export interface DispatchSummary {
  success: boolean;
  results: ChannelDeliveryResult[];
  whatsappOkCount: number;
  whatsappFailCount: number;
  emailOkCount: number;
  emailFailCount: number;
  fallbackUrls: Array<{ label: string; url: string }>;
  needsAppsScriptUpdate: boolean;
  summaryText: string;
  attachmentWarnings?: string[];
}
