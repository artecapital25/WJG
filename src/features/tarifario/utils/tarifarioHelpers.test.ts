import { describe, expect, it } from 'vitest';
import {
  INSUMOS_INICIALES,
  TARIFARIO_CATEGORIAS_INICIALES,
  TARIFAS_TAMANOS_INICIALES
} from '../../../data/initialData';
import {
  INSUMO_ENVASE_FILAMENTO_ID,
  INSUMO_ENVASE_VIDRIO_ID,
  calcularPrecioKitOficial,
  crearRecetaBaseAretes,
  crearRecetaBaseKitPintura,
  evaluarRentabilidadTarifa,
  generarCatalogoTarifasKitsYAretesIniciales,
  generarTextoListaPreciosOficial
} from './tarifarioHelpers';

describe('Tarifario Oficial — Kits Resina/Filamento, Corte de Envases, Aretes y Evaluador Interno', () => {
  it('calcula precios exactos de Kits Resina (Catálogo y Personalizado) de 1 a 20 cm', () => {
    expect(calcularPrecioKitOficial('resina', 'catalogo', 5)).toBe(40000);
    expect(calcularPrecioKitOficial('resina', 'personalizada', 5)).toBe(45000);

    expect(calcularPrecioKitOficial('resina', 'catalogo', 4)).toBe(30000);
    expect(calcularPrecioKitOficial('resina', 'personalizada', 4)).toBe(35000);

    expect(calcularPrecioKitOficial('resina', 'catalogo', 6)).toBe(50000);
    expect(calcularPrecioKitOficial('resina', 'personalizada', 6)).toBe(55000);

    expect(calcularPrecioKitOficial('resina', 'catalogo', 20)).toBe(190000);
    expect(calcularPrecioKitOficial('resina', 'personalizada', 20)).toBe(195000);

    // Clamp a $0 en medidas muy pequeñas
    expect(calcularPrecioKitOficial('resina', 'catalogo', 1)).toBe(0);
    expect(calcularPrecioKitOficial('resina', 'personalizada', 1)).toBe(5000);
  });

  it('calcula precios exactos de Kits Filamento (Catálogo y Personalizado) de 1 a 20 cm', () => {
    expect(calcularPrecioKitOficial('filamento', 'catalogo', 5)).toBe(30000);
    expect(calcularPrecioKitOficial('filamento', 'personalizada', 5)).toBe(35000);

    expect(calcularPrecioKitOficial('filamento', 'catalogo', 4)).toBe(20000);
    expect(calcularPrecioKitOficial('filamento', 'personalizada', 4)).toBe(25000);

    expect(calcularPrecioKitOficial('filamento', 'catalogo', 6)).toBe(40000);
    expect(calcularPrecioKitOficial('filamento', 'personalizada', 6)).toBe(45000);

    expect(calcularPrecioKitOficial('filamento', 'catalogo', 20)).toBe(180000);
    expect(calcularPrecioKitOficial('filamento', 'personalizada', 20)).toBe(185000);

    expect(calcularPrecioKitOficial('filamento', 'catalogo', 2)).toBe(0);
    expect(calcularPrecioKitOficial('filamento', 'catalogo', 1)).toBe(0);
    expect(calcularPrecioKitOficial('filamento', 'personalizada', 1)).toBe(0);
  });

  it('aplica el corte de envase: vidrio (< 7 cm) vs estructura en filamento (>= 7 cm)', () => {
    const receta6 = crearRecetaBaseKitPintura('test-6', INSUMOS_INICIALES, 6);
    const receta7 = crearRecetaBaseKitPintura('test-7', INSUMOS_INICIALES, 7);

    expect(receta6.some(r => r.insumo_id === INSUMO_ENVASE_VIDRIO_ID)).toBe(true);
    expect(receta6.some(r => r.insumo_id === INSUMO_ENVASE_FILAMENTO_ID)).toBe(false);

    expect(receta7.some(r => r.insumo_id === INSUMO_ENVASE_FILAMENTO_ID)).toBe(true);
    expect(receta7.some(r => r.insumo_id === INSUMO_ENVASE_VIDRIO_ID)).toBe(false);

    expect(receta6.find(r => r.insumo_nombre.toLowerCase().includes('bote'))?.cantidad).toBe(5);
    expect(receta6.find(r => r.insumo_nombre.toLowerCase().includes('pincel'))?.cantidad).toBe(2);
  });

  it('genera 40 kits de resina, 40 kits de filamento y 2 tarifas oficiales de aretes', () => {
    const items = generarCatalogoTarifasKitsYAretesIniciales(INSUMOS_INICIALES);
    const kitsResina = items.filter(t => t.categoria_slug === 'kits_pintura_resina');
    const kitsFilamento = items.filter(t => t.categoria_slug === 'kits_pintura_filamento');
    const aretes = items.filter(t => t.categoria_slug === 'aretes');

    expect(kitsResina).toHaveLength(40);
    expect(kitsFilamento).toHaveLength(40);
    expect(aretes).toHaveLength(2);
    expect(aretes.find(a => a.id === 'tt-aretes-estandar')?.precio_sugerido).toBe(23000);
    expect(aretes.find(a => a.id === 'tt-aretes-mariposa-grande')?.precio_sugerido).toBe(26000);

    const recetaAretes = crearRecetaBaseAretes('tt-aretes-estandar', INSUMOS_INICIALES);
    expect(recetaAretes.find(r => r.insumo_nombre.toLowerCase().includes('pescador'))?.cantidad).toBe(2);
  });

  it('evalúa rentabilidad interna y detecta insumos pendientes con costo $0 y precios críticos', () => {
    const kit1cm = TARIFAS_TAMANOS_INICIALES.find(t => t.id === 'tt-kit-fil-1-cat')!;
    const evalCritica = evaluarRentabilidadTarifa(kit1cm, INSUMOS_INICIALES);

    expect(evalCritica.nivel).toBe('critico');
    expect(evalCritica.etiqueta).toBe('Cambiar precio');
    expect(evalCritica.insumosPendientesValor).toContain('Envase de vidrio para Kit (< 7 cm)');
    expect(evalCritica.precioMinimoSugerido).toBeGreaterThan(0);

    const kit10cm = TARIFAS_TAMANOS_INICIALES.find(t => t.id === 'tt-kit-res-10-pers')!;
    const evalBuena = evaluarRentabilidadTarifa(kit10cm, INSUMOS_INICIALES);
    expect(['bueno', 'excelente']).toContain(evalBuena.nivel);
    expect(evalBuena.insumosPendientesValor).toContain('Estructura / Envase en filamento para Kit (≥ 7 cm)');
  });

  it('excluye tarifas en $0 y no expone costos internos en la lista pública de WhatsApp', () => {
    const texto = generarTextoListaPreciosOficial(
      TARIFARIO_CATEGORIAS_INICIALES,
      TARIFAS_TAMANOS_INICIALES
    );
    expect(texto).toContain('KITS DE PINTURA — RESINA');
    expect(texto).toContain('KITS DE PINTURA — FILAMENTO');
    expect(texto).toContain('ARETES');
    expect(texto).toContain('$23.000 COP');
    expect(texto).toContain('$26.000 COP');
    expect(texto).not.toContain('$0 COP');
    expect(texto.toLowerCase()).not.toContain('margen');
    expect(texto.toLowerCase()).not.toContain('costo est.');
  });
});
