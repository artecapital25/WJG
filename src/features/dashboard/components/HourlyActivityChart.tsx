import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { HourlyActivityPoint } from '../utils/dashboardMetricsHelper';

interface HourlyActivityChartProps {
  data: HourlyActivityPoint[];
  horaPico: HourlyActivityPoint | null;
}

export const HourlyActivityChart: React.FC<HourlyActivityChartProps> = ({ data, horaPico }) => {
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
            Pedidos por Hora (24h)
          </h4>
          <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Actividad horaria de ventas POS y cotizaciones confirmadas
          </p>
        </div>
        {horaPico ? (
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              padding: '3px 9px',
              borderRadius: '999px',
              background: 'var(--wjg-tone-purple-bg)',
              color: 'var(--wjg-tone-purple-text)',
              border: '1px solid var(--wjg-tone-purple-border)',
            }}
          >
            Hora pico: {horaPico.etiqueta} ({horaPico.pedidos} ped.)
          </span>
        ) : (
          <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>Sin marcas horarias aún</span>
        )}
      </div>

      <div style={{ width: '100%', height: '220px', minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.14)" vertical={false} />
            <XAxis
              dataKey="etiqueta"
              tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              interval={2}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--bg-surface)',
                border: '1px solid rgba(168, 85, 247, 0.45)',
                borderRadius: '10px',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
              }}
              formatter={(value: unknown, _name: unknown, props: { payload?: HourlyActivityPoint }) => {
                const pt = props?.payload;
                const totalStr = pt ? `$${pt.totalCOP.toLocaleString('es-CO')}` : '$0';
                return [`${Number(value) || 0} pedidos (${totalStr})`, 'Actividad'];
              }}
            />
            <Bar dataKey="pedidos" radius={[5, 5, 0, 0]} isAnimationActive={false}>
              {data.map(entry => {
                const isPeak = horaPico && entry.hora === horaPico.hora;
                return (
                  <Cell
                    key={`h-${entry.hora}`}
                    fill={isPeak ? '#a855f7' : entry.pedidos > 0 ? '#38bdf8' : 'rgba(148, 163, 184, 0.25)'}
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
