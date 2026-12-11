import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Download,
  Plus,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type {
  BiChartType,
  BiSavedChart,
  BiXAxisKey,
  BiYMetricKey,
  CategoriaEgresoTaller,
  ConsumoRealProduccion,
  Cotizacion,
  EgresoTaller,
  OrdenTrabajo
} from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { VentaExpress } from '../../types/pos';
import { CloudSyncService } from '../../services/cloudSyncService';
import { StorageService } from '../../services/storageService';
import { getOwnerFilterOptions } from '../../utils/salesOwnership';
import {
  BI_CHART_TYPE_OPTIONS,
  BI_PRESETS,
  BI_X_AXIS_OPTIONS,
  BI_Y_METRIC_OPTIONS,
  buildBiChartDataset,
  formatBiMetricValue,
  type BiChartPoint
} from '../../utils/financeAnalyticsHelper';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgEmptyState,
  WjgModal,
  WjgNumberInput,
  WjgSelect,
  WjgTextInput,
  toast
} from '../ui';

interface FinanceBiAnalyticsTabProps {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  egresos: EgresoTaller[];
  consumosReales?: ConsumoRealProduccion[];
  usuarios?: UsuarioTaller[];
  activeOperator?: string;
  mesesDisponibles?: string[];
  productosSugeridos?: string[];
  onRefresh: () => Promise<void>;
}

const CATEGORIA_OPTIONS: Array<{ value: CategoriaEgresoTaller; label: string }> = [
  { value: 'INSUMOS_RESINA', label: 'Resinas e Insumos' },
  { value: 'FILAMENTO', label: 'Filamentos FDM' },
  { value: 'SERVICIOS_LUZ', label: 'Servicios / Energía' },
  { value: 'MANTENIMIENTO', label: 'Mantenimiento / Repuestos' },
  { value: 'ENVIOS', label: 'Envíos y Logística' },
  { value: 'NOMINA_MANO_OBRA', label: 'Nómina / Mano de Obra' },
  { value: 'MARKETING', label: 'Marketing y Pauta' },
  { value: 'OTROS', label: 'Otros Gastos' }
];

export const FinanceBiAnalyticsTab: React.FC<FinanceBiAnalyticsTabProps> = ({
  cotizaciones,
  ventasExpress,
  ordenes,
  egresos,
  consumosReales = [],
  usuarios = [],
  activeOperator = 'Taller',
  mesesDisponibles = [],
  productosSugeridos = [],
  onRefresh
}) => {
  const [xAxis, setXAxis] = useState<BiXAxisKey>('cliente_tipo');
  const [yMetric, setYMetric] = useState<BiYMetricKey>('consumo_material_g');
  const [chartType, setChartType] = useState<BiChartType>('bar');
  const [periodFilter, setPeriodFilter] = useState<string>('todos');
  const [canalFilter, setCanalFilter] = useState<string>('todos');
  const [responsableFilter, setResponsableFilter] = useState<string>('todos');
  const [activeKey, setActiveKey] = useState<string | null>(null);

  // Gráficas guardadas (Supabase + localStorage)
  const [savedCharts, setSavedCharts] = useState<BiSavedChart[]>(() => StorageService.getBiSavedCharts());
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveDesc, setSaveDesc] = useState('');
  const [savingChart, setSavingChart] = useState(false);
  const [deleteChartTarget, setDeleteChartTarget] = useState<BiSavedChart | null>(null);

  // Modal rápido para registrar gasto específico ligado a un producto
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expProducto, setExpProducto] = useState('');
  const [expConcepto, setExpConcepto] = useState('');
  const [expCategoria, setExpCategoria] = useState<CategoriaEgresoTaller>('INSUMOS_RESINA');
  const [expMonto, setExpMonto] = useState(0);
  const [expMetodo, setExpMetodo] = useState('Bre-B');
  const [savingExp, setSavingExp] = useState(false);

  useEffect(() => {
    let active = true;
    const loadRemoteCharts = () => {
      CloudSyncService.fetchBiSavedCharts().then(remote => {
        if (active && remote.length > 0) {
          setSavedCharts(remote);
          StorageService.saveBiSavedCharts(remote);
        }
      });
    };
    loadRemoteCharts();
    const handleLedgerUpdate = () => loadRemoteCharts();
    window.addEventListener('wjg:ledger-updated', handleLedgerUpdate);
    return () => {
      active = false;
      window.removeEventListener('wjg:ledger-updated', handleLedgerUpdate);
    };
  }, []);

  const dataset = useMemo(
    () =>
      buildBiChartDataset({
        xAxis,
        yMetric,
        cotizaciones,
        ventasExpress,
        ordenes,
        egresos,
        consumosReales,
        periodFilter,
        canalFilter,
        responsableFilter,
        activeOperator
      }),
    [
      xAxis,
      yMetric,
      cotizaciones,
      ventasExpress,
      ordenes,
      egresos,
      consumosReales,
      periodFilter,
      canalFilter,
      responsableFilter,
      activeOperator
    ]
  );

  const selectedPoint: BiChartPoint | null = useMemo(() => {
    if (dataset.points.length === 0) return null;
    return dataset.points.find(p => p.key === activeKey) || dataset.maxPoint || dataset.points[0];
  }, [dataset, activeKey]);

  const handleApplyPreset = (presetId: string) => {
    const p = BI_PRESETS.find(item => item.id === presetId);
    if (!p) return;
    setXAxis(p.xAxis);
    setYMetric(p.yMetric);
    setChartType(p.chartType);
    setActiveKey(null);
  };

  const handleLoadSaved = (saved: BiSavedChart) => {
    setXAxis(saved.x_axis);
    setYMetric(saved.y_metric);
    setChartType(saved.chart_type);
    setPeriodFilter(saved.period_filter || 'todos');
    setCanalFilter(saved.canal_filter || 'todos');
    setResponsableFilter(saved.responsable_filter || 'todos');
    setActiveKey(null);
    toast.info(`Gráfica "${saved.nombre}" cargada.`);
  };

  const handleSaveCurrentChart = async () => {
    if (!saveTitle.trim()) {
      toast.warning('Ingresa un nombre para guardar esta gráfica.');
      return;
    }
    setSavingChart(true);
    try {
      const chart: BiSavedChart = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `bi_${Date.now()}`,
        nombre: saveTitle.trim(),
        descripcion: saveDesc.trim() || dataset.summaryLabel,
        chart_type: chartType,
        x_axis: xAxis,
        y_metric: yMetric,
        period_filter: periodFilter,
        canal_filter: canalFilter,
        responsable_filter: responsableFilter,
        creado_por: activeOperator,
        created_at: new Date().toISOString()
      };
      const next = [chart, ...savedCharts];
      setSavedCharts(next);
      StorageService.saveBiSavedCharts(next);
      await CloudSyncService.saveBiSavedChart(chart);
      toast.success('Gráfica guardada en tu tablero BI.');
      setSaveTitle('');
      setSaveDesc('');
      setSaveModalOpen(false);
    } finally {
      setSavingChart(false);
    }
  };

  const handleConfirmDeleteChart = async () => {
    if (!deleteChartTarget) return;
    const target = deleteChartTarget;
    setDeleteChartTarget(null);
    const next = savedCharts.filter(c => c.id !== target.id);
    setSavedCharts(next);
    StorageService.saveBiSavedCharts(next);
    await CloudSyncService.deleteBiSavedChart(target.id);
    toast.success('Gráfica favorita eliminada.');
  };

  const handleExportCsv = () => {
    const header = 'Dimension,Valor,Registros,Unidad\n';
    const rows = dataset.points
      .map(p => `"${p.label.replace(/"/g, '""')}",${p.value},${p.count},${dataset.unit}`)
      .join('\n');
    const blob = new Blob([`\uFEFF${header}${rows}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `WJGEEKS_BI_${xAxis}_${yMetric}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveSpecificExpense = async () => {
    if (!expConcepto.trim() || expMonto <= 0) {
      toast.warning('Ingresa concepto y monto mayor a $0.');
      return;
    }
    setSavingExp(true);
    try {
      const ok = await CloudSyncService.saveEgreso({
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `egr_${Date.now()}`,
        fecha: new Date().toISOString().slice(0, 10),
        categoria: expCategoria,
        concepto: expConcepto.trim(),
        monto: Math.round(expMonto),
        metodo_pago: expMetodo,
        producto_referencia: expProducto.trim() || undefined,
        registrado_por: activeOperator,
        notas: expProducto.trim()
          ? `Gasto específico asociado al producto: ${expProducto.trim()}`
          : 'Registrado desde Analítica BI'
      });
      if (ok) {
        toast.success('Gasto específico guardado y vinculado al análisis.');
        setExpenseModalOpen(false);
        setExpConcepto('');
        setExpProducto('');
        setExpMonto(0);
        await onRefresh();
      } else {
        toast.error('No se pudo guardar el gasto en Supabase.');
      }
    } finally {
      setSavingExp(false);
    }
  };

  const maxVal = Math.max(1, ...dataset.points.map(p => p.value));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', minWidth: 0 }}>
      {/* Plantillas rápidas de 1 clic */}
      <WjgCard padding="14px" style={{ width: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Sparkles size={16} color="#38bdf8" />
            <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#fff' }}>
              Plantillas Rápidas BI (1 Clic)
            </span>
          </div>
          <WjgButton
            size="sm"
            variant="save"
            leftIcon={<Plus size={14} />}
            onClick={() => setExpenseModalOpen(true)}
          >
            + Gasto por Producto
          </WjgButton>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {BI_PRESETS.map(p => {
            const active = xAxis === p.xAxis && yMetric === p.yMetric;
            return (
              <WjgButton
                key={p.id}
                size="sm"
                variant={active ? 'cyan' : 'secondary'}
                onClick={() => handleApplyPreset(p.id)}
                style={{ fontSize: '0.75rem', padding: '5px 10px' }}
              >
                {p.nombre}
              </WjgButton>
            );
          })}
        </div>
      </WjgCard>

      {/* Constructor Libre de Ejes */}
      <WjgCard padding="14px" style={{ width: '100%', boxSizing: 'border-box' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
            gap: '10px',
            alignItems: 'end'
          }}
        >
          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 800, color: '#38bdf8', display: 'block', marginBottom: '4px' }}>
              EJE X (AGRUPAR POR)
            </label>
            <WjgSelect
              compact
              value={xAxis}
              onChange={val => {
                setXAxis(val as BiXAxisKey);
                setActiveKey(null);
              }}
              options={BI_X_AXIS_OPTIONS}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 800, color: '#34d399', display: 'block', marginBottom: '4px' }}>
              EJE Y (MÉTRICA A MEDIR)
            </label>
            <WjgSelect
              compact
              value={yMetric}
              onChange={val => {
                setYMetric(val as BiYMetricKey);
                setActiveKey(null);
              }}
              options={BI_Y_METRIC_OPTIONS}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 800, color: '#c084fc', display: 'block', marginBottom: '4px' }}>
              TIPO DE GRÁFICA
            </label>
            <WjgSelect
              compact
              value={chartType}
              onChange={val => setChartType(val as BiChartType)}
              options={BI_CHART_TYPE_OPTIONS}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
              PERIODO / MES
            </label>
            <WjgSelect
              compact
              value={periodFilter}
              onChange={setPeriodFilter}
              options={[
                { value: 'todos', label: 'Todo el histórico' },
                ...mesesDisponibles.map(m => ({ value: m, label: m }))
              ]}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
              CANAL
            </label>
            <WjgSelect
              compact
              value={canalFilter}
              onChange={setCanalFilter}
              options={[
                { value: 'todos', label: 'Todos (Cotiz + POS)' },
                { value: 'cotizaciones', label: 'Solo Cotizaciones' },
                { value: 'pos', label: 'Solo POS Express' }
              ]}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
              RESPONSABLE
            </label>
            <WjgSelect
              compact
              value={responsableFilter}
              onChange={setResponsableFilter}
              options={getOwnerFilterOptions(usuarios, activeOperator)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#e2e8f0' }}>
            {dataset.summaryLabel}
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <WjgButton size="sm" variant="secondary" leftIcon={<Bookmark size={13} />} onClick={() => setSaveModalOpen(true)}>
              Guardar Gráfica
            </WjgButton>
            <WjgButton size="sm" variant="secondary" leftIcon={<Download size={13} />} onClick={handleExportCsv} disabled={dataset.points.length === 0}>
              Exportar CSV
            </WjgButton>
          </div>
        </div>
      </WjgCard>

      {/* Lienzo Interactivo de la Gráfica */}
      <WjgCard padding="16px" style={{ width: '100%', boxSizing: 'border-box' }}>
        {dataset.points.length === 0 ? (
          <WjgEmptyState
            icon={<BarChart3 size={34} />}
            title="Sin datos para esta combinación de ejes"
            description="Prueba cambiando el Eje X, el Eje Y o los filtros de periodo/canal, o registra egresos específicos por producto."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Resumen KPI de la gráfica actual */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 145px), 1fr))', gap: '8px' }}>
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700 }}>
                  {yMetric === 'tiempo_promedio_min' ? 'PROMEDIO GLOBAL' : 'TOTAL CONSOLIDADO'}
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.1rem', fontWeight: 900, color: '#38bdf8' }}>
                  {formatBiMetricValue(yMetric === 'tiempo_promedio_min' ? dataset.avgValue : dataset.totalValue, dataset.unit)}
                </div>
              </div>

              {selectedPoint && (
                <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                  <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700 }}>
                    PUNTO ACTIVO: {selectedPoint.label}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: '1.1rem', fontWeight: 900, color: '#34d399' }}>
                    {formatBiMetricValue(selectedPoint.value, dataset.unit)} · {selectedPoint.count} reg.
                  </div>
                </div>
              )}
            </div>

            {/* Renderizador según ChartType (Recharts Interactivo) */}
            {chartType === 'horizontal_bar' && (
              <div
                style={{
                  background: 'var(--bg-main)',
                  borderRadius: '12px',
                  padding: '12px',
                  border: '1px solid var(--border-subtle)',
                  width: '100%',
                  minWidth: 0
                }}
              >
                <div style={{ width: '100%', height: `${Math.max(230, dataset.points.length * 36)}px`, minWidth: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dataset.points} layout="vertical" margin={{ top: 6, right: 20, left: 10, bottom: 6 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fill: '#94a3b8', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => formatBiMetricValue(Number(v) || 0, dataset.unit)}
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={125}
                        tick={{ fill: '#e2e8f0', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => String(v).slice(0, 18)}
                      />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-active)',
                          borderRadius: '10px',
                          color: 'var(--text-main)',
                          fontSize: '0.8rem'
                        }}
                        formatter={(val: unknown, _n: unknown, item: { payload?: BiChartPoint }) => [
                          `${formatBiMetricValue(Number(val) || 0, dataset.unit)} (${item?.payload?.count ?? 0} reg.)`,
                          dataset.summaryLabel
                        ]}
                      />
                      <Bar
                        dataKey="value"
                        radius={[0, 6, 6, 0]}
                        onClick={data => {
                          if (data && (data as unknown as BiChartPoint).key) {
                            setActiveKey((data as unknown as BiChartPoint).key);
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        {dataset.points.map(pt => (
                          <Cell
                            key={pt.key}
                            fill={pt.color}
                            fillOpacity={selectedPoint?.key === pt.key ? 1 : 0.8}
                            stroke={selectedPoint?.key === pt.key ? '#ffffff' : 'none'}
                            strokeWidth={selectedPoint?.key === pt.key ? 2 : 0}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {chartType === 'bar' && (
              <div
                style={{
                  background: 'var(--bg-main)',
                  borderRadius: '12px',
                  padding: '12px',
                  border: '1px solid var(--border-subtle)',
                  width: '100%',
                  minWidth: 0
                }}
              >
                <div style={{ width: '100%', height: '250px', minWidth: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dataset.points} margin={{ top: 10, right: 12, left: -4, bottom: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#94a3b8', fontSize: 10.5 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => String(v).slice(0, 12)}
                      />
                      <YAxis
                        tick={{ fill: '#94a3b8', fontSize: 10.5 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => formatBiMetricValue(Number(v) || 0, dataset.unit)}
                      />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-active)',
                          borderRadius: '10px',
                          color: 'var(--text-main)',
                          fontSize: '0.8rem'
                        }}
                        formatter={(val: unknown, _n: unknown, item: { payload?: BiChartPoint }) => [
                          `${formatBiMetricValue(Number(val) || 0, dataset.unit)} (${item?.payload?.count ?? 0} reg.)`,
                          dataset.summaryLabel
                        ]}
                      />
                      <Bar
                        dataKey="value"
                        radius={[6, 6, 0, 0]}
                        onClick={data => {
                          if (data && (data as unknown as BiChartPoint).key) {
                            setActiveKey((data as unknown as BiChartPoint).key);
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        {dataset.points.map(pt => (
                          <Cell
                            key={pt.key}
                            fill={pt.color}
                            fillOpacity={selectedPoint?.key === pt.key ? 1 : 0.8}
                            stroke={selectedPoint?.key === pt.key ? '#ffffff' : 'none'}
                            strokeWidth={selectedPoint?.key === pt.key ? 2 : 0}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {chartType === 'line' && (
              <div
                style={{
                  background: 'var(--bg-main)',
                  borderRadius: '12px',
                  padding: '12px',
                  border: '1px solid var(--border-subtle)',
                  width: '100%',
                  minWidth: 0
                }}
              >
                <div style={{ width: '100%', height: '250px', minWidth: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dataset.points} margin={{ top: 10, right: 12, left: -4, bottom: 10 }}>
                      <defs>
                        <linearGradient id="biLineGradRecharts" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#94a3b8', fontSize: 10.5 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => String(v).slice(0, 12)}
                      />
                      <YAxis
                        tick={{ fill: '#94a3b8', fontSize: 10.5 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => formatBiMetricValue(Number(v) || 0, dataset.unit)}
                      />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-active)',
                          borderRadius: '10px',
                          color: 'var(--text-main)',
                          fontSize: '0.8rem'
                        }}
                        formatter={(val: unknown, _n: unknown, item: { payload?: BiChartPoint }) => [
                          `${formatBiMetricValue(Number(val) || 0, dataset.unit)} (${item?.payload?.count ?? 0} reg.)`,
                          dataset.summaryLabel
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#38bdf8"
                        strokeWidth={2.5}
                        fill="url(#biLineGradRecharts)"
                        activeDot={{ r: 6, fill: '#38bdf8', strokeWidth: 0 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {chartType === 'donut' && (() => {
              const totalSum = Math.max(1, dataset.points.reduce((a, b) => a + b.value, 0));

              return (
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', background: 'var(--bg-main)', borderRadius: '12px', padding: '14px', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ width: '190px', height: '190px', flexShrink: 0 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={dataset.points}
                          dataKey="value"
                          nameKey="label"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={3}
                          onClick={data => {
                            if (data && (data as unknown as BiChartPoint).key) {
                              setActiveKey((data as unknown as BiChartPoint).key);
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          {dataset.points.map(pt => (
                            <Cell
                              key={pt.key}
                              fill={pt.color}
                              stroke={selectedPoint?.key === pt.key ? '#ffffff' : 'none'}
                              strokeWidth={selectedPoint?.key === pt.key ? 2 : 0}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-active)',
                            borderRadius: '10px',
                            color: 'var(--text-main)',
                            fontSize: '0.8rem'
                          }}
                          formatter={(val: unknown) => [formatBiMetricValue(Number(val) || 0, dataset.unit), dataset.summaryLabel]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: '1 1 220px', minWidth: 0 }}>
                    {dataset.points.map(pt => {
                      const pct = Math.round((pt.value / totalSum) * 100);
                      return (
                        <button
                          key={pt.key}
                          type="button"
                          onClick={() => setActiveKey(pt.key)}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '8px',
                            background: selectedPoint?.key === pt.key ? 'rgba(56,189,248,0.12)' : 'transparent',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '4px 6px',
                            cursor: 'pointer',
                            textAlign: 'left',
                            width: '100%'
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-main)', minWidth: 0 }}>
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: pt.color, flexShrink: 0 }} />
                            <span style={{ overflowWrap: 'anywhere' }}>{pt.label}</span>
                          </span>
                          <span className="tabular-nums" style={{ fontSize: '0.78rem', fontWeight: 800, color: pt.color, flexShrink: 0 }}>
                            {pct}% ({formatBiMetricValue(pt.value, dataset.unit)})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </WjgCard>

      {/* Gráficas Guardadas / Favoritas */}
      {savedCharts.length > 0 && (
        <WjgCard padding="14px" style={{ width: '100%', boxSizing: 'border-box' }}>
          <h4 style={{ margin: '0 0 10px 0', fontSize: '0.88rem', fontWeight: 800, color: '#fff' }}>
            Gráficas Guardadas del Equipo ({savedCharts.length})
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '8px' }}>
            {savedCharts.map(sc => (
              <div
                key={sc.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.55)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <button
                  type="button"
                  onClick={() => handleLoadSaved(sc)}
                  style={{ background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', minWidth: 0, flex: 1 }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#38bdf8' }}>{sc.nombre}</div>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                    {sc.descripcion || `${sc.y_metric} × ${sc.x_axis}`}
                  </div>
                </button>
                <WjgButton
                  size="sm"
                  variant="danger"
                  aria-label="Eliminar gráfica guardada"
                  onClick={() => setDeleteChartTarget(sc)}
                  leftIcon={<Trash2 size={13} />}
                />
              </div>
            ))}
          </div>
        </WjgCard>
      )}

      {/* Tabla / Tarjetas de Datos Subyacentes */}
      {dataset.points.length > 0 && (
        <WjgCard padding="14px" style={{ width: '100%', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: '#fff' }}>
              Tabla Detallada de Datos ({dataset.points.length} filas)
            </h4>
            <WjgBadge variant="cyan">{dataset.unit.toUpperCase()}</WjgBadge>
          </div>

          <div className="wjg-desktop-table-only">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dimensión</th>
                  <th style={{ textAlign: 'right' }}>Registros</th>
                  <th style={{ textAlign: 'right' }}>Métrica</th>
                </tr>
              </thead>
              <tbody>
                {dataset.points.map(pt => (
                  <tr key={pt.key}>
                    <td style={{ fontWeight: 700 }}>{pt.label}</td>
                    <td className="tabular-nums" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                      {pt.count}
                    </td>
                    <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 800, color: pt.color }}>
                      {formatBiMetricValue(pt.value, dataset.unit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="wjg-mobile-cards-only">
            {dataset.points.map(pt => (
              <div
                key={pt.key}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.55)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px'
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.84rem', color: '#fff', overflowWrap: 'anywhere' }}>
                    {pt.label}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{pt.count} registro(s)</div>
                </div>
                <div className="tabular-nums" style={{ fontWeight: 900, fontSize: '0.92rem', color: pt.color, flexShrink: 0 }}>
                  {formatBiMetricValue(pt.value, dataset.unit)}
                </div>
              </div>
            ))}
          </div>
        </WjgCard>
      )}

      {/* Modal Guardar Gráfica */}
      <WjgModal
        isOpen={saveModalOpen}
        onClose={() => !savingChart && setSaveModalOpen(false)}
        title="Guardar Gráfica en Tablero BI"
        subtitle={dataset.summaryLabel}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <WjgButton variant="secondary" size="sm" onClick={() => setSaveModalOpen(false)} disabled={savingChart}>
              Cancelar
            </WjgButton>
            <WjgButton variant="save" size="sm" loading={savingChart} onClick={handleSaveCurrentChart}>
              Guardar Vista
            </WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <WjgTextInput
            label="Nombre de la gráfica *"
            value={saveTitle}
            onChange={setSaveTitle}
            placeholder="Ej: Consumo clientes frecuentes vs nuevos"
          />
          <WjgTextInput
            label="Descripción (opcional)"
            value={saveDesc}
            onChange={setSaveDesc}
            placeholder={dataset.summaryLabel}
          />
        </div>
      </WjgModal>

      {/* Modal Gasto Específico por Producto */}
      <WjgModal
        isOpen={expenseModalOpen}
        onClose={() => !savingExp && setExpenseModalOpen(false)}
        title="Registrar Gasto Específico por Producto"
        subtitle="Vincula compras o costos directos a un producto del catálogo para medir rentabilidad real"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <WjgButton variant="secondary" size="sm" onClick={() => setExpenseModalOpen(false)} disabled={savingExp}>
              Cancelar
            </WjgButton>
            <WjgButton variant="save" size="sm" loading={savingExp} onClick={handleSaveSpecificExpense}>
              Guardar Gasto
            </WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <WjgTextInput
              label="Producto / Figura 3D asociada (opcional)"
              list="wjg-bi-productos-list"
              value={expProducto}
              onChange={setExpProducto}
              placeholder="Ej: Cascanueces Dorado, Busto Batman..."
            />
            {productosSugeridos.length > 0 && (
              <datalist id="wjg-bi-productos-list">
                {productosSugeridos.map(prod => (
                  <option key={prod} value={prod} />
                ))}
              </datalist>
            )}
          </div>
          <div>
            <label className="form-label">Categoría</label>
            <WjgSelect
              value={expCategoria}
              onChange={val => setExpCategoria(val as CategoriaEgresoTaller)}
              options={CATEGORIA_OPTIONS}
            />
          </div>
          <WjgTextInput
            label="Concepto del gasto *"
            value={expConcepto}
            onChange={setExpConcepto}
            placeholder="Ej: Pintura dorada metalizada y laca UV"
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
            <WjgNumberInput label="Monto (COP) *" value={expMonto} onChange={setExpMonto} min={0} />
            <div>
              <label className="form-label">Medio de Pago</label>
              <WjgSelect
                value={expMetodo}
                onChange={setExpMetodo}
                options={[
                  { value: 'Bre-B', label: 'Bre-B (Llave Única)' },
                  { value: 'Nequi', label: 'Nequi' },
                  { value: 'Efectivo', label: 'Efectivo' },
                  { value: 'Transferencia', label: 'Transferencia' }
                ]}
              />
            </div>
          </div>
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={Boolean(deleteChartTarget)}
        title="Eliminar Gráfica Guardada"
        message={`¿Seguro que deseas eliminar "${deleteChartTarget?.nombre || ''}" del tablero BI?`}
        confirmText="Sí, Eliminar"
        variant="danger"
        onConfirm={handleConfirmDeleteChart}
        onClose={() => setDeleteChartTarget(null)}
      />
    </div>
  );
};
