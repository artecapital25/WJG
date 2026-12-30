import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Mail,
  MessageCircle,
  RefreshCw,
  Users,
} from 'lucide-react';
import { CloudSyncService } from '../../../services/cloudSyncService';
import {
  WjgBadge,
  WjgButton,
  WjgEmptyState,
  WjgSearchInput,
  WjgSelect,
} from '../../../components/ui';
import { NotificacionAuditRecord } from '../types/templates.types';

export const EnviosAuditPanel: React.FC = () => {
  const [records, setRecords] = useState<NotificacionAuditRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [canalFilter, setCanalFilter] = useState<string>('todos');
  const [estadoFilter, setEstadoFilter] = useState<string>('todos');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await CloudSyncService.fetchNotificacionesAudit(100);
      setRecords(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter(r => {
      if (canalFilter !== 'todos') {
        const c = (r.canal || '').toUpperCase();
        if (canalFilter === 'EMAIL' && c !== 'EMAIL') return false;
        if (canalFilter === 'WHATSAPP_IND' && (c === 'EMAIL' || c === 'WHATSAPP_GROUP')) return false;
        if (canalFilter === 'WHATSAPP_GROUP' && c !== 'WHATSAPP_GROUP') return false;
      }
      if (estadoFilter !== 'todos') {
        if ((r.estado || '').toUpperCase() !== estadoFilter) return false;
      }
      if (q) {
        const hay = `${r.destinatario_nombre} ${r.destinatario_telefono} ${r.destinatario_correo || ''} ${r.plantilla_hsm || ''} ${r.mensaje_plano}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, search, canalFilter, estadoFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        className="glass-card"
        style={{
          margin: 0,
          padding: '14px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '10px',
          alignItems: 'end',
        }}
      >
        <WjgSearchInput
          label="Buscar en bitácora"
          compact
          value={search}
          onChange={setSearch}
          placeholder="Cliente, correo, plantilla o texto..."
        />
        <div>
          <label className="form-label">Canal</label>
          <WjgSelect
            compact
            value={canalFilter}
            onChange={setCanalFilter}
            options={[
              { value: 'todos', label: 'Todos los canales' },
              { value: 'WHATSAPP_IND', label: '📱 WhatsApp Directo' },
              { value: 'WHATSAPP_GROUP', label: '👥 Grupo WhatsApp' },
              { value: 'EMAIL', label: '✉️ Correo Electrónico' },
            ]}
          />
        </div>
        <div>
          <label className="form-label">Estado</label>
          <WjgSelect
            compact
            value={estadoFilter}
            onChange={setEstadoFilter}
            options={[
              { value: 'todos', label: 'Todos los estados' },
              { value: 'ENVIADO', label: '✅ Enviados' },
              { value: 'FALLIDO', label: '❌ Fallidos' },
              { value: 'PENDIENTE', label: '⏳ Pendientes' },
            ]}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <WjgButton
            variant="secondary"
            size="sm"
            loading={loading}
            leftIcon={<RefreshCw size={14} />}
            onClick={loadAudit}
          >
            Actualizar Bitácora
          </WjgButton>
        </div>
      </div>

      {filtered.length === 0 ? (
        <WjgEmptyState
          title={loading ? 'Cargando bitácora de envíos...' : 'Sin registros para mostrar'}
          description="Aquí verás cada WhatsApp y correo despachado, junto con la plantilla exacta utilizada y el resultado de entrega."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filtered.map(item => {
            const isEmail = (item.canal || '').toUpperCase() === 'EMAIL';
            const isGroup = (item.canal || '').toUpperCase() === 'WHATSAPP_GROUP';
            const estadoUpper = (item.estado || '').toUpperCase();
            const isExpanded = expandedId === item.id;
            const fechaStr = (item.enviado_at || item.created_at || '').replace('T', ' ').slice(0, 16);

            return (
              <div
                key={item.id}
                className="glass-card"
                style={{
                  margin: 0,
                  padding: '14px 16px',
                  borderLeft: `4px solid ${
                    estadoUpper === 'ENVIADO'
                      ? '#10b981'
                      : estadoUpper === 'FALLIDO'
                      ? '#ef4444'
                      : '#f59e0b'
                  }`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ color: 'var(--text-main)', fontSize: '0.9rem' }}>
                        {item.destinatario_nombre}
                      </strong>
                      <WjgBadge
                        variant={isEmail ? 'cyan' : isGroup ? 'purple' : 'success'}
                        icon={
                          isEmail ? (
                            <Mail size={11} />
                          ) : isGroup ? (
                            <Users size={11} />
                          ) : (
                            <MessageCircle size={11} />
                          )
                        }
                      >
                        {isEmail ? 'Correo' : isGroup ? 'Grupo WA' : 'WhatsApp'}
                      </WjgBadge>
                      <WjgBadge
                        variant={
                          estadoUpper === 'ENVIADO'
                            ? 'success'
                            : estadoUpper === 'FALLIDO'
                            ? 'danger'
                            : 'warning'
                        }
                        icon={
                          estadoUpper === 'ENVIADO' ? (
                            <CheckCircle2 size={11} />
                          ) : estadoUpper === 'FALLIDO' ? (
                            <AlertTriangle size={11} />
                          ) : (
                            <Clock size={11} />
                          )
                        }
                      >
                        {estadoUpper}
                      </WjgBadge>
                      {item.plantilla_hsm && (
                        <WjgBadge variant="info">Plantilla: {item.plantilla_hsm}</WjgBadge>
                      )}
                    </div>

                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {isEmail
                        ? `✉️ ${item.destinatario_correo || 'Sin correo'}`
                        : `📱 ${item.destinatario_telefono}`}
                      {fechaStr ? ` • 🕒 ${fechaStr}` : ''}
                      {item.proveedor ? ` • Vía: ${item.proveedor}` : ''}
                    </div>
                  </div>

                  <WjgButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    rightIcon={isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  >
                    {isExpanded ? 'Ocultar mensaje' : 'Ver mensaje'}
                  </WjgButton>
                </div>

                {item.ultimo_error && (
                  <div
                    style={{
                      marginTop: '8px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'var(--wjg-tone-danger-bg)',
                      border: '1px solid var(--wjg-tone-danger-border)',
                      color: 'var(--wjg-tone-danger-text)',
                      fontSize: '0.75rem',
                    }}
                  >
                    <strong>Detalle de error:</strong> {item.ultimo_error}
                  </div>
                )}

                {isExpanded && (
                  <pre
                    style={{
                      marginTop: '10px',
                      marginBottom: 0,
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-main)',
                      fontSize: '0.76rem',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    }}
                  >
                    {item.mensaje_plano}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
