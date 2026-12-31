import type { ProductoStock } from '../../../types';
import type {
  WaCartItem,
  WaCatalogItem,
  WaCustomerTier,
  WaDeliveryConfig,
  WaDeliveryType,
} from '../types/waCommerce.types';

/**
 * Adapta los productos reales de WJG (`productos_stock`) al formato estándar
 * multi-tienda `WaCatalogItem`, filtrando estrictamente `stock_actual > 0`.
 *
 * Para replicar en Limpieza RR, Tienda del Abuelo o Juegos de Mesa solo se
 * reemplaza este mapper por el de la tabla de productos de esa tienda.
 */
export function mapProductosStockToWaCatalog(productos: ProductoStock[] = []): WaCatalogItem[] {
  return productos
    .filter(p => Number(p.stock_actual || 0) > 0 && Number(p.precio_unitario || 0) > 0)
    .map(p => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      categoria: (p.categoria || 'GENERAL').trim().toUpperCase(),
      precio_unitario: Number(p.precio_unitario || 0),
      stock_actual: Number(p.stock_actual || 0),
      descripcion: p.descripcion,
      dimensiones: p.dimensiones,
      material: p.material,
      imagen_url: p.imagen_url,
      availability_mode: 'IN_STOCK',
    }));
}

export function getCatalogCategories(items: WaCatalogItem[]): string[] {
  const set = new Set<string>();
  items.forEach(item => {
    if (item.stock_actual > 0) {
      set.add((item.categoria || 'GENERAL').trim().toUpperCase());
    }
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
}

export function resolveUnitPriceForTier(
  item: WaCatalogItem,
  tier: WaCustomerTier = 'DETAL',
  customerTiersEnabled = false
): number {
  if (customerTiersEnabled && item.tier_prices && item.tier_prices[tier] && item.tier_prices[tier]! > 0) {
    return Number(item.tier_prices[tier]);
  }
  return Number(item.precio_unitario || 0);
}

export function filterCatalogItems(
  items: WaCatalogItem[],
  options: {
    category?: string;
    query?: string;
    attributes?: Record<string, string | number | boolean>;
  } = {}
): WaCatalogItem[] {
  const cat = (options.category || '').trim().toUpperCase();
  const q = (options.query || '').trim().toLowerCase();

  return items.filter(item => {
    if (Number(item.stock_actual || 0) <= 0) return false;
    if (cat && cat !== 'TODAS' && (item.categoria || 'GENERAL').trim().toUpperCase() !== cat) {
      return false;
    }
    if (q) {
      const attrText = item.attributes ? Object.values(item.attributes).join(' ') : '';
      const haystack = `${item.nombre} ${item.categoria} ${item.descripcion || ''} ${item.codigo || ''} ${attrText}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (options.attributes && Object.keys(options.attributes).length > 0) {
      if (!item.attributes) return false;
      for (const [k, v] of Object.entries(options.attributes)) {
        if (String(item.attributes[k] ?? '').toLowerCase() !== String(v).toLowerCase()) {
          return false;
        }
      }
    }
    return true;
  });
}

export function addItemToWaCart(
  cart: WaCartItem[],
  item: WaCatalogItem,
  qty = 1,
  tier: WaCustomerTier = 'DETAL',
  customerTiersEnabled = false
): WaCartItem[] {
  const safeQty = Math.max(1, Math.min(Math.max(1, item.stock_actual), Math.round(qty)));
  const unitPrice = resolveUnitPriceForTier(item, tier, customerTiersEnabled);
  const existingIdx = cart.findIndex(c => c.product_id === item.id);

  if (existingIdx >= 0) {
    return cart.map((c, idx) => {
      if (idx !== existingIdx) return c;
      const nextQty = Math.min(item.stock_actual, c.cantidad + safeQty);
      return { ...c, cantidad: nextQty, precio_unitario: unitPrice, subtotal: nextQty * unitPrice };
    });
  }

  return [
    ...cart,
    {
      product_id: item.id,
      codigo: item.codigo,
      nombre: item.nombre,
      categoria: item.categoria,
      precio_unitario: unitPrice,
      cantidad: safeQty,
      subtotal: safeQty * unitPrice,
      imagen_url: item.imagen_url,
    },
  ];
}

export function calculateCartTotals(
  cart: WaCartItem[],
  deliveryType: WaDeliveryType,
  deliveryConfig: WaDeliveryConfig
): { subtotal: number; deliveryFee: number; total: number; freeShippingApplied: boolean } {
  const subtotal = cart.reduce((acc, item) => acc + Number(item.subtotal || item.precio_unitario * item.cantidad), 0);
  if (deliveryType !== 'DOMICILIO' || !deliveryConfig.enabled) {
    return { subtotal, deliveryFee: 0, total: subtotal, freeShippingApplied: false };
  }
  const minFree = Number(deliveryConfig.free_shipping_min || 0);
  const freeShippingApplied = minFree > 0 && subtotal >= minFree;
  const deliveryFee = freeShippingApplied ? 0 : Math.max(0, Number(deliveryConfig.default_fee || 0));
  return { subtotal, deliveryFee, total: subtotal + deliveryFee, freeShippingApplied };
}

export function formatCartSummaryText(
  cart: WaCartItem[],
  deliveryType: WaDeliveryType,
  deliveryConfig: WaDeliveryConfig
): string {
  if (cart.length === 0) return 'Tu carrito está vacío.';
  const fmt = (n: number) => `$${n.toLocaleString('es-CO')} COP`;
  const lines = cart.map(
    i => `• ${i.cantidad}× ${i.nombre} — ${fmt(i.subtotal)}`
  );
  const { subtotal, deliveryFee, total, freeShippingApplied } = calculateCartTotals(
    cart,
    deliveryType,
    deliveryConfig
  );
  lines.push('');
  lines.push(`Subtotal: ${fmt(subtotal)}`);
  if (deliveryType === 'DOMICILIO') {
    lines.push(`Domicilio: ${freeShippingApplied ? '¡GRATIS!' : fmt(deliveryFee)}`);
  } else if (deliveryType === 'RECOGER_TIENDA') {
    lines.push('Entrega: Recoger en tienda ($0)');
  }
  lines.push(`Total estimado: ${fmt(total)}`);
  return lines.join('\n');
}
