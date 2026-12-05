export type VarianteTarifa = 'estandar' | 'personalizada' | 'catalogo';

export type EstadoRevisionDocumento = 'pendiente' | 'en_revision' | 'aprobada';

export type NivelRentabilidadTarifa = 'critico' | 'revisar' | 'bueno' | 'excelente';

export interface EvaluacionRentabilidadTarifa {
  costoInsumosReceta: number;
  costoEstimadoFabricacion: number;
  gramosEstimadosFigura: number;
  tecnologiaInferida: 'SLA_RESINA' | 'FDM_FILAMENTO';
  costoTotalInternoEstimado: number;
  precioVenta: number;
  margenNetoEstimado: number;
  margenPctEstimado: number;
  nivel: NivelRentabilidadTarifa;
  etiqueta: string;
  recomendacion: string;
  precioMinimoSugerido: number;
  insumosPendientesValor: string[];
  stockCompletoDisponible: boolean;
}

export interface TarifarioCategoria {
  id: string;
  slug: string;
  nombre: string;
  descripcion?: string;
  icono?: string;
  color_accent?: string;
  usa_matriz_cm: boolean;
  cm_min: number;
  cm_max: number;
  usa_receta_insumos: boolean;
  orden: number;
  activo: boolean;
}

export interface TarifarioRecetaInsumo {
  id: string;
  tarifa_id: string;
  insumo_id?: string | null;
  insumo_nombre: string;
  cantidad: number;
  unidad: 'ml' | 'und' | 'g' | string;
  notas?: string;
}

export interface TarifaTamano {
  id: string;
  altura_cm?: number | null;
  precio_sugerido?: number | null;
  descripcion?: string;
  tiempo_estimado?: string;
  cm?: number;
  precio_cop?: number;
  categoria_id?: string;
  categoria_slug?: string;
  nombre?: string;
  variante?: VarianteTarifa;
  tematica_sugerida?: string;
  incluye_resumen?: string;
  imagen_url?: string;
  orden?: number;
  activo?: boolean;
  receta_insumos?: TarifarioRecetaInsumo[];
}

export const TEMATICAS_SUGERIDAS: string[] = [
  'Navidad',
  'Halloween',
  'Aniversario',
  'Cumpleaños',
  'San Valentín',
  'Día del Padre / Madre',
  'Anime / Manga',
  'Videojuegos',
  'Superhéroes',
  'Empresarial'
];
