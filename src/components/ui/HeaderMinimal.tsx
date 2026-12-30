import React, { useState, useEffect, useRef } from 'react';
import { Sun, Moon, ShieldCheck, KeyRound, LogOut, Database, MessageSquare, ChevronDown, RefreshCw, Calendar, Trash2 } from 'lucide-react';
import { WhatsAppGatewayService } from '../../services/whatsappGatewayService';

interface HeaderMinimalProps {
  cloudStatus?: 'connected' | 'syncing' | 'offline';
  realtimeStatus?: 'live' | 'reconnecting' | 'offline';
  savingLabel?: string | null;
  pendingOutboxCount?: number;
  onClearFailedOutbox?: () => void;
  activeOperator?: string;
  lastSyncAt?: string | null;
  onManualSync?: () => void;
  onSelectOperator?: (operator: string) => void;
  onOpenDailyBriefing?: () => void;
  onOpenBackup?: () => void;
  onOpenWhatsAppConnect?: () => void;
  onOpenGoogleCalendar?: () => void;
  googleCalendarConnected?: boolean;
  onOpenChangePin?: () => void;
  onLogout?: () => void;
  onGoHome?: () => void;
  isHomeActive?: boolean;
  dailyAlertsCount?: number;
}

export const HeaderMinimal: React.FC<HeaderMinimalProps> = ({
  cloudStatus = 'connected',
  realtimeStatus,
  savingLabel = null,
  pendingOutboxCount = 0,
  onClearFailedOutbox,
  activeOperator = 'Juan',
  lastSyncAt = null,
  onManualSync,
  onOpenDailyBriefing,
  onOpenBackup,
  onOpenWhatsAppConnect,
  onOpenGoogleCalendar,
  googleCalendarConnected = false,
  onOpenChangePin,
  onLogout,
  onGoHome,
  isHomeActive = false,
  dailyAlertsCount = 0,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [waConnected, setWaConnected] = useState<boolean | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      if (import.meta.env.DEV && typeof window !== 'undefined') {
        const paramTheme = new URLSearchParams(window.location.search).get('theme');
        if (paramTheme === 'light' || paramTheme === 'dark') {
          return paramTheme;
        }
      }
      const saved = localStorage.getItem('wjg_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-theme', theme);
      const isQaParam =
        import.meta.env.DEV &&
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('qa_preview') === '1';
      if (!isQaParam) {
        localStorage.setItem('wjg_theme', theme);
      }
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    const isQaPreview =
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('qa_preview') === '1';
    if (isQaPreview) {
      setWaConnected(false);
      return;
    }
    let mounted = true;
    const pollWa = async () => {
      try {
        const res = await WhatsAppGatewayService.checkStatus();
        if (mounted) setWaConnected(Boolean(res.connected));
      } catch {
        if (mounted) setWaConnected(false);
      }
    };
    pollWa();
    const intervalId = setInterval(pollWa, 30000);
    const handleWaEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{ connected?: boolean }>;
      if (mounted && typeof custom.detail?.connected === 'boolean') {
        setWaConnected(custom.detail.connected);
      } else {
        pollWa();
      }
    };
    window.addEventListener('wjg:wa-status-updated', handleWaEvent);
    return () => {
      mounted = false;
      clearInterval(intervalId);
      window.removeEventListener('wjg:wa-status-updated', handleWaEvent);
    };
  }, []);

  const displayName = React.useMemo(() => {
    if (!activeOperator) return 'Operador';
    const clean = activeOperator.trim();
    if (clean === 'ADMIN_COBRANZAS') return 'Admin';
    if (clean === 'IMPRESION_MANTENIMIENTO') return 'Impresión';
    if (clean === 'PINTURA_ACABADOS') return 'Acabados';
    if (clean === 'VENTAS_POS') return 'Ventas';
    return clean;
  }, [activeOperator]);

  const shortDisplayName = React.useMemo(() => {
    const first = displayName.split(/\s+/)[0];
    return first || displayName;
  }, [displayName]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleAction = (cb?: () => void) => {
    setMenuOpen(false);
    if (cb) cb();
  };

  const resolvedRealtime: 'live' | 'reconnecting' | 'offline' =
    realtimeStatus ||
    (cloudStatus === 'offline' ? 'offline' : cloudStatus === 'syncing' ? 'reconnecting' : 'live');

  const liveBadge = React.useMemo(() => {
    if (pendingOutboxCount > 0) {
      return {
        color: 'var(--wjg-tone-danger-text)',
        bg: 'var(--wjg-tone-danger-bg)',
        border: 'var(--wjg-tone-danger-border)',
        shortText: `${pendingOutboxCount} sin subir`,
        fullText: `${pendingOutboxCount} cambio(s) pendiente(s) o rechazados en este dispositivo`,
      };
    }
    if (resolvedRealtime === 'live' && cloudStatus !== 'syncing') {
      return {
        color: 'var(--wjg-tone-success-text)',
        bg: 'var(--wjg-tone-success-bg)',
        border: 'var(--wjg-tone-success-border)',
        shortText: 'En vivo',
        fullText: 'En vivo (WebSocket activo)',
      };
    }
    if (resolvedRealtime === 'reconnecting' || cloudStatus === 'syncing') {
      return {
        color: 'var(--wjg-tone-warning-text)',
        bg: 'var(--wjg-tone-warning-bg)',
        border: 'var(--wjg-tone-warning-border)',
        shortText: 'Reconectando',
        fullText: 'Reconectando tiempo real...',
      };
    }
    return {
      color: 'var(--wjg-tone-danger-text)',
      bg: 'var(--wjg-tone-danger-bg)',
      border: 'var(--wjg-tone-danger-border)',
      shortText: 'Offline',
      fullText: 'Sin conexión en vivo (Modo Local)',
    };
  }, [pendingOutboxCount, resolvedRealtime, cloudStatus]);

  return (
    <header className="header-minimal">
      {/* Identidad de Marca Limpia */}
      <div className="header-brand">
        {onGoHome ? (
          <button
            type="button"
            className={`header-brand-home-btn ${isHomeActive ? 'is-active' : ''}`}
            onClick={onGoHome}
            title="Ir a la Página Inicial (Panel de Módulos)"
            aria-label="Ir a la Página Inicial"
            aria-current={isHomeActive ? 'page' : undefined}
          >
            <img
              src="/wjg_logo_vector.svg"
              alt="WJGEEKS Logo"
              className="header-brand-logo"
            />
            <span className="header-brand-title">WJGEEKS</span>
            <span className="header-brand-badge">3D PRO</span>
          </button>
        ) : (
          <>
            <img
              src="/wjg_logo_vector.svg"
              alt="WJGEEKS Logo"
              className="header-brand-logo"
            />
            <span className="header-brand-title">WJGEEKS</span>
            <span className="header-brand-badge">3D PRO</span>
          </>
        )}
        <div style={{ lineHeight: 1.1, display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="header-status-pill"
            onClick={() => setMenuOpen(true)}
            title={liveBadge.fullText}
            style={{
              backgroundColor: liveBadge.bg,
              border: `1px solid ${liveBadge.border}`,
              color: liveBadge.color,
              cursor: 'pointer',
              fontSize: '0.64rem',
              padding: '2px 7px',
            }}
          >
            <span className="header-status-dot" style={{ color: liveBadge.color }} />
            <span>{liveBadge.shortText}</span>
          </button>
          {savingLabel && (
            <span
              className="header-status-pill"
              title={savingLabel}
              style={{
                backgroundColor: 'var(--wjg-tone-cyan-bg)',
                border: '1px solid var(--wjg-tone-cyan-border)',
                color: 'var(--wjg-tone-cyan-text)',
                fontSize: '0.64rem',
                padding: '2px 7px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <RefreshCw size={10} style={{ animation: 'spin 0.9s linear infinite' }} />
              <span>{savingLabel}</span>
            </span>
          )}
          {pendingOutboxCount > 0 && onManualSync && (
            <button
              type="button"
              onClick={onManualSync}
              title={`Reintentar subir ${pendingOutboxCount} cambio(s) pendiente(s)`}
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.2)',
                border: '1px solid rgba(239, 68, 68, 0.5)',
                color: '#fca5a5',
                cursor: 'pointer',
                fontSize: '0.64rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '9999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <RefreshCw size={10} />
              <span>Reintentar ({pendingOutboxCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Menú Unificado de Operador Limpio (Sin elementos flotantes invasivos) */}
      <div className="header-right-actions" ref={menuRef} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          className="header-action-btn"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Cambiar a Tema Claro' : 'Cambiar a Tema Oscuro'}
          aria-label={theme === 'dark' ? 'Cambiar a Tema Claro' : 'Cambiar a Tema Oscuro'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '34px',
            height: '34px',
            borderRadius: '9999px',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-card)',
            color: theme === 'dark' ? '#fbbf24' : '#0284c7',
            cursor: 'pointer'
          }}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <button
          type="button"
          className="header-user-badge"
          onClick={() => setMenuOpen(prev => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          title={`Menú de ${displayName}`}
        >
          <ShieldCheck size={14} color="#38bdf8" style={{ flexShrink: 0 }} />
          <span className="header-user-name">{shortDisplayName}</span>
          {dailyAlertsCount > 0 && (
            <span className="header-alert-badge" title={`${dailyAlertsCount} alerta(s) pendiente(s)`}>
              {dailyAlertsCount}
            </span>
          )}
          <ChevronDown
            size={14}
            color="#94a3b8"
            style={{
              flexShrink: 0,
              transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease'
            }}
          />
        </button>

        {menuOpen && (
          <div className="header-operator-menu" role="menu">
            <div className="header-operator-menu-status">
              <span
                className="header-status-dot"
                style={{ color: liveBadge.color }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', minWidth: 0 }}>
                <span style={{ color: 'var(--text-main)', fontWeight: 700, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {displayName}
                </span>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 600 }}>
                  {liveBadge.fullText}
                  {lastSyncAt ? ` • ${lastSyncAt}` : ''}
                </span>
              </div>
            </div>

            {onManualSync && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item"
                onClick={() => handleAction(onManualSync)}
              >
                <RefreshCw size={15} color="#38bdf8" />
                <span>{pendingOutboxCount > 0 ? 'Sincronizar / Reintentar Ahora' : 'Sincronizar Ahora'}</span>
              </button>
            )}

            {pendingOutboxCount > 0 && onClearFailedOutbox && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item danger"
                onClick={() => handleAction(onClearFailedOutbox)}
              >
                <Trash2 size={15} color="#f87171" />
                <span>Limpiar cola atascada ({pendingOutboxCount})</span>
              </button>
            )}

            {onOpenDailyBriefing && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item"
                onClick={() => handleAction(onOpenDailyBriefing)}
              >
                <Sun size={15} color="#f59e0b" />
                <span>Resumen Diario 7AM</span>
                {dailyAlertsCount > 0 && (
                  <span className="header-menu-pill-alert">{dailyAlertsCount}</span>
                )}
              </button>
            )}

            {onOpenWhatsAppConnect && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item"
                onClick={() => handleAction(onOpenWhatsAppConnect)}
              >
                <MessageSquare size={15} color={waConnected ? '#4ade80' : '#fbbf24'} />
                <span>WhatsApp y Correo</span>
                {waConnected !== null && (
                  <span style={{
                    marginLeft: 'auto',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: '9999px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    backgroundColor: waConnected ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-warning-bg)',
                    border: waConnected ? '1px solid var(--wjg-tone-success-border)' : '1px solid var(--wjg-tone-warning-border)',
                    color: waConnected ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-warning-text)',
                  }}>
                    {waConnected ? 'QR OK' : 'Vincular QR'}
                  </span>
                )}
              </button>
            )}

            {onOpenGoogleCalendar && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item"
                onClick={() => handleAction(onOpenGoogleCalendar)}
              >
                <Calendar size={15} color={googleCalendarConnected ? '#4ade80' : '#38bdf8'} />
                <span>Google Calendar & Meet</span>
                <span style={{
                  marginLeft: 'auto',
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: '9999px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  backgroundColor: googleCalendarConnected ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-warning-bg)',
                  border: googleCalendarConnected ? '1px solid var(--wjg-tone-success-border)' : '1px solid var(--wjg-tone-warning-border)',
                  color: googleCalendarConnected ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-warning-text)',
                }}>
                  {googleCalendarConnected ? 'Conectado' : 'Vincular'}
                </span>
              </button>
            )}

            {onOpenBackup && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item"
                onClick={() => handleAction(onOpenBackup)}
              >
                <Database size={15} color="#38bdf8" />
                <span>Respaldos & Drive</span>
              </button>
            )}

            {onOpenChangePin && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item"
                onClick={() => handleAction(onOpenChangePin)}
              >
                <KeyRound size={15} color="#94a3b8" />
                <span>Cambiar PIN / Clave</span>
              </button>
            )}

            {onLogout && (
              <button
                type="button"
                role="menuitem"
                className="header-operator-menu-item danger"
                onClick={() => handleAction(onLogout)}
              >
                <LogOut size={15} color="#f87171" />
                <span>Cerrar Sesión</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
