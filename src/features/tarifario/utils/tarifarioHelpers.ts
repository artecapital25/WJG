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
      const conPrecio = matches.some(t => t.precio_sugerido !== null && t.precio_sugerido !== undefined && Number(t.precio_sugerido) > 0);
      filasMatriz.push({
        cm,
        tarifas: matches,
        vacio: matches.length === 0 || !conPrecio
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
 * Construye la receta estándar de Kit de Pintura (5 pinturas x 2ml, 5 botes, 2 pinceles, 1 caja)
 * cruzada contra los insumos reales registrados en el catálogo/bodega.
 */
export function crearRecetaBaseKitPintura(tarifaId: string, insumos: Insumo[]): TarifarioRecetaInsumo[] {
  const findInsumo = (patterns: string[]) =>
    insumos.find(i => patterns.some(p => normalizeStr(i.nombre).includes(p)));

  const pintura = findInsumo(['pintura acrilica', 'pintura']);
  const botes = findInsumo(['bote', 'envase']);
  const pincel = findInsumo(['pincel']);
  const caja = findInsumo(['caja 9cm', 'caja']);

  return [
    {
      id: `rec-${tarifaId}-pint-${Date.now()}`,
      tarifa_id: tarifaId,
      insumo_id: pintura?.id || null,
      insumo_nombre: pintura?.nombre || 'Pintura acrílica (5 colores x 2 ml)',
      cantidad: 10,
      unidad: 'ml',
      notas: '5 pinturas x 2ml'
    },
    {
      id: `rec-${tarifaId}-botes-${Date.now() + 1}`,
      tarifa_id: tarifaId,
      insumo_id: botes?.id || null,
      insumo_nombre: botes?.nombre || 'Botes de pintura (2 ml)',
      cantidad: 5,
      unidad: 'und',
      notas: '5 botes dosificadores 2ml'
    },
    {
      id: `rec-${tarifaId}-pincel-${Date.now() + 2}`,
      tarifa_id: tarifaId,
      insumo_id: pincel?.id || null,
      insumo_nombre: pincel?.nombre || 'Pinceles',
      cantidad: 2,
      unidad: 'und',
      notas: '2 pinceles para detalle y base'
    },
    {
      id: `rec-${tarifaId}-caja-${Date.now() + 3}`,
      tarifa_id: tarifaId,
      insumo_id: caja?.id || null,
      insumo_nombre: caja?.nombre || 'Caja de presentación',
      cantidad: 1,
      unidad: 'und',
      notas: 'Caja empaque kit'
    }
  ];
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
_Impresión 3D en Resina UV 8K, Kits de Pintura y Coleccionables_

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
