import React, { useEffect, useState, useCallback } from 'react';
import { Activity, CheckCircle2, RefreshCw, ShieldAlert, Bug, Trash2, Radio } from 'lucide-react';
import { WjgBadge, WjgButton, WjgConfirmModal, WjgEmptyState, toast } from '../ui';
import {
  FrontendErrorRecord,
  captureFrontendError,
  deleteFrontendError,
  deleteResolvedFrontendErrors,
  fetchRecentFrontendErrors,
  getErrorMonitoringContext,
  resolveAllFrontendErrors,
  resolveFrontendError
} from '../../services/errorMonitoringService';
import {
  GatewayHealthLogRecord,
  clearGatewayHealthLogs,
  fetchGatewayHealthLogs,
  probeAndLogGatewayHealth
} from '../../services/alertResolutionService';

function getSeverityBadgeVariant(severity: FrontendErrorRecord['severity']): 'danger' | 'warning' | 'info' {
  if (severity === 'fatal' || severity === 'error') return 'danger';
  return 'warning';
}

export const FrontendErrorMonitorPanel: React.FC = () => {
  const [errors, setErrors] = useState<FrontendErrorRecord[]>([]);
  const [healthLogs, setHealthLogs] = useState<GatewayHealthLogRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);
  const [probingHealth, setProbingHealth] = useState<boolean>(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'resolve_all' | 'delete_resolved' | 'clear_health' | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [errList, logs] = await Promise.all([
        fetchRecentFrontendErrors(30),
        fetchGatewayHealthLogs(10)
      ]);
      setErrors(errList);
      setHealthLogs(logs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleControlledTest = async () => {
    setTesting(true);
    try {
      const ctx = getErrorMonitoringContext();
      const res = await captureFrontendError({
        source: 'manual_test',
        severity: 'warning',
        module: ctx.module || 'diagnostico',
        role: ctx.role || 'ADMIN_COBRANZAS',
        message: 'Prueba controlada de observabilidad frontend (sin PII)',
        metadata: { trigger: 'FrontendErrorMonitorPanel', verification: true }
      });
      if (res.sent) {
        toast.success('Evento de prueba enviado a frontend_error_logs en Supabase.');
      } else {
        toast.info(`Evento registrado localmente (${res.skippedReason || 'sin conexión a Supabase'}).`);
      }
      await loadAll();
    } finally {
      setTesting(false);
    }
  };

  const handleProbeHealth = async () => {
    setProbingHealth(true);
    try {
      const res = await probeAndLogGatewayHealth();
      if (res.ok) {
        toast.success(
          `Gateway /health respondió en ${res.latencyMs} ms (${res.connected ? 'WhatsApp conectado' : 'esperando QR'}).`
        );
      } else {
        toast.warning(`Gateway /health degradado o caído (${res.error || 'sin respuesta'}).`);
      }
      await loadAll();
    } finally {
      setProbingHealth(false);
    }
  };

  const handleResolve = async (id: string) => {
    setResolvingId(id);
    try {
      const ok = await resolveFrontendError(id);
      if (ok) {
        setErrors((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, resolved: true, resolved_at: new Date().toISOString() } : item
          )
        );
        toast.success('Error marcado como resuelto.');
      } else {
        toast.error('No se pudo actualizar el estado del error (requiere rol administrador).');
      }
    } finally {
      setResolvingId(null);
    }
  };

  const handleDeleteOne = async (id: string) => {
    setDeletingId(id);
    try {
      const ok = await deleteFrontendError(id);
      if (ok) {
        setErrors((prev) => prev.filter((item) => item.id !== id));
        toast.success('Alerta eliminada.');
      } else {
        toast.error('No se pudo borrar el error (requiere rol administrador).');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmedAction = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'resolve_all') {
      const ok = await resolveAllFrontendErrors();
      if (ok) {
        const nowIso = new Date().toISOString();
        setErrors(prev => prev.map(e => (e.resolved ? e : { ...e, resolved: true, resolved_at: nowIso })));
        toast.success('Todas las alertas frontend marcadas como resueltas.');
      } else {
        toast.error('No se pudieron resolver (requiere rol administrador).');
      }
    } else if (action === 'delete_resolved') {
      const ok = await deleteResolvedFrontendErrors();
      if (ok) {
        setErrors(prev => prev.filter(e => !e.resolved));
        toast.success('Alertas resueltas eliminadas.');
      } else {
        toast.error('No se pudieron eliminar (requiere rol administrador).');
      }
    } else if (action === 'clear_health') {
      const ok = await clearGatewayHealthLogs();
      if (ok) {
        setHealthLogs([]);
        toast.success('Historial de monitor /health limpiado.');
      } else {
        toast.error('No se pudo limpiar el historial.');
      }
    }
  };

  const openCount = errors.filter((e) => !e.resolved).length;
  const resolvedCount = errors.filter((e) => e.resolved).length;
  const criticalCount = errors.filter((e) => !e.resolved && (e.severity === 'fatal' || e.severity === 'error')).length;
  const syncPosCount = errors.filter((e) => !e.resolved && (e.source === 'cloud_sync' || e.source === 'pos')).length;
  const latestHealth = healthLogs[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Monitor externo /health WhatsApp Gateway (Render Free + Keepalive pg_cron cada 10 min) */}
      <div className="glass-card" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Radio size={18} color="var(--brand-cyan)" />
              Monitor /health — WhatsApp Gateway (Render Free)
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
              Keepalive automático vía <code>pg_cron</code> en Supabase cada <strong>10 minutos</strong> para evitar hibernación y registrar disponibilidad.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <WjgButton variant="cyan" size="sm" onClick={() => void handleProbeHealth()} disabled={probingHealth}>
              <Activity size={14} />
              <span>{probingHealth ? 'Probando...' : 'Probar /health ahora'}</span>
            </WjgButton>
            {healthLogs.length > 0 && (
              <WjgButton variant="danger" size="sm" onClick={() => setConfirmAction('clear_health')}>
                <Trash2 size={14} />
                <span>Limpiar historial</span>
              </WjgButton>
            )}
          </div>
        </div>

        {latestHealth ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.78rem' }}>
              <WjgBadge variant={latestHealth.status === 'ok' ? 'success' : latestHealth.status === 'down' ? 'danger' : latestHealth.status === 'degraded' ? 'warning' : 'info'}>
                {latestHealth.status.toUpperCase()}
              </WjgBadge>
              <span style={{ color: 'var(--text-main)' }}>
                Último ping: <strong>{new Date(latestHealth.checked_at).toLocaleString('es-CO')}</strong> ({latestHealth.source})
              </span>
              {latestHealth.latency_ms !== null && (
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  · {latestHealth.latency_ms} ms
                </span>
              )}
              <span style={{ color: 'var(--text-muted)' }}>· {healthLogs.length} registro(s) reciente(s)</span>
            </div>
            {latestHealth.error_message && (
              <div style={{ fontSize: '0.74rem', color: 'var(--wjg-tone-danger-text)', fontFamily: 'monospace' }}>
                {latestHealth.error_message}
              </div>
            )}
          </div>
        ) : (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Sin registros recientes en <code>whatsapp_gateway_health_logs</code>. Pulsa &ldquo;Probar /health ahora&rdquo; para validar en vivo.
          </div>
        )}
      </div>

      {/* Monitor de Errores Frontend */}
      <div className="glass-card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldAlert size={19} color="var(--brand-cyan)" />
              Monitor de Errores Frontend (Sin PII)
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
              Telemetría centralizada en Supabase (<code>frontend_error_logs</code>) conectada a <code>ErrorBoundary</code>, errores globales y cola <code>outbox</code>.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {openCount > 0 && (
              <WjgButton variant="secondary" size="sm" onClick={() => setConfirmAction('resolve_all')}>
                <CheckCircle2 size={14} />
                <span>Resolver todas ({openCount})</span>
              </WjgButton>
            )}
            {resolvedCount > 0 && (
              <WjgButton variant="danger" size="sm" onClick={() => setConfirmAction('delete_resolved')}>
                <Trash2 size={14} />
                <span>Borrar resueltos ({resolvedCount})</span>
              </WjgButton>
            )}
            <WjgButton variant="secondary" size="sm" onClick={handleControlledTest} disabled={testing}>
              <Bug size={14} />
              <span>{testing ? 'Enviando...' : 'Prueba controlada'}</span>
            </WjgButton>
            <WjgButton variant="secondary" size="sm" onClick={() => void loadAll()} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : undefined} />
              <span>{loading ? 'Actualizando...' : 'Actualizar'}</span>
            </WjgButton>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '16px' }}>
          <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Abiertos</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: openCount > 0 ? 'var(--brand-amber, #f59e0b)' : 'var(--brand-green, #10b981)' }}>
              {openCount}
            </div>
          </div>
          <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Fatales / Errores</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: criticalCount > 0 ? '#ef4444' : 'var(--text-main)' }}>
              {criticalCount}
            </div>
          </div>
          <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Sync / POS</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: syncPosCount > 0 ? '#f97316' : 'var(--text-main)' }}>
              {syncPosCount}
            </div>
          </div>
        </div>

        {errors.length === 0 ? (
          <WjgEmptyState
            icon={<Activity size={26} />}
            title="Sin errores registrados"
            description="El monitoreo activo no ha detectado excepciones recientes en la interfaz ni fallos repetidos de sincronización."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {errors.map((err) => (
              <div
                key={err.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-card)',
                  opacity: err.resolved ? 0.65 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <WjgBadge variant={err.resolved ? 'success' : getSeverityBadgeVariant(err.severity)}>
                      {err.resolved ? 'RESUELTO' : err.severity.toUpperCase()}
                    </WjgBadge>
                    <WjgBadge variant="neutral">{err.source}</WjgBadge>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      módulo: {err.module} · rol: {err.user_role || 'n/a'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {new Date(err.created_at).toLocaleString('es-CO')}
                    </span>
                    {!err.resolved && (
                      <WjgButton
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleResolve(err.id)}
                        disabled={resolvingId === err.id}
                      >
                        <CheckCircle2 size={13} />
                        <span>{resolvingId === err.id ? '...' : 'Resolver'}</span>
                      </WjgButton>
                    )}
                    <WjgButton
                      variant="danger"
                      size="sm"
                      onClick={() => void handleDeleteOne(err.id)}
                      disabled={deletingId === err.id}
                      title="Borrar esta alerta"
                    >
                      <Trash2 size={13} />
                      <span>{deletingId === err.id ? '...' : 'Borrar'}</span>
                    </WjgButton>
                  </div>
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', fontFamily: 'monospace', wordBreak: 'break-word' }}>
                  {err.message}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <WjgConfirmModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => void handleConfirmedAction()}
        title={
          confirmAction === 'resolve_all'
            ? 'Resolver todas las alertas'
            : confirmAction === 'delete_resolved'
              ? 'Borrar alertas resueltas'
              : 'Limpiar historial /health'
        }
        message={
          confirmAction === 'resolve_all'
            ? `¿Marcar las ${openCount} alerta(s) abierta(s) en frontend_error_logs como resueltas?`
            : confirmAction === 'delete_resolved'
              ? `¿Eliminar definitivamente las ${resolvedCount} alerta(s) ya resueltas de Supabase?`
              : '¿Eliminar todo el historial registrado de pings /health del WhatsApp Gateway?'
        }
        confirmText="Confirmar"
        cancelText="Cancelar"
        variant={confirmAction === 'resolve_all' ? 'warning' : 'danger'}
      />
    </div>
  );
};

export default FrontendErrorMonitorPanel;
