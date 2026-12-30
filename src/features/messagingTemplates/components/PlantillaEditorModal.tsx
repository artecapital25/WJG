import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Mail,
  MessageCircle,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ConfiguracionTaller,
  Cotizacion,
  CuentaCobro,
  OrdenTrabajo,
} from '../../../types';
import { VentaExpress } from '../../../types/pos';
import { UsuarioTaller } from '../../../types/usuarios.types';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgConfirmModal,
  WjgModal,
  WjgSelect,
  WjgSwitch,
  WjgTabs,
  WjgTextArea,
  WjgTextInput,
  toast,
} from '../../../components/ui';
import {
  DispatchSummary,
  MessagingHubService,
  getTeamContacts,
} from '../../../services/messaging';
import { formatWhatsAppPhone } from '../../../services/whatsappService';
import {
  MODULOS_ACTIVIDAD_META,
  TEMPLATE_VARIABLES_CATALOG,
} from '../data/defaultTemplates';
import {
  PlantillaMensaje,
  TemplateAccentTone,
  TemplateAudiencia,
  TemplateCondicionPago,
  TemplateModuloActividad,
  TemplateRenderContext,
} from '../types/templates.types';
import {
  buildContextFromCotizacion,
  buildContextFromCuentaCobro,
  buildContextFromOT,
  buildContextFromVentaPOS,
  buildSampleContext,
  getDefaultTemplateByKey,
  renderPlantilla,
  validateTemplateCriticalVars,
} from '../utils/templateEngine';
import { TemplateLivePreview } from './TemplateLivePreview';

interface PlantillaEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  plantilla: PlantillaMensaje | null;
  isNew?: boolean;
  config: ConfiguracionTaller;
  usuarios?: UsuarioTaller[];
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  cuentas?: CuentaCobro[];
  activeOperator?: string;
  onSave: (plantilla: PlantillaMensaje) => Promise<void> | void;
  onDelete?: (plantilla: PlantillaMensaje) => Promise<void> | void;
  onRestoreDefault?: (clave: string) => Promise<void> | void;
}

type ChannelTab = 'whatsapp' | 'email';
type EmailFieldKey = 'email_subject' | 'email_badge' | 'email_title' | 'email_body' | 'email_cta_label';

export const PlantillaEditorModal: React.FC<PlantillaEditorModalProps> = ({
  isOpen,
  onClose,
  plantilla,
  isNew = false,
  config,
  usuarios = [],
  cotizaciones = [],
  ventasExpress = [],
  ordenes = [],
  cuentas = [],
  activeOperator = 'Equipo WJGEEKS',
  onSave,
  onDelete,
  onRestoreDefault,
}) => {
  const [draft, setDraft] = useState<PlantillaMensaje | null>(null);
  const [channelTab, setChannelTab] = useState<ChannelTab>('whatsapp');
  const [focusedEmailField, setFocusedEmailField] = useState<EmailFieldKey>('email_body');
  const [previewSource, setPreviewSource] = useState<string>('sample');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Estado de Prueba en Vivo
  const contacts = useMemo(() => getTeamContacts(usuarios), [usuarios]);
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [testMemberId, setTestMemberId] = useState<string>('custom');
  const [testPhone, setTestPhone] = useState<string>('');
  const [testEmail, setTestEmail] = useState<string>('');
  const [testWaEnabled, setTestWaEnabled] = useState<boolean>(true);
  const [testEmailEnabled, setTestEmailEnabled] = useState<boolean>(true);
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [testSummary, setTestSummary] = useState<DispatchSummary | null>(null);

  useEffect(() => {
    if (!isOpen || !plantilla) return;
    setDraft({
      ...plantilla,
      modulos_adicionales: Array.isArray(plantilla.modulos_adicionales)
        ? [...plantilla.modulos_adicionales]
        : [],
    });
    setChannelTab('whatsapp');
    setPreviewSource('sample');
    setShowTestPanel(false);
    setTestSummary(null);

    const first = contacts[0];
    if (first) {
      setTestMemberId(first.id);
      setTestPhone(first.telefono);
      setTestEmail(first.correo);
    }
  }, [isOpen, plantilla, contacts]);

  const realRecordsOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string; subtitle: string; group: string }> = [
      {
        value: 'sample',
        label: '✨ Datos de Ejemplo (Simulación Completa)',
        subtitle: 'Muestra todas las variables con formato oficial',
        group: 'Simulación',
      },
    ];

    ordenes.slice(0, 12).forEach(ot => {
      opts.push({
        value: `ot:${ot.id}`,
        label: `${ot.numero_ot} • ${ot.cliente_nombre}`,
        subtitle: `${ot.item_nombre} (${ot.estado}) • Saldo: $${(ot.saldo_pendiente || 0).toLocaleString('es-CO')}`,
        group: 'Órdenes de Trabajo',
      });
    });

    ventasExpress.slice(0, 12).forEach(v => {
      opts.push({
        value: `pos:${v.id}`,
        label: `${v.numero_venta} • ${v.cliente_nombre}`,
        subtitle: `${v.nombre_producto} • Abono: $${v.abono.toLocaleString('es-CO')} / Saldo: $${v.saldo_pendiente.toLocaleString('es-CO')}`,
        group: 'Ventas POS Express',
      });
    });

    cotizaciones.slice(0, 10).forEach(c => {
      opts.push({
        value: `cot:${c.id}`,
        label: `Cot. ${c.numero_cot} • ${c.cliente?.nombre || 'Cliente'}`,
        subtitle: `${c.items?.length || 0} pieza(s) • Total: $${c.total.toLocaleString('es-CO')}`,
        group: 'Cotizaciones',
      });
    });

    cuentas.slice(0, 10).forEach(cc => {
      opts.push({
        value: `cc:${cc.id}`,
        label: `${cc.numero_cc} • ${cc.cliente?.nombre || 'Cliente'}`,
        subtitle: `Saldo: $${cc.saldo_pendiente.toLocaleString('es-CO')} COP`,
        group: 'Cuentas de Cobro',
      });
    });

    return opts;
  }, [ordenes, ventasExpress, cotizaciones, cuentas]);

  const previewContext: TemplateRenderContext = useMemo(() => {
    if (!draft) return {};
    if (previewSource === 'sample') {
      return buildSampleContext(draft.clave, config);
    }
    const [kind, id] = previewSource.split(':');
    if (kind === 'ot') {
      const found = ordenes.find(o => o.id === id);
      if (found) return buildContextFromOT(found, config);
    } else if (kind === 'pos') {
      const found = ventasExpress.find(v => v.id === id);
      if (found) return buildContextFromVentaPOS(found, config);
    } else if (kind === 'cot') {
      const found = cotizaciones.find(c => c.id === id);
      if (found) return buildContextFromCotizacion(found, config);
    } else if (kind === 'cc') {
      const found = cuentas.find(c => c.id === id);
      if (found) return buildContextFromCuentaCobro(found, config);
    }
    return buildSampleContext(draft.clave, config);
  }, [draft, previewSource, ordenes, ventasExpress, cotizaciones, cuentas, config]);

  const missingCriticals = useMemo(
    () => (draft ? validateTemplateCriticalVars(draft) : []),
    [draft]
  );

  const hasDefaultRestore = Boolean(draft?.es_sistema && getDefaultTemplateByKey(draft.clave));

  if (!isOpen || !draft) return null;

  const insertVariable = (varKey: string) => {
    const token = `{{${varKey}}}`;
    if (channelTab === 'whatsapp') {
      setDraft(prev => {
        if (!prev) return prev;
        return { ...prev, whatsapp_body: `${prev.whatsapp_body}${prev.whatsapp_body.endsWith(' ') || prev.whatsapp_body.endsWith('\n') ? '' : ' '}${token}` };
      });
    } else {
      setDraft(prev => {
        if (!prev) return prev;
        const curr = String(prev[focusedEmailField] || '');
        return {
          ...prev,
          [focusedEmailField]: `${curr}${curr.endsWith(' ') || curr.endsWith('\n') || !curr ? '' : ' '}${token}`,
        };
      });
    }
  };

  const toggleModuloAdicional = (mod: TemplateModuloActividad) => {
    if (mod === draft.modulo_actividad) return;
    setDraft(prev => {
      if (!prev) return prev;
      const exists = prev.modulos_adicionales.includes(mod);
      return {
        ...prev,
        modulos_adicionales: exists
          ? prev.modulos_adicionales.filter(m => m !== mod)
          : [...prev.modulos_adicionales, mod],
      };
    });
  };

  const handleSaveSubmit = async () => {
    if (!draft.nombre.trim()) {
      toast.warning('Ingresa un nombre para la plantilla.');
      return;
    }
    if (!draft.whatsapp_body.trim()) {
      toast.warning('El cuerpo de WhatsApp no puede estar vacío.');
      return;
    }
    if (!draft.email_subject.trim() || !draft.email_body.trim()) {
      toast.warning('Completa el asunto y el cuerpo del correo electrónico.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        ...draft,
        nombre: draft.nombre.trim(),
        descripcion: draft.descripcion.trim(),
        updated_by: activeOperator,
        updated_at: new Date().toISOString(),
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendLiveTest = async () => {
    if (!testWaEnabled && !testEmailEnabled) {
      toast.warning('Activa al menos WhatsApp o Correo para enviar la prueba.');
      return;
    }
    const cleanPhone = formatWhatsAppPhone(testPhone);
    const cleanEmail = testEmail.trim();
    if (testWaEnabled && cleanPhone.length < 7) {
      toast.warning('Ingresa un teléfono WhatsApp válido para la prueba.');
      return;
    }
    if (testEmailEnabled && !cleanEmail.includes('@')) {
      toast.warning('Ingresa un correo electrónico válido para la prueba.');
      return;
    }

    setIsTesting(true);
    setTestSummary(null);
    try {
      const rendered = renderPlantilla(draft, previewContext);
      const summary = await MessagingHubService.dispatch({
        context: 'general',
        entidadTipo: 'prueba_plantilla',
        entidadId: draft.clave,
        templateKey: draft.clave,
        whatsappEnabled: testWaEnabled,
        emailEnabled: testEmailEnabled,
        whatsappTargets: testWaEnabled
          ? [{ type: 'individual', label: `Prueba (${draft.nombre})`, whatsappTarget: cleanPhone }]
          : [],
        emailTargets: testEmailEnabled ? [{ correo: cleanEmail, nombre: previewContext.cliente_nombre || 'Equipo WJGEEKS' }] : [],
        whatsappText: rendered.whatsappText,
        emailSubject: `[PRUEBA] ${rendered.emailSubject}`,
        emailType: rendered.emailType,
        emailBadge: rendered.emailBadge,
        emailTitle: rendered.emailTitle,
        emailBody: rendered.emailBody,
        emailCtaLabel: rendered.emailCtaLabel,
        accentTone: rendered.accentTone,
        emailData: rendered.emailData,
        trackingUrl: rendered.trackingUrl,
        tallerConfig: config,
        usuarios,
        allowWakeUpRetry: true,
      });
      setTestSummary(summary);
      if (summary.success) {
        toast.success(`Prueba enviada: ${summary.summaryText}`);
      } else {
        toast.warning(summary.summaryText || 'No se pudo completar el envío de prueba.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error enviando prueba en vivo.');
    } finally {
      setIsTesting(false);
    }
  };

  const suggestedSet = new Set(draft.variables_sugeridas || []);
  const orderedVars = [
    ...TEMPLATE_VARIABLES_CATALOG.filter(v => suggestedSet.has(v.key)),
    ...TEMPLATE_VARIABLES_CATALOG.filter(v => !suggestedSet.has(v.key)),
  ];

  return (
    <>
      <WjgModal
        isOpen={isOpen}
        onClose={() => !isSaving && onClose()}
        title={isNew ? 'Nueva Plantilla Personalizada' : `Editar Plantilla: ${draft.nombre}`}
        subtitle={`Clave: ${draft.clave} • Edición separada de WhatsApp y Correo HTML`}
        icon={<Sparkles size={18} />}
        maxWidth="980px"
        zIndex={100005}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {hasDefaultRestore && onRestoreDefault && (
                <WjgButton
                  variant="warning"
                  size="sm"
                  leftIcon={<RotateCcw size={14} />}
                  onClick={() => setConfirmRestoreOpen(true)}
                  disabled={isSaving}
                >
                  Restaurar Base Oficial
                </WjgButton>
              )}
              {!draft.es_sistema && !isNew && onDelete && (
                <WjgButton
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 size={14} />}
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={isSaving}
                >
                  Eliminar Plantilla
                </WjgButton>
              )}
              <WjgButton
                variant="cyan"
                size="sm"
                leftIcon={<FlaskConical size={14} />}
                onClick={() => setShowTestPanel(v => !v)}
                disabled={isSaving}
              >
                {showTestPanel ? 'Ocultar Prueba' : 'Enviar Prueba en Vivo'}
              </WjgButton>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <WjgButton variant="secondary" size="sm" onClick={onClose} disabled={isSaving}>
                Cancelar
              </WjgButton>
              <WjgButton
                variant="save"
                size="sm"
                loading={isSaving}
                leftIcon={<Save size={14} />}
                onClick={handleSaveSubmit}
              >
                {isSaving ? 'Guardando...' : 'Guardar Plantilla'}
              </WjgButton>
            </div>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Alerta si falta una variable crítica */}
          {missingCriticals.length > 0 && (
            <WjgAlertBanner
              tone="warning"
              icon={<AlertTriangle size={17} />}
              title="Variables críticas recomendadas faltantes"
            >
              Esta plantilla suele requerir{' '}
              {missingCriticals.map(v => `{{${v}}}`).join(', ')} para evitar confusiones financieras o de referencia.
            </WjgAlertBanner>
          )}

          {/* Metadatos y Asociación a Actividades */}
          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              <WjgTextInput
                label="Nombre de la Plantilla"
                value={draft.nombre}
                onChange={val => setDraft({ ...draft, nombre: val })}
                placeholder="Ej: Entrega con guía de envío"
              />
              <WjgTextInput
                label="Descripción corta"
                value={draft.descripcion}
                onChange={val => setDraft({ ...draft, descripcion: val })}
                placeholder="Cuándo debe usarse esta plantilla..."
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
              <div>
                <label className="form-label">Audiencia</label>
                <WjgSelect
                  compact
                  value={draft.audiencia}
                  onChange={val => setDraft({ ...draft, audiencia: val as TemplateAudiencia })}
                  options={[
                    { value: 'cliente', label: '👥 Cliente Externo' },
                    { value: 'equipo', label: '🛠️ Equipo Interno' },
                  ]}
                />
              </div>
              <div>
                <label className="form-label">Actividad / Módulo Principal</label>
                <WjgSelect
                  compact
                  value={draft.modulo_actividad}
                  onChange={val => setDraft({ ...draft, modulo_actividad: val as TemplateModuloActividad })}
                  options={(Object.keys(MODULOS_ACTIVIDAD_META) as TemplateModuloActividad[]).map(k => ({
                    value: k,
                    label: MODULOS_ACTIVIDAD_META[k].label,
                    subtitle: MODULOS_ACTIVIDAD_META[k].descripcion,
                  }))}
                />
              </div>
              <div>
                <label className="form-label">Condición de Pago</label>
                <WjgSelect
                  compact
                  value={draft.condicion_pago}
                  onChange={val => setDraft({ ...draft, condicion_pago: val as TemplateCondicionPago })}
                  options={[
                    { value: 'cualquiera', label: 'Cualquier estado' },
                    { value: 'pagado_total', label: '✅ Pagado Total (100%)' },
                    { value: 'abono_parcial', label: '💳 Abono Parcial (Con Saldo)' },
                    { value: 'sin_pago', label: '🔴 Sin Pago ($0 Abonado)' },
                  ]}
                />
              </div>
              <div>
                <label className="form-label">Color / Tono Correo</label>
                <WjgSelect
                  compact
                  value={draft.accent_tone}
                  onChange={val => setDraft({ ...draft, accent_tone: val as TemplateAccentTone })}
                  options={[
                    { value: 'cyan', label: '🔵 Cyan Institucional' },
                    { value: 'emerald', label: '🟢 Verde (Pagado / Éxito)' },
                    { value: 'amber', label: '🟡 Ámbar (Saldo / Aviso)' },
                    { value: 'danger', label: '🔴 Rojo (Sin Pago / Urgente)' },
                    { value: 'purple', label: '🟣 Púrpura (Taller / Calidad)' },
                  ]}
                />
              </div>
            </div>

            {/* Módulos adicionales donde también aparecerá en el selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                También disponible en el desplegable de estas actividades:
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {(['cotizaciones', 'pos', 'taller_ot', 'cobranzas', 'equipo_interno'] as TemplateModuloActividad[]).map(
                  mod => {
                    const isPrimary = draft.modulo_actividad === mod;
                    const isSelected = isPrimary || draft.modulos_adicionales.includes(mod);
                    return (
                      <button
                        key={mod}
                        type="button"
                        disabled={isPrimary}
                        onClick={() => toggleModuloAdicional(mod)}
                        style={{
                          minHeight: '34px',
                          padding: '5px 11px',
                          borderRadius: '9999px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: isPrimary ? 'default' : 'pointer',
                          border: isSelected
                            ? '1px solid rgba(56, 189, 248, 0.55)'
                            : '1px solid rgba(255,255,255,0.1)',
                          background: isSelected
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'rgba(255,255,255,0.03)',
                          color: isSelected ? '#7dd3fc' : 'var(--text-muted)',
                          opacity: isPrimary ? 0.85 : 1,
                        }}
                      >
                        {isSelected ? '✓ ' : '+ '}
                        {MODULOS_ACTIVIDAD_META[mod].badge}
                        {isPrimary ? ' (Principal)' : ''}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {!draft.es_sistema && (
              <WjgSwitch
                checked={draft.activo}
                onChange={checked => setDraft({ ...draft, activo: checked })}
                label="Plantilla Activa"
                description="Si está desactivada, no aparecerá en los selectores de envío rápido"
              />
            )}
          </div>

          {/* Panel de Prueba en Vivo */}
          {showTestPanel && (
            <div
              style={{
                padding: '14px',
                borderRadius: '12px',
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#7dd3fc', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <FlaskConical size={16} />
                  Enviar Prueba en Vivo con los Datos Previsualizados
                </span>
                <WjgBadge variant="cyan">Usa el texto actual sin esperar a guardar</WjgBadge>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="form-label">Destinatario Rápido (Equipo)</label>
                  <WjgSelect
                    compact
                    value={testMemberId}
                    onChange={val => {
                      setTestMemberId(val);
                      const found = contacts.find(c => c.id === val);
                      if (found) {
                        setTestPhone(found.telefono);
                        setTestEmail(found.correo);
                      }
                    }}
                    options={[
                      ...contacts.map(c => ({
                        value: c.id,
                        label: `${c.nombreCorto} (${c.rol})`,
                        subtitle: `${c.telefono} • ${c.correo}`,
                      })),
                      { value: 'custom', label: '✏️ Otro número / correo', subtitle: 'Ingresar manualmente' },
                    ]}
                  />
                </div>
                <WjgTextInput
                  label="WhatsApp de Prueba"
                  value={testPhone}
                  onChange={val => {
                    setTestMemberId('custom');
                    setTestPhone(val);
                  }}
                  placeholder="3202796115"
                />
                <WjgTextInput
                  label="Correo de Prueba"
                  value={testEmail}
                  onChange={val => {
                    setTestMemberId('custom');
                    setTestEmail(val);
                  }}
                  placeholder="correo@ejemplo.com"
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <WjgSwitch
                    checked={testWaEnabled}
                    onChange={setTestWaEnabled}
                    accentColor="#25D366"
                    label="Probar WhatsApp"
                  />
                  <WjgSwitch
                    checked={testEmailEnabled}
                    onChange={setTestEmailEnabled}
                    accentColor="var(--brand-cyan)"
                    label="Probar Correo"
                  />
                </div>
                <WjgButton
                  variant="whatsapp"
                  size="sm"
                  loading={isTesting}
                  leftIcon={<Send size={14} />}
                  onClick={handleSendLiveTest}
                >
                  {isTesting ? 'Enviando Prueba...' : 'Despachar Prueba Ahora'}
                </WjgButton>
              </div>

              {testSummary && (
                <div
                  style={{
                    fontSize: '0.78rem',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'var(--bg-elevated)',
                    color: testSummary.success ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-danger-text)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {testSummary.success ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                  <span>{testSummary.summaryText}</span>
                </div>
              )}
            </div>
          )}

          {/* Pestañas Separadas por Canal + Chips de Variables */}
          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'rgba(13, 19, 31, 0.85)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <WjgTabs
              variant="grid"
              activeId={channelTab}
              onChange={setChannelTab}
              tabs={[
                { id: 'whatsapp', label: 'WhatsApp (Negritas, Cursivas y Emojis)', icon: <MessageCircle size={15} color="var(--wjg-tone-success-text)" /> },
                { id: 'email', label: 'Correo Electrónico HTML', icon: <Mail size={15} color="var(--brand-cyan)" /> },
              ]}
              style={{ marginBottom: '4px' }}
            />

            {/* Chips táctiles de variables */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                Toca una variable para insertarla en {channelTab === 'whatsapp' ? 'WhatsApp' : 'el campo de Correo seleccionado'}:
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '112px', overflowY: 'auto', paddingBottom: '4px' }}>
                {orderedVars.map(v => {
                  const isSuggested = suggestedSet.has(v.key);
                  return (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertVariable(v.key)}
                      title={`Inserta {{${v.key}}} — Ej: ${v.example}`}
                      style={{
                        minHeight: '34px',
                        padding: '4px 10px',
                        borderRadius: '9999px',
                        border: isSuggested
                          ? '1px solid rgba(56, 189, 248, 0.5)'
                          : '1px solid rgba(255,255,255,0.1)',
                        background: isSuggested
                          ? 'rgba(56, 189, 248, 0.14)'
                          : 'rgba(255,255,255,0.04)',
                        color: isSuggested ? 'var(--brand-cyan)' : 'var(--text-muted)',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      + {v.label} <span style={{ opacity: 0.7 }}>{`{{${v.key}}}`}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {channelTab === 'whatsapp' ? (
              <WjgTextArea
                label="Mensaje de WhatsApp (usa *negrita*, _cursiva_ y emojis)"
                value={draft.whatsapp_body}
                onChange={val => setDraft({ ...draft, whatsapp_body: val })}
                rows={9}
                hint="Consejo: *texto* aplica negrita y _texto_ aplica cursiva tanto en WhatsApp como en la vista previa."
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: '0.84rem' }}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  <WjgTextInput
                    label="Asunto del Correo"
                    value={draft.email_subject}
                    onFocus={() => setFocusedEmailField('email_subject')}
                    onChange={val => setDraft({ ...draft, email_subject: val })}
                  />
                  <WjgTextInput
                    label="Etiqueta Superior (Badge)"
                    value={draft.email_badge}
                    onFocus={() => setFocusedEmailField('email_badge')}
                    onChange={val => setDraft({ ...draft, email_badge: val })}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  <WjgTextInput
                    label="Título Principal dentro del Correo"
                    value={draft.email_title}
                    onFocus={() => setFocusedEmailField('email_title')}
                    onChange={val => setDraft({ ...draft, email_title: val })}
                  />
                  <WjgTextInput
                    label="Texto del Botón CTA (si aplica enlace)"
                    value={draft.email_cta_label}
                    onFocus={() => setFocusedEmailField('email_cta_label')}
                    onChange={val => setDraft({ ...draft, email_cta_label: val })}
                  />
                </div>
                <WjgTextArea
                  label="Cuerpo del Correo HTML (admite *negrita*, _cursiva_ y saltos de línea)"
                  value={draft.email_body}
                  onFocus={() => setFocusedEmailField('email_body')}
                  onChange={val => setDraft({ ...draft, email_body: val })}
                  rows={6}
                  hint="Debajo de este texto el servidor agrega automáticamente la tabla oficial con Total, Abono y Saldo Pendiente."
                />
              </div>
            )}
          </div>

          {/* Vista Previa en Tiempo Real */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-main)' }}>
                👁️ Vista Previa en Vivo (Cómo le llega al destinatario)
              </span>
              <div style={{ minWidth: '280px', flex: '0 1 360px' }}>
                <WjgSelect
                  compact
                  value={previewSource}
                  onChange={setPreviewSource}
                  options={realRecordsOptions}
                  searchPlaceholder="Buscar pedido o cliente real..."
                />
              </div>
            </div>

            <TemplateLivePreview
              plantilla={draft}
              context={previewContext}
              activeChannel="both"
            />
          </div>
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={confirmRestoreOpen}
        onClose={() => setConfirmRestoreOpen(false)}
        onConfirm={async () => {
          if (onRestoreDefault) {
            await onRestoreDefault(draft.clave);
            const def = getDefaultTemplateByKey(draft.clave);
            if (def) setDraft({ ...def });
          }
        }}
        title="Restaurar Plantilla Oficial"
        message={`¿Deseas restaurar "${draft.nombre}" a su redacción oficial de fábrica? Se perderán los cambios manuales hechos sobre esta plantilla.`}
        confirmText="Sí, Restaurar"
        variant="warning"
      />

      <WjgConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          if (onDelete) {
            await onDelete(draft);
            onClose();
          }
        }}
        title="Eliminar Plantilla Personalizada"
        message={`¿Eliminar definitivamente la plantilla "${draft.nombre}"?`}
        confirmText="Sí, Eliminar"
        variant="danger"
      />
    </>
  );
};
