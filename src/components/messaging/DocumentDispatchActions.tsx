import React, { useState } from 'react';
import { CheckCircle2, Eye, Send, ShieldCheck } from 'lucide-react';
import { EstadoRevisionDocumento } from '../../types';
import { WjgBadge, WjgButton, WjgConfirmModal } from '../ui';

export interface DocumentDispatchActionsProps {
  documentType: 'cotizacion' | 'pos';
  documentNumber: string;
  estadoRevision?: EstadoRevisionDocumento;
  revisadoPor?: string;
  revisadoAt?: string;
  clientActionLabel?: string;
  onSendToReview: () => void;
  onApproveReview?: () => void;
  onSendToClient: () => void;
}

export const DocumentDispatchActions: React.FC<DocumentDispatchActionsProps> = ({
  documentType,
  documentNumber,
  estadoRevision = 'pendiente',
  revisadoPor,
  revisadoAt,
  clientActionLabel = 'Enviar al Cliente',
  onSendToReview,
  onApproveReview,
  onSendToClient
}) => {
  const [confirmUnreviewedOpen, setConfirmUnreviewedOpen] = useState(false);

  const esAprobada = estadoRevision === 'aprobada';
  const esEnRevision = estadoRevision === 'en_revision';

  const docLabel = documentType === 'cotizacion' ? `Cotización ${documentNumber}` : `Venta ${documentNumber}`;
  const approvedDateShort = revisadoAt ? revisadoAt.slice(0, 10) : '';

  const handleClickSendToClient = () => {
    if (esAprobada) {
      onSendToClient();
      return;
    }
    setConfirmUnreviewedOpen(true);
  };

  return (
    <>
      <div
        className="wjg-dispatch-actions"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          flexWrap: 'wrap',
          width: '100%',
          minWidth: 0
        }}
      >
        <WjgBadge
          variant={esAprobada ? 'success' : esEnRevision ? 'warning' : 'neutral'}
          icon={esAprobada ? <ShieldCheck size={11} /> : <Eye size={11} />}
        >
          {esAprobada
            ? `Aprobada${revisadoPor ? ` · ${revisadoPor}` : ''}${approvedDateShort ? ` (${approvedDateShort})` : ''}`
            : esEnRevision
              ? 'En revisión'
              : 'Pendiente revisión'}
        </WjgBadge>

        <WjgButton
          type="button"
          variant="secondary"
          size="sm"
          leftIcon={<Eye size={13} color="#38bdf8" />}
          onClick={onSendToReview}
          title={`Enviar ${docLabel} al Grupo de Revisión de Cotizaciones y POS en WhatsApp`}
        >
          Revisar (Grupo)
        </WjgButton>

        {!esAprobada && onApproveReview && (
          <WjgButton
            type="button"
            variant="cyan"
            size="sm"
            leftIcon={<CheckCircle2 size={13} />}
            onClick={onApproveReview}
            title={`Marcar ${docLabel} como revisada y aprobada para envío al cliente`}
          >
            Aprobar Revisión
          </WjgButton>
        )}

        <WjgButton
          type="button"
          variant="whatsapp"
          size="sm"
          leftIcon={<Send size={13} />}
          onClick={handleClickSendToClient}
          title={
            esAprobada
              ? `Enviar ${docLabel} directamente al cliente`
              : `Enviar al cliente (${docLabel} aún sin aprobación de revisión interna)`
          }
        >
          {clientActionLabel}
        </WjgButton>
      </div>

      <WjgConfirmModal
        isOpen={confirmUnreviewedOpen}
        onClose={() => setConfirmUnreviewedOpen(false)}
        onConfirm={() => {
          setConfirmUnreviewedOpen(false);
          onSendToClient();
        }}
        title={`Enviar ${docLabel} sin revisión aprobada`}
        message="Este documento aún no tiene el visto bueno del equipo en el Grupo de Revisión. ¿Deseas enviarlo al cliente de todas formas?"
        confirmText="Sí, enviar al cliente"
        cancelText="Volver a revisar"
        variant="warning"
      />
    </>
  );
};
