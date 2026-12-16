import React, { useEffect, useRef, useState } from 'react';
import { Camera, Eye, ImagePlus, Lock, RefreshCw, Trash2, Upload } from 'lucide-react';
import { WjgBadge, WjgButton, WjgTextInput, toast } from '../ui';
import {
  isImageProofRef,
  resolvePaymentProofSignedUrl,
  uploadPaymentProof,
} from '../../services/paymentProofStorageService';
import { ComprobanteLightboxModal } from './ComprobanteLightboxModal';

export interface ComprobantePagoUploaderProps {
  referencia: string;
  onReferenciaChange: (val: string) => void;
  comprobanteUrl?: string | null;
  onComprobanteUrlChange: (url: string | null) => void;
  metodoPago?: string;
  contextTag?: string;
  compact?: boolean;
  disabled?: boolean;
  enablePaste?: boolean;
}

const isDigitalMethod = (metodo?: string): boolean => {
  const m = (metodo || '').toLowerCase();
  if (!m) return true;
  return !m.includes('efectivo') && !m.includes('cash');
};

export const ComprobantePagoUploader: React.FC<ComprobantePagoUploaderProps> = ({
  referencia,
  onReferenciaChange,
  comprobanteUrl,
  onComprobanteUrlChange,
  metodoPago,
  contextTag = 'pago',
  compact = false,
  disabled = false,
  enablePaste = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const hasImageRef = isImageProofRef(comprobanteUrl);

  useEffect(() => {
    let cancelled = false;
    if (!hasImageRef || !comprobanteUrl) {
      setPreviewUrl(null);
      return;
    }
    resolvePaymentProofSignedUrl(comprobanteUrl)
      .then(url => {
        if (!cancelled) setPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [comprobanteUrl, hasImageRef]);

  const handleProcessFile = async (file: File) => {
    if (disabled || uploading) return;
    if (!file.type.startsWith('image/')) {
      toast.warning('Solo se permiten imágenes (PNG, JPG, WebP) para el comprobante.');
      return;
    }
    setUploading(true);
    try {
      const ref = await uploadPaymentProof(file, contextTag);
      onComprobanteUrlChange(ref);
      toast.success('Comprobante guardado en bóveda privada.');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo procesar la imagen del comprobante.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (!enablePaste || disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleProcessFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [enablePaste, disabled, uploading, contextTag]);

  const faltaSoporteDigital =
    isDigitalMethod(metodoPago) && !referencia.trim() && !hasImageRef;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '8px' : '10px' }}>
      <WjgTextInput
        label={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span>N° de Referencia / Comprobante</span>
            <span style={{ fontWeight: 500, color: 'var(--text-subtle)', fontSize: '0.7rem' }}>(Opcional)</span>
          </span>
        }
        value={referencia}
        onChange={onReferenciaChange}
        disabled={disabled}
        placeholder="Ej: Nequi #849302, Bre-B #123456, Efectivo Germán"
        style={{ fontSize: compact ? '0.82rem' : '0.86rem' }}
      />

      <div
        style={{
          borderRadius: '10px',
          padding: compact ? '8px 10px' : '10px 12px',
          background: 'rgba(15, 23, 42, 0.5)',
          border: '1px dashed rgba(56, 189, 248, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Camera size={14} color="#38bdf8" />
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Imagen / Captura del Comprobante
            </span>
            <WjgBadge variant="success" icon={<Lock size={10} />} style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
              Privado
            </WjgBadge>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            disabled={disabled || uploading}
            style={{ display: 'none' }}
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) void handleProcessFile(file);
            }}
          />

          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            loading={uploading}
            disabled={disabled || uploading}
            leftIcon={hasImageRef ? <RefreshCw size={13} /> : <Upload size={13} />}
            onClick={() => fileInputRef.current?.click()}
            style={{ minHeight: '32px', fontSize: '0.74rem' }}
          >
            {uploading ? 'Subiendo...' : hasImageRef ? 'Reemplazar imagen' : 'Subir / Tomar foto'}
          </WjgButton>
        </div>

        {!hasImageRef && !uploading && (
          <div style={{ fontSize: '0.71rem', color: 'var(--text-subtle)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <ImagePlus size={12} color="#64748b" />
            <span>
              {enablePaste
                ? 'Opcional · Puedes subir archivo, tomar foto desde el celular o pegar captura con Ctrl+V.'
                : 'Opcional · Sube captura de transferencia o foto del recibo.'}
            </span>
          </div>
        )}

        {hasImageRef && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '6px 8px',
              borderRadius: '8px',
              background: 'rgba(2, 6, 23, 0.55)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Vista previa comprobante"
                  onClick={() => setLightboxOpen(true)}
                  style={{
                    width: '48px',
                    height: '48px',
                    objectFit: 'cover',
                    borderRadius: '6px',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '6px',
                    background: 'rgba(56, 189, 248, 0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#38bdf8',
                    flexShrink: 0,
                  }}
                >
                  <Lock size={16} />
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#34d399' }}>
                  Soporte adjunto listo
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {referencia.trim() ? `Ref: ${referencia.trim()}` : 'Almacenado en bóveda privada'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <WjgButton
                type="button"
                variant="cyan"
                size="sm"
                leftIcon={<Eye size={13} />}
                onClick={() => setLightboxOpen(true)}
                style={{ minHeight: '30px', fontSize: '0.72rem' }}
              >
                Ver
              </WjgButton>
              {!disabled && (
                <WjgButton
                  type="button"
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 size={13} />}
                  onClick={() => onComprobanteUrlChange(null)}
                  style={{ minHeight: '30px', fontSize: '0.72rem' }}
                >
                  Quitar
                </WjgButton>
              )}
            </div>
          </div>
        )}

        {faltaSoporteDigital && (
          <div style={{ fontSize: '0.7rem', color: '#fbbf24' }}>
            💡 Sugerencia: para pagos digitales ({metodoPago || 'Bre-B'}), puedes adjuntar el N° de referencia o la captura para facilitar auditoría.
          </div>
        )}
      </div>

      <ComprobanteLightboxModal
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        comprobanteRef={comprobanteUrl}
        referencia={referencia.trim() || undefined}
        metodo={metodoPago}
        titulo="Vista Previa de Comprobante"
      />
    </div>
  );
};
