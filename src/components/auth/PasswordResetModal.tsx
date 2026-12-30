import React, { useState, useEffect } from 'react';
import { X, MessageSquare, KeyRound, Eye, EyeOff, ArrowRight, RotateCw, AlertTriangle } from 'lucide-react';
import { WhatsAppOtpService, PasswordStrengthResult } from '../../services/whatsappOtpService';
import { toast } from '../ui/ToastProvider';
import { WjgButton } from '../ui';

interface PasswordResetModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialIdentifier?: string;
}

export const PasswordResetModal: React.FC<PasswordResetModalProps> = ({
  isOpen,
  onClose,
  initialIdentifier = ''
}) => {
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [phoneMasked, setPhoneMasked] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number>(0);

  useEffect(() => {
    if (initialIdentifier) setIdentifier(initialIdentifier);
  }, [initialIdentifier]);

  // Temporizador para reenvío de OTP (60s)
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown(prev => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!isOpen) return null;

  const strength: PasswordStrengthResult = WhatsAppOtpService.calculatePasswordStrength(newPassword);

  // Paso 1: Solicitar OTP por WhatsApp
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setErrorMessage('Ingresa tu correo electrónico o número de WhatsApp.');
      return;
    }

    setErrorMessage(null);
    setLoading(true);

    const res = await WhatsAppOtpService.requestPasswordResetOtp(identifier);
    setLoading(false);

    if (res.success) {
      setPhoneMasked(res.phoneMasked || '');
      setStep('verify');
      setCooldown(60);
      toast.success('Código de seguridad enviado a tu WhatsApp');
    } else {
      setErrorMessage(res.message);
    }
  };

  // Reenviar OTP
  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    setLoading(true);
    setErrorMessage(null);

    const res = await WhatsAppOtpService.requestPasswordResetOtp(identifier);
    setLoading(false);

    if (res.success) {
      setCooldown(60);
      toast.info('Nuevo código de seguridad enviado');
    } else {
      setErrorMessage(res.message);
    }
  };

  // Paso 2: Verificar OTP y Establecer Nueva Contraseña
  const handleVerifyAndChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (otpCode.trim().length !== 6) {
      setErrorMessage('El código debe ser de 6 dígitos numéricos.');
      return;
    }

    if (!strength.isValid || newPassword.trim().length < 4) {
      setErrorMessage('La nueva clave o PIN debe contener al menos 4 caracteres o dígitos.');
      return;
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      setErrorMessage('Las contraseñas o PINs ingresados no coinciden.');
      return;
    }

    setLoading(true);
    const res = await WhatsAppOtpService.verifyOtpAndSetNewPassword(
      identifier,
      otpCode,
      newPassword.trim()
    );
    setLoading(false);

    if (res.success) {
      toast.success(res.message);
      onClose();
    } else {
      setErrorMessage(res.message);
    }
  };

  return (
    <div 
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(12px)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div 
        style={{
          width: '100%',
          maxWidth: '460px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '24px',
          padding: '32px 28px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
          position: 'relative'
        }}
      >
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'none',
            border: 'none',
            color: 'var(--text-subtle)',
            cursor: 'pointer'
          }}
        >
          <X size={20} />
        </button>

        {/* Encabezado */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div 
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '14px',
              boxShadow: '0 10px 20px -5px rgba(16, 185, 129, 0.4)'
            }}
          >
            <MessageSquare size={28} color="#ffffff" />
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 6px 0' }}>
            Recuperar Contraseña
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
            {step === 'request' 
              ? 'Te enviaremos un código de seguridad OTP desatendido a tu WhatsApp.'
              : `Ingresa el código enviado al número ${phoneMasked || 'registrado'}.`}
          </p>
        </div>

        {/* Mensaje de Error */}
        {errorMessage && (
          <div 
            style={{
              padding: '10px 14px',
              borderRadius: '12px',
              backgroundColor: 'var(--wjg-tone-danger-bg)',
              border: '1px solid var(--wjg-tone-danger-border)',
              color: 'var(--wjg-tone-danger-text)',
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '16px'
            }}
          >
            <AlertTriangle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* PASO 1: SOLICITAR CÓDIGO */}
        {step === 'request' && (
          <form onSubmit={handleRequestOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>
                Correo Electrónico o Teléfono de WhatsApp
              </label>
              <input 
                type="text"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                placeholder="ej: german@wjgeeks.com o 3503443140"
                autoFocus
                style={{
                  width: '100%',
                  padding: '13px 16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-main)',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <WjgButton
              type="submit"
              variant="whatsapp"
              fullWidth
              disabled={loading}
              rightIcon={!loading ? <ArrowRight size={18} /> : undefined}
              style={{ minHeight: '44px' }}
            >
              {loading ? 'Enviando código...' : 'Enviar Código a mi WhatsApp'}
            </WjgButton>
          </form>
        )}

        {/* PASO 2: VERIFICAR OTP Y DEFINIR NUEVA CLAVE */}
        {step === 'verify' && (
          <form onSubmit={handleVerifyAndChange} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Código OTP */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Código OTP (6 dígitos)
                </label>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={cooldown > 0 || loading}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: cooldown > 0 ? 'var(--text-subtle)' : 'var(--brand-cyan)',
                    fontSize: '0.75rem',
                    cursor: cooldown > 0 ? 'default' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <RotateCw size={12} />
                  {cooldown > 0 ? `Reenviar en ${cooldown}s` : 'Reenviar código'}
                </button>
              </div>

              <input 
                type="text"
                maxLength={6}
                value={otpCode}
                onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                autoFocus
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--brand-cyan)',
                  fontSize: '1.4rem',
                  fontWeight: 700,
                  letterSpacing: '0.3em',
                  textAlign: 'center',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Nueva Contraseña o PIN */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Nueva Clave o PIN de Acceso
                </label>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                  PIN numérico o clave alfanumérica
                </span>
              </div>
              <div style={{ position: 'relative' }}>
                <input 
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Ingresa PIN (ej: 1234) o clave alfanumérica compleja..."
                  style={{
                    width: '100%',
                    padding: '12px 42px 12px 14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-main)',
                    fontSize: '0.9rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-subtle)',
                    cursor: 'pointer'
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {/* Medidor de Fortaleza en Tiempo Real */}
              {newPassword && (
                <div style={{ marginTop: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: strength.color, marginBottom: '4px' }}>
                    <span>{strength.isPin ? 'Tipo: PIN Numérico' : `Seguridad: ${strength.label}`}</span>
                    <span>{strength.isValid ? '✓ Válida' : 'Mínimo 4 caracteres'}</span>
                  </div>
                  {!strength.isPin && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', height: '4px' }}>
                      {[0, 1, 2, 3].map(i => (
                        <div 
                          key={i}
                          style={{
                            height: '100%',
                            borderRadius: '2px',
                            backgroundColor: i < strength.score ? strength.color : 'var(--border-subtle)'
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Confirmar Contraseña o PIN */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>
                Confirmar Nueva Clave o PIN
              </label>
              <input 
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Repite la nueva contraseña..."
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-main)',
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <WjgButton
              type="submit"
              variant="primary"
              fullWidth
              disabled={loading || !strength.isValid || newPassword !== confirmPassword || otpCode.length !== 6}
              leftIcon={!loading ? <KeyRound size={18} /> : undefined}
              style={{ minHeight: '44px' }}
            >
              {loading ? 'Actualizando contraseña...' : 'Guardar Nueva Contraseña'}
            </WjgButton>

            <WjgButton
              type="button"
              variant="ghost"
              size="sm"
              fullWidth
              onClick={() => setStep('request')}
              style={{ marginTop: '4px' }}
            >
              Volver a ingresar teléfono o correo
            </WjgButton>
          </form>
        )}
      </div>
    </div>
  );
};
