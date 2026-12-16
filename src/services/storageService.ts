import {
  Resina,
  Insumo,
  Maquina,
  Personal,
  Cliente,
  Proveedor,
  ConfiguracionTaller,
  Cotizacion,
  OrdenTrabajo,
  CuentaCobro,
  TarifaTamano,
  TarifarioCategoria,
  ProductoStock,
  VentaExpress,
  TareaEquipo,
  SolicitudInsumo,
  HerramientaLink,
  PiezaCotizada,
  Filamento,
  RegistroProduccionInterna,
  ConsumoRealProduccion,
  ItemBacklogEmpresa,
  CalendarEvent,
  GoogleCalendarAlertSettings,
  PlantillaMensaje,
  BiSavedChart,
  CuponDescuento
} from '../types';
import { mergeTemplatesWithDefaults } from '../features/messagingTemplates/utils/templateEngine';
import {
  RESINAS_INICIALES,
  FILAMENTOS_INICIALES,
  INSUMOS_INICIALES,
  MAQUINAS_INICIALES,
  PERSONAL_INICIAL,
  CLIENTES_INICIALES,
  CONFIGURACION_INICIAL,
  TARIFARIO_CATEGORIAS_INICIALES,
  TARIFAS_TAMANOS_INICIALES,
  PRODUCTOS_STOCK_INICIALES
} from '../data/initialData';
import { COTIZACIONES_INICIALES } from '../data/initialCotizaciones';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const PROVEEDORES_INICIALES: Proveedor[] = [
  { id: '48cd4c70-c971-4113-9f07-c742095b67c1', nombre: 'Anycubic Oficial Colombia', contacto: 'Soporte Ventas', telefono: '3150001122', rubro: 'Resinas y Maquinaria 3D', enlace_web: 'https://anycubic.com' },
  { id: 'f9cf9508-d302-4e2e-a86b-629bcca67d21', nombre: 'Play Art Pinturas', contacto: 'Distribución', telefono: '3203334455', rubro: 'Pinturas Acrílicas y Primers', enlace_web: 'https://playart.com.co' },
  { id: '222e19eb-4f94-47f2-8581-45fc7a309e9f', nombre: 'Químicos Andina', contacto: 'Ventas Granel', telefono: '3109998877', rubro: 'Alcohol Isopropílico y Etanol 96%', enlace_web: 'https://quimicosandina.com' },
  { id: '20492875-f514-4601-a123-67e8abdb05da', nombre: 'Ferretería & Imanes Tech', contacto: 'Despachos', telefono: '3124445566', rubro: 'Tornillería M3, Imanes Neodimio y Herrajes' },
  { id: 'ab077710-d41e-4070-9252-c721613189f0', nombre: 'Arrow 3D Colombia', contacto: 'Ventas Filamentos & Resinas', telefono: '+57 300 1234567', rubro: 'Filamentos PLA/PETG y Resinas Nacionales', enlace_web: 'https://arrow3d.com.co' },
  { id: '6d22c84f-244f-4951-a4b1-e0772d3bfddb', nombre: 'Make3D Colombia / eSun', contacto: 'Asesoría Técnica y Ventas', telefono: '+57 318 7654321', rubro: 'Filamentos eSun PLA+/PETG/TPU y Repuestos', enlace_web: 'https://make3d.co' },
  { id: '5d7f1709-6c2f-4b62-8d34-975799427fd9', nombre: 'Creativa 3D / Polymaker', contacto: 'Distribuidor Oficial', telefono: '+57 311 9876543', rubro: 'Filamentos Técnicos PolyLite/PolyTerra y Resinas UV', enlace_web: 'https://creativa3d.co' },
  { id: '36301bf8-162c-4ae5-83ca-f8b78fa2cc2c', nombre: 'Amazon Business / Global Store', contacto: 'Importaciones Rápidas', telefono: 'N/A', rubro: 'Electrónica, Motores NEMA, Hotends y Herrajes', enlace_web: 'https://amazon.com' }
];

const STORAGE_KEYS = {
  RESINAS: 'wjg_resinas',
  FILAMENTOS: 'wjg_filamentos',
  PRODUCCION_INTERNA: 'wjg_produccion_interna',
  INSUMOS: 'wjg_insumos',
  MAQUINAS: 'wjg_maquinas',
  PERSONAL: 'wjg_personal',
  CLIENTES: 'wjg_clientes',
  PROVEEDORES: 'wjg_proveedores',
  CONFIG: 'wjg_configuracion',
  COTIZACIONES: 'wjg_cotizaciones',
  ORDENES: 'wjg_ordenes_trabajo',
  CUENTAS: 'wjg_cuentas_cobro',
  TARIFARIO_CATEGORIAS: 'wjg_tarifario_categorias',
  TARIFAS_TAMANOS: 'wjg_tarifas_tamanos',
  PRODUCTOS_STOCK: 'wjg_productos_stock',
  VENTAS_EXPRESS: 'wjg_ventas_express',
  TAREAS: 'wjg_tareas_equipo',
  SOLICITUDES_INSUMOS: 'wjg_solicitudes_insumos',
  HERRAMIENTAS: 'wjg_herramientas_links',
  GOOGLE_SHEETS_CONFIG: 'wjg_google_sheets_config',
  DRAFT_PIECES: 'wjg_draft_pieces',
  DRAFT_BUILDER_META: 'wjg_draft_builder_meta',
  EDITING_COTIZACION: 'wjg_editing_cotizacion',
  RECENT_MUTATIONS: 'wjg_recent_mutations',
  BACKLOG_EMPRESA: 'wjg_company_backlog',
  CONSUMOS_REALES: 'wjg_consumos_reales_produccion',
  CALENDAR_EVENTS: 'wjg_calendar_events',
  GOOGLE_CALENDAR_SETTINGS: 'wjg_google_calendar_settings',
  PLANTILLAS_MENSAJES: 'wjg_plantillas_mensajes',
  BI_SAVED_CHARTS: 'wjg_bi_saved_charts',
  CUPONES_DESCUENTO: 'wjg_cupones_descuento'
};

export const BACKLOG_EMPRESA_INICIAL: ItemBacklogEmpresa[] = [
  {
    id: 'bl-validacion-descuentos-inventario',
    titulo: 'Validación Integral de Descuento Automático de Inventario (POS, Resinas, Filamentos e Insumos)',
    modulo: 'Inventario & Bodega',
    prioridad: 'alta',
    estado: 'en_validacion',
    descripcion: 'Por definición operativa actual se pausó el descuento automático por defecto en POS Express hasta validar con el equipo las reglas exactas de consumo de stock físico, gramos de resina/filamento e insumos decimales sin descuadres.',
    autor: 'Germán / Equipo',
    fecha_creacion: '2026-11-19'
  },
  {
    id: 'bl-whatsapp-sesion-persistente',
    titulo: 'Persistencia Remota de Sesión WhatsApp Gateway (Auth en Supabase / Disco Persistente Render)',
    modulo: 'Mensajería WhatsApp',
    prioridad: 'alta',
    estado: 'pendiente',
    descripcion: 'Evitar pérdida de vinculación QR cuando el contenedor gratuito de Render se reinicia, guardando/restaurando las credenciales Baileys o migrando a servidor con disco persistente / Meta Cloud API.',
    autor: 'Equipo WJGEEKS',
    fecha_creacion: '2026-11-19'
  },
  {
    id: 'bl-pasarela-pagos-wompi',
    titulo: 'Integración de Pasarela de Pagos Automática (Wompi / Bold / PSE)',
    modulo: 'Finanzas & Cobros',
    prioridad: 'media',
    estado: 'pendiente',
    descripcion: 'Generar links de pago automáticos por WhatsApp y en el portal de cliente para conciliar abonos sin validación manual de comprobantes.',
    autor: 'Equipo WJGEEKS',
    fecha_creacion: '2026-11-19'
  },
  {
    id: 'bl-guias-envios-nacionales',
    titulo: 'Módulo de Envíos Nacionales, Guías de Mensajería y Rótulos Frágil',
    modulo: 'Taller & Despachos',
    prioridad: 'media',
    estado: 'pendiente',
    descripcion: 'Registrar transportadora (Interrapidísimo, Envía, Servientrega), número de guía, seguimiento y generación de rótulo de empaque para figuras coleccionables.',
    autor: 'Equipo WJGEEKS',
    fecha_creacion: '2026-11-19'
  },
  {
    id: 'bl-horometro-fep-lcd',
    titulo: 'Horómetro de Impresoras SLA/FDM y Alerta de Vida Útil FEP / LCD / Boquillas',
    modulo: 'Maquinaria & Mantenimiento',
    prioridad: 'baja',
    estado: 'pendiente',
    descripcion: 'Acumular horas de impresión por máquina desde las OTs para alertar preventivamente antes de desgaste de FEP o pantalla LCD.',
    autor: 'Juan',
    fecha_creacion: '2026-11-19'
  }
];

const TAREAS_INICIALES: TareaEquipo[] = [
  {
    id: 'task-1',
    titulo: 'Revisión y lubricación de eje Z en Anycubic Photon',
    descripcion: 'Aplicar grasa de teflón en el husillo para evitar banding en capas de 0.03mm',
    asignado_a: 'Juan',
    tipo: 'periodica',
    frecuencia: 'semanal',
    prioridad: 'alta',
    completada: false,
    fecha_creacion: new Date().toISOString().slice(0, 10)
  },
  {
    id: 'task-2',
    titulo: 'Filtrado y limpieza de tina de resina UV',
    descripcion: 'Filtrar resina con embudo de 190 micras para retirar microfragmentos curados en el film FEP',
    asignado_a: 'Juan',
    tipo: 'periodica',
    frecuencia: 'diaria',
    prioridad: 'media',
    completada: false,
    fecha_creacion: new Date().toISOString().slice(0, 10)
  },
  {
    id: 'task-3',
    titulo: 'Conciliación de abonos Nequi, Daviplata y Bancolombia',
    descripcion: 'Verificar comprobantes de anticipos y cuentas por cobrar de la semana',
    asignado_a: 'Wendy',
    tipo: 'periodica',
    frecuencia: 'semanal',
    prioridad: 'alta',
    completada: false,
    fecha_creacion: new Date().toISOString().slice(0, 10)
  },
  {
    id: 'task-4',
    titulo: 'Modelado y optimización de mallas STL con drenaje de 3mm',
    descripcion: 'Verificar ahuecado y orientación de soportes para figuras personalizadas',
    asignado_a: 'Germán',
    tipo: 'puntual',
    prioridad: 'alta',
    completada: false,
    fecha_creacion: new Date().toISOString().slice(0, 10)
  }
];

export const HERRAMIENTAS_INICIALES: HerramientaLink[] = [
  {
    id: 'tool-hunyuan',
    nombre: '腾讯混元3D (Tencent Hunyuan 3D)',
    url: 'https://3d.hunyuan.tencent.com/studio/creation/geo',
    categoria: 'ia_3d',
    descripcion: 'Generador y modelador 3D con Inteligencia Artificial de Tencent para mallas de alta precisión.',
    etiqueta: 'IA Oficial',
    esFrecuente: true,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-tripo',
    nombre: 'Tripo 3D',
    url: 'https://www.tripo3d.ai/',
    categoria: 'ia_3d',
    descripcion: 'Generación instantánea de modelos 3D y geometrías en segundos desde texto o imagen.',
    etiqueta: 'Generador IA',
    esFrecuente: true,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-rodin',
    nombre: 'Rodin Gen-2 (Deemos)',
    url: 'https://hyperhuman.deemos.com/rodin',
    categoria: 'ia_3d',
    descripcion: 'Escultura digital con IA para personajes, bustos y figuras de colección con hiperdetalle.',
    etiqueta: 'Escultura IA',
    esFrecuente: true,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-csm',
    nombre: 'CSM (Common Sense Machines)',
    url: 'https://3d.csm.ai/',
    categoria: 'ia_3d',
    descripcion: 'Conversión de fotos e imágenes conceptuales 2D a mallas 3D para impresión.',
    etiqueta: '2D a 3D',
    esFrecuente: false,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-makerlab',
    nombre: 'MakerWorld MakerLab (Llavero, Litofanía, Relieve)',
    url: 'https://makerworld.com/en/makerlab',
    categoria: 'generadores',
    descripcion: 'Suite oficial de Bambu Lab con Image to Keychain, Make My Lithophane, Relief Sculpture y Make My Sign.',
    etiqueta: 'Generador Pro',
    esFrecuente: true,
    creado_el: '2026-11-26'
  },
  {
    id: 'tool-itslitho',
    nombre: 'ItsLitho (Litofanías Avanzadas)',
    url: 'https://tool.itslitho.com/',
    categoria: 'generadores',
    descripcion: 'Generador profesional de litofanías planas, curvas, lámparas y esferas con marcos y difusores.',
    etiqueta: 'Litofanía',
    esFrecuente: true,
    creado_el: '2026-11-26'
  },
  {
    id: 'tool-lithophanemaker',
    nombre: 'Lithophane Maker',
    url: 'https://lithophanemaker.com/',
    categoria: 'generadores',
    descripcion: 'Herramienta especializada para litofanías nocturnas, lámparas de mesa, corazones y llaveros.',
    etiqueta: 'Litofanía',
    esFrecuente: false,
    creado_el: '2026-11-26'
  },
  {
    id: 'tool-cookiecad',
    nombre: 'CookieCAD (Cortadores & Sellos)',
    url: 'https://app.cookiecad.com/',
    categoria: 'generadores',
    descripcion: 'Convierte imágenes y siluetas en cortadores de galletas y sellos 3D listos para imprimir.',
    etiqueta: 'Cortadores',
    esFrecuente: false,
    creado_el: '2026-11-26'
  },
  {
    id: 'tool-imagetostl',
    nombre: 'ImageToSTL (Imagen/SVG a 3D)',
    url: 'https://imagetostl.com/',
    categoria: 'generadores',
    descripcion: 'Conversor rápido online de imágenes PNG/JPG o SVG a relieves y archivos STL imprimibles.',
    etiqueta: 'SVG / Relieve',
    esFrecuente: false,
    creado_el: '2026-11-26'
  },
  {
    id: 'tool-cults',
    nombre: 'Cults 3D',
    url: 'https://cults3d.com/es',
    categoria: 'stl_repos',
    descripcion: 'Plataforma líder en archivos STL para impresión 3D, figuras de anime, videojuegos y cine.',
    etiqueta: 'Catálogo STL',
    esFrecuente: true,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-cgtrader',
    nombre: 'CGTrader',
    url: 'https://www.cgtrader.com/',
    categoria: 'stl_repos',
    descripcion: 'Repositorio profesional de modelos 3D y estatuas premium para impresión SLA de alta gama.',
    etiqueta: 'Estatuas Premium',
    esFrecuente: true,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-makerworld-repos',
    nombre: 'MakerWorld (Bambu Lab STL/3MF)',
    url: 'https://makerworld.com/es',
    categoria: 'stl_repos',
    descripcion: 'Repositorio global con millones de perfiles 3MF multicolor y modelos optimizados para FDM.',
    etiqueta: 'Catálogo 3MF',
    esFrecuente: true,
    creado_el: '2026-11-26'
  },
  {
    id: 'tool-printables',
    nombre: 'Printables (Prusa)',
    url: 'https://www.printables.com/',
    categoria: 'stl_repos',
    descripcion: 'Comunidad abierta con miles de modelos libres, accesorios y repuestos para taller.',
    etiqueta: 'Modelos Libres',
    esFrecuente: false,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-thingiverse',
    nombre: 'Thingiverse',
    url: 'https://www.thingiverse.com/',
    categoria: 'stl_repos',
    descripcion: 'Biblioteca global de archivos 3D de código abierto para modificaciones y prototipos rápidos.',
    etiqueta: 'Biblioteca Abierta',
    esFrecuente: false,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-chitubox',
    nombre: 'Chitubox Slicer',
    url: 'https://www.chitubox.com/',
    categoria: 'slicers',
    descripcion: 'Software laminador oficial para impresoras de resina LCD/SLA. Calibración de soportes.',
    etiqueta: 'Laminador SLA',
    esFrecuente: true,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-lychee',
    nombre: 'Lychee Slicer',
    url: 'https://mango3d.io/lychee-slicer-for-sla-3d-printers/',
    categoria: 'slicers',
    descripcion: 'Laminador avanzado con auto-soportes dinámicos, ahuecado y detección automática de islas.',
    etiqueta: 'Slicer Avanzado',
    esFrecuente: true,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-heroforge',
    nombre: 'Hero Forge Miniaturas',
    url: 'https://www.heroforge.com/',
    categoria: 'pintura',
    descripcion: 'Creador de personajes y miniaturas para juegos de rol, coleccionismo y pintura a mano.',
    etiqueta: 'Miniaturas',
    esFrecuente: false,
    creado_el: '2026-10-14'
  },
  {
    id: 'tool-meta',
    nombre: 'Meta Commerce Manager',
    url: 'https://business.facebook.com/commerce',
    categoria: 'utilidades',
    descripcion: 'Panel para vincular el catálogo de figuras con Instagram Shopping y WhatsApp Business.',
    etiqueta: 'Catálogo Redes',
    esFrecuente: true,
    creado_el: '2026-10-14'
  }
];

const stripHeavyImageForCache = (val?: string | null): string | undefined => {
  if (!val || typeof val !== 'string') return val ?? undefined;
  if (val.startsWith('data:image/') && val.length > 60000) return undefined;
  return val;
};

const sanitizeCotizacionesForCache = (items: Cotizacion[]): Cotizacion[] =>
  items.map(c => ({
    ...c,
    comprobante_pago: stripHeavyImageForCache(c.comprobante_pago),
    items: Array.isArray(c.items)
      ? c.items.map(it => ({ ...it, imagen_url: stripHeavyImageForCache(it.imagen_url) }))
      : c.items
  }));

const sanitizeOrdenesForCache = (items: OrdenTrabajo[]): OrdenTrabajo[] =>
  items.map(o => ({
    ...o,
    imagen_url: stripHeavyImageForCache(o.imagen_url),
    comprobante_pago: stripHeavyImageForCache(o.comprobante_pago),
    fotos_avance: Array.isArray(o.fotos_avance)
      ? o.fotos_avance.filter((f: any) => !(typeof f === 'string' && f.startsWith('data:image/') && f.length > 60000))
      : o.fotos_avance
  }));

const sanitizeVentasForCache = (items: VentaExpress[]): VentaExpress[] =>
  items.map(v => ({
    ...v,
    foto_url: stripHeavyImageForCache(v.foto_url),
    items: Array.isArray(v.items)
      ? v.items.map(it => ({ ...it, foto_url: stripHeavyImageForCache(it.foto_url) }))
      : v.items
  }));

function loadItem<T>(key: string, fallback: T): T {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch (e) {
    console.error(`Error loading ${key} from storage:`, e);
    return fallback;
  }
}

function triggerAutoSyncIfEnabled(key: string): void {
  // Notificar cambio de datos de forma desacoplada
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wjg:data_changed', { detail: { key } }));
  }
}

function saveItem<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    triggerAutoSyncIfEnabled(key);
  } catch (e: any) {
    console.error(`Error saving ${key} to storage:`, e);
    // Manejo defensivo de cuota de memoria llena (QuotaExceededError)
    if (e && (e.name === 'QuotaExceededError' || e.code === 22 || e.number === -2147024882 || String(e).toLowerCase().includes('quota'))) {
      console.warn('Alerta de cuota excedida: ejecutando saneamiento de localStorage...');
      StorageService.sanitizeLocalStorage();
      try {
        localStorage.setItem(key, JSON.stringify(val));
        triggerAutoSyncIfEnabled(key);
      } catch (retryErr) {
        console.error('No se pudo guardar incluso tras saneamiento:', retryErr);
      }
    }
  }
}

export const StorageService = {
  getResinas: (): Resina[] => {
    const list = loadItem<Resina[]>(STORAGE_KEYS.RESINAS, RESINAS_INICIALES);
    const safeList = Array.isArray(list) && list.length > 0 ? list : RESINAS_INICIALES;
    return safeList
      .map(r => ({
        ...r,
        velocidad_impresion_mm_h: r.velocidad_impresion_mm_h || 20.0
      }))
      .sort((a, b) => `${a.tipo || ''} ${a.color || ''}`.trim().localeCompare(`${b.tipo || ''} ${b.color || ''}`.trim()));
  },
  saveResinas: (items: Resina[]) => {
    const sorted = [...items].sort((a, b) => `${a.tipo || ''} ${a.color || ''}`.trim().localeCompare(`${b.tipo || ''} ${b.color || ''}`.trim()));
    saveItem(STORAGE_KEYS.RESINAS, sorted);
  },

  getFilamentos: (): Filamento[] => {
    const list = loadItem<Filamento[]>(STORAGE_KEYS.FILAMENTOS, FILAMENTOS_INICIALES);
    const safeList = Array.isArray(list) && list.length > 0 ? list : FILAMENTOS_INICIALES;
    return [...safeList].sort((a, b) => {
      const keyA = `${a.marca || ''} ${a.tipo || ''} ${a.color || ''}`.trim();
      const keyB = `${b.marca || ''} ${b.tipo || ''} ${b.color || ''}`.trim();
      return keyA.localeCompare(keyB);
    });
  },
  saveFilamentos: (items: Filamento[]) => {
    const sorted = [...items].sort((a, b) => {
      const keyA = `${a.marca || ''} ${a.tipo || ''} ${a.color || ''}`.trim();
      const keyB = `${b.marca || ''} ${b.tipo || ''} ${b.color || ''}`.trim();
      return keyA.localeCompare(keyB);
    });
    saveItem(STORAGE_KEYS.FILAMENTOS, sorted);
  },

  getProduccionesInternas: (): RegistroProduccionInterna[] => {
    return loadItem<RegistroProduccionInterna[]>(STORAGE_KEYS.PRODUCCION_INTERNA, []);
  },
  saveProduccionesInternas: (items: RegistroProduccionInterna[]) => saveItem(STORAGE_KEYS.PRODUCCION_INTERNA, items),

  getConsumosReales: (): ConsumoRealProduccion[] => {
    return loadItem<ConsumoRealProduccion[]>(STORAGE_KEYS.CONSUMOS_REALES, []);
  },
  saveConsumosReales: (items: ConsumoRealProduccion[]) => saveItem(STORAGE_KEYS.CONSUMOS_REALES, items),

  descontarStockMaterial: (tecnologia: string, materialId: string, gramos: number): void => {
    if (!materialId || gramos <= 0) return;
    if (tecnologia === 'FDM_FILAMENTO') {
      const filamentos = StorageService.getFilamentos();
      const idx = filamentos.findIndex(f => f.id === materialId);
      if (idx !== -1) {
        filamentos[idx].stock_actual_g = Math.max(0, (filamentos[idx].stock_actual_g || 1000) - gramos);
        StorageService.saveFilamentos(filamentos);
      }
    } else if (tecnologia === 'SLA_RESINA') {
      const resinas = StorageService.getResinas();
      const idx = resinas.findIndex(r => r.id === materialId);
      if (idx !== -1) {
        resinas[idx].peso_g = Math.max(0, (resinas[idx].peso_g || 1000) - gramos);
        StorageService.saveResinas(resinas);
      }
    }
  },

  getInsumos: (): Insumo[] => {
    const list = loadItem<Insumo[]>(STORAGE_KEYS.INSUMOS, INSUMOS_INICIALES);
    const safeList = Array.isArray(list) && list.length > 0 ? list : INSUMOS_INICIALES;
    return [...safeList].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  },
  saveInsumos: (items: Insumo[]) => {
    const sorted = [...items].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    saveItem(STORAGE_KEYS.INSUMOS, sorted);
  },

  getMaquinas: (): Maquina[] => {
    const loaded = loadItem<Maquina[]>(STORAGE_KEYS.MAQUINAS, MAQUINAS_INICIALES);
    const safeList = Array.isArray(loaded) && loaded.length > 0 ? loaded : MAQUINAS_INICIALES;
    return safeList
      .map(m => ({
        ...m,
        repuestos: Array.isArray(m.repuestos) ? m.repuestos : []
      }))
      .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  },
  saveMaquinas: (items: Maquina[]) => {
    const sorted = [...items].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    saveItem(STORAGE_KEYS.MAQUINAS, sorted);
  },

  getPersonal: (): Personal[] => loadItem(STORAGE_KEYS.PERSONAL, PERSONAL_INICIAL),
  savePersonal: (items: Personal[]) => saveItem(STORAGE_KEYS.PERSONAL, items),

  getClientes: (): Cliente[] => {
    const list = loadItem<Cliente[]>(STORAGE_KEYS.CLIENTES, isSupabaseConfigured ? [] : CLIENTES_INICIALES);
    return [...list].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  },
  saveClientes: (items: Cliente[]) => {
    const sorted = [...items].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    saveItem(STORAGE_KEYS.CLIENTES, sorted);
  },

  getProveedores: (): Proveedor[] => {
    const list = loadItem<Proveedor[]>(STORAGE_KEYS.PROVEEDORES, PROVEEDORES_INICIALES);
    const safeList = Array.isArray(list) && list.length > 0 ? list : PROVEEDORES_INICIALES;
    return [...safeList].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  },
  saveProveedores: (items: Proveedor[]) => {
    const sorted = [...items].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    saveItem(STORAGE_KEYS.PROVEEDORES, sorted);
  },

  getConfig: (): ConfiguracionTaller => loadItem(STORAGE_KEYS.CONFIG, CONFIGURACION_INICIAL),
  saveConfig: (config: ConfiguracionTaller) => saveItem(STORAGE_KEYS.CONFIG, config),

  getCotizaciones: (): Cotizacion[] => loadItem(STORAGE_KEYS.COTIZACIONES, isSupabaseConfigured ? [] : COTIZACIONES_INICIALES),
  saveCotizaciones: (items: Cotizacion[]) => saveItem(STORAGE_KEYS.COTIZACIONES, sanitizeCotizacionesForCache(items)),

  getOrdenes: (): OrdenTrabajo[] => loadItem(STORAGE_KEYS.ORDENES, []),
  saveOrdenes: (items: OrdenTrabajo[]) => saveItem(STORAGE_KEYS.ORDENES, sanitizeOrdenesForCache(items)),

  // Calcula el consecutivo máximo de OT para evitar cualquier colisión o reemplazo
  getNextOTConsecutive: (items?: OrdenTrabajo[]): number => {
    const list = items || loadItem<OrdenTrabajo[]>(STORAGE_KEYS.ORDENES, []);
    let max = 0;
    list.forEach(o => {
      if (o && o.numero_ot) {
        const matches = o.numero_ot.match(/\d+/g);
        if (matches && matches.length > 0) {
          const val = parseInt(matches[matches.length - 1], 10);
          if (!isNaN(val) && val > max) max = val;
        }
      }
    });
    return max;
  },

  getNextOTNumber: (items?: OrdenTrabajo[]): string => {
    const next = StorageService.getNextOTConsecutive(items) + 1;
    return `OT-${next.toString().padStart(4, '0')}`;
  },

  getCuentas: (): CuentaCobro[] => loadItem(STORAGE_KEYS.CUENTAS, []),
  saveCuentas: (items: CuentaCobro[]) => saveItem(STORAGE_KEYS.CUENTAS, items),

  getTarifarioCategorias: (): TarifarioCategoria[] => {
    const loaded = loadItem<TarifarioCategoria[]>(STORAGE_KEYS.TARIFARIO_CATEGORIAS, TARIFARIO_CATEGORIAS_INICIALES);
    const list = Array.isArray(loaded) && loaded.length > 0 ? loaded : TARIFARIO_CATEGORIAS_INICIALES;
    const normalized = list.map(c =>
      c.slug === 'kits_pintura'
        ? { ...c, slug: 'kits_pintura_resina', nombre: c.nombre === 'Kits de Pintura' ? 'Kits de Pintura — Resina' : c.nombre }
        : c
    );
    return [...normalized].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  },
  saveTarifarioCategorias: (items: TarifarioCategoria[]) => {
    const sorted = [...items].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    saveItem(STORAGE_KEYS.TARIFARIO_CATEGORIAS, sorted);
  },

  getTarifasTamanos: (): TarifaTamano[] => {
    const loaded = loadItem<TarifaTamano[]>(STORAGE_KEYS.TARIFAS_TAMANOS, TARIFAS_TAMANOS_INICIALES);
    if (!Array.isArray(loaded) || loaded.length === 0) {
      saveItem(STORAGE_KEYS.TARIFAS_TAMANOS, TARIFAS_TAMANOS_INICIALES);
      return TARIFAS_TAMANOS_INICIALES;
    }
    return loaded.map(t => ({
      ...t,
      categoria_id: t.categoria_id || 'cat-figuras-personalizadas',
      categoria_slug: t.categoria_slug === 'kits_pintura' ? 'kits_pintura_resina' : (t.categoria_slug || 'figuras_personalizadas'),
      variante: t.variante || 'personalizada',
      activo: t.activo !== false
    }));
  },
  saveTarifasTamanos: (items: TarifaTamano[]) => saveItem(STORAGE_KEYS.TARIFAS_TAMANOS, items),

  getProductosStock: (): ProductoStock[] => loadItem(STORAGE_KEYS.PRODUCTOS_STOCK, isSupabaseConfigured ? [] : PRODUCTOS_STOCK_INICIALES),
  saveProductosStock: (items: ProductoStock[]) => saveItem(STORAGE_KEYS.PRODUCTOS_STOCK, items),

  getVentasExpress: (): VentaExpress[] => loadItem(STORAGE_KEYS.VENTAS_EXPRESS, []),
  saveVentasExpress: (items: VentaExpress[]) => saveItem(STORAGE_KEYS.VENTAS_EXPRESS, sanitizeVentasForCache(items)),

  getTareas: (): TareaEquipo[] => loadItem(STORAGE_KEYS.TAREAS, isSupabaseConfigured ? [] : TAREAS_INICIALES),
  saveTareas: (items: TareaEquipo[]) => saveItem(STORAGE_KEYS.TAREAS, items),

  getSolicitudesInsumos: (): SolicitudInsumo[] => loadItem(STORAGE_KEYS.SOLICITUDES_INSUMOS, []),
  saveSolicitudesInsumos: (items: SolicitudInsumo[]) => saveItem(STORAGE_KEYS.SOLICITUDES_INSUMOS, items),

  getHerramientas: (): HerramientaLink[] => loadItem(STORAGE_KEYS.HERRAMIENTAS, HERRAMIENTAS_INICIALES),
  saveHerramientas: (items: HerramientaLink[]) => saveItem(STORAGE_KEYS.HERRAMIENTAS, items),
  mergeMissingDefaultHerramientas: (current: HerramientaLink[]): HerramientaLink[] => {
    const existingIds = new Set(current.map(item => item.id));
    const missing = HERRAMIENTAS_INICIALES.filter(def => !existingIds.has(def.id));
    return [...current, ...missing];
  },

  getBacklogEmpresa: (): ItemBacklogEmpresa[] => loadItem(STORAGE_KEYS.BACKLOG_EMPRESA, BACKLOG_EMPRESA_INICIAL),
  saveBacklogEmpresa: (items: ItemBacklogEmpresa[]) => saveItem(STORAGE_KEYS.BACKLOG_EMPRESA, items),

  // Get structured backup object
  getBackupData: () => {
    return {
      version: '2.0',
      empresa: 'WJGEEKS 3D PRO',
      timestamp: new Date().toISOString(),
      resinas: StorageService.getResinas(),
      filamentos: StorageService.getFilamentos(),
      produccion_interna: StorageService.getProduccionesInternas(),
      insumos: StorageService.getInsumos(),
      maquinas: StorageService.getMaquinas(),
      personal: StorageService.getPersonal(),
      clientes: StorageService.getClientes(),
      config: StorageService.getConfig(),
      cotizaciones: StorageService.getCotizaciones(),
      ordenes: StorageService.getOrdenes(),
      cuentas: StorageService.getCuentas(),
      tarifas_tamanos: StorageService.getTarifasTamanos(),
      productos_stock: StorageService.getProductosStock(),
      ventas_express: StorageService.getVentasExpress(),
      tareas: StorageService.getTareas(),
      solicitudes_insumos: StorageService.getSolicitudesInsumos(),
      herramientas: StorageService.getHerramientas()
    };
  },

  // Obtiene el respaldo completo extrayendo datos en vivo desde Supabase si está disponible
  getFullBackupDataAsync: async () => {
    const local = StorageService.getBackupData();
    const backup: any = {
      ...local,
      version: '3.1',
      empresa: 'WJGEEKS 3D PRO',
      timestamp: new Date().toISOString(),
      fecha_legible: new Date().toLocaleString('es-CO'),
      tablas: {
        resinas: local.resinas,
        insumos: local.insumos,
        maquinas: local.maquinas,
        personal: local.personal,
        configuracion_taller: local.config,
        tarifas_tamanos: local.tarifas_tamanos,
        herramientas: local.herramientas,
        cuentas_cobro: local.cuentas,
        clientes: local.clientes,
        cotizaciones: local.cotizaciones,
        ordenes_trabajo: local.ordenes,
        productos_stock: local.productos_stock,
        ventas_express: local.ventas_express,
        tareas_equipo: local.tareas,
        solicitudes_insumos: local.solicitudes_insumos,
        abonos_pagos: []
      }
    };

    if (isSupabaseConfigured && supabase) {
      try {
        const tablasConsultar = [
          'ordenes_trabajo',
          'abonos_pagos',
          'ventas_express',
          'cotizaciones',
          'cotizacion_items',
          'productos_stock',
          'clientes',
          'usuarios_taller',
          'tareas_equipo',
          'solicitudes_insumos',
          'configuracion_taller',
          'tarifas_tamanos',
          'resinas',
          'maquinas',
          'insumos'
        ];

        await Promise.all(
          tablasConsultar.map(async (tbl) => {
            try {
              const { data, error } = await supabase!.from(tbl).select('*');
              if (!error && data && data.length > 0) {
                backup.tablas[tbl] = data;
              }
            } catch (_) {}
          })
        );

        if (backup.tablas.clientes?.length) backup.clientes = backup.tablas.clientes;
        if (backup.tablas.ordenes_trabajo?.length) backup.ordenes = backup.tablas.ordenes_trabajo;
        if (backup.tablas.ventas_express?.length) backup.ventas_express = backup.tablas.ventas_express;
        if (backup.tablas.cotizaciones?.length) backup.cotizaciones = backup.tablas.cotizaciones;
        if (backup.tablas.productos_stock?.length) backup.productos_stock = backup.tablas.productos_stock;
        if (backup.tablas.tareas_equipo?.length) backup.tareas = backup.tablas.tareas_equipo;
        if (backup.tablas.solicitudes_insumos?.length) backup.solicitudes_insumos = backup.tablas.solicitudes_insumos;
        if (backup.tablas.abonos_pagos?.length) backup.abonos_pagos = backup.tablas.abonos_pagos;
      } catch (err) {
        console.warn('Aviso extrayendo datos para respaldo de Supabase:', err);
      }
    }

    return backup;
  },

  // Exportar archivo JSON completo (Manual PC / Celular)
  exportBackup: async (): Promise<string> => {
    const backup = await StorageService.getFullBackupDataAsync();
    const dateStr = new Date().toISOString().slice(0, 10);
    const timeStr = new Date().toTimeString().slice(0, 8).replace(/:/g, '-');
    const fileName = `WJGEEKS_Backup_${dateStr}_${timeStr}.json`;
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return fileName;
  },

  // Exportar hacia Google Drive o Compartir en Celular (Web Share API nativo Android/iOS)
  exportBackupToDriveOrShare: async (): Promise<{ success: boolean; method: 'share' | 'download'; fileName: string; aborted?: boolean }> => {
    const backup = await StorageService.getFullBackupDataAsync();
    const dateStr = new Date().toISOString().slice(0, 10);
    const timeStr = new Date().toTimeString().slice(0, 8).replace(/:/g, '-');
    const fileName = `WJGEEKS_Backup_${dateStr}_${timeStr}.json`;
    const jsonStr = JSON.stringify(backup, null, 2);

    // En celulares (Android / iOS): abrir menú de compartir nativo
    if (typeof navigator !== 'undefined' && navigator.canShare) {
      try {
        const file = new File([jsonStr], fileName, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Copia de Seguridad WJGEEKS 3D',
            text: 'Respaldo de base de datos WJGEEKS 3D PRO para guardar en Google Drive.',
            files: [file]
          });
          return { success: true, method: 'share', fileName };
        }
      } catch (err: any) {
        if (err.name === 'AbortError') {
          return { success: false, method: 'share', fileName, aborted: true };
        }
        console.warn('Web Share falló, procediendo con descarga estándar:', err);
      }
    }

    // Descarga estándar como fallback en PC o navegadores sin share
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return { success: true, method: 'download', fileName };
  },

  // Gestión de Borradores de Cotización (Auto-save anti-pérdida en PC y Móvil)
  getDraftPieces: (): PiezaCotizada[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DRAFT_PIECES);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn('Error reading draft pieces from storage:', e);
      return [];
    }
  },
  saveDraftPieces: (pieces: PiezaCotizada[]) => {
    try {
      if (!pieces || pieces.length === 0) {
        localStorage.removeItem(STORAGE_KEYS.DRAFT_PIECES);
      } else {
        localStorage.setItem(STORAGE_KEYS.DRAFT_PIECES, JSON.stringify(pieces));
      }
    } catch (e) {
      console.warn('Error saving draft pieces to storage:', e);
    }
  },
  clearDraftPieces: () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.DRAFT_PIECES);
    } catch (e) {
      console.warn('Error clearing draft pieces:', e);
    }
  },
  getDraftBuilderMeta: (): { 
    clienteId?: string; 
    vendedor?: string; 
    notas?: string; 
    ivaPorcentaje?: number; 
    descuentoPorcentaje?: number;
    diasEntrega?: number;
    fechaEntrega?: string;
    tiempoEntrega?: string;
  } | null => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DRAFT_BUILDER_META);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },
  saveDraftBuilderMeta: (meta: any) => {
    try {
      localStorage.setItem(STORAGE_KEYS.DRAFT_BUILDER_META, JSON.stringify(meta));
    } catch (e) {
      console.warn('Error saving draft builder meta:', e);
    }
  },
  clearDraftBuilderMeta: () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.DRAFT_BUILDER_META);
    } catch (e) {
      console.warn('Error clearing draft builder meta:', e);
    }
  },

  // Persistencia anti-recarga móvil para cotización actualmente en edición
  getEditingCotizacion: (): Cotizacion | null => {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEYS.EDITING_COTIZACION);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  saveEditingCotizacion: (cot: Cotizacion | null) => {
    try {
      if (typeof localStorage === 'undefined') return;
      if (!cot) {
        localStorage.removeItem(STORAGE_KEYS.EDITING_COTIZACION);
      } else {
        localStorage.setItem(STORAGE_KEYS.EDITING_COTIZACION, JSON.stringify(cot));
      }
    } catch (e) {
      console.warn('Error saving editing cotizacion:', e);
    }
  },

  // Registro persistente de mutaciones locales recientes (<30s) para proteger ediciones inmediatas ante Realtime o recarga breve
  markEntityMutated: (
    type: 'cotizacion' | 'venta' | 'orden' | 'cuenta',
    idOrCode: string,
    snapshotData: any
  ): void => {
    try {
      if (typeof localStorage === 'undefined' || !idOrCode) return;
      const now = Date.now();
      const raw = localStorage.getItem(STORAGE_KEYS.RECENT_MUTATIONS);
      const map: Record<string, { timestamp: number; data: any }> = raw ? JSON.parse(raw) : {};
      // Purgar entradas expiradas (> 60 segundos) para mantener almacenamiento ligero y permitir reflejo en vivo
      Object.keys(map).forEach(k => {
        if (!map[k] || now - map[k].timestamp > 60000) {
          delete map[k];
        }
      });
      map[`${type}:${idOrCode}`] = { timestamp: now, data: snapshotData };
      localStorage.setItem(STORAGE_KEYS.RECENT_MUTATIONS, JSON.stringify(map));
    } catch (e) {
      console.warn('Error marking entity mutation:', e);
    }
  },
  clearEntityMutation: (
    type: 'cotizacion' | 'venta' | 'orden' | 'cuenta',
    idOrCode?: string
  ): void => {
    try {
      if (typeof localStorage === 'undefined' || !idOrCode) return;
      const raw = localStorage.getItem(STORAGE_KEYS.RECENT_MUTATIONS);
      if (!raw) return;
      const map: Record<string, { timestamp: number; data: any }> = JSON.parse(raw);
      const key = `${type}:${idOrCode}`;
      if (map[key]) {
        delete map[key];
        localStorage.setItem(STORAGE_KEYS.RECENT_MUTATIONS, JSON.stringify(map));
      }
    } catch {}
  },
  getRecentMutation: <T = any>(
    type: 'cotizacion' | 'venta' | 'orden' | 'cuenta',
    idOrCode: string,
    maxAgeMs: number = 30000
  ): T | null => {
    try {
      if (typeof localStorage === 'undefined' || !idOrCode) return null;
      const raw = localStorage.getItem(STORAGE_KEYS.RECENT_MUTATIONS);
      if (!raw) return null;
      const map: Record<string, { timestamp: number; data: T }> = JSON.parse(raw);
      const key = `${type}:${idOrCode}`;
      const entry = map[key];
      if (!entry) return null;
      if (Date.now() - entry.timestamp > maxAgeMs) {
        delete map[key];
        localStorage.setItem(STORAGE_KEYS.RECENT_MUTATIONS, JSON.stringify(map));
        return null;
      }
      return entry.data ?? null;
    } catch {
      return null;
    }
  },

  // Rutina de saneamiento para liberar memoria local y prevenir QuotaExceededError
  sanitizeLocalStorage: (): { bytesLiberados: number; keysSaneadas: number } => {
    if (typeof localStorage === 'undefined') return { bytesLiberados: 0, keysSaneadas: 0 };
    let bytesLiberados = 0;
    let keysSaneadas = 0;

    try {
      // 1. Limpiar claves temporales o de preview obsoletas y mutaciones expiradas
      const keysToRemove: string[] = [];
      let approxTotalBytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) {
          const v = localStorage.getItem(k);
          if (v) approxTotalBytes += k.length + v.length;
          if (k.startsWith('wjg_preview_') || k.startsWith('wjg_temp_') || k.includes('cache_old')) {
            keysToRemove.push(k);
          }
        }
      }
      keysToRemove.forEach(k => {
        const item = localStorage.getItem(k);
        if (item) bytesLiberados += item.length;
        localStorage.removeItem(k);
        keysSaneadas++;
      });

      // 2. Limpiar Base64 pesados en el borrador de piezas si excede 1.5MB
      const draftData = localStorage.getItem(STORAGE_KEYS.DRAFT_PIECES);
      if (draftData && draftData.length > 1500000) {
        try {
          const pieces = JSON.parse(draftData);
          if (Array.isArray(pieces)) {
            const cleanedPieces = pieces.map((p: any) => {
              if (p.imagen_url && p.imagen_url.startsWith('data:image/') && p.imagen_url.length > 50000) {
                return { ...p, imagen_url: '' };
              }
              return p;
            });
            const cleanedStr = JSON.stringify(cleanedPieces);
            bytesLiberados += (draftData.length - cleanedStr.length);
            localStorage.setItem(STORAGE_KEYS.DRAFT_PIECES, cleanedStr);
            keysSaneadas++;
          }
        } catch {
          localStorage.removeItem(STORAGE_KEYS.DRAFT_PIECES);
        }
      }

      // 3. Si la cuota total supera 3.5 MB en móvil, aligerar imágenes Base64 (>60KB) en OTs históricas ya entregadas
      if (approxTotalBytes > 3500000) {
        const ordRaw = localStorage.getItem(STORAGE_KEYS.ORDENES);
        if (ordRaw && ordRaw.length > 500000) {
          try {
            const ordenesArr = JSON.parse(ordRaw);
            if (Array.isArray(ordenesArr)) {
              let prunedCount = 0;
              const lightOrders = ordenesArr.map((o: any) => {
                if (o?.estado === 'Entregado' && typeof o.imagen_url === 'string' && o.imagen_url.startsWith('data:image/') && o.imagen_url.length > 60000) {
                  prunedCount++;
                  return { ...o, imagen_url: '' };
                }
                return o;
              });
              if (prunedCount > 0) {
                const newOrdStr = JSON.stringify(lightOrders);
                bytesLiberados += (ordRaw.length - newOrdStr.length);
                localStorage.setItem(STORAGE_KEYS.ORDENES, newOrdStr);
                keysSaneadas++;
              }
            }
          } catch {}
        }
      }

      console.info(`[SanitizeStorage] Se liberaron ~${Math.round(bytesLiberados / 1024)} KB de localStorage.`);
      return { bytesLiberados, keysSaneadas };
    } catch (e) {
      console.warn('Error durante sanitizeLocalStorage:', e);
      return { bytesLiberados, keysSaneadas };
    }
  },

  // Restaurar copia de seguridad desde archivo JSON (soporta V2 plano y V3 con tablas)
  importBackup: (jsonData: string): { success: boolean; stats: Record<string, number> } => {
    try {
      const data = JSON.parse(jsonData);
      const tablas = data.tablas || {};

      const resinas = data.resinas || tablas.resinas;
      const insumos = data.insumos || tablas.insumos;
      const maquinas = data.maquinas || tablas.maquinas;
      const personal = data.personal || tablas.personal || tablas.usuarios_taller;
      const clientes = data.clientes || tablas.clientes;
      const config = data.config || tablas.configuracion_taller;
      const cotizaciones = data.cotizaciones || tablas.cotizaciones;
      const ordenes = data.ordenes || tablas.ordenes_trabajo;
      const cuentas = data.cuentas || tablas.cuentas_cobro;
      const tarifas = data.tarifas_tamanos || tablas.tarifas_tamanos;
      const stock = data.productos_stock || tablas.productos_stock;
      const ventas = data.ventas_express || tablas.ventas_express;
      const tareas = data.tareas || tablas.tareas_equipo;
      const solicitudes = data.solicitudes_insumos || tablas.solicitudes_insumos;
      const herramientas = data.herramientas || tablas.herramientas;

      const stats: Record<string, number> = {};

      if (Array.isArray(resinas)) { StorageService.saveResinas(resinas); stats.resinas = resinas.length; }
      if (Array.isArray(insumos)) { StorageService.saveInsumos(insumos); stats.insumos = insumos.length; }
      if (Array.isArray(maquinas)) { StorageService.saveMaquinas(maquinas); stats.maquinas = maquinas.length; }
      if (Array.isArray(personal)) { StorageService.savePersonal(personal); stats.personal = personal.length; }
      if (Array.isArray(clientes)) { StorageService.saveClientes(clientes); stats.clientes = clientes.length; }
      if (config && typeof config === 'object') { StorageService.saveConfig(config); stats.config = 1; }
      if (Array.isArray(cotizaciones)) { StorageService.saveCotizaciones(cotizaciones); stats.cotizaciones = cotizaciones.length; }
      if (Array.isArray(ordenes)) { StorageService.saveOrdenes(ordenes); stats.ordenes = ordenes.length; }
      if (Array.isArray(cuentas)) { StorageService.saveCuentas(cuentas); stats.cuentas = cuentas.length; }
      if (Array.isArray(tarifas)) { StorageService.saveTarifasTamanos(tarifas); stats.tarifas = tarifas.length; }
      if (Array.isArray(stock)) { StorageService.saveProductosStock(stock); stats.stock = stock.length; }
      if (Array.isArray(ventas)) { StorageService.saveVentasExpress(ventas); stats.ventas = ventas.length; }
      if (Array.isArray(tareas)) { StorageService.saveTareas(tareas); stats.tareas = tareas.length; }
      if (Array.isArray(solicitudes)) { StorageService.saveSolicitudesInsumos(solicitudes); stats.solicitudes = solicitudes.length; }
      if (Array.isArray(herramientas)) { StorageService.saveHerramientas(herramientas); stats.herramientas = herramientas.length; }

      return { success: true, stats };
    } catch (e) {
      console.error('Error importing backup:', e);
      return { success: false, stats: {} };
    }
  },

  // Calendario Operativo y Eventos Google Meet
  getCalendarEvents: (): CalendarEvent[] => {
    try {
      if (typeof localStorage === 'undefined') return [];
      const data = localStorage.getItem(STORAGE_KEYS.CALENDAR_EVENTS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn('Error reading calendar events from localStorage:', e);
      return [];
    }
  },
  saveCalendarEvents: (events: CalendarEvent[]) => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEYS.CALENDAR_EVENTS, JSON.stringify(events));
    } catch (e) {
      console.warn('Error saving calendar events to localStorage:', e);
    }
  },
  getGoogleCalendarSettings: (): GoogleCalendarAlertSettings => {
    const defaults: GoogleCalendarAlertSettings = {
      enabled: true,
      cotizacion_dias_sin_produccion: 2,
      hora_alerta_am: '09:00',
      recordatorio_dia_antes_min: 1440,
      recordatorio_mismo_dia_min: 30,
      dispatch_whatsapp: true,
      dispatch_email: true,
      auto_close_resolved: true
    };
    try {
      if (typeof localStorage === 'undefined') return defaults;
      const raw = localStorage.getItem(STORAGE_KEYS.GOOGLE_CALENDAR_SETTINGS);
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  },
  saveGoogleCalendarSettings: (settings: GoogleCalendarAlertSettings) => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEYS.GOOGLE_CALENDAR_SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.warn('Error saving google calendar settings:', e);
    }
  },

  getPlantillasMensajes: (): PlantillaMensaje[] => {
    try {
      if (typeof localStorage === 'undefined') return mergeTemplatesWithDefaults([]);
      const raw = localStorage.getItem(STORAGE_KEYS.PLANTILLAS_MENSAJES);
      if (!raw) return mergeTemplatesWithDefaults([]);
      const parsed = JSON.parse(raw);
      return mergeTemplatesWithDefaults(Array.isArray(parsed) ? parsed : []);
    } catch {
      return mergeTemplatesWithDefaults([]);
    }
  },

  savePlantillasMensajes: (plantillas: PlantillaMensaje[]) => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEYS.PLANTILLAS_MENSAJES, JSON.stringify(plantillas));
    } catch (e) {
      console.warn('Error saving plantillas mensajes:', e);
    }
  },

  getBiSavedCharts: (): BiSavedChart[] => {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(STORAGE_KEYS.BI_SAVED_CHARTS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveBiSavedCharts: (charts: BiSavedChart[]) => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEYS.BI_SAVED_CHARTS, JSON.stringify(charts));
    } catch (e) {
      console.warn('Error saving BI charts:', e);
    }
  },

  getCupones: (): CuponDescuento[] => {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(STORAGE_KEYS.CUPONES_DESCUENTO);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveCupones: (cupones: CuponDescuento[]) => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEYS.CUPONES_DESCUENTO, JSON.stringify(cupones));
    } catch (e) {
      console.warn('Error saving cupones:', e);
    }
  }
};
