import React from 'react';
import { ETAPAS } from '../utils/workshopUtils';
import { OrdenTrabajo } from '../../../types';
import { UsuarioTaller } from '../../../types/usuarios.types';
import { WjgSelect } from '../../../components/ui/WjgSelect';
import { WjgButton } from '../../../components/ui';
import { getOwnerFilterOptions } from '../../../utils/salesOwnership';

interface OTQuickFiltersProps {
  ordenes: OrdenTrabajo[];
  filtroEstado: string;
  setFiltroEstado: (estado: string) => void;
  filtroResponsable?: string;
  setFiltroResponsable?: (resp: string) => void;
  usuarios?: UsuarioTaller[];
  activeOperator?: string;
  conSaldoCount: number;
  entregadasCount?: number;
  activasCount?: number;
  estancadasCount?: number;
}

export const OTQuickFilters: React.FC<OTQuickFiltersProps> = React.memo(({
  ordenes,
  filtroEstado,
  setFiltroEstado,
  filtroResponsable = 'todos',
  setFiltroResponsable,
  usuarios = [],
  activeOperator,
  conSaldoCount,
  entregadasCount = 0,
  activasCount = 0,
  estancadasCount = 0
}) => {
  const activas = activasCount;
  const entregadas = entregadasCount;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
      <div className="etapas-grid-mobile" style={{ marginBottom: 0 }}>
      <WjgButton
        type="button"
        variant={filtroEstado === 'todos' ? 'cyan' : 'secondary'}
        size="sm"
        onClick={() => setFiltroEstado('todos')}
      >
        Activas en Taller ({activas})
      </WjgButton>
      <WjgButton
        type="button"
        variant={filtroEstado === 'con_saldo' ? 'danger' : 'secondary'}
        size="sm"
        onClick={() => setFiltroEstado('con_saldo')}
        style={{
          color: filtroEstado === 'con_saldo' ? '#fff' : 'var(--wjg-tone-danger-text)',
          borderColor: 'var(--wjg-tone-danger-border)',
          fontWeight: 800,
          whiteSpace: 'nowrap'
        }}
      >
        🔴 Con Saldo ({conSaldoCount})
      </WjgButton>
      <WjgButton
        type="button"
        variant={filtroEstado === 'estancadas' ? 'warning' : 'secondary'}
        size="sm"
        onClick={() => setFiltroEstado('estancadas')}
        style={{
          color: filtroEstado === 'estancadas' ? '#fff' : 'var(--wjg-tone-warning-text)',
          borderColor: 'var(--wjg-tone-warning-border)',
          fontWeight: 800,
          whiteSpace: 'nowrap'
        }}
      >
        🚨 Estancadas &gt;3d ({estancadasCount})
      </WjgButton>
      {ETAPAS.map(etapa => {
        const count = ordenes.filter(o => o.estado === etapa).length;
        return (
          <WjgButton
            key={etapa}
            type="button"
            variant={filtroEstado === etapa ? 'cyan' : 'secondary'}
            size="sm"
            onClick={() => setFiltroEstado(etapa)}
            style={{ whiteSpace: 'nowrap' }}
          >
            {etapa} ({count})
          </WjgButton>
        );
      })}
      <WjgButton
        type="button"
        variant={filtroEstado === 'entregadas' ? 'save' : 'secondary'}
        size="sm"
        onClick={() => setFiltroEstado('entregadas')}
        style={{
          color: filtroEstado === 'entregadas' ? '#fff' : 'var(--wjg-tone-success-text)',
          borderColor: 'var(--wjg-tone-success-border)',
          fontWeight: 800,
          whiteSpace: 'nowrap'
        }}
      >
        📦 Entregadas c/ Saldo ({entregadas})
      </WjgButton>
      </div>

      {setFiltroResponsable && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            👤 Responsable de venta:
          </span>
          <div style={{ minWidth: '215px', maxWidth: '280px' }}>
            <WjgSelect
              compact
              value={filtroResponsable}
              onChange={setFiltroResponsable}
              options={getOwnerFilterOptions(usuarios, activeOperator)}
            />
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>
            🛠️ Taller asignado: Juan
          </span>
        </div>
      )}
    </div>
  );
});

OTQuickFilters.displayName = 'OTQuickFilters';
