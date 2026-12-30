import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, ChevronDown, ChevronUp, Eye, FileDown, LayoutGrid, Table2 } from 'lucide-react';
import type { ConfiguracionTaller, Cotizacion, OrdenTrabajo } from '../../types';
import type { VentaExpress } from '../../types/pos';
import type { UsuarioTaller } from '../../types/usuarios.types';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgEmptyState,
  WjgSearchInput,
  WjgSelect,
  WjgStatCard,
  toast,
} from '../ui';
import { ModalVisualizadorDocumento } from '../common/ModalVisualizadorDocumento';
import {
  buildClosedOrdersArchive,
  type ClosedOrderArchiveItem,
} from '../../utils/orderClosureHelper';
import { getOwnerFilterOptions, matchesOwnerFilter } from '../../utils/salesOwnership';
import {
  generarPDFCotizacion,
  generarPDFReciboPOS,
  obtenerBlobURLCotizacion,
  obtenerBlobURLReciboPOS,
} from '../../services/pdfService';
import { generarTextoComprobantePOS } from '../../services/posService';
import { generateCotizacionWhatsAppText } from '../../services/whatsappService';

interface ClosedOrdersArchiveTabProps {
  ventasExpress: VentaExpress[];
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
  config: ConfiguracionTaller;
  usuarios?: UsuarioTaller[];
  activeOperator?: string;
}

export const ClosedOrdersArchiveTab: React.FC<ClosedOrdersArchiveTabProps> = ({
  ventasExpress,
  cotizaciones,
  ordenes,
  config,
  usuarios = [],
  activeOperator,
}) => {
  const [search, setSearch] = useState('');
  const [filtroOrigen, setFiltroOrigen] = useState<'TODOS' | 'POS' | 'COTIZACION'>('TODOS');
  const [filtroEstadoArchivo, setFiltroEstadoArchivo] = useState<'TODOS' | 'ENTREGADO_PAGADO' | 'CANCELADO'>('TODOS');
  const [filtroMes, setFiltroMes] = useState<string>('TODOS');
  const [filtroResponsable, setFiltroResponsable] = useState<string>('todos');
  const [mobileLayout, setMobileLayout] = useState<'tabla' | 'tarjetas'>('tabla');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [docPreview, setDocPreview] = useState<{
    item: ClosedOrderArchiveItem;
    formatoPOS: 'ticket80mm' | 'reciboCarta';
    blobUrl: string | null;
    texto: string;
    nombreArchivo: string;
  } | null>(null);

  const allClosed = useMemo(
    () => buildClosedOrdersArchive({ ventasExpress, cotizaciones, ordenes }),
    [ventasExpress, cotizaciones, ordenes]
  );

  const monthOptions = useMemo(() => {
    const months = new Set<string>();
    allClosed.forEach(item => {
      if (item.fecha && item.fecha.length >= 7) {
        months.add(item.fecha.slice(0, 7));
      }
    });
    return [
      { value: 'TODOS', label: 'Todos los meses' },
      ...Array.from(months)
        .sort((a, b) => b.localeCompare(a))
        .map(m => ({ value: m, label: m })),
    ];
  }, [allClosed]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allClosed.filter(item => {
      if (filtroOrigen !== 'TODOS' && item.origen !== filtroOrigen) return false;
      if (filtroEstadoArchivo === 'ENTREGADO_PAGADO' && item.estadoArchivo !== 'ENTREGADO_PAGADO') return false;
      if (filtroEstadoArchivo === 'CANCELADO' && item.estadoArchivo === 'ENTREGADO_PAGADO') return false;
      if (filtroMes !== 'TODOS' && !item.fecha.startsWith(filtroMes)) return false;
      if (
        filtroResponsable !== 'todos' &&
        !matchesOwnerFilter(item.responsable, filtroResponsable, activeOperator)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.numeroDoc.toLowerCase().includes(q) ||
        item.clienteNombre.toLowerCase().includes(q) ||
        item.descripcion.toLowerCase().includes(q) ||
        (item.motivoCancelacion || '').toLowerCase().includes(q) ||
        item.otRelacionadas.some(ot => ot.toLowerCase().includes(q))
      );
    });
  }, [allClosed, filtroOrigen, filtroEstadoArchivo, filtroMes, filtroResponsable, activeOperator, search]);

  const stats = useMemo(() => {
    const entregados = filtered.filter(it => it.estadoArchivo === 'ENTREGADO_PAGADO');
    const cancelados = filtered.filter(it => it.estadoArchivo !== 'ENTREGADO_PAGADO');
    const totalCOP = entregados.reduce((sum, it) => sum + it.total, 0);
    const posCount = filtered.filter(it => it.origen === 'POS').length;
    const cotCount = filtered.filter(it => it.origen === 'COTIZACION').length;
    return {
      totalCOP,
      entregadosCount: entregados.length,
      canceladosCount: cancelados.length,
      posCount,
      cotCount,
    };
  }, [filtered]);

  const handlePreview = async (item: ClosedOrderArchiveItem) => {
    try {
      if (item.origen === 'POS' && item.rawVenta) {
        const blobUrl = await obtenerBlobURLReciboPOS(item.rawVenta, config, 'reciboCarta');
        const texto = generarTextoComprobantePOS(item.rawVenta, config);
        setDocPreview({
          item,
          formatoPOS: 'reciboCarta',
          blobUrl,
          texto,
          nombreArchivo: `Recibo_${item.numeroDoc}.pdf`,
        });
      } else if (item.origen === 'COTIZACION' && item.rawCotizacion) {
        const blobUrl = await obtenerBlobURLCotizacion(item.rawCotizacion, config);
        const texto = generateCotizacionWhatsAppText(item.rawCotizacion, config);
        setDocPreview({
          item,
          formatoPOS: 'reciboCarta',
          blobUrl,
          texto,
          nombreArchivo: `Cotizacion_${item.numeroDoc}.pdf`,
        });
      }
    } catch {
      toast.error('No se pudo generar la vista previa del documento.');
    }
  };

  const handleDownloadPdf = async (item: ClosedOrderArchiveItem) => {
    try {
      if (item.origen === 'POS' && item.rawVenta) {
        await generarPDFReciboPOS(item.rawVenta, config, 'reciboCarta');
      } else if (item.origen === 'COTIZACION' && item.rawCotizacion) {
        await generarPDFCotizacion(item.rawCotizacion, config);
      }
    } catch {
      toast.error('No se pudo descargar el PDF.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
        <WjgStatCard
          label="Entregados (100%)"
          value={stats.entregadosCount}
          subtitle="Entregados + Pagados 100%"
          accentColor="var(--wjg-tone-success-text)"
          icon={<CheckCircle2 size={16} />}
        />
        <WjgStatCard
          label="Total Liquidado (Entregados)"
          value={`$${stats.totalCOP.toLocaleString('es-CO')}`}
          subtitle="Excluye cancelados y no aceptados"
          accentColor="var(--brand-cyan)"
        />
        <WjgStatCard
          label="Cancelados / No Aceptados"
          value={stats.canceladosCount}
          subtitle="Archivados con historial"
          accentColor="var(--wjg-tone-warning-text)"
        />
        <WjgStatCard
          label="Por Origen"
          value={`${stats.posCount} POS · ${stats.cotCount} Cot`}
          subtitle={`${filtered.length} registro(s) en vista`}
          accentColor="var(--wjg-tone-purple-text)"
        />
      </div>

      <WjgCard padding="14px" style={{ width: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: '8px', marginBottom: '14px' }}>
          <WjgSearchInput
            compact
            value={search}
            onChange={setSearch}
            placeholder="Buscar N°, cliente, pieza u OT..."
          />
          <WjgSelect
            compact
            value={filtroEstadoArchivo}
            onChange={v => setFiltroEstadoArchivo(v as 'TODOS' | 'ENTREGADO_PAGADO' | 'CANCELADO')}
            options={[
              { value: 'TODOS', label: 'Todos los estados' },
              { value: 'ENTREGADO_PAGADO', label: '✅ Entregados (100%)' },
              { value: 'CANCELADO', label: '🚫 Cancelados / No Aceptados' },
            ]}
          />
          <WjgSelect
            compact
            value={filtroOrigen}
            onChange={v => setFiltroOrigen(v as 'TODOS' | 'POS' | 'COTIZACION')}
            options={[
              { value: 'TODOS', label: 'Todos los orígenes' },
              { value: 'POS', label: 'POS Express' },
              { value: 'COTIZACION', label: 'Cotizaciones' },
            ]}
          />
          <WjgSelect
            compact
            value={filtroMes}
            onChange={setFiltroMes}
            options={monthOptions}
          />
          <WjgSelect
            compact
            value={filtroResponsable}
            onChange={setFiltroResponsable}
            options={getOwnerFilterOptions(usuarios, activeOperator)}
          />
        </div>

        <div className="wjg-mobile-only-block" style={{ marginBottom: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Toca una fila para ver detalle y PDF
            </span>
            <div className="wjg-mobile-view-toggle" role="group" aria-label="Formato móvil">
              <button
                type="button"
                className={mobileLayout === 'tabla' ? 'active' : ''}
                onClick={() => setMobileLayout('tabla')}
              >
                <Table2 size={14} /> Tabla
              </button>
              <button
                type="button"
                className={mobileLayout === 'tarjetas' ? 'active' : ''}
                onClick={() => setMobileLayout('tarjetas')}
              >
                <LayoutGrid size={14} /> Tarjetas
              </button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <WjgEmptyState
            icon={<Archive size={32} />}
            title="Sin pedidos en Entregados y Cancelados con este filtro"
            description="Los pedidos POS y Cotizaciones entregados y pagados al 100%, junto con los cancelados o no aceptados, aparecerán archivados aquí para auditoría contable y reimpresión."
          />
        ) : (
          <>
            <div className="wjg-desktop-table-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Origen / Doc</th>
                    <th>Estado</th>
                    <th>Cliente</th>
                    <th>Detalle / Motivo</th>
                    <th>Medio</th>
                    <th>Asesor</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th style={{ textAlign: 'right' }}>Documento</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(item => {
                    const isEntregado = item.estadoArchivo === 'ENTREGADO_PAGADO';
                    return (
                      <tr key={item.id} style={!isEntregado ? { opacity: 0.85 } : undefined}>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {item.fecha || '—'}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <WjgBadge variant={item.origen === 'POS' ? 'cyan' : 'purple'}>
                              {item.origen === 'POS' ? 'POS' : 'COT'}
                            </WjgBadge>
                            <strong style={{ fontSize: '0.84rem' }}>{item.numeroDoc}</strong>
                          </div>
                        </td>
                        <td>
                          {isEntregado ? (
                            <WjgBadge variant="success">✅ Entregado · 100%</WjgBadge>
                          ) : item.estadoArchivo === 'NO_ACEPTADA' ? (
                            <WjgBadge variant="warning">❌ No Aceptada</WjgBadge>
                          ) : (
                            <WjgBadge variant="neutral">🚫 Cancelada</WjgBadge>
                          )}
                        </td>
                        <td style={{ fontWeight: 700 }}>{item.clienteNombre}</td>
                        <td style={{ maxWidth: '280px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          <div>{item.descripcion}</div>
                          {item.otRelacionadas.length > 0 && (
                            <div style={{ marginTop: '3px', color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>
                              OT: {item.otRelacionadas.join(', ')}
                            </div>
                          )}
                          {item.motivoCancelacion && (
                            <div style={{ marginTop: '3px', color: 'var(--wjg-tone-warning-text)', fontWeight: 600 }}>
                              Motivo: {item.motivoCancelacion}
                            </div>
                          )}
                          {item.abonoRetenido ? (
                            <div style={{ marginTop: '2px', color: 'var(--brand-cyan)', fontWeight: 700 }}>
                              Abono retenido: ${item.abonoRetenido.toLocaleString('es-CO')}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <WjgBadge variant="neutral">{item.metodoPago}</WjgBadge>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.responsable}</td>
                        <td
                          className="tabular-nums"
                          style={{
                            textAlign: 'right',
                            fontWeight: 900,
                            color: isEntregado ? 'var(--wjg-tone-success-text)' : 'var(--text-subtle)',
                            textDecoration: isEntregado ? 'none' : 'line-through',
                          }}
                        >
                          ${item.total.toLocaleString('es-CO')}
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <WjgButton
                              size="sm"
                              variant="secondary"
                              leftIcon={<Eye size={13} />}
                              onClick={() => handlePreview(item)}
                            >
                              Ver
                            </WjgButton>
                            <WjgButton
                              size="sm"
                              variant="cyan"
                              leftIcon={<FileDown size={13} />}
                              onClick={() => handleDownloadPdf(item)}
                            >
                              PDF
                            </WjgButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {mobileLayout === 'tabla' ? (
              <div className="wjg-mobile-only-block">
                <div className="wjg-mobile-table-wrap">
                  <table className="wjg-mobile-table">
                    <thead>
                      <tr>
                        <th style={{ width: '24%', textAlign: 'left' }}>Fecha/Or.</th>
                        <th style={{ width: '46%', textAlign: 'left' }}>Cliente · Doc</th>
                        <th style={{ width: '30%', textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map(item => {
                        const isOpen = expandedId === item.id;
                        const isEntregado = item.estadoArchivo === 'ENTREGADO_PAGADO';
                        const shortDate = item.fecha && /^\d{4}-\d{2}-\d{2}/.test(item.fecha)
                          ? item.fecha.slice(5, 10)
                          : (item.fecha || '—');
                        return (
                          <React.Fragment key={`arch-mob-${item.id}`}>
                            <tr
                              className={`wjg-mobile-row ${isOpen ? 'wjg-mobile-row-expanded' : ''}`}
                              onClick={() => setExpandedId(isOpen ? null : item.id)}
                            >
                              <td>
                                <div className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                                  {shortDate}
                                </div>
                                <div style={{ marginTop: '3px' }}>
                                  <WjgBadge variant={item.origen === 'POS' ? 'cyan' : 'purple'}>
                                    {item.origen === 'POS' ? 'POS' : 'COT'}
                                  </WjgBadge>
                                </div>
                              </td>
                              <td style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    fontWeight: 800,
                                    fontSize: '0.78rem',
                                    color: 'var(--text-main)',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {item.clienteNombre}
                                </div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                  {item.numeroDoc} · {isEntregado ? '✅' : item.estadoArchivo === 'NO_ACEPTADA' ? '❌' : '🚫'}
                                </div>
                              </td>
                              <td
                                className="tabular-nums"
                                style={{
                                  textAlign: 'right',
                                  fontWeight: 900,
                                  color: isEntregado ? 'var(--wjg-tone-success-text)' : 'var(--text-subtle)',
                                }}
                              >
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', justifyContent: 'flex-end' }}>
                                  ${item.total.toLocaleString('es-CO')}
                                  {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                </span>
                              </td>
                            </tr>
                            {isOpen && (
                              <tr className="wjg-mobile-detail-row">
                                <td colSpan={3}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <div style={{ fontSize: '0.76rem', color: 'var(--text-main)', overflowWrap: 'anywhere' }}>
                                      {item.descripcion}
                                    </div>
                                    {item.motivoCancelacion && (
                                      <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--wjg-tone-warning-text)' }}>
                                        Motivo: {item.motivoCancelacion}
                                      </div>
                                    )}
                                    {item.otRelacionadas.length > 0 && (
                                      <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--wjg-tone-success-text)' }}>
                                        OT asociadas: {item.otRelacionadas.join(', ')}
                                      </div>
                                    )}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <WjgBadge variant="neutral">{item.metodoPago}</WjgBadge>
                                        <span>👤 {item.responsable}</span>
                                      </span>
                                      {isEntregado ? (
                                        <WjgBadge variant="success">Entregado · 100%</WjgBadge>
                                      ) : item.estadoArchivo === 'NO_ACEPTADA' ? (
                                        <WjgBadge variant="warning">No Aceptada</WjgBadge>
                                      ) : (
                                        <WjgBadge variant="neutral">Cancelada</WjgBadge>
                                      )}
                                    </div>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                      <WjgButton size="sm" variant="secondary" leftIcon={<Eye size={13} />} onClick={() => handlePreview(item)} style={{ flex: 1 }}>
                                        Ver doc.
                                      </WjgButton>
                                      <WjgButton size="sm" variant="cyan" leftIcon={<FileDown size={13} />} onClick={() => handleDownloadPdf(item)} style={{ flex: 1 }}>
                                        PDF
                                      </WjgButton>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={2}>{stats.entregadosCount} entregados · {stats.canceladosCount} cancelados</td>
                        <td className="tabular-nums" style={{ textAlign: 'right', color: 'var(--wjg-tone-success-text)' }}>
                          ${stats.totalCOP.toLocaleString('es-CO')}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ) : (
              <div className="wjg-mobile-cards-only">
                {filtered.map(item => {
                  const isEntregado = item.estadoArchivo === 'ENTREGADO_PAGADO';
                  return (
                    <div
                      key={item.id}
                      style={{
                        padding: '12px',
                        borderRadius: '12px',
                        border: `1px solid ${isEntregado ? 'rgba(16, 185, 129, 0.28)' : 'rgba(148, 163, 184, 0.25)'}`,
                        background: 'var(--bg-surface)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <WjgBadge variant={item.origen === 'POS' ? 'cyan' : 'purple'}>{item.origen}</WjgBadge>
                          <strong>{item.numeroDoc}</strong>
                        </div>
                        <strong className="tabular-nums" style={{ color: isEntregado ? 'var(--wjg-tone-success-text)' : 'var(--text-subtle)' }}>
                          ${item.total.toLocaleString('es-CO')}
                        </strong>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>{item.clienteNombre}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{item.descripcion}</div>
                      {item.motivoCancelacion && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--wjg-tone-warning-text)' }}>Motivo: {item.motivoCancelacion}</div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                        <span>{item.fecha} · {item.responsable}</span>
                        {isEntregado ? (
                          <WjgBadge variant="success">Entregado · 100%</WjgBadge>
                        ) : item.estadoArchivo === 'NO_ACEPTADA' ? (
                          <WjgBadge variant="warning">No Aceptada</WjgBadge>
                        ) : (
                          <WjgBadge variant="neutral">Cancelada</WjgBadge>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                        <WjgButton size="sm" variant="secondary" leftIcon={<Eye size={13} />} onClick={() => handlePreview(item)} style={{ flex: 1 }}>
                          Ver
                        </WjgButton>
                        <WjgButton size="sm" variant="cyan" leftIcon={<FileDown size={13} />} onClick={() => handleDownloadPdf(item)} style={{ flex: 1 }}>
                          PDF
                        </WjgButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </WjgCard>

      {docPreview && (
        <ModalVisualizadorDocumento
          isOpen={true}
          onClose={() => setDocPreview(null)}
          titulo={`${docPreview.item.origen === 'POS' ? 'Recibo POS' : 'Cotización'} ${docPreview.item.numeroDoc}`}
          subtitulo={`${docPreview.item.clienteNombre} · Pagado 100% ($${docPreview.item.total.toLocaleString('es-CO')})`}
          pdfBlobUrl={docPreview.blobUrl}
          nombreArchivoPDF={docPreview.nombreArchivo}
          textoDescriptivo={docPreview.texto}
          selectorFormatoPOS={
            docPreview.item.origen === 'POS' && docPreview.item.rawVenta
              ? {
                  formatoActual: docPreview.formatoPOS,
                  onChangeFormato: async fmt => {
                    if (!docPreview.item.rawVenta) return;
                    const nextUrl = await obtenerBlobURLReciboPOS(docPreview.item.rawVenta, config, fmt);
                    setDocPreview(prev => (prev ? { ...prev, formatoPOS: fmt, blobUrl: nextUrl } : null));
                  },
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
