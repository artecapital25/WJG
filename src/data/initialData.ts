// Datos maestros extraídos directamente del libro de producción WJGEEKS.xlsx
// Contiene 31 clientes, 10 tipos de resina, 31 insumos de taller y máquinas oficiales.
import { ProductoStock, Filamento, TecnologiaFabricacion, TarifarioCategoria, TarifaTamano } from '../types';

export interface Resina {
  id: string;
  tipo: string;
  marca: string;
  color: string;
  volumen_l: number;
  densidad_g_cm3: number;
  peso_g: number;
  precio_compra: number;
  costo_gramo: number;
  velocidad_impresion_mm_h: number;
  resumen: string;
}

export interface Insumo {
  id: string;
  codigo: number;
  nombre: string;
  marca: string;
  categoria: string;
  presentacion: number;
  costo_total: number;
  costo_unitario: number;
  enlace_compra?: string;
  descripcion?: string;
}

export interface Maquina {
  id: string;
  nombre: string;
  tipo: string;
  tecnologia?: TecnologiaFabricacion;
  consumo_kwh: number;
  costo_minuto: number;
  costo_minuto_energia?: number;
  costo_minuto_repuestos?: number;
  repuestos?: any[];
  estado: string;
}

export interface Personal {
  id: string;
  rol: string;
  costo_hora: number;
  costo_minuto: number;
  costo_minuto_energia?: number;
  costo_minuto_repuestos?: number;
  repuestos?: any[];
}

export interface Cliente {
  id: string;
  codigo: number;
  nombre: string;
  nit_cc: string;
  telefono: string;
  correo: string;
}

export interface ConfiguracionTaller {
  tarifa_kwh: number;
  margen_merma_resina: number;
  margen_merma_fdm?: number;
  telefono_contacto: string;
  telefono_contacto2: string;
  correo?: string;
  instagram: string;
  nequi: string;
  bre_b?: string;
  daviplata: string;
  bancolombia: string;
  titular_cuenta: string;
  tasa_fallo_sla_pct?: number;
  tasa_fallo_fdm_pct?: number;
  gastos_fijos_mensuales?: number;
  horas_facturables_mes?: number;
  consumibles_sla_por_impresion?: number;
  precio_minimo_trabajo?: number;
  comision_pasarela_default_pct?: number;
  modo_margen_default?: 'margen_bruto' | 'markup';
  piso_margen_alerta_pct?: number;
}

export const RESINAS_INICIALES: Resina[] = [
  {
    "id": "res-1",
    "tipo": "Resina Standar",
    "marca": "Anycubic",
    "color": "Negro",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1130.0,
    "precio_compra": 89000.0,
    "costo_gramo": 78.76106195,
    "velocidad_impresion_mm_h": 20.0,
    "resumen": "Resina Standar \nColor Negro"
  },
  {
    "id": "res-2",
    "tipo": "Resina High speed",
    "marca": "Anycubic",
    "color": "Negro",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.14,
    "peso_g": 1140.0,
    "precio_compra": 153000.0,
    "costo_gramo": 135.3982301,
    "velocidad_impresion_mm_h": 50.0,
    "resumen": "Resina High speed \nColor Negro"
  },
  {
    "id": "res-3",
    "tipo": "Resina Standar",
    "marca": "Anycubic",
    "color": "traslucida",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1130.0,
    "precio_compra": 90000.0,
    "costo_gramo": 79.6460177,
    "velocidad_impresion_mm_h": 20.0,
    "resumen": "Resina Standar \nColor traslucida"
  },
  {
    "id": "res-4",
    "tipo": "Resina Standar",
    "marca": "Anycubic",
    "color": "Gris",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1130.0,
    "precio_compra": 90000.0,
    "costo_gramo": 79.6460177,
    "velocidad_impresion_mm_h": 20.0,
    "resumen": "Resina Standar \nColor Gris"
  },
  {
    "id": "res-5",
    "tipo": "Resina Standar",
    "marca": "Anycubic",
    "color": "Blanca",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1130.0,
    "precio_compra": 45000.0,
    "costo_gramo": 39.82300885,
    "velocidad_impresion_mm_h": 20.0,
    "resumen": "Resina Standar \nColor Blanca"
  },
  {
    "id": "res-6",
    "tipo": "Resina Standar +",
    "marca": "Anycubic",
    "color": "Blanca",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1000.0,
    "precio_compra": 76130.0,
    "costo_gramo": 67.37168142,
    "velocidad_impresion_mm_h": 20.0,
    "resumen": "Resina Standar + \nColor Blanca"
  },
  {
    "id": "res-7",
    "tipo": "Resina Standar HD",
    "marca": "Anycubic",
    "color": "Gris",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1000.0,
    "precio_compra": 56085.0,
    "costo_gramo": 49.63274336,
    "velocidad_impresion_mm_h": 20.0,
    "resumen": "Resina Standar HD \nColor Gris"
  },
  {
    "id": "res-8",
    "tipo": "Resina Standar +",
    "marca": "Anycubic",
    "color": "Negro",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1000.0,
    "precio_compra": 64103.0,
    "costo_gramo": 56.72831858,
    "velocidad_impresion_mm_h": 20.0,
    "resumen": "Resina Standar + \nColor Negro"
  },
  {
    "id": "res-9",
    "tipo": "Resina Standar ABS",
    "marca": "Anycubic",
    "color": "Gris",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1130.0,
    "precio_compra": 86000.0,
    "costo_gramo": 76.10619469,
    "velocidad_impresion_mm_h": 30.0,
    "resumen": "Resina Standar ABS  \nColor Gris"
  },
  {
    "id": "res-10",
    "tipo": "Resina Standar ABS",
    "marca": "Anycubic",
    "color": "Negra",
    "volumen_l": 1.0,
    "densidad_g_cm3": 1.13,
    "peso_g": 1130.0,
    "precio_compra": 86000.0,
    "costo_gramo": 76.10619469,
    "velocidad_impresion_mm_h": 30.0,
    "resumen": "Resina Standar ABS  \nColor Negra"
  }
];

export const FILAMENTOS_INICIALES: Filamento[] = [
  {
    id: "9ce486c0-2bda-49e2-96c0-5a9810503060",
    marca: "Arrow",
    tipo: "PLA Standar",
    color: "Blanco",
    peso_bobina_g: 1000,
    precio_compra: 78000,
    costo_gramo: 78,
    stock_actual_g: 1000,
    temperatura_nozzle: 210,
    temperatura_bed: 60,
    densidad_g_cm3: 1.24,
    activo: true
  },
  {
    id: "c4319b98-de57-48b6-a261-e0e4c142a94b",
    marca: "Arrow",
    tipo: "PETG",
    color: "Negro",
    peso_bobina_g: 1000,
    precio_compra: 80000,
    costo_gramo: 80,
    stock_actual_g: 1000,
    temperatura_nozzle: 235,
    temperatura_bed: 75,
    densidad_g_cm3: 1.27,
    activo: true
  },
  {
    id: "9c338dfc-9f33-4c91-be92-af9e4ae4cd18",
    marca: "Arrow",
    tipo: "PETG",
    color: "Blanco",
    peso_bobina_g: 1000,
    precio_compra: 80000,
    costo_gramo: 80,
    stock_actual_g: 1000,
    temperatura_nozzle: 235,
    temperatura_bed: 75,
    densidad_g_cm3: 1.27,
    activo: true
  }
];

export const INSUMOS_INICIALES: Insumo[] = [
  {
    "id": "ins-1",
    "codigo": 1,
    "nombre": "Pintura acrilica Azul",
    "marca": "Play Art",
    "categoria": "Pintura",
    "presentacion": 60.0,
    "costo_total": 6000.0,
    "costo_unitario": 100.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-2",
    "codigo": 2,
    "nombre": "Argolla Ø 26mm",
    "marca": "Generico",
    "categoria": "Bisuteria",
    "presentacion": 1.0,
    "costo_total": 900.0,
    "costo_unitario": 900.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-3",
    "codigo": 3,
    "nombre": "Pintura acrilica cafe",
    "marca": "Play Art",
    "categoria": "Pintura",
    "presentacion": 60.0,
    "costo_total": 6000.0,
    "costo_unitario": 100.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-4",
    "codigo": 4,
    "nombre": "Alcohol isopropilico",
    "marca": "Generico",
    "categoria": "Quimicos",
    "presentacion": 4000.0,
    "costo_total": 42000.0,
    "costo_unitario": 10.5,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-5",
    "codigo": 5,
    "nombre": "Etanol 96%",
    "marca": "Generico",
    "categoria": "Quimicos",
    "presentacion": 3700.0,
    "costo_total": 38000.0,
    "costo_unitario": 10.27027027,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-6",
    "codigo": 6,
    "nombre": "Primer",
    "marca": "Generico",
    "categoria": "Pintura",
    "presentacion": 250.0,
    "costo_total": 16500.0,
    "costo_unitario": 66.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-7",
    "codigo": 7,
    "nombre": "Caja 10cm x 80cm x 80cm",
    "marca": "Generico",
    "categoria": "Empaque",
    "presentacion": 10.0,
    "costo_total": 18000.0,
    "costo_unitario": 1800.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-8",
    "codigo": 8,
    "nombre": "Caja 9cm x 6cm x 6cm",
    "marca": "Generico",
    "categoria": "Empaque",
    "presentacion": 1.0,
    "costo_total": 2000.0,
    "costo_unitario": 2000.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-9",
    "codigo": 9,
    "nombre": "Tuercas autoblocantes m3 para plastico",
    "marca": "Generico",
    "categoria": "Ferreteria",
    "presentacion": 1.0,
    "costo_total": 350.0,
    "costo_unitario": 350.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-10",
    "codigo": 10,
    "nombre": "Tornillo M3",
    "marca": "Generico",
    "categoria": "Ferreteria",
    "presentacion": 1.0,
    "costo_total": 350.0,
    "costo_unitario": 350.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-11",
    "codigo": 11,
    "nombre": "Iman neodinio 4.064mm diametro x 0.9906mm de espesor",
    "marca": "Generico",
    "categoria": "Ferreteria",
    "presentacion": 200.0,
    "costo_total": 28162.0,
    "costo_unitario": 140.81,
    "enlace_compra": "https://www.amazon.com/peque%C3%B1os-tierras-pulgadas-redondos-manualidades/dp/B0BW971948/ref=sr_1_1_sspa?__mk_es_US=%C3%85M%C3%85%C5%BD%C3%95%C3%91&crid=14ZS884NKD6O4&dib=eyJ2IjoiMSJ9.ASIH-r0W7SX2KsrSmAOBGQjM3veb3dWoxlIq1DbPBjwZp5N4oE0EoIO3rqsRP6TvqOOv7ruuFJRJWYQZ_UEjCe-hyuGdUwfwSzbfhi3Ao3Z2W_XXb9mmQDx1z5roVxjMC-iXLhwzXMXWBtp1vO9UaNndKz87LcqjsF6HJO0JVNPaJLCnDBPpWi1zcPmhtmb6qznqPXfUGDIppqr8z6ot-opW91ScExiKw_fbiqvxMXQ.rywKy9zaf3KPqEy1QHrSuycVuOtdO0BUXyvZIVNHBZ4&dib_tag=se&keywords=imanes%2Bpara%2Bimpresi%C3%B3n%2B3d&qid=1752186026&sprefix=imanes%2Bpara%2Bimpresion%2B3d%2Caps%2C165&sr=8-1-spons&sp_csd=d2lkZ2V0TmFtZT1zcF9hdGY&th=1",
    "descripcion": ""
  },
  {
    "id": "ins-12",
    "codigo": 12,
    "nombre": "Argolla Ø4mm roscada",
    "marca": "Generico",
    "categoria": "Bisuteria",
    "presentacion": 1.0,
    "costo_total": 500.0,
    "costo_unitario": 500.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-13",
    "codigo": 13,
    "nombre": "Velcro redondo",
    "marca": "Generico",
    "categoria": "Ferreteria",
    "presentacion": 1.0,
    "costo_total": 1500.0,
    "costo_unitario": 1500.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-14",
    "codigo": 14,
    "nombre": "Vase adhesiva casco curva",
    "marca": "Generico",
    "categoria": "Ferreteria",
    "presentacion": 1.0,
    "costo_total": 7900.0,
    "costo_unitario": 7900.0,
    "enlace_compra": "https://articulo.mercadolibre.com.co/MCO-451558533-base-adhesiva-3m-gopro-curva-casco-moto-gopro--_JM#origin%3Dshare%26sid%3Dshare",
    "descripcion": ""
  },
  {
    "id": "ins-15",
    "codigo": 15,
    "nombre": "J hook go pro",
    "marca": "Generico",
    "categoria": "Ferreteria",
    "presentacion": 1.0,
    "costo_total": 10000.0,
    "costo_unitario": 10000.0,
    "enlace_compra": "https://articulo.mercadolibre.com.co/MCO-550225906-hebilla-extension-j-hook-gopro-8-_JM#origin%3Dshare%26sid%3Dshare",
    "descripcion": ""
  },
  {
    "id": "ins-16",
    "codigo": 16,
    "nombre": "Tira de velcro 2\" x 4\"",
    "marca": "Generico",
    "categoria": "Ferreteria",
    "presentacion": 1.0,
    "costo_total": 5000.0,
    "costo_unitario": 5000.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-17",
    "codigo": 17,
    "nombre": "Barniz acrilico SPRAY",
    "marca": "PRO SPRAY IT LIKE A PRO",
    "categoria": "Pintura",
    "presentacion": 400.0,
    "costo_total": 46000.0,
    "costo_unitario": 115.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-18",
    "codigo": 18,
    "nombre": "Alfiler Bisuteria",
    "marca": "Generico",
    "categoria": "Bisuteria",
    "presentacion": 100.0,
    "costo_total": 9000.0,
    "costo_unitario": 90.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-19",
    "codigo": 19,
    "nombre": "Pescador Bisuteria",
    "marca": "Generico",
    "categoria": "Bisuteria",
    "presentacion": 200.0,
    "costo_total": 34000.0,
    "costo_unitario": 170.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-20",
    "codigo": 20,
    "nombre": "Cartones Arete Bisuteria",
    "marca": "Generico",
    "categoria": "Bisuteria",
    "presentacion": 40.0,
    "costo_total": 8000.0,
    "costo_unitario": 200.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-21",
    "codigo": 21,
    "nombre": "Bolsa polipropileno 8x12",
    "marca": "Generico",
    "categoria": "Empaque",
    "presentacion": 50.0,
    "costo_total": 4500.0,
    "costo_unitario": 90.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-22",
    "codigo": 22,
    "nombre": "Sticker WJG",
    "marca": "Generico",
    "categoria": "Empaque",
    "presentacion": 200.0,
    "costo_total": 40000.0,
    "costo_unitario": 200.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-23",
    "codigo": 23,
    "nombre": "Pin y Broche",
    "marca": "Generico",
    "categoria": "Bisuteria",
    "presentacion": 100.0,
    "costo_total": 26000.0,
    "costo_unitario": 260.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-24",
    "codigo": 24,
    "nombre": "Primer acrilico Aero create",
    "marca": "Aero create",
    "categoria": "Pintura",
    "presentacion": 30.0,
    "costo_total": 12000.0,
    "costo_unitario": 400.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-25",
    "codigo": 25,
    "nombre": "Barniz acrilico mate",
    "marca": "Generico",
    "categoria": "Pintura",
    "presentacion": 80.0,
    "costo_total": 8500.0,
    "costo_unitario": 106.25,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-26",
    "codigo": 26,
    "nombre": "Tarjetas WJGEEKS",
    "marca": "Generico",
    "categoria": "Empaque",
    "presentacion": 1000.0,
    "costo_total": 83000.0,
    "costo_unitario": 83.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-27",
    "codigo": 27,
    "nombre": "tarjeta Controladora ESP32",
    "marca": "Generico",
    "categoria": "Electronico",
    "presentacion": 1.0,
    "costo_total": 40000.0,
    "costo_unitario": 40000.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-28",
    "codigo": 28,
    "nombre": "Motor paso a paso con Driver",
    "marca": "Generico",
    "categoria": "Electronico",
    "presentacion": 1.0,
    "costo_total": 25000.0,
    "costo_unitario": 25000.0,
    "enlace_compra": "",
    "descripcion": ""
  },
  {
    "id": "ins-29",
    "codigo": 29,
    "nombre": "Lampara para figuras",
    "marca": "Generico",
    "categoria": "Electronico",
    "presentacion": 1.0,
    "costo_total": 13000.0,
    "costo_unitario": 13000.0,
    "enlace_compra": "Kit De Lámpara Led Diy, Luz Brillante Y Eficiente | Cuotas sin interés",
    "descripcion": ""
  },
  {
    "id": "ins-30",
    "codigo": 30,
    "nombre": "Botes de pintura",
    "marca": "Generico",
    "categoria": "Pintura",
    "presentacion": 1.0,
    "costo_total": 130.0,
    "costo_unitario": 130.0,
    "enlace_compra": "100 Tiras De Pintura, 300 Botes Vacíos, 2 Ml, 0.07 Oz | Cuotas sin interés",
    "descripcion": "contiene 300 unidades valor total 39000"
  },
  {
    "id": "ins-31",
    "codigo": 31,
    "nombre": "pinceles",
    "marca": "Generico",
    "categoria": "Pintura",
    "presentacion": 1.0,
    "costo_total": 500.0,
    "costo_unitario": 500.0,
    "enlace_compra": "Set De 30 Pinceles Planos Y Redondos Para Pintura Artística | Cuotas sin interés",
    "descripcion": "SET DE PINCELES PLANOS Y EN PUNTA DE 30 UNIDADES A 15000 EL COMBO COMPLETO"
  },
  {
    "id": "ins-empaque-caja-envio",
    "codigo": 32,
    "nombre": "Caja Cartón Microcorrugado (Envío Seguro)",
    "marca": "Genérico",
    "categoria": "Empaque",
    "presentacion": 1.0,
    "costo_total": 2500.0,
    "costo_unitario": 2500.0,
    "enlace_compra": "",
    "descripcion": "Caja resistente para envíos de figuras 3D"
  },
  {
    "id": "ins-empaque-caja-regalo",
    "codigo": 33,
    "nombre": "Caja Regalo Premium con Ventana Acetato",
    "marca": "WJGeeks",
    "categoria": "Empaque",
    "presentacion": 1.0,
    "costo_total": 4500.0,
    "costo_unitario": 4500.0,
    "enlace_compra": "",
    "descripcion": "Caja de lujo con visualización para coleccionistas"
  },
  {
    "id": "ins-empaque-burbuja",
    "codigo": 34,
    "nombre": "Bolsa Protectora de Burbuja + Sellado",
    "marca": "Genérico",
    "categoria": "Empaque",
    "presentacion": 1.0,
    "costo_total": 800.0,
    "costo_unitario": 800.0,
    "enlace_compra": "",
    "descripcion": "Protección antichoque para piezas frágiles"
  },
  {
    "id": "ins-empaque-tubo",
    "codigo": 35,
    "nombre": "Empaque Tubo Protector para Miniaturas",
    "marca": "Genérico",
    "categoria": "Empaque",
    "presentacion": 1.0,
    "costo_total": 3500.0,
    "costo_unitario": 3500.0,
    "enlace_compra": "",
    "descripcion": "Tubo rígido protector para miniaturas de rol y tabletop"
  },
  {
    "id": "ins-empaque-madera",
    "codigo": 36,
    "nombre": "Caja de Madera Troquelada Especial",
    "marca": "WJGeeks",
    "categoria": "Empaque",
    "presentacion": 1.0,
    "costo_total": 12000.0,
    "costo_unitario": 12000.0,
    "enlace_compra": "",
    "descripcion": "Caja en MDF troquelado con grabado para ediciones limitadas"
  }
];

export const MAQUINAS_INICIALES: Maquina[] = [
  {
    "id": "maq-1",
    "nombre": "Anycubic MONO 4",
    "tipo": "Impresora 3D Resina",
    "tecnologia": "SLA_RESINA",
    "consumo_kwh": 0.05,
    "costo_minuto_energia": 0.695,
    "costo_minuto_repuestos": 5.667,
    "costo_minuto": 6.362,
    "estado": "Disponible",
    "repuestos": [
      {
        "id": "rep-mono4-fep",
        "nombre": "Film FEP / Release Film",
        "costo_compra": 75000,
        "vida_util_horas": 300,
        "costo_hora": 250,
        "costo_minuto": 4.167,
        "activo": true
      },
      {
        "id": "rep-mono4-lcd",
        "nombre": "Pantalla LCD 4K Monocromática",
        "costo_compra": 180000,
        "vida_util_horas": 2000,
        "costo_hora": 90,
        "costo_minuto": 1.5,
        "activo": true
      }
    ]
  },
  {
    "id": "maq-6",
    "nombre": "Anycubic Photon Mono X 6Ks",
    "tipo": "Impresora 3D Resina",
    "tecnologia": "SLA_RESINA",
    "consumo_kwh": 0.06,
    "costo_minuto_energia": 0.834,
    "costo_minuto_repuestos": 6.556,
    "costo_minuto": 7.39,
    "estado": "Disponible",
    "repuestos": [
      {
        "id": "rep-mono6k-fep",
        "nombre": "Film FEP Gran Formato",
        "costo_compra": 85000,
        "vida_util_horas": 300,
        "costo_hora": 283.33,
        "costo_minuto": 4.722,
        "activo": true
      },
      {
        "id": "rep-mono6k-lcd",
        "nombre": "Pantalla LCD 6Ks 9.1 pulgadas",
        "costo_compra": 220000,
        "vida_util_horas": 2000,
        "costo_hora": 110,
        "costo_minuto": 1.833,
        "activo": true
      }
    ]
  },
  {
    "id": "maq-bambu",
    "nombre": "Bambulab P1S / P2S",
    "tipo": "Impresora 3D Filamento (FDM)",
    "tecnologia": "FDM_FILAMENTO",
    "consumo_kwh": 0.13,
    "costo_minuto_energia": 1.807,
    "costo_minuto_repuestos": 1.917,
    "costo_minuto": 3.724,
    "estado": "Disponible",
    "repuestos": [
      {
        "id": "rep-bambu-nozzle",
        "nombre": "Hotend & Boquilla Endurecida 0.4mm",
        "costo_compra": 45000,
        "vida_util_horas": 600,
        "costo_hora": 75,
        "costo_minuto": 1.25,
        "activo": true
      },
      {
        "id": "rep-bambu-bed",
        "nombre": "Placa Texturada PEI & Lubricación",
        "costo_compra": 40000,
        "vida_util_horas": 1000,
        "costo_hora": 40,
        "costo_minuto": 0.667,
        "activo": true
      }
    ]
  },
  {
    "id": "maq-4",
    "nombre": "Anycubic Kobra 2 Neo",
    "tipo": "Impresora 3D Filamento (FDM)",
    "tecnologia": "FDM_FILAMENTO",
    "consumo_kwh": 0.15,
    "costo_minuto_energia": 2.085,
    "costo_minuto_repuestos": 1.333,
    "costo_minuto": 3.418,
    "estado": "Disponible",
    "repuestos": [
      {
        "id": "rep-kobra-nozzle",
        "nombre": "Boquilla Latón 0.4mm",
        "costo_compra": 25000,
        "vida_util_horas": 500,
        "costo_hora": 50,
        "costo_minuto": 0.833,
        "activo": true
      },
      {
        "id": "rep-kobra-pei",
        "nombre": "Cama Magnética & Grasa Ejes",
        "costo_compra": 30000,
        "vida_util_horas": 1000,
        "costo_hora": 30,
        "costo_minuto": 0.5,
        "activo": true
      }
    ]
  },
  {
    "id": "maq-2",
    "nombre": "Anycubic Wash y cure 3",
    "tipo": "Estación de Curado",
    "consumo_kwh": 0.048,
    "costo_minuto_energia": 0.667,
    "costo_minuto_repuestos": 0,
    "costo_minuto": 0.667,
    "estado": "Disponible",
    "repuestos": []
  },
  {
    "id": "maq-3",
    "nombre": "Compresor Paasche S220R",
    "tipo": "Aerógrafo / Pintura",
    "consumo_kwh": 0.15,
    "costo_minuto_energia": 2.085,
    "costo_minuto_repuestos": 0,
    "costo_minuto": 2.085,
    "estado": "Disponible",
    "repuestos": []
  },
  {
    "id": "maq-5",
    "nombre": "Dremel 4000 / Pulidora",
    "tipo": "Herramienta Eléctrica",
    "consumo_kwh": 0.13,
    "costo_minuto_energia": 1.807,
    "costo_minuto_repuestos": 0,
    "costo_minuto": 1.807,
    "estado": "Disponible",
    "repuestos": []
  }
];

export const PERSONAL_INICIAL: Personal[] = [
  {
    "id": "per-1",
    "rol": "Desarrollador",
    "costo_hora": 10000,
    "costo_minuto": 166.67
  },
  {
    "id": "per-2",
    "rol": "Comercial",
    "costo_hora": 10000,
    "costo_minuto": 166.67
  },
  {
    "id": "per-3",
    "rol": "Pintor",
    "costo_hora": 10000,
    "costo_minuto": 166.67
  }
];

export const CLIENTES_INICIALES: Cliente[] = [
  {
    "id": "cli-1",
    "codigo": 1,
    "nombre": "Juan David Guzman Orjuela",
    "nit_cc": "1.032473891E9",
    "telefono": "3217273025",
    "correo": "davidguz0812@gmail.com"
  },
  {
    "id": "cli-2",
    "codigo": 2,
    "nombre": "German Eduardo Reyes Vasquez",
    "nit_cc": "1.018480904E9",
    "telefono": "3503443140",
    "correo": "german.951026@gmail.com"
  },
  {
    "id": "cli-3",
    "codigo": 3,
    "nombre": "Wendy Samanta Castro Salgado",
    "nit_cc": "1.033796709E9",
    "telefono": "3204814702",
    "correo": "Wendysami97gmail.com"
  },
  {
    "id": "cli-4",
    "codigo": 4,
    "nombre": "Fernando Gutierrez",
    "nit_cc": "",
    "telefono": "3014136522",
    "correo": ""
  },
  {
    "id": "cli-5",
    "codigo": 5,
    "nombre": "Harold Ibarra",
    "nit_cc": "1.077033878E9",
    "telefono": "3054600613",
    "correo": "haroldib70@gmail.com"
  },
  {
    "id": "cli-6",
    "codigo": 6,
    "nombre": "Nicolas Suarez Valbuena",
    "nit_cc": "1.03246471E9",
    "telefono": "3105704614",
    "correo": "nicolasbcd2@gmail.com"
  },
  {
    "id": "cli-7",
    "codigo": 7,
    "nombre": "Sebastián Rey",
    "nit_cc": "1.02236618E9",
    "telefono": "3166249515",
    "correo": "Tkfdron@gmail.com"
  },
  {
    "id": "cli-8",
    "codigo": 8,
    "nombre": "Andres Molano",
    "nit_cc": "1.070921033E9",
    "telefono": "3208433860",
    "correo": "afmolano.psy@gmail.com"
  },
  {
    "id": "cli-9",
    "codigo": 9,
    "nombre": "Vanesa Amaya",
    "nit_cc": "1.014240456E9",
    "telefono": "3138624998",
    "correo": "vaneamaya93@gmail.com"
  },
  {
    "id": "cli-10",
    "codigo": 10,
    "nombre": "Juan Pablo Alvira",
    "nit_cc": "1.083880877E9",
    "telefono": "3114925363",
    "correo": "elmichudeyuno@gmail.com"
  },
  {
    "id": "cli-11",
    "codigo": 11,
    "nombre": "Snehider Bejarano",
    "nit_cc": "1.0136018E7",
    "telefono": "3046474970",
    "correo": "snehider1214@gmail.com"
  },
  {
    "id": "cli-12",
    "codigo": 12,
    "nombre": "Felipe Tamayo Beltrán",
    "nit_cc": "1.019418383E9",
    "telefono": "3057152903",
    "correo": "felipetamayo031@gmail.com"
  },
  {
    "id": "cli-13",
    "codigo": 13,
    "nombre": "lizeth viviana castro salgado",
    "nit_cc": "1.033740166E9",
    "telefono": "304 2113751",
    "correo": "lizth1291@gmail.com"
  },
  {
    "id": "cli-14",
    "codigo": 14,
    "nombre": "Sebastian Torres",
    "nit_cc": "",
    "telefono": "3208569175",
    "correo": "sebastianpkforlige@gmail.com"
  },
  {
    "id": "cli-15",
    "codigo": 15,
    "nombre": "Alejandro",
    "nit_cc": "",
    "telefono": "3157354626",
    "correo": ""
  },
  {
    "id": "cli-16",
    "codigo": 16,
    "nombre": "María Paula Mejia",
    "nit_cc": "1.014198116E9",
    "telefono": "3002885090",
    "correo": "mariapmejia.b@gmail.com"
  },
  {
    "id": "cli-17",
    "codigo": 17,
    "nombre": "Olga ledesma",
    "nit_cc": "",
    "telefono": "3125319667",
    "correo": ""
  },
  {
    "id": "cli-18",
    "codigo": 18,
    "nombre": "brayan Camacho",
    "nit_cc": "",
    "telefono": "",
    "correo": ""
  },
  {
    "id": "cli-19",
    "codigo": 19,
    "nombre": "Cristian Telles",
    "nit_cc": "",
    "telefono": "3023427084",
    "correo": ""
  },
  {
    "id": "cli-20",
    "codigo": 20,
    "nombre": "Joseph Rubiano",
    "nit_cc": "1.075320322E9",
    "telefono": "3023542051",
    "correo": "toterubiano@gmail.com"
  },
  {
    "id": "cli-21",
    "codigo": 21,
    "nombre": "Glori",
    "nit_cc": "",
    "telefono": "",
    "correo": ""
  },
  {
    "id": "cli-22",
    "codigo": 22,
    "nombre": "Willmer Castro",
    "nit_cc": "",
    "telefono": "",
    "correo": ""
  },
  {
    "id": "cli-23",
    "codigo": 23,
    "nombre": "Anderson",
    "nit_cc": "",
    "telefono": "3008886288",
    "correo": ""
  },
  {
    "id": "cli-24",
    "codigo": 24,
    "nombre": "Karen Gómez",
    "nit_cc": "",
    "telefono": "",
    "correo": ""
  },
  {
    "id": "cli-25",
    "codigo": 25,
    "nombre": "Jarol (Incolmat)",
    "nit_cc": "",
    "telefono": "3108561350",
    "correo": ""
  },
  {
    "id": "cli-26",
    "codigo": 26,
    "nombre": "Maria Teresa Garcia",
    "nit_cc": "5.2701382E7",
    "telefono": "3102022141",
    "correo": "gammatere@yahoo.com"
  },
  {
    "id": "cli-27",
    "codigo": 27,
    "nombre": "Cristina Sierra",
    "nit_cc": "",
    "telefono": "3212483144",
    "correo": "cristina.sierra@electroequipos.com"
  },
  {
    "id": "cli-28",
    "codigo": 28,
    "nombre": "Dayerly Perez",
    "nit_cc": "",
    "telefono": "3123747745",
    "correo": ""
  },
  {
    "id": "cli-29",
    "codigo": 29,
    "nombre": "Sebastian Aran",
    "nit_cc": "",
    "telefono": "",
    "correo": ""
  },
  {
    "id": "cli-30",
    "codigo": 30,
    "nombre": "J.B Trader institucional",
    "nit_cc": "",
    "telefono": "",
    "correo": ""
  },
  {
    "id": "cli-31",
    "codigo": 31,
    "nombre": "angela bernal",
    "nit_cc": "",
    "telefono": "",
    "correo": ""
  }
];

export const CONFIGURACION_INICIAL: ConfiguracionTaller = {
  "tarifa_kwh": 834.0,
  "margen_merma_resina": 1.4,
  "margen_merma_fdm": 5.0,
  "telefono_contacto": "3202796115",
  "telefono_contacto2": "3217273025",
  "correo": "wjgeeks3d@gmail.com",
  "instagram": "@WJGEEKS3D",
  "nequi": "3202796115",
  "bre_b": "0090778625",
  "daviplata": "3217273025",
  "bancolombia": "Ahorros 245-000123-98",
  "titular_cuenta": "WJGEEKS 3D PRO",
  "tasa_fallo_sla_pct": 10,
  "tasa_fallo_fdm_pct": 5,
  "gastos_fijos_mensuales": 0,
  "horas_facturables_mes": 160,
  "consumibles_sla_por_impresion": 1500,
  "precio_minimo_trabajo": 15000,
  "comision_pasarela_default_pct": 0,
  "modo_margen_default": "margen_bruto",
  "piso_margen_alerta_pct": 20
};

export const TARIFARIO_CATEGORIAS_INICIALES: TarifarioCategoria[] = [
  {
    id: 'cat-figuras-personalizadas',
    slug: 'figuras_personalizadas',
    nombre: 'Figuras Personalizadas',
    descripcion: 'Figuras y miniaturas coleccionables impresas en resina UV 8K por altura.',
    icono: 'sparkles',
    color_accent: '#38bdf8',
    usa_matriz_cm: true,
    cm_min: 1,
    cm_max: 20,
    usa_receta_insumos: false,
    orden: 1,
    activo: true
  },
  {
    id: 'cat-kits-pintura',
    slug: 'kits_pintura',
    nombre: 'Kits de Pintura',
    descripcion: 'Kit creativo completo: figura + 5 pinturas (2ml c/u) + 2 pinceles + caja de presentación.',
    icono: 'palette',
    color_accent: '#a855f7',
    usa_matriz_cm: true,
    cm_min: 1,
    cm_max: 20,
    usa_receta_insumos: true,
    orden: 2,
    activo: true
  },
  {
    id: 'cat-otros',
    slug: 'otros',
    nombre: 'Otros',
    descripcion: 'Accesorios, llaveros, piezas especiales y tarifas adicionales por medida o precio libre.',
    icono: 'layers',
    color_accent: '#f59e0b',
    usa_matriz_cm: true,
    cm_min: 1,
    cm_max: 20,
    usa_receta_insumos: false,
    orden: 3,
    activo: true
  }
];

export const TARIFAS_TAMANOS_INICIALES: TarifaTamano[] = [
  { id: 'tt-5', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 5 cm', variante: 'personalizada', altura_cm: 5, precio_sugerido: 50000, descripcion: 'Figura pequeña / Miniatura estándar (5 cm)', tiempo_estimado: '(3) Días hábiles', orden: 5, activo: true },
  { id: 'tt-6', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 6 cm', variante: 'personalizada', altura_cm: 6, precio_sugerido: 60000, descripcion: 'Figura coleccionable estándar (6 cm)', tiempo_estimado: '(3) Días hábiles', orden: 6, activo: true },
  { id: 'tt-7', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 7 cm', variante: 'personalizada', altura_cm: 7, precio_sugerido: 70000, descripcion: 'Figura de colección mediana (7 cm)', tiempo_estimado: '(3) Días hábiles', orden: 7, activo: true },
  { id: 'tt-8', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 8 cm', variante: 'personalizada', altura_cm: 8, precio_sugerido: 80000, descripcion: 'Figura de colección mediana-alta (8 cm)', tiempo_estimado: '(3) Días hábiles', orden: 8, activo: true },
  { id: 'tt-9', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 9 cm', variante: 'personalizada', altura_cm: 9, precio_sugerido: 90000, descripcion: 'Estatua / Figura detallada (9 cm)', tiempo_estimado: '(5) Días hábiles', orden: 9, activo: true },
  { id: 'tt-10', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 10 cm', variante: 'personalizada', altura_cm: 10, precio_sugerido: 100000, descripcion: 'Estatua / Figura detallada (10 cm)', tiempo_estimado: '(5) Días hábiles', orden: 10, activo: true },
  { id: 'tt-11', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 11 cm', variante: 'personalizada', altura_cm: 11, precio_sugerido: 110000, descripcion: 'Estatua gran escala (11 cm)', tiempo_estimado: '(7) Días hábiles', orden: 11, activo: true },
  { id: 'tt-12', categoria_id: 'cat-figuras-personalizadas', categoria_slug: 'figuras_personalizadas', nombre: 'Figura Personalizada 12 cm', variante: 'personalizada', altura_cm: 12, precio_sugerido: 120000, descripcion: 'Estatua gran escala (12 cm)', tiempo_estimado: '(7) Días hábiles', orden: 12, activo: true },
  {
    id: 'tt-kit-5-pers',
    categoria_id: 'cat-kits-pintura',
    categoria_slug: 'kits_pintura',
    nombre: 'Kit de Pintura Personalizada (5 cm)',
    variante: 'personalizada',
    altura_cm: 5,
    precio_sugerido: 45000,
    descripcion: 'Figura personalizada de 5 cm lista para pintar + kit completo',
    incluye_resumen: 'Figura 5 cm + 5 pinturas (2ml c/u) + 2 pinceles + caja',
    tiempo_estimado: '(3) Días hábiles',
    orden: 5,
    activo: true,
    receta_insumos: [
      { id: 'rec-kit5p-pint', tarifa_id: 'tt-kit-5-pers', insumo_nombre: 'Pintura acrílica (5 colores x 2 ml)', cantidad: 10, unidad: 'ml', notas: '5 pinturas x 2ml' },
      { id: 'rec-kit5p-botes', tarifa_id: 'tt-kit-5-pers', insumo_nombre: 'Botes de pintura (2 ml)', cantidad: 5, unidad: 'und', notas: '5 botes dosificadores 2ml' },
      { id: 'rec-kit5p-pincel', tarifa_id: 'tt-kit-5-pers', insumo_nombre: 'Pinceles', cantidad: 2, unidad: 'und', notas: '2 pinceles para detalle y base' },
      { id: 'rec-kit5p-caja', tarifa_id: 'tt-kit-5-pers', insumo_nombre: 'Caja de presentación', cantidad: 1, unidad: 'und', notas: 'Caja empaque kit' }
    ]
  },
  {
    id: 'tt-kit-5-cat',
    categoria_id: 'cat-kits-pintura',
    categoria_slug: 'kits_pintura',
    nombre: 'Kit de Pintura Catálogo (5 cm)',
    variante: 'catalogo',
    altura_cm: 5,
    precio_sugerido: 40000,
    descripcion: 'Figura de catálogo de 5 cm lista para pintar + kit completo',
    incluye_resumen: 'Figura 5 cm + 5 pinturas (2ml c/u) + 2 pinceles + caja',
    tiempo_estimado: '(2) Días hábiles',
    orden: 6,
    activo: true,
    receta_insumos: [
      { id: 'rec-kit5c-pint', tarifa_id: 'tt-kit-5-cat', insumo_nombre: 'Pintura acrílica (5 colores x 2 ml)', cantidad: 10, unidad: 'ml', notas: '5 pinturas x 2ml' },
      { id: 'rec-kit5c-botes', tarifa_id: 'tt-kit-5-cat', insumo_nombre: 'Botes de pintura (2 ml)', cantidad: 5, unidad: 'und', notas: '5 botes dosificadores 2ml' },
      { id: 'rec-kit5c-pincel', tarifa_id: 'tt-kit-5-cat', insumo_nombre: 'Pinceles', cantidad: 2, unidad: 'und', notas: '2 pinceles para detalle y base' },
      { id: 'rec-kit5c-caja', tarifa_id: 'tt-kit-5-cat', insumo_nombre: 'Caja de presentación', cantidad: 1, unidad: 'und', notas: 'Caja empaque kit' }
    ]
  }
];

export const PRODUCTOS_STOCK_INICIALES: ProductoStock[] = [
  {
    id: 'prod-1',
    codigo: 26,
    nombre: 'Figura Tanjiro Chibi',
    categoria: 'Figuras & Miniaturas',
    precio_unitario: 40000,
    stock_actual: 1,
    descripcion: 'Figura coleccionable en resina UV de alta definición, pintada y curada',
    dimensiones: '7 cm de alto',
    material: 'Resina UV Alta Definición',
    imagen_url: ''
  },
  {
    id: 'prod-2',
    codigo: 27,
    nombre: 'Figura Nezuko Chibi',
    categoria: 'Figuras & Miniaturas',
    precio_unitario: 40000,
    stock_actual: 1,
    descripcion: 'Figura coleccionable en resina UV con base temática',
    dimensiones: '7 cm de alto',
    material: 'Resina UV Alta Definición',
    imagen_url: ''
  },
  {
    id: 'prod-3',
    codigo: 28,
    nombre: 'Figura Inosuke Chibi',
    categoria: 'Figuras & Miniaturas',
    precio_unitario: 40000,
    stock_actual: 1,
    descripcion: 'Figura detallada con máscara de jabalí y espadas duales',
    dimensiones: '7 cm de alto',
    material: 'Resina UV Alta Definición',
    imagen_url: ''
  },
  {
    id: 'prod-4',
    codigo: 29,
    nombre: 'Figura Zenitsu Chibi',
    categoria: 'Figuras & Miniaturas',
    precio_unitario: 40000,
    stock_actual: 1,
    descripcion: 'Figura en pose característica con efectos de rayo',
    dimensiones: '7 cm de alto',
    material: 'Resina UV Alta Definición',
    imagen_url: ''
  },
  {
    id: 'prod-5',
    codigo: 30,
    nombre: 'Figura Rengoku Chibi',
    categoria: 'Figuras & Miniaturas',
    precio_unitario: 40000,
    stock_actual: 1,
    descripcion: 'Pilar de la Llama, figura de colección con capa y base',
    dimensiones: '7 cm de alto',
    material: 'Resina UV Alta Definición',
    imagen_url: ''
  },
  {
    id: 'prod-6',
    codigo: 31,
    nombre: 'Diorama Inosuke Casa',
    categoria: 'Figuras & Miniaturas',
    precio_unitario: 200000,
    stock_actual: 1,
    descripcion: 'Escena completa con casa tradicional, base de madera y figura detallada',
    dimensiones: '15 x 12 x 14 cm',
    material: 'Resina UV + Pintura Artística',
    imagen_url: ''
  },
  {
    id: 'prod-7',
    codigo: 9,
    nombre: 'Collar León',
    categoria: 'Joyería & Accesorios',
    precio_unitario: 30000,
    stock_actual: 1,
    descripcion: 'Dije de cabeza de león geométrica en resina con cordón ajustable',
    dimensiones: '3.5 x 3.0 cm',
    material: 'Resina UV + Cordón',
    imagen_url: ''
  },
  {
    id: 'prod-8',
    codigo: 10,
    nombre: 'Collar Loro',
    categoria: 'Joyería & Accesorios',
    precio_unitario: 30000,
    stock_actual: 2,
    descripcion: 'Dije de loro tropical en resina UV con acabado pulido',
    dimensiones: '4.0 x 2.5 cm',
    material: 'Resina UV + Cordón',
    imagen_url: ''
  },
  {
    id: 'prod-9',
    codigo: 11,
    nombre: 'Collar Lobo',
    categoria: 'Joyería & Accesorios',
    precio_unitario: 30000,
    stock_actual: 2,
    descripcion: 'Collar lobo aullando con detalles de pelaje y luna',
    dimensiones: '3.8 x 3.2 cm',
    material: 'Resina UV + Cordón',
    imagen_url: ''
  },
  {
    id: 'prod-10',
    codigo: 12,
    nombre: 'Collar Jaguar',
    categoria: 'Joyería & Accesorios',
    precio_unitario: 30000,
    stock_actual: 2,
    descripcion: 'Dije de felino silvestre con manchas y ojos detallados',
    dimensiones: '3.5 x 3.0 cm',
    material: 'Resina UV + Cordón',
    imagen_url: ''
  },
  {
    id: 'prod-11',
    codigo: 16,
    nombre: 'Collar Lechuza',
    categoria: 'Joyería & Accesorios',
    precio_unitario: 30000,
    stock_actual: 2,
    descripcion: 'Dije de lechuza nocturna con plumas en alto relieve',
    dimensiones: '3.5 x 2.8 cm',
    material: 'Resina UV + Cordón',
    imagen_url: ''
  },
  {
    id: 'prod-12',
    codigo: 37,
    nombre: 'Llavero Gengar',
    categoria: 'Llaveros & Aretes',
    precio_unitario: 40000,
    stock_actual: 1,
    descripcion: 'Llavero de Gengar sonriente con argolla metálica reforzada',
    dimensiones: '4.5 cm de alto',
    material: 'Resina UV + Herraje Metálico',
    imagen_url: ''
  },
  {
    id: 'prod-13',
    codigo: 36,
    nombre: 'Llavero Tigre',
    categoria: 'Llaveros & Aretes',
    precio_unitario: 23000,
    stock_actual: 1,
    descripcion: 'Llavero con relieve de tigre y cadena níquel',
    dimensiones: '4.0 cm',
    material: 'Resina UV + Herraje',
    imagen_url: ''
  },
  {
    id: 'prod-14',
    codigo: 21,
    nombre: 'Aretes Gengar',
    categoria: 'Llaveros & Aretes',
    precio_unitario: 25000,
    stock_actual: 1,
    descripcion: 'Par de aretes miniatura con ganchos antialérgicos',
    dimensiones: '2.0 cm cada uno',
    material: 'Resina UV + Gancho Acero',
    imagen_url: ''
  },
  {
    id: 'prod-15',
    codigo: 22,
    nombre: 'Aretes Togepi',
    categoria: 'Llaveros & Aretes',
    precio_unitario: 25000,
    stock_actual: 1,
    descripcion: 'Par de aretes Togepi con cascarón decorado',
    dimensiones: '2.0 cm cada uno',
    material: 'Resina UV + Gancho Acero',
    imagen_url: ''
  },
  {
    id: 'prod-16',
    codigo: 35,
    nombre: 'Placa Empresarial Personalizada (15x8.5 cm)',
    categoria: 'Personalizados',
    precio_unitario: 151000,
    stock_actual: 1,
    descripcion: 'Placa conmemorativa con figura de oso y toro para escritorio',
    dimensiones: '15 x 8.5 x 10 cm',
    material: 'Resina UV + Base Sólida',
    imagen_url: ''
  }
];

