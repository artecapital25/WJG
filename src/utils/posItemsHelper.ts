import type { OrdenTrabajo } from '../types';
import type {
  EstadoEntregaPOS,
  EstadoPagoExpress,
  ModoDescuentoStockPOS,
  VentaExpress,
  VentaExpressItem,
} from '../types/pos';

export function createEmptyPosItem(
  overrides: Partial<VentaExpressItem> = {}
): VentaExpressItem {
  const cantidad = Math.max(1, Math.round(Number(overrides.cantidad) || 1));
  const precioUnitario = Math.max(0, Number(overrides.precio_unitario ?? 0) || 0);
  const estadoEntrega: EstadoEntregaPOS = overrides.estado_entrega || 'no_entregado';

  return normalizePosItem({
    id:
      overrides.id ||
      `pos-it-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nombre_producto: overrides.nombre_producto || '',
    foto_url: overrides.foto_url,
    tematica_ocasion: overrides.tematica_ocasion,
    tarifa_id: overrides.tarifa_id,
    producto_stock_id: overrides.producto_stock_id,
    cantidad,
    precio_unitario: precioUnitario,
    subtotal: Math.round(cantidad * precioUnitario),
    estado_entrega: estadoEntrega,
    cantidad_entregada: overrides.cantidad_entregada ?? (estadoEntrega === 'entregado' ? cantidad : 0),
    cantidad_pendiente_produccion:
      overrides.cantidad_pendiente_produccion ?? (estadoEntrega === 'entregado' ? 0 : cantidad),
    requiere_ot: overrides.requiere_ot ?? estadoEntrega !== 'entregado',
    estado_diseno: overrides.estado_diseno || 'ya_realizado',
    enlace_diseno: overrides.enlace_diseno,
    notas_diseno: overrides.notas_diseno,
    modo_descuento_stock: overrides.modo_descuento_stock,
    stock_descontado_cantidad: overrides.stock_descontado_cantidad,
    ot_id: overrides.ot_id,
    ot_numero: overrides.ot_numero,
  });
}

export function normalizePosItem(raw: Partial<VentaExpressItem>): VentaExpressItem {
  const cantidad = Math.max(1, Math.round(Number(raw.cantidad) || 1));
  const precioUnitario = Math.max(0, Number(raw.precio_unitario) || 0);
  const subtotal = Math.round(cantidad * precioUnitario);

  let estadoEntrega: EstadoEntregaPOS =
    raw.estado_entrega === 'entregado' ||
    raw.estado_entrega === 'parcial' ||
    raw.estado_entrega === 'no_entregado'
      ? raw.estado_entrega
      : raw.requiere_ot === false
        ? 'entregado'
        : 'no_entregado';

  let cantidadEntregada = 0;
  let cantidadPendiente = 0;

  if (estadoEntrega === 'entregado') {
    cantidadEntregada = cantidad;
    cantidadPendiente = 0;
  } else if (estadoEntrega === 'no_entregado') {
    cantidadEntregada = 0;
    cantidadPendiente = cantidad;
  } else {
    // Entrega parcial: requiere al menos 1 entregada y 1 pendiente cuando cantidad > 1
    if (cantidad <= 1) {
      estadoEntrega = 'no_entregado';
      cantidadEntregada = 0;
      cantidadPendiente = 1;
    } else {
      const rawEnt = Math.round(Number(raw.cantidad_entregada ?? 1));
      cantidadEntregada = Math.max(1, Math.min(cantidad - 1, rawEnt));
      cantidadPendiente = cantidad - cantidadEntregada;
    }
  }

  const requiereOT = cantidadPendiente > 0;

  return {
    id:
      raw.id ||
      `pos-it-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nombre_producto: String(raw.nombre_producto || '').trimStart(),
    foto_url: raw.foto_url || undefined,
    tematica_ocasion: raw.tematica_ocasion || undefined,
    tarifa_id: raw.tarifa_id || undefined,
    producto_stock_id: raw.producto_stock_id || undefined,
    cantidad,
    precio_unitario: precioUnitario,
    subtotal,
    estado_entrega: estadoEntrega,
    cantidad_entregada: cantidadEntregada,
    cantidad_pendiente_produccion: cantidadPendiente,
    requiere_ot: requiereOT,
    estado_diseno: requiereOT ? raw.estado_diseno || 'ya_realizado' : raw.estado_diseno,
    enlace_diseno: raw.enlace_diseno || undefined,
    notas_diseno: raw.notas_diseno || undefined,
    modo_descuento_stock: raw.modo_descuento_stock,
    stock_descontado_cantidad: raw.stock_descontado_cantidad,
    ot_id: raw.ot_id || undefined,
    ot_numero: raw.ot_numero || undefined,
  };
}

/**
 * Convierte cualquier venta POS (multi-producto o legado de 1 solo producto) en una lista normalizada de ítems.
 */
export function normalizeVentaItems(venta: Partial<VentaExpress>): VentaExpressItem[] {
  if (Array.isArray(venta.items) && venta.items.length > 0) {
    return venta.items.map(it => normalizePosItem(it));
  }

  const cantidad = Math.max(1, Math.round(Number(venta.cantidad_vendida) || 1));
  const total = Math.max(0, Number(venta.total) || 0);
  const precioUnitario = Math.round(total / cantidad);
  const requiereOT = Boolean(venta.requiere_ot);

  let estadoEntrega: EstadoEntregaPOS = venta.estado_entrega || (requiereOT ? 'no_entregado' : 'entregado');
  let entregadas =
    venta.cantidad_entregada_total !== undefined
      ? Math.max(0, Math.min(cantidad, Number(venta.cantidad_entregada_total) || 0))
      : estadoEntrega === 'entregado'
        ? cantidad
        : 0;

  if (estadoEntrega === 'parcial' && cantidad <= 1) {
    estadoEntrega = requiereOT ? 'no_entregado' : 'entregado';
    entregadas = requiereOT ? 0 : 1;
  }

  return [
    normalizePosItem({
      id: venta.id ? `${venta.id}-item-1` : 'pos-it-1',
      nombre_producto: venta.nombre_producto || 'Producto POS',
      foto_url: venta.foto_url,
      tematica_ocasion: venta.tematica_ocasion,
      tarifa_id: venta.tarifa_id,
      producto_stock_id: venta.producto_stock_id,
      cantidad,
      precio_unitario: precioUnitario,
      estado_entrega: estadoEntrega,
      cantidad_entregada: entregadas,
      requiere_ot: requiereOT,
      estado_diseno: venta.estado_diseno,
      enlace_diseno: venta.enlace_diseno,
      notas_diseno: venta.notas_diseno,
      modo_descuento_stock: venta.modo_descuento_stock,
      ot_id: venta.ot_id,
      ot_numero: venta.ot_numero,
    }),
  ];
}

export interface VentaItemsSummary {
  nombreResumen: string;
  totalBruto: number;
  cantidadTotal: number;
  cantidadEntregadaTotal: number;
  cantidadPendienteTotal: number;
  estadoEntregaGlobal: EstadoEntregaPOS;
  requiereOT: boolean;
  primeraFoto?: string;
  otIds: string[];
  otNumeros: string[];
}

export function summarizeVentaItems(items: VentaExpressItem[]): VentaItemsSummary {
  const norm = items.map(normalizePosItem);
  const totalBruto = norm.reduce((s, it) => s + it.subtotal, 0);
  const cantidadTotal = norm.reduce((s, it) => s + it.cantidad, 0);
  const cantidadEntregadaTotal = norm.reduce((s, it) => s + it.cantidad_entregada, 0);
  const cantidadPendienteTotal = norm.reduce((s, it) => s + it.cantidad_pendiente_produccion, 0);

  let estadoEntregaGlobal: EstadoEntregaPOS = 'entregado';
  if (cantidadPendienteTotal > 0 && cantidadEntregadaTotal > 0) {
    estadoEntregaGlobal = 'parcial';
  } else if (cantidadPendienteTotal > 0 && cantidadEntregadaTotal === 0) {
    estadoEntregaGlobal = 'no_entregado';
  }

  const nombreResumen =
    norm.length === 0
      ? ''
      : norm.length === 1
        ? norm[0].nombre_producto.trim()
        : norm
            .map(it => `${it.nombre_producto.trim() || 'Artículo'}${it.cantidad > 1 ? ` (x${it.cantidad})` : ''}`)
            .join(' + ');

  const primeraFoto = norm.find(it => Boolean(it.foto_url))?.foto_url;
  const otIds = norm.map(it => it.ot_id).filter((v): v is string => Boolean(v));
  const otNumeros = norm.map(it => it.ot_numero).filter((v): v is string => Boolean(v));

  return {
    nombreResumen,
    totalBruto,
    cantidadTotal,
    cantidadEntregadaTotal,
    cantidadPendienteTotal,
    estadoEntregaGlobal,
    requiereOT: cantidadPendienteTotal > 0,
    primeraFoto,
    otIds,
    otNumeros,
  };
}

/**
 * Resuelve el estado de pago de una venta POS contemplando explícitamente Fiado / Crédito.
 */
export function resolveEstadoPagoPOS(params: {
  total: number;
  abono: number;
  esFiado?: boolean;
}): EstadoPagoExpress {
  const total = Math.max(0, Number(params.total) || 0);
  const abono = Math.max(0, Number(params.abono) || 0);
  const saldo = Math.max(0, total - abono);

  if (saldo <= 0 && total > 0) return 'Pagado Total';
  if (params.esFiado) return 'Fiado / Crédito';
  if (abono > 0) return 'Abono Parcial';
  return 'Pendiente';
}

function resolveItemStockMode(
  item: VentaExpressItem,
  venta?: Partial<VentaExpress>
): ModoDescuentoStockPOS {
  if (!item.producto_stock_id) return 'ninguno';
  if (item.modo_descuento_stock) return item.modo_descuento_stock;
  if (venta?.modo_descuento_stock) return venta.modo_descuento_stock;
  if (venta?.descontar_stock === false) return 'ninguno';
  return 'inmediato';
}

/**
 * Calcula las unidades que deben estar descontadas en `productos_stock` para cada producto
 * en el estado actual/objetivo de una venta POS (soporta entrega parcial e ítems múltiples).
 */
export function calcularStockEsperadoPorProductoPOS(
  venta?: Partial<VentaExpress>
): Map<string, number> {
  const map = new Map<string, number>();
  if (!venta) return map;
  if (venta.estado_pago === 'Cancelada' || Boolean(venta.cancelada_at)) {
    return map;
  }

  if (Array.isArray(venta.items) && venta.items.length > 0) {
    const saldo = Math.max(0, Number(venta.saldo_pendiente ?? 0) || 0);
    for (const rawItem of venta.items) {
      const item = normalizePosItem(rawItem);
      if (!item.producto_stock_id || item.cantidad_entregada <= 0) continue;
      const mode = resolveItemStockMode(item, venta);
      if (mode === 'ninguno') continue;
      if (mode === 'parcial_al_liquidar' && saldo > 0) continue;
      map.set(
        item.producto_stock_id,
        (map.get(item.producto_stock_id) || 0) + item.cantidad_entregada
      );
    }
    return map;
  }

  // Modo legado de 1 solo producto
  if (!venta.producto_stock_id) return map;
  if (venta.estado_entrega === 'no_entregado') return map;
  const modoLegacy: ModoDescuentoStockPOS = venta.modo_descuento_stock
    ? venta.modo_descuento_stock
    : venta.descontar_stock
      ? 'inmediato'
      : 'ninguno';
  if (modoLegacy === 'ninguno') return map;

  const yaLiquidado = Number(venta.saldo_pendiente ?? 0) <= 0;
  if (modoLegacy === 'parcial_al_liquidar') {
    const active =
      typeof venta.stock_descontado_definitivo === 'boolean'
        ? venta.stock_descontado_definitivo || yaLiquidado
        : yaLiquidado;
    if (!active) return map;
  }

  const qty = Math.max(1, Number(venta.cantidad_vendida) || 1);
  map.set(venta.producto_stock_id, qty);
  return map;
}

/**
 * Calcula los deltas de stock (`deltaStock`: positivo = repone/devuelve a bodega, negativo = descuenta)
 * comparando el estado previo vs nuevo de una venta POS multi-producto.
 */
export function calcularAjustesStockMultiItemPOS(
  prevVenta: Partial<VentaExpress> | undefined,
  nuevaVenta: Partial<VentaExpress> | undefined
): Array<{ productoId: string; deltaStock: number }> {
  const prevMap = calcularStockEsperadoPorProductoPOS(prevVenta);
  const nextMap = calcularStockEsperadoPorProductoPOS(nuevaVenta);

  const allProductIds = new Set<string>([...prevMap.keys(), ...nextMap.keys()]);
  const adjustments: Array<{ productoId: string; deltaStock: number }> = [];

  for (const prodId of allProductIds) {
    const prevQty = prevMap.get(prodId) || 0;
    const nextQty = nextMap.get(prodId) || 0;
    const delta = prevQty - nextQty;
    if (delta !== 0) {
      adjustments.push({ productoId: prodId, deltaStock: delta });
    }
  }

  return adjustments;
}

/**
 * Distribuye el valor total y el abono proporcionalmente entre las OTs separadas
 * generadas para los ítems pendientes de producción de una misma venta POS.
 */
export function distribuirPagoEntreItemsOT(
  itemsConOT: VentaExpressItem[],
  totalVenta: number,
  abonoVenta: number
): Array<{
  itemId: string;
  precioOT: number;
  abonoOT: number;
  saldoOT: number;
  estadoPagoOT: 'Pagado Total' | 'Abono Parcial' | 'Fiado / Crédito' | 'Pendiente';
  esFiado?: boolean;
}> {
  const count = itemsConOT.length;
  if (count === 0) return [];

  const pesos = itemsConOT.map(it =>
    Math.max(1, (it.cantidad_pendiente_produccion || it.cantidad) * (it.precio_unitario || 1))
  );
  const sumaPesos = pesos.reduce((s, p) => s + p, 0);
  const sumaSubtotalesItems = itemsConOT.reduce(
    (s, it) => s + Math.max(0, (it.cantidad_pendiente_produccion || it.cantidad) * (it.precio_unitario || 0)),
    0
  );

  // Si todos los ítems de la venta entran a OT, usar totalVenta; si es parcial con stock entregado, usar valor de la porción pendiente (tope totalVenta)
  const baseTotalOTs =
    sumaSubtotalesItems > 0 ? Math.min(totalVenta || sumaSubtotalesItems, sumaSubtotalesItems) : totalVenta;

  let abonoRestante = Math.max(0, Math.min(abonoVenta, baseTotalOTs));
  let totalRestante = baseTotalOTs;

  return itemsConOT.map((it, idx) => {
    const isLast = idx === count - 1;
    const valorPendienteItem = Math.round(
      (it.cantidad_pendiente_produccion || it.cantidad) * (it.precio_unitario || 0)
    );
    const precioOT = isLast
      ? Math.max(0, totalRestante)
      : valorPendienteItem > 0
        ? Math.min(totalRestante, valorPendienteItem)
        : Math.round((baseTotalOTs * pesos[idx]) / sumaPesos);
    totalRestante = Math.max(0, totalRestante - precioOT);

    const abonoOT = isLast
      ? Math.min(precioOT, Math.max(0, abonoRestante))
      : Math.min(precioOT, Math.round((abonoVenta * pesos[idx]) / sumaPesos));
    abonoRestante = Math.max(0, abonoRestante - abonoOT);

    const saldoOT = Math.max(0, precioOT - abonoOT);
    const estadoPagoOT =
      saldoOT <= 0 && precioOT > 0
        ? 'Pagado Total'
        : abonoOT > 0
          ? 'Abono Parcial'
          : 'Pendiente';

    return {
      itemId: it.id,
      precioOT,
      abonoOT,
      saldoOT,
      estadoPagoOT,
    };
  });
}

/**
 * Construye un resumen legible ítem por ítem de entrega inmediata vs producción para WhatsApp y recibos.
 */
export function buildResumenEntregaTexto(venta: Partial<VentaExpress>): string {
  const items = normalizeVentaItems(venta);
  return items
    .map((it, idx) => {
      const prefix = items.length > 1 ? `${idx + 1}. ` : '• ';
      const precioTxt = `$${it.subtotal.toLocaleString('es-CO')}`;
      let estadoTxt = '✅ Entregado';
      if (it.estado_entrega === 'parcial') {
        estadoTxt = `🌗 Entrega parcial (${it.cantidad_entregada} ent. / ${it.cantidad_pendiente_produccion} en taller${it.ot_numero ? ` • ${it.ot_numero}` : ''})`;
      } else if (it.estado_entrega === 'no_entregado') {
        estadoTxt = `🛠️ En producción (${it.cantidad_pendiente_produccion} und.${it.ot_numero ? ` • ${it.ot_numero}` : ''})`;
      }
      const temaTxt = it.tematica_ocasion ? ` [${it.tematica_ocasion}]` : '';
      return `${prefix}*${it.nombre_producto}*${temaTxt} x${it.cantidad} (${precioTxt}) — _${estadoTxt}_`;
    })
    .join('\n');
}

function otMatchesVentaStrict(ot: OrdenTrabajo, venta: Partial<VentaExpress>): boolean {
  if (ot.pos_venta_id) {
    return (
      ot.pos_venta_id === venta.id ||
      Boolean(venta.numero_venta && ot.pos_venta_id === venta.numero_venta)
    );
  }
  if (Array.isArray(venta.ot_ids) && venta.ot_ids.includes(ot.id)) return true;
  if (Array.isArray(venta.ot_numeros) && venta.ot_numeros.includes(ot.numero_ot)) return true;
  if (venta.ot_id && (venta.ot_id === ot.id || venta.ot_id === ot.numero_ot)) return true;
  if (venta.ot_numero && (venta.ot_numero === ot.numero_ot || venta.ot_numero === ot.id)) return true;
  if (venta.numero_venta && ot.cotizacion_numero && ot.cotizacion_numero === venta.numero_venta) return true;
  return false;
}

/**
 * Sincroniza los ítems y el estado global de entrega de una venta POS cuando sus OTs vinculadas
 * en Taller pasan a "Entregado" (soporta múltiples OTs por ítem y ventas legadas de 1 OT).
 */
export function syncVentaDeliveryFromDeliveredOTs(
  venta: VentaExpress,
  ordenes: OrdenTrabajo[]
): { updatedVenta: VentaExpress; changed: boolean } {
  const linkedOTs = ordenes.filter(ot => otMatchesVentaStrict(ot, venta));
  if (linkedOTs.length === 0) {
    return { updatedVenta: venta, changed: false };
  }

  const itemsNorm = normalizeVentaItems(venta);
  const allLinkedDelivered = linkedOTs.every(ot => ot.estado === 'Entregado');
  const pendingItemsCount = itemsNorm.filter(it => it.cantidad_pendiente_produccion > 0 || it.estado_entrega !== 'entregado').length;

  let changed = false;
  const nextItems = itemsNorm.map(it => {
    const matchedOT = linkedOTs.find(
      ot =>
        (it.ot_id && ot.id === it.ot_id) ||
        (it.ot_numero && ot.numero_ot === it.ot_numero) ||
        (ot.pos_item_id && ot.pos_item_id === it.id)
    );

    const shouldMarkDelivered =
      (matchedOT && matchedOT.estado === 'Entregado') ||
      (!matchedOT && allLinkedDelivered && (pendingItemsCount <= 1 || linkedOTs.length >= pendingItemsCount));

    if (shouldMarkDelivered && (it.estado_entrega !== 'entregado' || it.cantidad_entregada !== it.cantidad || it.requiere_ot)) {
      changed = true;
      return normalizePosItem({
        ...it,
        estado_entrega: 'entregado',
        cantidad_entregada: it.cantidad,
        cantidad_pendiente_produccion: 0,
        requiere_ot: false,
        ot_id: it.ot_id || matchedOT?.id,
        ot_numero: it.ot_numero || matchedOT?.numero_ot,
      });
    }
    return it;
  });

  const summary = summarizeVentaItems(nextItems);
  const globalChanged =
    venta.estado_entrega !== summary.estadoEntregaGlobal ||
    venta.cantidad_entregada_total !== summary.cantidadEntregadaTotal ||
    venta.cantidad_pendiente_total !== summary.cantidadPendienteTotal ||
    Boolean(venta.requiere_ot) !== summary.requiereOT;

  if (!changed && !globalChanged) {
    return { updatedVenta: venta, changed: false };
  }

  return {
    changed: true,
    updatedVenta: {
      ...venta,
      items: nextItems,
      estado_entrega: summary.estadoEntregaGlobal,
      cantidad_entregada_total: summary.cantidadEntregadaTotal,
      cantidad_pendiente_total: summary.cantidadPendienteTotal,
      requiere_ot: summary.requiereOT,
      ultima_actividad_at: new Date().toISOString(),
    },
  };
}

/**
 * Marca el 100% de los ítems de una venta POS como entregados (botón rápido "Marcar Entregado"),
 * conservando los enlaces a OTs previas para trazabilidad.
 */
export function markVentaFullyDelivered(
  venta: VentaExpress,
  defaultModo: ModoDescuentoStockPOS = 'inmediato'
): VentaExpress {
  const modoActivo: ModoDescuentoStockPOS = defaultModo === 'ninguno' ? 'inmediato' : defaultModo;
  const itemsNorm = normalizeVentaItems(venta).map(it => {
    const modoItem =
      it.producto_stock_id && (!it.modo_descuento_stock || it.modo_descuento_stock === 'ninguno')
        ? modoActivo
        : it.modo_descuento_stock;
    return normalizePosItem({
      ...it,
      estado_entrega: 'entregado',
      cantidad_entregada: it.cantidad,
      cantidad_pendiente_produccion: 0,
      requiere_ot: false,
      modo_descuento_stock: modoItem,
    });
  });
  const summary = summarizeVentaItems(itemsNorm);
  const tieneStock = itemsNorm.some(it => Boolean(it.producto_stock_id)) || Boolean(venta.producto_stock_id);
  const modoVentaFinal =
    tieneStock && (!venta.modo_descuento_stock || venta.modo_descuento_stock === 'ninguno')
      ? modoActivo
      : venta.modo_descuento_stock;

  return {
    ...venta,
    items: itemsNorm,
    estado_entrega: 'entregado',
    cantidad_entregada_total: summary.cantidadTotal,
    cantidad_pendiente_total: 0,
    requiere_ot: false,
    modo_descuento_stock: modoVentaFinal,
    ultima_actividad_at: new Date().toISOString(),
  };
}
