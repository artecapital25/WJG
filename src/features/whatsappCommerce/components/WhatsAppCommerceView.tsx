import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Inbox,
  MessageSquare,
  RefreshCw,
  Settings,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgSectionHeader,
  WjgStatCard,
  WjgTabs,
  toast,
} from '../../../components/ui';
import type {
  Cliente,
  ConfiguracionTaller,
  OrdenTrabajo,
  PiezaCotizada,
  ProductoStock,
  TabType,
  TarifaTamano,
  TarifarioCategoria,
  VentaExpress,
} from '../../../types';
import { WaCommerceStorage } from '../services/waCommerceStorage';
import { WaCommerceSyncService, makeWaUuid } from '../services/waCommerceSyncService';
import { mapProductosStockToWaCatalog } from '../engine/catalogEngine';
import { processIncomingCustomerMessage } from '../engine/conversationEngine';
import { evaluateDueFollowups } from '../engine/followupScheduler';
import { parseReceiptWithAi } from '../engine/aiAssistantService';
import type {
  WaBotConfig,
  WaConversation,
  WaFollowupItem,
  WaMessage,
  WaPaymentMethod,
  WaRequest,
  WaRequestStatus,
} from '../types/waCommerce.types';
import { WaRequestsInbox } from './WaRequestsInbox';
import { WaLiveInbox } from './WaLiveInbox';
import { WaConfigPanel } from './WaConfigPanel';

export interface WhatsAppCommerceViewProps {
  productosStock: ProductoStock[];
  tarifasTamanos: TarifaTamano[];
  tarifarioCategorias: TarifarioCategoria[];
  ordenes: OrdenTrabajo[];
  clientes: Cliente[];
  tallerConfig: ConfiguracionTaller;
  activeOperator: string;
  onAgregarPieza: (pieza: PiezaCotizada) => void;
  onGuardarVentaExpress: (venta: VentaExpress) => Promise<void>;
  onNavigateTab: (tab: TabType) => void;
}

type WaSubTab = 'bandeja' | 'inbox' | 'config';

export const WhatsAppCommerceView: React.FC<WhatsAppCommerceViewProps> = ({
  productosStock,
  tarifasTamanos,
  tarifarioCategorias,
  ordenes,
  activeOperator,
  onAgregarPieza,
  onGuardarVentaExpress,
  onNavigateTab,
}) => {
  const [subTab, setSubTab] = useState<WaSubTab>('bandeja');
  const [loading, setLoading] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState(true);
  const [cloudNotice, setCloudNotice] = useState<string>('');

  const [config, setConfig] = useState<WaBotConfig>(() => WaCommerceStorage.getConfig());
  const [localGeminiKey, setLocalGeminiKey] = useState<string>(() => WaCommerceStorage.getLocalGeminiApiKey());
  const [paymentMethods, setPaymentMethods] = useState<WaPaymentMethod[]>(() => WaCommerceStorage.getPaymentMethods());
  const [conversations, setConversations] = useState<WaConversation[]>(() => WaCommerceStorage.getConversations());
  const [messages, setMessages] = useState<WaMessage[]>(() => WaCommerceStorage.getMessages());
  const [requests, setRequests] = useState<WaRequest[]>(() => WaCommerceStorage.getRequests());
  const [followups, setFollowups] = useState<WaFollowupItem[]>(() => WaCommerceStorage.getFollowups());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const catalogItems = useMemo(
    () => mapProductosStockToWaCatalog(productosStock),
    [productosStock]
  );

  const webCatalogUrl = useMemo(() => {
    if (typeof window === 'undefined') return '?portal=catalogo-wa';
    return `${window.location.origin}/?portal=catalogo-wa`;
  }, []);

  const syncAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const bundle = await WaCommerceSyncService.loadAll();
      setConfig(bundle.config);
      setPaymentMethods(bundle.paymentMethods);
      setConversations(bundle.conversations);
      setMessages(bundle.messages);
      setRequests(bundle.requests);
      setFollowups(bundle.followups);
      setCloudAvailable(bundle.cloudAvailable);
      setCloudNotice(bundle.cloudError || '');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void syncAll(false);
    const unsub = WaCommerceSyncService.subscribeRealtime(() => {
      void syncAll(true);
    });
    return unsub;
  }, [syncAll]);

  const stats = useMemo(() => {
    const nuevas = requests.filter(r => r.estado === 'NUEVA' || r.estado === 'EN_REVISION').length;
    const porValidar = requests.filter(r => r.estado === 'PAGO_POR_VERIFICAR').length;
    const enHumano = conversations.filter(c => c.control_mode === 'HUMANO').length;
    const recPend = followups.filter(f => f.status === 'PENDING').length;
    return { nuevas, porValidar, enHumano, recPend };
  }, [requests, conversations, followups]);

  const handleSaveConfig = async (next: WaBotConfig) => {
    setConfig(next);
    const res = await WaCommerceSyncService.saveConfig(next);
    if (!res.ok) toast.warning(`Guardado localmente; aviso Supabase: ${res.error}`);
  };

  const handleSavePaymentMethod = async (method: WaPaymentMethod) => {
    const res = await WaCommerceSyncService.savePaymentMethod(method);
    setPaymentMethods(WaCommerceStorage.getPaymentMethods());
    if (!res.ok) toast.warning(`Guardado localmente; aviso Supabase: ${res.error}`);
  };

  const handleDeletePaymentMethod = async (id: string) => {
    await WaCommerceSyncService.deletePaymentMethod(id);
    setPaymentMethods(WaCommerceStorage.getPaymentMethods());
  };

  const handleCreateSimulatedConversation = async (name: string, phone: string) => {
    const existing = conversations.find(c => c.phone === phone);
    if (existing) {
      setActiveConversationId(existing.id);
      return;
    }
    const nowIso = new Date().toISOString();
    const conv: WaConversation = {
      id: makeWaUuid(),
      phone,
      customer_name: name,
      customer_tier: 'DETAL',
      control_mode: 'BOT',
      current_step: 'MENU_PRINCIPAL',
      context_json: {},
      assigned_to: config.handoff_config.notify_operator_name || 'Germán',
      handoff_reason: '',
      unread_count: 0,
      last_message_preview: 'Conversación creada en simulador',
      last_message_at: nowIso,
      created_at: nowIso,
    };
    setConversations(prev => [conv, ...prev]);
    setActiveConversationId(conv.id);
    await WaCommerceSyncService.saveConversation(conv);
  };

  const handleSimulateCustomerMessage = async (payload: {
    conversationId: string;
    text: string;
    buttonId?: string;
    file?: File;
    mediaKind?: 'reference' | 'receipt';
  }) => {
    const conv = conversations.find(c => c.id === payload.conversationId);
    if (!conv) return;

    let mediaUrl: string | undefined;
    let receiptAi: WaRequest['comprobante_ai_json'] | undefined;
    if (payload.file) {
      const activeCode = conv.context_json?.active_request_code || 'SIM';
      const uploaded = await WaCommerceSyncService.uploadReceiptImage(payload.file, activeCode);
      mediaUrl = uploaded.url;
      if (payload.mediaKind === 'receipt') {
        receiptAi = await parseReceiptWithAi(
          { imageBase64: uploaded.url.startsWith('data:') ? uploaded.url : undefined, mimeType: payload.file.type },
          config.ai_config,
          localGeminiKey
        );
      }
    }

    const out = processIncomingCustomerMessage({
      conversation: conv,
      text: payload.text,
      buttonId: payload.buttonId,
      mediaUrl,
      mediaKind: payload.mediaKind,
      config,
      catalogItems,
      tarifasTamanos,
      tarifarioCategorias,
      paymentMethods,
      ordenes,
      requests,
      followups,
      webCatalogUrl,
    });

    if (out.updatedRequest && receiptAi) {
      out.updatedRequest = { ...out.updatedRequest, comprobante_ai_json: receiptAi };
    }

    setConversations(prev => prev.map(c => (c.id === out.conversation.id ? out.conversation : c)));
    setMessages(prev => [...prev, out.inboundMessage, ...out.outboundMessages]);
    setFollowups(out.followups);

    if (out.createdRequest) {
      setRequests(prev => [out.createdRequest!, ...prev]);
      await WaCommerceSyncService.saveRequest(out.createdRequest);
      toast.success(`Solicitud ${out.createdRequest.code} creada en la Bandeja.`);
    }
    if (out.updatedRequest) {
      setRequests(prev => prev.map(r => (r.id === out.updatedRequest!.id ? out.updatedRequest! : r)));
      await WaCommerceSyncService.saveRequest(out.updatedRequest);
      toast.info(`Solicitud ${out.updatedRequest.code} actualizada a ${out.updatedRequest.estado}.`);
    }

    await WaCommerceSyncService.saveConversation(out.conversation);
    await WaCommerceSyncService.saveMessage(out.inboundMessage);
    for (const m of out.outboundMessages) {
      await WaCommerceSyncService.saveMessage(m);
    }
    await WaCommerceSyncService.saveFollowups(out.followups);
  };

  const handleSendStaffMessage = async (conversationId: string, text: string) => {
    const conv = conversations.find(c => c.id === conversationId);
    if (!conv) return;
    const nowIso = new Date().toISOString();
    const staffMsg: WaMessage = {
      id: makeWaUuid(),
      conversation_id: conversationId,
      direction: 'outbound',
      sender_type: 'staff',
      sender_name: activeOperator,
      message_type: 'text',
      body: text,
      created_at: nowIso,
    };
    const nextConv: WaConversation = {
      ...conv,
      control_mode: 'HUMANO',
      handoff_reason: conv.handoff_reason || `Atendido por ${activeOperator}`,
      handoff_at: nowIso,
      assigned_to: activeOperator,
      unread_count: 0,
      last_message_preview: text.slice(0, 120),
      last_message_at: nowIso,
    };
    setConversations(prev => prev.map(c => (c.id === conversationId ? nextConv : c)));
    setMessages(prev => [...prev, staffMsg]);
    await WaCommerceSyncService.saveConversation(nextConv);
    await WaCommerceSyncService.saveMessage(staffMsg);
  };

  const handleToggleControlMode = async (conv: WaConversation, mode: 'BOT' | 'HUMANO') => {
    const nowIso = new Date().toISOString();
    const nextConv: WaConversation = {
      ...conv,
      control_mode: mode,
      handoff_at: mode === 'HUMANO' ? nowIso : null,
      handoff_reason: mode === 'HUMANO' ? `Tomado manualmente por ${activeOperator}` : '',
      current_step: mode === 'BOT' ? 'MENU_PRINCIPAL' : conv.current_step,
      assigned_to: mode === 'HUMANO' ? activeOperator : conv.assigned_to,
    };
    setConversations(prev => prev.map(c => (c.id === conv.id ? nextConv : c)));
    await WaCommerceSyncService.saveConversation(nextConv);
    toast.info(mode === 'HUMANO' ? 'Bot pausado: tienes el control del chat.' : 'Conversación devuelta al bot.');
  };

  const handleDeleteConversation = async (id: string) => {
    setConversations(prev => prev.filter(c => c.id !== id));
    setMessages(prev => prev.filter(m => m.conversation_id !== id));
    setFollowups(prev => prev.filter(f => f.conversation_id !== id));
    if (activeConversationId === id) setActiveConversationId(null);
    await WaCommerceSyncService.deleteConversation(id);
  };

  const handleOpenInCotizador = async (req: WaRequest) => {
    const specs = req.custom_specs_json || {};
    const alturaMm = Number(specs.altura_cm || 12) * 10;
    const qty = Math.max(1, Number(specs.cantidad || 1));
    const unitEstimate = qty > 0 ? Math.round((req.total_estimado || req.rango_min || 50000) / qty) : 50000;

    const draftPiece: PiezaCotizada = {
      id: makeWaUuid(),
      nombre_item: `[${req.code}] ${specs.descripcion_referencia || 'Figura 3D WhatsApp'}`.slice(0, 90),
      cantidad: qty,
      alto_mm: alturaMm,
      ancho_mm: Math.round(alturaMm * 0.55),
      profundidad_mm: Math.round(alturaMm * 0.55),
      volumen_cm3: 0,
      peso_estimado_g: 0,
      resina_id: '',
      resina_nombre: specs.tecnologia === 'FDM_FILAMENTO' ? 'Filamento FDM' : 'Resina UV',
      maquina_id: '',
      maquina_nombre: 'Por asignar en Cotizador',
      tiempo_impresion_min: 0,
      tiempo_desarrollo_min: specs.tiene_stl ? 0 : 30,
      tiempo_armado_min: 15,
      tiempo_pintura_min: specs.acabado === 'CRUDO' ? 0 : 60,
      costo_energia: 0,
      costo_resina: 0,
      costo_curado: 0,
      costo_insumos: 0,
      costo_mano_obra: 0,
      costo_modelo_comprado: 0,
      costo_base_produccion: 0,
      margen_ganancia: 0,
      precio_unitario: unitEstimate,
      precio_total: unitEstimate * qty,
      tiempo_entrega: specs.tiempo_estimado || '5 a 7 días hábiles',
      descripcion_tecnica: `Solicitud WhatsApp ${req.code} — Cliente: ${req.customer_name} (${req.phone}). Ciudad: ${req.barrio_ciudad || 'N/A'}.`,
      imagen_url: specs.referencia_imagen_url,
      va_pintado: specs.acabado !== 'CRUDO',
      datos_pendientes: true,
      notas_pendientes: 'Revisar dimensiones exactas, soportes y archivo STL antes de enviar cotización formal.',
      tecnologia: specs.tecnologia === 'FDM_FILAMENTO' ? 'FDM_FILAMENTO' : 'SLA_RESINA',
    };

    onAgregarPieza(draftPiece);
    const updated: WaRequest = { ...req, estado: 'EN_REVISION' };
    setRequests(prev => prev.map(r => (r.id === req.id ? updated : r)));
    await WaCommerceSyncService.saveRequest(updated);
    toast.success(`Pieza ${req.code} enviada al Cotizador 3D.`);
    onNavigateTab('cotizador');
  };

  const handleConvertToPos = async (
    req: WaRequest,
    payment: { monto: number; metodo: string; referencia: string; notas: string }
  ) => {
    const total = Math.max(0, Number(req.total_estimado || payment.monto || 0));
    const abono = Math.max(0, Number(payment.monto || 0));
    const saldo = Math.max(0, total - abono);
    const estadoPago = saldo === 0 && total > 0 ? 'Pagado Total' : abono > 0 ? 'Abono Parcial' : 'Pendiente';

    const itemsSummary =
      req.items_json.length > 0
        ? req.items_json.map(i => `${i.cantidad}x ${i.nombre}`).join(', ')
        : req.custom_specs_json?.descripcion_referencia || `Solicitud ${req.code}`;

    const venta: VentaExpress = {
      id: makeWaUuid(),
      numero_venta: `POS-WA-${req.code.slice(-6)}`,
      nombre_producto: itemsSummary.slice(0, 120),
      cliente_nombre: req.customer_name,
      cliente_telefono: req.phone,
      total,
      abono,
      saldo_pendiente: saldo,
      estado_pago: estadoPago,
      fecha_venta: new Date().toISOString().slice(0, 10),
      metodo_pago: payment.metodo,
      referencia_pago: payment.referencia,
      comprobante_url: req.comprobante_url || undefined,
      notas: `${payment.notas}${req.direccion_entrega ? ` | Entrega: ${req.direccion_entrega}` : ''}`,
      creado_por: activeOperator,
      descontar_stock: false,
      requiere_ot: req.tipo === 'COTIZACION_PRELIMINAR',
      items: req.items_json.map(i => ({
        id: makeWaUuid(),
        nombre_producto: i.nombre,
        producto_stock_id: i.product_id,
        cantidad: i.cantidad,
        precio_unitario: i.precio_unitario,
        subtotal: i.subtotal,
        estado_entrega: 'no_entregado',
        cantidad_entregada: 0,
        cantidad_pendiente_produccion: i.cantidad,
        requiere_ot: false,
      })),
    };

    await onGuardarVentaExpress(venta);
    const updated: WaRequest = {
      ...req,
      estado: 'APROBADA_POS',
      venta_pos_id: venta.numero_venta,
    };
    setRequests(prev => prev.map(r => (r.id === req.id ? updated : r)));
    await WaCommerceSyncService.saveRequest(updated);
    toast.success(`Venta ${venta.numero_venta} registrada en POS Express desde ${req.code}.`);
  };

  const handleUpdateRequestStatus = async (req: WaRequest, status: WaRequestStatus) => {
    const updated: WaRequest = { ...req, estado: status };
    setRequests(prev => prev.map(r => (r.id === req.id ? updated : r)));
    await WaCommerceSyncService.saveRequest(updated);
  };

  const handleDeleteRequest = async (id: string) => {
    setRequests(prev => prev.filter(r => r.id !== id));
    setFollowups(prev => prev.filter(f => f.request_id !== id));
    await WaCommerceSyncService.deleteRequest(id);
  };

  const handleRunFollowupsNow = async () => {
    const evalRes = evaluateDueFollowups(followups, requests, config.followup_config);
    setFollowups(evalRes.updatedFollowups);
    await WaCommerceSyncService.saveFollowups(evalRes.updatedFollowups);

    for (const rem of evalRes.remindersToSend) {
      const msg: WaMessage = {
        id: makeWaUuid(),
        conversation_id: rem.followup.conversation_id,
        direction: 'outbound',
        sender_type: 'bot',
        sender_name: `${config.store_name} (Recordatorio)`,
        message_type: 'text',
        body: rem.messageText,
        created_at: new Date().toISOString(),
      };
      setMessages(prev => [...prev, msg]);
      await WaCommerceSyncService.saveMessage(msg);
    }

    if (evalRes.expiredRequestIds.length > 0) {
      const expiredSet = new Set(evalRes.expiredRequestIds);
      const nextReqs = requests.map(r => (expiredSet.has(r.id) ? { ...r, estado: 'VENCIDA' as const } : r));
      setRequests(nextReqs);
      for (const req of nextReqs.filter(r => expiredSet.has(r.id))) {
        await WaCommerceSyncService.saveRequest(req);
      }
    }

    toast.info(
      `Recordatorios enviados: ${evalRes.remindersToSend.length} · Solicitudes vencidas: ${evalRes.expiredRequestIds.length}`
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <WjgSectionHeader
        title="WhatsApp Comercial (Multi-Tienda)"
        subtitle="Cotizaciones preliminares 3D, catálogo con stock real, inbox en vivo con handoff humano y llaves de pago configurables."
        icon={<MessageSquare size={22} color="var(--brand-cyan)" />}
        actions={
          <>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<ExternalLink size={14} />}
              onClick={() => window.open(webCatalogUrl, '_blank', 'noopener,noreferrer')}
            >
              Abrir Mini-Catálogo
            </WjgButton>
            <WjgButton
              variant="cyan"
              size="sm"
              loading={loading}
              leftIcon={<RefreshCw size={14} />}
              onClick={() => syncAll(false)}
            >
              Sincronizar
            </WjgButton>
          </>
        }
      />

      {!cloudAvailable && cloudNotice && (
        <WjgAlertBanner tone="warning" title="Modo caché local">
          {cloudNotice}
        </WjgAlertBanner>
      )}

      <div className="responsive-grid-4" style={{ gap: '10px' }}>
        <WjgStatCard label="Solicitudes Nuevas" value={stats.nuevas} icon={<Inbox size={18} />} accentColor="var(--brand-cyan)" />
        <WjgStatCard label="Por Validar Pago" value={stats.porValidar} icon={<ShieldAlert size={18} />} accentColor="var(--accent-danger)" />
        <WjgStatCard label="En Atención Humana" value={stats.enHumano} icon={<UserCheck size={18} />} accentColor="var(--accent-warning)" />
        <WjgStatCard label="Recordatorios Cola" value={stats.recPend} icon={<Clock size={18} />} accentColor="var(--accent-purple)" />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <WjgBadge variant={config.channel_provider === 'meta_cloud_api' ? 'success' : 'cyan'}>
          Canal: {config.channel_provider === 'meta_cloud_api' ? 'Meta Cloud API' : config.channel_provider === 'baileys_gateway' ? 'Baileys Gateway' : 'Simulador ($0)'}
        </WjgBadge>
        <WjgBadge variant="info">Stock disponible: {catalogItems.length} refs</WjgBadge>
        <WjgBadge variant={config.ai_config.enabled ? 'purple' : 'neutral'}>
          IA: {config.ai_config.enabled ? 'Gemini Free Tier' : 'Solo reglas (0 tokens)'}
        </WjgBadge>
      </div>

      <WjgTabs
        activeId={subTab}
        onChange={setSubTab}
        tabs={[
          { id: 'bandeja', label: 'Bandeja Comercial', icon: <Inbox size={15} />, badge: stats.nuevas + stats.porValidar },
          { id: 'inbox', label: 'Inbox en Vivo + Simulador', icon: <MessageSquare size={15} />, badge: stats.enHumano },
          { id: 'config', label: 'Configuración & Llaves', icon: <Settings size={15} /> },
        ]}
      />

      {subTab === 'bandeja' && (
        <WaRequestsInbox
          requests={requests}
          paymentMethods={paymentMethods}
          onOpenInCotizador={handleOpenInCotizador}
          onSendMessageToConversation={async (req, text) => {
            if (req.conversation_id) {
              await handleSendStaffMessage(req.conversation_id, text);
            }
          }}
          onOpenChat={convId => {
            setActiveConversationId(convId);
            setSubTab('inbox');
          }}
          onConvertToPos={handleConvertToPos}
          onUpdateRequestStatus={handleUpdateRequestStatus}
          onDeleteRequest={handleDeleteRequest}
        />
      )}

      {subTab === 'inbox' && (
        <WaLiveInbox
          conversations={conversations}
          messages={messages}
          activeConversationId={activeConversationId}
          activeOperator={activeOperator}
          onSelectConversation={setActiveConversationId}
          onCreateSimulatedConversation={handleCreateSimulatedConversation}
          onSimulateCustomerMessage={handleSimulateCustomerMessage}
          onSendStaffMessage={handleSendStaffMessage}
          onToggleControlMode={handleToggleControlMode}
          onDeleteConversation={handleDeleteConversation}
        />
      )}

      {subTab === 'config' && (
        <WaConfigPanel
          config={config}
          paymentMethods={paymentMethods}
          localGeminiKey={localGeminiKey}
          onSaveConfig={handleSaveConfig}
          onSaveLocalGeminiKey={key => {
            setLocalGeminiKey(key);
            WaCommerceStorage.saveLocalGeminiApiKey(key);
          }}
          onSavePaymentMethod={handleSavePaymentMethod}
          onDeletePaymentMethod={handleDeletePaymentMethod}
          onRunFollowupsNow={handleRunFollowupsNow}
        />
      )}
    </div>
  );
};
