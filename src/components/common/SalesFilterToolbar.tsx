import React from 'react';
import { UserCheck, UserPlus, Users, X } from 'lucide-react';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { FiltroTipoCliente } from '../../utils/customerClassification';
import { getOwnerFilterOptions } from '../../utils/salesOwnership';
import {
  WjgButton,
  WjgCard,
  WjgSearchInput,
  WjgSelect,
  WjgTabs,
  type WjgTabOption
} from '../ui';

export interface SalesFilterToolbarProps {
  busqueda: string;
  onBusquedaChange: (val: string) => void;
  searchPlaceholder?: string;
  searchLabel?: string;
  filtroEstado: string;
  onFiltroEstadoChange: (estado: string) => void;
  estadoTabs: WjgTabOption<string>[];
  filtroTipoCliente: FiltroTipoCliente;
  onFiltroTipoClienteChange: (tipo: FiltroTipoCliente) => void;
  conteosTipoCliente: {
    todos: number;
    nuevos: number;
    recurrentes: number;
  };
  filtroResponsable: string;
  onFiltroResponsableChange: (responsable: string) => void;
  usuarios?: UsuarioTaller[];
  activeOperator?: string;
  extraSelects?: React.ReactNode;
  summaryText?: React.ReactNode;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export const SalesFilterToolbar: React.FC<SalesFilterToolbarProps> = ({
  busqueda,
  onBusquedaChange,
  searchPlaceholder = 'Buscar por cliente, producto o código...',
  searchLabel,
  filtroEstado,
  onFiltroEstadoChange,
  estadoTabs,
  filtroTipoCliente,
  onFiltroTipoClienteChange,
  conteosTipoCliente,
  filtroResponsable,
  onFiltroResponsableChange,
  usuarios = [],
  activeOperator,
  extraSelects,
  summaryText,
  hasActiveFilters = false,
  onClearFilters
}) => {
  return (
    <WjgCard
      padding="14px"
      style={{
        margin: '0 0 16px 0',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        overflow: 'hidden'
      }}
    >
      {/* Buscador + Selectores (Responsable y extras opcionales) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 195px), 1fr))',
          gap: '10px',
          alignItems: 'end',
          width: '100%',
          minWidth: 0
        }}
      >
        <div style={{ minWidth: 0 }}>
          <WjgSearchInput
            label={searchLabel}
            compact
            value={busqueda}
            onChange={onBusquedaChange}
            placeholder={searchPlaceholder}
          />
        </div>

        {extraSelects}

        <div style={{ minWidth: 0 }}>
          <label
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              marginBottom: '4px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Users size={13} color="#a855f7" />
            <span>RESPONSABLE</span>
          </label>
          <WjgSelect
            compact
            value={filtroResponsable}
            onChange={onFiltroResponsableChange}
            options={getOwnerFilterOptions(usuarios, activeOperator)}
          />
        </div>
      </div>

      {/* Segmentador rápido por Tipo de Cliente */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          marginTop: '12px',
          paddingTop: '10px',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          width: '100%',
          minWidth: 0
        }}
      >
        <span
          style={{
            fontSize: '0.74rem',
            fontWeight: 700,
            color: 'var(--text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <Users size={13} color="var(--brand-cyan)" />
          <span>CLIENTE:</span>
        </span>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
          <WjgButton
            type="button"
            size="sm"
            variant={filtroTipoCliente === 'todos' ? 'primary' : 'secondary'}
            onClick={() => onFiltroTipoClienteChange('todos')}
            style={{ padding: '4px 10px', fontSize: '0.76rem', minHeight: '32px' }}
          >
            Todos ({conteosTipoCliente.todos})
          </WjgButton>

          <WjgButton
            type="button"
            size="sm"
            variant={filtroTipoCliente === 'nuevos' ? 'primary' : 'secondary'}
            leftIcon={<UserPlus size={12} />}
            onClick={() => onFiltroTipoClienteChange('nuevos')}
            style={{
              padding: '4px 10px',
              fontSize: '0.76rem',
              minHeight: '32px',
              ...(filtroTipoCliente !== 'nuevos'
                ? { borderColor: 'rgba(16, 185, 129, 0.4)', color: '#34d399' }
                : {})
            }}
          >
            Nuevos ({conteosTipoCliente.nuevos})
          </WjgButton>

          <WjgButton
            type="button"
            size="sm"
            variant={filtroTipoCliente === 'recurrentes' ? 'primary' : 'secondary'}
            leftIcon={<UserCheck size={12} />}
            onClick={() => onFiltroTipoClienteChange('recurrentes')}
            style={{
              padding: '4px 10px',
              fontSize: '0.76rem',
              minHeight: '32px',
              ...(filtroTipoCliente !== 'recurrentes'
                ? { borderColor: 'rgba(59, 130, 246, 0.4)', color: '#60a5fa' }
                : {})
            }}
          >
            Recurrentes ({conteosTipoCliente.recurrentes})
          </WjgButton>
        </div>
      </div>

      {/* Pestañas de Estado unificadas con WjgTabs (2 cols simétricas en móvil) */}
      <div
        style={{
          marginTop: '12px',
          paddingTop: '10px',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          width: '100%',
          minWidth: 0
        }}
      >
        <WjgTabs
          tabs={estadoTabs}
          activeId={filtroEstado}
          onChange={onFiltroEstadoChange}
          variant="grid"
          style={{ marginBottom: 0, borderBottom: 'none', paddingBottom: 0 }}
        />
      </div>

      {/* Resumen opcional y botón limpiar filtros */}
      {(summaryText || (hasActiveFilters && onClearFilters)) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '10px',
            paddingTop: '10px',
            borderTop: '1px solid rgba(255,255,255,0.06)',
            flexWrap: 'wrap',
            gap: '8px',
            width: '100%',
            minWidth: 0
          }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', minWidth: 0 }}>
            {summaryText}
          </div>

          {hasActiveFilters && onClearFilters && (
            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<X size={13} />}
              onClick={onClearFilters}
              style={{ minHeight: '30px', padding: '4px 10px', fontSize: '0.74rem' }}
            >
              Limpiar filtros
            </WjgButton>
          )}
        </div>
      )}
    </WjgCard>
  );
};
