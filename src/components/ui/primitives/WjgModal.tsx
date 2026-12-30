import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';

export interface WjgModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  expandable?: boolean;
  expandedMaxWidth?: string;
  borderColor?: string;
  zIndex?: number;
}

export const WjgModal: React.FC<WjgModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  maxWidth = '560px',
  expandable = false,
  expandedMaxWidth = 'min(1080px, 96vw)',
  borderColor = 'rgba(56, 189, 248, 0.35)',
  zIndex = 10000,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsExpanded(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="wjg-modal-backdrop"
      onClick={onClose}
      style={{ zIndex }}
    >
      <div
        className="wjg-modal-panel"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: expandable && isExpanded ? expandedMaxWidth : maxWidth,
          borderColor,
        }}
      >
        {(title || subtitle) && (
          <div className="wjg-modal-header">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
              {icon && <div className="wjg-modal-icon-chip">{icon}</div>}
              <div style={{ minWidth: 0 }}>
                {title && <h3 className="wjg-modal-title">{title}</h3>}
                {subtitle && <p className="wjg-modal-subtitle">{subtitle}</p>}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              {expandable && (
                <button
                  type="button"
                  className={`wjg-modal-icon-btn${isExpanded ? ' is-active' : ''}`}
                  onClick={() => setIsExpanded(prev => !prev)}
                  aria-label={isExpanded ? 'Restaurar tamaño' : 'Expandir formulario'}
                  title={isExpanded ? 'Restaurar tamaño' : 'Expandir formulario'}
                >
                  {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
              )}

              <button
                type="button"
                className="wjg-modal-icon-btn"
                onClick={onClose}
                aria-label="Cerrar modal"
                title="Cerrar modal"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        <div>{children}</div>

        {footer && <div className="wjg-modal-footer">{footer}</div>}
      </div>
    </div>
  );
};
