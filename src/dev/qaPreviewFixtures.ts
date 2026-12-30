import type {
  CalendarEvent,
  Cliente,
  Cotizacion,
  CuentaCobro,
  Filamento,
  Insumo,
  OrdenTrabajo,
  ProductoStock,
  Proveedor,
  Resina,
  SolicitudInsumo,
  TareaEquipo,
  VentaExpress,
} from '../types';
import type { UsuarioTaller } from '../types/usuarios.types';

export function isQaPreviewEnabled(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('qa_preview') === '1';
  } catch {
    return false;
  }
}

export function getQaPreviewRole(): string {
  if (!isQaPreviewEnabled()) return 'ADMIN_COBRANZAS';
  const raw = new URLSearchParams(window.location.search).get('role') || 'ADMIN_COBRANZAS';
  const clean = raw.trim().toUpperCase();
  if (clean === 'IMPRESION_MANTENIMIENTO' || clean === 'PINTURA_ACABADOS') {
    return clean;
  }
  return 'ADMIN_COBRANZAS';
}

export interface QaPreviewSeed {
  operatorName: string;
  usuarios: UsuarioTaller[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  productosStock: ProductoStock[];
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  tareas: TareaEquipo[];
  solicitudesInsumos: SolicitudInsumo[];
  calendarEvents: CalendarEvent[];
}

export function getQaPreviewSeed(): QaPreviewSeed {
  const today = new Date().toISOString().slice(0, 10);
  const role = getQaPreviewRole();

  const usuarios: UsuarioTaller[] = [
    {
      id: 'qa-u-german',
      nombre: 'Germán',
      rol: 'ADMIN_COBRANZAS',
      telefono: '3200000001',
      telefono_notificaciones: '3200000001',
      permisos_areas: ['ventas', 'taller', 'finanzas', 'gestion', 'herramientas'],
      activo: true,
    },
    {
      id: 'qa-u-juan',
      nombre: 'Juan',
      rol: 'IMPRESION_MANTENIMIENTO',
      telefono: '3200000002',
      telefono_notificaciones: '3200000002',
      permisos_areas: ['taller', 'herramientas'],
      activo: true,
    },
    {
      id: 'qa-u-wendy',
      nombre: 'Wendy',
      rol: 'PINTURA_ACABADOS',
      telefono: '3200000003',
      telefono_notificaciones: '3200000003',
      permisos_areas: ['taller', 'gestion'],
      activo: true,
    },
  ];

  const operatorName =
    role === 'IMPRESION_MANTENIMIENTO'
      ? 'Juan'
      : role === 'PINTURA_ACABADOS'
        ? 'Wendy'
        : 'Germán';

  const clientes: Cliente[] = [
    { id: 'qa-c1', nombre: 'Studio Nova', telefono: '3105550101', correo: 'contacto@studionova.test' } as Cliente,
    { id: 'qa-c2', nombre: 'Camilo Herrera', telefono: '3115550202', correo: 'camilo@demo.test' } as Cliente,
    { id: 'qa-c3', nombre: 'Laura Mendoza', telefono: '3125550303', correo: 'laura@demo.test' } as Cliente,
  ];

  const proveedores: Proveedor[] = [
    { id: 'qa-p1', nombre: 'Filamentos Andina', telefono: '3005550901' } as Proveedor,
    { id: 'qa-p2', nombre: 'Resinas Pro 3D', telefono: '3005550902' } as Proveedor,
  ];

  const resinas: Resina[] = [
    {
      id: 'qa-r1',
      tipo: 'ABS-Like',
      marca: 'Anycubic',
      color: 'Gris Técnico',
      volumen_l: 1,
      densidad_g_cm3: 1.15,
      peso_g: 820,
      precio_compra: 165000,
      costo_gramo: 165,
      velocidad_impresion_mm_h: 22,
      resumen: 'Resina estándar alta precisión',
      activo: true,
    },
    {
      id: 'qa-r2',
      tipo: 'Standard',
      marca: 'Elegoo',
      color: 'Negro Mate',
      volumen_l: 1,
      densidad_g_cm3: 1.12,
      peso_g: 180,
      precio_compra: 140000,
      costo_gramo: 140,
      velocidad_impresion_mm_h: 24,
      resumen: 'Stock bajo en bodega',
      activo: true,
    },
  ];

  const filamentos: Filamento[] = [
    {
      id: 'qa-f1',
      marca: 'eSUN',
      tipo: 'PLA+',
      color: 'Azul Cobalto',
      peso_bobina_g: 1000,
      precio_compra: 95000,
      costo_gramo: 95,
      stock_actual_g: 680,
      activo: true,
    },
    {
      id: 'qa-f2',
      marca: 'Bambu',
      tipo: 'PETG',
      color: 'Grafito Mate',
      peso_bobina_g: 1000,
      precio_compra: 115000,
      costo_gramo: 115,
      stock_actual_g: 0,
      activo: true,
    },
  ];

  const insumos: Insumo[] = [
    {
      id: 'qa-i1',
      codigo: 101,
      nombre: 'Alcohol Isopropílico 99%',
      marca: 'Química Lab',
      categoria: 'Limpieza',
      presentacion: 1,
      costo_total: 42000,
      costo_unitario: 42000,
      stock_actual: 2,
      activo: true,
    },
    {
      id: 'qa-i2',
      codigo: 102,
      nombre: 'Guantes Nitrilo Caja',
      marca: 'SafeHand',
      categoria: 'Protección',
      presentacion: 100,
      costo_total: 28000,
      costo_unitario: 280,
      stock_actual: 6,
      activo: true,
    },
  ];

  const productosStock: ProductoStock[] = [
    { id: 'qa-s1', nombre: 'Casco Miniatura Pro', categoria: 'FIGURAS', precio_unitario: 65000, stock_actual: 0, stock_minimo: 2 },
    { id: 'qa-s2', nombre: 'Llavero Personalizado 3D', categoria: 'LLAVEROS', precio_unitario: 18000, stock_actual: 1, stock_minimo: 3 },
    { id: 'qa-s3', nombre: 'Soporte Audífonos Carbon', categoria: 'ACCESORIOS', precio_unitario: 55000, stock_actual: 8, stock_minimo: 2 },
    { id: 'qa-s4', nombre: 'Busto Coleccionable 15cm', categoria: 'FIGURAS', precio_unitario: 145000, stock_actual: 4, stock_minimo: 2 },
  ];

  const cotizaciones: Cotizacion[] = [
    {
      id: 'qa-cot-1',
      numero_cot: 'COT-QA-101',
      cliente: clientes[0],
      cliente_nombre: 'Studio Nova',
      cliente_telefono: '3105550101',
      fecha: today,
      estado: 'Enviada',
      estado_pago: 'Sin Pago ($0)',
      total: 320000,
      abono: 0,
      saldo_pendiente: 320000,
      items: [],
    } as unknown as Cotizacion,
    {
      id: 'qa-cot-2',
      numero_cot: 'COT-QA-102',
      cliente: clientes[1],
      cliente_nombre: 'Camilo Herrera',
      cliente_telefono: '3115550202',
      fecha: today,
      estado: 'Borrador',
      estado_pago: 'Sin Pago ($0)',
      total: 185000,
      abono: 0,
      saldo_pendiente: 185000,
      items: [],
    } as unknown as Cotizacion,
    {
      id: 'qa-cot-3',
      numero_cot: 'COT-QA-103',
      cliente: clientes[2],
      cliente_nombre: 'Laura Mendoza',
      cliente_telefono: '3125550303',
      fecha: today,
      estado: 'Aceptada',
      estado_pago: 'Abono Parcial',
      total: 240000,
      abono: 120000,
      saldo_pendiente: 120000,
      items: [],
    } as unknown as Cotizacion,
  ];

  const ventasExpress: VentaExpress[] = [
    {
      id: 'qa-v1',
      numero_venta: 'POS-QA-01',
      cliente_nombre: 'Camilo Herrera',
      producto_nombre: 'Soporte Audífonos Carbon',
      cantidad: 1,
      precio_unitario: 55000,
      total: 55000,
      abono: 20000,
      saldo_pendiente: 35000,
      estado_pago: 'Abono Parcial',
      fecha: today,
      estado_entrega: 'pendiente',
    } as unknown as VentaExpress,
    {
      id: 'qa-v2',
      numero_venta: 'POS-QA-02',
      cliente_nombre: 'Laura Mendoza',
      producto_nombre: 'Busto Coleccionable 15cm',
      cantidad: 1,
      precio_unitario: 145000,
      total: 145000,
      abono: 145000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
      fecha: today,
      estado_entrega: 'pendiente',
    } as unknown as VentaExpress,
  ];

  const ordenes: OrdenTrabajo[] = [
    {
      id: 'qa-ot-1',
      numero_ot: 'OT-QA-201',
      cliente_nombre: 'Studio Nova',
      item_nombre: 'Prototipo Carcasa IoT',
      nombre_item: 'Prototipo Carcasa IoT',
      cantidad: 2,
      estado: 'Imprimiendo',
      fecha_creacion: today,
      total: 320000,
      abono: 160000,
      saldo_pendiente: 160000,
      estado_pago: 'Abono Parcial',
    } as unknown as OrdenTrabajo,
    {
      id: 'qa-ot-2',
      numero_ot: 'OT-QA-202',
      cliente_nombre: 'Laura Mendoza',
      item_nombre: 'Figura Dragón 18cm',
      nombre_item: 'Figura Dragón 18cm',
      cantidad: 1,
      estado: 'Curado',
      fecha_creacion: today,
      total: 240000,
      abono: 120000,
      saldo_pendiente: 120000,
      estado_pago: 'Abono Parcial',
    } as unknown as OrdenTrabajo,
    {
      id: 'qa-ot-3',
      numero_ot: 'OT-QA-203',
      cliente_nombre: 'Camilo Herrera',
      item_nombre: 'Lote Llaveros Evento',
      nombre_item: 'Lote Llaveros Evento',
      cantidad: 20,
      estado: 'Listo para Entrega',
      fecha_creacion: today,
      total: 360000,
      abono: 360000,
      saldo_pendiente: 0,
      estado_pago: 'Pagado Total',
    } as unknown as OrdenTrabajo,
  ];

  const cuentas: CuentaCobro[] = [
    {
      id: 'qa-cc-1',
      numero_cuenta: 'CC-QA-01',
      cliente_nombre: 'Studio Nova',
      concepto: 'Anticipo Prototipo Carcasa IoT',
      total: 320000,
      abono: 0,
      saldo_pendiente: 320000,
      estado_pago: 'Sin Pago ($0)',
      fecha_emision: today,
    } as unknown as CuentaCobro,
    {
      id: 'qa-cc-2',
      numero_cuenta: 'CC-QA-02',
      cliente_nombre: 'Laura Mendoza',
      concepto: 'Saldo Figura Dragón 18cm',
      total: 240000,
      abono: 120000,
      saldo_pendiente: 120000,
      estado_pago: 'Abono Parcial',
      fecha_emision: today,
    } as unknown as CuentaCobro,
  ];

  const tareas: TareaEquipo[] = [
    {
      id: 'qa-t1',
      titulo: 'Calibrar cama caliente Bambu P1S',
      asignado_a: 'Juan',
      tipo: 'puntual',
      prioridad: 'urgente',
      completada: false,
      fecha_creacion: today,
    },
    {
      id: 'qa-t2',
      titulo: 'Aplicar primer a Figura Dragón',
      asignado_a: 'Wendy',
      tipo: 'puntual',
      prioridad: 'alta',
      completada: false,
      fecha_creacion: today,
    },
    {
      id: 'qa-t3',
      titulo: 'Revisar cierres semanales Bre-B',
      asignado_a: 'Germán',
      tipo: 'periodica',
      prioridad: 'media',
      completada: false,
      fecha_creacion: today,
    },
  ];

  const solicitudesInsumos: SolicitudInsumo[] = [
    {
      id: 'qa-sos-1',
      insumo_nombre: 'PETG Grafito Mate 1kg',
      cantidad: 2,
      unidad: 'bobinas',
      urgencia: 'urgente',
      solicitado_por: 'Juan',
      encargado_compra: 'Germán',
      estado: 'pendiente',
      fecha_solicitud: today,
    },
  ];

  const calendarEvents: CalendarEvent[] = [
    {
      id: 'qa-ev-1',
      titulo: 'Reunión revisión prototipos Studio Nova',
      tipo_evento: 'reunion_cliente',
      fecha_inicio: `${today}T10:00:00`,
      fecha_fin: `${today}T10:45:00`,
      estado: 'programado',
    } as unknown as CalendarEvent,
    {
      id: 'qa-ev-2',
      titulo: 'Entrega Lote Llaveros Evento',
      tipo_evento: 'entrega_pedido',
      fecha_inicio: `${today}T15:30:00`,
      fecha_fin: `${today}T16:00:00`,
      estado: 'programado',
    } as unknown as CalendarEvent,
  ];

  return {
    operatorName,
    usuarios,
    clientes,
    proveedores,
    resinas,
    filamentos,
    insumos,
    productosStock,
    cotizaciones,
    ventasExpress,
    ordenes,
    cuentas,
    tareas,
    solicitudesInsumos,
    calendarEvents,
  };
}
