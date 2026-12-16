import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Eye, History, RefreshCw } from 'lucide-react';
import { CloudSyncService } from '../../services/cloudSyncService';
import { isImageProofRef } from '../../services/paymentProofStorageService';
import { ComprobanteLightboxModal } from '../payments/ComprobanteLightboxModal';
import {
  WjgBadge,
  WjgButton,
  WjgEmptyState,
  WjgModal,
  WjgSearchInput,
  WjgSelect,
  type WjgBadgeVariant,
} from '../ui';

export interface AbonoHistorialRow {
  id: string;
  abono_original_id?: string | null;
  accion: string;
  orden_trabajo_id?: string | null;
  pos_venta_id?: string | null;
  cotizacion_id?: string | null;
  cuenta_cobro_id?: string | null;
  monto_anterior?: number | null;
  monto_nuevo?: number | null;
  metodo_pago?: string | null;
  nota?: string | null;
  actor?: string | null;
  snapshot_json?: Record<string, any> | null;
  created_at: string;
}

export interface ModalHistorialAbonosProps {
  isOpen: boolean;
  onClose: () => void;
  filtro?: {
    orden_trabajo_id?: string;
    pos_venta_id?: string;
    cotizacion_id?: string;
  };
  tituloContexto?: string;
}

const formatCOP = (val?: number | null) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(val) || 0);

const formatFechaBogota = (iso?: string) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('es-CO', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
};

const resolveAccionBadge = (accionRaw?: string): { label: string; variant: WjgBadgeVariant } => {
  const acc = (accionRaw || 'MODIFICACION').toUpperCase();
  if (acc.includes('REVERS') || acc.includes('PURGA') || acc.includes('ELIM')) {
    return { label: acc, variant: 'danger' };
  }
  if (acc.includes('REEMPL') || acc.includes('AJUST') || acc.includes('CORREC')) {
    return { label: acc, variant: 'warning' };
  }
  if (acc.includes('INCREMENT') || acc.includes('INGRES') || acc.includes('NUEVO')) {
    return { label: acc, variant: 'success' };
  }
  return { label: acc, variant: 'info' };
};

export const ModalHistorialAbonos: React.FC<ModalHistorialAbonosProps> = ({
  isOpen,
  onClose,
  filtro,
  tituloContexto,
}) => {
  const [registros, setRegistros] = useState<AbonoHistorialRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [soporteLightbox, setSoporteLightbox] = useState<{
    url?: string | null;
    ref?: string;
    monto?: number;
    metodo?: string;
    fecha?: string;
    titulo: string;
    subtitulo?: string;
  } | null>(null);
  const [search, setSearch] = useState('');
  const [filtroAccion, setFiltroAccion] = useState('TODAS');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const cargarHistorial = useCallback(async () => {
    setLoading(true);
    try {
      const data = await CloudSyncService.fetchAbonosHistorial(filtro);
      setRegistros(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, [filtro]);

  useEffect(() => {
    if (isOpen) {
      setExpandedId(null);
      void cargarHistorial();
    }
  }, [isOpen, cargarHistorial]);

  const accionOptions = useMemo(() => {
    const acciones = new Set<string>();
    registros.forEach(r => {
      if (r.accion) acciones.add(r.accion.toUpperCase());
    });
    return [
      { value: 'TODAS', label: 'Todas las acciones' },
      ...Array.from(acciones)
        .sort()
        .map(a => ({ value: a, label: a })),
    ];
  }, [registros]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registros.filter(r => {
      if (filtroAccion !== 'TODAS' && (r.accion || '').toUpperCase() !== filtroAccion) {
        return false;
      }
      if (!q) return true;
      const snapTxt = r.snapshot_json ? JSON.stringify(r.snapshot_json).toLowerCase() : '';
      const haystack = [
        r.accion,
        r.nota,
        r.actor,
        r.metodo_pago,
        r.orden_trabajo_id,
        r.pos_venta_id,
        r.cotizacion_id,
        r.cuenta_cobro_id,
        snapTxt,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [registros, search, filtroAccion]);

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="760px"
      icon={<History size={20} color="#38bdf8" />}
      title="Histórico de Modificaciones de Pagos"
      subtitle={
        tituloContexto
          ? `Trazabilidad de reversos y reemplazos • ${tituloContexto}`
          : 'Auditoría de correcciones, reemplazos y reversos archivados desde el libro contable'
      }
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            {filtrados.length} de {registros.length} evento(s) archivado(s)
          </span>
          <WjgButton variant="secondary" size="sm" onClick={onClose}>
            Cerrar
          </WjgButton>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
        {/* Barra de búsqueda, filtro de acción y recarga */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr) auto',
            gap: '8px',
            alignItems: 'center',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <WjgSearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar nota, responsable, referencia..."
              compact
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <WjgSelect
              value={filtroAccion}
              onChange={setFiltroAccion}
              options={accionOptions}
              compact
            />
          </div>
          <WjgButton
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw size={14} />}
            loading={loading}
            onClick={() => void cargarHistorial()}
            title="Recargar historial desde Supabase"
          >
            Actualizar
          </WjgButton>
        </div>

        {/* Lista de eventos */}
        {loading && registros.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            Consultando historial en Supabase...
          </div>
        ) : filtrados.length === 0 ? (
          <WjgEmptyState
            icon={<History size={32} />}
            title="Sin modificaciones archivadas"
            description={
              registros.length === 0
                ? 'Cuando se reduzca, reemplace o reverse un abono registrado, el snapshot anterior quedará guardado automáticamente aquí.'
                : 'Ningún evento coincide con los filtros actuales.'
            }
            action={
              registros.length > 0 ? (
                <WjgButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setFiltroAccion('TODAS');
                  }}
                >
                  Limpiar filtros
                </WjgButton>
              ) : undefined
            }
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            {filtrados.map(row => {
              const badge = resolveAccionBadge(row.accion);
              const isExpanded = expandedId === row.id;
              const montoAnt = row.monto_anterior !== null && row.monto_anterior !== undefined ? Number(row.monto_anterior) : null;
              const montoNew = row.monto_nuevo !== null && row.monto_nuevo !== undefined ? Number(row.monto_nuevo) : null;
              const refSnap =
                row.snapshot_json?.referencia_pago ||
                row.snapshot_json?.numero_venta ||
                row.snapshot_json?.numero_ot ||
                row.snapshot_json?.numero_cot ||
                row.snapshot_json?.cliente_nombre;

              return (
                <div
                  key={row.id}
                  style={{
                    background: 'rgba(13, 19, 31, 0.9)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    minWidth: 0,
                  }}
                >
                  {/* Fila superior: Acción + Método + Fecha */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 }}>
                      <WjgBadge variant={badge.variant}>{badge.label}</WjgBadge>
                      {row.metodo_pago && <WjgBadge variant="cyan">{row.metodo_pago}</WjgBadge>}
                      {refSnap && <WjgBadge variant="neutral">{String(refSnap)}</WjgBadge>}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', whiteSpace: 'nowrap' }}>
                      {formatFechaBogota(row.created_at)}
                    </span>
                  </div>

                  {/* Fila montos comparativa */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div
                      className="tabular-nums"
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.9rem', fontWeight: 700 }}
                    >
                      <span style={{ color: '#94a3b8', textDecoration: montoAnt !== null && montoNew !== null && montoAnt !== montoNew ? 'line-through' : 'none' }}>
                        {montoAnt !== null ? formatCOP(montoAnt) : '—'}
                      </span>
                      <ArrowRight size={14} color="#38bdf8" />
                      <span style={{ color: montoNew === 0 ? '#fca5a5' : '#34d399', fontWeight: 800 }}>
                        {montoNew !== null ? formatCOP(montoNew) : '—'}
                      </span>
                    </div>

                    {row.actor && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Por: <strong style={{ color: 'var(--text-main)' }}>{row.actor}</strong>
                      </span>
                    )}
                  </div>

                  {/* Nota */}
                  {row.nota && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-main)', lineHeight: 1.4, wordBreak: 'break-word' }}>
                      {row.nota}
                    </div>
                  )}

                  {/* Snapshot expandible opcional */}
                  {row.snapshot_json && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--brand-cyan)',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          padding: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        <span>{isExpanded ? 'Ocultar detalle archivado' : 'Ver snapshot original'}</span>
                      </button>

                      {isExpanded && (
                        <div
                          style={{
                            marginTop: '6px',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            background: 'rgba(7, 10, 16, 0.75)',
                            border: '1px solid rgba(56, 189, 248, 0.2)',
                            fontSize: '0.74rem',
                            color: 'var(--text-muted)',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                            gap: '6px',
                          }}
                        >
                          {row.snapshot_json.cliente_nombre && (
                            <div>Cliente: <strong style={{ color: 'var(--text-main)' }}>{row.snapshot_json.cliente_nombre}</strong></div>
                          )}
                          {(row.snapshot_json.referencia_transaccion || row.snapshot_json.referencia_pago) && (
                            <div>
                              Referencia:{' '}
                              <strong style={{ color: 'var(--text-main)' }}>
                                {row.snapshot_json.referencia_transaccion || row.snapshot_json.referencia_pago}
                              </strong>
                            </div>
                          )}
                          {row.snapshot_json.origen_modulo && (
                            <div>Módulo: <strong style={{ color: 'var(--text-main)' }}>{row.snapshot_json.origen_modulo}</strong></div>
                          )}
                          {row.snapshot_json.tipo_movimiento && (
                            <div>Tipo: <strong style={{ color: 'var(--text-main)' }}>{row.snapshot_json.tipo_movimiento}</strong></div>
                          )}
                          {row.snapshot_json.created_at && (
                            <div>Fecha original: <strong style={{ color: 'var(--text-main)' }}>{formatFechaBogota(row.snapshot_json.created_at)}</strong></div>
                          )}
                          {row.abono_original_id && (
                            <div style={{ gridColumn: '1 / -1', wordBreak: 'break-all' }}>
                              ID Abono Original: <code style={{ color: '#7dd3fc' }}>{row.abono_original_id}</code>
                            </div>
                          )}
                          {isImageProofRef(row.snapshot_json.comprobante_url) && (
                            <div style={{ gridColumn: '1 / -1', marginTop: '4px' }}>
                              <WjgButton
                                size="sm"
                                variant="secondary"
                                leftIcon={<Eye size={13} />}
                                onClick={() => setSoporteLightbox({
                                  url: row.snapshot_json?.comprobante_url,
                                  ref: row.snapshot_json?.referencia_transaccion || row.snapshot_json?.referencia_pago,
                                  monto: Number(row.monto_anterior ?? row.monto_nuevo ?? 0),
                                  metodo: row.metodo_pago || row.snapshot_json?.metodo_pago,
                                  fecha: formatFechaBogota(row.snapshot_json?.created_at || row.created_at),
                                  titulo: `Soporte Archivado (${row.accion})`,
                                  subtitulo: row.snapshot_json?.cliente_nombre || undefined,
                                })}
                              >
                                Ver soporte archivado
                              </WjgButton>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {soporteLightbox && (
        <ComprobanteLightboxModal
          isOpen={!!soporteLightbox}
          onClose={() => setSoporteLightbox(null)}
          comprobanteRef={soporteLightbox.url}
          referencia={soporteLightbox.ref}
          monto={soporteLightbox.monto}
          metodo={soporteLightbox.metodo}
          fecha={soporteLightbox.fecha}
          titulo={soporteLightbox.titulo}
          subtitulo={soporteLightbox.subtitulo}
        />
      )}
    </WjgModal>
  );
};
