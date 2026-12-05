import { ConfiguracionTaller, Insumo } from '../../../types';
import {
  TarifaTamano,
  TarifarioCategoria,
  TarifarioRecetaInsumo
} from '../types/tarifario.types';

export interface MatrizTamanoFila {
  cm: number;
  tarifas: TarifaTamano[];
  vacio: boolean;
}

export interface LineaCostoReceta {
  receta: TarifarioRecetaInsumo;
  insumoMatch?: Insumo;
  costoUnitarioInsumo: number;
  costoTotalLinea: number;
  stockDisponible?: number;
  stockSuficiente: boolean;
}

export interface ResumenCostoReceta {
  lineas: LineaCostoReceta[];
  costoTotalInsumos: number;
  precioVenta: number;
  margenDespuesInsumos: number;
  margenPctDespuesInsumos: number;
  stockCompletoDisponible: boolean;
}

function normalizeStr(val?: string | null): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function slugifyCategoria(nombre: string): string {
  const clean = normalizeStr(nombre)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || `cat_${Date.now()}`;
}

export function formatearNombreConTematica(nombreBase: string, tematica?: string): string {
  const base = (nombreBase || '').trim();
  const tema = (tematica || '').trim();
  if (!tema) return base;
  if (normalizeStr(base).includes(normalizeStr(tema))) return base;
  return base ? `${base} — ${tema}` : tema;
}

export function tarifaPerteneceACategoria(tarifa: TarifaTamano, categoria: TarifarioCategoria): boolean {
  if (tarifa.categoria_id && tarifa.categoria_id === categoria.id) return true;
  if (tarifa.categoria_slug && tarifa.categoria_slug === categoria.slug) return true;
  if (!tarifa.categoria_id && !tarifa.categoria_slug && categoria.slug === 'figuras_personalizadas') {
    return true;
  }
  return false;
}

export function buildMatrizTamanosCategoria(
  categoria: TarifarioCategoria,
  tarifas: TarifaTamano[]
): { filasMatriz: MatrizTamanoFila[]; tarifasLibres: TarifaTamano[] } {
  const deCategoria = tarifas.filter(t => tarifaPerteneceACategoria(t, categoria));
  const cmMin = Math.max(1, Number(categoria.cm_min) || 1);
  const cmMax = Math.max(cmMin, Number(categoria.cm_max) || 20);

  const filasMatriz: MatrizTamanoFila[] = [];
  if (categoria.usa_matriz_cm) {
    for (let cm = cmMin; cm <= cmMax; cm++) {
      const matches = deCategoria
        .filter(t => Number(t.altura_cm) === cm)
        .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
      filasMatriz.push({
        cm,
        tarifas: matches,
        vacio: matches.length === 0
      });
    }
  }

  const tarifasLibres = deCategoria
    .filter(t => {
      if (!categoria.usa_matriz_cm) return true;
      const cm = t.altura_cm;
      return cm === null || cm === undefined || cm < cmMin || cm > cmMax;
    })
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

  return { filasMatriz, tarifasLibres };
}

export function calcularCostoRecetaInsumos(
  receta: TarifarioRecetaInsumo[] = [],
  insumos: Insumo[] = [],
  precioVenta: number = 0
): ResumenCostoReceta {
  const lineas: LineaCostoReceta[] = receta.map(item => {
    let insumoMatch = item.insumo_id
      ? insumos.find(i => i.id === item.insumo_id)
      : undefined;

    if (!insumoMatch && item.insumo_nombre) {
      const targetNorm = normalizeStr(item.insumo_nombre);
      insumoMatch = insumos.find(i => {
        const nom = normalizeStr(i.nombre);
        return nom === targetNorm || nom.includes(targetNorm) || targetNorm.includes(nom);
      });
    }

    const costoUnit = insumoMatch ? Number(insumoMatch.costo_unitario) || 0 : 0;
    const cant = Math.max(0, Number(item.cantidad) || 0);
    const costoTotalLinea = Math.round(costoUnit * cant);
    const stockDisp = insumoMatch?.stock_actual;
    const stockSuficiente =
      stockDisp === undefined || stockDisp === null ? true : Number(stockDisp) >= cant;

    return {
      receta: item,
      insumoMatch,
      costoUnitarioInsumo: costoUnit,
      costoTotalLinea,
      stockDisponible: stockDisp,
      stockSuficiente
    };
  });

  const costoTotalInsumos = lineas.reduce((acc, l) => acc + l.costoTotalLinea, 0);
  const venta = Math.max(0, Number(precioVenta) || 0);
  const margenDespuesInsumos = venta - costoTotalInsumos;
  const margenPctDespuesInsumos = venta > 0 ? Math.round((margenDespuesInsumos / venta) * 100) : 0;
  const stockCompletoDisponible = lineas.every(l => l.stockSuficiente);

  return {
    lineas,
    costoTotalInsumos,
    precioVenta: venta,
    margenDespuesInsumos,
    margenPctDespuesInsumos,
    stockCompletoDisponible
  };
}

/**
 * Calcula el precio oficial para Kits de Pintura según material, variante y altura (1–20 cm).
 * Base 5 cm:
 * - Resina: Catálogo $40.000 / Personalizado $45.000 (+/- $10.000 por cm)
 * - Filamento: Catálogo $30.000 / Personalizado $35.000 (+/- $10.000 por cm)
 */
export function calcularPrecioKitOficial(
  material: 'resina' | 'filamento',
  variante: 'catalogo' | 'personalizada',
  alturaCm: number
): number {
  const cm = Math.round(Number(alturaCm) || 5);
  const base5cm =
    material === 'resina'
      ? (variante === 'catalogo' ? 40000 : 45000)
      : (variante === 'catalogo' ? 30000 : 35000);
  return Math.max(0, base5cm + (cm - 5) * 10000);
}

export const INSUMO_ENVASE_VIDRIO_ID = 'e1000001-0000-4000-8000-000000000001';
export const INSUMO_ENVASE_FILAMENTO_ID = 'e1000002-0000-4000-8000-000000000002';

/**
 * Construye la receta estándar de Kit de Pintura cruzada contra los insumos reales
 * de bodega, aplicando el corte oficial de envase (< 7 cm vidrio, >= 7 cm estructura filamento).
 */
export function crearRecetaBaseKitPintura(
  tarifaId: string,
  insumos: Insumo[],
  alturaCm: number = 5
): TarifarioRecetaInsumo[] {
  const findInsumo = (patterns: string[], preferredId?: string) => {
    if (preferredId) {
      const byId = insumos.find(i => i.id === preferredId);
      if (byId) return byId;
    }
    return insumos.find(i => patterns.some(p => normalizeStr(i.nombre).includes(p)));
  };

  const cm = Math.max(1, Number(alturaCm) || 5);
  const esVidrio = cm < 7;
  const primerMl = cm < 10 ? 2 : 4;

  const pintura = findInsumo(['pintura acrilica', 'pintura'], 'bd5ee2db-3961-4b7f-9cde-15a170d4b7c4');
  const botes = findInsumo(['botes de pintura', 'bote'], '4e26c85a-777e-46b8-bfa0-e43387305bdd');
  const pincel = findInsumo(['pincel'], 'fa343edd-9d1b-4dfb-94d5-6f77e438e808');
  const envase = esVidrio
    ? findInsumo(['envase de vidrio', 'vidrio'], INSUMO_ENVASE_VIDRIO_ID)
    : findInsumo(['estructura / envase en filamento', 'envase en filamento', 'estructura'], INSUMO_ENVASE_FILAMENTO_ID);
  const primer = findInsumo(['primer'], 'a542f5e3-c43b-49cd-b640-dea322936ba5');
  const sticker = findInsumo(['sticker wjg', 'sticker'], 'da12dccb-c598-476e-92bd-8b04348594a2');
  const tarjeta = findInsumo(['tarjetas wjgeeks', 'tarjeta'], 'ad9bf82e-0773-4acd-82f7-206beeec4206');

  return [
    {
      id: `rec-${tarifaId}-pint`,
      tarifa_id: tarifaId,
      insumo_id: pintura?.id || null,
      insumo_nombre: pintura?.nombre || 'Pintura acrilica Azul',
      cantidad: 10,
      unidad: 'ml',
      notas: '5 pinturas x 2ml'
    },
    {
      id: `rec-${tarifaId}-botes`,
      tarifa_id: tarifaId,
      insumo_id: botes?.id || null,
      insumo_nombre: botes?.nombre || 'Botes de pintura',
      cantidad: 5,
      unidad: 'und',
      notas: '5 botes dosificadores 2ml'
    },
    {
      id: `rec-${tarifaId}-pincel`,
      tarifa_id: tarifaId,
      insumo_id: pincel?.id || null,
      insumo_nombre: pincel?.nombre || 'pinceles',
      cantidad: 2,
      unidad: 'und',
      notas: '2 pinceles para detalle y base'
    },
    {
      id: `rec-${tarifaId}-envase`,
      tarifa_id: tarifaId,
      insumo_id: envase?.id || (esVidrio ? INSUMO_ENVASE_VIDRIO_ID : INSUMO_ENVASE_FILAMENTO_ID),
      insumo_nombre:
        envase?.nombre ||
        (esVidrio ? 'Envase de vidrio para Kit (< 7 cm)' : 'Estructura / Envase en filamento para Kit (≥ 7 cm)'),
      cantidad: 1,
      unidad: 'und',
      notas: esVidrio ? 'Envase vidrio (<7cm)' : 'Estructura filamento (>=7cm)'
    },
    {
      id: `rec-${tarifaId}-primer`,
      tarifa_id: tarifaId,
      insumo_id: primer?.id || null,
      insumo_nombre: primer?.nombre || 'Primer',
      cantidad: primerMl,
      unidad: 'ml',
      notas: 'Imprimación previa de figura'
    },
    {
      id: `rec-${tarifaId}-sticker`,
      tarifa_id: tarifaId,
      insumo_id: sticker?.id || null,
      insumo_nombre: sticker?.nombre || 'Sticker WJG',
      cantidad: 1,
      unidad: 'und',
      notas: 'Sello de marca WJG'
    },
    {
      id: `rec-${tarifaId}-tarjeta`,
      tarifa_id: tarifaId,
      insumo_id: tarjeta?.id || null,
      insumo_nombre: tarjeta?.nombre || 'Tarjetas WJGEEKS',
      cantidad: 1,
      unidad: 'und',
      notas: 'Tarjeta de presentación / guía'
    }
  ];
}

export function crearRecetaBaseAretes(tarifaId: string, insumos: Insumo[]): TarifarioRecetaInsumo[] {
  const findInsumo = (patterns: string[], preferredId?: string) => {
    if (preferredId) {
      const byId = insumos.find(i => i.id === preferredId);
      if (byId) return byId;
    }
    return insumos.find(i => patterns.some(p => normalizeStr(i.nombre).includes(p)));
  };

  const pescador = findInsumo(['pescador'], '032c5ab3-62f6-4bd3-8a05-ffa870f56498');
  const alfiler = findInsumo(['alfiler'], 'f6bc1225-018a-4123-9a8e-38c43e7baabc');
  const carton = findInsumo(['cartones arete', 'carton'], '9a5b8fe4-5c9a-4d15-bcc3-e25bd0f03ef1');
  const bolsa = findInsumo(['bolsa polipropileno', 'bolsa'], 'ca058be1-a456-4bb0-97c6-ed6506152a82');
  const sticker = findInsumo(['sticker wjg', 'sticker'], 'da12dccb-c598-476e-92bd-8b04348594a2');

  return [
    {
      id: `rec-${tarifaId}-pesc`,
      tarifa_id: tarifaId,
      insumo_id: pescador?.id || null,
      insumo_nombre: pescador?.nombre || 'Pescador Bisuteria',
      cantidad: 2,
      unidad: 'und',
      notas: 'Par de ganchos pescador'
    },
    {
      id: `rec-${tarifaId}-alf`,
      tarifa_id: tarifaId,
      insumo_id: alfiler?.id || null,
      insumo_nombre: alfiler?.nombre || 'Alfiler Bisuteria',
      cantidad: 2,
      unidad: 'und',
      notas: 'Par de alfileres'
    },
    {
      id: `rec-${tarifaId}-cart`,
      tarifa_id: tarifaId,
      insumo_id: carton?.id || null,
      insumo_nombre: carton?.nombre || 'Cartones Arete Bisuteria',
      cantidad: 1,
      unidad: 'und',
      notas: 'Cartón exhibición'
    },
    {
      id: `rec-${tarifaId}-bolsa`,
      tarifa_id: tarifaId,
      insumo_id: bolsa?.id || null,
      insumo_nombre: bolsa?.nombre || 'Bolsa polipropileno 8x12',
      cantidad: 1,
      unidad: 'und',
      notas: 'Bolsa empaque'
    },
    {
      id: `rec-${tarifaId}-stick`,
      tarifa_id: tarifaId,
      insumo_id: sticker?.id || null,
      insumo_nombre: sticker?.nombre || 'Sticker WJG',
      cantidad: 1,
      unidad: 'und',
      notas: 'Sticker de marca'
    }
  ];
}

export function inferirTecnologiaTarifa(
  tarifa: TarifaTamano,
  categoria?: TarifarioCategoria
): 'SLA_RESINA' | 'FDM_FILAMENTO' {
  const slug = normalizeStr(tarifa.categoria_slug || categoria?.slug);
  const nombre = normalizeStr(tarifa.nombre || categoria?.nombre);
  if (slug.includes('filamento') || nombre.includes('filamento') || nombre.includes('fdm')) {
    return 'FDM_FILAMENTO';
  }
  return 'SLA_RESINA';
}

export function estimarGramosYCostoFiguraBase(
  alturaCm: number | null | undefined,
  tecnologia: 'SLA_RESINA' | 'FDM_FILAMENTO',
  opciones?: { costoGramoResina?: number; costoGramoFilamento?: number }
): {
  gramos: number;
  costoMaterial: number;
  costoMaquinaConsumibles: number;
  costoTotalFabricacion: number;
} {
  const costoResina = Math.max(10, Number(opciones?.costoGramoResina) || 80);
  const costoFilamento = Math.max(10, Number(opciones?.costoGramoFilamento) || 80);
  const alt = Number(alturaCm);

  if (!alt || alt <= 0) {
    // Referencia compacta para aretes / bisutería sin altura fija
    const gramos = 4;
    const costoMaterial = Math.round(gramos * costoResina * 1.15);
    const costoMaquinaConsumibles = 1200;
    return {
      gramos,
      costoMaterial,
      costoMaquinaConsumibles,
      costoTotalFabricacion: costoMaterial + costoMaquinaConsumibles
    };
  }

  const gramos = Math.max(2, Math.round(15 * Math.pow(alt / 5, 2.15)));
  if (tecnologia === 'FDM_FILAMENTO') {
    const costoMaterial = Math.round(gramos * costoFilamento * 1.08);
    const costoMaquinaConsumibles = Math.round(600 + alt * 110);
    return {
      gramos,
      costoMaterial,
      costoMaquinaConsumibles,
      costoTotalFabricacion: costoMaterial + costoMaquinaConsumibles
    };
  }

  const costoMaterial = Math.round(gramos * costoResina * 1.15);
  const costoMaquinaConsumibles = Math.round(1200 + alt * 180);
  return {
    gramos,
    costoMaterial,
    costoMaquinaConsumibles,
    costoTotalFabricacion: costoMaterial + costoMaquinaConsumibles
  };
}

export function evaluarRentabilidadTarifa(
  tarifa: TarifaTamano,
  insumos: Insumo[] = [],
  opciones?: {
    categoria?: TarifarioCategoria;
    costoGramoResina?: number;
    costoGramoFilamento?: number;
    pisoMargenPct?: number;
  }
): import('../types/tarifario.types').EvaluacionRentabilidadTarifa {
  const precioVenta = Math.max(0, Number(tarifa.precio_sugerido) || 0);
  const receta = Array.isArray(tarifa.receta_insumos) ? tarifa.receta_insumos : [];
  const resumenReceta = calcularCostoRecetaInsumos(receta, insumos, precioVenta);

  const insumosPendientesValor = resumenReceta.lineas
    .filter(l => (Number(l.receta.cantidad) || 0) > 0 && l.costoUnitarioInsumo <= 0)
    .map(l => l.insumoMatch?.nombre || l.receta.insumo_nombre);

  const tecnologiaInferida = inferirTecnologiaTarifa(tarifa, opciones?.categoria);
  const fabricacion = estimarGramosYCostoFiguraBase(tarifa.altura_cm, tecnologiaInferida, {
    costoGramoResina: opciones?.costoGramoResina,
    costoGramoFilamento: opciones?.costoGramoFilamento
  });

  const costoInsumosReceta = resumenReceta.costoTotalInsumos;
  const costoEstimadoFabricacion = fabricacion.costoTotalFabricacion;
  const costoTotalInternoEstimado = costoInsumosReceta + costoEstimadoFabricacion;
  const margenNetoEstimado = precioVenta - costoTotalInternoEstimado;
  const margenPctEstimado =
    precioVenta > 0 ? Math.round((margenNetoEstimado / precioVenta) * 100) : 0;

  const piso = Number(opciones?.pisoMargenPct) > 0 ? Number(opciones?.pisoMargenPct) : 20;
  const precioMinimoSugerido =
    costoTotalInternoEstimado > 0
      ? Math.ceil(costoTotalInternoEstimado / 0.55 / 1000) * 1000
      : 0;

  let nivel: import('../types/tarifario.types').NivelRentabilidadTarifa = 'bueno';
  let etiqueta = 'Bueno';
  let recomendacion = 'Margen saludable para producción y venta.';

  if (precioVenta <= 0 || margenNetoEstimado <= 0 || margenPctEstimado < piso) {
    nivel = 'critico';
    etiqueta = 'Cambiar precio';
    recomendacion =
      precioVenta <= 0
        ? `Precio en $0 COP. Ajustar mínimo a $${precioMinimoSugerido.toLocaleString('es-CO')} COP o desactivar.`
        : `Margen crítico (${margenPctEstimado}%). Subir mínimo a $${precioMinimoSugerido.toLocaleString('es-CO')} COP.`;
  } else if (margenPctEstimado < 40) {
    nivel = 'revisar';
    etiqueta = 'Margen justo — Revisar';
    recomendacion = `Margen ajustado (${margenPctEstimado}%). Considera subir hacia $${precioMinimoSugerido.toLocaleString('es-CO')} COP.`;
  } else if (margenPctEstimado >= 60) {
    nivel = 'excelente';
    etiqueta = 'Excelente';
    recomendacion = 'Rentabilidad alta tras insumos y fabricación estimada.';
  }

  return {
    costoInsumosReceta,
    costoEstimadoFabricacion,
    gramosEstimadosFigura: fabricacion.gramos,
    tecnologiaInferida,
    costoTotalInternoEstimado,
    precioVenta,
    margenNetoEstimado,
    margenPctEstimado,
    nivel,
    etiqueta,
    recomendacion,
    precioMinimoSugerido,
    insumosPendientesValor,
    stockCompletoDisponible: resumenReceta.stockCompletoDisponible
  };
}

export function generarCatalogoTarifasKitsYAretesIniciales(insumos: Insumo[] = []): TarifaTamano[] {
  const resultado: TarifaTamano[] = [];

  for (let cm = 1; cm <= 20; cm++) {
    const envaseTexto = cm < 7 ? 'envase de vidrio' : 'estructura/envase en filamento';
    const tiempoCat = cm <= 7 ? '(2) Días hábiles' : cm <= 12 ? '(3) Días hábiles' : '(5) Días hábiles';
    const tiempoPers = cm <= 7 ? '(3) Días hábiles' : cm <= 12 ? '(5) Días hábiles' : '(7) Días hábiles';

    // Resina Catálogo
    const idResCat = cm === 5 ? 'tt-kit-5-cat' : `tt-kit-res-${cm}-cat`;
    resultado.push({
      id: idResCat,
      categoria_id: 'cat-kits-pintura',
      categoria_slug: 'kits_pintura_resina',
      nombre: `Kit de Pintura Resina Catálogo (${cm} cm)`,
      variante: 'catalogo',
      altura_cm: cm,
      precio_sugerido: calcularPrecioKitOficial('resina', 'catalogo', cm),
      descripcion: `Figura de catálogo en resina de ${cm} cm lista para pintar + kit completo`,
      incluye_resumen: `Figura ${cm} cm (Resina) + 5 botes de pintura + 2 pinceles + ${envaseTexto}`,
      tiempo_estimado: tiempoCat,
      orden: cm,
      activo: true,
      receta_insumos: crearRecetaBaseKitPintura(idResCat, insumos, cm)
    });

    // Resina Personalizada
    const idResPers = cm === 5 ? 'tt-kit-5-pers' : `tt-kit-res-${cm}-pers`;
    resultado.push({
      id: idResPers,
      categoria_id: 'cat-kits-pintura',
      categoria_slug: 'kits_pintura_resina',
      nombre: `Kit de Pintura Resina Personalizada (${cm} cm)`,
      variante: 'personalizada',
      altura_cm: cm,
      precio_sugerido: calcularPrecioKitOficial('resina', 'personalizada', cm),
      descripcion: `Figura personalizada en resina de ${cm} cm lista para pintar + kit completo`,
      incluye_resumen: `Figura ${cm} cm (Resina) + 5 botes de pintura + 2 pinceles + ${envaseTexto}`,
      tiempo_estimado: tiempoPers,
      orden: cm,
      activo: true,
      receta_insumos: crearRecetaBaseKitPintura(idResPers, insumos, cm)
    });

    // Filamento Catálogo
    const idFilCat = `tt-kit-fil-${cm}-cat`;
    resultado.push({
      id: idFilCat,
      categoria_id: 'cat-kits-pintura-filamento',
      categoria_slug: 'kits_pintura_filamento',
      nombre: `Kit de Pintura Filamento Catálogo (${cm} cm)`,
      variante: 'catalogo',
      altura_cm: cm,
      precio_sugerido: calcularPrecioKitOficial('filamento', 'catalogo', cm),
      descripcion: `Figura de catálogo en filamento de ${cm} cm lista para pintar + kit completo`,
      incluye_resumen: `Figura ${cm} cm (Filamento) + 5 botes de pintura + 2 pinceles + ${envaseTexto}`,
      tiempo_estimado: tiempoCat,
      orden: cm,
      activo: true,
      receta_insumos: crearRecetaBaseKitPintura(idFilCat, insumos, cm)
    });

    // Filamento Personalizada
    const idFilPers = `tt-kit-fil-${cm}-pers`;
    resultado.push({
      id: idFilPers,
      categoria_id: 'cat-kits-pintura-filamento',
      categoria_slug: 'kits_pintura_filamento',
      nombre: `Kit de Pintura Filamento Personalizada (${cm} cm)`,
      variante: 'personalizada',
      altura_cm: cm,
      precio_sugerido: calcularPrecioKitOficial('filamento', 'personalizada', cm),
      descripcion: `Figura personalizada en filamento de ${cm} cm lista para pintar + kit completo`,
      incluye_resumen: `Figura ${cm} cm (Filamento) + 5 botes de pintura + 2 pinceles + ${envaseTexto}`,
      tiempo_estimado: tiempoPers,
      orden: cm,
      activo: true,
      receta_insumos: crearRecetaBaseKitPintura(idFilPers, insumos, cm)
    });
  }

  resultado.push(
    {
      id: 'tt-aretes-estandar',
      categoria_id: 'cat-aretes',
      categoria_slug: 'aretes',
      nombre: 'Aretes Estándar / Pequeños',
      variante: 'estandar',
      altura_cm: null,
      precio_sugerido: 23000,
      descripcion: 'Tarifa estándar oficial para pares de aretes normales y pequeños en resina UV.',
      incluye_resumen: 'Par de aretes + ganchos antialérgicos + cartón de presentación + bolsa',
      tiempo_estimado: '(2) Días hábiles',
      orden: 1,
      activo: true,
      receta_insumos: crearRecetaBaseAretes('tt-aretes-estandar', insumos)
    },
    {
      id: 'tt-aretes-mariposa-grande',
      categoria_id: 'cat-aretes',
      categoria_slug: 'aretes',
      nombre: 'Aretes Mariposa Grande',
      variante: 'estandar',
      altura_cm: null,
      precio_sugerido: 26000,
      descripcion: 'Tarifa estándar oficial para pares de aretes de mariposa grande en resina UV.',
      incluye_resumen: 'Par de aretes mariposa grande + ganchos antialérgicos + cartón de presentación + bolsa',
      tiempo_estimado: '(2) Días hábiles',
      orden: 2,
      activo: true,
      receta_insumos: crearRecetaBaseAretes('tt-aretes-mariposa-grande', insumos)
    }
  );

  return resultado;
}

export function generarTextoListaPreciosOficial(
  categorias: TarifarioCategoria[],
  tarifas: TarifaTamano[],
  config?: ConfiguracionTaller | null,
  opciones?: { categoriaSlug?: string }
): string {
  const catsActivas = [...categorias]
    .filter(c => c.activo !== false && (!opciones?.categoriaSlug || c.slug === opciones.categoriaSlug))
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

  const secciones: string[] = [];

  for (const cat of catsActivas) {
    const itemsValidos = tarifas
      .filter(
        t =>
          t.activo !== false &&
          tarifaPerteneceACategoria(t, cat) &&
          t.precio_sugerido !== null &&
          t.precio_sugerido !== undefined &&
          Number(t.precio_sugerido) > 0
      )
      .sort((a, b) => (a.altura_cm ?? 999) - (b.altura_cm ?? 999) || (a.orden ?? 0) - (b.orden ?? 0));

    if (itemsValidos.length === 0) continue;

    const lineas = itemsValidos.map(t => {
      const precioTxt = `$${Number(t.precio_sugerido).toLocaleString('es-CO')} COP`;
      const altTxt = t.altura_cm ? `*${t.altura_cm} cm*` : `*${t.nombre || 'Ítem'}*`;
      const varTxt =
        t.variante === 'catalogo'
          ? ' _(Catálogo)_'
          : t.variante === 'personalizada' && cat.slug !== 'figuras_personalizadas'
            ? ' _(Personalizada)_'
            : '';
      const incluyeTxt = t.incluye_resumen ? `\n   _${t.incluye_resumen}_` : '';
      return `• ${altTxt}${varTxt} ➔ *${precioTxt}*${incluyeTxt}`;
    });

    secciones.push(`📌 *${cat.nombre.toUpperCase()}*\n${lineas.join('\n')}`);
  }

  const cuerpo =
    secciones.length > 0
      ? secciones.join('\n\n')
      : '• Consulta precios personalizados enviando tu modelo o referencia.';

  const tel = (config?.telefono_contacto || '3202796115').replace(/[^0-9]/g, '');

  return `✨ *LISTA OFICIAL DE PRECIOS — WJGEEKS 3D* ✨
_Impresión 3D en Resina y Filamento, Kits de Pintura y Aretes_

${cuerpo}

🎨 *Temáticas opcionales disponibles:* Navidad, Halloween, Aniversario, Cumpleaños, Anime, Videojuegos ¡o la que imagines!
⏱️ *Tiempo de entrega:* 2 a 5 días hábiles según referencia.
📲 *Cotiza o haz tu pedido aquí:* https://wa.me/${tel.startsWith('57') ? tel : `57${tel}`}`;
}

export function generarTextoTarifaIndividual(
  tarifa: TarifaTamano,
  categoria?: TarifarioCategoria,
  tematica?: string
): string {
  const tituloBase = tarifa.nombre || (tarifa.altura_cm ? `Figura de ${tarifa.altura_cm} cm` : 'Producto WJGEEKS 3D');
  const titulo = formatearNombreConTematica(tituloBase, tematica);
  const precio = Number(tarifa.precio_sugerido) || 0;
  const medidaTxt = tarifa.altura_cm ? ` (${tarifa.altura_cm} cm / ${tarifa.altura_cm * 10} mm)` : '';
  const incluyeTxt = tarifa.incluye_resumen ? `\n📦 *Incluye:* ${tarifa.incluye_resumen}` : '';
  const catTxt = categoria ? `\n🏷️ *Categoría:* ${categoria.nombre}` : '';

  return `¡Hola! 👋 En *WJGEEKS 3D*, *${titulo}*${medidaTxt} tiene un valor oficial de *$${precio.toLocaleString('es-CO')} COP*.${catTxt}${incluyeTxt}

⏱️ *Tiempo estimado de entrega:* ${tarifa.tiempo_estimado || '3 a 5 días hábiles'}.
¿Deseas apartar tu pedido o personalizar algún detalle? 🚀`;
}
