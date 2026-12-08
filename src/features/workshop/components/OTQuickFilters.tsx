import React from 'react';
import { ETAPAS } from '../utils/workshopUtils';
import { OrdenTrabajo } from '../../../types';
import { UsuarioTaller } from '../../../types/usuarios.types';
import { WjgSelect } from '../../../components/ui/WjgSelect';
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
  const activas = activasCount || ordenes.filter(o => o.estado !== 'Entregado').length;
  const entregadas = entregadasCount || ordenes.filter(o => o.estado === 'Entregado').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
      <div className="etapas-grid-mobile" style={{ marginBottom: 0 }}>
      <button 
        className={`btn btn-sm ${filtroEstado === 'todos' ? 'btn-cyan' : 'btn-secondary'}`}
        onClick={() => setFiltroEstado('todos')}
      >
        Activas en Taller ({activas})
      </button>
      <button 
        className={`btn btn-sm ${filtroEstado === 'con_saldo' ? 'btn-primary' : 'btn-secondary'}`}
        onClick={() => setFiltroEstado('con_saldo')}
        style={{
          background: filtroEstado === 'con_saldo' ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.08)',
          borderColor: filtroEstado === 'con_saldo' ? '#f87171' : 'rgba(239, 68, 68, 0.35)',
          color: '#f87171',
          fontWeight: 800,
          whiteSpace: 'nowrap'
        }}
      >
        🔴 Con Saldo ({conSaldoCount})
      </button>
      <button
        className={`btn btn-sm ${filtroEstado === 'estancadas' ? 'btn-primary' : 'btn-secondary'}`}
        onClick={() => setFiltroEstado('estancadas')}
        style={{
          background: filtroEstado === 'estancadas' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(245, 158, 11, 0.08)',
          borderColor: filtroEstado === 'estancadas' ? '#fbbf24' : 'rgba(245, 158, 11, 0.35)',
          color: '#fbbf24',
          fontWeight: 800,
          whiteSpace: 'nowrap'
        }}
      >
        🚨 Estancadas &gt;3d ({estancadasCount})
      </button>
      {ETAPAS.map(etapa => {
        const count = ordenes.filter(o => o.estado === etapa).length;
        return (
          <button 
            key={etapa}
            className={`btn btn-sm ${filtroEstado === etapa ? 'btn-cyan' : 'btn-secondary'}`}
            onClick={() => setFiltroEstado(etapa)}
            style={{ whiteSpace: 'nowrap' }}
          >
            {etapa} ({count})
          </button>
        );
      })}
      <button 
        className={`btn btn-sm ${filtroEstado === 'entregadas' ? 'btn-primary' : 'btn-secondary'}`}
        onClick={() => setFiltroEstado('entregadas')}
        style={{
          background: filtroEstado === 'entregadas' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(16, 185, 129, 0.08)',
          borderColor: filtroEstado === 'entregadas' ? '#10b981' : 'rgba(16, 185, 129, 0.35)',
          color: '#34d399',
          fontWeight: 800,
          whiteSpace: 'nowrap'
        }}
      >
        📦 Entregadas ({entregadas})
      </button>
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
          <span style={{ fontSize: '0.72rem', color: '#34d399', fontWeight: 700 }}>
            🛠️ Taller asignado: Juan
          </span>
        </div>
      )}
    </div>
  );
});

OTQuickFilters.displayName = 'OTQuickFilters';
