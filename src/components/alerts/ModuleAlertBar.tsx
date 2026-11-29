import React, { useMemo, useState } from 'react';
import { BellRing, CalendarCheck2, CheckCircle2, Eye, Send } from 'lucide-react';
import {
  CalendarEvent,
  ConfiguracionTaller,
  OperationalAlertCandidate,
} from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';
import { dispatchOperationalAlert } from '../../services/operationalAlertsService';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgModal,
  toast,
} from '../ui';

export interface ModuleAlertBarProps {
  moduloLabel: string;
  candidates: OperationalAlertCandidate[];
  existingEvents?: CalendarEvent[];
  usuarios?: UsuarioTaller[];
  config?: ConfiguracionTaller | null;
  googleConnected?: boolean;
  activeOperator?: string;
  activeOperatorId?: string;
  onAlertEventSaved?: (event: CalendarEvent) => void;
  style?: React.CSSProperties;
}

export const ModuleAlertBar: React.FC<ModuleAlertBarProps> = ({
  moduloLabel,
  candidates,
  existingEvents = [],
  usuarios = [],
  config,
  googleConnected = false,
  activeOperator,
  activeOperatorId,
  onAlertEventSaved,
  style,
}) => {
  const [sendingAll, setSendingAll] = useState(false);
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const scheduledMap = useMemo(() => {
    const map = new Map<string, CalendarEvent>();
    for (const ev of existingEvents) {
      if (ev.alert_key && ev.estado !== 'completado' && ev.estado !== 'cancelado') {
        map.set(ev.alert_key, ev);
      }
    }
    return map;
  }, [existingEvents]);

  if (candidates.length === 0) return null;

  const hasDanger = candidates.some(c => c.severidad === 'danger');
  const totalMonto = candidates.reduce((sum, c) => sum + (Number(c.monto) || 0), 0);
  const yaProgramadas = candidates.filter(c => scheduledMap.has(c.alertKey)).length;

  const handleDispatchOne = async (cand: OperationalAlertCandidate, forceNotify = true) => {
    setSendingKey(cand.alertKey);
    try {
      const res = await dispatchOperationalAlert(cand, {
        existingEvents,
        usuarios,
        config,
        activeOperator,
        activeOperatorId,
        googleConnected,
        forceNotify,
      });
      if (onAlertEventSaved) onAlertEventSaved(res.event);

      const parts: string[] = [];
      if (res.googleSynced) parts.push('Google Calendar');
      if (res.messagingSummary?.whatsappOkCount) parts.push(`WhatsApp (${res.messagingSummary.whatsappOkCount})`);
      if (res.messagingSummary?.emailOkCount) parts.push(`Correo (${res.messagingSummary.emailOkCount})`);
      toast.success(
        parts.length > 0
          ? `Alerta enviada por ${parts.join(' + ')}`
          : 'Alerta guardada en Calendario Operativo'
      );
    } catch {
      toast.error('No se pudo despachar la alerta.');
    } finally {
      setSendingKey(null);
    }
  };

  const handleDispatchAll = async () => {
    setSendingAll(true);
    let googleOk = 0;
    let waOk = 0;
    let emailOk = 0;
    try {
      for (const cand of candidates) {
        const res = await dispatchOperationalAlert(cand, {
          existingEvents,
          usuarios,
          config,
          activeOperator,
          activeOperatorId,
          googleConnected,
          forceNotify: false,
        });
        if (onAlertEventSaved) onAlertEventSaved(res.event);
        if (res.googleSynced) googleOk += 1;
        if (res.messagingSummary?.whatsappOkCount) waOk += res.messagingSummary.whatsappOkCount;
        if (res.messagingSummary?.emailOkCount) emailOk += res.messagingSummary.emailOkCount;
      }

      toast.success(
        `Alertas procesadas (${candidates.length}): ${googleConnected ? `Google ${googleOk}/${candidates.length} • ` : ''}WA ${waOk} • Correo ${emailOk}`
      );
    } catch {
      toast.error('Ocurrió un error procesando el lote de alertas.');
    } finally {
      setSendingAll(false);
    }
  };

  return (
    <>
      <WjgAlertBanner
        tone={hasDanger ? 'danger' : 'warning'}
        compact
        icon={<BellRing size={17} />}
        title={`${moduloLabel}: ${candidates.length} registro(s) requieren seguimiento`}
        style={{ marginBottom: '14px', ...style }}
        action={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<Eye size={14} />}
              onClick={() => setPreviewOpen(true)}
            >
              Ver ({candidates.length})
            </WjgButton>
            <WjgButton
              variant="cyan"
              size="sm"
              loading={sendingAll}
              leftIcon={<Send size={14} />}
              onClick={handleDispatchAll}
            >
              Alertar Equipo (Google + WA/Correo)
            </WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {totalMonto > 0 && (
            <span>
              Monto involucrado: <strong>${totalMonto.toLocaleString('es-CO')} COP</strong>
            </span>
          )}
          <WjgBadge variant={yaProgramadas === candidates.length ? 'success' : 'cyan'}>
            <CalendarCheck2 size={12} /> {yaProgramadas}/{candidates.length} en Agenda
          </WjgBadge>
          <WjgBadge variant={googleConnected ? 'success' : 'neutral'}>
            {googleConnected ? 'Google Calendar Activo (9:00 AM • 1d / 30m)' : 'Solo Agenda Local + WA/Correo'}
          </WjgBadge>
        </div>
      </WjgAlertBanner>

      <WjgModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        maxWidth="660px"
        title={`Alertas de ${moduloLabel}`}
        subtitle="Cada alerta agenda recordatorio AM en Google Calendar (1 día antes + 30 min antes) y notifica por WhatsApp y Correo"
        icon={<BellRing size={19} color="#fbbf24" />}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '8px', flexWrap: 'wrap' }}>
            <WjgButton
              variant="cyan"
              size="sm"
              loading={sendingAll}
              leftIcon={<Send size={14} />}
              onClick={handleDispatchAll}
            >
              Despachar Todas ({candidates.length})
            </WjgButton>
            <WjgButton variant="secondary" size="sm" onClick={() => setPreviewOpen(false)}>
              Cerrar
            </WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {candidates.map(cand => {
            const existing = scheduledMap.get(cand.alertKey);
            return (
              <div
                key={cand.alertKey}
                className="glass-card"
                style={{
                  margin: 0,
                  padding: '12px 14px',
                  borderLeft: `4px solid ${cand.severidad === 'danger' ? '#ef4444' : '#f59e0b'}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '3px' }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#fff' }}>{cand.titulo}</span>
                    <WjgBadge variant={cand.severidad === 'danger' ? 'danger' : 'warning'}>
                      {cand.etiquetaEstado}
                    </WjgBadge>
                    {existing && (
                      <WjgBadge variant="success" icon={<CheckCircle2 size={11} />}>
                        En Agenda {existing.fecha_inicio.slice(0, 10)}
                      </WjgBadge>
                    )}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{cand.descripcion}</div>
                </div>

                <WjgButton
                  variant="primary"
                  size="sm"
                  loading={sendingKey === cand.alertKey}
                  leftIcon={<Send size={13} />}
                  onClick={() => handleDispatchOne(cand, true)}
                >
                  {existing ? 'Re-notificar' : 'Programar y Alertar'}
                </WjgButton>
              </div>
            );
          })}
        </div>
      </WjgModal>
    </>
  );
};
