import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unplug,
  Users,
  Zap,
} from 'lucide-react';
import { GoogleCalendarListItem, GoogleCalendarStatus } from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';
import { GoogleCalendarService } from '../../services/googleCalendarService';
import { GoogleSheetsSyncService, OFFICIAL_APPS_SCRIPT_URL } from '../../services/googleSheetsSyncService';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgModal,
  WjgSelect,
  WjgTextInput,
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

  const defaultGasUrl =
    status?.apps_script_url ||
    GoogleSheetsSyncService.getConfig().webAppUrl ||
    OFFICIAL_APPS_SCRIPT_URL;
  const [gasUrlInput, setGasUrlInput] = useState<string>(defaultGasUrl);
  const [copiedScript, setCopiedScript] = useState(false);
  const [needsScriptUpdateHint, setNeedsScriptUpdateHint] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [showAdvancedOAuth, setShowAdvancedOAuth] = useState(false);

  const redirectUri = typeof window !== 'undefined' ? `${window.location.origin}/` : '';
  const teamEmails = usuarios.filter(u => u.activo !== false && u.email).map(u => u.email!);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedCalId(status?.calendar_id || 'primary');
    setGasUrlInput(
      status?.apps_script_url ||
        GoogleSheetsSyncService.getConfig().webAppUrl ||
        OFFICIAL_APPS_SCRIPT_URL
    );
    setNeedsScriptUpdateHint(false);
    setConnectionError(null);
    if (status?.connected) {
      GoogleCalendarService.listCalendars().then(res => {
        if (res.success) setCalendars(res.calendars);
      });
    }
  }, [isOpen, status?.connected, status?.calendar_id, status?.apps_script_url]);

  const handleConnectAppsScript = async () => {
    const cleanUrl = gasUrlInput.trim();
    if (!cleanUrl.startsWith('https://script.google.com/macros/s/')) {
      toast.warning('Ingresa una URL válida de Google Apps Script (/exec).');
      return;
    }
    setLoadingAction('gas');
    setNeedsScriptUpdateHint(false);
    setConnectionError(null);
    try {
      GoogleSheetsSyncService.saveConfig({ webAppUrl: cleanUrl });
      const res = await GoogleCalendarService.connectAppsScript(
        cleanUrl,
        status?.connected_by || 'Equipo WJGEEKS',
        teamEmails
      );
      if (res.success) {
        setConnectionError(null);
        toast.success(`¡Google Calendar conectado gratis ($0) en ${res.google_email}!`);
        await onRefreshStatus();
        await onPullGoogleEvents();
      } else {
        if ((res as any).needsAppsScriptUpdate || (res as any).needsCalendarAuth) {
          setNeedsScriptUpdateHint(true);
        }
        const errMsg = res.error || 'No se pudo conectar con Google Apps Script.';
        setConnectionError(errMsg);
        toast.error(errMsg);
      }
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(GoogleSheetsSyncService.getAppsScriptCode());
      setCopiedScript(true);
      toast.success('Código Google Apps Script copiado al portapapeles.');
      setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      toast.error('No se pudo copiar automáticamente.');
    }
  };

  const handleConnectOAuth = async () => {
    setLoadingAction('oauth');
    try {
      const res = await GoogleCalendarService.getAuthUrl(redirectUri);
      if (res.success && res.auth_url) {
        window.location.href = res.auth_url;
        return;
      }
      toast.error(res.error || 'No se pudo iniciar la conexión OAuth.');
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

  const needsOAuthSecrets = Boolean(status && !status.hasGoogleSecrets);

  return (
    <>
      <WjgModal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="660px"
        title="Integración Google Calendar & Meet ($0)"
        subtitle="Puente gratuito vía Google Apps Script (sin Google Cloud ni tarjeta) + aceptación automática"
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
          {/* Estado General */}
          <WjgAlertBanner
            tone={status?.connected ? 'success' : 'info'}
            icon={status?.connected ? <CheckCircle2 size={18} /> : <Sparkles size={18} />}
            title={
              status?.connected
                ? `Conectado a ${status.google_email} (${status.provider_mode === 'oauth' ? 'OAuth 2.0' : 'Apps Script $0'})`
                : 'Modo Gratuito Recomendado: Google Apps Script ($0)'
            }
          >
            {status?.connected ? (
              <span>
                Calendario activo: <strong>{status.calendar_summary || status.calendar_id}</strong>
                {status.last_sync_at ? ` • Última sync: ${new Date(status.last_sync_at).toLocaleString('es-CO')}` : ''}
              </span>
            ) : (
              <span>
                Usa el mismo <strong>Google Apps Script</strong> de Drive/Correo sin crear proyecto en Google Cloud, sin tarjeta y sin vencimiento de tokens.
              </span>
            )}
          </WjgAlertBanner>

          {/* Aviso si falta activar Servicio Avanzado Calendar en Apps Script */}
          {status?.connected && status.provider_mode !== 'oauth' && !status.advanced_calendar_enabled && (
            <WjgAlertBanner
              tone="warning"
              compact
              title="Para generar enlaces de Google Meet y ACL automático"
            >
              En tu editor de Google Apps Script haz clic en <strong>Servicios (+) → Google Calendar API → Añadir</strong> y publica una <strong>Nueva versión</strong>. Mientras tanto los eventos se crean en modo básico sin enlace Meet.
            </WjgAlertBanner>
          )}

          {/* Configuración Modo Gratuito Google Apps Script */}
          <WjgCard style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Zap size={16} color="#38bdf8" />
                Puente Google Apps Script (wjgeeks3d@gmail.com)
              </span>
              <WjgBadge variant="success">$0 / mes • Sin Google Cloud</WjgBadge>
            </div>

            <WjgTextInput
              label="URL de Aplicación Web (/exec)"
              value={gasUrlInput}
              onChange={setGasUrlInput}
              placeholder="https://script.google.com/macros/s/.../exec"
            />

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <WjgButton
                variant="cyan"
                size="sm"
                loading={loadingAction === 'gas'}
                leftIcon={<Zap size={14} />}
                onClick={handleConnectAppsScript}
              >
                {status?.connected ? 'Revalidar y Reconectar ($0)' : 'Probar y Conectar Gratis ($0)'}
              </WjgButton>

              <WjgButton
                variant="secondary"
                size="sm"
                leftIcon={copiedScript ? <Check size={14} color="#34d399" /> : <Code2 size={14} />}
                onClick={handleCopyAppsScript}
              >
                {copiedScript ? '¡Código v4.0 Copiado!' : 'Copiar Código Apps Script Actualizado (v4.0)'}
              </WjgButton>
            </div>

            {connectionError && (
              <WjgAlertBanner
                tone="danger"
                compact
                icon={<AlertTriangle size={16} />}
                title="Diagnóstico del puente Apps Script"
              >
                {connectionError}
              </WjgAlertBanner>
            )}

            {(needsScriptUpdateHint || !status?.connected) && (
              <div
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--wjg-tone-cyan-border)',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  fontSize: '0.76rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.55,
                }}
              >
                <strong>Único paso en Google (2 min, una sola vez):</strong>
                <ol style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
                  <li>Haz clic en <strong>Copiar Código Apps Script Actualizado (v4.0)</strong>, pégalo en <code>script.google.com</code> reemplazando todo y guarda (<code>Ctrl+S</code>).</li>
                  <li>En el menú izquierdo de Apps Script: <strong>Servicios (+) → Google Calendar API → Añadir</strong> (habilita Google Meet y aceptación automática).</li>
                  <li>En la barra superior del editor elige la función <code>autorizarPermisosCalendario</code> → clic en <strong>▶ Ejecutar</strong> → acepta los permisos de Google.</li>
                  <li>Haz clic en <strong>Implementar → Administrar implementaciones → Editar (✏️) → Versión: Nueva versión → Implementar</strong> (si creas una <em>Nueva implementación</em>, copia su nueva URL <code>/exec</code> y pégala arriba) → pulsa <strong>Probar y Conectar Gratis ($0)</strong> aquí.</li>
                </ol>
              </div>
            )}
          </WjgCard>

          {/* Controles cuando ya está conectado */}
          {status?.connected && (
            <>
              <WjgCard style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-main)' }}>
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
                </div>
              </WjgCard>

              <WjgCard style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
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

          {/* Opción Avanzada Secundaria OAuth 2.0 */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '8px' }}>
            <button
              type="button"
              onClick={() => setShowAdvancedOAuth(v => !v)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <KeyRound size={13} />
              {showAdvancedOAuth ? 'Ocultar Modo Avanzado OAuth 2.0 (Google Cloud)' : '¿Prefieres usar Google Cloud OAuth 2.0? Mostrar opción avanzada'}
            </button>

            {showAdvancedOAuth && (
              <WjgCard style={{ padding: '12px', marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {needsOAuthSecrets ? (
                  <>
                    <div style={{ fontSize: '0.76rem', color: '#fbbf24' }}>
                      Requiere configurar <code>GOOGLE_OAUTH_CLIENT_ID</code> y <code>GOOGLE_OAUTH_CLIENT_SECRET</code> en Supabase con Redirect URI:
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input type="text" readOnly className="form-input" value={redirectUri} style={{ fontSize: '0.76rem' }} />
                      <WjgButton
                        variant="secondary"
                        size="sm"
                        leftIcon={<Copy size={13} />}
                        onClick={() => {
                          navigator.clipboard?.writeText(redirectUri);
                          toast.success('Redirect URI copiada');
                        }}
                      >
                        Copiar
                      </WjgButton>
                    </div>
                  </>
                ) : (
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    loading={loadingAction === 'oauth'}
                    onClick={handleConnectOAuth}
                    leftIcon={<ExternalLink size={14} />}
                  >
                    Conectar con Google Cloud OAuth 2.0
                  </WjgButton>
                )}
              </WjgCard>
            )}
          </div>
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
