import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  Paperclip,
  Plus,
  Send,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgEmptyState,
  WjgTextInput,
  toast,
} from '../../../components/ui';
import type { WaConversation, WaMessage } from '../types/waCommerce.types';

export interface WaLiveInboxProps {
  conversations: WaConversation[];
  messages: WaMessage[];
  activeConversationId: string | null;
  activeOperator: string;
  onSelectConversation: (id: string) => void;
  onCreateSimulatedConversation: (name: string, phone: string) => Promise<void>;
  onSimulateCustomerMessage: (payload: {
    conversationId: string;
    text: string;
    buttonId?: string;
    file?: File;
    mediaKind?: 'reference' | 'receipt';
  }) => Promise<void>;
  onSendStaffMessage: (conversationId: string, text: string) => Promise<void>;
  onToggleControlMode: (conv: WaConversation, mode: 'BOT' | 'HUMANO') => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
}

export const WaLiveInbox: React.FC<WaLiveInboxProps> = ({
  conversations,
  messages,
  activeConversationId,
  activeOperator,
  onSelectConversation,
  onCreateSimulatedConversation,
  onSimulateCustomerMessage,
  onSendStaffMessage,
  onToggleControlMode,
  onDeleteConversation,
}) => {
  const [composerMode, setComposerMode] = useState<'simulator' | 'staff'>('simulator');
  const [draftText, setDraftText] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+57 300 000 0000');
  const [deleteTarget, setDeleteTarget] = useState<WaConversation | null>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const activeConv = useMemo(
    () => conversations.find(c => c.id === activeConversationId) || conversations[0] || null,
    [conversations, activeConversationId]
  );

  const convMessages = useMemo(
    () => (activeConv ? messages.filter(m => m.conversation_id === activeConv.id) : []),
    [messages, activeConv]
  );

  const handleSend = async () => {
    if (!activeConv || !draftText.trim()) return;
    const text = draftText.trim();
    setDraftText('');
    if (composerMode === 'simulator') {
      await onSimulateCustomerMessage({ conversationId: activeConv.id, text });
    } else {
      await onSendStaffMessage(activeConv.id, text);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px', alignItems: 'start' }}>
      {/* Lista de chats + crear simulación */}
      <WjgCard padding="12px">
        <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: '8px' }}>Conversaciones ({conversations.length})</div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--border-subtle)' }}>
          <WjgTextInput value={newName} onChange={setNewName} placeholder="Nombre cliente prueba..." />
          <WjgTextInput value={newPhone} onChange={setNewPhone} placeholder="+57 300..." />
          <WjgButton
            variant="cyan"
            size="sm"
            leftIcon={<Plus size={14} />}
            onClick={async () => {
              await onCreateSimulatedConversation(newName.trim() || 'Cliente Prueba', newPhone.trim() || '+57 300 000 0000');
              setNewName('');
              toast.success('Conversación de prueba iniciada.');
            }}
          >
            Nuevo chat simulado
          </WjgButton>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '420px', overflowY: 'auto' }}>
          {conversations.length === 0 ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', padding: '12px 4px' }}>
              Aún no hay chats. Crea uno arriba para probar todo el flujo en vivo.
            </div>
          ) : (
            conversations.map(conv => {
              const selected = activeConv?.id === conv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    background: selected ? 'var(--wjg-tone-cyan-bg)' : 'var(--bg-elevated)',
                    border: `1px solid ${selected ? 'var(--wjg-tone-cyan-border)' : 'var(--border-subtle)'}`,
                    color: 'var(--text-main)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.84rem' }}>{conv.customer_name}</span>
                    <WjgBadge variant={conv.control_mode === 'HUMANO' ? 'warning' : 'cyan'}>
                      {conv.control_mode === 'HUMANO' ? 'HUMANO' : 'BOT'}
                    </WjgBadge>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '2px' }}>{conv.phone}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {conv.last_message_preview || 'Sin mensajes aún'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </WjgCard>

      {/* Panel de chat en vivo */}
      <WjgCard padding="14px" style={{ minHeight: '460px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {!activeConv ? (
          <WjgEmptyState
            icon={<Bot size={28} />}
            title="Selecciona o crea una conversación"
            description="Puedes escribir como si fueras el cliente (Simulador) o responder como asesor del equipo."
          />
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{activeConv.customer_name}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {activeConv.phone} · Paso: <strong>{activeConv.current_step}</strong>
                  {activeConv.handoff_reason ? ` · ${activeConv.handoff_reason}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {activeConv.control_mode === 'BOT' ? (
                  <WjgButton
                    variant="warning"
                    size="sm"
                    leftIcon={<UserCheck size={14} />}
                    onClick={() => onToggleControlMode(activeConv, 'HUMANO')}
                  >
                    Tomar control humano
                  </WjgButton>
                ) : (
                  <WjgButton
                    variant="cyan"
                    size="sm"
                    leftIcon={<Bot size={14} />}
                    onClick={() => onToggleControlMode(activeConv, 'BOT')}
                  >
                    Devolver al Bot
                  </WjgButton>
                )}
                <WjgButton
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 size={14} />}
                  onClick={() => setDeleteTarget(activeConv)}
                >
                  Borrar
                </WjgButton>
              </div>
            </div>

            {/* Hilo de mensajes */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto', padding: '4px' }}>
              {convMessages.map(msg => {
                const isClient = msg.direction === 'inbound';
                const btns = msg.metadata_json?.buttons || [];
                return (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: isClient ? 'flex-start' : 'flex-end',
                      maxWidth: '88%',
                      padding: '9px 12px',
                      borderRadius: '12px',
                      background: isClient
                        ? 'var(--bg-elevated)'
                        : msg.sender_type === 'staff'
                        ? 'var(--wjg-tone-warning-bg)'
                        : 'var(--wjg-tone-cyan-bg)',
                      border: `1px solid ${
                        isClient
                          ? 'var(--border-subtle)'
                          : msg.sender_type === 'staff'
                          ? 'var(--wjg-tone-warning-border)'
                          : 'var(--wjg-tone-cyan-border)'
                      }`,
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-subtle)', marginBottom: '3px' }}>
                      {isClient ? activeConv.customer_name : msg.sender_type === 'staff' ? `Asesor (${msg.sender_name || activeOperator})` : 'Bot Automático'}
                    </div>
                    {msg.media_url && (
                      <img
                        src={msg.media_url}
                        alt="Adjunto"
                        style={{ maxWidth: '220px', maxHeight: '160px', borderRadius: '8px', marginBottom: '6px', objectFit: 'cover' }}
                      />
                    )}
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                      {msg.body}
                    </div>
                    {btns.length > 0 && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                        {btns.map(b => (
                          <WjgButton
                            key={b.id}
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              onSimulateCustomerMessage({
                                conversationId: activeConv.id,
                                text: b.title,
                                buttonId: b.id,
                              })
                            }
                          >
                            {b.title}
                          </WjgButton>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selector Simulador vs Asesor + Input */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <WjgButton
                  variant={composerMode === 'simulator' ? 'cyan' : 'secondary'}
                  size="sm"
                  onClick={() => setComposerMode('simulator')}
                >
                  Simular cliente
                </WjgButton>
                <WjgButton
                  variant={composerMode === 'staff' ? 'warning' : 'secondary'}
                  size="sm"
                  onClick={() => setComposerMode('staff')}
                >
                  Responder como {activeOperator}
                </WjgButton>
                {composerMode === 'simulator' && (
                  <>
                    <input
                      ref={receiptInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file || !activeConv) return;
                        await onSimulateCustomerMessage({
                          conversationId: activeConv.id,
                          text: 'Adjunto comprobante de pago',
                          file,
                          mediaKind: 'receipt',
                        });
                        e.target.value = '';
                      }}
                    />
                    <WjgButton
                      variant="secondary"
                      size="sm"
                      leftIcon={<Paperclip size={13} />}
                      onClick={() => receiptInputRef.current?.click()}
                    >
                      Simular comprobante
                    </WjgButton>
                  </>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ flex: 1 }}>
                  <WjgTextInput
                    value={draftText}
                    onChange={setDraftText}
                    placeholder={
                      composerMode === 'simulator'
                        ? 'Escribe como cliente (ej: "Hola" o "Cotizar Goku 20 cm pintado")...'
                        : `Responde como ${activeOperator} (pausa el bot automáticamente)...`
                    }
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                  />
                </div>
                <WjgButton variant={composerMode === 'simulator' ? 'cyan' : 'whatsapp'} leftIcon={<Send size={15} />} onClick={handleSend}>
                  Enviar
                </WjgButton>
              </div>
            </div>
          </>
        )}
      </WjgCard>

      <WjgConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar conversación"
        message={`¿Seguro que deseas eliminar el chat de "${deleteTarget?.customer_name || ''}" y sus mensajes?`}
        confirmText="Eliminar"
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteConversation(deleteTarget.id);
            toast.success('Conversación eliminada.');
          }
        }}
      />
    </div>
  );
};
