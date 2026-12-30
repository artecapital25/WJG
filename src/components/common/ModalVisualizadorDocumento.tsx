import React, { useState } from 'react';
import { 
  X, 
  FileText, 
  MessageSquare, 
  Download, 
  Copy, 
  Check, 
  Send, 
  Printer,
  ExternalLink
} from 'lucide-react';
import { toast } from '../ui/ToastProvider';
import { WjgButton } from '../ui';

export interface ModalVisualizadorDocumentoProps {
  isOpen: boolean;
  onClose: () => void;
  titulo: string;
  subtitulo?: string;
  pdfBlobUrl: string | null;
  nombreArchivoPDF: string;
  textoDescriptivo: string;
  onEnviarWhatsApp?: () => void;
  clienteTelefono?: string;
  selectorFormatoPOS?: {
    formatoActual: 'ticket80mm' | 'reciboCarta';
    onChangeFormato: (formato: 'ticket80mm' | 'reciboCarta') => void;
  };
}

export const ModalVisualizadorDocumento: React.FC<ModalVisualizadorDocumentoProps> = ({
  isOpen,
  onClose,
  titulo,
  subtitulo,
  pdfBlobUrl,
  nombreArchivoPDF,
  textoDescriptivo,
  onEnviarWhatsApp,
  selectorFormatoPOS
}) => {
  const [tabActiva, setTabActiva] = useState<'pdf' | 'texto'>('pdf');
  const [copiado, setCopiado] = useState(false);

  if (!isOpen) return null;

  const handleCopiarTexto = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textoDescriptivo);
      } else {
        // Fallback para navegadores antiguos
        const textArea = document.createElement('textarea');
        textArea.value = textoDescriptivo;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopiado(true);
      toast.success('¡Texto descriptivo copiado al portapapeles!');
      setTimeout(() => setCopiado(false), 2500);
    } catch (err) {
      console.error('Error al copiar texto:', err);
      toast.error('No se pudo copiar automáticamente. Por favor selecciónalo manualmente.');
    }
  };

  const handleDescargar = () => {
    if (!pdfBlobUrl) return;
    const a = document.createElement('a');
    a.href = pdfBlobUrl;
    a.download = nombreArchivoPDF.endsWith('.pdf') ? nombreArchivoPDF : `${nombreArchivoPDF}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success('Descargando archivo PDF...');
  };

  const handleAbrirNuevaPestana = () => {
    if (!pdfBlobUrl) return;
    window.open(pdfBlobUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div 
        className="modal-content" 
        onClick={e => e.stopPropagation()} 
        style={{ 
          maxWidth: '850px', 
          width: '94vw', 
          height: '90vh', 
          maxHeight: '850px',
          display: 'flex', 
          flexDirection: 'column', 
          padding: '20px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--wjg-tone-cyan-border)',
          borderRadius: '16px'
        }}
      >
        {/* Encabezado */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px', marginBottom: '14px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={20} color="var(--brand-cyan)" />
              <span>{titulo}</span>
            </h3>
            {subtitulo && (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {subtitulo}
              </div>
            )}
          </div>
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            style={{ padding: '5px 8px' }}
            aria-label="Cerrar visualizador"
          >
            <X size={16} />
          </WjgButton>
        </div>

        {/* Pestañas de Navegación y Selector de Formato */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            <WjgButton
              type="button"
              variant={tabActiva === 'pdf' ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={<FileText size={15} />}
              onClick={() => setTabActiva('pdf')}
              style={{ fontSize: '0.82rem' }}
            >
              Vista Previa PDF
            </WjgButton>
            <WjgButton
              type="button"
              variant={tabActiva === 'texto' ? 'cyan' : 'secondary'}
              size="sm"
              leftIcon={<MessageSquare size={15} />}
              onClick={() => setTabActiva('texto')}
              style={{ fontSize: '0.82rem' }}
            >
              Texto Descriptivo (WhatsApp)
            </WjgButton>
          </div>

          {/* Selector de formato POS si aplica */}
          {selectorFormatoPOS && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-elevated)', padding: '3px 8px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Formato POS:</span>
              <WjgButton
                type="button"
                variant={selectorFormatoPOS.formatoActual === 'ticket80mm' ? 'primary' : 'secondary'}
                size="sm"
                leftIcon={<Printer size={12} />}
                style={{ fontSize: '0.72rem', padding: '2px 8px', minHeight: '30px' }}
                onClick={() => selectorFormatoPOS.onChangeFormato('ticket80mm')}
              >
                Ticket 80mm
              </WjgButton>
              <WjgButton
                type="button"
                variant={selectorFormatoPOS.formatoActual === 'reciboCarta' ? 'primary' : 'secondary'}
                size="sm"
                style={{ fontSize: '0.72rem', padding: '2px 8px', minHeight: '30px' }}
                onClick={() => selectorFormatoPOS.onChangeFormato('reciboCarta')}
              >
                Recibo Formal
              </WjgButton>
            </div>
          )}
        </div>

        {/* Cuerpo Principal */}
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative', borderRadius: '10px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
          {tabActiva === 'pdf' ? (
            pdfBlobUrl ? (
              <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '6px 12px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  <span>Si tu navegador bloquea la vista integrada, ábrelo en una pestaña nueva o descárgalo.</span>
                  <WjgButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<ExternalLink size={12} />}
                    onClick={handleAbrirNuevaPestana}
                    style={{ fontSize: '0.72rem', padding: '3px 8px', minHeight: '30px', flexShrink: 0 }}
                  >
                    Abrir en pestaña
                  </WjgButton>
                </div>
                <iframe
                  src={pdfBlobUrl}
                  title={titulo}
                  style={{ width: '100%', flex: 1, minHeight: 0, border: 'none', background: '#525659' }}
                />
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Generando documento PDF...
              </div>
            )
          ) : (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Plantilla estructurada lista para enviar o adjuntar en mensajería:
                </span>
                <WjgButton
                  type="button"
                  variant={copiado ? 'save' : 'cyan'}
                  size="sm"
                  leftIcon={copiado ? <Check size={14} /> : <Copy size={14} />}
                  style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                  onClick={handleCopiarTexto}
                >
                  {copiado ? '¡Copiado!' : 'Copiar Texto'}
                </WjgButton>
              </div>

              <textarea
                readOnly
                value={textoDescriptivo}
                style={{
                  flex: 1,
                  width: '100%',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  color: 'var(--text-main)',
                  padding: '12px',
                  fontSize: '0.85rem',
                  lineHeight: '1.45',
                  fontFamily: 'monospace',
                  resize: 'none',
                  outline: 'none'
                }}
              />
            </div>
          )}
        </div>

        {/* Footer con Acciones */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <WjgButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Download size={15} />}
              onClick={handleDescargar}
              disabled={!pdfBlobUrl}
            >
              Descargar PDF
            </WjgButton>

            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ExternalLink size={15} />}
              onClick={handleAbrirNuevaPestana}
              disabled={!pdfBlobUrl}
            >
              Abrir en pestaña
            </WjgButton>

            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={copiado ? <Check size={15} color="var(--wjg-tone-success-text)" /> : <Copy size={15} />}
              onClick={handleCopiarTexto}
            >
              {copiado ? 'Texto Copiado' : 'Copiar Texto'}
            </WjgButton>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            {onEnviarWhatsApp && (
              <WjgButton
                type="button"
                variant="whatsapp"
                size="sm"
                leftIcon={<Send size={15} />}
                onClick={onEnviarWhatsApp}
              >
                Enviar por WhatsApp
              </WjgButton>
            )}

            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
            >
              Cerrar
            </WjgButton>
          </div>
        </div>
      </div>
    </div>
  );
};

