import React from 'react';
import { Archive, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { WjgBadge, WjgButton } from '../ui';

export type ArchivedSubFilter = 'todos' | 'entregados' | 'cancelados';

export interface ArchivedOrdersAccordionProps {
  isOpen: boolean;
  onToggle: () => void;
  totalCount: number;
  deliveredCount: number;
  canceledCount: number;
  subFilter: ArchivedSubFilter;
  onSubFilterChange: (next: ArchivedSubFilter) => void;
  hasSearchQuery?: boolean;
  onOpenFinanceArchive?: () => void;
  entityLabel?: string;
  children: React.ReactNode;
}

export const ArchivedOrdersAccordion: React.FC<ArchivedOrdersAccordionProps> = ({
  isOpen,
  onToggle,
  totalCount,
  deliveredCount,
  canceledCount,
  subFilter,
  onSubFilterChange,
  hasSearchQuery = false,
  onOpenFinanceArchive,
  entityLabel = 'registros',
  children,
}) => {
  if (totalCount === 0 && !hasSearchQuery) {
    return null;
  }

  return (
    <div
      className="glass-card"
      style={{
        marginTop: '20px',
        padding: 0,
        borderColor: hasSearchQuery && totalCount > 0
          ? 'rgba(56, 189, 248, 0.45)'
          : 'rgba(148, 163, 184, 0.25)',
        overflow: 'hidden',
      }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        style={{
          padding: '14px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
          cursor: 'pointer',
          background: isOpen
            ? 'rgba(15, 23, 42, 0.65)'
            : 'rgba(15, 23, 42, 0.38)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.32)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#34d399',
              flexShrink: 0,
            }}
          >
            <Archive size={17} />
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 800, fontSize: '0.96rem', color: '#f8fafc' }}>
                Entregados y Cancelados ({totalCount})
              </span>
              {deliveredCount > 0 && (
                <WjgBadge variant="success">✅ {deliveredCount} entregados 100%</WjgBadge>
              )}
              {canceledCount > 0 && (
                <WjgBadge variant="neutral">🚫 {canceledCount} cancelados</WjgBadge>
              )}
              {hasSearchQuery && totalCount > 0 && (
                <WjgBadge variant="cyan">🔎 {totalCount} coincidencia(s)</WjgBadge>
              )}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Pedidos saldados y entregados al 100%, más cancelados o no aceptados fuera de la cola pendiente.
            </div>
          </div>
        </div>

        <div
          style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}
          onClick={(e) => e.stopPropagation()}
        >
          {onOpenFinanceArchive && (
            <WjgButton
              type="button"
              size="sm"
              variant="secondary"
              rightIcon={<ExternalLink size={13} />}
              onClick={onOpenFinanceArchive}
              title="Abrir el archivo completo de Entregados y Cancelados en Finanzas"
            >
              Ver en Finanzas
            </WjgButton>
          )}
          <WjgButton
            type="button"
            size="sm"
            variant="ghost"
            rightIcon={isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            onClick={onToggle}
          >
            {isOpen ? 'Ocultar' : 'Desplegar'}
          </WjgButton>
        </div>
      </div>

      {isOpen && (
        <div
          style={{
            padding: '14px 16px 16px',
            borderTop: '1px solid rgba(255, 255, 255, 0.07)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <WjgButton
              type="button"
              size="sm"
              variant={subFilter === 'todos' ? 'primary' : 'secondary'}
              onClick={() => onSubFilterChange('todos')}
              style={{ minHeight: '32px', padding: '4px 10px', fontSize: '0.76rem' }}
            >
              Todos ({totalCount})
            </WjgButton>
            <WjgButton
              type="button"
              size="sm"
              variant={subFilter === 'entregados' ? 'cyan' : 'secondary'}
              onClick={() => onSubFilterChange('entregados')}
              style={{ minHeight: '32px', padding: '4px 10px', fontSize: '0.76rem' }}
            >
              ✅ Entregados 100% ({deliveredCount})
            </WjgButton>
            <WjgButton
              type="button"
              size="sm"
              variant={subFilter === 'cancelados' ? 'warning' : 'secondary'}
              onClick={() => onSubFilterChange('cancelados')}
              style={{ minHeight: '32px', padding: '4px 10px', fontSize: '0.76rem' }}
            >
              🚫 Cancelados / No aceptados ({canceledCount})
            </WjgButton>
          </div>

          {totalCount === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              No hay {entityLabel} en Entregados y Cancelados con el filtro actual.
            </div>
          ) : (
            children
          )}
        </div>
      )}
    </div>
  );
};
