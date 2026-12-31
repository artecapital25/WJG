import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  MessageSquare,
  Send,
  ShoppingCart,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgEmptyState,
  WjgLinkButton,
  WjgModal,
  WjgNumberInput,
  WjgSearchInput,
  WjgSelect,
  WjgTextArea,
  WjgTextInput,
  toast,
} from '../../../components/ui';
import type { WaPaymentMethod, WaRequest, WaRequestStatus } from '../types/waCommerce.types';
import { formatPaymentMethodsMessage } from '../engine/conversationEngine';

export interface WaRequestsInboxProps {
  requests: WaRequest[];
  paymentMethods: WaPaymentMethod[];
  onOpenInCotizador: (req: WaRequest) => void;
  onSendMessageToConversation: (req: WaRequest, text: string) => Promise<void>;
  onOpenChat: (conversationId: string) => void;
  onConvertToPos: (
    req: WaRequest,
    payment: { monto: number; metodo: string; referencia: string; notas: string }
  ) => Promise<void>;
  onUpdateRequestStatus: (req: WaRequest, status: WaRequestStatus) => Promise<void>;
  onDeleteRequest: (id: string) => Promise<void>;
}

const STATUS_BADGE: Record<WaRequestStatus, { label: string; variant: 'neutral' | 'info' | 'cyan' | 'success' | 'warning' | 'danger' | 'purple' }> = {
  NUEVA: { label: 'Nueva', variant: 'cyan' },
  EN_REVISION: { label: 'En revisión', variant: 'purple' },
  COTIZADA: { label: 'Cotizada', variant: 'info' },
  PENDIENTE_PAGO: { label: 'Pendiente pago', variant: 'warning' },
  PAGO_POR_VERIFICAR: { label: 'Validar comprobante', variant: 'danger' },
  APROBADA_POS: { label: 'Aprobada / POS', variant: 'success' },
  VENCIDA: { label: 'Vencida', variant: 'neutral' },
  CANCELADA: { label: 'Cancelada', variant: 'neutral' },
};

export const WaRequestsInbox: React.FC<WaRequestsInboxProps> = ({
  requests,
  paymentMethods,
  onOpenInCotizador,
  onSendMessageToConversation,
  onOpenChat,
  onConvertToPos,
  onUpdateRequestStatus,
  onDeleteRequest,
}) => {
  const [filter, setFilter] = useState<string>('ALL');
  const [query, setQuery] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<WaRequest | null>(null);
  const [proofPreview, setProofPreview] = useState<WaRequest | null>(null);

  const [sendModalReq, setSendModalReq] = useState<WaRequest | null>(null);
  const [sendText, setSendText] = useState<string>('');

  const [posModalReq, setPosModalReq] = useState<WaRequest | null>(null);
  const [posMonto, setPosMonto] = useState<number>(0);
  const [posMetodo, setPosMetodo] = useState<string>('Nequi');
  const [posRef, setPosRef] = useState<string>('');
  const [posNotas, setPosNotas] = useState<string>('');
  const [posBusy, setPosBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter(r => {
      if (filter === 'PRELIMINAR_3D' && r.tipo !== 'COTIZACION_PRELIMINAR') return false;
      if (filter === 'CATALOGO' && r.tipo === 'COTIZACION_PRELIMINAR') return false;
      if (filter === 'VERIFY' && r.estado !== 'PAGO_POR_VERIFICAR') return false;
      if (filter === 'CLOSED' && !['APROBADA_POS', 'VENCIDA', 'CANCELADA'].includes(r.estado)) return false;
      if (q) {
        const hay = `${r.code} ${r.customer_name} ${r.phone} ${r.custom_specs_json?.descripcion_referencia || ''} ${r.items_json.map(i => i.nombre).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, filter, query]);

  const openSendQuoteModal = (req: WaRequest) => {
    const paymentBlock = formatPaymentMethodsMessage(paymentMethods);
    const amountLine =
      req.total_estimado > 0
        ? `Valor confirmado: *$${req.total_estimado.toLocaleString('es-CO')} COP*`
        : req.rango_max > 0
        ? `Rango preliminar: $${req.rango_min.toLocaleString('es-CO')} – $${req.rango_max.toLocaleString('es-CO')} COP`
        : '';
    setSendText(
      [
        `Hola ${req.customer_name}, ya revisamos tu solicitud *${req.code}*.`,
        amountLine,
        '',
        'Si deseas aprobar y reservar tu pedido:',
        paymentBlock,
      ]
        .filter(Boolean)
        .join('\n')
    );
    setSendModalReq(req);
  };

  const openPosModal = (req: WaRequest) => {
    setPosModalReq(req);
    setPosMonto(req.comprobante_ai_json?.monto_detectado || req.total_estimado || 0);
    setPosMetodo(req.comprobante_ai_json?.metodo_detectado || 'Nequi');
    setPosRef(req.comprobante_ai_json?.referencia || req.code);
    setPosNotas(`Validado desde Bandeja WhatsApp (${req.code})`);
  };

  const fmt = (n: number) => `$${Number(n || 0).toLocaleString('es-CO')} COP`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="responsive-grid-2" style={{ gap: '10px', alignItems: 'end' }}>
        <WjgSearchInput
          value={query}
          onChange={setQuery}
          placeholder="Buscar por código, cliente, teléfono o producto..."
        />
        <div>
          <label className="form-label">Filtrar bandeja</label>
          <WjgSelect
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: `Todas (${requests.length})` },
              { value: 'VERIFY', label: 'Por validar comprobante' },
              { value: 'PRELIMINAR_3D', label: 'Cotizaciones preliminares 3D' },
              { value: 'CATALOGO', label: 'Pedidos / Cotizaciones catálogo' },
              { value: 'CLOSED', label: 'Aprobadas, vencidas o canceladas' },
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <WjgEmptyState
          icon={<MessageSquare size={28} />}
          title="No hay solicitudes en esta vista"
          description="Prueba el Simulador de Cliente en la pestaña 'Inbox en Vivo' o comparte el Mini-Catálogo Web para recibir solicitudes reales."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filtered.map(req => {
            const st = STATUS_BADGE[req.estado] || STATUS_BADGE.NUEVA;
            const is3D = req.tipo === 'COTIZACION_PRELIMINAR';
            return (
              <WjgCard key={req.id} padding="14px 16px">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 900, fontFamily: 'var(--font-display)', fontSize: '0.96rem', color: 'var(--brand-cyan)' }}>
                        {req.code}
                      </span>
                      <WjgBadge variant={st.variant}>{st.label}</WjgBadge>
                      <WjgBadge variant={is3D ? 'purple' : 'info'}>
                        {is3D ? '3D Preliminar' : req.tipo === 'COTIZACION_CATALOGO' ? 'Cotización Catálogo' : 'Pedido Catálogo'}
                      </WjgBadge>
                    </div>
                    <div style={{ fontSize: '0.83rem', color: 'var(--text-main)', fontWeight: 700, marginTop: '4px' }}>
                      {req.customer_name} · <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{req.phone}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 900, fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--text-main)' }}>
                      {is3D && req.rango_max > 0
                        ? `${fmt(req.rango_min)} – ${fmt(req.rango_max)}`
                        : fmt(req.total_estimado)}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                      Resp.: {req.assigned_to || 'Germán'} · {req.entrega_tipo === 'DOMICILIO' ? 'Domicilio' : req.entrega_tipo === 'RECOGER_TIENDA' ? 'Recoge en tienda' : 'Entrega por definir'}
                    </div>
                  </div>
                </div>

                {is3D ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px', background: 'var(--bg-elevated)', padding: '8px 10px', borderRadius: '8px' }}>
                    <strong>Ref:</strong> {req.custom_specs_json?.descripcion_referencia || 'Sin descripción'} ·{' '}
                    <strong>{req.custom_specs_json?.altura_cm || '?'} cm</strong> ·{' '}
                    {req.custom_specs_json?.tecnologia === 'FDM_FILAMENTO' ? 'Filamento FDM' : 'Resina UV'} ·{' '}
                    {req.custom_specs_json?.acabado === 'CRUDO' ? 'Crudo' : 'Pintado'} ·{' '}
                    Cant: <strong>{req.custom_specs_json?.cantidad || 1}</strong> ·{' '}
                    STL: <strong>{req.custom_specs_json?.tiene_stl ? 'Sí' : 'No'}</strong>
                    {req.barrio_ciudad ? ` · ${req.barrio_ciudad}` : ''}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px', background: 'var(--bg-elevated)', padding: '8px 10px', borderRadius: '8px' }}>
                    {req.items_json.map(i => `${i.cantidad}× ${i.nombre}`).join(' · ') || 'Sin ítems'}
                    {req.direccion_entrega ? ` — Dir: ${req.direccion_entrega}` : ''}
                  </div>
                )}

                {req.comprobante_url && (
                  <div style={{ marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <WjgButton variant="warning" size="sm" leftIcon={<ImageIcon size={14} />} onClick={() => setProofPreview(req)}>
                      Ver comprobante adjunto
                    </WjgButton>
                    {req.comprobante_ai_json?.raw_note && (
                      <span style={{ fontSize: '0.73rem', color: 'var(--text-subtle)' }}>
                        {req.comprobante_ai_json.raw_note}
                      </span>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                  {is3D && (
                    <WjgButton variant="cyan" size="sm" leftIcon={<Wand2 size={14} />} onClick={() => onOpenInCotizador(req)}>
                      Abrir en Cotizador 3D
                    </WjgButton>
                  )}
                  <WjgButton variant="primary" size="sm" leftIcon={<Send size={14} />} onClick={() => openSendQuoteModal(req)}>
                    Enviar cotización / llaves
                  </WjgButton>
                  {req.estado !== 'APROBADA_POS' && (
                    <WjgButton variant="save" size="sm" leftIcon={<ShoppingCart size={14} />} onClick={() => openPosModal(req)}>
                      Validar pago y pasar a POS
                    </WjgButton>
                  )}
                  {req.conversation_id && (
                    <WjgButton variant="secondary" size="sm" leftIcon={<MessageSquare size={14} />} onClick={() => onOpenChat(req.conversation_id!)}>
                      Ver chat
                    </WjgButton>
                  )}
                  {req.estado === 'APROBADA_POS' && (
                    <WjgBadge variant="success" icon={<CheckCircle2 size={13} />}>
                      Pasada a POS {req.venta_pos_id ? `(${req.venta_pos_id})` : ''}
                    </WjgBadge>
                  )}
                  <WjgButton variant="danger" size="sm" leftIcon={<Trash2 size={14} />} onClick={() => setDeleteTarget(req)}>
                    Eliminar
                  </WjgButton>
                </div>
              </WjgCard>
            );
          })}
        </div>
      )}

      {/* Modal Enviar Cotización / Llaves */}
      <WjgModal
        isOpen={Boolean(sendModalReq)}
        onClose={() => setSendModalReq(null)}
        title={`Enviar respuesta a ${sendModalReq?.customer_name || ''}`}
        subtitle={`Solicitud ${sendModalReq?.code || ''} — queda registrado en el Inbox`}
        footer={
          <>
            <WjgButton variant="secondary" size="sm" onClick={() => setSendModalReq(null)}>
              Cancelar
            </WjgButton>
            <WjgButton
              variant="whatsapp"
              size="sm"
              leftIcon={<Send size={14} />}
              onClick={async () => {
                if (!sendModalReq) return;
                await onSendMessageToConversation(sendModalReq, sendText);
                await onUpdateRequestStatus(sendModalReq, 'PENDIENTE_PAGO');
                setSendModalReq(null);
                toast.success('Mensaje enviado al chat y estado actualizado a Pendiente de pago.');
              }}
            >
              Enviar al chat
            </WjgButton>
          </>
        }
      >
        <WjgTextArea label="Mensaje al cliente" value={sendText} onChange={setSendText} rows={8} />
      </WjgModal>

      {/* Modal Validar Pago y Pasar a POS */}
      <WjgModal
        isOpen={Boolean(posModalReq)}
        onClose={() => setPosModalReq(null)}
        title={`Validar pago manual — ${posModalReq?.code || ''}`}
        subtitle="Ningún pedido WhatsApp afecta caja ni stock sin esta confirmación manual"
        footer={
          <>
            <WjgButton variant="secondary" size="sm" onClick={() => setPosModalReq(null)} disabled={posBusy}>
              Cancelar
            </WjgButton>
            <WjgButton
              variant="save"
              size="sm"
              loading={posBusy}
              onClick={async () => {
                if (!posModalReq) return;
                setPosBusy(true);
                try {
                  await onConvertToPos(posModalReq, {
                    monto: posMonto,
                    metodo: posMetodo,
                    referencia: posRef,
                    notas: posNotas,
                  });
                  setPosModalReq(null);
                } finally {
                  setPosBusy(false);
                }
              }}
            >
              Confirmar y crear venta POS
            </WjgButton>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <WjgNumberInput
            label="Monto verificado en banco (COP)"
            value={posMonto}
            onChange={setPosMonto}
            integer
            min={0}
          />
          <div>
            <label className="form-label">Método de pago</label>
            <WjgSelect
              value={posMetodo}
              onChange={setPosMetodo}
              options={[
                { value: 'Bre-B', label: 'Llave Bre-B' },
                { value: 'Nequi', label: 'Nequi' },
                { value: 'Bancolombia', label: 'Bancolombia' },
                { value: 'Daviplata', label: 'Daviplata' },
                { value: 'Efectivo', label: 'Efectivo' },
              ]}
            />
          </div>
          <WjgTextInput label="Referencia / Comprobante" value={posRef} onChange={setPosRef} />
          <WjgTextArea label="Notas internas" value={posNotas} onChange={setPosNotas} rows={2} />
        </div>
      </WjgModal>

      {/* Visor de Comprobante */}
      <WjgModal
        isOpen={Boolean(proofPreview)}
        onClose={() => setProofPreview(null)}
        title={`Comprobante — ${proofPreview?.code || ''}`}
        footer={
          proofPreview?.comprobante_url?.startsWith('http') ? (
            <WjgLinkButton
              href={proofPreview.comprobante_url}
              target="_blank"
              variant="secondary"
              size="sm"
              leftIcon={<ExternalLink size={14} />}
            >
              Abrir original
            </WjgLinkButton>
          ) : undefined
        }
      >
        {proofPreview?.comprobante_url && (
          <img
            src={proofPreview.comprobante_url}
            alt="Comprobante de pago"
            style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: '10px' }}
          />
        )}
      </WjgModal>

      <WjgConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar solicitud WhatsApp"
        message={`¿Seguro que deseas eliminar la solicitud ${deleteTarget?.code || ''}? Se borra de la pantalla, caché local y Supabase.`}
        confirmText="Eliminar"
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteRequest(deleteTarget.id);
            toast.success('Solicitud eliminada.');
          }
        }}
      />
    </div>
  );
};
