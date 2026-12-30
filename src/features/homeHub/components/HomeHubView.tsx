import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  BookUser,
  Box,
  Calculator,
  Calendar,
  CheckSquare,
  ClipboardList,
  CreditCard,
  FileText,
  Kanban,
  Layers,
  Lock,
  Megaphone,
  MessageSquare,
  Package,
  Radar,
  SearchCheck,
  Settings,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import { WjgBadge, WjgEmptyState, WjgSearchInput, toast } from '../../../components/ui';
import type { TabType } from '../../../types';
import type { HubType } from '../../../components/ui/BottomNavBar';
import { buildHomeHubModel } from '../utils/buildHomeHubMetrics';
import type {
  HomeHubId,
  HomeHubLiveData,
  HomeModuleIconName,
  HomeModuleTile,
} from '../types/homeHub.types';

interface HomeHubViewProps {
  activeOperator: string;
  data: HomeHubLiveData;
  canAccessHub: (hub: HubType) => boolean;
  canAccessTab: (tab: TabType) => boolean;
  onNavigate: (tab: TabType, hub: HubType) => void;
}

const MODULE_ICONS: Record<HomeModuleIconName, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  calculator: Calculator,
  'file-text': FileText,
  zap: Zap,
  radar: Radar,
  truck: Truck,
  kanban: Kanban,
  'check-square': CheckSquare,
  package: Package,
  layers: Layers,
  box: Box,
  calendar: Calendar,
  'search-check': SearchCheck,
  'bar-chart': BarChart3,
  'credit-card': CreditCard,
  wallet: Wallet,
  'clipboard-list': ClipboardList,
  users: Users,
  'book-user': BookUser,
  'message-square': MessageSquare,
  megaphone: Megaphone,
  'book-open': BookOpen,
  settings: Settings,
  wrench: Wrench,
};

const HUB_ICONS: Record<HomeHubId, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  ventas: ShoppingBag,
  taller: Box,
  finanzas: TrendingUp,
  gestion: Settings,
  herramientas: Wrench,
};

const HUB_FILTER_LABELS: { id: 'todos' | HomeHubId; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'ventas', label: 'Ventas' },
  { id: 'taller', label: 'Taller' },
  { id: 'finanzas', label: 'Finanzas' },
  { id: 'gestion', label: 'Gestión' },
  { id: 'herramientas', label: 'Herramientas' },
];

function getGreetingByHour(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function formatCOPShort(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  if (safe >= 1_000_000) {
    return `$${(safe / 1_000_000).toFixed(safe % 1_000_000 === 0 ? 0 : 1).replace('.', ',')}M`;
  }
  return `$${safe.toLocaleString('es-CO')}`;
}

export const HomeHubView: React.FC<HomeHubViewProps> = ({
  activeOperator,
  data,
  canAccessHub,
  canAccessTab,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHubFilter, setSelectedHubFilter] = useState<'todos' | HomeHubId>('todos');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const model = useMemo(() => buildHomeHubModel(data), [data]);

  const operatorFirstName = useMemo(() => {
    const clean = (activeOperator || 'Equipo').trim();
    if (clean === 'ADMIN_COBRANZAS') return 'Admin';
    return clean.split(/\s+/)[0] || clean;
  }, [activeOperator]);

  const formattedDate = useMemo(() => {
    try {
      const label = new Intl.DateTimeFormat('es-CO', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(new Date());
      return label.charAt(0).toUpperCase() + label.slice(1);
    } catch {
      return '';
    }
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesSearch = (tile: HomeModuleTile): boolean => {
    if (!normalizedQuery) return true;
    return (
      tile.title.toLowerCase().includes(normalizedQuery) ||
      tile.description.toLowerCase().includes(normalizedQuery) ||
      tile.metricLabel.toLowerCase().includes(normalizedQuery) ||
      tile.hub.toLowerCase().includes(normalizedQuery) ||
      tile.keywords.some(kw => kw.toLowerCase().includes(normalizedQuery))
    );
  };

  const visibleQuickAccess = useMemo(
    () => model.quickAccess.filter(matchesSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model.quickAccess, normalizedQuery]
  );

  const visibleGroups = useMemo(() => {
    return model.groups
      .filter(group => selectedHubFilter === 'todos' || group.id === selectedHubFilter)
      .map(group => ({
        ...group,
        tiles: group.tiles.filter(matchesSearch),
      }))
      .filter(group => group.tiles.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.groups, selectedHubFilter, normalizedQuery]);

  // Revelado suave de secciones estilo Scroll Craft ligero (con fallback inmediato)
  useEffect(() => {
    const allSectionKeys = ['quick', ...model.groups.map(g => g.id)];
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      const next: Record<string, boolean> = {};
      allSectionKeys.forEach(k => { next[k] = true; });
      setRevealedIds(next);
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const key = entry.target.getAttribute('data-reveal-key');
            if (key) {
              setRevealedIds(prev => (prev[key] ? prev : { ...prev, [key]: true }));
              observer.unobserve(entry.target);
            }
          }
        });
      },
      { rootMargin: '0px 0px -24px 0px', threshold: 0.04 }
    );

    allSectionKeys.forEach(key => {
      const el = sectionRefs.current[key];
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [model.groups, selectedHubFilter, normalizedQuery]);

  const handleTileClick = (tile: HomeModuleTile, allowed: boolean) => {
    if (!allowed) {
      toast.info(`Acceso restringido: tu perfil no tiene permiso para "${tile.title}".`);
      return;
    }
    onNavigate(tile.tab, tile.hub);
  };

  const handlePulseClick = (tab: Exclude<TabType, 'inicio'>, hub: HomeHubId, label: string) => {
    const allowed = canAccessHub(hub) && canAccessTab(tab);
    if (!allowed) {
      toast.info(`Acceso restringido para "${label}".`);
      return;
    }
    onNavigate(tab, hub);
  };

  const renderTileCard = (tile: HomeModuleTile, idx: number, isQuick = false) => {
    const allowed = canAccessHub(tile.hub) && canAccessTab(tile.tab);
    const Icon = MODULE_ICONS[tile.iconName] || Box;
    const toneClass = allowed ? `is-tone-${tile.alertTone}` : 'is-locked';
    const showBadge = allowed && Boolean(tile.alertBadge);
    const badgeVariant =
      tile.alertTone === 'danger'
        ? 'danger'
        : tile.alertTone === 'warning'
          ? 'warning'
          : tile.alertTone === 'success'
            ? 'success'
            : tile.alertTone === 'purple'
              ? 'purple'
              : 'cyan';

    return (
      <button
        key={tile.id}
        type="button"
        className={`wjg-home-tile ${isQuick ? 'is-quick' : ''} ${toneClass}`}
        aria-disabled={!allowed}
        onClick={() => handleTileClick(tile, allowed)}
        style={{
          animationDelay: `${Math.min(idx * 28, 220)}ms`,
        }}
      >
        <div className="wjg-home-tile-top">
          <span className="wjg-home-tile-icon" aria-hidden="true">
            {allowed ? <Icon size={isQuick ? 19 : 17} strokeWidth={2.1} /> : <Lock size={16} strokeWidth={2.1} />}
          </span>
          {!allowed ? (
            <WjgBadge variant="neutral" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
              Bloqueado
            </WjgBadge>
          ) : showBadge ? (
            <WjgBadge variant={badgeVariant} style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
              {tile.alertBadge}
            </WjgBadge>
          ) : (
            <span className="wjg-home-tile-arrow" aria-hidden="true">
              <ArrowUpRight size={16} />
            </span>
          )}
        </div>

        <div className="wjg-home-tile-body">
          <h3 className="wjg-home-tile-title">{tile.title}</h3>
          <p className="wjg-home-tile-desc">{tile.description}</p>
        </div>

        <div className="wjg-home-tile-footer">
          <span className="wjg-home-tile-metric">{allowed ? tile.metricValue : '—'}</span>
          <span className="wjg-home-tile-metric-label">
            {allowed ? tile.metricLabel : 'Sin permiso'}
          </span>
        </div>
      </button>
    );
  };

  const hasAnyResults = visibleQuickAccess.length > 0 || visibleGroups.length > 0;

  return (
    <div className="wjg-home-hub">
      {/* Hero Compacto — Precision 3D Studio */}
      <section className="wjg-home-hero" aria-label="Resumen operativo del taller">
        <div className="wjg-home-hero-grid-bg" aria-hidden="true" />
        <div className="wjg-home-hero-content">
          <div className="wjg-home-hero-header">
            <div className="wjg-home-hero-heading">
              <span className="wjg-home-eyebrow">
                <Sparkles size={13} />
                <span>Centro de Operaciones • WJGEEKS 3D PRO</span>
              </span>
              <h1 className="wjg-home-title">
                {getGreetingByHour()}, {operatorFirstName}
              </h1>
              {formattedDate && <p className="wjg-home-date">{formattedDate}</p>}
            </div>

            <div className="wjg-home-search-wrap">
              <WjgSearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Buscar módulo (POS, stock, cobros...)"
                ariaLabel="Buscar apartado de la plataforma"
                compact
              />
            </div>
          </div>

          {/* Pulso operativo en vivo (4 indicadores clicables) */}
          <div className="wjg-home-pulse-grid">
            <button
              type="button"
              className="wjg-home-pulse-chip"
              onClick={() => handlePulseClick('workflow', 'taller', 'Kanban OTs')}
            >
              <span className="wjg-home-pulse-label">OTs Activas</span>
              <span className="wjg-home-pulse-value">{model.summary.activeOTsCount}</span>
              <span className="wjg-home-pulse-sub">
                {model.summary.readyToDeliverCount > 0
                  ? `${model.summary.readyToDeliverCount} lista(s) para entrega`
                  : 'En producción'}
              </span>
            </button>

            <button
              type="button"
              className={`wjg-home-pulse-chip ${model.summary.pendingDebtsCount > 0 ? 'is-warning' : 'is-success'}`}
              onClick={() => handlePulseClick('cuentas', 'finanzas', 'Cobranzas')}
            >
              <span className="wjg-home-pulse-label">Por Cobrar</span>
              <span className="wjg-home-pulse-value">{formatCOPShort(model.summary.pendingDebtsTotalCOP)}</span>
              <span className="wjg-home-pulse-sub">
                {model.summary.pendingDebtsCount > 0
                  ? `${model.summary.pendingDebtsCount} cuenta(s) pendiente(s)`
                  : 'Cartera al día'}
              </span>
            </button>

            <button
              type="button"
              className={`wjg-home-pulse-chip ${
                model.summary.stockOutCount > 0
                  ? 'is-danger'
                  : model.summary.stockAlertsCount > 0
                    ? 'is-warning'
                    : 'is-success'
              }`}
              onClick={() => handlePulseClick('stock', 'taller', 'Stock Vitrina')}
            >
              <span className="wjg-home-pulse-label">Alertas Stock</span>
              <span className="wjg-home-pulse-value">{model.summary.stockAlertsCount}</span>
              <span className="wjg-home-pulse-sub">
                {model.summary.stockOutCount > 0
                  ? `${model.summary.stockOutCount} agotado(s)`
                  : model.summary.stockAlertsCount > 0
                    ? 'Revisar bodega'
                    : 'Inventario óptimo'}
              </span>
            </button>

            <button
              type="button"
              className={`wjg-home-pulse-chip ${model.summary.pendingQuotesCount > 0 ? 'is-info' : ''}`}
              onClick={() => handlePulseClick('cotizaciones', 'ventas', 'Cotizaciones')}
            >
              <span className="wjg-home-pulse-label">Cotizaciones</span>
              <span className="wjg-home-pulse-value">{model.summary.pendingQuotesCount}</span>
              <span className="wjg-home-pulse-sub">
                {model.summary.pendingQuotesCount > 0 ? 'Por responder / aprobar' : 'Todo gestionado'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Barra Sticky de Navegación por Hub (Scroll Craft ligero) */}
      <div className="wjg-home-filter-bar" role="tablist" aria-label="Filtrar apartados por área">
        {HUB_FILTER_LABELS.map(item => {
          const isActive = selectedHubFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`wjg-home-filter-pill ${isActive ? 'is-active' : ''}`}
              onClick={() => setSelectedHubFilter(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {!hasAnyResults && (
        <WjgEmptyState
          title="No encontramos ese apartado"
          description={`No hay módulos que coincidan con "${searchQuery}". Prueba buscando "cotizador", "POS", "stock", "cobranzas" o "manual".`}
        />
      )}

      {/* Bloque 1: Accesos Rápidos (Bento Destacado) */}
      {selectedHubFilter === 'todos' && visibleQuickAccess.length > 0 && (
        <section
          ref={el => { sectionRefs.current.quick = el; }}
          data-reveal-key="quick"
          className={`wjg-home-section ${revealedIds.quick ? 'is-revealed' : ''}`}
          aria-label="Accesos rápidos"
        >
          <div className="wjg-home-section-head">
            <div>
              <h2 className="wjg-home-section-title">Accesos Rápidos</h2>
              <p className="wjg-home-section-sub">Los 6 apartados operativos más usados del día a día.</p>
            </div>
            <WjgBadge variant="cyan">{visibleQuickAccess.length} directos</WjgBadge>
          </div>
          <div className="wjg-home-bento-quick">
            {visibleQuickAccess.map((tile, idx) => renderTileCard(tile, idx, true))}
          </div>
        </section>
      )}

      {/* Bloque 2: Los 5 Hubs con acceso a las 21 pestañas */}
      {visibleGroups.map(group => {
        const HubIcon = HUB_ICONS[group.id] || Box;
        const isGroupUnlocked = canAccessHub(group.id);
        const isRevealed = Boolean(revealedIds[group.id]);

        return (
          <section
            key={group.id}
            ref={el => { sectionRefs.current[group.id] = el; }}
            data-reveal-key={group.id}
            className={`wjg-home-section ${isRevealed ? 'is-revealed' : ''}`}
            aria-label={group.title}
          >
            <div className="wjg-home-section-head">
              <div className="wjg-home-section-title-row">
                <span
                  className="wjg-home-hub-dot-icon"
                  style={{
                    color: isGroupUnlocked ? group.accentColor : 'var(--text-subtle)',
                    borderColor: isGroupUnlocked ? `${group.accentColor}44` : 'var(--border-subtle)',
                    backgroundColor: isGroupUnlocked ? `${group.accentColor}16` : 'var(--bg-elevated)',
                  }}
                  aria-hidden="true"
                >
                  {isGroupUnlocked ? <HubIcon size={17} strokeWidth={2.2} /> : <Lock size={15} />}
                </span>
                <div>
                  <h2 className="wjg-home-section-title">{group.title}</h2>
                  <p className="wjg-home-section-sub">{group.subtitle}</p>
                </div>
              </div>

              <div className="wjg-home-section-badges">
                {!isGroupUnlocked ? (
                  <WjgBadge variant="neutral">Área restringida</WjgBadge>
                ) : (
                  <>
                    {group.alertCount > 0 && (
                      <WjgBadge variant="warning">{group.alertCount} alerta(s)</WjgBadge>
                    )}
                    <WjgBadge variant="info">{group.tiles.length} módulos</WjgBadge>
                  </>
                )}
              </div>
            </div>

            <div className="wjg-home-bento-grid">
              {group.tiles.map((tile, idx) => renderTileCard(tile, idx, false))}
            </div>
          </section>
        );
      })}
    </div>
  );
};
