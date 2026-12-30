import React from 'react';
import { ImageIcon, X } from 'lucide-react';
import { WjgButton } from '../../../components/ui';

interface ModalLightboxImagenProps {
  previewImage: { url: string; title: string } | null;
  onClose: () => void;
}

export const ModalLightboxImagen: React.FC<ModalLightboxImagenProps> = React.memo(({
  previewImage,
  onClose
}) => {
  if (!previewImage) return null;

  return (
    <div
      className="wjg-modal-backdrop"
      style={{ zIndex: 9999 }}
      onClick={onClose}
    >
      <div
        className="wjg-modal-panel"
        style={{
          maxWidth: '90vw',
          maxHeight: '90vh',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ImageIcon size={16} color="var(--brand-cyan)" />
            <span>{previewImage.title} — Vista de Referencia</span>
          </div>
          <WjgButton
            variant="secondary"
            size="sm"
            onClick={onClose}
            aria-label="Cerrar vista previa"
            style={{ padding: '4px 8px' }}
          >
            <X size={16} />
          </WjgButton>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderRadius: '10px', background: 'var(--bg-main)', minHeight: '200px' }}>
          <img
            src={previewImage.url}
            alt={previewImage.title}
            style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <WjgButton variant="secondary" size="sm" onClick={onClose}>
            Cerrar
          </WjgButton>
        </div>
      </div>
    </div>
  );
});
ModalLightboxImagen.displayName = 'ModalLightboxImagen';
