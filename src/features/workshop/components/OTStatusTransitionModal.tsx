import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Send, Check, ArrowRight, Activity, Mail, MessageCircle, Users, Camera, Trash2 } from 'lucide-react';
import { OrdenTrabajo, EstadoOT, ConfiguracionTaller, FotoAvanceOT } from '../../../types';
import { VentaExpress } from '../../../types/pos';
import { processAndOptimizeImage } from '../../../services/imageService';
import { evaluateOtAdvance50Rule, resolveFiadoFechaPrometida } from '../../../services/operationalRulesService';
import { toast } from '../../../components/ui/ToastProvider';
import { HandoffConfig } from '../types/workshop.types';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgModal,
  WjgSelect,
  WjgSwitch,
  WjgTextArea,
  WjgTextInput
} from '../../../components/ui';
import {
  buildContextFromOT,
  formatCop,
  getTemplatesForActivity,
  renderPlantilla
} from '../../messagingTemplates';

export interface OTHandoffOverrides {
  whatsappText: string;
  emailSubject?: string;
  emailType?: string;
  emailBadge?: string;
  emailTitle?: string;
  emailBody?: string;
  emailCtaLabel?: string;
  accentTone?: string;
  templateKey?: string;
  fotoAvance?: FotoAvanceOT;
  autorizarFiado?: boolean;
  notaAutorizacionFiado?: string;
  fechaPrometidaFiado?: string;
}

interface OTStatusTransitionModalProps {
  isOpen: boolean;
  ot: OrdenTrabajo | null;
  ventaVinculada?: VentaExpress | null;
  config?: ConfiguracionTaller;
  handoffConfig: HandoffConfig | null;
  siguienteEstado: EstadoOT | null;
  activeOperator?: string;
  onOpenPago?: (ot: OrdenTrabajo) => void;
  onClose: () => void;
  onConfirmHandoff: (
    enviarWhatsApp: boolean,
    enviarCorreo?: boolean,
    overrides?: OTHandoffOverrides
  ) => void;
  onOpenConsumoReal?: (ot: OrdenTrabajo) => void;
}

export const OTStatusTransitionModal: React.FC<OTStatusTransitionModalProps> = React.memo(({
  isOpen,
  ot,
  ventaVinculada,
  config,
  handoffConfig,
  siguienteEstado,
  activeOperator = 'Equipo',
  onOpenPago,
  onClose,
  onConfirmHandoff,
  onOpenConsumoReal
}) => {
  const [enviarWhatsApp, setEnviarWhatsApp] = useState(true);
  const [enviarCorreo, setEnviarCorreo] = useState(true);
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('');
  const [whatsappText, setWhatsappText] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailType, setEmailType] = useState('');
  const [emailBadge, setEmailBadge] = useState('');
  const [emailTitle, setEmailTitle] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailCtaLabel, setEmailCtaLabel] = useState('');
  const [accentTone, setAccentTone] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [fotoNota, setFotoNota] = useState('');
  const [isProcessingFoto, setIsProcessingFoto] = useState(false);
  const [notaAuthFiado, setNotaAuthFiado] = useState('');
  const [fechaPrometidaFiado, setFechaPrometidaFiado] = useState('');
  const fotoInputRef = useRef<HTMLInputElement>(null);

  const availableTemplates = useMemo(() => {
    if (!handoffConfig) return [];
    return getTemplatesForActivity(
      'taller_ot',
      handoffConfig.isCliente ? 'cliente' : 'equipo'
    );
  }, [handoffConfig]);

  useEffect(() => {
    if (!isOpen || !handoffConfig) return;
    setEnviarWhatsApp(true);
    setEnviarCorreo(handoffConfig.isCliente ? Boolean(handoffConfig.correo) : true);
    setSelectedTemplateKey(handoffConfig.templateKey || '');
    setWhatsappText(handoffConfig.mensaje || '');
    setEmailSubject(handoffConfig.emailSubject || '');
    setEmailType(handoffConfig.emailType || '');
    setEmailBadge(handoffConfig.emailBadge || '');
    setEmailTitle(handoffConfig.emailTitle || '');
    setEmailBody(handoffConfig.emailBody || '');
    setEmailCtaLabel(handoffConfig.emailCtaLabel || '');
    setAccentTone(handoffConfig.accentTone || '');
    setFotoUrl('');
    setFotoNota('');
    setNotaAuthFiado(`Autorizado por ${activeOperator || 'Taller'}`);
    setFechaPrometidaFiado(resolveFiadoFechaPrometida(ventaVinculada?.fecha_prometida_pago));
  }, [isOpen, handoffConfig, activeOperator, ventaVinculada]);

  const handleUploadFotoAvance = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsProcessingFoto(true);
      const optimized = await processAndOptimizeImage(file, 960, 960, 0.8);
      setFotoUrl(optimized);
    } catch {
      toast.error('No se pudo procesar la fotografía de avance.');
    } finally {
      setIsProcessingFoto(false);
      if (fotoInputRef.current) fotoInputRef.current.value = '';
    }
  };

  const buildFotoAvancePayload = (): FotoAvanceOT | undefined => {
    if (!fotoUrl) return undefined;
    return {
      id: `foto-${Date.now()}`,
      url: fotoUrl,
      nota: fotoNota.trim() || `Avance en fase: ${siguienteEstado || ot?.estado || 'Taller'}`,
      fase: siguienteEstado || ot?.estado || 'Taller',
      fecha: new Date().toISOString()
    };
  };

  if (!isOpen || !ot || !handoffConfig) return null;

  const saldoPendiente = Number(ot.saldo_pendiente || 0);
  const advanceRule = evaluateOtAdvance50Rule(ot, siguienteEstado, config, { ventaVinculada });

  const handleTemplateSwitch = (clave: string) => {
    setSelectedTemplateKey(clave);
    const tpl = availableTemplates.find(t => t.clave === clave);
    if (!tpl) return;
    const rendered = renderPlantilla(tpl, buildContextFromOT(ot, config));
    setWhatsappText(rendered.whatsappText);
    setEmailSubject(rendered.emailSubject);
    setEmailType(rendered.emailType);
    setEmailBadge(rendered.emailBadge);
    setEmailTitle(rendered.emailTitle);
    setEmailBody(rendered.emailBody);
    setEmailCtaLabel(rendered.emailCtaLabel);
    setAccentTone(rendered.accentTone);
  };

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      title={handoffConfig.title}
      subtitle={`OT #${ot.numero_ot} • ${ot.item_nombre}`}
      icon={<span style={{ fontSize: '1.15rem' }}>{handoffConfig.icono}</span>}
      maxWidth="560px"
      borderColor="rgba(56, 189, 248, 0.35)"
      footer={
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
          {onOpenConsumoReal && (
            <WjgButton
              variant="secondary"
              size="sm"
              fullWidth
              leftIcon={<Activity size={14} />}
              onClick={() => {
                onClose();
                onOpenConsumoReal(ot);
              }}
              style={{ borderColor: 'rgba(56, 189, 248, 0.45)', color: '#38bdf8' }}
            >
              Registrar Consumos Reales Antes de Avanzar
            </WjgButton>
          )}
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <WjgButton variant="secondary" size="sm" onClick={onClose}>
              Cancelar
            </WjgButton>
            {advanceRule.bloquea ? (
              <>
                {onOpenPago && (
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenPago(ot)}
                    style={{ borderColor: 'rgba(56, 189, 248, 0.45)', color: '#38bdf8' }}
                  >
                    💳 Registrar Pago
                  </WjgButton>
                )}
                <WjgButton
                  variant="warning"
                  size="sm"
                  leftIcon={<Check size={14} />}
                  onClick={() =>
                    onConfirmHandoff(enviarWhatsApp, enviarCorreo, {
                      whatsappText,
                      emailSubject: emailSubject || undefined,
                      emailType: emailType || undefined,
                      emailBadge: emailBadge || undefined,
                      emailTitle: emailTitle || undefined,
                      emailBody: emailBody.trim() ? emailBody : undefined,
                      emailCtaLabel: emailCtaLabel || undefined,
                      accentTone: accentTone || undefined,
                      templateKey: selectedTemplateKey || undefined,
                      fotoAvance: buildFotoAvancePayload(),
                      autorizarFiado: true,
                      notaAutorizacionFiado: notaAuthFiado.trim() || `Autorizado por ${activeOperator || 'Taller'}`,
                      fechaPrometidaFiado: resolveFiadoFechaPrometida(fechaPrometidaFiado || ventaVinculada?.fecha_prometida_pago)
                    })
                  }
                >
                  🤝 Autorizar y Pasar a Fiado
                </WjgButton>
              </>
            ) : (
              <>
                <WjgButton
                  variant="primary"
                  size="sm"
                  leftIcon={<Check size={14} />}
                  onClick={() =>
                    onConfirmHandoff(false, false, {
                      whatsappText: '',
                      fotoAvance: buildFotoAvancePayload()
                    })
                  }
                >
                  Solo Avanzar Fase
                </WjgButton>
                <WjgButton
                  variant="whatsapp"
                  size="sm"
                  leftIcon={<Send size={14} />}
                  onClick={() =>
                    onConfirmHandoff(enviarWhatsApp, enviarCorreo, {
                      whatsappText,
                      emailSubject: emailSubject || undefined,
                      emailType: emailType || undefined,
                      emailBadge: emailBadge || undefined,
                      emailTitle: emailTitle || undefined,
                      emailBody: emailBody.trim() ? emailBody : undefined,
                      emailCtaLabel: emailCtaLabel || undefined,
                      accentTone: accentTone || undefined,
                      templateKey: selectedTemplateKey || undefined,
                      fotoAvance: buildFotoAvancePayload()
                    })
                  }
                >
                  Notificar y Avanzar
                </WjgButton>
              </>
            )}
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {advanceRule.bloquea && (
          <WjgAlertBanner
            tone="danger"
            title={
              advanceRule.esEntregaSinPagoCompleto
                ? 'Entrega bloqueada: pedido con saldo pendiente'
                : `No se puede pasar a ${siguienteEstado || 'Impresión'} sin anticipo`
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div>
                {advanceRule.motivoBloqueo ||
                  `La orden tiene abonado ${formatCop(advanceRule.abono)} (${advanceRule.porcentajePagado}%) de ${formatCop(advanceRule.total)}.`}
              </div>
              <div style={{ fontSize: '0.78rem', opacity: 0.92 }}>
                Para continuar puedes <strong>registrar el pago</strong> o confirmar <strong>1 sola vez</strong> el paso a{' '}
                <strong>Fiado / Crédito</strong> (no volverá a pedir autorización al avanzar de fase).
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#fde68a' }}>
                  Fecha pactada de pago ({ventaVinculada?.fecha_prometida_pago ? 'preestablecida en POS' : '+7 días calendario por defecto'})
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={fechaPrometidaFiado}
                  onChange={e => setFechaPrometidaFiado(e.target.value)}
                  style={{ fontSize: '0.84rem' }}
                />
              </div>
              <WjgTextInput
                label="Nota de autorización / quién autoriza"
                value={notaAuthFiado}
                onChange={setNotaAuthFiado}
                placeholder={`Autorizado por ${activeOperator || 'Taller'}`}
              />
            </div>
          </WjgAlertBanner>
        )}

        {handoffConfig.isCliente && saldoPendiente > 0 && (
          <WjgAlertBanner
            tone="warning"
            title={`Entrega con saldo pendiente: ${formatCop(saldoPendiente)}`}
          >
            El pedido aún tiene saldo por pagar. Se seleccionó la plantilla adecuada para no enviar confirmación de pago total por error.
          </WjgAlertBanner>
        )}

        <div
          style={{
            background: 'rgba(0, 0, 0, 0.3)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            padding: '12px 14px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>Fase Actual:</span>
              <strong style={{ color: '#fbbf24' }}>{ot.estado}</strong>
            </div>
            <ArrowRight size={16} color="var(--brand-cyan)" />
            <div style={{ textAlign: 'right' }}>
              <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>Próxima Fase:</span>
              <strong style={{ color: 'var(--brand-cyan)' }}>{siguienteEstado || 'Siguiente'}</strong>
            </div>
          </div>

          <div
            style={{
              marginTop: '10px',
              paddingTop: '8px',
              borderTop: '1px solid var(--border-subtle)',
              fontSize: '0.76rem',
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap'
            }}
          >
            <span>
              Destinatario: <strong style={{ color: '#fff' }}>{handoffConfig.nombre}</strong>
            </span>
            {handoffConfig.isGrupoEquipo ? (
              <WjgBadge variant="purple">
                <Users size={11} /> Grupo WhatsApp Taller + 3 Correos
              </WjgBadge>
            ) : (
              <WjgBadge variant="cyan">Tel: {handoffConfig.telefono || 'Sin teléfono'}</WjgBadge>
            )}
          </div>
        </div>

        {availableTemplates.length > 0 && (
          <div>
            <label className="form-label">Plantilla del Aviso (opcional cambiar)</label>
            <WjgSelect
              value={selectedTemplateKey || availableTemplates[0]?.clave || ''}
              onChange={handleTemplateSwitch}
              options={availableTemplates.map(tpl => ({
                value: tpl.clave,
                label: tpl.nombre,
                subtitle: tpl.descripcion || tpl.clave
              }))}
            />
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '8px' }}>
          <WjgSwitch
            checked={enviarWhatsApp}
            onChange={setEnviarWhatsApp}
            accentColor="#25D366"
            label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MessageCircle size={14} color="#4ade80" />
                Notificar por WhatsApp
              </span>
            }
            description={handoffConfig.isGrupoEquipo ? 'Canal Grupo Taller' : handoffConfig.nombre}
          />
          <WjgSwitch
            checked={enviarCorreo}
            onChange={setEnviarCorreo}
            accentColor="#38bdf8"
            label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={14} color="#38bdf8" />
                Notificar por Correo
              </span>
            }
            description={
              handoffConfig.isGrupoEquipo
                ? 'Correos de Germán, Juan y Wendy'
                : handoffConfig.correo || (handoffConfig.isCliente ? 'Solo si el cliente tiene email' : 'Correo del responsable')
            }
          />
        </div>

        {enviarCorreo && handoffConfig.isCliente && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <WjgTextInput
              label="Asunto del Correo Electrónico"
              value={emailSubject}
              onChange={setEmailSubject}
              placeholder="Asunto del correo al cliente..."
            />
            <WjgTextArea
              label="Cuerpo del Correo HTML (Edición puntual)"
              value={emailBody}
              onChange={setEmailBody}
              rows={3}
              placeholder="Texto personalizado para el correo..."
              style={{ fontSize: '0.8rem' }}
            />
          </div>
        )}

        <WjgTextArea
          label="Mensaje WhatsApp (Edición puntual para esta transición)"
          value={whatsappText}
          onChange={setWhatsappText}
          rows={5}
          style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: '0.78rem' }}
        />

        {/* Foto Real de Avance para el Portal del Cliente */}
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.55)',
            border: '1px dashed rgba(56, 189, 248, 0.35)',
            borderRadius: '10px',
            padding: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#e2e8f0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Camera size={15} color="#38bdf8" />
                <span>Foto Real de Avance (Visible en Portal del Cliente)</span>
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                Opcional: adjunta una foto real del taller para generar confianza con tu cliente.
              </div>
            </div>
            <input
              ref={fotoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleUploadFotoAvance}
              style={{ display: 'none' }}
            />
            <div style={{ display: 'flex', gap: '6px' }}>
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Camera size={14} />}
                disabled={isProcessingFoto}
                onClick={() => fotoInputRef.current?.click()}
              >
                {isProcessingFoto ? 'Procesando...' : fotoUrl ? 'Cambiar Foto' : 'Adjuntar Foto'}
              </WjgButton>
              {fotoUrl && (
                <WjgButton
                  type="button"
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 size={14} />}
                  onClick={() => setFotoUrl('')}
                >
                  Quitar
                </WjgButton>
              )}
            </div>
          </div>

          {fotoUrl && (
            <div style={{ marginTop: '10px', display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <img
                src={fotoUrl}
                alt="Vista previa de avance en taller"
                style={{
                  width: '72px',
                  height: '72px',
                  objectFit: 'cover',
                  borderRadius: '8px',
                  border: '1px solid rgba(56, 189, 248, 0.4)'
                }}
              />
              <div style={{ flex: 1, minWidth: '180px' }}>
                <WjgTextInput
                  label="Nota corta de la foto"
                  value={fotoNota}
                  onChange={setFotoNota}
                  placeholder={`Ej. Pieza saliendo de ${siguienteEstado || 'taller'}`}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </WjgModal>
  );
});
OTStatusTransitionModal.displayName = 'OTStatusTransitionModal';
