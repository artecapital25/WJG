import React, { useEffect, useMemo, useState } from 'react';
import { Cookie, FileText, Mail, MessageCircle, Scale, ShieldCheck } from 'lucide-react';
import { ConfiguracionTaller } from '../../types';
import { WjgButton, WjgModal, WjgTabs, WjgTabOption } from '../../components/ui';
import {
  buildLegalDocuments,
  formatIdentidadLegalLine,
  LegalDocTab,
  LegalEmpresaInfo,
  resolveLegalEmpresaInfo
} from './legalContent';

export interface LegalDocumentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: LegalDocTab;
  config?: Partial<ConfiguracionTaller> & Partial<LegalEmpresaInfo> | null;
}

export const LegalDocumentsModal: React.FC<LegalDocumentsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'privacidad',
  config
}) => {
  const [activeTab, setActiveTab] = useState<LegalDocTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const info = useMemo(() => resolveLegalEmpresaInfo(config), [config]);
  const docs = useMemo(() => buildLegalDocuments(config), [config]);
  const currentDoc = docs[activeTab];

  const tabs: WjgTabOption<LegalDocTab>[] = useMemo(
    () => [
      { id: 'privacidad', label: 'Privacidad (Ley 1581)', icon: <ShieldCheck size={14} /> },
      { id: 'terminos', label: 'Términos y Garantías', icon: <Scale size={14} /> },
      { id: 'cookies', label: 'Cookies y Caché', icon: <Cookie size={14} /> }
    ],
    []
  );

  const cleanWaPhone = info.telefono_contacto.replace(/\D/g, '');
  const whatsappUrl = cleanWaPhone ? `https://wa.me/57${cleanWaPhone}` : '';

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="760px"
      zIndex={10200}
      borderColor="rgba(56, 189, 248, 0.35)"
      icon={<FileText size={20} color="#38bdf8" />}
      title="Centro Legal, Privacidad y Garantías"
      subtitle={formatIdentidadLegalLine(info)}
      footer={
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
            width: '100%'
          }}
        >
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <a
              href={`mailto:${info.correo_habeas_data}`}
              className="btn btn-sm btn-secondary"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Mail size={14} />
              <span>{info.correo_habeas_data}</span>
            </a>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-secondary"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#4ade80' }}
              >
                <MessageCircle size={14} />
                <span>WhatsApp Soporte</span>
              </a>
            )}
          </div>
          <WjgButton variant="primary" size="sm" onClick={onClose}>
            Entendido
          </WjgButton>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <WjgTabs
          tabs={tabs}
          activeId={activeTab}
          onChange={setActiveTab}
          variant="pills"
        />

        <div
          style={{
            background: 'rgba(15, 23, 42, 0.65)',
            border: '1px solid rgba(148, 163, 184, 0.16)',
            borderRadius: '12px',
            padding: '16px',
            maxHeight: '58vh',
            overflowY: 'auto'
          }}
        >
          <div style={{ marginBottom: '14px', borderBottom: '1px solid rgba(148, 163, 184, 0.14)', paddingBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#f8fafc' }}>
              {currentDoc.titulo}
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: '#38bdf8' }}>
              {currentDoc.subtitulo}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {currentDoc.secciones.map((sec, idx) => (
              <section key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: '#e2e8f0' }}>
                  {sec.titulo}
                </h4>
                {sec.parrafos.map((p, pIdx) => (
                  <p
                    key={pIdx}
                    style={{
                      margin: 0,
                      fontSize: '0.82rem',
                      lineHeight: 1.55,
                      color: '#cbd5e1'
                    }}
                  >
                    {p}
                  </p>
                ))}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul
                    style={{
                      margin: '4px 0 0 0',
                      paddingLeft: '18px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      fontSize: '0.8rem',
                      lineHeight: 1.5,
                      color: '#94a3b8'
                    }}
                  >
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      </div>
    </WjgModal>
  );
};
