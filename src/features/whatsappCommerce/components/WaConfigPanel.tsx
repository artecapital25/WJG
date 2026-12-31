import React, { useState } from 'react';
import {
  Bot,
  Clock,
  CreditCard,
  Edit3,
  Plus,
  Rocket,
  Save,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
} from 'lucide-react';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgModal,
  WjgNumberInput,
  WjgSelect,
  WjgSwitch,
  WjgTextArea,
  WjgTextInput,
  toast,
} from '../../../components/ui';
import { WA_ROADMAP_ITEMS, WA_STORE_PRESETS } from '../data/defaultConfig';
import type {
  WaBotConfig,
  WaChannelProvider,
  WaPaymentMethod,
  WaPaymentMethodType,
  WaStoreProfile,
} from '../types/waCommerce.types';
import { makeWaUuid } from '../services/waCommerceSyncService';

export interface WaConfigPanelProps {
  config: WaBotConfig;
  paymentMethods: WaPaymentMethod[];
  localGeminiKey: string;
  onSaveConfig: (next: WaBotConfig) => Promise<void>;
  onSaveLocalGeminiKey: (key: string) => void;
  onSavePaymentMethod: (method: WaPaymentMethod) => Promise<void>;
  onDeletePaymentMethod: (id: string) => Promise<void>;
  onRunFollowupsNow: () => Promise<void>;
}

const PAYMENT_TYPE_OPTIONS: { value: WaPaymentMethodType; label: string }[] = [
  { value: 'BRE_B', label: 'Llave Bre-B' },
  { value: 'NEQUI', label: 'Nequi' },
  { value: 'BANCOLOMBIA', label: 'Bancolombia' },
  { value: 'DAVIPLATA', label: 'Daviplata' },
  { value: 'LINK_PAGO', label: 'Link de Pago (Wompi/Bold/MP)' },
  { value: 'EFECTIVO', label: 'Efectivo en Tienda' },
  { value: 'CONTRAENTREGA', label: 'Contraentrega' },
  { value: 'OTRO', label: 'Otro' },
];

const EMPTY_PAYMENT: WaPaymentMethod = {
  id: '',
  tipo: 'BRE_B',
  nombre: '',
  titular: '',
  identificador: '',
  instrucciones: 'Envía la captura del comprobante por este mismo chat para validar manualmente.',
  qr_image_url: '',
  payment_link: '',
  aplica_anticipo: true,
  orden: 1,
  activo: true,
};

export const WaConfigPanel: React.FC<WaConfigPanelProps> = ({
  config,
  paymentMethods,
  localGeminiKey,
  onSaveConfig,
  onSaveLocalGeminiKey,
  onSavePaymentMethod,
  onDeletePaymentMethod,
  onRunFollowupsNow,
}) => {
  const [draft, setDraft] = useState<WaBotConfig>(config);
  const [geminiKey, setGeminiKey] = useState<string>(localGeminiKey);
  const [saving, setSaving] = useState(false);

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [editingPay, setEditingPay] = useState<WaPaymentMethod>(EMPTY_PAYMENT);
  const [deletePayTarget, setDeletePayTarget] = useState<WaPaymentMethod | null>(null);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await onSaveConfig(draft);
      onSaveLocalGeminiKey(geminiKey);
      toast.success('Configuración de WhatsApp Comercial guardada.');
    } finally {
      setSaving(false);
    }
  };

  const openNewPayment = () => {
    setEditingPay({ ...EMPTY_PAYMENT, id: makeWaUuid(), orden: paymentMethods.length + 1 });
    setPayModalOpen(true);
  };

  const openEditPayment = (pm: WaPaymentMethod) => {
    setEditingPay({ ...pm });
    setPayModalOpen(true);
  };

  const handleSavePayment = async () => {
    if (!editingPay.nombre.trim()) {
      toast.warning('Ingresa un nombre visible para el medio de pago.');
      return;
    }
    await onSavePaymentMethod(editingPay);
    setPayModalOpen(false);
    toast.success(`Medio de pago "${editingPay.nombre}" guardado.`);
  };

  const applyPreset = (presetKey: string) => {
    const preset = WA_STORE_PRESETS.find(p => p.key === presetKey);
    if (!preset) return;
    setDraft(prev => ({
      ...prev,
      profile: preset.profile,
      capabilities: { ...preset.capabilities },
    }));
    toast.info(`Preset "${preset.label}" cargado. Guarda cambios para aplicar.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <WjgAlertBanner
        tone="info"
        title="Modo $0 activo — Listo para probar hoy sin exponer números reales"
        action={
          <WjgButton variant="save" size="sm" leftIcon={<Save size={15} />} loading={saving} onClick={handleSaveAll}>
            Guardar configuración
          </WjgButton>
        }
      >
        Usa el Simulador integrado o el número de pruebas gratuito de Meta Cloud API. Cuando actives tu línea real (Coexistencia o SIM prepago), solo cambia el selector de proveedor abajo.
      </WjgAlertBanner>

      {/* Perfil y Canal */}
      <WjgCard padding="16px">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Bot size={18} color="var(--brand-cyan)" />
          <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>Perfil de Tienda, Canal y Capacidades</h3>
        </div>

        <div className="responsive-grid-2" style={{ gap: '12px', marginBottom: '12px' }}>
          <WjgTextInput
            label="Nombre comercial"
            value={draft.store_name}
            onChange={v => setDraft(d => ({ ...d, store_name: v }))}
          />
          <div>
            <label className="form-label">Proveedor de canal</label>
            <WjgSelect
              value={draft.channel_provider}
              onChange={v => setDraft(d => ({ ...d, channel_provider: v as WaChannelProvider }))}
              options={[
                { value: 'simulator', label: 'Simulador interno ($0 — pruebas seguras)' },
                { value: 'meta_cloud_api', label: 'Meta WhatsApp Cloud API Oficial (Recomendado)' },
                { value: 'baileys_gateway', label: 'Baileys Gateway actual (menú numerado)' },
              ]}
            />
          </div>
          <div>
            <label className="form-label">Perfil del negocio</label>
            <WjgSelect
              value={draft.profile}
              onChange={v => setDraft(d => ({ ...d, profile: v as WaStoreProfile }))}
              options={[
                { value: 'HIBRIDO', label: 'Híbrido (Catálogo + Cotización 3D)' },
                { value: 'CATALOGO_RETAIL', label: 'Catálogo Retail (Limpieza RR / Abuelo / Juegos)' },
                { value: 'COTIZACION_PERSONALIZADA', label: 'Solo Cotización Personalizada' },
              ]}
            />
          </div>
          <div>
            <label className="form-label">Cargar plantilla de tienda</label>
            <WjgSelect
              value=""
              placeholder="Aplicar preset multi-tienda..."
              onChange={applyPreset}
              options={WA_STORE_PRESETS.map(p => ({ value: p.key, label: p.label, subtitle: p.stack }))}
            />
          </div>
        </div>

        <WjgTextArea
          label="Mensaje de bienvenida"
          value={draft.welcome_message}
          onChange={v => setDraft(d => ({ ...d, welcome_message: v }))}
          rows={2}
          containerStyle={{ marginBottom: '12px' }}
        />

        <div className="responsive-grid-2" style={{ gap: '8px' }}>
          <WjgSwitch
            checked={draft.enabled}
            onChange={checked => setDraft(d => ({ ...d, enabled: checked }))}
            label="Bot automático encendido"
            description="Si lo apagas, todos los chats entran directo a atención manual."
          />
          <WjgSwitch
            checked={draft.capabilities.catalog_retail}
            onChange={checked => setDraft(d => ({ ...d, capabilities: { ...d.capabilities, catalog_retail: checked } }))}
            label="Catálogo con stock real"
            description="Muestra únicamente productos con stock_actual > 0."
          />
          <WjgSwitch
            checked={draft.capabilities.custom_quote}
            onChange={checked => setDraft(d => ({ ...d, capabilities: { ...d.capabilities, custom_quote: checked } }))}
            label="Cotización personalizada 3D"
            description="Calcula rango preliminar con tu tabla de precios sugeridos."
          />
          <WjgSwitch
            checked={draft.capabilities.catalog_web_bridge}
            onChange={checked => setDraft(d => ({ ...d, capabilities: { ...d.capabilities, catalog_web_bridge: checked } }))}
            label="Mini-catálogo web (Opción 7C)"
            description="Comparte link público (?portal=catalogo-wa) para armar carrito."
          />
          <WjgSwitch
            checked={draft.capabilities.product_attributes}
            onChange={checked => setDraft(d => ({ ...d, capabilities: { ...d.capabilities, product_attributes: checked } }))}
            label="Atributos filtrables (Juegos de Mesa)"
            description="Jugadores, edad, duración, idioma, base vs expansión y preventa."
          />
          <WjgSwitch
            checked={draft.capabilities.customer_tiers}
            onChange={checked => setDraft(d => ({ ...d, capabilities: { ...d.capabilities, customer_tiers: checked } }))}
            label="Precios Mayorista / Frecuente (opcional)"
            description="Permite tarifas por tipo de cliente en tiendas futuras."
          />
        </div>
      </WjgCard>

      {/* Llaves y Medios de Pago (CRUD completo) */}
      <WjgCard padding="16px">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CreditCard size={18} color="var(--accent-success)" />
            <div>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>Llaves y Medios de Pago por Tienda</h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Solo los medios activos se envían automáticamente por WhatsApp y se muestran en el mini-catálogo.
              </p>
            </div>
          </div>
          <WjgButton variant="cyan" size="sm" leftIcon={<Plus size={15} />} onClick={openNewPayment}>
            Agregar llave / pago
          </WjgButton>
        </div>

        <div className="responsive-grid-2" style={{ gap: '10px' }}>
          {paymentMethods.map(pm => (
            <div
              key={pm.id}
              style={{
                padding: '12px',
                borderRadius: '10px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text-main)' }}>{pm.nombre}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {pm.titular || 'Titular pendiente'} · {pm.tipo}
                  </div>
                </div>
                <WjgBadge variant={pm.activo ? 'success' : 'neutral'}>
                  {pm.activo ? 'Activo' : 'Inactivo'}
                </WjgBadge>
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--brand-cyan)', wordBreak: 'break-word' }}>
                {pm.identificador || pm.payment_link || 'Sin llave configurada'}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-subtle)' }}>{pm.instrucciones}</div>
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', marginTop: '4px' }}>
                <WjgButton variant="secondary" size="sm" leftIcon={<Edit3 size={13} />} onClick={() => openEditPayment(pm)}>
                  Editar
                </WjgButton>
                <WjgButton variant="danger" size="sm" leftIcon={<Trash2 size={13} />} onClick={() => setDeletePayTarget(pm)}>
                  Eliminar
                </WjgButton>
              </div>
            </div>
          ))}
        </div>
      </WjgCard>

      {/* Domicilio, Handoff y Recordatorios */}
      <div className="responsive-grid-2" style={{ gap: '16px' }}>
        <WjgCard padding="16px">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Truck size={18} color="var(--brand-cyan)" />
            <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800 }}>Domicilio y Recogida</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <WjgSwitch
              checked={draft.delivery_config.enabled}
              onChange={v => setDraft(d => ({ ...d, delivery_config: { ...d.delivery_config, enabled: v } }))}
              label="Habilitar domicilios"
            />
            <WjgSwitch
              checked={draft.delivery_config.allow_pickup}
              onChange={v => setDraft(d => ({ ...d, delivery_config: { ...d.delivery_config, allow_pickup: v } }))}
              label="Permitir recoger en tienda"
            />
            <div className="responsive-grid-2" style={{ gap: '10px' }}>
              <WjgNumberInput
                label="Costo domicilio base (COP)"
                value={draft.delivery_config.default_fee}
                onChange={v => setDraft(d => ({ ...d, delivery_config: { ...d.delivery_config, default_fee: v } }))}
                integer
                min={0}
              />
              <WjgNumberInput
                label="Envío gratis desde (COP)"
                value={draft.delivery_config.free_shipping_min}
                onChange={v => setDraft(d => ({ ...d, delivery_config: { ...d.delivery_config, free_shipping_min: v } }))}
                integer
                min={0}
              />
            </div>
            <WjgTextInput
              label="Dirección / punto de recogida"
              value={draft.delivery_config.pickup_address}
              onChange={v => setDraft(d => ({ ...d, delivery_config: { ...d.delivery_config, pickup_address: v } }))}
            />
          </div>
        </WjgCard>

        <WjgCard padding="16px">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <UserCheck size={18} color="var(--accent-warning)" />
            <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800 }}>Traspaso a Humano (Handoff)</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <WjgTextInput
              label="Responsable de alertas"
              value={draft.handoff_config.notify_operator_name}
              onChange={v => setDraft(d => ({ ...d, handoff_config: { ...d.handoff_config, notify_operator_name: v } }))}
            />
            <WjgTextInput
              label="WhatsApp de la tienda / alertas"
              value={draft.handoff_config.notify_phone}
              onChange={v => setDraft(d => ({ ...d, handoff_config: { ...d.handoff_config, notify_phone: v } }))}
            />
            <WjgNumberInput
              label="Reactivar bot tras inactividad (horas)"
              value={draft.handoff_config.auto_resume_hours}
              onChange={v => setDraft(d => ({ ...d, handoff_config: { ...d.handoff_config, auto_resume_hours: v } }))}
              integer
              min={1}
            />
          </div>
        </WjgCard>
      </div>

      {/* Recordatorios e IA Gratuita */}
      <div className="responsive-grid-2" style={{ gap: '16px' }}>
        <WjgCard padding="16px">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={18} color="var(--accent-purple)" />
              <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800 }}>2 Recordatorios y Vencimiento</h3>
            </div>
            <WjgButton variant="secondary" size="sm" onClick={onRunFollowupsNow}>
              Evaluar ahora
            </WjgButton>
          </div>
          <div className="responsive-grid-3" style={{ gap: '8px', marginBottom: '10px' }}>
            <WjgNumberInput
              label="Recordat. 1 (h)"
              value={draft.followup_config.reminder_1_hours}
              onChange={v => setDraft(d => ({ ...d, followup_config: { ...d.followup_config, reminder_1_hours: v } }))}
              min={1}
              integer
            />
            <WjgNumberInput
              label="Recordat. 2 (h)"
              value={draft.followup_config.reminder_2_hours}
              onChange={v => setDraft(d => ({ ...d, followup_config: { ...d.followup_config, reminder_2_hours: v } }))}
              min={2}
              integer
            />
            <WjgNumberInput
              label="Vence en (h)"
              value={draft.followup_config.expiry_hours}
              onChange={v => setDraft(d => ({ ...d, followup_config: { ...d.followup_config, expiry_hours: v } }))}
              min={3}
              integer
            />
          </div>
          <WjgTextArea
            label="Texto recordatorio 1 ({{nombre}}, {{codigo}})"
            value={draft.followup_config.reminder_1_template}
            onChange={v => setDraft(d => ({ ...d, followup_config: { ...d.followup_config, reminder_1_template: v } }))}
            rows={2}
            containerStyle={{ marginBottom: '8px' }}
          />
          <WjgTextArea
            label="Texto recordatorio 2"
            value={draft.followup_config.reminder_2_template}
            onChange={v => setDraft(d => ({ ...d, followup_config: { ...d.followup_config, reminder_2_template: v } }))}
            rows={2}
          />
        </WjgCard>

        <WjgCard padding="16px">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Sparkles size={18} color="var(--brand-cyan)" />
            <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800 }}>IA Gratuita (Gemini Free Tier)</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <WjgSwitch
              checked={draft.ai_config.enabled}
              onChange={v => setDraft(d => ({
                ...d,
                ai_config: { ...d.ai_config, enabled: v, provider: v ? 'gemini_free' : 'disabled' },
              }))}
              label="Usar Gemini Free Tier como respaldo"
              description="Los menús, catálogo, precios y llaves usan 0 tokens."
            />
            <WjgSwitch
              checked={draft.ai_config.parse_receipts}
              onChange={v => setDraft(d => ({ ...d, ai_config: { ...d.ai_config, parse_receipts: v } }))}
              label="Pre-leer comprobantes con IA (si hay cuota)"
              description="Si falla o se agota la cuota, siempre se guarda la foto para validación manual."
            />
            <WjgTextInput
              label="Modelo Gemini"
              value={draft.ai_config.model}
              onChange={v => setDraft(d => ({ ...d, ai_config: { ...d.ai_config, model: v } }))}
              hint="Recomendado gratuito: gemini-2.5-flash-lite"
            />
            <WjgTextInput
              label="API Key local de pruebas (solo este navegador)"
              type="password"
              value={geminiKey}
              onChange={setGeminiKey}
              placeholder="Opcional — en producción vive en Supabase Secrets"
            />
          </div>
        </WjgCard>
      </div>

      {/* Meta Cloud API Fields */}
      <WjgCard padding="16px">
        <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: '10px' }}>
          Credenciales públicas de conexión Meta Cloud API (cuando migres el número real)
        </div>
        <div className="responsive-grid-2" style={{ gap: '10px' }}>
          <WjgTextInput
            label="Phone Number ID"
            value={draft.meta_config.phone_number_id}
            onChange={v => setDraft(d => ({ ...d, meta_config: { ...d.meta_config, phone_number_id: v } }))}
            placeholder="Ej: 123456789012345"
          />
          <WjgTextInput
            label="WhatsApp Business Account ID"
            value={draft.meta_config.business_account_id}
            onChange={v => setDraft(d => ({ ...d, meta_config: { ...d.meta_config, business_account_id: v } }))}
          />
          <WjgTextInput
            label="Verify Token del Webhook"
            value={draft.meta_config.verify_token}
            onChange={v => setDraft(d => ({ ...d, meta_config: { ...d.meta_config, verify_token: v } }))}
            placeholder="Texto secreto elegido por ti"
          />
          <WjgTextInput
            label="URL Webhook Supabase Edge Function"
            value={draft.meta_config.webhook_url}
            onChange={v => setDraft(d => ({ ...d, meta_config: { ...d.meta_config, webhook_url: v } }))}
            placeholder="https://<project>.supabase.co/functions/v1/wa-commerce-webhook"
          />
        </div>
      </WjgCard>

      {/* Roadmap de Prioridades */}
      <WjgCard padding="16px">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Rocket size={18} color="var(--brand-cyan)" />
          <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800 }}>Roadmap y Prioridades de Escalamiento ($0 → Crecimiento)</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {WA_ROADMAP_ITEMS.map(item => (
            <div
              key={item.id}
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: '1 1 260px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-main)' }}>{item.titulo}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>{item.detalle}</div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <WjgBadge variant={item.estado === 'listo' ? 'success' : item.estado === 'planificado' ? 'cyan' : 'neutral'}>
                  {item.fase}
                </WjgBadge>
                <WjgBadge variant={item.prioridad === 'alta' ? 'warning' : 'neutral'}>
                  {item.costo_estimado}
                </WjgBadge>
              </div>
            </div>
          ))}
        </div>
      </WjgCard>

      {/* Modal Crear/Editar Medio de Pago */}
      <WjgModal
        isOpen={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title={editingPay.nombre ? `Editar ${editingPay.nombre}` : 'Nuevo medio o llave de pago'}
        subtitle="Visible en el bot y en el mini-catálogo web si está activo"
        footer={
          <>
            <WjgButton variant="secondary" size="sm" onClick={() => setPayModalOpen(false)}>
              Cancelar
            </WjgButton>
            <WjgButton variant="save" size="sm" onClick={handleSavePayment}>
              Guardar medio de pago
            </WjgButton>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="responsive-grid-2" style={{ gap: '10px' }}>
            <div>
              <label className="form-label">Tipo</label>
              <WjgSelect
                value={editingPay.tipo}
                onChange={v => setEditingPay(p => ({ ...p, tipo: v as WaPaymentMethodType }))}
                options={PAYMENT_TYPE_OPTIONS}
              />
            </div>
            <WjgTextInput
              label="Nombre visible"
              value={editingPay.nombre}
              onChange={v => setEditingPay(p => ({ ...p, nombre: v }))}
              placeholder="Ej: Llave Bre-B Tienda"
            />
          </div>
          <div className="responsive-grid-2" style={{ gap: '10px' }}>
            <WjgTextInput
              label="Titular"
              value={editingPay.titular}
              onChange={v => setEditingPay(p => ({ ...p, titular: v }))}
            />
            <WjgTextInput
              label="Llave / Número de cuenta / Celular"
              value={editingPay.identificador}
              onChange={v => setEditingPay(p => ({ ...p, identificador: v }))}
            />
          </div>
          <WjgTextInput
            label="Link de pago opcional (Wompi / Bold / MP)"
            value={editingPay.payment_link}
            onChange={v => setEditingPay(p => ({ ...p, payment_link: v }))}
          />
          <WjgTextInput
            label="URL de imagen QR opcional"
            value={editingPay.qr_image_url}
            onChange={v => setEditingPay(p => ({ ...p, qr_image_url: v }))}
          />
          <WjgTextArea
            label="Instrucciones para el cliente"
            value={editingPay.instrucciones}
            onChange={v => setEditingPay(p => ({ ...p, instrucciones: v }))}
            rows={2}
          />
          <div className="responsive-grid-2" style={{ gap: '8px' }}>
            <WjgSwitch
              checked={editingPay.activo}
              onChange={v => setEditingPay(p => ({ ...p, activo: v }))}
              label="Activo en WhatsApp"
            />
            <WjgSwitch
              checked={editingPay.aplica_anticipo}
              onChange={v => setEditingPay(p => ({ ...p, aplica_anticipo: v }))}
              label="Aplica para anticipo 50%"
            />
          </div>
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={Boolean(deletePayTarget)}
        onClose={() => setDeletePayTarget(null)}
        title="Eliminar medio de pago"
        message={`¿Seguro que deseas eliminar "${deletePayTarget?.nombre || ''}"? Ya no se enviará por WhatsApp.`}
        confirmText="Eliminar"
        onConfirm={async () => {
          if (deletePayTarget) {
            await onDeletePaymentMethod(deletePayTarget.id);
            toast.success('Medio de pago eliminado.');
          }
        }}
      />
    </div>
  );
};
