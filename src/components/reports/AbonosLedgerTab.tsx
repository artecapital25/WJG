import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wallet
} from 'lucide-react';
import type { PaymentRecord } from '../../types';
import { CloudSyncService } from '../../services/cloudSyncService';
import { detectarDuplicadosAbonos } from '../../services/inventoryDeductionHelper';
import { getBogotaDateString } from '../../utils/processRadarHelper';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgEmptyState,
  WjgModal,
  WjgNumberInput,
  WjgSearchInput,
  WjgSelect,
  WjgStatCard,
  WjgTabs,
  WjgTextArea,
  WjgTextInput,
  toast,
} from '../ui';

interface AbonosLedgerTabProps {
  abonos: PaymentRecord[];
  activeOperator?: string;
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const ORIGEN_OPTIONS = [
  { value: 'TODOS', label: 'Todos los orígenes' },
  { value: 'pos', label: 'POS Express' },
  { value: 'cotizacion', label: 'Cotización' },
  { value: 'taller', label: 'Orden de Trabajo' },
  { value: 'cuenta_cobro', label: 'Cuenta de Cobro' },
];

const ORIGEN_CREATE_OPTIONS = ORIGEN_OPTIONS.filter(o => o.value !== 'TODOS');

const METODO_OPTIONS = [
  { value: 'TODOS', label: 'Todos los medios de pago' },
  { value: 'Bre-B', label: 'Bre-B (Llave Única)' },
  { value: 'Nequi', label: 'Nequi' },
  { value: 'Efectivo', label: 'Efectivo' },
  { value: 'Transferencia', label: 'Transferencia / Otro' },
];

const METODO_EDIT_OPTIONS = METODO_OPTIONS.filter(o => o.value !== 'TODOS');

const TIPO_MOVIMIENTO_OPTIONS = [
  { value: 'INGRESO', label: 'Ingreso normal (Recaudo)' },
  { value: 'RETENIDO_CANCELACION', label: 'Retenido por cancelación de OT' },
  { value: 'AJUSTE', label: 'Ajuste contable manual' },
];

const ORIGEN_BADGE_MAP: Record<string, { label: string; variant: 'info' | 'cyan' | 'purple' | 'success' }> = {
  pos: { label: 'POS Express', variant: 'cyan' },
  cotizacion: { label: 'Cotización', variant: 'info' },
  taller: { label: 'Orden Trabajo', variant: 'purple' },
  cuenta_cobro: { label: 'Cuenta Cobro', variant: 'success' },
};

export const AbonosLedgerTab: React.FC<AbonosLedgerTabProps> = ({
  abonos,
  activeOperator = 'Taller',
  loading,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [filtroMetodo, setFiltroMetodo] = useState('TODOS');
  const [filtroOrigen, setFiltroOrigen] = useState('TODOS');
  const [filtroTipoMov, setFiltroTipoMov] = useState<'TODOS' | 'INGRESO' | 'RETENIDO_CANCELACION' | 'AJUSTE'>('TODOS');
  const [filtroRegistradoPor, setFiltroRegistradoPor] = useState('TODOS');
  const [ordenPor, setOrdenPor] = useState<'fecha_desc' | 'fecha_asc' | 'monto_desc' | 'monto_asc'>('fecha_desc');
  const [vistaModo, setVistaModo] = useState<'movimientos' | 'por_cliente' | 'por_dia'>('movimientos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [soloDuplicados, setSoloDuplicados] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newMonto, setNewMonto] = useState(0);
  const [newMetodo, setNewMetodo] = useState('Bre-B');
  const [newOrigen, setNewOrigen] = useState<'pos' | 'cotizacion' | 'taller' | 'cuenta_cobro'>('pos');
  const [newCliente, setNewCliente] = useState('');
  const [newReferencia, setNewReferencia] = useState('');
  const [newTipoMov, setNewTipoMov] = useState<'INGRESO' | 'RETENIDO_CANCELACION' | 'AJUSTE'>('INGRESO');
  const [newNota, setNewNota] = useState('');
  const [savingCreate, setSavingCreate] = useState(false);

  const [editingAbono, setEditingAbono] = useState<PaymentRecord | null>(null);
  const [editMonto, setEditMonto] = useState(0);
  const [editMetodo, setEditMetodo] = useState('Bre-B');
  const [editCliente, setEditCliente] = useState('');
  const [editReferencia, setEditReferencia] = useState('');
  const [editTipoMov, setEditTipoMov] = useState<'INGRESO' | 'RETENIDO_CANCELACION' | 'AJUSTE'>('INGRESO');
  const [editNota, setEditNota] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PaymentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const formatCOP = (val: number) =>
    new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(val || 0);

  const { duplicateIds, groups: duplicateGroups } = useMemo(
    () => detectarDuplicadosAbonos(abonos),
    [abonos]
  );

  const registradoPorOptions = useMemo(() => {
    const names = new Set<string>();
    abonos.forEach(ab => {
      const clean = (ab.registrado_por || '').trim();
      if (clean) names.add(clean);
    });
    return [
      { value: 'TODOS', label: 'Todos los responsables' },
      ...Array.from(names)
        .sort((a, b) => a.localeCompare(b))
        .map(n => ({ value: n, label: n })),
    ];
  }, [abonos]);

  const applyDatePreset = (preset: 'hoy' | '7d' | 'mes' | 'mes_anterior' | 'todo') => {
    const today = getBogotaDateString(new Date());
    if (preset === 'todo') {
      setFechaDesde('');
      setFechaHasta('');
      return;
    }
    if (preset === 'hoy') {
      setFechaDesde(today);
      setFechaHasta(today);
      return;
    }
    if (preset === '7d') {
      const [y, m, d] = today.split('-').map(Number);
      const fromDt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1) - 6 * 86_400_000);
      setFechaDesde(fromDt.toISOString().slice(0, 10));
      setFechaHasta(today);
      return;
    }
    if (preset === 'mes') {
      setFechaDesde(`${today.slice(0, 7)}-01`);
      setFechaHasta(today);
      return;
    }
    const [y, m] = today.slice(0, 7).split('-').map(Number);
    const prevYear = m === 1 ? y - 1 : y;
    const prevMonth = m === 1 ? 12 : m - 1;
    const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
    const ymPrev = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
    setFechaDesde(`${ymPrev}-01`);
    setFechaHasta(`${ymPrev}-${String(lastDay).padStart(2, '0')}`);
  };

  const hayFiltrosActivos =
    search.trim() !== '' ||
    filtroOrigen !== 'TODOS' ||
    filtroMetodo !== 'TODOS' ||
    filtroTipoMov !== 'TODOS' ||
    filtroRegistradoPor !== 'TODOS' ||
    fechaDesde !== '' ||
    fechaHasta !== '' ||
    soloDuplicados;

  const limpiarFiltros = () => {
    setSearch('');
    setFiltroOrigen('TODOS');
    setFiltroMetodo('TODOS');
    setFiltroTipoMov('TODOS');
    setFiltroRegistradoPor('TODOS');
    setFechaDesde('');
    setFechaHasta('');
    setSoloDuplicados(false);
    setOrdenPor('fecha_desc');
  };

  const filteredAbonos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = abonos.filter(ab => {
      if (soloDuplicados && !duplicateIds.has(ab.id)) return false;
      if (filtroOrigen !== 'TODOS' && ab.origen_modulo !== filtroOrigen) return false;
      if (filtroTipoMov !== 'TODOS' && (ab.tipo_movimiento || 'INGRESO') !== filtroTipoMov) return false;
      if (
        filtroRegistradoPor !== 'TODOS' &&
        (ab.registrado_por || '').trim().toLowerCase() !== filtroRegistradoPor.toLowerCase()
      ) {
        return false;
      }
      if (filtroMetodo !== 'TODOS') {
        const m = (ab.metodo_pago || '').toLowerCase();
        if (filtroMetodo === 'Transferencia') {
          if (m.includes('bre') || m.includes('nequi') || m.includes('efect')) return false;
        } else if (!m.includes(filtroMetodo.toLowerCase())) {
          return false;
        }
      }
      const fechaKey = (ab.fecha_pago || ab.created_at || '').slice(0, 10);
      if (fechaDesde && (!fechaKey || fechaKey < fechaDesde)) return false;
      if (fechaHasta && (!fechaKey || fechaKey > fechaHasta)) return false;

      if (!q) return true;
      return (
        (ab.cliente_nombre || '').toLowerCase().includes(q) ||
        (ab.referencia_pago || '').toLowerCase().includes(q) ||
        (ab.nota || '').toLowerCase().includes(q) ||
        (ab.registrado_por || '').toLowerCase().includes(q) ||
        (ab.metodo_pago || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const fa = a.fecha_pago || a.created_at || '';
      const fb = b.fecha_pago || b.created_at || '';
      const ma = Number(a.monto) || 0;
      const mb = Number(b.monto) || 0;
      if (ordenPor === 'fecha_asc') return fa.localeCompare(fb);
      if (ordenPor === 'monto_desc') return mb - ma;
      if (ordenPor === 'monto_asc') return ma - mb;
      return fb.localeCompare(fa);
    });
  }, [
    abonos,
    search,
    filtroMetodo,
    filtroOrigen,
    filtroTipoMov,
    filtroRegistradoPor,
    fechaDesde,
    fechaHasta,
    soloDuplicados,
    duplicateIds,
    ordenPor,
  ]);

  const totalMostrado = useMemo(
    () => filteredAbonos.reduce((acc, a) => acc + (Number(a.monto) || 0), 0),
    [filteredAbonos]
  );

  const resumenMetodos = useMemo(() => {
    let breB = 0;
    let nequi = 0;
    let efectivo = 0;
    let otros = 0;
    filteredAbonos.forEach(ab => {
      const m = (ab.metodo_pago || '').toLowerCase();
      const val = Number(ab.monto) || 0;
      if (m.includes('bre')) breB += val;
      else if (m.includes('nequi')) nequi += val;
      else if (m.includes('efect')) efectivo += val;
      else otros += val;
    });
    return { breB, nequi, efectivo, otros };
  }, [filteredAbonos]);

  const resumenPorCliente = useMemo(() => {
    const map = new Map<
      string,
      { cliente: string; count: number; total: number; ultimoFecha: string; metodos: Set<string> }
    >();
    filteredAbonos.forEach(ab => {
      const nombre = (ab.cliente_nombre || 'Cliente / Mostrador').trim();
      const key = nombre.toLowerCase();
      const prev = map.get(key) || {
        cliente: nombre,
        count: 0,
        total: 0,
        ultimoFecha: '',
        metodos: new Set<string>(),
      };
      prev.count += 1;
      prev.total += Number(ab.monto) || 0;
      const f = (ab.fecha_pago || ab.created_at || '').slice(0, 10);
      if (f > prev.ultimoFecha) prev.ultimoFecha = f;
      if (ab.metodo_pago) prev.metodos.add(ab.metodo_pago);
      map.set(key, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredAbonos]);

  const resumenPorDia = useMemo(() => {
    const map = new Map<
      string,
      { fecha: string; count: number; breB: number; nequi: number; efectivoOtros: number; total: number }
    >();
    filteredAbonos.forEach(ab => {
      const fecha = (ab.fecha_pago || ab.created_at || '').slice(0, 10) || 'Sin fecha';
      const prev = map.get(fecha) || { fecha, count: 0, breB: 0, nequi: 0, efectivoOtros: 0, total: 0 };
      const val = Number(ab.monto) || 0;
      const m = (ab.metodo_pago || '').toLowerCase();
      prev.count += 1;
      prev.total += val;
      if (m.includes('bre')) prev.breB += val;
      else if (m.includes('nequi')) prev.nequi += val;
      else prev.efectivoOtros += val;
      map.set(fecha, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [filteredAbonos]);

  const handleCreateAbono = async () => {
    if (newMonto <= 0) {
      toast.warning('El monto del recaudo debe ser mayor a $0.');
      return;
    }
    setSavingCreate(true);
    try {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const ok = await CloudSyncService.savePayment(
        {
          id,
          monto: Math.round(newMonto),
          metodo_pago: newMetodo,
          origen_modulo: newOrigen,
          cliente_nombre: newCliente.trim() || 'Cliente / Mostrador',
          referencia_pago: newReferencia.trim() || 'Registro manual en Libro',
          tipo_movimiento: newTipoMov,
          registrado_por: activeOperator,
          nota: newNota.trim() || undefined,
          fecha_pago: new Date().toISOString(),
        },
        true
      );
      if (ok) {
        toast.success('Movimiento registrado en el Libro de Recaudos.');
        setCreateOpen(false);
        setNewMonto(0);
        setNewCliente('');
        setNewReferencia('');
        setNewNota('');
        await onRefresh();
      } else {
        toast.error('No se pudo registrar el movimiento en Supabase.');
      }
    } finally {
      setSavingCreate(false);
    }
  };

  const handleExportCsv = () => {
    const header = 'Fecha,Origen,Referencia,Cliente,Medio,Monto,RegistradoPor,Tipo,Nota\n';
    const rows = filteredAbonos
      .map(ab => {
        const f = (ab.fecha_pago || ab.created_at || '').slice(0, 19);
        return [
          f,
          ab.origen_modulo || '',
          `"${(ab.referencia_pago || '').replace(/"/g, '""')}"`,
          `"${(ab.cliente_nombre || '').replace(/"/g, '""')}"`,
          ab.metodo_pago || '',
          Number(ab.monto) || 0,
          `"${(ab.registrado_por || '').replace(/"/g, '""')}"`,
          ab.tipo_movimiento || 'INGRESO',
          `"${(ab.nota || '').replace(/"/g, '""')}"`
        ].join(',');
      })
      .join('\n');
    const blob = new Blob([`\uFEFF${header}${rows}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Libro_Recaudos_WJGEEKS_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openEdit = (ab: PaymentRecord) => {
    setEditingAbono(ab);
    setEditMonto(Number(ab.monto) || 0);
    setEditMetodo(ab.metodo_pago || 'Bre-B');
    setEditCliente(ab.cliente_nombre || '');
    setEditReferencia(ab.referencia_pago || '');
    setEditTipoMov(ab.tipo_movimiento || 'INGRESO');
    setEditNota(ab.nota || '');
  };

  const handleSaveEdit = async () => {
    if (!editingAbono) return;
    if (editMonto <= 0) {
      toast.warning('El monto del abono debe ser mayor a $0.');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await CloudSyncService.updateAbono(editingAbono.id, {
        monto: editMonto,
        metodo_pago: editMetodo,
        cliente_nombre: editCliente.trim() || undefined,
        referencia_pago: editReferencia.trim() || undefined,
        tipo_movimiento: editTipoMov,
        nota: editNota.trim() || undefined,
      });
      if (ok) {
        toast.success('Recaudo actualizado en el libro contable.');
        setEditingAbono(null);
        await onRefresh();
      } else {
        toast.error('No se pudo actualizar el recaudo en Supabase.');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const ok = await CloudSyncService.deleteAbono(deleteTarget.id);
      if (ok) {
        toast.success('Registro de abono eliminado del libro contable.');
        await onRefresh();
      } else {
        toast.error('No se pudo eliminar el registro en Supabase.');
      }
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {duplicateGroups.length > 0 && (
        <div
          style={{
            padding: '14px 16px',
            borderRadius: '14px',
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.45)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 320px' }}>
            <ShieldAlert size={20} color="#fbbf24" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 800, color: '#fde68a', fontSize: '0.9rem' }}>
                Auditoría de Duplicados: {duplicateGroups.length} coincidencia(s) detectada(s)
              </div>
              <div style={{ fontSize: '0.78rem', color: '#fcd34d' }}>
                {duplicateGroups
                  .map(g => `${g.referencia} (${formatCOP(g.monto)} × ${g.count})`)
                  .join(' · ')}
                . Revisa si corresponden a abonos distintos o registros repetidos antes de depurar.
              </div>
            </div>
          </div>
          <WjgButton
            size="sm"
            variant={soloDuplicados ? 'warning' : 'secondary'}
            onClick={() => setSoloDuplicados(prev => !prev)}
          >
            {soloDuplicados ? 'Ver todos los recaudos' : 'Filtrar posibles duplicados'}
          </WjgButton>
        </div>
      )}

      {/* KPIs Claros por Caja en Tiempo Real */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
        <WjgStatCard
          label="Total Recaudado (Filtro)"
          value={formatCOP(totalMostrado)}
          subtitle={`${filteredAbonos.length} movimiento(s)`}
          accentColor="#34d399"
          icon={<Wallet size={16} />}
        />
        <WjgStatCard
          label="Bre-B (Llave Única)"
          value={formatCOP(resumenMetodos.breB)}
          subtitle={totalMostrado > 0 ? `${Math.round((resumenMetodos.breB / totalMostrado) * 100)}% del filtro` : '0%'}
          accentColor="#38bdf8"
        />
        <WjgStatCard
          label="Nequi"
          value={formatCOP(resumenMetodos.nequi)}
          subtitle={totalMostrado > 0 ? `${Math.round((resumenMetodos.nequi / totalMostrado) * 100)}% del filtro` : '0%'}
          accentColor="#a855f7"
        />
        <WjgStatCard
          label="Efectivo & Otros"
          value={formatCOP(resumenMetodos.efectivo + resumenMetodos.otros)}
          subtitle={`Efectivo ${formatCOP(resumenMetodos.efectivo)} · Otros ${formatCOP(resumenMetodos.otros)}`}
          accentColor="#fbbf24"
        />
      </div>

      <WjgCard padding="14px" style={{ width: '100%', boxSizing: 'border-box' }}>
        {/* Presets Rápidos de Fecha + Selector de Vista */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginRight: '2px' }}>
              <Calendar size={13} /> Rango rápido:
            </span>
            <WjgButton size="sm" variant="secondary" onClick={() => applyDatePreset('hoy')}>Hoy</WjgButton>
            <WjgButton size="sm" variant="secondary" onClick={() => applyDatePreset('7d')}>7 días</WjgButton>
            <WjgButton size="sm" variant="secondary" onClick={() => applyDatePreset('mes')}>Este mes</WjgButton>
            <WjgButton size="sm" variant="secondary" onClick={() => applyDatePreset('mes_anterior')}>Mes anterior</WjgButton>
            <WjgButton size="sm" variant="secondary" onClick={() => applyDatePreset('todo')}>Todo</WjgButton>
          </div>

          <WjgTabs
            variant="pills"
            activeId={vistaModo}
            onChange={v => setVistaModo(v as 'movimientos' | 'por_cliente' | 'por_dia')}
            tabs={[
              { id: 'movimientos', label: 'Movimientos', badge: filteredAbonos.length },
              { id: 'por_cliente', label: 'Por Cliente', badge: resumenPorCliente.length },
              { id: 'por_dia', label: 'Cierre por Día', badge: resumenPorDia.length },
            ]}
          />
        </div>

        {/* Barra de Filtros Etiquetados */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            marginBottom: '12px',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))', gap: '8px', flex: '1 1 100%', minWidth: 0 }}>
            <div style={{ minWidth: 0 }}>
              <WjgSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Buscar cliente, POS/OT, nota..."
                compact
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <WjgSelect
                value={filtroOrigen}
                onChange={setFiltroOrigen}
                options={ORIGEN_OPTIONS}
                compact
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <WjgSelect
                value={filtroMetodo}
                onChange={setFiltroMetodo}
                options={METODO_OPTIONS}
                compact
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <WjgSelect
                value={filtroTipoMov}
                onChange={v => setFiltroTipoMov(v as 'TODOS' | 'INGRESO' | 'RETENIDO_CANCELACION' | 'AJUSTE')}
                options={[
                  { value: 'TODOS', label: 'Todos los tipos' },
                  ...TIPO_MOVIMIENTO_OPTIONS,
                ]}
                compact
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <WjgSelect
                value={filtroRegistradoPor}
                onChange={setFiltroRegistradoPor}
                options={registradoPorOptions}
                compact
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <WjgSelect
                value={ordenPor}
                onChange={v => setOrdenPor(v as 'fecha_desc' | 'fecha_asc' | 'monto_desc' | 'monto_asc')}
                options={[
                  { value: 'fecha_desc', label: 'Más recientes primero' },
                  { value: 'fecha_asc', label: 'Más antiguos primero' },
                  { value: 'monto_desc', label: 'Mayor monto primero' },
                  { value: 'monto_asc', label: 'Menor monto primero' },
                ]}
                compact
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', minWidth: 0 }}>
              <input
                type="date"
                className="form-input"
                value={fechaDesde}
                onChange={e => setFechaDesde(e.target.value)}
                aria-label="Fecha desde"
                style={{ fontSize: '0.78rem', padding: '6px 8px' }}
              />
              <input
                type="date"
                className="form-input"
                value={fechaHasta}
                onChange={e => setFechaHasta(e.target.value)}
                aria-label="Fecha hasta"
                style={{ fontSize: '0.78rem', padding: '6px 8px' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: '100%', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              {hayFiltrosActivos && (
                <WjgButton size="sm" variant="secondary" onClick={limpiarFiltros}>
                  Limpiar filtros
                </WjgButton>
              )}
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <WjgButton
                size="sm"
                variant="save"
                leftIcon={<Plus size={14} />}
                onClick={() => setCreateOpen(true)}
              >
                Registrar Recaudo
              </WjgButton>
              <WjgButton
                size="sm"
                variant="secondary"
                leftIcon={<Download size={14} />}
                onClick={handleExportCsv}
                disabled={filteredAbonos.length === 0}
              >
                CSV
              </WjgButton>
              <WjgButton
                size="sm"
                variant="secondary"
                leftIcon={<RefreshCw size={14} />}
                loading={loading}
                onClick={onRefresh}
              >
                Actualizar
              </WjgButton>
            </div>
          </div>
        </div>

        {filteredAbonos.length === 0 ? (
          <WjgEmptyState
            icon={<CheckCircle2 size={32} />}
            title="Sin movimientos de recaudo"
            description="No hay abonos que coincidan con los filtros actuales en el libro contable."
          />
        ) : vistaModo === 'por_cliente' ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Medios Usados</th>
                  <th>Último Recaudo</th>
                  <th style={{ textAlign: 'right' }}>Movimientos</th>
                  <th style={{ textAlign: 'right' }}>Total Recaudado</th>
                  <th style={{ textAlign: 'right' }}>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {resumenPorCliente.map(row => (
                  <tr key={row.cliente}>
                    <td style={{ fontWeight: 700 }}>{row.cliente}</td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {Array.from(row.metodos).join(', ') || '—'}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{row.ultimoFecha || '—'}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right' }}>{row.count}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 900, color: '#34d399' }}>
                      {formatCOP(row.total)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <WjgButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSearch(row.cliente);
                          setVistaModo('movimientos');
                        }}
                      >
                        Ver movimientos
                      </WjgButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : vistaModo === 'por_dia' ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th style={{ textAlign: 'right' }}>Mov.</th>
                  <th style={{ textAlign: 'right' }}>Bre-B</th>
                  <th style={{ textAlign: 'right' }}>Nequi</th>
                  <th style={{ textAlign: 'right' }}>Efectivo / Otros</th>
                  <th style={{ textAlign: 'right' }}>Total Día</th>
                </tr>
              </thead>
              <tbody>
                {resumenPorDia.map(day => (
                  <tr key={day.fecha}>
                    <td style={{ fontWeight: 700 }}>{day.fecha}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right' }}>{day.count}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right', color: '#38bdf8' }}>{formatCOP(day.breB)}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right', color: '#c084fc' }}>{formatCOP(day.nequi)}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right', color: '#fbbf24' }}>{formatCOP(day.efectivoOtros)}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 900, color: '#34d399' }}>
                      {formatCOP(day.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            {/* Vista Escritorio (Tabla) */}
            <div className="wjg-desktop-table-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha y Hora</th>
                    <th>Origen / Referencia</th>
                    <th>Cliente</th>
                    <th>Medio</th>
                    <th style={{ textAlign: 'right' }}>Monto</th>
                    <th>Registrado por</th>
                    <th>Tipo / Nota</th>
                    <th style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAbonos.map(ab => {
                    const isDup = duplicateIds.has(ab.id);
                    const origenCfg = ORIGEN_BADGE_MAP[ab.origen_modulo] || {
                      label: ab.origen_modulo || 'General',
                      variant: 'neutral' as const,
                    };
                    const fechaTxt = ab.fecha_pago || ab.created_at;
                    const fechaFmt = fechaTxt
                      ? new Date(fechaTxt).toLocaleString('es-CO', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      : '—';

                    return (
                      <tr
                        key={ab.id}
                        style={
                          isDup
                            ? { background: 'rgba(245, 158, 11, 0.08)' }
                            : undefined
                        }
                      >
                        <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {fechaFmt}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <WjgBadge variant={origenCfg.variant}>{origenCfg.label}</WjgBadge>
                            <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                              {ab.referencia_pago || '—'}
                            </span>
                            {isDup && (
                              <WjgBadge variant="warning" icon={<AlertTriangle size={11} />}>
                                Posible duplicado
                              </WjgBadge>
                            )}
                          </div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{ab.cliente_nombre || 'Cliente / Mostrador'}</td>
                        <td>
                          <WjgBadge variant="neutral">{ab.metodo_pago || 'Efectivo'}</WjgBadge>
                        </td>
                        <td
                          className="tabular-nums"
                          style={{ textAlign: 'right', fontWeight: 800, color: '#34d399' }}
                        >
                          {formatCOP(Number(ab.monto) || 0)}
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {ab.registrado_por || 'Taller'}
                        </td>
                        <td style={{ maxWidth: '240px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {ab.tipo_movimiento === 'RETENIDO_CANCELACION' && (
                            <div style={{ marginBottom: '2px' }}>
                              <WjgBadge variant="warning">Retenido cancelación</WjgBadge>
                            </div>
                          )}
                          {ab.tipo_movimiento === 'AJUSTE' && (
                            <div style={{ marginBottom: '2px' }}>
                              <WjgBadge variant="purple">Ajuste manual</WjgBadge>
                            </div>
                          )}
                          <span style={{ display: 'block', wordBreak: 'break-word' }}>
                            {ab.nota || '—'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <WjgButton
                              size="sm"
                              variant="secondary"
                              aria-label="Editar abono"
                              onClick={() => openEdit(ab)}
                              leftIcon={<Edit3 size={13} />}
                            >
                              Editar
                            </WjgButton>
                            <WjgButton
                              size="sm"
                              variant="danger"
                              aria-label="Eliminar abono"
                              onClick={() => setDeleteTarget(ab)}
                              leftIcon={<Trash2 size={13} />}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Vista Celular (Tarjetas Apiladas Legibles) */}
            <div className="wjg-mobile-cards-only">
              {filteredAbonos.map(ab => {
                const isDup = duplicateIds.has(ab.id);
                const origenCfg = ORIGEN_BADGE_MAP[ab.origen_modulo] || {
                  label: ab.origen_modulo || 'General',
                  variant: 'neutral' as const,
                };
                const fechaTxt = ab.fecha_pago || ab.created_at;
                const fechaFmt = fechaTxt
                  ? new Date(fechaTxt).toLocaleString('es-CO', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })
                  : '—';

                return (
                  <div
                    key={`mob-${ab.id}`}
                    style={{
                      padding: '12px',
                      borderRadius: '12px',
                      background: isDup ? 'rgba(245, 158, 11, 0.1)' : 'rgba(15, 23, 42, 0.62)',
                      border: `1px solid ${isDup ? 'rgba(245, 158, 11, 0.45)' : 'rgba(255,255,255,0.08)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      minWidth: 0
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', minWidth: 0 }}>
                        <WjgBadge variant={origenCfg.variant}>{origenCfg.label}</WjgBadge>
                        <WjgBadge variant="neutral">{ab.metodo_pago || 'Efectivo'}</WjgBadge>
                        {isDup && (
                          <WjgBadge variant="warning" icon={<AlertTriangle size={11} />}>
                            Posible duplicado
                          </WjgBadge>
                        )}
                      </div>
                      <div className="tabular-nums" style={{ fontSize: '1.1rem', fontWeight: 900, color: '#34d399', flexShrink: 0 }}>
                        +{formatCOP(Number(ab.monto) || 0)}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#fff', overflowWrap: 'anywhere' }}>
                        {ab.cliente_nombre || 'Cliente / Mostrador'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#38bdf8', fontWeight: 700, overflowWrap: 'anywhere' }}>
                        Ref: {ab.referencia_pago || '—'}
                      </div>
                    </div>

                    {(ab.nota || ab.tipo_movimiento === 'AJUSTE' || ab.tipo_movimiento === 'RETENIDO_CANCELACION') && (
                      <div style={{ fontSize: '0.75rem', color: '#cbd5e1', background: 'rgba(0,0,0,0.25)', padding: '6px 8px', borderRadius: '8px', overflowWrap: 'anywhere' }}>
                        {ab.tipo_movimiento === 'AJUSTE' && <strong style={{ color: '#c084fc' }}>[Ajuste Manual] </strong>}
                        {ab.tipo_movimiento === 'RETENIDO_CANCELACION' && <strong style={{ color: '#fbbf24' }}>[Retenido Cancelación] </strong>}
                        {ab.nota}
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: '6px' }}>
                      <span>📅 {fechaFmt}</span>
                      <span>👤 {ab.registrado_por || 'Taller'}</span>
                    </div>

                    <div className="btn-group-mobile">
                      <WjgButton
                        size="sm"
                        variant="secondary"
                        leftIcon={<Edit3 size={13} />}
                        onClick={() => openEdit(ab)}
                      >
                        Editar
                      </WjgButton>
                      <WjgButton
                        size="sm"
                        variant="danger"
                        leftIcon={<Trash2 size={13} />}
                        onClick={() => setDeleteTarget(ab)}
                      >
                        Eliminar
                      </WjgButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </WjgCard>

      {/* Modal Crear Nuevo Recaudo / Ajuste Manual */}
      <WjgModal
        isOpen={createOpen}
        onClose={() => !savingCreate && setCreateOpen(false)}
        title="Registrar Recaudo / Ajuste Contable"
        subtitle="Ingresa un pago manual o ajuste directo al libro único abonos_pagos"
        maxWidth="520px"
        footer={
          <>
            <WjgButton variant="secondary" size="sm" onClick={() => setCreateOpen(false)} disabled={savingCreate}>
              Cancelar
            </WjgButton>
            <WjgButton variant="save" size="sm" loading={savingCreate} onClick={handleCreateAbono}>
              Guardar en Libro
            </WjgButton>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
            <WjgNumberInput
              label="Monto recaudado ($) *"
              value={newMonto}
              onChange={setNewMonto}
              min={1}
              unit="COP"
            />
            <div>
              <label className="form-label">Medio de pago</label>
              <WjgSelect value={newMetodo} onChange={setNewMetodo} options={METODO_EDIT_OPTIONS} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
            <div>
              <label className="form-label">Módulo origen</label>
              <WjgSelect
                value={newOrigen}
                onChange={val => setNewOrigen(val as 'pos' | 'cotizacion' | 'taller' | 'cuenta_cobro')}
                options={ORIGEN_CREATE_OPTIONS}
              />
            </div>
            <div>
              <label className="form-label">Clasificación</label>
              <WjgSelect
                value={newTipoMov}
                onChange={val => setNewTipoMov(val as 'INGRESO' | 'RETENIDO_CANCELACION' | 'AJUSTE')}
                options={TIPO_MOVIMIENTO_OPTIONS}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
            <WjgTextInput
              label="Cliente"
              value={newCliente}
              onChange={setNewCliente}
              placeholder="Nombre del cliente"
            />
            <WjgTextInput
              label="Referencia (POS / OT / COT)"
              value={newReferencia}
              onChange={setNewReferencia}
              placeholder="Ej: POS-046, 26-077..."
            />
          </div>

          <WjgTextArea
            label="Nota contable"
            value={newNota}
            onChange={setNewNota}
            rows={2}
            placeholder="Detalle o comprobante..."
          />
        </div>
      </WjgModal>

      <WjgModal
        isOpen={!!editingAbono}
        onClose={() => setEditingAbono(null)}
        title="Editar Registro en Libro de Recaudos"
        subtitle="Corrige método, cliente, monto o clasificación contable directamente en Supabase"
        maxWidth="520px"
        footer={
          <>
            <WjgButton variant="secondary" size="sm" onClick={() => setEditingAbono(null)} disabled={savingEdit}>
              Cancelar
            </WjgButton>
            <WjgButton variant="save" size="sm" loading={savingEdit} onClick={handleSaveEdit}>
              Guardar Cambios
            </WjgButton>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <WjgNumberInput
              label="Monto recaudado ($)"
              value={editMonto}
              onChange={setEditMonto}
              min={1}
              unit="COP"
            />
            <div>
              <label className="form-label">Medio de pago</label>
              <WjgSelect
                value={editMetodo}
                onChange={setEditMetodo}
                options={METODO_EDIT_OPTIONS}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <WjgTextInput
              label="Cliente"
              value={editCliente}
              onChange={setEditCliente}
              placeholder="Nombre del cliente"
            />
            <WjgTextInput
              label="Referencia (POS / OT / COT)"
              value={editReferencia}
              onChange={setEditReferencia}
              placeholder="Ej: POS-010, OT-0042"
            />
          </div>

          <div>
            <label className="form-label">Clasificación del movimiento</label>
            <WjgSelect
              value={editTipoMov}
              onChange={val => setEditTipoMov(val as 'INGRESO' | 'RETENIDO_CANCELACION' | 'AJUSTE')}
              options={TIPO_MOVIMIENTO_OPTIONS}
            />
          </div>

          <WjgTextArea
            label="Nota contable / Observación"
            value={editNota}
            onChange={setEditNota}
            rows={3}
            placeholder="Motivo de edición o detalle del abono..."
          />
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Eliminar Abono del Libro Contable"
        confirmText="Eliminar Registro"
        message={
          deleteTarget
            ? `¿Seguro deseas eliminar este abono por ${formatCOP(Number(deleteTarget.monto) || 0)} (${deleteTarget.referencia_pago || deleteTarget.cliente_nombre || 'Sin referencia'})?\nEsta acción actualiza inmediatamente el recaudo en Supabase.`
            : ''
        }
      />
    </div>
  );
};
