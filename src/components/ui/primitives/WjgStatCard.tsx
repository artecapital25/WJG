import React from 'react';

export interface WjgStatCardProps {
  label: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  accentColor?: string;
  trend?: number;
  trendLabel?: string;
  style?: React.CSSProperties;
}

export const WjgStatCard: React.FC<WjgStatCardProps> = ({
  label,
  value,
  subtitle,
  icon,
  accentColor = 'var(--brand-cyan)',
  trend,
  trendLabel,
  style,
}) => {
  const hasTrend = typeof trend === 'number' && Number.isFinite(trend);
  const trendPositive = hasTrend && trend >= 0;
  const trendColor = trendPositive ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-danger-text)';
  const trendBg = trendPositive ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-danger-bg)';
  const trendBorder = trendPositive ? 'var(--wjg-tone-success-border)' : 'var(--wjg-tone-danger-border)';

  return (
    <div
      className="glass-card"
      style={{
        margin: 0,
        padding: '14px 16px',
        borderColor: 'var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        ...style,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          {label}
        </span>
        {icon && <span style={{ color: accentColor }}>{icon}</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div
          className="tabular-nums"
          style={{
            fontSize: '1.35rem',
            fontWeight: 900,
            fontFamily: 'var(--font-display)',
            color: accentColor,
            lineHeight: 1.1,
          }}
        >
          {value}
        </div>
        {hasTrend && (
          <span
            className="tabular-nums"
            style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '2px 7px',
              borderRadius: '999px',
              color: trendColor,
              background: trendBg,
              border: `1px solid ${trendBorder}`,
              whiteSpace: 'nowrap',
            }}
            title={trendLabel}
          >
            {trendPositive ? '+' : ''}{trend.toFixed(1)}%
          </span>
        )}
      </div>
      {(subtitle || trendLabel) && (
        <div style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', display: 'flex', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
          <span>{subtitle}</span>
          {trendLabel && hasTrend && <span style={{ color: trendColor, fontWeight: 600 }}>{trendLabel}</span>}
        </div>
      )}
    </div>
  );
};
