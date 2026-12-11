import React from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { CategorySlicePoint } from '../utils/dashboardMetricsHelper';

interface CategoryDonutChartProps {
  data: CategorySlicePoint[];
}

export const CategoryDonutChart: React.FC<CategoryDonutChartProps> = ({ data }) => {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div
      className="glass-card"
      style={{
        margin: 0,
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        minWidth: 0,
      }}
    >
      <div>
        <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
          Ventas por Línea &amp; Tecnología
        </h4>
        <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
          Distribución del facturado entre POS Vitrina, OT y Cotizaciones SLA/FDM
        </p>
      </div>

      {data.length === 0 ? (
        <div style={{ padding: '36px 12px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '0.82rem' }}>
          Sin ventas confirmadas para graficar por línea.
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ width: '175px', height: '175px', flexShrink: 0, margin: '0 auto' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                >
                  {data.map(entry => (
                    <Cell key={entry.name} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-active)',
                    borderRadius: '10px',
                    color: 'var(--text-main)',
                    fontSize: '0.78rem',
                  }}
                  formatter={(value: unknown) => [`$${(Number(value) || 0).toLocaleString('es-CO')}`, 'Facturado']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', flex: '1 1 200px', minWidth: 0 }}>
            {data.map(slice => {
              const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
              return (
                <div
                  key={slice.name}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.78rem',
                    padding: '4px 8px',
                    borderRadius: '8px',
                    background: 'rgba(148, 163, 184, 0.08)',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, color: 'var(--text-main)' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: slice.color, flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {slice.name}
                    </span>
                  </span>
                  <span className="tabular-nums" style={{ fontWeight: 800, color: slice.color, flexShrink: 0 }}>
                    {pct}% · ${slice.value.toLocaleString('es-CO')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
