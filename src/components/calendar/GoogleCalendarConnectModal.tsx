import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Unplug,
  Users,
} from 'lucide-react';
import { GoogleCalendarListItem, GoogleCalendarStatus } from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';
import { GoogleCalendarService } from '../../services/googleCalendarService';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgModal,
  WjgSelect,
  toast,
} from '../ui';

interface GoogleCalendarConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: GoogleCalendarStatus | null;
  usuarios?: UsuarioTaller[];
  onRefreshStatus: () => Promise<void>;
  onPullGoogleEvents: () => Promise<void>;
}

export const GoogleCalendarConnectModal: React.FC<GoogleCalendarConnectModalProps> = ({
  isOpen,
  onClose,
  status,
  usuarios = [],
  onRefreshStatus,
  onPullGoogleEvents,
}) => {
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [calendars, setCalendars] = useState<GoogleCalendarListItem[]>([]);
  const [selectedCalId, setSelectedCalId] = useState<string>(status?.calendar_id || 'primary');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const redirectUri = typeof window !== 'undefined' ? `${window.location.origin}/` : '';
  const teamEmails = usuarios.filter(u => u.activo !== false && u.email).map(u => u.email!);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedCalId(status?.calendar_id || 'primary');
    if (status?.connected) {
      GoogleCalendarService.listCalendars().then(res => {
        if (res.success) setCalendars(res.calendars);
      });
    }
  }, [isOpen, status?.connected, status?.calendar_id]);

  const handleConnectOAuth = async () => {
    setLoadingAction('oauth');
    try {
      const res = await GoogleCalendarService.getAuthUrl(redirectUri);
      if (res.success && res.auth_url) {
        window.location.href = res.auth_url;
        return;
      }
      toast.error(res.error || 'No se pudo iniciar la conexión con Google.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleUseSharedWorkshopCalendar = async () => {
    setLoadingAction('shared');
    try {
      const res = await GoogleCalendarService.selectCalendar({
        create_shared_team_calendar: true,
        team_emails: teamEmails,
      });
      if (res.success) {
        toast.success(`Calendario compartido activo: ${res.calendar_summary}`);
        await onRefreshStatus();
      } else {
        toast.error(res.error || 'No se pudo activar el calendario compartido.');
      }
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSelectCalendar = async (calId: string) => {
    setSelectedCalId(calId);
    const match = calendars.find(c => c.id === calId);
    setLoadingAction('select');
    try {
      const res = await GoogleCalendarService.selectCalendar({
        calendar_id: calId,
        calendar_summary: match?.summary || calId,
        is_shared_team_calendar: !match?.primary,
        team_emails: teamEmails,
      });
      if (res.success) {
        toast.success(`Calendario activo: ${res.calendar_summary}`);
        await onRefreshStatus();
      } else {
        toast.error(res.error || 'No se pudo cambiar el calendario.');
      }
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSyncAcl = async () => {
    setLoadingAction('acl');
    try {
      const res = await GoogleCalendarService.syncTeamAcl(teamEmails);
      if (res.success) {
        toast.success(`Permisos ACL sincronizados para ${res.auto_accept_acl_emails?.length || 0} integrante(s).`);
        await onRefreshStatus();
      } else {
        toast.error(res.error || 'No se pudieron sincronizar los permisos ACL.');
      }
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePullNow = async () => {
    setLoadingAction('pull');
    try {
      await onPullGoogleEvents();
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDisconnect = async () => {
    setLoadingAction('disconnect');
    try {
      const res = await GoogleCalendarService.disconnect();
      if (res.success) {
        toast.info('Google Calendar desconectado.');
        setConfirmDisconnect(false);
        await onRefreshStatus();
      }
    } finally {
      setLoadingAction(null);
    }
  };

  const needsSecrets = Boolean(status && !status.hasGoogleSecrets);

  return (
    <>
      <WjgModal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="620px"
        title="Integración Google Calendar & Meet"
        subtitle="Calendario maestro compartido del taller con aceptación automática para el equipo"
        icon={<Calendar size={20} color="#38bdf8" />}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: '8px' }}>
            {status?.connected ? (
              <WjgButton
                variant="danger"
                size="sm"
                leftIcon={<Unplug size={15} />}
                onClick={() => setConfirmDisconnect(true)}
                loading={loadingAction === 'disconnect'}
              >
                Desconectar Cuenta
              </WjgButton>
            ) : (
              <span />
            )}
            <WjgButton variant="secondary" size="sm" onClick={onClose}>
              Cerrar
            </WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Estado de Conexión */}
          <WjgAlertBanner
            tone={status?.connected ? 'success' : needsSecrets ? 'warning' : 'info'}
            icon={status?.connected ? <CheckCircle2 size={18} /> : <KeyRound size={18} />}
            title={
              status?.connected
                ? `Conectado a ${status.google_email}`
                : needsSecrets
                  ? 'Configuración OAuth 2.0 Pendiente en Supabase'
                  : 'Listo para vincular la cuenta maestra de Google'
            }
          >
            {status?.connected ? (
              <span>
                Calendario activo: <strong>{status.calendar_summary || status.calendar_id}</strong>
                {status.last_sync_at ? ` • Última sync: ${new Date(status.last_sync_at).toLocaleString('es-CO')}` : ''}
              </span>
            ) : needsSecrets ? (
              <span>
                Faltan los secretos <code>GOOGLE_OAUTH_CLIENT_ID</code> y <code>GOOGLE_OAUTH_CLIENT_SECRET</code> en Supabase Edge Function Secrets.
              </span>
            ) : (
              <span>
                Conecta una sola vez la cuenta corporativa (ej. <strong>wjgeeks3d@gmail.com</strong>) para generar enlaces Meet reales y compartir eventos automáticamente con Germán, Juan y Wendy.
              </span>
            )}
          </WjgAlertBanner>

          {/* Guía de configuración si faltan secretos */}
          {needsSecrets && (
            <WjgCard style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#fff' }}>
                Pasos rápidos para activar Google OAuth 2.0:
              </div>
              <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                <li>En Google Cloud Console, habilita <strong>Google Calendar API</strong> y crea un cliente OAuth tipo <strong>Web Application</strong>.</li>
                <li>Agrega esta <strong>Authorized redirect URI</strong> exacta:</li>
              </ol>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <input type="text" readOnly className="form-input" value={redirectUri} style={{ fontSize: '0.78rem' }} />
                <WjgButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<Copy size={14} />}
                  onClick={() => {
                    navigator.clipboard?.writeText(redirectUri);
                    toast.success('Redirect URI copiada');
                  }}
                >
                  Copiar
                </WjgButton>
              </div>
              <ol start={3} style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                <li>En Supabase → Edge Functions → Secrets agrega <code>GOOGLE_OAUTH_CLIENT_ID</code> y <code>GOOGLE_OAUTH_CLIENT_SECRET</code>.</li>
                <li>Regresa aquí y presiona <strong>Conectar Google Calendar</strong>.</li>
              </ol>
            </WjgCard>
          )}

          {/* Acción Principal OAuth / Sincronización */}
          {!status?.connected ? (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <WjgButton
                variant="cyan"
                fullWidth
                loading={loadingAction === 'oauth'}
                onClick={handleConnectOAuth}
                leftIcon={<ExternalLink size={16} />}
                disabled={needsSecrets}
              >
                Conectar Google Calendar (OAuth 2.0)
              </WjgButton>
            </div>
          ) : (
            <>
              <WjgCard style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#fff' }}>
                    Calendario Maestro Activo
                  </span>
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    loading={loadingAction === 'shared'}
                    onClick={handleUseSharedWorkshopCalendar}
                  >
                    Crear / Usar "WJGEEKS 3D • Calendario Operativo"
                  </WjgButton>
                </div>

                {calendars.length > 0 && (
                  <WjgSelect
                    value={selectedCalId}
                    onChange={handleSelectCalendar}
                    options={calendars.map(c => ({
                      value: c.id,
                      label: c.primary ? `${c.summary} (Principal)` : c.summary,
                      subtitle: c.accessRole,
                    }))}
                  />
                )}

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <WjgButton
                    variant="primary"
                    size="sm"
                    loading={loadingAction === 'pull'}
                    leftIcon={<RefreshCw size={14} />}
                    onClick={handlePullNow}
                  >
                    Sincronizar Google ⇄ WJGEEKS Ahora
                  </WjgButton>
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    loading={loadingAction === 'oauth'}
                    onClick={handleConnectOAuth}
                  >
                    Cambiar Cuenta Google
                  </WjgButton>
                </div>
              </WjgCard>

              {/* Aceptación Automática del Equipo (ACL) */}
              <WjgCard style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={16} color="#10b981" />
                    Aceptación Automática del Equipo (ACL)
                  </span>
                  <WjgButton
                    variant="save"
                    size="sm"
                    loading={loadingAction === 'acl'}
                    leftIcon={<Users size={14} />}
                    onClick={handleSyncAcl}
                  >
                    Sincronizar Permisos
                  </WjgButton>
                </div>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Los correos activos del taller reciben acceso de escritura al calendario compartido para que todas las reuniones y alertas aparezcan de forma automática en sus celulares.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {teamEmails.map(email => {
                    const ok = status.auto_accept_acl_emails?.some(a => a.toLowerCase() === email.toLowerCase());
                    return (
                      <WjgBadge key={email} variant={ok ? 'success' : 'neutral'}>
                        {ok ? '✓ ' : ''}
                        {email}
                      </WjgBadge>
                    );
                  })}
                </div>
              </WjgCard>
            </>
          )}
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        onConfirm={handleDisconnect}
        loading={loadingAction === 'disconnect'}
        variant="warning"
        title="¿Desconectar Google Calendar?"
        confirmText="Sí, desconectar"
        message="Los eventos ya creados permanecerán guardados en WJGEEKS 3D PRO, pero dejarán de sincronizarse con Google hasta que vuelvas a vincular una cuenta."
      />
    </>
  );
};
