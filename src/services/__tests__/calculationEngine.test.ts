import { describe, it, expect } from 'vitest';
import {
  calcularCotizacionIntegral,
  calcularPrecioVentaUnificado,
  recalcularPiezaPorModoMargen,
  ParametrosPiezaInput
} from '../calculationEngine';
import { ConfiguracionTaller, Filamento, Insumo, Maquina, Personal, Resina } from '../../types';
import { extractExtraMachineProcesses } from '../machineProcessesHelper';

const mockConfig: ConfiguracionTaller = {
  tarifa_kwh: 834,
  margen_merma_resina: 1.4,
  margen_merma_fdm: 1.15,
  telefono_contacto: '3000000000',
  telefono_contacto2: '3000000001',
  instagram: '@wjgeeks',
  nequi: '3000000000',
  titular_cuenta: 'WJGEEKS',
  tasa_fallo_sla_pct: 8,
  tasa_fallo_fdm_pct: 5,
  gastos_fijos_mensuales: 800000,
  horas_facturables_mes: 160,
  consumibles_sla_por_impresion: 1500,
  precio_minimo_trabajo: 15000,
  comision_pasarela_default_pct: 0,
  modo_margen_default: 'margen_bruto',
  piso_margen_alerta_pct: 20
};

const mockResina: Resina = {
  id: 'res-1',
  tipo: 'Standard',
  marca: 'Anycubic',
  color: 'Grey',
  volumen_l: 1,
  densidad_g_cm3: 1.1,
  peso_g: 1000,
  precio_compra: 140000,
  costo_gramo: 140,
  velocidad_impresion_mm_h: 25,
  resumen: 'Resina estándar'
};

const mockFilamento: Filamento = {
  id: 'fil-1',
  marca: 'Bambu Lab',
  tipo: 'PLA',
  color: 'Matte Black',
  peso_bobina_g: 1000,
  precio_compra: 95000,
  costo_gramo: 95,
  stock_actual_g: 1000,
  activo: true
};

const mockMaquinaSLA: Maquina = {
  id: 'maq-sla',
  nombre: 'Anycubic Photon Mono 4',
  tipo: 'Impresora Resina SLA',
  tecnologia: 'SLA_RESINA',
  consumo_kwh: 0.08,
  costo_minuto: 35,
  estado: 'Disponible',
  precio_compra: 1600000,
  vida_util_horas: 2000,
  mantenimiento_mensual: 40000
};

const mockMaquinaFDM: Maquina = {
  id: 'maq-fdm',
  nombre: 'Bambu Lab P1S',
  tipo: 'Impresora Filamento FDM',
  tecnologia: 'FDM_FILAMENTO',
  consumo_kwh: 0.15,
  costo_minuto: 25,
  estado: 'Disponible'
};

const mockPersonal: Personal[] = [
  { id: 'pers-dev', rol: 'Diseño y Desarrollo 3D', costo_hora: 12000, costo_minuto: 200 },
  { id: 'pers-pint', rol: 'Pintura y Acabados', costo_hora: 18000, costo_minuto: 300 }
];

const mockInsumos: Record<string, Insumo> = {
  herraje: {
    id: 'ins-herr',
    codigo: 1,
    nombre: 'Argolla llavero metálica',
    marca: 'Genérica',
    categoria: 'Herrajes',
    presentacion: 100,
    costo_total: 25000,
    costo_unitario: 250
  },
  cinta: {
    id: 'ins-cinta',
    codigo: 2,
    nombre: 'Cinta doble faz 3M rollo',
    marca: '3M',
    categoria: 'Adhesivos',
    presentacion: 1,
    costo_total: 20000,
    costo_unitario: 20000
  },
  empaque: {
    id: 'ins-caja',
    codigo: 3,
    nombre: 'Caja + Tarjeta Colección',
    marca: 'WJG',
    categoria: 'Empaques',
    presentacion: 1,
    costo_total: 3500,
    costo_unitario: 3500
  },
  pintura: {
    id: 'ins-pint',
    codigo: 4,
    nombre: 'Acrílico Vallejo Negro',
    marca: 'Vallejo',
    categoria: 'Pinturas',
    presentacion: 17,
    costo_total: 17000,
    costo_unitario: 1000
  }
};

describe('calculationEngine - Motor Cotizador 2.0', () => {
  it('calcula Margen Bruto vs Markup correctamente y evita Infinity / negativos en >= 100%', () => {
    const res40Bruto = calcularPrecioVentaUnificado({
      costoBase: 60000,
      margen: 0.40,
      modoMargen: 'margen_bruto',
      comisionPct: 0
    });
    expect(res40Bruto.precioMargenBruto).toBe(100000); // 60000 / (1 - 0.40)
    expect(res40Bruto.precioMarkup).toBe(84000); // 60000 * 1.40
    expect(res40Bruto.precioActivo).toBe(100000);

    const res40Markup = calcularPrecioVentaUnificado({
      costoBase: 60000,
      margen: 0.40,
      modoMargen: 'markup',
      comisionPct: 0
    });
    expect(res40Markup.precioActivo).toBe(84000);

    // Protección clamp <= 90% en Margen Bruto (nunca Infinity ni precio negativo aunque margen >= 1)
    const resExtremo = calcularPrecioVentaUnificado({
      costoBase: 50000,
      margen: 1.50,
      modoMargen: 'margen_bruto',
      comisionPct: 5
    });
    expect(Number.isFinite(resExtremo.precioMargenBruto)).toBe(true);
    expect(resExtremo.precioMargenBruto).toBeGreaterThan(50000);
  });

  it('calcula Ganancia Inversa ($ COP fijos deseados) descontando comisión pasarela', () => {
    const res = calcularPrecioVentaUnificado({
      costoBase: 40000,
      margen: 0.40,
      tipoObjetivoPrecio: 'ganancia_fija',
      gananciaDeseadaCop: 30000,
      comisionPct: 5
    });
    // Precio >= (40000 + 30000) / 0.95 = 73684 -> 73700
    expect(res.precioGananciaFija).toBe(73700);
    expect(res.precioActivo).toBe(73700);
    expect(res.utilidadNeta).toBeGreaterThanOrEqual(29900);
  });

  it('prorratea Archivo 3D y Diseño 3D entre lotes (N=50) manteniendo Herrajes (% y und), Cajas y Pinturas al 100% por figura', () => {
    const baseInput: ParametrosPiezaInput = {
      nombre_item: 'Llavero Colección',
      cantidad: 50,
      alto_mm: 70,
      ancho_mm: 40,
      profundidad_mm: 30,
      tecnologia: 'SLA_RESINA',
      resina: mockResina,
      impresora: mockMaquinaSLA,
      modoCalculoResina: 'manual',
      pesoResinaManualG: 20,
      tiempoImpresionModo: 'manual',
      tiempoImpresionManualMin: 60,
      tiempoDesarrolloMin: 100, // 100 * 200 = 20000 total -> / 50 = 400 c/u
      tiempoArmadoMin: 2,
      tiempoPinturaMin: 5,
      accesorios: [
        { insumo: mockInsumos.herraje, cantidad: 1, modo_consumo: 'unidad', valor_entrada: 1 }, // 250 c/u
        { insumo: mockInsumos.cinta, cantidad: 0.05, modo_consumo: 'porcentaje', valor_entrada: 5 } // 5% de 20000 = 1000 c/u
      ],
      pinturas: [{ insumo: mockInsumos.pintura, cantidad_ml: 2 }], // 2000 c/u
      empaques: [{ insumo: mockInsumos.empaque, cantidad: 1 }], // 3500 c/u
      costoModeloComprado: 50000, // / 50 = 1000 c/u
      prorratearArchivo3D: true,
      prorratearDiseno3D: true,
      margenGanancia: 0.40,
      modoMargen: 'margen_bruto',
      aplicaDescuentoVolumen: false
    };

    const lote = calcularCotizacionIntegral(baseInput, mockPersonal, mockConfig);
    expect(lote.costo_modelo_comprado).toBe(1000);
    expect(lote.costo_diseno_unitario).toBe(400);
    // Herrajes 250 + 1000 = 1250 intacto por cada figura (NO /50)
    expect(lote.costo_herrajes_total).toBe(1250);
    // Empaque 3500 intacto por cada figura
    expect(lote.costo_empaque).toBe(3500);
    // Pintura 2000 intacto por cada figura
    expect(lote.costo_pinturas_total).toBe(2000);
  });

  it('mantiene coherencia exacta en desglose_apartados y soporta paridad FDM con AMS + recalcularPiezaPorModoMargen', () => {
    const fdmInput: ParametrosPiezaInput = {
      nombre_item: 'Busto Multicolor PLA',
      cantidad: 1,
      alto_mm: 150,
      ancho_mm: 90,
      profundidad_mm: 90,
      tecnologia: 'FDM_FILAMENTO',
      resina: mockResina,
      filamentoSeleccionado: mockFilamento,
      pesoFilamentoG: 120,
      costoRolloKg: 95000,
      tiempoFDMMin: 240,
      impresora: mockMaquinaFDM,
      amsActivo: true,
      amsColores: 4,
      amsPurgaPct: 15,
      tiempoDesarrolloMin: 30,
      tiempoArmadoMin: 10,
      tiempoPinturaMin: 0,
      accesorios: [],
      pinturas: [],
      empaques: [],
      costoModeloComprado: 0,
      margenGanancia: 0.50,
      modoMargen: 'margen_bruto',
      tasaFalloPct: 5,
      aplicaDescuentoVolumen: false
    };

    const pieza = calcularCotizacionIntegral(fdmInput, mockPersonal, mockConfig);
    expect(pieza.tecnologia).toBe('FDM_FILAMENTO');
    expect(pieza.ams_purga_gramos).toBe(18); // 15% de 120g
    expect(pieza.desglose_apartados && pieza.desglose_apartados.length).toBeGreaterThan(0);

    const sumaCostos = Math.round(
      (pieza.desglose_apartados || []).reduce((acc, ap) => acc + ap.costoUnitario, 0)
    );
    expect(Math.abs(sumaCostos - pieza.costo_base_produccion)).toBeLessThanOrEqual(5);

    const switchMarkup = recalcularPiezaPorModoMargen(pieza, 'markup');
    expect(switchMarkup.modo_margen).toBe('markup');
    expect(switchMarkup.precio_unitario).toBe(pieza.precio_con_markup);
    expect(switchMarkup.precio_unitario).toBeLessThan(pieza.precio_con_margen_bruto || 0);
  });

  it('aplica tarifas individuales de Germán, Juan y Wendy según área o operador seleccionado en cotizador', () => {
    const equipoReal: Personal[] = [
      {
        id: 'u-german',
        nombre: 'Germán',
        rol: 'ADMIN_COBRANZAS',
        area_responsabilidad: 'Aplicación, Backoffice, Ventas y Redes',
        aplica_mano_obra: true,
        costo_hora: 12000,
        costo_minuto: 200
      },
      {
        id: 'u-juan',
        nombre: 'Juan',
        rol: 'ADMIN_COBRANZAS',
        area_responsabilidad: 'Encargado del Taller (Impresión 3D y Mantenimiento)',
        aplica_mano_obra: true,
        costo_hora: 15000,
        costo_minuto: 250
      },
      {
        id: 'u-wendy',
        nombre: 'Wendy',
        rol: 'ADMIN_COBRANZAS',
        area_responsabilidad: 'Pintura, Acabados y Redes',
        aplica_mano_obra: true,
        costo_hora: 18000,
        costo_minuto: 300
      }
    ];

    const inputDefault: ParametrosPiezaInput = {
      nombre_item: 'Figura Con Personal Real',
      cantidad: 1,
      alto_mm: 100,
      ancho_mm: 60,
      profundidad_mm: 60,
      tecnologia: 'SLA_RESINA',
      resina: mockResina,
      impresora: mockMaquinaSLA,
      modoCalculoResina: 'manual',
      pesoResinaManualG: 50,
      tiempoImpresionModo: 'manual',
      tiempoImpresionManualMin: 120,
      tiempoDesarrolloMin: 10, // 10 * 200 (Germán) = 2000
      tiempoArmadoMin: 10,     // 10 * 250 (Juan) = 2500
      tiempoPinturaMin: 10,    // 10 * 300 (Wendy) = 3000
      vaPintadoManual: true,
      accesorios: [],
      pinturas: [],
      empaques: [],
      costoModeloComprado: 0,
      margenGanancia: 0.40,
      aplicaDescuentoVolumen: false
    };

    const resAuto = calcularCotizacionIntegral(inputDefault, equipoReal, mockConfig);
    expect(resAuto.costo_diseno_unitario).toBe(2000);
    expect(resAuto.costo_armado_unitario).toBe(2500);
    expect(resAuto.costo_pintura_mo_unitario).toBe(3000);
    expect(resAuto.operador_diseno_id).toBe('u-german');
    expect(resAuto.operador_armado_id).toBe('u-juan');
    expect(resAuto.operador_pintura_id).toBe('u-wendy');

    // Selección explícita: Juan hace diseño, Germán armado
    const resCustom = calcularCotizacionIntegral(
      {
        ...inputDefault,
        operadorDisenoId: 'u-juan',
        operadorArmadoId: 'u-german'
      },
      equipoReal,
      mockConfig
    );
    expect(resCustom.costo_diseno_unitario).toBe(2500);
    expect(resCustom.costo_armado_unitario).toBe(2000);
    expect(resCustom.operador_diseno_id).toBe('u-juan');
    expect(resCustom.operador_armado_id).toBe('u-german');
  });

  it('no duplica procesos base ni multiplica costos tras 4 ciclos de edición/recálculo en FDM y SLA', () => {
    const mockCurado: Maquina = {
      id: 'maq-uv',
      nombre: 'Wash & Cure 3',
      tipo: 'Curado UV',
      consumo_kwh: 0.05,
      costo_minuto: 10,
      estado: 'Disponible'
    };
    const mockCompresor: Maquina = {
      id: 'maq-comp',
      nombre: 'Compresor Aerógrafo',
      tipo: 'Aerografía',
      consumo_kwh: 0.12,
      costo_minuto: 12,
      estado: 'Disponible'
    };
    const mockExtra: Maquina = {
      id: 'maq-extra',
      nombre: 'Impresora Auxiliar',
      tipo: 'Impresora 3D FDM',
      consumo_kwh: 0.1,
      costo_minuto: 15,
      estado: 'Disponible'
    };

    const maquinasMap = new Map<string, Maquina>([
      [mockMaquinaFDM.id, mockMaquinaFDM],
      [mockMaquinaSLA.id, mockMaquinaSLA],
      [mockCurado.id, mockCurado],
      [mockCompresor.id, mockCompresor],
      [mockExtra.id, mockExtra]
    ]);

    // 1. Ciclo FDM con compresor + proceso extra legítimo "Base FDM"
    const baseInputFDM: ParametrosPiezaInput = {
      nombre_item: 'Figura FDM Edición Repetida',
      cantidad: 1,
      alto_mm: 120,
      ancho_mm: 80,
      profundidad_mm: 80,
      tecnologia: 'FDM_FILAMENTO',
      resina: mockResina,
      filamentoSeleccionado: mockFilamento,
      pesoFilamentoG: 90,
      tiempoFDMMin: 240,
      impresora: mockMaquinaFDM,
      requiereCompresorPintura: true,
      maquinaPintura: mockCompresor,
      tiempoCompresorMin: 40,
      tiempoDesarrolloMin: 15,
      tiempoArmadoMin: 15,
      tiempoPinturaMin: 40,
      vaPintadoManual: true,
      accesorios: [],
      pinturas: [],
      empaques: [],
      costoModeloComprado: 0,
      margenGanancia: 0.4,
      aplicaDescuentoVolumen: false,
      maquinasAdicionales: [
        { maquina: mockExtra, proceso: 'Base FDM', tiempo_min: 30, mostrar_en_cliente: true }
      ]
    };

    const initialFDM = calcularCotizacionIntegral(baseInputFDM, mockPersonal, mockConfig);
    expect(initialFDM.maquinas_involucradas?.map(m => m.proceso)).toEqual([
      'Impresión 3D FDM',
      'Pintura y Aerografía',
      'Base FDM'
    ]);

    let currentFDM = initialFDM;
    for (let i = 0; i < 4; i++) {
      const extras = extractExtraMachineProcesses(currentFDM.maquinas_involucradas).map(m => ({
        maquina: maquinasMap.get(m.maquina_id) || mockExtra,
        proceso: m.proceso,
        tiempo_min: m.tiempo_min,
        mostrar_en_cliente: m.mostrar_en_cliente
      }));
      currentFDM = calcularCotizacionIntegral(
        { ...baseInputFDM, maquinasAdicionales: extras },
        mockPersonal,
        mockConfig
      );
      expect(currentFDM.maquinas_involucradas?.length).toBe(initialFDM.maquinas_involucradas?.length);
      expect(currentFDM.maquinas_involucradas?.map(m => m.proceso)).toEqual([
        'Impresión 3D FDM',
        'Pintura y Aerografía',
        'Base FDM'
      ]);
      expect(currentFDM.costo_energia).toBe(initialFDM.costo_energia);
      expect(currentFDM.costo_repuestos_maquina).toBe(initialFDM.costo_repuestos_maquina);
      expect(currentFDM.precio_total).toBe(initialFDM.precio_total);
    }

    // 2. Ciclo SLA con curado, compresor + proceso extra legítimo "Base FDM"
    const baseInputSLA: ParametrosPiezaInput = {
      nombre_item: 'Figura SLA Edición Repetida',
      cantidad: 1,
      alto_mm: 140,
      ancho_mm: 70,
      profundidad_mm: 70,
      tecnologia: 'SLA_RESINA',
      resina: mockResina,
      impresora: mockMaquinaSLA,
      modoCalculoResina: 'manual',
      pesoResinaManualG: 110,
      tiempoImpresionModo: 'manual',
      tiempoImpresionManualMin: 180,
      requiereCurado: true,
      estacionCurado: mockCurado,
      tiempoCuradoMin: 12,
      tiempoCuradoPersonalizado: true,
      requiereCompresorPintura: true,
      maquinaPintura: mockCompresor,
      tiempoCompresorMin: 50,
      tiempoDesarrolloMin: 20,
      tiempoArmadoMin: 15,
      tiempoPinturaMin: 50,
      vaPintadoManual: true,
      accesorios: [],
      pinturas: [],
      empaques: [],
      costoModeloComprado: 0,
      margenGanancia: 0.4,
      aplicaDescuentoVolumen: false,
      maquinasAdicionales: [
        { maquina: mockExtra, proceso: 'Base FDM', tiempo_min: 35, mostrar_en_cliente: true }
      ]
    };

    const initialSLA = calcularCotizacionIntegral(baseInputSLA, mockPersonal, mockConfig);
    expect(initialSLA.maquinas_involucradas?.map(m => m.proceso)).toEqual([
      'Impresión 3D',
      'Lavado y Curado UV',
      'Pintura y Aerografía',
      'Base FDM'
    ]);

    let currentSLA = initialSLA;
    for (let i = 0; i < 4; i++) {
      const extras = extractExtraMachineProcesses(currentSLA.maquinas_involucradas).map(m => ({
        maquina: maquinasMap.get(m.maquina_id) || mockExtra,
        proceso: m.proceso,
        tiempo_min: m.tiempo_min,
        mostrar_en_cliente: m.mostrar_en_cliente
      }));
      currentSLA = calcularCotizacionIntegral(
        { ...baseInputSLA, maquinasAdicionales: extras },
        mockPersonal,
        mockConfig
      );
      expect(currentSLA.maquinas_involucradas?.length).toBe(initialSLA.maquinas_involucradas?.length);
      expect(currentSLA.maquinas_involucradas?.map(m => m.proceso)).toEqual([
        'Impresión 3D',
        'Lavado y Curado UV',
        'Pintura y Aerografía',
        'Base FDM'
      ]);
      expect(currentSLA.costo_energia).toBe(initialSLA.costo_energia);
      expect(currentSLA.costo_repuestos_maquina).toBe(initialSLA.costo_repuestos_maquina);
      expect(currentSLA.precio_total).toBe(initialSLA.precio_total);
    }

    // 3. Defensa del motor: pasar procesos base en maquinasAdicionales debe ignorarse
    const poisonedFDM = calcularCotizacionIntegral(
      {
        ...baseInputFDM,
        maquinasAdicionales: [
          { maquina: mockMaquinaFDM, proceso: 'Impresión 3D FDM', tiempo_min: 240, mostrar_en_cliente: false },
          { maquina: mockCompresor, proceso: 'Pintura y Aerografía', tiempo_min: 40, mostrar_en_cliente: false },
          { maquina: mockExtra, proceso: 'Base FDM', tiempo_min: 30, mostrar_en_cliente: true }
        ]
      },
      mockPersonal,
      mockConfig
    );
    expect(poisonedFDM.maquinas_involucradas?.map(m => m.proceso)).toEqual([
      'Impresión 3D FDM',
      'Pintura y Aerografía',
      'Base FDM'
    ]);
    expect(poisonedFDM.costo_energia).toBe(initialFDM.costo_energia);
    expect(poisonedFDM.costo_repuestos_maquina).toBe(initialFDM.costo_repuestos_maquina);
    expect(poisonedFDM.precio_total).toBe(initialFDM.precio_total);
  });
});
