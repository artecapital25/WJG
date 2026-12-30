import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileText,
  Printer,
  Radar,
  Send,
  ShoppingBag,
  Sparkles,
  Wrench
} from 'lucide-react';
import type { Cotizacion, OrdenTrabajo, TabType } from '../../../types';
import type { VentaExpress } from '../../../types/pos';
import {
  EquipoResponsableKey,
  STALE_DAYS_THRESHOLD,
  buildProcessRadarSnapshot
} from '../../../utils/processRadarHelper';
import { WjgBadge, WjgButton } from '../../../components/ui';

interface WorkshopProcessRadarViewProps {
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  onNavigateTab?: (tab: TabType) => void;
  onOpenDailyBriefing?: () => void;
  onOpenModalSTL?: (ot: OrdenTrabajo) => void;
  onHandoffPorRol?: (ot: OrdenTrabajo) => void;
}

const RESPONSABLE_PILLS: Array<{ key: 'todos' | EquipoResponsableKey; label: string }> = [
  { key: 'todos', label: 'Todos' },
  { key: 'Juan', label: '🖨️ Juan (Taller)' },
  { key: 'Germán', label: '🎨 Germán' },
  { key: 'Wendy', label: '✨ Wendy' },
  { key: 'Sin asignar', label: '⚠️ Sin asignar' }
];

export const WorkshopProcessRadarView: React.FC<WorkshopProcessRadarViewProps> = ({
  cotizaciones = [],
  ventasExpress = [],
  ordenes = [],
  onNavigateTab,
  onOpenDailyBriefing,
  onOpenModalSTL,
  onHandoffPorRol
}) => {
  const [filtroPersona, setFiltroPersona] = useState<'todos' | EquipoResponsableKey>('todos');

  const snapshot = useMemo(
    () => buildProcessRadarSnapshot({ cotizaciones, ventasExpress, ordenes }),
    [cotizaciones, ventasExpress, ordenes]
  );

  const matchPersona = (responsable: string, operador?: string) => {
    if (filtroPersona === 'todos') return true;
    if (filtroPersona === 'Juan' && operador === 'Juan') return true;
    return responsable === filtroPersona;
  };

  const colaFiltrada = snapshot.colaImpresion.filter(o =>
    filtroPersona === 'todos' ? true : filtroPersona === 'Juan' || o.vendedorResponsable === filtroPersona
  );
  const modeladoFiltrado = snapshot.modeladoPendiente.filter(o =>
    filtroPersona === 'todos' ? true : filtroPersona === 'Germán' || filtroPersona === 'Juan' || o.vendedorResponsable === filtroPersona
  );
  const cotFiltradas = snapshot.cotizacionesActivas.filter(c => matchPersona(c.responsable));
  const posFiltradas = snapshot.posActivas.filter(p => matchPersona(p.responsable));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Leyenda visual de semáforos + selector de responsable */}
      <div
        className="glass-card"
        style={{
          margin: 0,
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Radar size={18} color="var(--brand-cyan)" />
            <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Radar de Procesos & Cola de Impresión
            </span>
            <WjgBadge variant="danger">🔴 &gt;{STALE_DAYS_THRESHOLD}d Sin Movimiento</WjgBadge>
            <WjgBadge variant="warning">🟡 2-3d / Diseño Pendiente</WjgBadge>
            <WjgBadge variant="success">🟢 En Flujo (0-1d)</WjgBadge>
            <WjgBadge variant="info">🔵 Listo Entrega</WjgBadge>
          </div>

          {onOpenDailyBriefing && (
            <WjgButton
              type="button"
              variant="whatsapp"
              size="sm"
              leftIcon={<Send size={13} />}
              onClick={onOpenDailyBriefing}
            >
              Briefing 7:00 AM
            </WjgButton>
          )}
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, marginRight: '4px' }}>
            Filtrar carga por:
          </span>
          {RESPONSABLE_PILLS.map(pill => {
            const active = filtroPersona === pill.key;
            return (
              <WjgButton
                key={pill.key}
                type="button"
                variant={active ? 'cyan' : 'secondary'}
                size="sm"
                onClick={() => setFiltroPersona(pill.key)}
                style={{ fontSize: '0.74rem', padding: '4px 10px' }}
              >
                {pill.label}
              </WjgButton>
            );
          })}
        </div>
      </div>

      {/* 4 KPIs de Control Rápido */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '12px' }}>
        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: 'var(--wjg-tone-cyan-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--wjg-tone-cyan-text)', fontSize: '0.76rem', fontWeight: 800 }}>
            <Printer size={15} />
            <span>COLA DE IMPRESIÓN (JUAN)</span>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-main)', marginTop: '4px' }}>
            {colaFiltrada.length}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Listas con STL para imprimir o en impresora
          </div>
        </div>

        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: 'var(--wjg-tone-warning-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--wjg-tone-warning-text)', fontSize: '0.76rem', fontWeight: 800 }}>
            <Sparkles size={15} />
            <span>MODELADO 3D (GERMÁN)</span>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-main)', marginTop: '4px' }}>
            {modeladoFiltrado.length}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            OTs esperando diseño o archivo STL
          </div>
        </div>

        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: snapshot.ordenesEstancadas.length > 0 ? 'var(--wjg-tone-danger-border)' : 'var(--wjg-tone-success-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: snapshot.ordenesEstancadas.length > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-success-text)', fontSize: '0.76rem', fontWeight: 800 }}>
            <AlertTriangle size={15} />
            <span>OTs DETENIDAS &gt;{STALE_DAYS_THRESHOLD}D</span>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-main)', marginTop: '4px' }}>
            {snapshot.ordenesEstancadas.length}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            De {snapshot.ordenesActivas.length} órdenes activas en planta
          </div>
        </div>

        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: snapshot.cotizacionesEstancadas.length + snapshot.posEstancadas.length > 0 ? 'var(--wjg-tone-danger-border)' : 'var(--wjg-tone-success-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: snapshot.cotizacionesEstancadas.length + snapshot.posEstancadas.length > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-success-text)', fontSize: '0.76rem', fontWeight: 800 }}>
            <Clock size={15} />
            <span>HUÉRFANOS COT / POS &gt;{STALE_DAYS_THRESHOLD}D</span>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-main)', marginTop: '4px' }}>
            {snapshot.cotizacionesEstancadas.length + snapshot.posEstancadas.length}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {snapshot.cotizacionesEstancadas.length} cotiz. • {snapshot.posEstancadas.length} POS sin mov.
          </div>
        </div>
      </div>

      {/* Tablero 4 Columnas Semáforo */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(265px, 1fr))',
          gap: '14px'
        }}
      >
        {/* Columna 1: Cola de Impresión Juan */}
        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: 'rgba(56, 189, 248, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid rgba(56, 189, 248, 0.25)' }}>
            <span style={{ fontWeight: 800, fontSize: '0.86rem', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Printer size={15} />
              Cola de Impresión (Juan)
            </span>
            <WjgBadge variant="cyan">{colaFiltrada.length}</WjgBadge>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
            {colaFiltrada.length === 0 ? (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center', padding: '18px 8px' }}>
                Sin piezas pendientes en cola de impresión.
              </div>
            ) : (
              colaFiltrada.map(item => (
                <div
                  key={item.ot.id}
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: item.semaforo.bg,
                    border: `1px solid ${item.semaforo.border}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.78rem', color: 'var(--text-main)' }}>{item.numero_ot}</span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: item.semaforo.color }}>
                      {item.semaforo.emoji} {item.semaforo.label}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                    {item.item_nombre} (x{item.cantidad})
                  </div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {item.cliente_nombre} • {item.estado} • Venta: {item.vendedorResponsable}
                  </div>
                  {onHandoffPorRol && (
                    <button
                      type="button"
                      onClick={() => onHandoffPorRol(item.ot)}
                      style={{
                        marginTop: '6px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: 'var(--wjg-tone-cyan-text)',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--wjg-tone-cyan-border)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <span>Avanzar etapa</span>
                      <ArrowRight size={11} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Columna 2: Modelado 3D Pendiente Germán */}
        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: 'rgba(245, 158, 11, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid rgba(245, 158, 11, 0.25)' }}>
            <span style={{ fontWeight: 800, fontSize: '0.86rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Wrench size={15} />
              Modelado Pendiente (Germán)
            </span>
            <WjgBadge variant="warning">{modeladoFiltrado.length}</WjgBadge>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
            {modeladoFiltrado.length === 0 ? (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center', padding: '18px 8px' }}>
                Todos los archivos STL están listos.
              </div>
            ) : (
              modeladoFiltrado.map(item => (
                <div
                  key={item.ot.id}
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: item.semaforo.bg,
                    border: `1px solid ${item.semaforo.border}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.78rem', color: 'var(--text-main)' }}>{item.numero_ot}</span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: item.semaforo.color }}>
                      {item.semaforo.emoji} {item.semaforo.label}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                    {item.item_nombre} (x{item.cantidad})
                  </div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {item.cliente_nombre} • Venta: {item.vendedorResponsable}
                  </div>
                  {onOpenModalSTL && (
                    <button
                      type="button"
                      onClick={() => onOpenModalSTL(item.ot)}
                      style={{
                        marginTop: '6px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: 'var(--wjg-tone-warning-text)',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--wjg-tone-warning-border)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        cursor: 'pointer'
                      }}
                    >
                      Cargar / Validar STL
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Columna 3: Cotizaciones Huérfanas / Seguimiento */}
        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: 'rgba(168, 85, 247, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid rgba(168, 85, 247, 0.25)' }}>
            <span style={{ fontWeight: 800, fontSize: '0.86rem', color: '#d8b4fe', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FileText size={15} />
              Cotizaciones sin Cierre
            </span>
            <WjgBadge variant="purple">{cotFiltradas.length}</WjgBadge>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
            {cotFiltradas.length === 0 ? (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center', padding: '18px 8px' }}>
                Sin cotizaciones pendientes de aprobación.
              </div>
            ) : (
              cotFiltradas.map(item => (
                <div
                  key={item.cotizacion.id}
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: item.semaforo.bg,
                    border: `1px solid ${item.semaforo.border}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.78rem', color: 'var(--text-main)' }}>{item.numero_cot}</span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: item.semaforo.color }}>
                      {item.semaforo.emoji} {item.semaforo.label}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                    {item.cliente_nombre}
                  </div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {item.estado} • ${item.total.toLocaleString('es-CO')} • Resp: {item.responsable}
                  </div>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('cotizaciones')}
                      style={{
                        marginTop: '6px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: 'var(--wjg-tone-purple-text)',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--wjg-tone-purple-border)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        cursor: 'pointer'
                      }}
                    >
                      Gestionar en Cotizaciones →
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Columna 4: POS Pendientes / Entrega Parcial / Fiado */}
        <div className="glass-card" style={{ margin: 0, padding: '14px', borderColor: 'rgba(16, 185, 129, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid rgba(16, 185, 129, 0.25)' }}>
            <span style={{ fontWeight: 800, fontSize: '0.86rem', color: '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShoppingBag size={15} />
              POS Pendientes / Parciales
            </span>
            <WjgBadge variant="success">{posFiltradas.length}</WjgBadge>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
            {posFiltradas.length === 0 ? (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center', padding: '18px 8px' }}>
                Todas las ventas POS están cerradas y entregadas.
              </div>
            ) : (
              posFiltradas.map(item => (
                <div
                  key={item.venta.id}
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: item.semaforo.bg,
                    border: `1px solid ${item.semaforo.border}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.78rem', color: 'var(--text-main)' }}>{item.numero_venta}</span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: item.semaforo.color }}>
                      {item.semaforo.emoji} {item.semaforo.label}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                    {item.nombre_producto}
                  </div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {item.cliente_nombre} • Resp: {item.responsable}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px', fontSize: '0.69rem' }}>
                    {item.pendientes_taller > 0 && (
                      <span style={{ color: 'var(--wjg-tone-warning-text)', fontWeight: 700 }}>
                        📦 Entr {item.entregadas}/{item.total_unidades} ({item.pendientes_taller} taller)
                      </span>
                    )}
                    {item.saldo_pendiente > 0 && (
                      <span style={{ color: item.es_fiado ? 'var(--wjg-tone-purple-text)' : 'var(--wjg-tone-danger-text)', fontWeight: 700 }}>
                        {item.es_fiado ? '🤝 Fiado' : '💰 Debe'}: ${item.saldo_pendiente.toLocaleString('es-CO')}
                        {item.fecha_prometida_pago ? ` (${item.fecha_prometida_pago})` : ''}
                      </span>
                    )}
                  </div>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('pos')}
                      style={{
                        marginTop: '6px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: 'var(--wjg-tone-success-text)',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--wjg-tone-success-border)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        cursor: 'pointer'
                      }}
                    >
                      Ver en POS →
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
