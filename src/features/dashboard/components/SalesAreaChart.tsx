import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { DailySalesPoint } from '../utils/dashboardMetricsHelper';

interface SalesAreaChartProps {
  data: DailySalesPoint[];
  mode: 'facturado' | 'pipeline';
  title: string;
  subtitle?: string;
}

const formatCompactCOP = (v: number): string => {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}k`;
  return `$${v}`;
};

export const SalesAreaChart: React.FC<SalesAreaChartProps> = ({ data, mode, title, subtitle }) => {
  const isFacturado = mode === 'facturado';
  const strokeColor = isFacturado ? '#38bdf8' : '#fbbf24';
  const gradientId = isFacturado ? 'wjgFacturadoGrad' : 'wjgPipelineGrad';
  const dataKey = isFacturado ? 'facturadoTotal' : 'pipelineTotal';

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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {title}
          </h4>
          {subtitle && (
            <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
        <span
          style={{
            fontSize: '0.7rem',
            fontWeight: 700,
            padding: '3px 9px',
            borderRadius: '999px',
            background: isFacturado ? 'var(--wjg-tone-cyan-bg)' : 'var(--wjg-tone-warning-bg)',
            color: isFacturado ? 'var(--wjg-tone-cyan-text)' : 'var(--wjg-tone-warning-text)',
            border: `1px solid ${isFacturado ? 'var(--wjg-tone-cyan-border)' : 'var(--wjg-tone-warning-border)'}`,
          }}
        >
          Últimos 30 días
        </span>
      </div>

      <div style={{ width: '100%', height: '240px', minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={strokeColor} stopOpacity={0.38} />
                <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.14)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval={4}
            />
            <YAxis
              tickFormatter={formatCompactCOP}
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--bg-surface)',
                border: `1px solid ${strokeColor}66`,
                borderRadius: '10px',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
              }}
              formatter={(value: unknown, _name: unknown, props: { payload?: DailySalesPoint }) => {
                const pt = props?.payload;
                const count = pt ? (isFacturado ? pt.pedidosFacturados : pt.pedidosPipeline) : 0;
                const num = Number(value) || 0;
                return [`$${num.toLocaleString('es-CO')} (${count} ped.)`, isFacturado ? 'Facturado' : 'Por Consolidar'];
              }}
              labelFormatter={(label: unknown) => `Fecha: ${String(label)}`}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={strokeColor}
              strokeWidth={2.5}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
              activeDot={{ r: 5, strokeWidth: 0, fill: strokeColor }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
