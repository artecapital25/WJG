import React from 'react';
import { ConfiguracionTaller } from '../../types';
import { EmailTipo, MessagingContextType } from '../../services/messaging';
import {
  TemplateAudiencia,
  TemplateModuloActividad,
  TemplateRenderContext
} from '../../features/messagingTemplates';
import { WjgMessageDispatcherModal } from '../messaging/WjgMessageDispatcherModal';

export interface ResumenFinancieroItem {
  etiqueta: string;
  valor: string;
  destacado?: boolean;
}

export interface ModalConfirmacionWhatsAppProps {
  isOpen: boolean;
  onClose: () => void;
  titulo: string;
  subtitulo?: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteCorreo?: string;
  mensajeWhatsApp: string;
  resumenDetalle: ResumenFinancieroItem[];
  onConfirmadoExitoso: () => void;
  onConfirmarSinEnvio: () => void;
  context?: MessagingContextType;
  emailType?: EmailTipo;
  emailSubject?: string;
  emailData?: Record<string, any>;
  trackingUrl?: string;
  moduloActividad?: TemplateModuloActividad;
  templateAudiencia?: TemplateAudiencia;
  templateContext?: TemplateRenderContext;
  initialTemplateKey?: string;
  initialEmailBadge?: string;
  initialEmailTitle?: string;
  initialEmailBody?: string;
  initialEmailCtaLabel?: string;
  accentTone?: string;
  saldoPendienteAlerta?: number;
  entidadTipo?: string;
  entidadId?: string;
  config?: ConfiguracionTaller | null;
  pdfAttachmentBuilder?: () => Promise<{ filename: string; base64: string; caption?: string } | null>;
  imageAttachment?: { imageBase64: string; caption?: string; mimetype?: string } | null;
  defaultAttachPdf?: boolean;
  defaultAttachImage?: boolean;
}

/**
 * Wrapper reutilizable para confirmación de despacho a clientes externos (Cotizaciones / POS).
 * Delega el envío multi-canal (WhatsApp + Correo Verificado) al motor central WjgMessageDispatcherModal.
 */
export const ModalConfirmacionWhatsApp: React.FC<ModalConfirmacionWhatsAppProps> = ({
  isOpen,
  onClose,
  titulo,
  subtitulo,
  clienteNombre,
  clienteTelefono,
  clienteCorreo,
  mensajeWhatsApp,
  resumenDetalle,
  onConfirmadoExitoso,
  onConfirmarSinEnvio,
  context = 'general',
  emailType = 'cotizacion',
  emailSubject,
  emailData,
  trackingUrl,
  moduloActividad,
  templateAudiencia,
  templateContext,
  initialTemplateKey,
  initialEmailBadge,
  initialEmailTitle,
  initialEmailBody,
  initialEmailCtaLabel,
  accentTone,
  saldoPendienteAlerta,
  entidadTipo,
  entidadId,
  config,
  pdfAttachmentBuilder,
  imageAttachment,
  defaultAttachPdf,
  defaultAttachImage
}) => {
  return (
    <WjgMessageDispatcherModal
      isOpen={isOpen}
      onClose={onClose}
      title={titulo}
      subtitle={subtitulo || 'Despacho oficial por WhatsApp (+57 320 2796115) y Correo Verificado'}
      context={context}
      defaultTargetMode="cliente"
      hideModeSelector={true}
      externalRecipient={{
        nombre: clienteNombre,
        telefono: clienteTelefono,
        correo: clienteCorreo
      }}
      resumenDetalle={resumenDetalle}
      initialWhatsAppText={mensajeWhatsApp}
      initialEmailSubject={emailSubject || `${titulo} — WJGEEKS 3D`}
      emailType={emailType}
      emailData={emailData}
      trackingUrl={trackingUrl}
      moduloActividad={moduloActividad}
      templateAudiencia={templateAudiencia}
      templateContext={templateContext}
      initialTemplateKey={initialTemplateKey}
      initialEmailBadge={initialEmailBadge}
      initialEmailTitle={initialEmailTitle}
      initialEmailBody={initialEmailBody}
      initialEmailCtaLabel={initialEmailCtaLabel}
      accentTone={accentTone}
      saldoPendienteAlerta={saldoPendienteAlerta}
      entidadTipo={entidadTipo}
      entidadId={entidadId}
      config={config}
      pdfAttachmentBuilder={pdfAttachmentBuilder}
      imageAttachment={imageAttachment}
      defaultAttachPdf={defaultAttachPdf}
      defaultAttachImage={defaultAttachImage}
      primaryButtonLabel="Enviar y Guardar"
      secondarySaveAction={{
        label: 'Guardar sin enviar',
        onClick: onConfirmarSinEnvio
      }}
      onDispatched={summary => {
        if (summary.success) {
          onConfirmadoExitoso();
        }
      }}
      onFallbackOpened={onConfirmadoExitoso}
    />
  );
};
