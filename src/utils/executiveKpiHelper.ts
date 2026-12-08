import type {
  Cotizacion,
  CuentaCobro,
  Filamento,
  Insumo,
  OrdenTrabajo,
  ProductoStock,
  Resina,
  SolicitudInsumo
} from '../types';
import type { VentaExpress } from '../types/pos';
import { calcularAlertaCobro } from '../services/posService';
import { normalizeVentaItems } from './posItemsHelper';
import {
  EquipoResponsableKey,
  ProcessRadarSnapshot,
  buildProcessRadarSnapshot,
  getBogotaDateString
} from './processRadarHelper';
import { normalizeOwnerName } from './salesOwnership';

export interface MetodoPagoKpi {
  metodo: string;
  recaudadoCOP: number;
  transacciones: number;
}

export interface TopProductoKpi {
  nombre: string;
  unidades: number;
  ingresosCOP: number;
  entregadas: number;
  pendientes: number;
  origen: 'POS' | 'Cotización' | 'Mixto';
}

export interface TopDeudorKpi {
  cliente: string;
  telefono: string;
  saldoPendienteCOP: number;
  esFiado: boolean;
  fechaMasProxima?: string;
  documentos: string[];
}

export interface ResponsableKpiSummary {
  nombre: EquipoResponsableKey;
  cotizacionesCount: number;
  posCount: number;
  facturadoCOP: number;
  recaudadoCOP: number;
  porCobrarCOP: number;
  estancados3d: number;
}

export interface ExecutiveKpiReport {
  fechaCorte: string;
  radar: ProcessRadarSnapshot;
  ingresosPagos: {
    totalFacturado: number;
    totalRecaudado: number;
    totalPorCobrar: number;
    tasaRecaudoPct: number;
    totalFiadosCOP: number;
    cantidadFiados: number;
    cobrosVencidosCount: number;
    cobrosVencidosCOP: number;
    metodosPago: MetodoPagoKpi[];
  };
  cartera: {
    cuentasActivas: number;
    cuentasPagadas: number;
    saldoCuentasCobro: number;
    saldoPOS: number;
    clientesConDeuda: number;
    topDeudores: TopDeudorKpi[];
  };
  produccionFaltantes: {
    otsActivas: number;
    otsEntregadas: number;
    colaImpresionJuan: number;
    modeladosPendientesGerman: number;
    otsEstancadas3d: number;
    cotizacionesHuerfanas3d: number;
    posEstancadas3d: number;
    unidadesFaltantesEntregaPOS: number;
    entregasParcialesActivas: number;
    tasaConversionCotizacionesPct: number;
  };
  productos: {
    topProductos: TopProductoKpi[];
  };
  inventario: {
    productosStockTotal: number;
    productosAgotados: number;
    productosStockBajo: number;
    valorInventarioVitrinaCOP: number;
    resinasCriticas: number;
    filamentosCriticos: number;
    insumosCriticos: number;
    solicitudesSOSAbiertas: number;
  };
  porResponsable: Record<EquipoResponsableKey, ResponsableKpiSummary>;
}

function isApprovedCot(estado?: string): boolean {
  const clean = String(estado || '').toLowerCase();
  return clean.includes('aprob') || clean.includes('acept') || clean.includes('factur');
}

function toResponsableKey(raw?: string | null): EquipoResponsableKey {
  const norm = normalizeOwnerName(raw);
  if (norm === 'Germán' || norm === 'Wendy' || norm === 'Juan') return norm;
  return 'Sin asignar';
}

function createEmptyRespKpi(nombre: EquipoResponsableKey): ResponsableKpiSummary {
  return {
    nombre,
    cotizacionesCount: 0,
    posCount: 0,
    facturadoCOP: 0,
    recaudadoCOP: 0,
    porCobrarCOP: 0,
    estancados3d: 0
  };
}

/**
 * Consolida en tiempo real todos los KPIs gerenciales de WJGEEKS 3D PRO.
 */
export function buildExecutiveKpiReport(params: {
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  cuentas?: CuentaCobro[];
  productosStock?: ProductoStock[];
  resinas?: Resina[];
  filamentos?: Filamento[];
  insumos?: Insumo[];
  solicitudesInsumos?: SolicitudInsumo[];
  now?: Date;
}): ExecutiveKpiReport {
  const now = params.now || new Date();
  const fechaCorte = getBogotaDateString(now);
  const cotizaciones = params.cotizaciones || [];
  const ventasExpress = params.ventasExpress || [];
  const ordenes = params.ordenes || [];
  const cuentas = params.cuentas || [];
  const productosStock = params.productosStock || [];
  const resinas = params.resinas || [];
  const filamentos = params.filamentos || [];
  const insumos = params.insumos || [];
  const solicitudesInsumos = params.solicitudesInsumos || [];

  const radar = buildProcessRadarSnapshot({ cotizaciones, ventasExpress, ordenes, now });

  // 1. Ingresos, Recaudo, Fiados y Métodos de Pago
  const cotsAprobadas = cotizaciones.filter(c => isApprovedCot(c.estado));
  const cotsCerradasTotal = cotizaciones.filter(c => {
    const e = String(c.estado || '').toLowerCase();
    return isApprovedCot(c.estado) || e.includes('rechaz');
  });
  const tasaConversionCotizacionesPct =
    cotizaciones.length > 0
      ? Math.round((cotsAprobadas.length / Math.max(1, cotsCerradasTotal.length || cotizaciones.length)) * 100)
      : 0;

  let totalFacturado = 0;
  let totalRecaudado = 0;
  let totalFiadosCOP = 0;
  let cantidadFiados = 0;
  let cobrosVencidosCount = 0;
  let cobrosVencidosCOP = 0;

  const metodosMap = new Map<string, { recaudadoCOP: number; transacciones: number }>();
  const addMetodo = (metodoRaw?: string, monto: number = 0) => {
    if (monto <= 0) return;
    const metodo = (metodoRaw || 'Bre-B').trim() || 'Bre-B';
    const prev = metodosMap.get(metodo) || { recaudadoCOP: 0, transacciones: 0 };
    metodosMap.set(metodo, {
      recaudadoCOP: prev.recaudadoCOP + monto,
      transacciones: prev.transacciones + 1
    });
  };

  const deudoresMap = new Map<string, TopDeudorKpi>();
  const addDeuda = (
    cliente: string,
    telefono: string,
    saldo: number,
    docCode: string,
    esFiado: boolean,
    fechaPago?: string
  ) => {
    if (saldo <= 0) return;
    const key = (telefono || cliente || docCode).trim().toLowerCase();
    const prev = deudoresMap.get(key) || {
      cliente: cliente || 'Cliente',
      telefono: telefono || '',
      saldoPendienteCOP: 0,
      esFiado: false,
      fechaMasProxima: fechaPago,
      documentos: []
    };
    const nextFecha =
      fechaPago && (!prev.fechaMasProxima || fechaPago < prev.fechaMasProxima)
        ? fechaPago
        : prev.fechaMasProxima;
    deudoresMap.set(key, {
      cliente: prev.cliente || cliente,
      telefono: prev.telefono || telefono,
      saldoPendienteCOP: prev.saldoPendienteCOP + saldo,
      esFiado: prev.esFiado || esFiado,
      fechaMasProxima: nextFecha,
      documentos: prev.documentos.includes(docCode) ? prev.documentos : [...prev.documentos, docCode]
    });
  };

  const porResponsable: Record<EquipoResponsableKey, ResponsableKpiSummary> = {
    Germán: createEmptyRespKpi('Germán'),
    Wendy: createEmptyRespKpi('Wendy'),
    Juan: createEmptyRespKpi('Juan'),
    'Sin asignar': createEmptyRespKpi('Sin asignar')
  };

  // Cotizaciones aprobadas -> facturado/recaudado
  cotsAprobadas.forEach(c => {
    const tot = Math.max(0, Number(c.total) || 0);
    const ab = Math.min(tot, Math.max(0, Number(c.abono) || 0));
    const sal = c.saldo_pendiente !== undefined ? Math.max(0, Number(c.saldo_pendiente) || 0) : Math.max(0, tot - ab);
    totalFacturado += tot;
    totalRecaudado += ab;
    addMetodo(c.metodo_pago, ab);
    if (sal > 0) {
      addDeuda(c.cliente?.nombre || 'Cliente', c.cliente?.telefono || '', sal, c.numero_cot, c.estado_pago === 'Fiado / Crédito');
    }
    const resp = toResponsableKey(c.vendedor);
    porResponsable[resp].facturadoCOP += tot;
    porResponsable[resp].recaudadoCOP += ab;
    porResponsable[resp].porCobrarCOP += sal;
  });

  cotizaciones.forEach(c => {
    const resp = toResponsableKey(c.vendedor);
    porResponsable[resp].cotizacionesCount += 1;
  });

  // Ventas POS 2.0
  let saldoPOS = 0;
  let unidadesFaltantesEntregaPOS = 0;
  let entregasParcialesActivas = 0;

  ventasExpress.forEach(v => {
    const tot = Math.max(0, Number(v.total) || 0);
    const ab = Math.min(tot, Math.max(0, Number(v.abono) || 0));
    const sal = Math.max(0, Number(v.saldo_pendiente) || 0);
    totalFacturado += tot;
    totalRecaudado += ab;
    saldoPOS += sal;
    addMetodo(v.metodo_pago, ab);

    const esFiado = (Boolean(v.es_fiado) || v.estado_pago === 'Fiado / Crédito') && sal > 0;
    if (esFiado) {
      totalFiadosCOP += sal;
      cantidadFiados += 1;
    }

    if (sal > 0) {
      const alerta = calcularAlertaCobro(v.fecha_prometida_pago, sal);
      if (alerta.nivel === 'vencido' || alerta.nivel === 'hoy') {
        cobrosVencidosCount += 1;
        cobrosVencidosCOP += sal;
      }
      addDeuda(v.cliente_nombre, v.cliente_telefono, sal, v.numero_venta, esFiado, v.fecha_prometida_pago);
    }

    const pend = Number(v.cantidad_pendiente_total) || 0;
    unidadesFaltantesEntregaPOS += pend;
    if (v.estado_entrega === 'parcial') {
      entregasParcialesActivas += 1;
    }

    const resp = toResponsableKey(v.creado_por);
    porResponsable[resp].posCount += 1;
    porResponsable[resp].facturadoCOP += tot;
    porResponsable[resp].recaudadoCOP += ab;
    porResponsable[resp].porCobrarCOP += sal;
  });

  (['Germán', 'Wendy', 'Juan', 'Sin asignar'] as const).forEach(k => {
    const r = radar.porResponsable[k];
    porResponsable[k].estancados3d = r.cotizacionesEstancadas + r.posEstancadas + r.otsEstancadas;
  });

  // Cuentas de cobro formales
  const cuentasActivas = cuentas.filter(c => (Number(c.saldo_pendiente) || 0) > 0);
  const cuentasPagadas = cuentas.filter(c => (Number(c.saldo_pendiente) || 0) <= 0);
  const saldoCuentasCobro = cuentasActivas.reduce((acc, c) => acc + Math.max(0, Number(c.saldo_pendiente) || 0), 0);

  // Evitar doble conteo si una cuenta formal está atada a una cotización ya contabilizada arriba en deudores:
  // En topDeudores priorizamos el saldo máximo real entre CCs y cotizaciones sin duplicar docCode
  cuentasActivas.forEach(cc => {
    const sal = Math.max(0, Number(cc.saldo_pendiente) || 0);
    if (sal > 0 && !cc.cotizacion_numero) {
      addDeuda(cc.cliente?.nombre || 'Cliente', cc.cliente?.telefono || '', sal, cc.numero_cc, false);
    }
  });

  // Cartera pendiente consolidada (cotizaciones aprobadas con saldo + POS con saldo + cuentas manuales sin cotización)
  const saldoCotsAprobadas = cotsAprobadas.reduce(
    (acc, c) => acc + (c.saldo_pendiente !== undefined ? Math.max(0, Number(c.saldo_pendiente) || 0) : Math.max(0, (Number(c.total) || 0) - (Number(c.abono) || 0))),
    0
  );
  const saldoCuentasManuales = cuentasActivas
    .filter(c => !c.cotizacion_id && !c.cotizacion_numero)
    .reduce((acc, c) => acc + Math.max(0, Number(c.saldo_pendiente) || 0), 0);
  const totalPorCobrar = saldoCotsAprobadas + saldoPOS + saldoCuentasManuales;
  const tasaRecaudoPct =
    totalFacturado > 0
      ? Math.min(100, Math.round((totalRecaudado / totalFacturado) * 100))
      : 100;

  const metodosPago: MetodoPagoKpi[] = Array.from(metodosMap.entries())
    .map(([metodo, info]) => ({ metodo, ...info }))
    .sort((a, b) => b.recaudadoCOP - a.recaudadoCOP);

  const topDeudores = Array.from(deudoresMap.values())
    .sort((a, b) => b.saldoPendienteCOP - a.saldoPendienteCOP)
    .slice(0, 6);

  // 2. Top Productos (POS 2.0 multi-ítem + Cotizaciones aprobadas)
  const productosMap = new Map<string, TopProductoKpi>();
  const addProd = (nombreRaw: string, unidades: number, ingresos: number, entregadas: number, pendientes: number, src: 'POS' | 'Cotización') => {
    const key = nombreRaw.trim().toLowerCase() || 'producto';
    const prev = productosMap.get(key);
    if (!prev) {
      productosMap.set(key, {
        nombre: nombreRaw.trim() || 'Producto 3D',
        unidades,
        ingresosCOP: ingresos,
        entregadas,
        pendientes,
        origen: src
      });
    } else {
      productosMap.set(key, {
        nombre: prev.nombre,
        unidades: prev.unidades + unidades,
        ingresosCOP: prev.ingresosCOP + ingresos,
        entregadas: prev.entregadas + entregadas,
        pendientes: prev.pendientes + pendientes,
        origen: prev.origen === src ? src : 'Mixto'
      });
    }
  };

  ventasExpress.forEach(v => {
    const items = normalizeVentaItems(v);
    items.forEach(it => {
      const pend = Math.max(0, it.cantidad - it.cantidad_entregada);
      addProd(it.nombre_producto, it.cantidad, it.subtotal, it.cantidad_entregada, pend, 'POS');
    });
  });

  cotsAprobadas.forEach(c => {
    (c.items || []).forEach(it => {
      const cant = Math.max(1, Number(it.cantidad) || 1);
      addProd(it.nombre_item || 'Pieza 3D', cant, Number(it.precio_total) || 0, 0, cant, 'Cotización');
    });
  });

  const topProductos = Array.from(productosMap.values())
    .sort((a, b) => b.ingresosCOP - a.ingresosCOP)
    .slice(0, 8);

  // 3. Salud de Inventario & Bodega
  const productosAgotados = productosStock.filter(p => (Number(p.stock_actual) || 0) <= 0).length;
  const productosStockBajo = productosStock.filter(p => {
    const act = Number(p.stock_actual) || 0;
    const min = Number(p.stock_minimo ?? 2);
    return act > 0 && act <= min;
  }).length;
  const valorInventarioVitrinaCOP = productosStock.reduce(
    (acc, p) => acc + Math.max(0, Number(p.stock_actual) || 0) * Math.max(0, Number(p.precio_unitario) || 0),
    0
  );
  const resinasCriticas = resinas.filter(r => Number(r.peso_g ?? 0) <= 200).length;
  const filamentosCriticos = filamentos.filter(f => Number(f.stock_actual_g ?? f.peso_bobina_g ?? 0) <= 200).length;
  const insumosCriticos = insumos.filter(i => Number(i.stock_actual ?? i.presentacion ?? 0) <= 2).length;
  const solicitudesSOSAbiertas = solicitudesInsumos.filter(s => s.estado !== 'recibido' && s.estado !== 'cancelado').length;

  return {
    fechaCorte,
    radar,
    ingresosPagos: {
      totalFacturado,
      totalRecaudado,
      totalPorCobrar,
      tasaRecaudoPct,
      totalFiadosCOP,
      cantidadFiados,
      cobrosVencidosCount,
      cobrosVencidosCOP,
      metodosPago
    },
    cartera: {
      cuentasActivas: cuentasActivas.length,
      cuentasPagadas: cuentasPagadas.length,
      saldoCuentasCobro,
      saldoPOS,
      clientesConDeuda: deudoresMap.size,
      topDeudores
    },
    produccionFaltantes: {
      otsActivas: radar.ordenesActivas.length,
      otsEntregadas: ordenes.filter(o => o.estado === 'Entregado').length,
      colaImpresionJuan: radar.colaImpresion.length,
      modeladosPendientesGerman: radar.modeladoPendiente.length,
      otsEstancadas3d: radar.ordenesEstancadas.length,
      cotizacionesHuerfanas3d: radar.cotizacionesEstancadas.length,
      posEstancadas3d: radar.posEstancadas.length,
      unidadesFaltantesEntregaPOS,
      entregasParcialesActivas,
      tasaConversionCotizacionesPct
    },
    productos: {
      topProductos
    },
    inventario: {
      productosStockTotal: productosStock.length,
      productosAgotados,
      productosStockBajo,
      valorInventarioVitrinaCOP,
      resinasCriticas,
      filamentosCriticos,
      insumosCriticos,
      solicitudesSOSAbiertas
    },
    porResponsable
  };
}
