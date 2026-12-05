import React from 'react';
import { CheckCheck, Mail, MessageCircle } from 'lucide-react';
import {
  PlantillaMensaje,
  TemplateAccentTone,
  TemplateRenderContext,
} from '../types/templates.types';
import {
  formatWhatsAppMarkdownToSafeHtml,
  renderPlantilla,
} from '../utils/templateEngine';

interface TemplateLivePreviewProps {
  plantilla: PlantillaMensaje;
  context: TemplateRenderContext;
  activeChannel?: 'both' | 'whatsapp' | 'email';
}

const TONE_STYLES: Record<
  TemplateAccentTone,
  { headerGrad: string; accent: string; badgeBg: string; border: string; ctaGrad: string }
> = {
  cyan: {
    headerGrad: 'linear-gradient(135deg, #1b62b1 0%, #0369a1 100%)',
    accent: '#38bdf8',
    badgeBg: 'rgba(56, 189, 248, 0.2)',
    border: 'rgba(56, 189, 248, 0.32)',
    ctaGrad: 'linear-gradient(135deg, #1b62b1 0%, #2577d0 100%)',
  },
  emerald: {
    headerGrad: 'linear-gradient(135deg, #047857 0%, #10b981 100%)',
    accent: '#34d399',
    badgeBg: 'rgba(16, 185, 129, 0.2)',
    border: 'rgba(16, 185, 129, 0.35)',
    ctaGrad: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
  },
  amber: {
    headerGrad: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
    accent: '#fbbf24',
    badgeBg: 'rgba(245, 158, 11, 0.2)',
    border: 'rgba(245, 158, 11, 0.38)',
    ctaGrad: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
  },
  danger: {
    headerGrad: 'linear-gradient(135deg, #991b1b 0%, #dc2626 100%)',
    accent: '#f87171',
    badgeBg: 'rgba(239, 68, 68, 0.2)',
    border: 'rgba(239, 68, 68, 0.4)',
    ctaGrad: 'linear-gradient(135deg, #dc2626 0%, #ef4444 100%)',
  },
  purple: {
    headerGrad: 'linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)',
    accent: '#c084fc',
    badgeBg: 'rgba(139, 92, 246, 0.2)',
    border: 'rgba(139, 92, 246, 0.38)',
    ctaGrad: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)',
  },
};

export const TemplateLivePreview: React.FC<TemplateLivePreviewProps> = ({
  plantilla,
  context,
  activeChannel = 'both',
}) => {
  const rendered = React.useMemo(
    () => renderPlantilla(plantilla, context),
    [plantilla, context]
  );

  const palette = TONE_STYLES[plantilla.accent_tone || 'cyan'] || TONE_STYLES.cyan;
  const whatsappHtml = React.useMemo(
    () => formatWhatsAppMarkdownToSafeHtml(rendered.whatsappText),
    [rendered.whatsappText]
  );
  const emailBodyHtml = React.useMemo(
    () => formatWhatsAppMarkdownToSafeHtml(rendered.emailBody || rendered.whatsappText),
    [rendered.emailBody, rendered.whatsappText]
  );

  const showWa = activeChannel === 'both' || activeChannel === 'whatsapp';
  const showEmail = activeChannel === 'both' || activeChannel === 'email';

  const summaryRows = [
    context.numero_doc ? { label: 'Referencia', value: context.numero_doc } : null,
    context.item_nombre ? { label: 'Pieza / Material', value: context.item_nombre } : null,
    context.estado_ot ? { label: 'Estado en Taller', value: context.estado_ot, cls: '#38bdf8' } : null,
    context.metodo_pago ? { label: 'Método de Pago', value: context.metodo_pago } : null,
    context.total ? { label: 'Total', value: context.total } : null,
    context.abono ? { label: 'Abonado', value: context.abono, cls: '#34d399' } : null,
    context.saldo_pendiente
      ? {
          label: 'Saldo Pendiente',
          value: context.saldo_pendiente,
          cls: (context.saldo_num ?? 0) > 0 ? '#fbbf24' : '#34d399',
        }
      : null,
    context.fecha ? { label: 'Fecha', value: context.fecha } : null,
  ].filter(Boolean) as Array<{ label: string; value: string; cls?: string }>;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns:
          activeChannel === 'both' ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr',
        gap: '14px',
      }}
    >
      {showWa && (
        <div
          style={{
            borderRadius: '14px',
            overflow: 'hidden',
            border: '1px solid rgba(34, 197, 94, 0.28)',
            background: '#0b141a',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: '10px 14px',
              background: '#1f2c34',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageCircle size={15} color="#4ade80" />
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f8fafc' }}>
                Vista Previa WhatsApp (+57 320 2796115)
              </span>
            </div>
            <span style={{ fontSize: '0.68rem', color: '#8696a0' }}>En línea</span>
          </div>

          <div
            style={{
              padding: '14px',
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
              flex: 1,
            }}
          >
            <div
              style={{
                background: '#005c4b',
                color: '#e9edef',
                borderRadius: '12px 2px 12px 12px',
                padding: '11px 13px',
                fontSize: '0.82rem',
                lineHeight: 1.5,
                boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                wordBreak: 'break-word',
              }}
            >
              <div dangerouslySetInnerHTML={{ __html: whatsappHtml }} />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '4px',
                  marginTop: '6px',
                  fontSize: '0.66rem',
                  color: 'rgba(233, 237, 239, 0.72)',
                }}
              >
                <span>{new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</span>
                <CheckCheck size={14} color="#53bdeb" />
              </div>
            </div>
          </div>
        </div>
      )}

      {showEmail && (
        <div
          style={{
            borderRadius: '14px',
            overflow: 'hidden',
            border: `1px solid ${palette.border}`,
            background: '#070a10',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: '10px 14px',
              background: '#0d131f',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Mail size={14} color={palette.accent} />
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#94a3b8' }}>
                Asunto:
              </span>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f8fafc' }}>
                {rendered.emailSubject}
              </span>
            </div>
          </div>

          <div style={{ padding: '12px' }}>
            <div
              style={{
                background: '#0d131f',
                borderRadius: '12px',
                overflow: 'hidden',
                border: `1px solid ${palette.border}`,
              }}
            >
              <div style={{ background: palette.headerGrad, padding: '16px 14px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ffffff', letterSpacing: '0.04em' }}>
                  WJGEEKS <span style={{ color: '#38bdf8' }}>3D</span>
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    marginTop: '6px',
                    padding: '3px 10px',
                    borderRadius: '9999px',
                    background: palette.badgeBg,
                    border: `1px solid ${palette.accent}`,
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#ffffff',
                    textTransform: 'uppercase',
                  }}
                >
                  {rendered.emailBadge}
                </div>
              </div>

              <div style={{ padding: '16px 14px' }}>
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '0.96rem',
                    fontWeight: 800,
                    color: '#ffffff',
                    fontFamily: 'var(--font-display)',
                  }}
                >
                  {rendered.emailTitle}
                </h4>
                <div
                  style={{
                    color: '#cbd5e1',
                    fontSize: '0.78rem',
                    lineHeight: 1.55,
                    marginBottom: '12px',
                    wordBreak: 'break-word',
                  }}
                  dangerouslySetInnerHTML={{ __html: emailBodyHtml }}
                />

                {summaryRows.length > 0 && (
                  <div
                    style={{
                      background: 'rgba(0,0,0,0.32)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '10px',
                      padding: '8px 12px',
                      marginBottom: '12px',
                    }}
                  >
                    {summaryRows.map(row => (
                      <div
                        key={row.label}
                        className="tabular-nums"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '4px 0',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          fontSize: '0.74rem',
                        }}
                      >
                        <span style={{ color: '#94a3b8' }}>{row.label}:</span>
                        <span style={{ color: row.cls || '#f8fafc', fontWeight: 700, textAlign: 'right' }}>
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {rendered.trackingUrl && (
                  <div
                    style={{
                      background: palette.ctaGrad,
                      color: '#ffffff',
                      padding: '9px 12px',
                      borderRadius: '10px',
                      textAlign: 'center',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                    }}
                  >
                    {rendered.emailCtaLabel}
                  </div>
                )}
              </div>

              <div
                style={{
                  background: '#080d1a',
                  padding: '10px 12px',
                  textAlign: 'center',
                  fontSize: '0.68rem',
                  color: '#64748b',
                  borderTop: '1px solid rgba(255,255,255,0.05)',
                }}
              >
                WJGEEKS 3D PRO • +57 320 2796115 • wjgeeks3d@gmail.com
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
