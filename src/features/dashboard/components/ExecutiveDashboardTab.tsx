import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Crown,
  DollarSign,
  Layers,
  Package,
  ShoppingBag,
  Tag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { WjgBadge, WjgProgressBar, WjgStatCard, WjgTabs } from '../../../components/ui';
import type {
  Cliente,
  ConsumoRealProduccion,
  Cotizacion,
  CuponDescuento,
  CuentaCobro,
  EgresoTaller,
  Filamento,
  OrdenTrabajo,
  PaymentRecord,
  ProductoStock,
  Resina,
} from '../../../types';
import type { VentaExpress } from '../../../types/pos';
import { buildExecutiveDashboardMetrics } from '../utils/dashboardMetricsHelper';
import { SalesAreaChart } from './SalesAreaChart';
import { HourlyActivityChart } from './HourlyActivityChart';
import { CategoryDonutChart } from './CategoryDonutChart';

interface ExecutiveDashboardTabProps {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  cuentasCobro: CuentaCobro[];
  abonos: PaymentRecord[];
  egresos: EgresoTaller[];
  consumosReales: ConsumoRealProduccion[];
  clientes: Cliente[];
  productosStock: ProductoStock[];
  resinas: Resina[];
  filamentos: Filamento[];
  cupones?: CuponDescuento[];
}

export const ExecutiveDashboardTab: React.FC<ExecutiveDashboardTabProps> = ({
  cotizaciones,
  ventasExpress,
  ordenes,
  cuentasCobro,
  abonos,
  egresos,
  consumosReales,
  clientes,
  productosStock,
  resinas,
  filamentos,
  cupones = [],
}) => {
  const [topMode, setTopMode] = useState<'qty' | 'ingresos'>('qty');

  const metrics = useMemo(
    () =>
      buildExecutiveDashboardMetrics({
        cotizaciones,
        ventasExpress,
        ordenes,
        cuentasCobro,
        abonos,
        egresos,
        consumosReales,
        clientes,
        productosStock,
        resinas,
        filamentos,
        cupones,
      }),
    [cotizaciones, ventasExpress, ordenes, cuentasCobro, abonos, egresos, consumosReales, clientes, productosStock, resinas, filamentos, cupones]
  );

  const topProductos = topMode === 'qty' ? metrics.topProductosPorCantidad : metrics.topProductosPorIngresos;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* KPIs Principales (Estilo LimpiezaRR adaptado a Facturado + Pipeline + Doble Utilidad) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
        <WjgStatCard
          label="Facturado Hoy"
          value={`$${metrics.ventasHoy.toLocaleString('es-CO')}`}
          subtitle={`${metrics.pedidosHoy} pedido(s) confirmados hoy`}
          accentColor="var(--brand-cyan)"
          icon={<DollarSign size={16} />}
        />
        <WjgStatCard
          label="Facturado del Mes"
          value={`$${metrics.ventasMes.toLocaleString('es-CO')}`}
          subtitle={`${metrics.pedidosMes} pedido(s) confirmados`}
          trend={metrics.crecimientoMesPct ?? undefined}
          trendLabel={metrics.crecimientoMesPct !== null ? 'vs mes anterior' : undefined}
          accentColor="var(--wjg-tone-success-text)"
          icon={<TrendingUp size={16} />}
        />
        <WjgStatCard
          label="Por Consolidar (Mes)"
          value={`$${metrics.pipelineMes.toLocaleString('es-CO')}`}
          subtitle={`${metrics.pipelineMesCount} cotiz. activas | Total: $${metrics.pipelineTotal.toLocaleString('es-CO')}`}
          accentColor="var(--wjg-tone-warning-text)"
          icon={<Layers size={16} />}
        />
        <WjgStatCard
          label="Flujo de Caja Neto (Mes)"
          value={`$${metrics.flujoCajaNetoMes.toLocaleString('es-CO')}`}
          subtitle={`Recaudado $${metrics.recaudadoMes.toLocaleString('es-CO')} - Egresos $${metrics.egresosMes.toLocaleString('es-CO')}`}
          accentColor={metrics.flujoCajaNetoMes >= 0 ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-danger-text)'}
          icon={<Wallet size={16} />}
        />
        <WjgStatCard
          label="Margen Operativo (Mes)"
          value={`$${metrics.margenOperativoMes.toLocaleString('es-CO')}`}
          subtitle={`${metrics.margenOperativoPct.toFixed(1)}% · Costo taller $${metrics.costoProduccionMes.toLocaleString('es-CO')}`}
          accentColor="var(--wjg-tone-purple-text)"
          icon={<ShoppingBag size={16} />}
        />
        <WjgStatCard
          label="Cartera & Cupones"
          value={`$${metrics.carteraPorCobrar.toLocaleString('es-CO')}`}
          subtitle={`Ticket prom. $${metrics.ticketPromedioMes.toLocaleString('es-CO')} · ${metrics.tasaUsoCuponPct.toFixed(1)}% uso cupón`}
          accentColor="var(--wjg-tone-danger-text)"
          icon={<Tag size={16} />}
        />
      </div>

      {/* Gráficas Twin de 30 Días: Ventas Facturadas vs Pipeline Por Consolidar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
        <SalesAreaChart
          data={metrics.serie30Dias}
          mode="facturado"
          title="Ventas Facturadas (30 días)"
          subtitle="POS Express + Cotizaciones Aceptadas / Facturadas"
        />
        <SalesAreaChart
          data={metrics.serie30Dias}
          mode="pipeline"
          title="Por Consolidar / Pipeline (30 días)"
          subtitle="Cotizaciones en Borrador, Enviada o Parcial pendientes de cierre"
        />
      </div>

      {/* Gráficas 2 Columnas: Actividad por Hora (24h) + Ventas por Línea Donut */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
        <HourlyActivityChart data={metrics.actividadPorHora} horaPico={metrics.horaPico} />
        <CategoryDonutChart data={metrics.ventasPorLinea} />
      </div>

      {/* Estado de Órdenes de Taller */}
      <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Estado de Órdenes de Producción (Taller 3D)
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Distribución en vivo de {metrics.tallerTotalOrdenes} orden(es) de trabajo
            </p>
          </div>
          <WjgBadge variant="info">Total OTs: {metrics.tallerTotalOrdenes}</WjgBadge>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
          {metrics.tallerPorEstado.map(st => {
            const pct = metrics.tallerTotalOrdenes > 0 ? Math.round((st.cantidad / metrics.tallerTotalOrdenes) * 100) : 0;
            return (
              <div
                key={st.estado}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(148, 163, 184, 0.06)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-main)' }}>{st.estado}</span>
                  <span className="tabular-nums" style={{ fontSize: '0.88rem', fontWeight: 900, color: st.color }}>
                    {st.cantidad}
                  </span>
                </div>
                <WjgProgressBar percent={pct} showPercent={false} size="sm" />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>{pct}% del taller</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Productos + CRM Clientes VIP */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
        {/* Top 10 Productos */}
        <div className="glass-card" style={{ margin: 0, padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Top Productos y Piezas 3D
              </h4>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Ranking consolidado sobre ventas facturadas
              </p>
            </div>
            <WjgTabs
              variant="pills"
              activeId={topMode}
              onChange={v => setTopMode(v as 'qty' | 'ingresos')}
              tabs={[
                { id: 'qty', label: 'Por Unidades' },
                { id: 'ingresos', label: 'Por Ingresos' },
              ]}
            />
          </div>

          {topProductos.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '0.82rem' }}>
              Sin productos vendidos aún.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {topProductos.map((p, idx) => (
                <div
                  key={`${p.nombre}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '7px 10px',
                    borderRadius: '8px',
                    background: 'rgba(148, 163, 184, 0.06)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '6px',
                        background: idx < 3 ? 'var(--wjg-tone-cyan-bg)' : 'var(--bg-elevated)',
                        color: idx < 3 ? 'var(--wjg-tone-cyan-text)' : 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.nombre}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>{p.categoria}</div>
                    </div>
                  </div>
                  <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--wjg-tone-success-text)' }}>
                      {topMode === 'qty' ? `${p.cantidad} uds` : `$${Math.round(p.ingresos).toLocaleString('es-CO')}`}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                      {topMode === 'qty' ? `$${Math.round(p.ingresos).toLocaleString('es-CO')}` : `${p.cantidad} uds`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* CRM Clientes VIP (>3 pedidos) + Top 5 */}
        <div className="glass-card" style={{ margin: 0, padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Clientes VIP (&gt; 3 pedidos) &amp; LTV
              </h4>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                LTV Promedio: ${metrics.ltvPromedio.toLocaleString('es-CO')} · {metrics.totalClientes} clientes
              </p>
            </div>
            <WjgBadge variant="warning">
              <Crown size={12} /> {metrics.clientesVip} VIP
            </WjgBadge>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--wjg-tone-warning-bg)', border: '1px solid var(--wjg-tone-warning-border)' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--wjg-tone-warning-text)', fontWeight: 700 }}>VIP (&gt;3)</div>
              <div className="tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--wjg-tone-warning-text)' }}>{metrics.clientesVip}</div>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--wjg-tone-success-bg)', border: '1px solid var(--wjg-tone-success-border)' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>Recurrentes (2-3)</div>
              <div className="tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--wjg-tone-success-text)' }}>{metrics.clientesRecurrentes}</div>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--wjg-tone-cyan-bg)', border: '1px solid var(--wjg-tone-cyan-border)' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--wjg-tone-cyan-text)', fontWeight: 700 }}>Nuevos (&le;1)</div>
              <div className="tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--wjg-tone-cyan-text)' }}>{metrics.clientesNuevos}</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {metrics.topClientes.length === 0 ? (
              <div style={{ padding: '16px 0', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '0.82rem' }}>
                Aún no hay clientes registrados.
              </div>
            ) : (
              metrics.topClientes.map(cl => (
                <div
                  key={cl.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'rgba(148, 163, 184, 0.06)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <Users size={15} color={cl.segmento === 'VIP' ? 'var(--wjg-tone-warning-text)' : 'var(--brand-cyan)'} style={{ flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {cl.nombre}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                        {cl.pedidos} pedido(s) · {cl.segmento}
                      </div>
                    </div>
                  </div>
                  <div className="tabular-nums" style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--wjg-tone-success-text)', flexShrink: 0 }}>
                    ${cl.totalGastado.toLocaleString('es-CO')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Stock Crítico Unificado (Vitrina <= 5 uds + Resinas / Filamentos <= 200g) */}
      <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} color={metrics.stockCritico.length > 0 ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-success-text)'} />
            <div>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Alertas de Stock Crítico ({metrics.stockCritico.length})
              </h4>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Vitrina &le; 5 unidades y Resinas / Filamentos &le; 200 g disponibles
              </p>
            </div>
          </div>
          {metrics.cuponesActivos > 0 && (
            <WjgBadge variant="purple">
              {metrics.cuponesActivos} cupón(es) activo(s) · Descuentos ${metrics.descuentoCuponesTotal.toLocaleString('es-CO')}
            </WjgBadge>
          )}
        </div>

        {metrics.stockCritico.length === 0 ? (
          <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--wjg-tone-success-bg)', border: '1px solid var(--wjg-tone-success-border)', color: 'var(--wjg-tone-success-text)', fontSize: '0.82rem', fontWeight: 700 }}>
            Todo el inventario de vitrina, resinas y filamentos se encuentra sobre el umbral crítico.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '10px' }}>
            {metrics.stockCritico.slice(0, 12).map(item => {
              const isZero = item.stockActual <= 0;
              return (
                <div
                  key={item.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: isZero ? 'var(--wjg-tone-danger-bg)' : 'var(--wjg-tone-warning-bg)',
                    border: `1px solid ${isZero ? 'var(--wjg-tone-danger-border)' : 'var(--wjg-tone-warning-border)'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      <Package size={13} color={isZero ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-warning-text)'} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.nombre}</span>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {item.detalle} (mín. {item.umbralCritico} {item.unidad})
                    </div>
                  </div>
                  <span className="tabular-nums" style={{ fontSize: '0.84rem', fontWeight: 900, color: isZero ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-warning-text)', flexShrink: 0 }}>
                    {item.stockActual} {item.unidad}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
