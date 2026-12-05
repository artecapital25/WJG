import React, { useState } from 'react';
import { ShieldCheck, Eye, EyeOff, Smartphone, KeyRound, Loader2, LogIn } from 'lucide-react';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { AuthSecurityService } from '../../services/authSecurityService';
import { MustChangePasswordModal } from './MustChangePasswordModal';
import { CambiarPinModal } from './CambiarPinModal';
import { useUsuariosTaller } from '../../hooks/useUsuariosTaller';
import { LegalDocumentsModal, LegalDocTab } from '../../features/legal';
import { WjgAlertBanner, WjgButton, WjgSwitch, toast } from '../ui';

interface StaffAuthGuardProps {
  onLoginSuccess: (userLabel: string) => void;
}

const STAFF_QUICK_PICKS = ['Germán', 'Wendy', 'Juan'];

export const StaffAuthGuard: React.FC<StaffAuthGuardProps> = ({ onLoginSuccess }) => {
  const { recuperarPin } = useUsuariosTaller(false);
  const [loginMethod, setLoginMethod] = useState<'profile' | 'credentials'>('profile');
  const [selectedStaff, setSelectedStaff] = useState<string>('Germán');
  const [emailOrPhone, setEmailOrPhone] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberDevice, setRememberDevice] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [legalTab, setLegalTab] = useState<LegalDocTab | null>(null);

  // Modales de Recuperación y Cambio Obligatorio
  const [showPinRecoveryModal, setShowPinRecoveryModal] = useState<boolean>(false);
  const [showMustChangeModal, setShowMustChangeModal] = useState<boolean>(false);
  const [mustChangeUserId] = useState<string>('');
  const [pendingSuccessLabel] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMessage('Por favor ingresa tu contraseña o PIN de acceso.');
      return;
    }

    const identifier = loginMethod === 'profile' ? selectedStaff : emailOrPhone.trim();
    if (!identifier) {
      setErrorMessage('Ingresa tu nombre, correo o teléfono de operador.');
      return;
    }

    setErrorMessage(null);
    setLoading(true);

    try {
      const enteredPassword = password.trim();

      if (isSupabaseConfigured) {
        const res = await AuthSecurityService.loginWithBridge(identifier, enteredPassword);
        if (res.success && res.user) {
          await finalizeLogin(res.user.nombre || identifier, res.user);
          return;
        }
        setErrorMessage(res.error || 'Contraseña o PIN incorrecto. Puedes recuperar tu acceso por cédula y teléfono.');
        return;
      }

      setErrorMessage('Configuración de autenticación en nube no disponible.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error validando credenciales de acceso.');
    } finally {
      setLoading(false);
    }
  };

  const finalizeLogin = async (label: string, userObj?: any) => {
    if (rememberDevice) {
      AuthSecurityService.saveTrustedDevice(label);
    } else {
      sessionStorage.setItem('wjg_admin_unlocked', 'true');
      localStorage.setItem('wjg_staff_user', label);
    }

    // Registrar última conexión e historial de dispositivo (seguro vs nuevo)
    if (userObj?.id) {
      try {
        await AuthSecurityService.recordUserConnection(userObj.id, rememberDevice);
      } catch (e) {
        console.warn('Error registrando conexión de dispositivo:', e);
      }
    } else {
      try {
        const cached: any[] = JSON.parse(localStorage.getItem('wjg_usuarios_taller_cache') || '[]');
        const found = cached.find(u => u.nombre && u.nombre.toLowerCase() === label.toLowerCase());
        if (found?.id) {
          await AuthSecurityService.recordUserConnection(found.id, rememberDevice);
        }
      } catch {}
    }

    toast.success(`Acceso Autorizado • Sesión activa como ${label}`);
    onLoginSuccess(label);
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#070a10',
        padding: '16px',
        position: 'relative',
        overflowX: 'hidden',
        fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)'
      }}
    >
      {/* Resplandor único de marca (#1b62b1) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-18%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '520px',
          height: '520px',
          background: 'radial-gradient(circle, rgba(27, 98, 177, 0.2) 0%, transparent 70%)',
          pointerEvents: 'none'
        }}
      />

      <div
        style={{
          width: '100%',
          maxWidth: '450px',
          background: 'rgba(13, 19, 31, 0.94)',
          border: '1px solid rgba(56, 189, 248, 0.22)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderRadius: '22px',
          padding: 'clamp(22px, 5vw, 34px)',
          boxShadow: '0 24px 48px -12px rgba(0, 0, 0, 0.78)',
          position: 'relative',
          zIndex: 1
        }}
      >
        {/* Header con Logo Oficial WJGEEKS 3D */}
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '16px',
              background: 'rgba(27, 98, 177, 0.16)',
              border: '1px solid rgba(56, 189, 248, 0.32)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '12px'
            }}
          >
            <img
              src="/wjg_logo_vector.svg"
              alt="WJGEEKS 3D PRO"
              width={44}
              height={44}
              style={{ display: 'block', objectFit: 'contain' }}
            />
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-display, Outfit, sans-serif)',
              fontSize: '1.45rem',
              fontWeight: 800,
              color: '#f8fafc',
              margin: '0 0 4px 0',
              letterSpacing: '-0.01em'
            }}
          >
            WJGEEKS <span style={{ color: '#38bdf8' }}>3D</span> PRO
          </h1>
          <p style={{ fontSize: '0.84rem', color: '#94a3b8', margin: 0 }}>
            Acceso Interno del Equipo de Taller
          </p>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '10px',
              padding: '4px 12px',
              borderRadius: '999px',
              backgroundColor: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.24)',
              fontSize: '0.73rem',
              color: '#38bdf8',
              fontWeight: 600
            }}
          >
            <ShieldCheck size={14} /> Operación Exclusiva para Personal Autorizado
          </div>
        </div>

        {/* Selector de Método: Equipo Taller vs Correo / WhatsApp */}
        <div
          role="tablist"
          aria-label="Método de acceso"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            backgroundColor: 'rgba(7, 10, 16, 0.72)',
            borderRadius: '12px',
            padding: '4px',
            marginBottom: '18px',
            border: '1px solid rgba(148, 163, 184, 0.14)'
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'profile'}
            onClick={() => {
              setLoginMethod('profile');
              setErrorMessage(null);
            }}
            style={{
              minHeight: '44px',
              padding: '8px 12px',
              borderRadius: '9px',
              border: 'none',
              backgroundColor: loginMethod === 'profile' ? '#1b62b1' : 'transparent',
              color: loginMethod === 'profile' ? '#ffffff' : '#94a3b8',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'background-color 0.2s, color 0.2s'
            }}
          >
            Equipo Taller
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'credentials'}
            onClick={() => {
              setLoginMethod('credentials');
              setErrorMessage(null);
            }}
            style={{
              minHeight: '44px',
              padding: '8px 12px',
              borderRadius: '9px',
              border: 'none',
              backgroundColor: loginMethod === 'credentials' ? '#1b62b1' : 'transparent',
              color: loginMethod === 'credentials' ? '#ffffff' : '#94a3b8',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'background-color 0.2s, color 0.2s'
            }}
          >
            Correo / WhatsApp
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {loginMethod === 'profile' && (
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  marginBottom: '8px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}
              >
                Selecciona tu Perfil
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {STAFF_QUICK_PICKS.map(name => {
                  const isSelected = selectedStaff === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setSelectedStaff(name);
                        setErrorMessage(null);
                      }}
                      style={{
                        minHeight: '44px',
                        padding: '10px 6px',
                        borderRadius: '12px',
                        border: isSelected ? '2px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.16)',
                        backgroundColor: isSelected ? 'rgba(27, 98, 177, 0.22)' : 'rgba(7, 10, 16, 0.6)',
                        color: isSelected ? '#f8fafc' : '#cbd5e1',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        transition: 'border-color 0.2s, background-color 0.2s'
                      }}
                    >
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          backgroundColor: isSelected ? '#1b62b1' : '#1e293b',
                          border: isSelected ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.2)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '0.86rem'
                        }}
                      >
                        {name.charAt(0)}
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: isSelected ? 700 : 500 }}>
                        {name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {loginMethod === 'credentials' && (
            <div>
              <label
                htmlFor="wjg-staff-identifier"
                style={{
                  display: 'block',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  marginBottom: '8px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}
              >
                Correo o WhatsApp de Operador
              </label>
              <input
                id="wjg-staff-identifier"
                type="text"
                autoComplete="username"
                value={emailOrPhone}
                onChange={e => setEmailOrPhone(e.target.value)}
                placeholder="correo@wjgeeks.com o 300..."
                autoFocus
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: '#070a10',
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                  color: '#f8fafc',
                  fontSize: '16px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          )}

          {/* Campo de Contraseña / PIN */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
              <label
                htmlFor="wjg-staff-password"
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}
              >
                Contraseña / PIN
              </label>
              <button
                type="button"
                onClick={() => setShowPinRecoveryModal(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#38bdf8',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '4px 0',
                  minHeight: '32px'
                }}
              >
                ¿Olvidaste tu clave?
              </button>
            </div>
            <div style={{ position: 'relative' }}>
              <input
                id="wjg-staff-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Ingresa tu PIN o contraseña..."
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '12px 48px 12px 14px',
                  borderRadius: '12px',
                  backgroundColor: '#070a10',
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                  color: '#f8fafc',
                  fontSize: '16px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Ocultar clave' : 'Mostrar clave'}
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '4px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '40px',
                  height: '40px',
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '6px' }}>
              Puedes usar PIN numérico o tu contraseña personal y cambiarla desde Usuarios.
            </div>
          </div>

          <WjgSwitch
            checked={rememberDevice}
            onChange={setRememberDevice}
            accentColor="#38bdf8"
            label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}>
                <Smartphone size={14} color="#38bdf8" />
                Recordar este dispositivo (30 días)
              </span>
            }
          />

          {errorMessage && (
            <WjgAlertBanner tone="danger" compact>
              {errorMessage}
            </WjgAlertBanner>
          )}

          <WjgButton
            type="submit"
            variant="primary"
            fullWidth
            disabled={loading}
            leftIcon={loading ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />}
            style={{
              minHeight: '46px',
              background: 'linear-gradient(135deg, #1b62b1 0%, #2577d0 100%)',
              fontSize: '0.95rem',
              fontWeight: 700
            }}
          >
            {loading ? 'Validando acceso...' : 'Ingresar al Taller'}
          </WjgButton>
        </form>

        {/* Recuperación y transparencia legal */}
        <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setShowPinRecoveryModal(true)}
            style={{
              background: 'none',
              border: 'none',
              color: '#38bdf8',
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 600,
              minHeight: '36px'
            }}
          >
            <KeyRound size={14} /> Restablecer PIN / Clave por Cédula
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
              justifyContent: 'center',
              fontSize: '0.72rem',
              color: '#64748b'
            }}
          >
            <span>🔒 Sesión JWT</span>
            <span>•</span>
            <button
              type="button"
              onClick={() => setLegalTab('privacidad')}
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, fontSize: '0.72rem', textDecoration: 'underline' }}
            >
              Privacidad (Ley 1581)
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setLegalTab('cookies')}
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, fontSize: '0.72rem', textDecoration: 'underline' }}
            >
              Cookies y Sesión
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Restablecimiento de PIN por Cédula y Teléfono */}
      <CambiarPinModal
        isOpen={showPinRecoveryModal}
        onClose={() => setShowPinRecoveryModal(false)}
        mode="recovery"
        onRecuperarPin={recuperarPin}
        onSuccess={() => {
          setShowPinRecoveryModal(false);
          toast.success('¡PIN actualizado! Ya puedes ingresar con tu nueva credencial.');
        }}
      />

      {/* Modal de Cambio Obligatorio de Contraseña */}
      <MustChangePasswordModal
        isOpen={showMustChangeModal}
        userEmailOrId={mustChangeUserId}
        onPasswordChanged={() => {
          setShowMustChangeModal(false);
          finalizeLogin(pendingSuccessLabel);
        }}
      />

      <LegalDocumentsModal
        isOpen={Boolean(legalTab)}
        onClose={() => setLegalTab(null)}
        initialTab={legalTab || 'privacidad'}
      />
    </div>
  );
};
