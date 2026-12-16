import React, { useEffect, useState } from 'react';
import { Download, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { WjgBadge, WjgButton, WjgModal } from '../ui';
import { resolvePaymentProofSignedUrl } from '../../services/paymentProofStorageService';

export interface ComprobanteLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  comprobanteRef?: string | null;
  referencia?: string;
  titulo?: string;
  subtitulo?: string;
  monto?: number;
  metodo?: string;
  fecha?: string;
}

export const ComprobanteLightboxModal: React.FC<ComprobanteLightboxModalProps> = ({
  isOpen,
  onClose,
  comprobanteRef,
  referencia,
  titulo = 'Comprobante de Pago',
  subtitulo,
  monto,
  metodo,
  fecha,
}) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    resolvePaymentProofSignedUrl(comprobanteRef)
      .then(url => {
        if (cancelled) return;
        if (url) {
          setSignedUrl(url);
        } else {
          setSignedUrl(null);
          setErrorMsg('No se pudo cargar la imagen del comprobante desde la bóveda privada.');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSignedUrl(null);
        setErrorMsg('Error de conexión al resolver el enlace firmado del comprobante.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, comprobanteRef, reloadTick]);

  const handleDescargar = () => {
    if (!signedUrl) return;
    const link = document.createElement('a');
    link.href = signedUrl;
    link.target = '_blank';
    link.download = `comprobante-${(referencia || 'wjgeeks').replace(/[^a-zA-Z0-9_-]/g, '_')}.webp`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      title={titulo}
      subtitle={subtitulo || (referencia ? `Referencia: ${referencia}` : 'Soporte visual privado de pago')}
      icon={<ShieldCheck size={20} color="#34d399" />}
      maxWidth="680px"
      zIndex={10050}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: '10px', flexWrap: 'wrap' }}>
          <WjgBadge variant="success" icon={<Lock size={11} />}>
            Soporte Privado Encriptado (Staff)
          </WjgBadge>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {signedUrl && (
              <WjgButton variant="cyan" size="sm" leftIcon={<Download size={14} />} onClick={handleDescargar}>
                Descargar Imagen
              </WjgButton>
            )}
            <WjgButton variant="secondary" size="sm" onClick={onClose}>
              Cerrar
            </WjgButton>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {(referencia || monto !== undefined || metodo || fecha) && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              alignItems: 'center',
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.55)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.8rem',
            }}
          >
            {referencia && <WjgBadge variant="cyan">Ref: {referencia}</WjgBadge>}
            {metodo && <WjgBadge variant="purple">{metodo}</WjgBadge>}
            {monto !== undefined && (
              <WjgBadge variant="success">
                ${Number(monto).toLocaleString('es-CO')} COP
              </WjgBadge>
            )}
            {fecha && (
              <span style={{ color: 'var(--text-muted)', marginLeft: 'auto', fontSize: '0.75rem' }}>
                {fecha.slice(0, 16).replace('T', ' ')}
              </span>
            )}
          </div>
        )}

        <div
          style={{
            minHeight: '240px',
            maxHeight: '65vh',
            borderRadius: '12px',
            background: '#060911',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            padding: '8px',
          }}
        >
          {loading ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <RefreshCw size={16} className="animate-spin" />
              <span>Generando acceso seguro al comprobante...</span>
            </div>
          ) : errorMsg || !signedUrl ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#fca5a5', fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
              <span>{errorMsg || 'Sin imagen disponible.'}</span>
              <WjgButton variant="secondary" size="sm" leftIcon={<RefreshCw size={13} />} onClick={() => setReloadTick(t => t + 1)}>
                Reintentar carga
              </WjgButton>
            </div>
          ) : (
            <img
              src={signedUrl}
              alt={referencia || 'Comprobante de pago'}
              style={{ maxWidth: '100%', maxHeight: '62vh', objectFit: 'contain', borderRadius: '8px' }}
            />
          )}
        </div>
      </div>
    </WjgModal>
  );
};
