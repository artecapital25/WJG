import type {
  Cliente,
  ConsumoRealProduccion,
  Cotizacion,
  CuponDescuento,
  CuentaCobro,
  EgresoTaller,
  EstadoOT,
  Filamento,
  OrdenTrabajo,
  PaymentRecord,
  ProductoStock,
  Resina,
} from '../../../types';
import type { VentaExpress } from '../../../types/pos';
import {
  CatalogoClientesStats,
  VIP_MIN_ORDERS_EXCLUSIVE,
  classifyClientSegment,
  obtenerHistorialCliente,
} from '../../../utils/customerClassification';
import { isConfirmedSaleEstado } from '../../../utils/financeAnalyticsHelper';
import { isVentaExpressCanceled } from '../../../utils/orderClosureHelper';
import { normalizeVentaItems } from '../../../utils/posItemsHelper';
import { getBogotaDateString } from '../../../utils/processRadarHelper';

export interface DailySalesPoint {
  fecha: string;
  label: string;
  facturadoTotal: number;
  pipelineTotal: number;
  pedidosFacturados: number;
  pedidosPipeline: number;
}

export interface HourlyActivityPoint {
  hora: number;
  etiqueta: string;
  pedidos: number;
  totalCOP: number;
}

export interface CategorySlicePoint {
  name: string;
  value: number;
  pedidos: number;
  color: string;
}

export interface TopProductoMetric {
  nombre: string;
  categoria: string;
  cantidad: number;
  ingresos: number;
}

export interface TopClienteMetric {
  id: string;
  nombre: string;
  telefono: string;
  segmento: 'VIP' | 'Recurrente' | 'Nuevo';
  pedidos: number;
  totalGastado: number;
}

export interface StockCriticoItem {
  id: string;
  tipo: 'vitrina' | 'resina' | 'filamento';
  nombre: string;
  detalle: string;
  stockActual: number;
  umbralCritico: number;
  unidad: string;
}

export interface TallerEstadoCount {
  estado: EstadoOT;
  cantidad: number;
  color: string;
}

export interface ExecutiveDashboardMetrics {
  todayStr: string;
  mesActualKey: string;
  mesAnteriorKey: string;

  // KPIs Principales (Solo Facturado: POS + Cotizaciones Aceptadas/Facturadas)
  ventasHoy: number;
  pedidosHoy: number;
  ventasMes: number;
  pedidosMes: number;
  ventasMesAnterior: number;
  crecimientoMesPct: number | null;
  ticketPromedioMes: number;
  carteraPorCobrar: number;

  // Pipeline Por Consolidar (Cotizaciones Borrador / Enviada / Parcial)
  pipelineMes: number;
  pipelineMesCount: number;
  pipelineTotal: number;
  pipelineTotalCount: number;

  // Doble Utilidad Mensual
  recaudadoMes: number;
  egresosMes: number;
  flujoCajaNetoMes: number;
  costoProduccionMes: number;
  margenOperativoMes: number;
  margenOperativoPct: number;

  // Series Temporales (30 días) y Horarias (24h)
  serie30Dias: DailySalesPoint[];
  actividadPorHora: HourlyActivityPoint[];
  horaPico: HourlyActivityPoint | null;

  // Distribución por Canal / Línea
  ventasPorLinea: CategorySlicePoint[];

  // Taller Funnel
  tallerPorEstado: TallerEstadoCount[];
  tallerTotalOrdenes: number;

  // Top Productos
  topProductosPorCantidad: TopProductoMetric[];
  topProductosPorIngresos: TopProductoMetric[];

  // CRM Clientes (VIP > 3 pedidos)
  totalClientes: number;
  clientesVip: number;
  clientesRecurrentes: number;
  clientesNuevos: number;
  ltvPromedio: number;
  topClientes: TopClienteMetric[];

  // Stock Crítico Unificado
  stockCritico: StockCriticoItem[];

  // Cupones
  cuponesActivos: number;
  totalCupones: number;
  ventasConCuponCount: number;
  tasaUsoCuponPct: number;
  descuentoCuponesTotal: number;
}

const CHART_PALETTE = ['#38bdf8', '#34d399', '#a855f7', '#fbbf24', '#f472b6', '#fb7185'];

const TALLER_ESTADOS_COLOR: Array<{ estado: EstadoOT; color: string }> = [
  { estado: 'En Cola', color: '#94a3b8' },
  { estado: 'Imprimiendo', color: '#38bdf8' },
  { estado: 'Curado', color: '#818cf8' },
  { estado: 'Pintura y Armado', color: '#fbbf24' },
  { estado: 'Control de Calidad', color: '#a855f7' },
  { estado: 'Listo para Entrega', color: '#34d399' },
  { estado: 'Entregado', color: '#10b981' },
];

function isCanceledText(raw?: string | null): boolean {
  const clean = String(raw || '').trim().toLowerCase();
  return clean.includes('cancel') || clean.includes('anul') || clean.includes('rechaz') || clean.includes('expir');
}

function getPreviousMonthKey(mesActualKey: string): string {
  const [yStr, mStr] = mesActualKey.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

function buildLast30DateKeys(todayStr: string): Array<{ fecha: string; label: string }> {
  const [y, m, d] = todayStr.split('-').map(Number);
  const baseUtc = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const result: Array<{ fecha: string; label: string }> = [];
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(baseUtc.getTime() - i * 86_400_000);
    const iso = dt.toISOString().slice(0, 10);
    const [, mm, dd] = iso.split('-');
    result.push({ fecha: iso, label: `${dd}/${mm}` });
  }
  return result;
}

function extractBogotaHour(isoOrDate?: string | null): number | null {
  if (!isoOrDate || !String(isoOrDate).includes('T')) return null;
  const dt = new Date(isoOrDate);
  if (Number.isNaN(dt.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Bogota',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(dt);
    const hVal = Number(parts.find(p => p.type === 'hour')?.value);
    if (!Number.isNaN(hVal)) return hVal === 24 ? 0 : hVal;
  } catch {
    // fallback local hour
  }
  return dt.getHours();
}

export interface BuildDashboardMetricsInput {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  cuentasCobro: CuentaCobro[];
  abonos: PaymentRecord[];
  egresos: EgresoTaller[];
  consumosReales: ConsumoRealProduccion[];
  clientes: Cliente[];
  productosStock: ProductoStock[];
  resinas: Resina[];
  filamentos: Filamento[];
  cupones?: CuponDescuento[];
  now?: Date;
}

export function buildExecutiveDashboardMetrics(input: BuildDashboardMetricsInput): ExecutiveDashboardMetrics {
  const now = input.now ?? new Date();
  const todayStr = getBogotaDateString(now);
  const mesActualKey = todayStr.slice(0, 7);
  const mesAnteriorKey = getPreviousMonthKey(mesActualKey);

  const dateKeys = buildLast30DateKeys(todayStr);
  const dailyMap = new Map<string, DailySalesPoint>();
  dateKeys.forEach(k => {
    dailyMap.set(k.fecha, {
      fecha: k.fecha,
      label: k.label,
      facturadoTotal: 0,
      pipelineTotal: 0,
      pedidosFacturados: 0,
      pedidosPipeline: 0,
    });
  });

  const hourlyBins: HourlyActivityPoint[] = Array.from({ length: 24 }, (_, hora) => ({
    hora,
    etiqueta: `${String(hora).padStart(2, '0')}h`,
    pedidos: 0,
    totalCOP: 0,
  }));

  const lineMap = new Map<string, { value: number; pedidos: number }>();
  const addLineSale = (cat: string, amount: number) => {
    if (amount <= 0) return;
    const prev = lineMap.get(cat) || { value: 0, pedidos: 0 };
    prev.value += amount;
    prev.pedidos += 1;
    lineMap.set(cat, prev);
  };

  const prodMap = new Map<string, TopProductoMetric>();
  const addProductMetric = (nombre: string, categoria: string, qty: number, revenue: number) => {
    const cleanName = (nombre || 'Producto 3D').trim();
    const key = cleanName.toLowerCase();
    const prev = prodMap.get(key) || { nombre: cleanName, categoria, cantidad: 0, ingresos: 0 };
    prev.cantidad += Math.max(0, qty);
    prev.ingresos += Math.max(0, revenue);
    prodMap.set(key, prev);
  };

  let ventasHoy = 0;
  let pedidosHoy = 0;
  let ventasMes = 0;
  let pedidosMes = 0;
  let ventasMesAnterior = 0;
  let carteraPorCobrar = 0;

  let pipelineMes = 0;
  let pipelineMesCount = 0;
  let pipelineTotal = 0;
  let pipelineTotalCount = 0;

  let costoProduccionMes = 0;
  let totalFacturadoCount = 0;
  let ventasConCuponCount = 0;
  let descuentoCuponesTotal = 0;

  // 1. Procesar Ventas POS Express
  for (const v of input.ventasExpress) {
    if (isVentaExpressCanceled(v)) continue;
    const total = Math.max(0, Number(v.total) || 0);
    const fecha = (v.fecha_venta || todayStr).slice(0, 10);
    const saldo = Math.max(0, Number(v.saldo_pendiente) || 0);
    carteraPorCobrar += saldo;
    totalFacturadoCount += 1;

    if (v.cupon_codigo && String(v.cupon_codigo).trim()) {
      ventasConCuponCount += 1;
      descuentoCuponesTotal += Math.max(0, Number(v.cupon_descuento_monto) || 0);
    }

    if (fecha === todayStr) {
      ventasHoy += total;
      pedidosHoy += 1;
    }
    if (fecha.startsWith(mesActualKey)) {
      ventasMes += total;
      pedidosMes += 1;
    } else if (fecha.startsWith(mesAnteriorKey)) {
      ventasMesAnterior += total;
    }

    const dayPt = dailyMap.get(fecha);
    if (dayPt) {
      dayPt.facturadoTotal += total;
      dayPt.pedidosFacturados += 1;
    }

    const hour = extractBogotaHour(v.ultima_actividad_at || v.fecha_venta);
    if (hour !== null && hourlyBins[hour]) {
      hourlyBins[hour].pedidos += 1;
      hourlyBins[hour].totalCOP += total;
    }

    const items = normalizeVentaItems(v);
    addLineSale(v.requiere_ot ? 'POS Bajo Pedido (OT)' : 'POS Vitrina Inmediata', total);
    for (const item of items) {
      addProductMetric(
        item.nombre_producto || v.nombre_producto || 'Venta POS',
        v.tematica_ocasion || 'POS Express',
        Number(item.cantidad) || 1,
        Number(item.subtotal) || total
      );
    }
  }

  // 2. Procesar Cotizaciones (Separando Facturadas vs Pipeline Por Consolidar)
  const confirmedCotIds = new Set<string>();
  for (const c of input.cotizaciones) {
    if (isCanceledText(c.estado)) continue;
    const total = Math.max(0, Number(c.total) || 0);
    const fecha = (c.fecha || todayStr).slice(0, 10);

    if (isConfirmedSaleEstado(c.estado)) {
      confirmedCotIds.add(c.id);
      totalFacturadoCount += 1;
      if (c.cupon_codigo && String(c.cupon_codigo).trim()) {
        ventasConCuponCount += 1;
        descuentoCuponesTotal += Math.max(0, Number(c.cupon_descuento_monto) || 0);
      }

      const saldo = Math.max(0, Number(c.saldo_pendiente) || 0);
      carteraPorCobrar += saldo;

      if (fecha === todayStr) {
        ventasHoy += total;
        pedidosHoy += 1;
      }
      if (fecha.startsWith(mesActualKey)) {
        ventasMes += total;
        pedidosMes += 1;
        costoProduccionMes += Math.max(0, Number(c.costo_total_taller) || 0);
      } else if (fecha.startsWith(mesAnteriorKey)) {
        ventasMesAnterior += total;
      }

      const dayPt = dailyMap.get(fecha);
      if (dayPt) {
        dayPt.facturadoTotal += total;
        dayPt.pedidosFacturados += 1;
      }

      const hour = extractBogotaHour(c.ultima_actividad_at || c.fecha);
      if (hour !== null && hourlyBins[hour]) {
        hourlyBins[hour].pedidos += 1;
        hourlyBins[hour].totalCOP += total;
      }

      const hasResina = (c.items || []).some(i => i.tecnologia === 'SLA_RESINA');
      const hasFdm = (c.items || []).some(i => i.tecnologia === 'FDM_FILAMENTO');
      const lineaLabel = hasResina && hasFdm
        ? 'Cotización Mixta SLA/FDM'
        : hasFdm
          ? 'Cotización FDM Filamento'
          : 'Cotización SLA Resina';
      addLineSale(lineaLabel, total);

      for (const item of c.items || []) {
        addProductMetric(
          item.nombre_item || 'Pieza 3D',
          item.tecnologia === 'FDM_FILAMENTO' ? 'FDM Filamento' : 'SLA Resina',
          Number(item.cantidad) || 1,
          Number(item.precio_total) || 0
        );
      }
    } else {
      // Pipeline Por Consolidar (Borrador, Enviada, Parcial)
      pipelineTotal += total;
      pipelineTotalCount += 1;
      if (fecha.startsWith(mesActualKey)) {
        pipelineMes += total;
        pipelineMesCount += 1;
      }
      const dayPt = dailyMap.get(fecha);
      if (dayPt) {
        dayPt.pipelineTotal += total;
        dayPt.pedidosPipeline += 1;
      }
    }
  }

  // Sumar saldos pendientes de cuentas de cobro no cubiertas por cotizaciones ya contadas
  const cuentaCotIdsSeen = new Set<string>();
  for (const cc of input.cuentasCobro) {
    if (isCanceledText(cc.estado_pago)) continue;
    if (cc.cotizacion_id && confirmedCotIds.has(cc.cotizacion_id)) continue;
    if (cc.id && cuentaCotIdsSeen.has(cc.id)) continue;
    cuentaCotIdsSeen.add(cc.id);
    carteraPorCobrar += Math.max(0, Number(cc.saldo_pendiente) || 0);
  }

  // 3. Flujo de Caja Neto del Mes y Costos de Consumos Reales del Mes
  let recaudadoMes = 0;
  for (const ab of input.abonos) {
    if (ab.tipo_movimiento === 'RETENIDO_CANCELACION') continue;
    const f = (ab.fecha_pago || ab.created_at || todayStr).slice(0, 10);
    if (f.startsWith(mesActualKey)) {
      recaudadoMes += Math.max(0, Number(ab.monto) || 0);
    }
  }

  let egresosMes = 0;
  for (const eg of input.egresos) {
    const f = (eg.fecha || todayStr).slice(0, 10);
    if (f.startsWith(mesActualKey)) {
      egresosMes += Math.max(0, Number(eg.monto) || 0);
    }
  }

  // Consumos reales adicionales del mes (si no existe costo_total_taller en cotizaciones del mes)
  let consumosMes = 0;
  for (const cr of input.consumosReales) {
    const f = (cr.created_at || todayStr).slice(0, 10);
    if (f.startsWith(mesActualKey)) {
      consumosMes += Math.max(0, Number(cr.costo_total_real) || 0);
    }
  }
  if (costoProduccionMes === 0 && consumosMes > 0) {
    costoProduccionMes = consumosMes;
  }

  const flujoCajaNetoMes = recaudadoMes - egresosMes;
  const margenOperativoMes = ventasMes - costoProduccionMes;
  const margenOperativoPct = ventasMes > 0 ? (margenOperativoMes / ventasMes) * 100 : 0;

  const crecimientoMesPct =
    ventasMesAnterior > 0
      ? ((ventasMes - ventasMesAnterior) / ventasMesAnterior) * 100
      : null;

  const ticketPromedioMes = pedidosMes > 0 ? ventasMes / pedidosMes : 0;

  // Hora pico (solo si hay al menos un pedido con marca horaria)
  const sortedByHourOrders = [...hourlyBins].sort((a, b) => b.pedidos - a.pedidos || b.totalCOP - a.totalCOP);
  const horaPico = sortedByHourOrders[0] && sortedByHourOrders[0].pedidos > 0 ? sortedByHourOrders[0] : null;

  // Ventas por línea ordenadas
  const ventasPorLinea: CategorySlicePoint[] = Array.from(lineMap.entries())
    .map(([name, info], idx) => ({
      name,
      value: Math.round(info.value),
      pedidos: info.pedidos,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }))
    .sort((a, b) => b.value - a.value);

  // Embudo de Taller por Estado
  const tallerCounts = new Map<EstadoOT, number>();
  for (const ot of input.ordenes) {
    tallerCounts.set(ot.estado, (tallerCounts.get(ot.estado) || 0) + 1);
  }
  const tallerPorEstado: TallerEstadoCount[] = TALLER_ESTADOS_COLOR.map(item => ({
    estado: item.estado,
    cantidad: tallerCounts.get(item.estado) || 0,
    color: item.color,
  }));

  // Top Productos
  const allProducts = Array.from(prodMap.values());
  const topProductosPorCantidad = [...allProducts]
    .sort((a, b) => b.cantidad - a.cantidad || b.ingresos - a.ingresos)
    .slice(0, 10);
  const topProductosPorIngresos = [...allProducts]
    .sort((a, b) => b.ingresos - a.ingresos || b.cantidad - a.cantidad)
    .slice(0, 10);

  // CRM Clientes (VIP > 3 pedidos)
  const stats = new CatalogoClientesStats(input.cotizaciones, input.ventasExpress);
  let clientesVip = 0;
  let clientesRecurrentes = 0;
  let clientesNuevos = 0;
  let sumaGastadoClientes = 0;
  const clienteRanking: TopClienteMetric[] = [];

  for (const cl of input.clientes) {
    const hist = obtenerHistorialCliente(cl, input.cotizaciones, input.ventasExpress, input.ordenes);
    const totalPedidos = Math.max(stats.getTransaccionesCount(cl), hist.cotizaciones.length + hist.ventas.length);
    const segmento = classifyClientSegment(totalPedidos);
    if (totalPedidos > VIP_MIN_ORDERS_EXCLUSIVE) clientesVip += 1;
    else if (totalPedidos >= 2) clientesRecurrentes += 1;
    else clientesNuevos += 1;

    sumaGastadoClientes += hist.resumen.totalOperado;
    clienteRanking.push({
      id: cl.id,
      nombre: cl.nombre,
      telefono: cl.telefono || '',
      segmento,
      pedidos: totalPedidos,
      totalGastado: hist.resumen.totalOperado,
    });
  }
  const ltvPromedio = input.clientes.length > 0 ? Math.round(sumaGastadoClientes / input.clientes.length) : 0;
  const topClientes = clienteRanking
    .sort((a, b) => b.totalGastado - a.totalGastado || b.pedidos - a.pedidos)
    .slice(0, 5);

  // Stock Crítico Unificado: Vitrina <= 5 (o stock_minimo) + Resinas/Filamentos <= 200g
  const stockCritico: StockCriticoItem[] = [];
  for (const prod of input.productosStock) {
    const umbral = typeof prod.stock_minimo === 'number' && prod.stock_minimo > 0 ? prod.stock_minimo : 5;
    if ((Number(prod.stock_actual) || 0) <= umbral) {
      stockCritico.push({
        id: `vit_${prod.id}`,
        tipo: 'vitrina',
        nombre: prod.nombre,
        detalle: prod.categoria || 'Vitrina',
        stockActual: Number(prod.stock_actual) || 0,
        umbralCritico: umbral,
        unidad: 'uds',
      });
    }
  }
  for (const res of input.resinas) {
    if (res.activo === false) continue;
    const peso = Number(res.peso_g) || 0;
    if (peso <= 200) {
      stockCritico.push({
        id: `res_${res.id}`,
        tipo: 'resina',
        nombre: `${res.marca} ${res.tipo} (${res.color})`,
        detalle: 'Resina SLA',
        stockActual: Math.round(peso),
        umbralCritico: 200,
        unidad: 'g',
      });
    }
  }
  for (const fil of input.filamentos) {
    if (fil.activo === false) continue;
    const peso = Number(fil.stock_actual_g) || 0;
    if (peso <= 200) {
      stockCritico.push({
        id: `fil_${fil.id}`,
        tipo: 'filamento',
        nombre: `${fil.marca} ${fil.tipo} (${fil.color})`,
        detalle: 'Filamento FDM',
        stockActual: Math.round(peso),
        umbralCritico: 200,
        unidad: 'g',
      });
    }
  }
  stockCritico.sort((a, b) => a.stockActual - b.stockActual);

  const cuponesList = input.cupones || [];
  const cuponesActivos = cuponesList.filter(c => c.activo).length;
  const tasaUsoCuponPct = totalFacturadoCount > 0 ? (ventasConCuponCount / totalFacturadoCount) * 100 : 0;

  return {
    todayStr,
    mesActualKey,
    mesAnteriorKey,
    ventasHoy: Math.round(ventasHoy),
    pedidosHoy,
    ventasMes: Math.round(ventasMes),
    pedidosMes,
    ventasMesAnterior: Math.round(ventasMesAnterior),
    crecimientoMesPct,
    ticketPromedioMes: Math.round(ticketPromedioMes),
    carteraPorCobrar: Math.round(carteraPorCobrar),
    pipelineMes: Math.round(pipelineMes),
    pipelineMesCount,
    pipelineTotal: Math.round(pipelineTotal),
    pipelineTotalCount,
    recaudadoMes: Math.round(recaudadoMes),
    egresosMes: Math.round(egresosMes),
    flujoCajaNetoMes: Math.round(flujoCajaNetoMes),
    costoProduccionMes: Math.round(costoProduccionMes),
    margenOperativoMes: Math.round(margenOperativoMes),
    margenOperativoPct,
    serie30Dias: Array.from(dailyMap.values()),
    actividadPorHora: hourlyBins,
    horaPico,
    ventasPorLinea,
    tallerPorEstado,
    tallerTotalOrdenes: input.ordenes.length,
    topProductosPorCantidad,
    topProductosPorIngresos,
    totalClientes: input.clientes.length,
    clientesVip,
    clientesRecurrentes,
    clientesNuevos,
    ltvPromedio,
    topClientes,
    stockCritico,
    cuponesActivos,
    totalCupones: cuponesList.length,
    ventasConCuponCount,
    tasaUsoCuponPct,
    descuentoCuponesTotal: Math.round(descuentoCuponesTotal),
  };
}
