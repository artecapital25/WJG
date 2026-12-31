import type { TarifaTamano, TarifarioCategoria } from '../../../types';
import type { WaCustom3DSpecs } from '../types/waCommerce.types';

export interface Preliminary3DQuoteResult {
  precio_sugerido_base: number;
  rango_min: number;
  rango_max: number;
  tarifa_referencia_id?: string;
  tarifa_referencia_nombre: string;
  tiempo_estimado: string;
  desglose_factores: string[];
  mensaje_cliente: string;
}

function roundToNearestThousand(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount / 1000) * 1000;
}

function resolveBaseTariff(
  specs: WaCustom3DSpecs,
  tarifas: TarifaTamano[],
  categorias: TarifarioCategoria[]
): { tarifa?: TarifaTamano; categoriaNombre: string } {
  const activeTarifas = tarifas.filter(
    t => t.activo !== false && (Number(t.precio_sugerido || t.precio_cop || 0) > 0)
  );
  const targetAltura = Math.max(2, Number(specs.altura_cm || 12));

  let catSlug = (specs.categoria_slug || '').trim().toLowerCase();
  if (!catSlug && specs.categoria_nombre) {
    const matchedCat = categorias.find(
      c => c.nombre.toLowerCase().includes(specs.categoria_nombre!.toLowerCase())
    );
    if (matchedCat) catSlug = matchedCat.slug.toLowerCase();
  }

  const byCat = catSlug
    ? activeTarifas.filter(t => (t.categoria_slug || '').toLowerCase() === catSlug)
    : activeTarifas;

  const pool = byCat.length > 0 ? byCat : activeTarifas;
  const catObj = categorias.find(c => c.slug.toLowerCase() === catSlug);
  const categoriaNombre = specs.categoria_nombre || catObj?.nombre || 'Figura / Impresión 3D';

  if (pool.length === 0) {
    return { tarifa: undefined, categoriaNombre };
  }

  const withHeight = pool
    .map(t => ({ t, h: Number(t.altura_cm ?? t.cm ?? 0) }))
    .filter(x => x.h > 0);

  if (withHeight.length === 0) {
    return { tarifa: pool[0], categoriaNombre };
  }

  withHeight.sort((a, b) => Math.abs(a.h - targetAltura) - Math.abs(b.h - targetAltura));
  return { tarifa: withHeight[0].t, categoriaNombre };
}

/**
 * Calcula una cotización preliminar instantánea usando la tabla oficial `TarifaTamano`.
 * Nunca reemplaza el cálculo técnico final en el Cotizador 3D: sirve para dar respuesta
 * rápida al cliente por WhatsApp y dejar lista la solicitud para revisión de Germán.
 */
export function calculatePreliminary3DQuote(
  specs: WaCustom3DSpecs,
  tarifas: TarifaTamano[] = [],
  categorias: TarifarioCategoria[] = []
): Preliminary3DQuoteResult {
  const alturaCm = Math.max(2, Math.min(80, Number(specs.altura_cm || 12)));
  const cantidad = Math.max(1, Math.min(500, Math.round(Number(specs.cantidad || 1))));
  const tecnologia = specs.tecnologia || 'SLA_RESINA';
  const acabado = specs.acabado || 'PINTADO';
  const tieneStl = specs.tiene_stl === true;
  const urgente = specs.urgente === true;

  const { tarifa, categoriaNombre } = resolveBaseTariff(specs, tarifas, categorias);
  const factores: string[] = [];

  let baseUnit = 0;
  let refName = '';
  let tiempoEstimado = '4 a 7 días hábiles';

  if (tarifa) {
    const refPrecio = Number(tarifa.precio_sugerido || tarifa.precio_cop || 0);
    const refAltura = Number(tarifa.altura_cm || tarifa.cm || alturaCm);
    // Escalado suave cuando la altura difiere de la fila más cercana de la tabla
    const ratio = refAltura > 0 ? Math.min(2.4, Math.max(0.55, alturaCm / refAltura)) : 1;
    const scaleFactor = Math.pow(ratio, 1.15);
    baseUnit = refPrecio * scaleFactor;
    refName =
      tarifa.nombre ||
      `${categoriaNombre} ${refAltura ? `${refAltura} cm` : ''}`.trim();
    tiempoEstimado = tarifa.tiempo_estimado || tiempoEstimado;
    factores.push(`Base tarifario: ${refName} ($${roundToNearestThousand(refPrecio).toLocaleString('es-CO')})`);
  } else {
    // Respaldo determinista si la tienda aún no cargó filas en tarifas_tamanos
    baseUnit = 15000 + alturaCm * 4800;
    refName = `Estimado estándar ${alturaCm} cm`;
    factores.push(`Referencia base por altura (${alturaCm} cm)`);
  }

  let unit = baseUnit;

  if (tecnologia === 'FDM_FILAMENTO') {
    unit *= 0.82;
    factores.push('Material: Filamento FDM (-18% aprox. vs resina)');
  } else {
    factores.push('Material: Resina UV Alta Definición');
  }

  if (acabado === 'CRUDO') {
    unit *= 0.72;
    factores.push('Acabado: Sin pintar / crudo curado');
  } else {
    factores.push('Acabado: Pintura y detalles artesanales');
  }

  if (!tieneStl) {
    // Recargo estimado por búsqueda, reparación o preparación de modelo
    unit += 15000;
    factores.push('Sin archivo STL (incluye búsqueda/preparación básica)');
  } else {
    factores.push('Cliente aporta archivo STL/OBJ');
  }

  if (urgente) {
    unit *= 1.25;
    tiempoEstimado = '1 a 3 días hábiles (sujeto a cola de taller)';
    factores.push('Prioridad urgente (+25% aprox.)');
  }

  // Descuento por volumen leve cuando piden varias unidades
  if (cantidad >= 10) {
    unit *= 0.9;
    factores.push(`Volumen x${cantidad} (-10% aprox.)`);
  } else if (cantidad >= 3) {
    unit *= 0.95;
    factores.push(`Volumen x${cantidad} (-5% aprox.)`);
  }

  const totalBase = roundToNearestThousand(unit * cantidad);
  const rangoMin = roundToNearestThousand(totalBase * 0.9);
  const rangoMax = roundToNearestThousand(totalBase * 1.15);

  const fmt = (n: number) => `$${n.toLocaleString('es-CO')} COP`;
  const mensaje_cliente = [
    `Estimado preliminar para tu proyecto 3D (${categoriaNombre}):`,
    `• Tamaño aprox.: ${alturaCm} cm | Cantidad: ${cantidad}`,
    `• Material: ${tecnologia === 'FDM_FILAMENTO' ? 'Filamento FDM' : 'Resina UV HD'} | Acabado: ${acabado === 'CRUDO' ? 'Sin pintar (Crudo)' : 'Pintado'}`,
    `• Archivo 3D: ${tieneStl ? 'Sí tengo STL/OBJ' : 'No tengo archivo (requiere búsqueda/modelado)'}`,
    `• Rango sugerido: ${fmt(rangoMin)} – ${fmt(rangoMax)}`,
    `• Tiempo estimado: ${tiempoEstimado}`,
    ``,
    `Nota: Valor preliminar basado en nuestra tabla de precios sugeridos; sujeto a validación técnica del equipo WJGEEKS 3D (complejidad, soportes y acabados exactos).`,
  ].join('\n');

  return {
    precio_sugerido_base: totalBase,
    rango_min: rangoMin,
    rango_max: rangoMax,
    tarifa_referencia_id: tarifa?.id,
    tarifa_referencia_nombre: refName,
    tiempo_estimado: tiempoEstimado,
    desglose_factores: factores,
    mensaje_cliente,
  };
}
