import type {
  BiChartType,
  BiXAxisKey,
  BiYMetricKey,
  ConsumoRealProduccion,
  Cotizacion,
  CuentaCobro,
  EgresoTaller,
  OrdenTrabajo
} from '../types';
import type { VentaExpress } from '../types/pos';
import { calcularAlertaCobro } from '../services/posService';
import { CatalogoClientesStats } from './customerClassification';
import { isVentaExpressCanceled } from './orderClosureHelper';
import { normalizeVentaItems } from './posItemsHelper';
import {
  STALE_DAYS_THRESHOLD,
  calcularDiasSinActividad,
  getBogotaDateString
} from './processRadarHelper';
import {
  UNASSIGNED_OWNER_LABEL,
  matchesOwnerFilter,
  normalizeOwnerName,
  resolveSaleOwnerForOT
} from './salesOwnership';

const CONFIRMED_QUOTE_STATES = new Set(['aceptada', 'aprobada', 'facturada']);

export function isConfirmedSaleEstado(estado?: string | null): boolean {
  const clean = String(estado || '').trim().toLowerCase();
  if (!clean) return false;
  if (CONFIRMED_QUOTE_STATES.has(clean)) return true;
  return clean.includes('acept') || clean.includes('aprob') || clean.includes('factur');
}

export interface PipelinePendingQuoteItem {
  cotizacion: Cotizacion;
  numero_cot: string;
  cliente_nombre: string;
  cliente_telefono: string;
  estado: string;
  total: number;
  fecha: string;
  responsable: string;
  diasSinActividad: number;
  alerta3d: boolean;
  esMesActual: boolean;
}

export interface PipelinePendingSummary {
  todas: PipelinePendingQuoteItem[];
  delMes: PipelinePendingQuoteItem[];
  conAlerta3d: PipelinePendingQuoteItem[];
  totalPipelineCOP: number;
  totalMesCOP: number;
  mesActualKey: string;
}

/**
 * Separa las cotizaciones aún NO confirmadas (Borrador, Enviada, Parcial) de la Cartera Real
 * y marca alerta desde el día 3 de inactividad (>= STALE_DAYS_THRESHOLD).
 */
export function classifyPipelinePendingQuotes(
  cotizaciones: Cotizacion[],
  now: Date = new Date()
): PipelinePendingSummary {
  const mesActualKey = getBogotaDateString(now).slice(0, 7);
  const todas: PipelinePendingQuoteItem[] = [];

  cotizaciones.forEach(c => {
    const clean = String(c.estado || '').trim().toLowerCase();
    if (isConfirmedSaleEstado(clean)) return;
    if (clean.includes('rechaz') || clean.includes('cancel') || clean.includes('expir')) return;

    const fecha = c.fecha ? c.fecha.slice(0, 10) : mesActualKey + '-01';
    const diasSinActividad = calcularDiasSinActividad(c.ultima_actividad_at, c.fecha, now);

    todas.push({
      cotizacion: c,
      numero_cot: c.numero_cot || 'COT-S/N',
      cliente_nombre: c.cliente?.nombre || 'Cliente General',
      cliente_telefono: c.cliente?.telefono || '',
      estado: c.estado || 'Borrador',
      total: Math.max(0, Number(c.total) || 0),
      fecha,
      responsable: normalizeOwnerName(c.vendedor) || UNASSIGNED_OWNER_LABEL,
      diasSinActividad,
      alerta3d: diasSinActividad >= STALE_DAYS_THRESHOLD,
      esMesActual: fecha.startsWith(mesActualKey)
    });
  });

  todas.sort((a, b) => {
    if (a.alerta3d !== b.alerta3d) return a.alerta3d ? -1 : 1;
    if (b.diasSinActividad !== a.diasSinActividad) return b.diasSinActividad - a.diasSinActividad;
    return b.total - a.total;
  });

  const delMes = todas.filter(item => item.esMesActual);
  const conAlerta3d = todas.filter(item => item.alerta3d);

  return {
    todas,
    delMes,
    conAlerta3d,
    totalPipelineCOP: todas.reduce((acc, it) => acc + it.total, 0),
    totalMesCOP: delMes.reduce((acc, it) => acc + it.total, 0),
    mesActualKey
  };
}

export interface CarteraAuditItem {
  id: string;
  tipo: 'POS' | 'COTIZACION' | 'CUENTA_COBRO';
  codigo: string;
  cliente: string;
  telefono: string;
  descripcion: string;
  fecha: string;
  total: number;
  abono: number;
  saldo: number;
  esFiado: boolean;
  fechaPrometida?: string;
  responsable: string;
  alertaNivel: 'vencido' | 'hoy' | 'proximo' | 'al_dia' | 'pagado';
  alertaTexto: string;
  diasSinActividad: number;
  sourcePos?: VentaExpress;
  sourceCot?: Cotizacion;
  sourceCuenta?: CuentaCobro;
}

/**
 * Construye la lista real y deduplicada de Cartera por Cobrar (únicamente pedidos confirmados).
 * Nunca incluye cotizaciones Enviadas/Borrador/Parcial ni duplica cuentas ligadas a cotizaciones o POS.
 */
export function buildTrueCarteraAuditItems(params: {
  ventasExpress?: VentaExpress[];
  cotizaciones?: Cotizacion[];
  cuentas?: CuentaCobro[];
  now?: Date;
}): CarteraAuditItem[] {
  const now = params.now || new Date();
  const ventasExpress = params.ventasExpress || [];
  const cotizaciones = params.cotizaciones || [];
  const cuentas = params.cuentas || [];

  const list: CarteraAuditItem[] = [];

  ventasExpress.forEach(v => {
    if (isVentaExpressCanceled(v)) return;
    const sal = Math.max(0, Number(v.saldo_pendiente) || 0);
    if (sal <= 0) return;
    const alerta = calcularAlertaCobro(v.fecha_prometida_pago, sal);
    const itemsNorm = normalizeVentaItems(v);
    const desc = itemsNorm.map(i => `${i.cantidad}x ${i.nombre_producto}`).join(', ');
    list.push({
      id: `cartera-pos-${v.id}`,
      tipo: 'POS',
      codigo: v.numero_venta || 'POS-S/N',
      cliente: v.cliente_nombre || 'Cliente Mostrador',
      telefono: v.cliente_telefono || '',
      descripcion: desc || v.nombre_producto || 'Venta POS',
      fecha: (v.fecha_venta || '').slice(0, 10),
      total: Math.max(0, Number(v.total) || 0),
      abono: Math.max(0, Number(v.abono) || 0),
      saldo: sal,
      esFiado: Boolean(v.es_fiado) || v.estado_pago === 'Fiado / Crédito',
      fechaPrometida: v.fecha_prometida_pago,
      responsable: normalizeOwnerName(v.creado_por) || UNASSIGNED_OWNER_LABEL,
      alertaNivel: alerta.nivel,
      alertaTexto: alerta.texto,
      diasSinActividad: calcularDiasSinActividad(v.ultima_actividad_at, v.fecha_venta, now),
      sourcePos: v
    });
  });

  cotizaciones.forEach(c => {
    if (!isConfirmedSaleEstado(c.estado)) return;
    const total = Math.max(0, Number(c.total) || 0);
    const abono = Math.max(0, Number(c.abono) || 0);
    const sal = c.saldo_pendiente !== undefined ? Math.max(0, Number(c.saldo_pendiente) || 0) : Math.max(0, total - abono);
    if (sal <= 0) return;

    const desc = (c.items || []).map(it => `${it.cantidad || 1}x ${it.nombre_item}`).join(', ');
    list.push({
      id: `cartera-cot-${c.id}`,
      tipo: 'COTIZACION',
      codigo: c.numero_cot || 'COT-S/N',
      cliente: c.cliente?.nombre || 'Cliente',
      telefono: c.cliente?.telefono || '',
      descripcion: desc || 'Cotización aprobada',
      fecha: (c.fecha || '').slice(0, 10),
      total,
      abono,
      saldo: sal,
      esFiado: c.estado_pago === 'Fiado / Crédito',
      responsable: normalizeOwnerName(c.vendedor) || UNASSIGNED_OWNER_LABEL,
      alertaNivel: 'al_dia',
      alertaTexto: c.estado || 'Aprobada',
      diasSinActividad: calcularDiasSinActividad(c.ultima_actividad_at, c.fecha, now),
      sourceCot: c
    });
  });

  cuentas.forEach(cc => {
    const sal = Math.max(0, Number(cc.saldo_pendiente) || 0);
    if (sal <= 0) return;
    if (cc.cotizacion_id || cc.cotizacion_numero) return;
    list.push({
      id: `cartera-cc-${cc.id}`,
      tipo: 'CUENTA_COBRO',
      codigo: cc.numero_cc || 'CC-S/N',
      cliente: cc.cliente?.nombre || 'Cliente',
      telefono: cc.cliente?.telefono || '',
      descripcion: cc.items_resumen || 'Cuenta de cobro',
      fecha: (cc.fecha_emision || '').slice(0, 10),
      total: Math.max(0, Number(cc.total) || 0),
      abono: Math.max(0, Number(cc.abono) || 0),
      saldo: sal,
      esFiado: cc.estado_pago === 'Fiado / Crédito',
      responsable: normalizeOwnerName(cc.vendedor_responsable) || UNASSIGNED_OWNER_LABEL,
      alertaNivel: 'al_dia',
      alertaTexto: cc.estado_pago || 'Pendiente',
      diasSinActividad: calcularDiasSinActividad(cc.ultima_actividad_at, cc.fecha_emision, now),
      sourceCuenta: cc
    });
  });

  return list.sort((a, b) => {
    const prio = { vencido: 0, hoy: 1, proximo: 2, al_dia: 3, pagado: 4 };
    if (prio[a.alertaNivel] !== prio[b.alertaNivel]) return prio[a.alertaNivel] - prio[b.alertaNivel];
    return b.saldo - a.saldo;
  });
}

// =========================================================================
// MOTOR DE ANALÍTICA BI CONFIGURABLE (EJE X · EJE Y · TIPOS DE GRÁFICA)
// =========================================================================

export interface BiOptionItem<T extends string> {
  value: T;
  label: string;
  subtitle?: string;
}

export const BI_X_AXIS_OPTIONS: BiOptionItem<BiXAxisKey>[] = [
  { value: 'cliente_tipo', label: 'Clientes (Frecuentes vs Nuevos)', subtitle: 'Segmentación de recurrencia' },
  { value: 'cliente_top', label: 'Clientes Individuales (Top)', subtitle: 'Ranking por cliente' },
  { value: 'producto', label: 'Productos / Figuras 3D', subtitle: 'Agrupado por ítem vendido' },
  { value: 'tiempo_mes', label: 'Evolución en el Tiempo (Mes)', subtitle: 'Serie histórica YYYY-MM' },
  { value: 'responsable', label: 'Responsable Comercial', subtitle: 'Germán, Wendy, Juan' },
  { value: 'canal', label: 'Canal (POS vs Cotizaciones)', subtitle: 'Origen de la venta' },
  { value: 'categoria_egreso', label: 'Categoría de Gasto General', subtitle: 'Libro de egresos_taller' },
  { value: 'metodo_pago', label: 'Medio de Pago', subtitle: 'Bre-B, Nequi, Efectivo' },
  { value: 'tecnologia', label: 'Tecnología de Impresión', subtitle: 'SLA Resina, FDM, Láser' }
];

export const BI_Y_METRIC_OPTIONS: BiOptionItem<BiYMetricKey>[] = [
  { value: 'facturado_cop', label: 'Facturado Confirmado (COP)', subtitle: 'Ventas cerradas POS + Aprobadas' },
  { value: 'recaudado_cop', label: 'Recaudado Real (COP)', subtitle: 'Dinero ingresado' },
  { value: 'cartera_cop', label: 'Cartera Pendiente (COP)', subtitle: 'Saldo real por cobrar' },
  { value: 'unidades_vendidas', label: 'Unidades Vendidas (und.)', subtitle: 'Cantidad física total' },
  { value: 'consumo_material_g', label: 'Consumo de Material (gramos)', subtitle: 'Real + estimado cotizado' },
  { value: 'tiempo_promedio_min', label: 'Tiempo Promedio Impresión (min)', subtitle: 'Promedio de OTs / piezas' },
  { value: 'gastos_generales_cop', label: 'Gastos Generales (COP)', subtitle: 'Egresos registrados' },
  { value: 'gasto_especifico_producto_cop', label: 'Gasto Específico por Producto (COP)', subtitle: 'Egresos ligados + costo directo' },
  { value: 'utilidad_estimada_cop', label: 'Utilidad Neta Estimada (COP)', subtitle: 'Venta menos costos directos' }
];

export const BI_CHART_TYPE_OPTIONS: BiOptionItem<BiChartType>[] = [
  { value: 'horizontal_bar', label: 'Barras Horizontales (Móvil Top)' },
  { value: 'bar', label: 'Barras Verticales' },
  { value: 'composed', label: 'Comparativa Dual (Barras + Línea)' },
  { value: 'line', label: 'Línea / Tendencia Temporal' },
  { value: 'donut', label: 'Dona / Participación %' }
];

export interface BiPresetSpec {
  id: string;
  nombre: string;
  xAxis: BiXAxisKey;
  yMetric: BiYMetricKey;
  chartType: BiChartType;
  descripcion: string;
}

export const BI_PRESETS: BiPresetSpec[] = [
  {
    id: 'preset-ingresos-vs-egresos',
    nombre: 'Ingresos vs Egresos (Mes)',
    xAxis: 'tiempo_mes',
    yMetric: 'facturado_cop',
    chartType: 'composed',
    descripcion: 'Comparativa mensual entre facturación confirmada y egresos operativos.'
  },
  {
    id: 'preset-clientes-frecuentes',
    nombre: 'Clientes Frecuentes vs Consumo',
    xAxis: 'cliente_tipo',
    yMetric: 'consumo_material_g',
    chartType: 'bar',
    descripcion: 'Compara gramos consumidos (y facturación) entre clientes frecuentes y nuevos.'
  },
  {
    id: 'preset-productos-top',
    nombre: 'Productos Más Vendidos',
    xAxis: 'producto',
    yMetric: 'unidades_vendidas',
    chartType: 'horizontal_bar',
    descripcion: 'Ranking de piezas con mayor rotación en POS y Cotizaciones aprobadas.'
  },
  {
    id: 'preset-evolucion-tiempo',
    nombre: 'Ingresos en el Tiempo',
    xAxis: 'tiempo_mes',
    yMetric: 'facturado_cop',
    chartType: 'line',
    descripcion: 'Tendencia mensual de facturación confirmada.'
  },
  {
    id: 'preset-tiempos-promedio',
    nombre: 'Tiempos Promedio por Tecnología',
    xAxis: 'tecnologia',
    yMetric: 'tiempo_promedio_min',
    chartType: 'bar',
    descripcion: 'Minutos promedio de impresión entre SLA Resina, FDM y demás procesos.'
  },
  {
    id: 'preset-gastos-generales',
    nombre: 'Gastos Generales del Taller',
    xAxis: 'categoria_egreso',
    yMetric: 'gastos_generales_cop',
    chartType: 'donut',
    descripcion: 'Distribución porcentual de egresos operativos por categoría.'
  },
  {
    id: 'preset-gasto-producto',
    nombre: 'Gasto Específico por Producto',
    xAxis: 'producto',
    yMetric: 'gasto_especifico_producto_cop',
    chartType: 'horizontal_bar',
    descripcion: 'Egresos vinculados por producto + costo base de fabricación.'
  }
];

export interface BiChartPoint {
  key: string;
  label: string;
  value: number;
  count: number;
  sharePct: number;
  secondaryValue?: number;
  color: string;
}

export interface BiChartDataset {
  points: BiChartPoint[];
  totalValue: number;
  avgValue: number;
  maxPoint: BiChartPoint | null;
  unit: 'COP' | 'und' | 'g' | 'min';
  summaryLabel: string;
  secondaryLabel?: string;
  secondaryUnit?: 'COP' | 'und' | 'g' | 'min';
}

const CHART_PALETTE = [
  '#38bdf8',
  '#34d399',
  '#a855f7',
  '#fbbf24',
  '#f472b6',
  '#22d3ee',
  '#fb7185',
  '#818cf8'
];

const CATEGORIA_LABEL_MAP: Record<string, string> = {
  INSUMOS_RESINA: 'Resinas e Insumos',
  FILAMENTO: 'Filamentos FDM',
  SERVICIOS_LUZ: 'Servicios / Energía',
  MANTENIMIENTO: 'Mantenimiento / Rep.',
  ENVIOS: 'Envíos y Logística',
  MARKETING: 'Marketing / Pauta',
  DEVOLUCION_CLIENTE: 'Devoluciones',
  NOMINA_MANO_OBRA: 'Nómina / MO',
  OTROS: 'Otros Gastos'
};

export function formatBiMetricValue(value: number, unit: 'COP' | 'und' | 'g' | 'min'): string {
  const rounded = Math.round(value || 0);
  if (unit === 'COP') return `$${rounded.toLocaleString('es-CO')}`;
  if (unit === 'g') return `${rounded.toLocaleString('es-CO')} g`;
  if (unit === 'min') {
    if (rounded >= 60) {
      const h = Math.floor(rounded / 60);
      const m = rounded % 60;
      return `${h}h ${m}m`;
    }
    return `${rounded} min`;
  }
  return `${rounded.toLocaleString('es-CO')} und.`;
}

export function formatBiCompactValue(value: number, unit: 'COP' | 'und' | 'g' | 'min'): string {
  const rounded = Math.round(value || 0);
  const abs = Math.abs(rounded);
  if (unit === 'COP') {
    if (abs >= 1_000_000) return `$${(rounded / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `$${Math.round(rounded / 1_000)}k`;
    return `$${rounded}`;
  }
  if (unit === 'g') {
    if (abs >= 1_000) return `${(rounded / 1_000).toFixed(1)}kg`;
    return `${rounded}g`;
  }
  if (unit === 'min') {
    if (abs >= 60) {
      const h = Math.floor(rounded / 60);
      const m = rounded % 60;
      return m > 0 ? `${h}h${m}m` : `${h}h`;
    }
    return `${rounded}m`;
  }
  if (abs >= 1_000) return `${(rounded / 1_000).toFixed(1)}k`;
  return `${rounded}u`;
}

function getMetricUnit(metric: BiYMetricKey): 'COP' | 'und' | 'g' | 'min' {
  if (metric === 'unidades_vendidas') return 'und';
  if (metric === 'consumo_material_g') return 'g';
  if (metric === 'tiempo_promedio_min') return 'min';
  return 'COP';
}

export function buildBiChartDataset(params: {
  xAxis: BiXAxisKey;
  yMetric: BiYMetricKey;
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  egresos?: EgresoTaller[];
  consumosReales?: ConsumoRealProduccion[];
  periodFilter?: string;
  canalFilter?: 'todos' | 'cotizaciones' | 'pos' | string;
  responsableFilter?: string;
  activeOperator?: string;
}): BiChartDataset {
  const {
    xAxis,
    yMetric,
    cotizaciones = [],
    ventasExpress = [],
    ordenes = [],
    egresos = [],
    consumosReales = [],
    periodFilter = 'todos',
    canalFilter = 'todos',
    responsableFilter = 'todos',
    activeOperator
  } = params;

  const stats = new CatalogoClientesStats(cotizaciones, ventasExpress);
  const unit = getMetricUnit(yMetric);

  const buckets = new Map<string, { label: string; sum: number; count: number; secondary: number }>();
  const addSample = (keyRaw: string, label: string, val: number, countDelta = 1, secondary = 0) => {
    const key = (keyRaw || 'Otros').trim() || 'Otros';
    const prev = buckets.get(key) || { label: label || key, sum: 0, count: 0, secondary: 0 };
    buckets.set(key, {
      label: prev.label,
      sum: prev.sum + val,
      count: prev.count + countDelta,
      secondary: prev.secondary + secondary
    });
  };

  const matchPeriod = (fechaRaw?: string) =>
    periodFilter === 'todos' || String(fechaRaw || '').startsWith(periodFilter);

  const matchResp = (ownerRaw?: string | null) =>
    responsableFilter === 'todos' || matchesOwnerFilter(ownerRaw, responsableFilter, activeOperator);

  const isGastoMetric = yMetric === 'gastos_generales_cop' || yMetric === 'gasto_especifico_producto_cop';

  // 1. Egresos de taller (cuando se analizan gastos generales o gastos ligados a producto)
  if (isGastoMetric || xAxis === 'categoria_egreso') {
    egresos.forEach(eg => {
      if (!matchPeriod(eg.fecha)) return;
      if (!matchResp(eg.registrado_por)) return;
      const monto = Math.max(0, Number(eg.monto) || 0);
      if (monto <= 0) return;
      if (yMetric === 'gasto_especifico_producto_cop' && xAxis === 'producto' && !eg.producto_referencia) {
        return;
      }

      let key = CATEGORIA_LABEL_MAP[eg.categoria] || eg.categoria || 'Otros';
      if (xAxis === 'producto') key = eg.producto_referencia || `Gasto: ${eg.concepto}`;
      else if (xAxis === 'tiempo_mes') key = (eg.fecha || '').slice(0, 7) || 'Sin fecha';
      else if (xAxis === 'responsable') key = normalizeOwnerName(eg.registrado_por) || UNASSIGNED_OWNER_LABEL;
      else if (xAxis === 'metodo_pago') key = eg.metodo_pago || 'Bre-B';
      else if (xAxis === 'canal') key = eg.orden_trabajo_id ? 'Taller / OT' : 'Gasto General';
      else if (xAxis === 'cliente_top' || xAxis === 'cliente_tipo') key = eg.proveedor_o_beneficiario || 'Proveedor';

      addSample(key, key, isGastoMetric ? monto : 1, 1);
    });
  }

  // 2. Cotizaciones confirmadas
  if (!isGastoMetric || yMetric === 'gasto_especifico_producto_cop') {
    if (canalFilter === 'todos' || canalFilter === 'cotizaciones') {
      cotizaciones.forEach(c => {
        if (!isConfirmedSaleEstado(c.estado)) return;
        if (!matchPeriod(c.fecha)) return;
        if (!matchResp(c.vendedor)) return;

        const clienteNombre = c.cliente?.nombre || 'Cliente';
        const clienteTel = c.cliente?.telefono || '';
        const esFrec = stats.esClienteRecurrente({ nombre: clienteNombre, telefono: clienteTel });
        const totalCot = Math.max(0, Number(c.total) || 0);
        const abonoCot = Math.max(0, Number(c.abono) || 0);
        const saldoCot = c.saldo_pendiente !== undefined ? Math.max(0, Number(c.saldo_pendiente) || 0) : Math.max(0, totalCot - abonoCot);
        const items = c.items || [];

        const resolveAxisKey = (itemProd?: string, itemTech?: string): string => {
          switch (xAxis) {
            case 'cliente_tipo':
              return esFrec ? 'Clientes Frecuentes' : 'Clientes Nuevos';
            case 'cliente_top':
              return clienteNombre;
            case 'producto':
              return itemProd || 'Servicio 3D';
            case 'tiempo_mes':
              return (c.fecha || '').slice(0, 7) || 'Sin fecha';
            case 'responsable':
              return normalizeOwnerName(c.vendedor) || UNASSIGNED_OWNER_LABEL;
            case 'canal':
              return 'Cotizaciones';
            case 'metodo_pago':
              return c.metodo_pago || 'Bre-B';
            case 'tecnologia':
              return itemTech || 'SLA_RESINA';
            case 'categoria_egreso':
              return 'Costo Directo Cotizado';
            default:
              return 'Cotizaciones';
          }
        };

        if (xAxis === 'producto' || xAxis === 'tecnologia' || yMetric === 'unidades_vendidas' || yMetric === 'consumo_material_g' || yMetric === 'tiempo_promedio_min' || yMetric === 'gasto_especifico_producto_cop') {
          if (items.length === 0) {
            const key = resolveAxisKey('Cotización General', 'SLA_RESINA');
            const val =
              yMetric === 'facturado_cop'
                ? totalCot
                : yMetric === 'recaudado_cop'
                  ? abonoCot
                  : yMetric === 'cartera_cop'
                    ? saldoCot
                    : yMetric === 'unidades_vendidas'
                      ? 1
                      : 0;
            if (val > 0) addSample(key, key, val, 1, totalCot);
          } else {
            const sumItemsPrecio = items.reduce((s, it) => s + (Number(it.precio_total) || 0), 0) || totalCot || 1;
            items.forEach(it => {
              const cant = Math.max(1, Number(it.cantidad) || 1);
              const precioIt = Math.max(0, Number(it.precio_total) || 0);
              const ratio = precioIt / sumItemsPrecio;
              const costoIt = Math.max(0, Number(it.costo_base_produccion) || 0);
              const gramosIt = (Math.max(0, Number(it.peso_estimado_g) || 0) + Math.max(0, Number(it.peso_filamento_g) || 0)) * cant;
              const minIt = Math.max(0, Number(it.tiempo_impresion_min) || 0);
              const key = resolveAxisKey(it.nombre_item || 'Pieza 3D', it.tecnologia || 'SLA_RESINA');

              let val = 0;
              let secVal = precioIt;
              if (yMetric === 'facturado_cop') {
                val = precioIt;
                secVal = Math.max(0, precioIt - costoIt);
              } else if (yMetric === 'recaudado_cop') val = Math.round(abonoCot * ratio);
              else if (yMetric === 'cartera_cop') val = Math.round(saldoCot * ratio);
              else if (yMetric === 'unidades_vendidas') val = cant;
              else if (yMetric === 'consumo_material_g') val = gramosIt;
              else if (yMetric === 'tiempo_promedio_min') val = minIt;
              else if (yMetric === 'gasto_especifico_producto_cop') val = costoIt;
              else if (yMetric === 'utilidad_estimada_cop') val = Math.max(0, precioIt - costoIt);

              if (val > 0 || yMetric === 'tiempo_promedio_min') {
                addSample(key, key, val, 1, secVal);
              }
            });
          }
        } else {
          const key = resolveAxisKey();
          const costoCot = items.reduce((s, it) => s + (Number(it.costo_base_produccion) || 0), 0);
          let val = 0;
          let secVal = totalCot;
          if (yMetric === 'facturado_cop') {
            val = totalCot;
            secVal = Math.max(0, totalCot - costoCot);
          } else if (yMetric === 'recaudado_cop') val = abonoCot;
          else if (yMetric === 'cartera_cop') val = saldoCot;
          else if (yMetric === 'utilidad_estimada_cop') val = Math.max(0, totalCot - costoCot);
          if (val > 0) addSample(key, key, val, 1, secVal);
        }
      });
    }

    // 3. Ventas POS Express 2.0 (multi-producto)
    if (canalFilter === 'todos' || canalFilter === 'pos') {
      ventasExpress.forEach(v => {
        if (isVentaExpressCanceled(v)) return;
        if (!matchPeriod(v.fecha_venta)) return;
        if (!matchResp(v.creado_por)) return;

        const esFrec = stats.esClienteRecurrente({ nombre: v.cliente_nombre, telefono: v.cliente_telefono });
        const totalV = Math.max(0, Number(v.total) || 0);
        const abonoV = Math.max(0, Number(v.abono) || 0);
        const saldoV = Math.max(0, Number(v.saldo_pendiente) || 0);
        const itemsNorm = normalizeVentaItems(v);
        const sumItems = itemsNorm.reduce((s, it) => s + it.subtotal, 0) || totalV || 1;

        itemsNorm.forEach(it => {
          const ratio = it.subtotal / sumItems;
          let key = 'POS Express';
          if (xAxis === 'cliente_tipo') key = esFrec ? 'Clientes Frecuentes' : 'Clientes Nuevos';
          else if (xAxis === 'cliente_top') key = v.cliente_nombre || 'Cliente Mostrador';
          else if (xAxis === 'producto') key = it.nombre_producto || 'Producto POS';
          else if (xAxis === 'tiempo_mes') key = (v.fecha_venta || '').slice(0, 7) || 'Sin fecha';
          else if (xAxis === 'responsable') key = normalizeOwnerName(v.creado_por) || UNASSIGNED_OWNER_LABEL;
          else if (xAxis === 'canal') key = 'Ventas POS';
          else if (xAxis === 'metodo_pago') key = v.metodo_pago || 'Bre-B';
          else if (xAxis === 'tecnologia') key = it.requiere_ot ? 'Producción Taller' : 'Stock Vitrina';
          else if (xAxis === 'categoria_egreso') key = 'Costo Estimado POS';

          const costoEstItem = Math.round(it.subtotal * 0.45);
          let val = 0;
          let secVal = it.subtotal;
          if (yMetric === 'facturado_cop') {
            val = it.subtotal;
            secVal = Math.max(0, it.subtotal - costoEstItem);
          } else if (yMetric === 'recaudado_cop') val = Math.round(abonoV * ratio);
          else if (yMetric === 'cartera_cop') val = Math.round(saldoV * ratio);
          else if (yMetric === 'unidades_vendidas') val = it.cantidad;
          else if (yMetric === 'consumo_material_g') val = it.requiere_ot ? 35 * it.cantidad : 0;
          else if (yMetric === 'utilidad_estimada_cop') val = Math.max(0, it.subtotal - costoEstItem);
          else if (yMetric === 'gasto_especifico_producto_cop') val = costoEstItem;

          if (val > 0) addSample(key, key, val, 1, secVal);
        });
      });
    }
  }

  // 4. OTs y Consumos reales (complementan tiempos promedio y gramos reales)
  if (yMetric === 'tiempo_promedio_min' || yMetric === 'consumo_material_g') {
    ordenes.forEach(o => {
      if (!matchPeriod(o.fecha_creacion)) return;
      const resp = resolveSaleOwnerForOT(o, cotizaciones, ventasExpress) || o.operador_asignado || 'Juan';
      if (!matchResp(resp)) return;

      const mins = Math.max(0, Number(o.tiempo_impresion_min) || 0);
      const grams = Math.max(0, Number(o.peso_estimado_g) || 0);
      const val = yMetric === 'tiempo_promedio_min' ? mins : grams;
      if (val <= 0) return;

      let key: string = o.tecnologia || 'SLA_RESINA';
      if (xAxis === 'producto') key = o.item_nombre || 'OT Taller';
      else if (xAxis === 'cliente_top') key = o.cliente_nombre || 'Cliente';
      else if (xAxis === 'tiempo_mes') key = (o.fecha_creacion || '').slice(0, 7) || 'Sin fecha';
      else if (xAxis === 'responsable') key = normalizeOwnerName(resp) || resp;
      else if (xAxis === 'canal') key = o.pos_venta_id ? 'Ventas POS' : 'Cotizaciones';
      else if (xAxis === 'cliente_tipo') {
        const isFrec = stats.esClienteRecurrente({ nombre: o.cliente_nombre, telefono: o.cliente_telefono });
        key = isFrec ? 'Clientes Frecuentes' : 'Clientes Nuevos';
      }
      addSample(key, key, val, 1);
    });

    consumosReales.forEach(cr => {
      const val = yMetric === 'tiempo_promedio_min'
        ? Math.max(0, Number(cr.tiempo_real_impresion_min) || 0)
        : Math.max(0, Number(cr.material_real_g) || 0);
      if (val <= 0) return;
      const key =
        xAxis === 'tecnologia'
          ? cr.tecnologia || 'SLA_RESINA'
          : xAxis === 'responsable'
            ? normalizeOwnerName(cr.registrado_por_nombre) || cr.registrado_por_nombre || 'Juan'
            : xAxis === 'tiempo_mes'
              ? (cr.created_at || '').slice(0, 7) || getBogotaDateString().slice(0, 7)
              : cr.numero_referencia || 'Consumo Real';
      addSample(key, key, val, 1);
    });
  }

  // 5. Enriquecer comparativa mensual (Ingresos vs Egresos) cuando xAxis === 'tiempo_mes'
  const isTiempoIngresosVsEgresos =
    xAxis === 'tiempo_mes' && (yMetric === 'facturado_cop' || yMetric === 'recaudado_cop');

  const egresosPorMes = new Map<string, number>();
  if (isTiempoIngresosVsEgresos) {
    egresos.forEach(eg => {
      if (!matchPeriod(eg.fecha)) return;
      if (!matchResp(eg.registrado_por)) return;
      const monto = Math.max(0, Number(eg.monto) || 0);
      if (monto <= 0) return;
      const mesKey = (eg.fecha || '').slice(0, 7) || 'Sin fecha';
      egresosPorMes.set(mesKey, (egresosPorMes.get(mesKey) || 0) + monto);
      if (!buckets.has(mesKey)) {
        buckets.set(mesKey, { label: mesKey, sum: 0, count: 0, secondary: 0 });
      }
    });
  }

  let points: BiChartPoint[] = Array.from(buckets.entries()).map(([key, b], idx) => {
    const finalValue =
      yMetric === 'tiempo_promedio_min' && b.count > 0
        ? Math.round(b.sum / b.count)
        : Math.round(b.sum);
    const secondaryVal = isTiempoIngresosVsEgresos
      ? Math.round(egresosPorMes.get(key) || 0)
      : Math.round(b.secondary);
    return {
      key,
      label: b.label,
      value: finalValue,
      count: b.count,
      sharePct: 0,
      secondaryValue: secondaryVal > 0 ? secondaryVal : undefined,
      color: CHART_PALETTE[idx % CHART_PALETTE.length]
    };
  });

  if (xAxis === 'tiempo_mes') {
    points = points.sort((a, b) => a.key.localeCompare(b.key));
  } else {
    points = points.sort((a, b) => b.value - a.value).slice(0, 12);
  }

  const totalValue = points.reduce((acc, p) => acc + p.value, 0);
  points = points.map(p => ({
    ...p,
    sharePct: totalValue > 0 ? Number(((p.value / totalValue) * 100).toFixed(1)) : 0
  }));
  const avgValue = points.length > 0 ? Math.round(totalValue / points.length) : 0;
  const maxPoint = points.length > 0
    ? points.reduce((best, p) => (p.value > best.value ? p : best), points[0])
    : null;

  const hasSecondary = points.some(p => (p.secondaryValue || 0) > 0);
  let secondaryLabel: string | undefined;
  let secondaryUnit: 'COP' | 'und' | 'g' | 'min' | undefined;
  if (hasSecondary) {
    if (isTiempoIngresosVsEgresos) {
      secondaryLabel = 'Egresos del mes';
      secondaryUnit = 'COP';
    } else if (yMetric === 'facturado_cop') {
      secondaryLabel = 'Utilidad estimada';
      secondaryUnit = 'COP';
    } else if (
      yMetric === 'gastos_generales_cop' ||
      yMetric === 'gasto_especifico_producto_cop' ||
      yMetric === 'consumo_material_g' ||
      yMetric === 'unidades_vendidas' ||
      yMetric === 'recaudado_cop' ||
      yMetric === 'cartera_cop' ||
      yMetric === 'utilidad_estimada_cop'
    ) {
      secondaryLabel = 'Facturado asociado';
      secondaryUnit = 'COP';
    }
  }

  const xLabel = BI_X_AXIS_OPTIONS.find(o => o.value === xAxis)?.label || xAxis;
  const yLabel = BI_Y_METRIC_OPTIONS.find(o => o.value === yMetric)?.label || yMetric;

  return {
    points,
    totalValue,
    avgValue,
    maxPoint,
    unit,
    summaryLabel: `${yLabel} por ${xLabel}`,
    secondaryLabel,
    secondaryUnit
  };
}
