import React from 'react';
import { LayoutGrid, ShoppingBag, Box, TrendingUp, Settings, Wrench } from 'lucide-react';

export type HubType = 'inicio' | 'ventas' | 'taller' | 'finanzas' | 'gestion' | 'herramientas';

interface BottomNavBarProps {
  activeHub: HubType;
  onSelectHub: (hub: HubType) => void;
  pendingQuotesCount?: number;
  activeOTsCount?: number;
  pendingDebtsCount?: number;
  allowedHubs?: HubType[];
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeHub,
  onSelectHub,
  pendingQuotesCount = 0,
  activeOTsCount = 0,
  pendingDebtsCount = 0,
  allowedHubs
}) => {
  const allHubs: {
    id: HubType;
    label: string;
    icon: React.ComponentType<{ size?: number; color?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'inicio',
      label: 'Inicio',
      icon: LayoutGrid,
    },
    {
      id: 'ventas',
      label: 'Ventas',
      icon: ShoppingBag,
      badge: pendingQuotesCount,
    },
    {
      id: 'taller',
      label: 'Taller',
      icon: Box,
      badge: activeOTsCount,
    },
    {
      id: 'finanzas',
      label: 'Finanzas',
      icon: TrendingUp,
      badge: pendingDebtsCount,
    },
    {
      id: 'gestion',
      label: 'Gestión',
      icon: Settings,
    },
    {
      id: 'herramientas',
      label: 'Herram.',
      icon: Wrench,
    },
  ];

  const hubs = allowedHubs && allowedHubs.length > 0 
    ? allHubs.filter(h => h.id === 'inicio' || allowedHubs.includes(h.id))
    : allHubs;

  return (
    <nav
      className="wjg-bottom-nav"
      aria-label="Navegación principal"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: '66px',
        padding: '0 4px env(safe-area-inset-bottom, 0px)',
        zIndex: 100,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '820px',
          height: '100%',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, hubs.length)}, minmax(0, 1fr))`,
          alignItems: 'center',
        }}
      >
        {hubs.map((hub) => {
          const Icon = hub.icon;
          const isActive = activeHub === hub.id;

          return (
            <button
              key={hub.id}
              type="button"
              className={`wjg-bottom-nav-item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectHub(hub.id)}
              style={{
                width: '100%',
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '3px',
                height: '100%',
                minHeight: '48px',
                border: 'none',
                cursor: 'pointer',
                padding: '6px 2px',
                position: 'relative',
              }}
            >
              <div style={{ position: 'relative' }}>
                <Icon size={20} color="currentColor" />
                {hub.badge !== undefined && hub.badge > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-6px',
                      right: '-11px',
                      background: isActive
                        ? 'linear-gradient(135deg, #1b62b1 0%, #38bdf8 100%)'
                        : '#ef4444',
                      color: '#ffffff',
                      borderRadius: '9999px',
                      fontSize: '0.64rem',
                      fontWeight: 800,
                      fontVariantNumeric: 'tabular-nums',
                      minWidth: '17px',
                      height: '17px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 4px',
                      border: '1px solid var(--bg-main)',
                    }}
                  >
                    {hub.badge}
                  </span>
                )}
              </div>
              <span
                className="wjg-bottom-nav-label"
                style={{
                  fontSize: 'clamp(0.62rem, 2.3vw, 0.72rem)',
                  fontFamily: isActive ? 'var(--font-display)' : 'var(--font-body)',
                  fontWeight: isActive ? 800 : 500,
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {hub.label}
              </span>
              {isActive && (
                <span
                  style={{
                    position: 'absolute',
                    top: 0,
                    width: '32px',
                    height: '3px',
                    background: 'linear-gradient(90deg, #1b62b1 0%, #38bdf8 100%)',
                    borderRadius: '0 0 6px 6px',
                    boxShadow: '0 2px 10px rgba(56, 189, 248, 0.65)',
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
