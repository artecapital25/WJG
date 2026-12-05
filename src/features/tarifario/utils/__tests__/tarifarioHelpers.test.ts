import { describe, it, expect } from 'vitest';
import {
  buildMatrizTamanosCategoria,
  calcularCostoRecetaInsumos,
  crearRecetaBaseKitPintura,
  formatearNombreConTematica,
  generarTextoListaPreciosOficial
} from '../tarifarioHelpers';
import { Insumo, TarifaTamano, TarifarioCategoria } from '../../../../types';

const mockCategoriaFiguras: TarifarioCategoria = {
  id: 'cat-fig',
  slug: 'figuras_personalizadas',
  nombre: 'Figuras Personalizadas',
  usa_matriz_cm: true,
  cm_min: 1,
  cm_max: 20,
  usa_receta_insumos: false,
  orden: 1,
  activo: true
};

const mockCategoriaKits: TarifarioCategoria = {
  id: 'cat-kits',
  slug: 'kits_pintura',
  nombre: 'Kits de Pintura',
  usa_matriz_cm: true,
  cm_min: 1,
  cm_max: 20,
  usa_receta_insumos: true,
  orden: 2,
  activo: true
};

const mockInsumos: Insumo[] = [
  {
    id: 'ins-pintura',
    codigo: 101,
    nombre: 'Pintura Acrílica Vallejo (x60ml)',
    marca: 'Vallejo',
    categoria: 'Pintura',
    presentacion: 60,
    costo_total: 18000,
    costo_unitario: 300,
    unidad_medida: 'ml',
    stock_actual: 120
  },
  {
    id: 'ins-botes',
    codigo: 102,
    nombre: 'Botes dosificadores 2ml',
    marca: 'Genérico',
    categoria: 'Accesorios',
    presentacion: 25,
    costo_total: 5000,
    costo_unitario: 200,
    unidad_medida: 'und',
    stock_actual: 50
  },
  {
    id: 'ins-pincel',
    codigo: 103,
    nombre: 'Pincel detalle fino',
    marca: 'WJG',
    categoria: 'Herramienta',
    presentacion: 10,
    costo_total: 15000,
    costo_unitario: 1500,
    unidad_medida: 'und',
    stock_actual: 20
  },
  {
    id: 'ins-caja',
    codigo: 104,
    nombre: 'Caja 9cm presentación',
    marca: 'Empaques CO',
    categoria: 'Empaque',
    presentacion: 12,
    costo_total: 24000,
    costo_unitario: 2000,
    unidad_medida: 'und',
    stock_actual: 10
  }
];

describe('tarifarioHelpers', () => {
  it('genera matriz de 1 a 20 cm dejando en blanco los tamaños sin tarifa asignada', () => {
    const tarifas: TarifaTamano[] = [
      {
        id: 't-5',
        categoria_id: 'cat-fig',
        categoria_slug: 'figuras_personalizadas',
        altura_cm: 5,
        precio_sugerido: 50000,
        descripcion: 'Figura 5cm',
        activo: true
      },
      {
        id: 't-10',
        categoria_id: 'cat-fig',
        categoria_slug: 'figuras_personalizadas',
        altura_cm: 10,
        precio_sugerido: 100000,
        descripcion: 'Figura 10cm',
        activo: true
      }
    ];

    const { filasMatriz, tarifasLibres } = buildMatrizTamanosCategoria(mockCategoriaFiguras, tarifas);
    expect(filasMatriz).toHaveLength(20);
    expect(filasMatriz[0]).toMatchObject({ cm: 1, vacio: true, tarifas: [] });
    expect(filasMatriz[4]).toMatchObject({ cm: 5, vacio: false });
    expect(filasMatriz[4].tarifas[0].precio_sugerido).toBe(50000);
    expect(filasMatriz[19]).toMatchObject({ cm: 20, vacio: true });
    expect(tarifasLibres).toHaveLength(0);
  });

  it('cruza receta de Kit de Pintura (5x2ml pintura, 5 botes, 2 pinceles, envase, primer, sticker, tarjeta) contra bodega y calcula margen', () => {
    const receta = crearRecetaBaseKitPintura('tt-kit-5-pers', mockInsumos, 5);
    expect(receta).toHaveLength(7);

    const resumen = calcularCostoRecetaInsumos(receta, mockInsumos, 45000);
    // pintura (3000) + botes (1000) + pinceles (3000); envase de vidrio en mockInsumos tiene costo 0 al no existir en mock
    expect(resumen.costoTotalInsumos).toBe(7000);
    expect(resumen.margenDespuesInsumos).toBe(38000);
    expect(resumen.stockCompletoDisponible).toBe(true);
  });

  it('formatea nombre con temática opcional sin duplicarla', () => {
    expect(formatearNombreConTematica('Kit de Pintura 5 cm', 'Navidad')).toBe('Kit de Pintura 5 cm — Navidad');
    expect(formatearNombreConTematica('Kit de Pintura 5 cm Navidad', 'Navidad')).toBe('Kit de Pintura 5 cm Navidad');
    expect(formatearNombreConTematica('Figura Acción 8 cm', '')).toBe('Figura Acción 8 cm');
  });

  it('genera texto oficial omitiendo filas vacías e incluyendo variantes Personalizada y Catálogo', () => {
    const tarifas: TarifaTamano[] = [
      {
        id: 't-5',
        categoria_id: 'cat-fig',
        categoria_slug: 'figuras_personalizadas',
        altura_cm: 5,
        precio_sugerido: 50000,
        variante: 'personalizada',
        activo: true
      },
      {
        id: 't-vacio',
        categoria_id: 'cat-fig',
        categoria_slug: 'figuras_personalizadas',
        altura_cm: 1,
        precio_sugerido: null,
        activo: true
      },
      {
        id: 'k-5-p',
        categoria_id: 'cat-kits',
        categoria_slug: 'kits_pintura',
        altura_cm: 5,
        precio_sugerido: 45000,
        variante: 'personalizada',
        incluye_resumen: 'Figura + 5 pinturas 2ml + 2 pinceles + caja',
        activo: true
      },
      {
        id: 'k-5-c',
        categoria_id: 'cat-kits',
        categoria_slug: 'kits_pintura',
        altura_cm: 5,
        precio_sugerido: 40000,
        variante: 'catalogo',
        activo: true
      }
    ];

    const txt = generarTextoListaPreciosOficial([mockCategoriaFiguras, mockCategoriaKits], tarifas);
    expect(txt).toContain('FIGURAS PERSONALIZADAS');
    expect(txt).toContain('KITS DE PINTURA');
    expect(txt).toContain('45.000');
    expect(txt).toContain('40.000');
    expect(txt).toContain('_(Personalizada)_');
    expect(txt).toContain('_(Catálogo)_');
    expect(txt).not.toContain('1 cm');
  });
});
