import React from 'react';

export type WjgBadgeVariant = 'neutral' | 'info' | 'cyan' | 'success' | 'warning' | 'danger' | 'purple';

export interface WjgBadgeProps {
  children: React.ReactNode;
  variant?: WjgBadgeVariant;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}

const BADGE_PALETTE: Record<WjgBadgeVariant, { color: string; bg: string; border: string }> = {
  neutral: {
    color: 'var(--wjg-tone-neutral-text)',
    bg: 'var(--wjg-tone-neutral-bg)',
    border: 'var(--wjg-tone-neutral-border)',
  },
  info: {
    color: 'var(--wjg-tone-info-text)',
    bg: 'var(--wjg-tone-info-bg)',
    border: 'var(--wjg-tone-info-border)',
  },
  cyan: {
    color: 'var(--wjg-tone-cyan-text)',
    bg: 'var(--wjg-tone-cyan-bg)',
    border: 'var(--wjg-tone-cyan-border)',
  },
  success: {
    color: 'var(--wjg-tone-success-text)',
    bg: 'var(--wjg-tone-success-bg)',
    border: 'var(--wjg-tone-success-border)',
  },
  warning: {
    color: 'var(--wjg-tone-warning-text)',
    bg: 'var(--wjg-tone-warning-bg)',
    border: 'var(--wjg-tone-warning-border)',
  },
  danger: {
    color: 'var(--wjg-tone-danger-text)',
    bg: 'var(--wjg-tone-danger-bg)',
    border: 'var(--wjg-tone-danger-border)',
  },
  purple: {
    color: 'var(--wjg-tone-purple-text)',
    bg: 'var(--wjg-tone-purple-bg)',
    border: 'var(--wjg-tone-purple-border)',
  },
};

export const WjgBadge: React.FC<WjgBadgeProps> = ({
  children,
  variant = 'neutral',
  icon,
  style,
  className = '',
}) => {
  const palette = BADGE_PALETTE[variant];
  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '3px 9px',
        borderRadius: '9999px',
        fontSize: '0.72rem',
        fontWeight: 700,
        backgroundColor: palette.bg,
        border: `1px solid ${palette.border}`,
        color: palette.color,
        whiteSpace: 'normal',
        maxWidth: '100%',
        lineHeight: 1.25,
        wordBreak: 'break-word',
        ...style,
      }}
    >
      {icon}
      {children}
    </span>
  );
};
