import React, { useEffect, useMemo, useState } from 'react';
import { BellRing, CalendarCheck2, CheckCircle2, Eye, RotateCcw, Send, Trash2 } from 'lucide-react';
import {
  CalendarEvent,
  ConfiguracionTaller,
  OperationalAlertCandidate,
} from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';
import { dispatchOperationalAlert } from '../../services/operationalAlertsService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { StorageService } from '../../services/storageService';
import {
  DISMISSED_ALERTS_EVENT,
  dismissOperationalAlertKey,
  dismissOperationalAlertKeys,
  filterActiveAlertCandidates,
  getDismissedAlertKeys,
  restoreDismissedAlertKey,
} from '../../services/alertResolutionService';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgConfirmModal,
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
  onAlertEventDeleted?: (eventId: string) => void;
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
  onAlertEventDeleted,
  style,
}) => {
  const [sendingAll, setSendingAll] = useState(false);
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() => getDismissedAlertKeys());

  useEffect(() => {
    const syncKeys = () => setDismissedKeys(getDismissedAlertKeys());
    window.addEventListener(DISMISSED_ALERTS_EVENT, syncKeys);
    return () => window.removeEventListener(DISMISSED_ALERTS_EVENT, syncKeys);
  }, []);

  const scheduledMap = useMemo(() => {
    const map = new Map<string, CalendarEvent>();
    for (const ev of existingEvents) {
      if (ev.alert_key && ev.estado !== 'completado' && ev.estado !== 'cancelado') {
        map.set(ev.alert_key, ev);
      }
    }
    return map;
  }, [existingEvents]);

  const { active: activeCandidates, dismissed: dismissedCandidates } = useMemo(
    () => filterActiveAlertCandidates(candidates, dismissedKeys),
    [candidates, dismissedKeys]
  );

  if (candidates.length === 0) return null;

  const removeScheduledEventIfExists = async (alertKey: string) => {
    const existing = scheduledMap.get(alertKey);
    if (!existing) return;
    const localNext = StorageService.getCalendarEvents().filter(e => e.id !== existing.id);
    StorageService.saveCalendarEvents(localNext);
    await CloudSyncService.deleteCalendarEvent(existing.id);
    if (onAlertEventDeleted) onAlertEventDeleted(existing.id);
  };

  const handleDismissOne = async (cand: OperationalAlertCandidate) => {
    setDismissedKeys(dismissOperationalAlertKey(cand.alertKey, activeOperator));
    await removeScheduledEventIfExists(cand.alertKey);
    toast.success(`Alerta "${cand.etiquetaEstado}" marcada como resuelta.`);
  };

  const handleDismissAll = async () => {
    const keys = activeCandidates.map(c => c.alertKey);
    setDismissedKeys(dismissOperationalAlertKeys(keys, activeOperator));
    for (const k of keys) {
      await removeScheduledEventIfExists(k);
    }
    setConfirmClearAllOpen(false);
    setPreviewOpen(false);
    toast.success(`${keys.length} alerta(s) resuelta(s) y limpiada(s) en ${moduloLabel}.`);
  };

  const handleRestoreAllDismissed = () => {
    for (const cand of dismissedCandidates) {
      restoreDismissedAlertKey(cand.alertKey);
    }
    setDismissedKeys(getDismissedAlertKeys());
    toast.info(`Se restauraron ${dismissedCandidates.length} alerta(s) en ${moduloLabel}.`);
  };

  if (activeCandidates.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '10px',
          ...style,
        }}
      >
        <WjgButton
          variant="ghost"
          size="sm"
          leftIcon={<RotateCcw size={13} />}
          onClick={handleRestoreAllDismissed}
        >
          Mostrar / Restaurar {dismissedCandidates.length} alerta(s) resuelta(s)
        </WjgButton>
      </div>
    );
  }

  const hasDanger = activeCandidates.some(c => c.severidad === 'danger');
  const totalMonto = activeCandidates.reduce((sum, c) => sum + (Number(c.monto) || 0), 0);
  const yaProgramadas = activeCandidates.filter(c => scheduledMap.has(c.alertKey)).length;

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
      for (const cand of activeCandidates) {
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
        if (res.messagingSummary?.whatsappOkCount) waOk += 1;
        if (res.messagingSummary?.emailOkCount) emailOk += 1;
      }

      toast.success(
        `Alertas procesadas (${activeCandidates.length}): ${googleConnected ? `Google ${googleOk}/${activeCandidates.length} • ` : ''}WA ${waOk} • Correo ${emailOk}`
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
        title={`${moduloLabel}: ${activeCandidates.length} registro(s) requieren seguimiento`}
        style={{ marginBottom: '14px', ...style }}
        action={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<Eye size={14} />}
              onClick={() => setPreviewOpen(true)}
            >
              Ver ({activeCandidates.length})
            </WjgButton>
            <WjgButton
              variant="cyan"
              size="sm"
              loading={sendingAll}
              leftIcon={<Send size={14} />}
              onClick={handleDispatchAll}
            >
              Alertar Equipo
            </WjgButton>
            <WjgButton
              variant="danger"
              size="sm"
              leftIcon={<Trash2 size={14} />}
              onClick={() => setConfirmClearAllOpen(true)}
            >
              Limpiar todas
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
          <WjgBadge variant={yaProgramadas === activeCandidates.length ? 'success' : 'cyan'}>
            <CalendarCheck2 size={12} /> {yaProgramadas}/{activeCandidates.length} en Agenda
          </WjgBadge>
          <WjgBadge variant={googleConnected ? 'success' : 'neutral'}>
            {googleConnected ? 'Google Calendar Activo (9:00 AM • 1d / 30m)' : 'Solo Agenda Local + WA/Correo'}
          </WjgBadge>
          {dismissedCandidates.length > 0 && (
            <WjgButton
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw size={12} />}
              onClick={handleRestoreAllDismissed}
            >
              Restaurar ({dismissedCandidates.length})
            </WjgButton>
          )}
        </div>
      </WjgAlertBanner>

      <WjgModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        maxWidth="680px"
        title={`Alertas de ${moduloLabel}`}
        subtitle="Cada alerta agenda recordatorio AM en Google Calendar (1 día antes + 30 min antes) y notifica por WhatsApp y Correo"
        icon={<BellRing size={19} color="#fbbf24" />}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <WjgButton
                variant="cyan"
                size="sm"
                loading={sendingAll}
                leftIcon={<Send size={14} />}
                onClick={handleDispatchAll}
              >
                Despachar Todas ({activeCandidates.length})
              </WjgButton>
              <WjgButton
                variant="danger"
                size="sm"
                leftIcon={<Trash2 size={14} />}
                onClick={() => setConfirmClearAllOpen(true)}
              >
                Limpiar Todas
              </WjgButton>
            </div>
            <WjgButton variant="secondary" size="sm" onClick={() => setPreviewOpen(false)}>
              Cerrar
            </WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {activeCandidates.map(cand => {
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
                    <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)' }}>{cand.titulo}</span>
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

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <WjgButton
                    variant="primary"
                    size="sm"
                    loading={sendingKey === cand.alertKey}
                    leftIcon={<Send size={13} />}
                    onClick={() => handleDispatchOne(cand, true)}
                  >
                    {existing ? 'Re-notificar' : 'Programar'}
                  </WjgButton>
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<CheckCircle2 size={13} />}
                    onClick={() => void handleDismissOne(cand)}
                  >
                    Resolver / Borrar
                  </WjgButton>
                </div>
              </div>
            );
          })}
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={confirmClearAllOpen}
        onClose={() => setConfirmClearAllOpen(false)}
        onConfirm={() => void handleDismissAll()}
        title={`Limpiar alertas de ${moduloLabel}`}
        message={`¿Marcar como resueltas y ocultar las ${activeCandidates.length} alerta(s) activa(s) de ${moduloLabel}? También se eliminarán sus eventos pendientes asociados en Calendario. Podrás restaurarlas cuando quieras.`}
        confirmText="Limpiar todas"
        cancelText="Cancelar"
        variant="danger"
      />
    </>
  );
};
