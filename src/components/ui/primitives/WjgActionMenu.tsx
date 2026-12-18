import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { WjgButton, type WjgButtonSize, type WjgButtonVariant } from './WjgButton';

export type WjgActionMenuTone = 'default' | 'cyan' | 'success' | 'warning' | 'danger';

export interface WjgActionMenuItem {
  id: string;
  label: string;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: WjgActionMenuTone;
  disabled?: boolean;
  title?: string;
  dividerBefore?: boolean;
  onClick: () => void;
}

export interface WjgActionMenuProps {
  items: WjgActionMenuItem[];
  triggerLabel?: string;
  ariaLabel?: string;
  title?: string;
  variant?: WjgButtonVariant;
  size?: WjgButtonSize;
  disabled?: boolean;
  align?: 'right' | 'left';
}

const TONE_COLOR: Record<WjgActionMenuTone, string> = {
  default: '#e2e8f0',
  cyan: '#38bdf8',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f87171',
};

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

export const WjgActionMenu: React.FC<WjgActionMenuProps> = ({
  items,
  triggerLabel = 'Más',
  ariaLabel = 'Más acciones',
  title = 'Ver todas las acciones',
  variant = 'secondary',
  size = 'sm',
  disabled = false,
  align = 'right',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState<MenuPosition | null>(null);
  const triggerWrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const visibleItems = items.filter(Boolean);

  const updatePosition = useCallback(() => {
    const el = triggerWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const margin = 8;

    const width = Math.min(viewportW - margin * 2, 260);
    const estimatedHeight = Math.min(380, Math.max(88, visibleItems.length * 46 + 16));
    const spaceBelow = viewportH - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    const openUpward = spaceBelow < Math.min(estimatedHeight, 220) && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(140, Math.min(380, availableSpace - 8));

    let left = align === 'right' ? rect.right - width : rect.left;
    if (left + width > viewportW - margin) {
      left = Math.max(margin, viewportW - margin - width);
    }
    if (left < margin) {
      left = margin;
    }

    const top = openUpward
      ? Math.max(margin, rect.top - Math.min(maxHeight, estimatedHeight) - 6)
      : rect.bottom + 6;

    setPos({ top, left, width, maxHeight });
  }, [align, visibleItems.length]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      const target = ev.target as Node | null;
      if (!target) return;
      if (triggerWrapRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' || ev.key === 'Tab') {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = (ev: Event) => {
      if (ev.type === 'scroll' && menuRef.current?.contains(ev.target as Node)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  if (visibleItems.length === 0) return null;

  const menuPortal =
    isOpen && pos
      ? createPortal(
          <div
            ref={menuRef}
            className="wjg-select-popover"
            role="menu"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              maxHeight: `${pos.maxHeight}px`,
              zIndex: 100000,
              padding: '6px',
              overflowY: 'auto',
              background: '#0b1329',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              borderRadius: '12px',
              boxShadow: '0 14px 32px rgba(0, 0, 0, 0.72)',
            }}
          >
            {visibleItems.map((item, idx) => {
              const color = item.disabled
                ? 'rgba(148, 163, 184, 0.45)'
                : TONE_COLOR[item.tone || 'default'];
              return (
                <React.Fragment key={item.id}>
                  {item.dividerBefore && idx > 0 && (
                    <div
                      style={{
                        height: '1px',
                        background: 'rgba(255, 255, 255, 0.08)',
                        margin: '4px 6px',
                      }}
                    />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    title={item.title}
                    onClick={() => {
                      if (item.disabled) return;
                      setIsOpen(false);
                      item.onClick();
                    }}
                    style={{
                      width: '100%',
                      minHeight: '42px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'transparent',
                      color,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      textAlign: 'left',
                      cursor: item.disabled ? 'not-allowed' : 'pointer',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!item.disabled) {
                        e.currentTarget.style.background = 'rgba(56, 189, 248, 0.14)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    {item.icon && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                        {item.icon}
                      </span>
                    )}
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </span>
                      {item.subtitle && (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 500,
                            color: '#94a3b8',
                            marginTop: '1px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.subtitle}
                        </span>
                      )}
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={triggerWrapRef} style={{ display: 'inline-flex', position: 'relative' }}>
      <WjgButton
        type="button"
        variant={variant}
        size={size}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        leftIcon={<MoreHorizontal size={15} />}
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          borderColor: isOpen ? 'rgba(56, 189, 248, 0.55)' : undefined,
        }}
      >
        {triggerLabel ? <span>{triggerLabel}</span> : null}
      </WjgButton>
      {menuPortal}
    </div>
  );
};
