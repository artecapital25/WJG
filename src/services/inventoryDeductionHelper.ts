import type { EgresoTaller, EstadoOT, Filamento, Insumo, OrdenTrabajo, PaymentRecord, Resina, VentaExpress, ModoDescuentoStockPOS } from '../types';
import { calcularAjustesStockMultiItemPOS, normalizePosItem } from '../utils/posItemsHelper';
import { isVentaExpressCanceled } from '../utils/orderClosureHelper';

export const ETAPAS_OT_EN_PRODUCCION: readonly EstadoOT[] = [
  'Imprimiendo',
  'Curado',
  'Pintura y Armado',
  'Control de Calidad',
  'Listo para Entrega',
  'Entregado'
];

export function otYaInicioProduccion(
  ot?: Partial<Pick<OrdenTrabajo, 'estado'>> | null
): boolean {
  return Boolean(ot?.estado && ETAPAS_OT_EN_PRODUCCION.includes(ot.estado));
}

export interface PoliticaCancelacionOT {
  enProduccion: boolean;
  yaDescontado: boolean;
  debeDescontarAlCancelar: boolean;
  puedeRevertirMaterialesPorDefecto: boolean;
}

export function evaluarPoliticaCancelacionOT(
  ot: Partial<Pick<OrdenTrabajo, 'estado' | 'inventario_descontado'>>,
  tieneConsumosRealesDescontados = false
): PoliticaCancelacionOT {
  const enProduccion = otYaInicioProduccion(ot);
  const yaDescontado = Boolean(ot.inventario_descontado) || tieneConsumosRealesDescontados;
  return {
    enProduccion,
    yaDescontado,
    debeDescontarAlCancelar: enProduccion && !yaDescontado,
    puedeRevertirMaterialesPorDefecto: !enProduccion && yaDescontado,
  };
}

export interface DeltasMaterialesOT {
  resinasDelta: Map<string, number>;
  filamentosDelta: Map<string, number>;
  insumosDelta: Map<string, number>;
}

/**
 * Calcula los consumos de resina (g), filamento (g) e insumos (IPA + accesorios + empaques + pinturas)
 * de una Orden de Trabajo usando una única regla de matching compartida entre descuento y reversión.
 */
export function calcularDeltasMaterialesOT(
  ot: OrdenTrabajo,
  catalogos: { resinas: Resina[]; filamentos: Filamento[]; insumos: Insumo[] }
): DeltasMaterialesOT {
  const resinasDelta = new Map<string, number>();
  const filamentosDelta = new Map<string, number>();
  const insumosDelta = new Map<string, number>();

  const cant = ot.cantidad || 1;
  const gramos = (ot.peso_estimado_g || 40) * cant;
  const esFDM =
    ot.tecnologia === 'FDM_FILAMENTO' ||
    Boolean(ot.filamento_id) ||
    Boolean(ot.maquina_nombre && ot.maquina_nombre.toLowerCase().includes('bambu'));

  if (esFDM) {
    const matchFil = catalogos.filamentos.find(
      f =>
        f.id === ot.filamento_id ||
        ot.filamento_nombre?.toLowerCase().includes(f.color.toLowerCase()) ||
        `${f.marca} ${f.tipo} ${f.color}`.toLowerCase().includes((ot.filamento_nombre || ot.resina_nombre || '').toLowerCase())
    );
    if (matchFil && gramos > 0) {
      filamentosDelta.set(matchFil.id, (filamentosDelta.get(matchFil.id) || 0) + gramos);
    }
  } else {
    const matchRes = catalogos.resinas.find(
      r =>
        r.id === ot.resina_id ||
        r.resumen === ot.resina_nombre ||
        `${r.marca} ${r.tipo} ${r.color}`.toLowerCase().includes((ot.resina_nombre || '').toLowerCase())
    );
    if (matchRes && gramos > 0) {
      resinasDelta.set(matchRes.id, (resinasDelta.get(matchRes.id) || 0) + gramos);
    }
  }

  catalogos.insumos.forEach(ins => {
    const nom = ins.nombre.toLowerCase();
    const nomTrim = nom.trim();
    if (!esFDM && (nom.includes('alcohol') || nom.includes('isoprop'))) {
      insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + 30 * cant);
    }
    (ot.lista_accesorios || []).forEach(a => {
      if ((a.insumo_id && a.insumo_id === ins.id) || a.nombre.trim().toLowerCase() === nomTrim) {
        insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + (Number(a.cantidad) || 0) * cant);
      }
    });
    (ot.lista_empaques || []).forEach(e => {
      if ((e.insumo_id && e.insumo_id === ins.id) || e.nombre.trim().toLowerCase() === nomTrim) {
        insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + (Number(e.cantidad) || 0) * cant);
      }
    });
    (ot.lista_pinturas || []).forEach(p => {
      if ((p.insumo_id && p.insumo_id === ins.id) || p.nombre.trim().toLowerCase() === nomTrim) {
        insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + (Number(p.cantidad_ml) || 0) * cant);
      }
    });
  });

  return { resinasDelta, filamentosDelta, insumosDelta };
}

export interface MetodoCajaResumen {
  metodo: 'BRE_B' | 'NEQUI' | 'EFECTIVO' | 'OTROS';
  etiqueta: string;
  ingresos: number;
  egresos: number;
  neto: number;
}

export interface DuplicadoAbonoGrupo {
  key: string;
  referencia: string;
  monto: number;
  count: number;
  ids: string[];
}

/**
 * Calcula los gramos netos a ajustar en bodega al guardar un consumo real de taller.
 * Si la OT ya había descontado el peso estimado al pasar por Curado, calcula solo el delta
 * (positivo = descontar faltante; negativo = devolver sobrante; 0 = sin cambios).
 */
export function calcularGramosADescontarConsumoReal(params: {
  materialRealG: number;
  materialEstimadoG?: number;
  yaDescontadoEnOT?: boolean;
}): number {
  const real = Number(params.materialRealG) || 0;
  if (real <= 0) return 0;

  if (!params.yaDescontadoEnOT) {
    return Math.round(real * 10) / 10;
  }

  const estimado = Math.max(0, Number(params.materialEstimadoG) || 0);
  const delta = Math.round((real - estimado) * 10) / 10;
  return delta;
}

/**
 * Normaliza cualquier texto de medio de pago a las cajas oficiales de WJGEEKS 3D PRO.
 */
export function normalizarMetodoPagoCaja(metodo?: string): 'BRE_B' | 'NEQUI' | 'EFECTIVO' | 'OTROS' {
  const clean = (metodo || '').toLowerCase().trim();
  if (clean.includes('bre')) return 'BRE_B';
  if (clean.includes('nequi')) return 'NEQUI';
  if (clean.includes('efectivo') || clean.includes('cash') || clean === '') return 'EFECTIVO';
  return 'OTROS';
}

/**
 * Detecta posibles registros duplicados en `abonos_pagos` comparando documento vinculado/referencia y monto.
 */
export function detectarDuplicadosAbonos(abonos: PaymentRecord[]): {
  duplicateIds: Set<string>;
  groups: DuplicadoAbonoGrupo[];
} {
  const buckets = new Map<string, { referencia: string; monto: number; ids: string[] }>();

  for (const ab of abonos) {
    const monto = Math.round(Number(ab.monto) || 0);
    if (monto <= 0) continue;

    const docAnchor =
      ab.pos_venta_id ||
      ab.orden_trabajo_id ||
      ab.cotizacion_id ||
      ab.cuenta_cobro_id ||
      (ab.referencia_pago ? ab.referencia_pago.trim().toUpperCase() : '') ||
      `${(ab.cliente_nombre || 'mostrador').trim().toUpperCase()}_${(ab.fecha_pago || ab.created_at || '').slice(0, 10)}`;

    const key = `${docAnchor}__${monto}`;
    const refLabel = ab.referencia_pago || ab.cliente_nombre || docAnchor;
    const existing = buckets.get(key);
    if (existing) {
      existing.ids.push(ab.id);
    } else {
      buckets.set(key, { referencia: refLabel, monto, ids: [ab.id] });
    }
  }

  const duplicateIds = new Set<string>();
  const groups: DuplicadoAbonoGrupo[] = [];

  for (const [key, g] of buckets.entries()) {
    if (g.ids.length >= 2) {
      g.ids.forEach(id => duplicateIds.add(id));
      groups.push({
        key,
        referencia: g.referencia,
        monto: g.monto,
        count: g.ids.length,
        ids: g.ids,
      });
    }
  }

  return { duplicateIds, groups };
}

/**
 * Consolida flujo de caja neto y saldo discriminado por cada caja física/digital.
 */
export function calcularFlujoCajaResumen(params: {
  recaudadoBreB: number;
  recaudadoNequi: number;
  recaudadoEfectivo: number;
  recaudadoTotal: number;
  egresos: EgresoTaller[];
}): {
  totalIngresos: number;
  totalEgresos: number;
  flujoCajaNeto: number;
  porMetodo: MetodoCajaResumen[];
} {
  const ingBreB = Math.max(0, Number(params.recaudadoBreB) || 0);
  const ingNequi = Math.max(0, Number(params.recaudadoNequi) || 0);
  const ingEfectivo = Math.max(0, Number(params.recaudadoEfectivo) || 0);
  const totalIngresos = Math.max(
    0,
    Number(params.recaudadoTotal) || ingBreB + ingNequi + ingEfectivo
  );
  const ingOtros = Math.max(0, totalIngresos - (ingBreB + ingNequi + ingEfectivo));

  const egrBuckets: Record<'BRE_B' | 'NEQUI' | 'EFECTIVO' | 'OTROS', number> = {
    BRE_B: 0,
    NEQUI: 0,
    EFECTIVO: 0,
    OTROS: 0,
  };

  for (const eg of params.egresos) {
    const monto = Math.max(0, Number(eg.monto) || 0);
    const clave = normalizarMetodoPagoCaja(eg.metodo_pago);
    egrBuckets[clave] += monto;
  }

  const totalEgresos =
    egrBuckets.BRE_B + egrBuckets.NEQUI + egrBuckets.EFECTIVO + egrBuckets.OTROS;

  const porMetodo: MetodoCajaResumen[] = [
    {
      metodo: 'BRE_B',
      etiqueta: 'Bre-B / Llave Única',
      ingresos: Math.round(ingBreB),
      egresos: Math.round(egrBuckets.BRE_B),
      neto: Math.round(ingBreB - egrBuckets.BRE_B),
    },
    {
      metodo: 'NEQUI',
      etiqueta: 'Nequi',
      ingresos: Math.round(ingNequi),
      egresos: Math.round(egrBuckets.NEQUI),
      neto: Math.round(ingNequi - egrBuckets.NEQUI),
    },
    {
      metodo: 'EFECTIVO',
      etiqueta: 'Efectivo Caja Física',
      ingresos: Math.round(ingEfectivo),
      egresos: Math.round(egrBuckets.EFECTIVO),
      neto: Math.round(ingEfectivo - egrBuckets.EFECTIVO),
    },
    {
      metodo: 'OTROS',
      etiqueta: 'Otros / Bancos',
      ingresos: Math.round(ingOtros),
      egresos: Math.round(egrBuckets.OTROS),
      neto: Math.round(ingOtros - egrBuckets.OTROS),
    },
  ];

  return {
    totalIngresos: Math.round(totalIngresos),
    totalEgresos: Math.round(totalEgresos),
    flujoCajaNeto: Math.round(totalIngresos - totalEgresos),
    porMetodo,
  };
}

/**
 * Resuelve la modalidad efectiva de descuento de stock para una venta POS,
 * manteniendo retrocompatibilidad con registros legados que solo tenían `descontar_stock`.
 */
export function resolveModoDescuentoStockPOS(venta?: Partial<VentaExpress>): ModoDescuentoStockPOS {
  if (!venta || !venta.producto_stock_id) return 'ninguno';
  if (venta.modo_descuento_stock) return venta.modo_descuento_stock;
  return venta.descontar_stock ? 'inmediato' : 'ninguno';
}

/**
 * Determina si una venta POS tiene su stock físicamente descontado en `productos_stock`
 * en su estado actual (inmediato o parcial ya liquidado al 100%).
 */
export function ventaTieneStockDescontado(venta?: Partial<VentaExpress>): boolean {
  if (!venta || !venta.producto_stock_id) return false;
  const modo = resolveModoDescuentoStockPOS(venta);
  if (modo === 'ninguno') return false;
  if (modo === 'inmediato') return true;
  if (typeof venta.stock_descontado_definitivo === 'boolean') {
    return venta.stock_descontado_definitivo;
  }
  return Number(venta.saldo_pendiente ?? 0) <= 0;
}

/**
 * Determina si el próximo estado de una venta POS debe tener su stock descontado en `productos_stock`.
 */
export function debeDescontarStockDefinitivo(venta: Partial<VentaExpress>): boolean {
  if (!venta.producto_stock_id) return false;
  const modo = resolveModoDescuentoStockPOS(venta);
  if (modo === 'ninguno') return false;
  if (modo === 'inmediato') return true;
  // Modo 'parcial_al_liquidar': solo descuenta definitivamente cuando el saldo llega a $0
  return Number(venta.saldo_pendiente ?? 0) <= 0;
}

/**
 * Calcula las unidades entregadas a crédito (`parcial_al_liquidar`) pendientes de liquidar al 100%,
 * agrupadas por `producto_stock_id`, para mostrar reserva/compromiso en Bodega y POS.
 */
export function calcularUnidadesComprometidasCredito(ventas: VentaExpress[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const v of ventas) {
    if (isVentaExpressCanceled(v)) continue;
    if (Array.isArray(v.items) && v.items.length > 0) {
      if (Number(v.saldo_pendiente ?? 0) <= 0) continue;
      for (const rawIt of v.items) {
        const it = normalizePosItem(rawIt);
        if (!it.producto_stock_id || it.cantidad_entregada <= 0) continue;
        const modoItem = it.modo_descuento_stock || v.modo_descuento_stock || 'ninguno';
        if (modoItem === 'parcial_al_liquidar' && !v.stock_descontado_definitivo) {
          map.set(it.producto_stock_id, (map.get(it.producto_stock_id) || 0) + it.cantidad_entregada);
        }
      }
      continue;
    }

    if (!v.producto_stock_id) continue;
    const modo = resolveModoDescuentoStockPOS(v);
    if (modo === 'parcial_al_liquidar' && Number(v.saldo_pendiente ?? 0) > 0 && !v.stock_descontado_definitivo) {
      const qty = Math.max(1, Number(v.cantidad_vendida) || 1);
      map.set(v.producto_stock_id, (map.get(v.producto_stock_id) || 0) + qty);
    }
  }
  return map;
}

/**
 * Calcula los ajustes de stock físico (`deltaStock`: positivo suma/repone, negativo descuenta)
 * al crear, abonar o editar una venta POS Express vinculada o desvinculada de `productos_stock`.
 */
export function calcularAjusteStockEdicionPOS(
  prevVenta: Partial<VentaExpress> | undefined,
  nuevaVenta: Partial<VentaExpress>
): Array<{ productoId: string; deltaStock: number }> {
  const hasMultiItems =
    (Array.isArray(prevVenta?.items) && prevVenta!.items.length > 0) ||
    (Array.isArray(nuevaVenta?.items) && nuevaVenta.items.length > 0);

  if (hasMultiItems) {
    return calcularAjustesStockMultiItemPOS(prevVenta, nuevaVenta);
  }

  const prevActive = ventaTieneStockDescontado(prevVenta);
  const newActive = debeDescontarStockDefinitivo(nuevaVenta);
  const prevQty = Math.max(1, Number(prevVenta?.cantidad_vendida) || 1);
  const newQty = Math.max(1, Number(nuevaVenta?.cantidad_vendida) || 1);
  const prevId = prevVenta?.producto_stock_id || '';
  const newId = nuevaVenta?.producto_stock_id || '';

  if (prevActive && !newActive && prevId) {
    return [{ productoId: prevId, deltaStock: prevQty }];
  }
  if (!prevActive && newActive && newId) {
    return [{ productoId: newId, deltaStock: -newQty }];
  }
  if (prevActive && newActive && prevId && newId) {
    if (prevId === newId) {
      const delta = prevQty - newQty;
      return delta !== 0 ? [{ productoId: newId, deltaStock: delta }] : [];
    }
    return [
      { productoId: prevId, deltaStock: prevQty },
      { productoId: newId, deltaStock: -newQty },
    ];
  }
  return [];
}
