import type { ConfiguracionTaller, TabType } from '../../../types';
import type { ExecutiveKpiReport } from '../../../utils/executiveKpiHelper';

export type WorkflowAreaTone = 'ventas' | 'taller' | 'stock' | 'cartera' | 'caja' | 'alerta';

export interface WorkflowNode {
  id: string;
  paso: string;
  titulo: string;
  subtitulo: string;
  rol: 'Germán' | 'Wendy' | 'Juan' | 'Equipo / Sistema';
  area: WorkflowAreaTone;
  color: string;
  bg: string;
  border: string;
  tabDestino?: TabType;
  descripcionGerencial: string;
  tablasSupabase: string[];
  kpiImpactado: string;
  decisionBifurcacion?: {
    condicion: string;
    rutaSi: string;
    rutaNo: string;
  };
}

export interface WorkflowDiagramSpec {
  id: 'cotizacion_a_caja' | 'pos_2_0' | 'cartera_a_favor' | 'radar_taller_7am';
  titulo: string;
  subtitulo: string;
  objetivoGerencial: string;
  nodos: WorkflowNode[];
}

export const AREA_COLORS: Record<WorkflowAreaTone, { label: string; color: string; bg: string; border: string }> = {
  ventas: { label: 'Comercial / Cotización / POS', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.45)' },
  taller: { label: 'Taller & Producción 3D', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.14)', border: 'rgba(168, 85, 247, 0.45)' },
  stock: { label: 'Inventario & Vitrina', color: '#22d3ee', bg: 'rgba(6, 182, 212, 0.14)', border: 'rgba(6, 182, 212, 0.45)' },
  cartera: { label: 'Cartera & Fiados', color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.45)' },
  caja: { label: 'Caja, Bre-B & Margen Real', color: '#34d399', bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.45)' },
  alerta: { label: 'Radar >3 Días & Control', color: '#f87171', bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.45)' }
};

export const WORKFLOW_DIAGRAMS: WorkflowDiagramSpec[] = [
  {
    id: 'cotizacion_a_caja',
    titulo: '1. Cotización ➔ Taller ➔ Cartera ➔ Caja',
    subtitulo: 'Ruta completa de un pedido personalizado desde que se cotiza hasta el cobro final',
    objetivoGerencial: 'Evitar cotizaciones huérfanas, garantizar el 50% de anticipo antes de gastar resina y cerrar el recaudo en Cartera.',
    nodos: [
      {
        id: 'cot-1',
        paso: 'PASO 1',
        titulo: 'Crear Cotización 3D',
        subtitulo: 'Se asigna dueño automático al usuario logueado',
        rol: 'Germán',
        area: 'ventas',
        color: '#38bdf8',
        bg: AREA_COLORS.ventas.bg,
        border: AREA_COLORS.ventas.border,
        tabDestino: 'cotizador',
        descripcionGerencial: 'Toda cotización calcula costos reales 3DPCC (resina/filamento, energía, repuestos, pintura) y queda registrada a nombre del vendedor activo para seguimiento.',
        tablasSupabase: ['cotizaciones', 'cotizacion_items', 'clientes'],
        kpiImpactado: 'Tasa de conversión de cotizaciones (%)',
        decisionBifurcacion: {
          condicion: '¿Cliente aprueba en <= 3 días?',
          rutaSi: 'Pasa a Anticipo 50% y Taller (Paso 2)',
          rutaNo: 'Semáforo 🔴 en Radar >3d y seguimiento WhatsApp'
        }
      },
      {
        id: 'cot-2',
        paso: 'PASO 2',
        titulo: 'Aprobación & Anticipo 50%',
        subtitulo: 'Bloquea financiamiento propio con caja del cliente',
        rol: 'Wendy',
        area: 'caja',
        color: '#34d399',
        bg: AREA_COLORS.caja.bg,
        border: AREA_COLORS.caja.border,
        tabDestino: 'cotizaciones',
        descripcionGerencial: 'Antes de consumir material, el cliente abona idealmente 50% por Bre-B (0090778625) o Nequi. El sistema registra el recaudo en abonos_pagos sin duplicados.',
        tablasSupabase: ['abonos_pagos', 'cuentas_cobro', 'cotizaciones'],
        kpiImpactado: 'Tasa de recaudo anticipado (%) y flujo de caja operativo'
      },
      {
        id: 'cot-3',
        paso: 'PASO 3',
        titulo: 'Generación de OTs en Taller',
        subtitulo: 'Responsable planta: Juan • STL: Germán',
        rol: 'Juan',
        area: 'taller',
        color: '#a855f7',
        bg: AREA_COLORS.taller.bg,
        border: AREA_COLORS.taller.border,
        tabDestino: 'workflow',
        descripcionGerencial: 'Cada pieza crea su Orden de Trabajo (OT) asignada a Juan en "En Cola". Si falta archivo 3D, Germán aparece en Modelado Pendiente.',
        tablasSupabase: ['ordenes_trabajo', 'consumos_reales_produccion'],
        kpiImpactado: 'Cola de impresión (OTs) y cumplimiento de tiempos'
      },
      {
        id: 'cot-4',
        paso: 'PASO 4',
        titulo: 'Acabados, Pintura y Calidad',
        subtitulo: 'Lavado/Curado ➔ Pintura (Wendy) ➔ Calidad (Germán)',
        rol: 'Wendy',
        area: 'taller',
        color: '#a855f7',
        bg: AREA_COLORS.taller.bg,
        border: AREA_COLORS.taller.border,
        tabDestino: 'workflow',
        descripcionGerencial: 'Se registran consumos reales de resina/filamento para descontar bodega con exactitud y comparar utilidad estimada vs utilidad real.',
        tablasSupabase: ['resinas', 'filamentos', 'insumos', 'ordenes_trabajo'],
        kpiImpactado: 'Consumo real vs estimado y alertas de material <= 200g'
      },
      {
        id: 'cot-5',
        paso: 'PASO 5',
        titulo: 'Cartera & Liquidación Final',
        subtitulo: 'Cobro del saldo 50% al entregar al cliente',
        rol: 'Wendy',
        area: 'cartera',
        color: '#fbbf24',
        bg: AREA_COLORS.cartera.bg,
        border: AREA_COLORS.cartera.border,
        tabDestino: 'cuentas',
        descripcionGerencial: 'Si queda saldo pendiente, aparece en Cuentas de Cobro con trazabilidad unificada (sin duplicar deuda entre Cotización, OT y Cuenta). Al cobrar se liquida en el ledger.',
        tablasSupabase: ['cuentas_cobro', 'abonos_pagos', 'ordenes_trabajo'],
        kpiImpactado: 'Cartera vencida (COP) y rotación de cobro'
      }
    ]
  },
  {
    id: 'pos_2_0',
    titulo: '2. POS 2.0: Multi-Producto, Parciales y Fiado',
    subtitulo: 'Ventas rápidas con varios productos, stock inmediato y producción enlazada',
    objetivoGerencial: 'Entregar al cliente lo que hay en vitrina hoy, mandar a producir solo lo faltante en OTs hermanas y controlar Fiados con fecha exacta.',
    nodos: [
      {
        id: 'pos-1',
        paso: 'PASO 1',
        titulo: 'Carrito Multi-Producto',
        subtitulo: 'Varios productos con foto y precio independiente',
        rol: 'Wendy',
        area: 'ventas',
        color: '#38bdf8',
        bg: AREA_COLORS.ventas.bg,
        border: AREA_COLORS.ventas.border,
        tabDestino: 'pos',
        descripcionGerencial: 'Un cliente puede comprar 2 Cascanueces + 1 Llavero + 1 Figura en una sola venta POS, cada uno con foto, precio y vínculo opcional a vitrina.',
        tablasSupabase: ['ventas_express', 'clientes'],
        kpiImpactado: 'Ticket promedio POS y Top Productos'
      },
      {
        id: 'pos-2',
        paso: 'PASO 2',
        titulo: 'Entrega Total, Parcial o Pendiente',
        subtitulo: 'Ejemplo Cascanueces: 2 vendidos = 1 stock + 1 OT',
        rol: 'Juan',
        area: 'stock',
        color: '#22d3ee',
        bg: AREA_COLORS.stock.bg,
        border: AREA_COLORS.stock.border,
        tabDestino: 'stock',
        descripcionGerencial: 'Si vendes 2 y tienes 1 en vitrina: el sistema descuenta exactamente 1 del stock físico y envía 1 unidad faltante a Taller automáticamente.',
        tablasSupabase: ['productos_stock', 'ventas_express'],
        kpiImpactado: 'Exactitud de inventario físico y rotación de vitrina',
        decisionBifurcacion: {
          condicion: '¿Quedan unidades pendientes por fabricar?',
          rutaSi: 'Crea 1 OT separada por cada ítem faltante, enlazadas al mismo lote',
          rutaNo: 'Cierre directo en mostrador sin cola en Taller'
        }
      },
      {
        id: 'pos-3',
        paso: 'PASO 3',
        titulo: 'OTs Enlazadas en Taller',
        subtitulo: 'Mismo lote visible: Lote POS-XXX (1/2) • Hermana OT-YYY',
        rol: 'Juan',
        area: 'taller',
        color: '#a855f7',
        bg: AREA_COLORS.taller.bg,
        border: AREA_COLORS.taller.border,
        tabDestino: 'workflow',
        descripcionGerencial: 'Producción ve qué pieza va en cada OT pero sabe que pertenecen al mismo pedido del cliente para coordinar pintura y empaque conjunto.',
        tablasSupabase: ['ordenes_trabajo'],
        kpiImpactado: 'Unidades faltantes por entregar y OTs enlazadas'
      },
      {
        id: 'pos-4',
        paso: 'PASO 4',
        titulo: 'Pago Completo, Abono o Fiado / Crédito',
        subtitulo: 'Modalidad Fiado exige fecha pactada de pago',
        rol: 'Germán',
        area: 'cartera',
        color: '#fbbf24',
        bg: AREA_COLORS.cartera.bg,
        border: AREA_COLORS.cartera.border,
        tabDestino: 'cuentas',
        descripcionGerencial: 'Cuando se fía a un cliente de confianza, queda marcado en púrpura (🤝 Fiado / Crédito) con su fecha pactada tanto en POS como en Cartera.',
        tablasSupabase: ['ventas_express', 'abonos_pagos'],
        kpiImpactado: 'Cartera Fiada (COP) y cobros vencidos'
      },
      {
        id: 'pos-5',
        paso: 'PASO 5',
        titulo: 'PDF Detallado o Rollback Seguro',
        subtitulo: 'Recibo Carta/80mm + Devolución íntegra si se cancela',
        rol: 'Equipo / Sistema',
        area: 'caja',
        color: '#34d399',
        bg: AREA_COLORS.caja.bg,
        border: AREA_COLORS.caja.border,
        tabDestino: 'pos',
        descripcionGerencial: 'El recibo muestra producto por producto lo ya entregado y lo que sigue en taller. Si el cliente cancela, el modal de rollback devuelve stock entregado, cancela OTs hermanas y registra devolución si hubo abono.',
        tablasSupabase: ['ventas_express', 'productos_stock', 'ordenes_trabajo', 'egresos_taller'],
        kpiImpactado: 'Integridad contable y cero stock fantasma'
      }
    ]
  },
  {
    id: 'cartera_a_favor',
    titulo: '3. Cómo Usar la Cartera a Nuestro Favor',
    subtitulo: 'Estrategia financiera para financiar inventario, evitar morosidad y proteger caja',
    objetivoGerencial: 'Convertir Cuentas de Cobro y Fiados en capital de trabajo predecible sin frenar ventas ni descapitalizar el taller.',
    nodos: [
      {
        id: 'car-1',
        paso: 'REGLA 1',
        titulo: 'Anticipo 50% Paga Materiales',
        subtitulo: 'El taller nunca financia resina/filamento de su bolsillo',
        rol: 'Germán',
        area: 'caja',
        color: '#34d399',
        bg: AREA_COLORS.caja.bg,
        border: AREA_COLORS.caja.border,
        tabDestino: 'cotizador',
        descripcionGerencial: 'Con costos típicos entre 30% y 45% del precio final, cobrar 50% de anticipo cubre 100% de materiales y energía antes de encender la impresora.',
        tablasSupabase: ['cotizaciones', 'abonos_pagos'],
        kpiImpactado: 'Tasa de recaudo inicial >= 50%'
      },
      {
        id: 'car-2',
        paso: 'REGLA 2',
        titulo: 'Crédito / Fiado Solo con Fecha Pactada',
        subtitulo: 'Sin fecha no hay control ni recordatorio automático',
        rol: 'Wendy',
        area: 'cartera',
        color: '#fbbf24',
        bg: AREA_COLORS.cartera.bg,
        border: AREA_COLORS.cartera.border,
        tabDestino: 'cuentas',
        descripcionGerencial: 'Todo saldo fiado (manual o convertido automáticamente al iniciar trabajo en POS/Cotización/Taller sin 50% de anticipo) queda con fecha límite acordada (+7 días calendario si no tiene fecha previa) y con una sola confirmación sin alertas repetitivas.',
        tablasSupabase: ['ventas_express', 'cuentas_cobro'],
        kpiImpactado: 'Cartera en Fiado vs Tope de crédito saludable'
      },
      {
        id: 'car-3',
        paso: 'REGLA 3',
        titulo: 'Cobro Preventivo (Antes de Vencer)',
        subtitulo: 'Recordatorio Bre-B 0090778625 con 1 clic en Cartera',
        rol: 'Wendy',
        area: 'cartera',
        color: '#38bdf8',
        bg: AREA_COLORS.ventas.bg,
        border: AREA_COLORS.ventas.border,
        tabDestino: 'cuentas',
        descripcionGerencial: 'Al revisar las alertas amarillas ("Próximo a vencer") y rojas ("Hoy / Vencido") en Cuentas de Cobro, se envía el recordatorio formal por WhatsApp + Correo antes de acumular mora.',
        tablasSupabase: ['registro_notificaciones', 'cuentas_cobro'],
        kpiImpactado: 'Reducción de cobros vencidos > 0 días'
      },
      {
        id: 'car-4',
        paso: 'REGLA 4',
        titulo: 'Retención de Entrega si Hay Saldo Alto',
        subtitulo: 'Validar pago 100% antes de despachar OT Lista',
        rol: 'Juan',
        area: 'alerta',
        color: '#f87171',
        bg: AREA_COLORS.alerta.bg,
        border: AREA_COLORS.alerta.border,
        tabDestino: 'workflow',
        descripcionGerencial: 'La tarjeta OT en Taller muestra en rojo/amarillo o púrpura cuánto resta por pagar. Si no es Fiado aprobado, se solicita comprobante antes de entregar.',
        tablasSupabase: ['ordenes_trabajo'],
        kpiImpactado: 'Cero fugas en entregas presenciales'
      },
      {
        id: 'car-5',
        paso: 'REGLA 5',
        titulo: 'Reinversión en Stock Rotativo',
        subtitulo: 'Usar liquidez recaudada para vitrina de alta demanda',
        rol: 'Germán',
        area: 'stock',
        color: '#22d3ee',
        bg: AREA_COLORS.stock.bg,
        border: AREA_COLORS.stock.border,
        tabDestino: 'finanzas',
        descripcionGerencial: 'El Balance de Finanzas cruza ingresos recaudados vs Top Productos del POS para producir más unidades de lo que más rota (ej. Cascanueces) en tiempos libres de impresora.',
        tablasSupabase: ['productos_stock', 'produccion_interna'],
        kpiImpactado: 'Valor inventario en vitrina y margen neto real'
      }
    ]
  },
  {
    id: 'radar_taller_7am',
    titulo: '4. Radar >3 Días, Cola Juan & Briefing 7:00 AM',
    subtitulo: 'Eliminación de pedidos huérfanos mediante semáforo visual y WhatsApp automático',
    objetivoGerencial: 'Ninguna cotización, POS ni orden de taller pasa más de 3 días sin movimiento sin alertar a su responsable y al grupo.',
    nodos: [
      {
        id: 'rad-1',
        paso: 'PASO 1',
        titulo: 'Tracking Automático de Actividad',
        subtitulo: 'Triggers en Supabase actualizan ultima_actividad_at',
        rol: 'Equipo / Sistema',
        area: 'stock',
        color: '#22d3ee',
        bg: AREA_COLORS.stock.bg,
        border: AREA_COLORS.stock.border,
        tabDestino: 'workflow',
        descripcionGerencial: 'Cada edición, abono o cambio de etapa actualiza automáticamente ultima_actividad_at en cotizaciones, ventas_express y ordenes_trabajo.',
        tablasSupabase: ['cotizaciones', 'ventas_express', 'ordenes_trabajo'],
        kpiImpactado: 'Trazabilidad real de envejecimiento de cola'
      },
      {
        id: 'rad-2',
        paso: 'PASO 2',
        titulo: 'Semáforo Visual en Kanban y Radar',
        subtitulo: '🟢 0-1d • 🟡 2-3d/Diseño • 🔴 >3d sin mov. • 🔵 Listo',
        rol: 'Juan',
        area: 'alerta',
        color: '#f87171',
        bg: AREA_COLORS.alerta.bg,
        border: AREA_COLORS.alerta.border,
        tabDestino: 'workflow',
        descripcionGerencial: 'En Taller -> "Radar & Cola", Juan ve exactamente qué le falta imprimir y Germán ve sus modelados pendientes y cotizaciones huérfanas con alertas rojas.',
        tablasSupabase: ['ordenes_trabajo', 'cotizaciones', 'ventas_express'],
        kpiImpactado: 'OTs estancadas >3 días y backlog de impresión'
      },
      {
        id: 'rad-3',
        paso: 'PASO 3',
        titulo: 'Briefing Automático 7:00 AM (Cron)',
        subtitulo: 'Supabase pg_cron (12:00 UTC) dispara Edge Function',
        rol: 'Equipo / Sistema',
        area: 'taller',
        color: '#a855f7',
        bg: AREA_COLORS.taller.bg,
        border: AREA_COLORS.taller.border,
        tabDestino: 'tareas',
        descripcionGerencial: 'Todos los días a las 7:00 AM hora Colombia se envían 3 mensajes privados (Germán, Wendy, Juan) y 2 resúmenes grupales (General y Taller) con cartera, >3d y cola de impresión.',
        tablasSupabase: ['registro_notificaciones', 'usuarios_taller', 'configuracion_taller'],
        kpiImpactado: 'Cumplimiento diario de seguimiento < 24h'
      },
      {
        id: 'rad-4',
        paso: 'PASO 4',
        titulo: 'Ejecución Diaria sin Huérfanos',
        subtitulo: 'Cada integrante gestiona su lista antes de cerrar el día',
        rol: 'Germán',
        area: 'caja',
        color: '#34d399',
        bg: AREA_COLORS.caja.bg,
        border: AREA_COLORS.caja.border,
        tabDestino: 'tareas',
        descripcionGerencial: 'Al cerrar las alertas rojas >3d se recupera venta perdida en cotizaciones, se acelera la entrega de OTs pendientes y mejora la rotación de caja.',
        tablasSupabase: ['tareas_equipo', 'registro_notificaciones'],
        kpiImpactado: 'Conversión comercial y velocidad de entrega (Lead Time)'
      }
    ]
  }
];

export const ROLES_PLAYBOOK = [
  {
    nombre: 'Germán (Dirección, Modelado 3D & Ventas)',
    color: '#38bdf8',
    responsabilidades: [
      'Modelar y validar archivos STL de OTs marcadas en "Modelado Pendiente".',
      'Revisar cotizaciones propias >3 días sin actividad y hacer cierre comercial.',
      'Aprobar Control de Calidad antes de pasar a "Listo para Entrega".',
      'Supervisar Balance Financiero, márgenes reales 3DPCC y aprobación de Fiados altos.'
    ]
  },
  {
    nombre: 'Wendy (Pintura, Acabados, Compras S.O.S & Cartera)',
    color: '#fbbf24',
    responsabilidades: [
      'Ejecutar Pintura y Armado de piezas curadas en taller.',
      'Registrar ventas POS Express (entregas completas/parciales) y cotizaciones asignadas.',
      'Gestionar Cartera diaria: cobros vencidos, Fiados con fecha pactada y conciliación Bre-B/Nequi.',
      'Gestionar órdenes S.O.S de Insumos cuando resinas/filamentos bajen de 200g o insumos de 2 und.'
    ]
  },
  {
    nombre: 'Juan (Jefe de Taller, Impresión 3D & Vitrina)',
    color: '#a855f7',
    responsabilidades: [
      'Revisar cada mañana la pestaña Taller -> "Radar & Cola" y el mensaje de 7:00 AM.',
      'Imprimir todas las OTs con STL listo ("En Cola" -> "Imprimiendo" -> "Lavado y Curado").',
      'Registrar consumos reales al terminar cada impresión para descontar resina/filamento exactos.',
      'Mantener surtida la vitrina de Stock Físico y validar entregas en mostrador.'
    ]
  }
];

export const KPI_DICTIONARY = [
  {
    nombre: 'Tasa de Recaudo (%)',
    formula: '(Total Recaudado / Total Facturado) x 100',
    meta: '>= 70% saludable (50% anticipo + 50% entrega)',
    alerta: '< 50% indica exceso de crédito o cobros atrasados',
    decision: 'Frenar nuevos fiados sin fecha y lanzar campaña de cobro Bre-B en Cuentas de Cobro.'
  },
  {
    nombre: 'Cartera en Fiado / Crédito (COP)',
    formula: 'Suma de saldo_pendiente donde es_fiado = true',
    meta: '<= 20% de las ventas mensuales',
    alerta: 'Si supera 25% o hay fechas vencidas sin abono',
    decision: 'Priorizar recordatorio con link/recibo PDF y exigir abono 50% en próximos encargos.'
  },
  {
    nombre: 'Procesos Estancados (> 3 días)',
    formula: 'Cotizaciones Borrador/Enviada + POS activos + OTs activas con > 3 días sin ultima_actividad_at',
    meta: '0 estancados en rojo 🔴',
    alerta: '>= 3 procesos 🔴 en la misma semana',
    decision: 'Reasignar dueño o cerrar/descartar cotizaciones frías; desbloquear STL en taller.'
  },
  {
    nombre: 'Cola de Impresión Pendiente (Juan)',
    formula: 'OTs activas en "En Cola" o "Imprimiendo" con archivo STL listo',
    meta: 'Flujo continuo sin piezas > 3 días en En Cola',
    alerta: 'Piezas acumuladas con semaforo 🔴 o falta de resina/filamento',
    decision: 'Reprogramar máquinas SLA/FDM o emitir S.O.S Insumos urgente a Wendy.'
  },
  {
    nombre: 'Entregas Parciales y Faltantes POS',
    formula: 'Suma de unidades vendidas aún pendientes de fabricación (cantidad - cantidad_entregada)',
    meta: '100% con OT enlazada en Taller',
    alerta: 'Faltantes sin fecha de entrega o con > 3 días en espera',
    decision: 'Priorizar OTs hermanas vinculadas al mismo POS para completar pedido del cliente.'
  },
  {
    nombre: 'Salud de Inventario y Bodega',
    formula: 'Productos vitrina en 0, resinas/filamentos <= 200g e insumos <= 2',
    meta: '0 agotados en productos de alta rotación (Top Productos)',
    alerta: 'Top productos sin stock obliga a entregar parcial o perder venta inmediata',
    decision: 'Producir lote interno de reposición de los Top 5 productos en tiempos libres.'
  }
];

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWorkflowSvgHtml(spec: WorkflowDiagramSpec): string {
  const nodeW = 190;
  const gap = 36;
  const totalW = spec.nodos.length * nodeW + (spec.nodos.length - 1) * gap + 24;
  const height = 148;

  const nodesSvg = spec.nodos
    .map((n, idx) => {
      const x = 12 + idx * (nodeW + gap);
      const y = 16;
      const arrow =
        idx < spec.nodos.length - 1
          ? `<line x1="${x + nodeW}" y1="${y + 52}" x2="${x + nodeW + gap - 6}" y2="${y + 52}" stroke="#38bdf8" stroke-width="2.5" marker-end="url(#arrow-${spec.id})" />`
          : '';
      return `
        <g>
          <rect x="${x}" y="${y}" width="${nodeW}" height="106" rx="12" fill="#131c2e" stroke="${n.color}" stroke-width="2" />
          <rect x="${x}" y="${y}" width="${nodeW}" height="24" rx="10" fill="${n.color}" fill-opacity="0.2" />
          <text x="${x + 10}" y="${y + 16}" fill="${n.color}" font-size="10" font-weight="800" font-family="Inter, sans-serif">${escapeHtml(n.paso)} • ${escapeHtml(n.rol)}</text>
          <text x="${x + 10}" y="${y + 44}" fill="#ffffff" font-size="11.5" font-weight="800" font-family="Outfit, sans-serif">${escapeHtml(n.titulo.slice(0, 26))}</text>
          <text x="${x + 10}" y="${y + 62}" fill="#94a3b8" font-size="9.5" font-family="Inter, sans-serif">${escapeHtml(n.subtitulo.slice(0, 32))}</text>
          <text x="${x + 10}" y="${y + 88}" fill="${n.color}" font-size="9" font-weight="700" font-family="Inter, sans-serif">KPI: ${escapeHtml(n.kpiImpactado.slice(0, 28))}</text>
        </g>
        ${arrow}
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${totalW} ${height}" width="100%" style="max-width:${totalW}px;height:auto;display:block;margin:8px 0;" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <marker id="arrow-${spec.id}" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8" />
      </marker>
    </defs>
    ${nodesSvg}
  </svg>`;
}

/**
 * Construye el guion estructurado listo para copiar y pegar en Canva Docs / Presentaciones.
 */
export function buildCanvaOutlineText(report: ExecutiveKpiReport): string {
  const { ingresosPagos, produccionFaltantes, inventario } = report;
  const flowsText = WORKFLOW_DIAGRAMS.map(
    w =>
      `### ${w.titulo}\nObjetivo: ${w.objetivoGerencial}\n` +
      w.nodos.map(n => `  ${n.paso} (${n.rol}): ${n.titulo} -> KPI: ${n.kpiImpactado}`).join('\n')
  ).join('\n\n');

  return `PRESENTACIÓN GERENCIAL — WJGEEKS 3D PRO (${report.fechaCorte})
Paleta Oficial: Fondo #070A10 | Tarjetas #131C2E | Azul #1B62B1 | Cyan #38BDF8 | Verde #10B981 | Ámbar #F59E0B | Púrpura #8B5CF6 | Rojo #EF4444

SLIDE 1: PORTADA & KPIs EN VIVO
- Total Facturado: $${ingresosPagos.totalFacturado.toLocaleString('es-CO')} COP
- Total Recaudado: $${ingresosPagos.totalRecaudado.toLocaleString('es-CO')} COP (${ingresosPagos.tasaRecaudoPct}%)
- Cartera por Cobrar: $${ingresosPagos.totalPorCobrar.toLocaleString('es-CO')} COP (Fiados: $${ingresosPagos.totalFiadosCOP.toLocaleString('es-CO')} COP)
- Cola Impresión Juan: ${produccionFaltantes.colaImpresionJuan} OTs | Faltantes POS: ${produccionFaltantes.unidadesFaltantesEntregaPOS} und.
- Alertas >3 días sin actividad: ${produccionFaltantes.cotizacionesHuerfanas3d} Cotiz. | ${produccionFaltantes.posEstancadas3d} POS | ${produccionFaltantes.otsEstancadas3d} OTs
- Inventario Crítico: ${inventario.productosAgotados} vitrina agotados | ${inventario.resinasCriticas} resinas <=200g | ${inventario.filamentosCriticos} filamentos <=200g

SLIDES 2-5: DIAGRAMAS DE FLUJO DINÁMICOS
${flowsText}

SLIDE 6: ROLES DEL EQUIPO (GERMÁN, WENDY, JUAN) & CARTERA A FAVOR
${ROLES_PLAYBOOK.map(r => `* ${r.nombre}: ${r.responsabilidades.join(' / ')}`).join('\n')}`;
}

/**
 * Genera el Manual Gerencial HTML 100% autocontenido y portable (descargable o imprimible).
 */
export function buildPortableManualHtml(
  report: ExecutiveKpiReport,
  config?: ConfiguracionTaller | null
): string {
  const { ingresosPagos, cartera, produccionFaltantes, productos, inventario } = report;
  const flowsHtml = WORKFLOW_DIAGRAMS.map(
    spec => `
      <section class="card">
        <h2>${escapeHtml(spec.titulo)}</h2>
        <p class="muted">${escapeHtml(spec.subtitulo)} — <strong>Meta gerencial:</strong> ${escapeHtml(spec.objetivoGerencial)}</p>
        <div class="svg-wrap">${buildWorkflowSvgHtml(spec)}</div>
        <div class="steps-grid">
          ${spec.nodos
            .map(
              n => `
            <div class="step-box" style="border-left:4px solid ${n.color}">
              <div class="step-head"><span style="color:${n.color}">${escapeHtml(n.paso)}</span> • <strong>${escapeHtml(n.rol)}</strong></div>
              <div class="step-title">${escapeHtml(n.titulo)}</div>
              <p>${escapeHtml(n.descripcionGerencial)}</p>
              ${
                n.decisionBifurcacion
                  ? `<div class="branch">🔀 <strong>${escapeHtml(n.decisionBifurcacion.condicion)}</strong><br/>✅ Sí: ${escapeHtml(n.decisionBifurcacion.rutaSi)}<br/>⚠️ No: ${escapeHtml(n.decisionBifurcacion.rutaNo)}</div>`
                  : ''
              }
              <div class="meta-line">📊 KPI: ${escapeHtml(n.kpiImpactado)} • 🗄️ ${escapeHtml(n.tablasSupabase.join(', '))}</div>
            </div>`
            )
            .join('')}
        </div>
      </section>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Manual Gerencial y Flujos Dinámicos — WJGEEKS 3D PRO (${escapeHtml(report.fechaCorte)})</title>
<style>
  body { margin: 0; font-family: 'Inter', system-ui, sans-serif; background: #070a10; color: #f8fafc; line-height: 1.5; }
  .wrap { max-width: 1120px; margin: 0 auto; padding: 28px 20px 60px; }
  header { background: linear-gradient(135deg, #0d131f 0%, #131c2e 100%); border: 1px solid rgba(56,189,248,0.35); border-radius: 16px; padding: 24px; margin-bottom: 20px; }
  h1 { margin: 0 0 6px; font-size: 1.65rem; color: #fff; }
  h2 { margin: 0 0 8px; font-size: 1.2rem; color: #38bdf8; }
  .muted { color: #94a3b8; font-size: 0.9rem; margin: 0 0 12px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-bottom: 20px; }
  .kpi { background: #131c2e; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 14px; }
  .kpi-label { font-size: 0.74rem; color: #94a3b8; text-transform: uppercase; font-weight: 700; }
  .kpi-val { font-size: 1.4rem; font-weight: 800; margin: 4px 0; }
  .card { background: #0d131f; border: 1px solid rgba(255,255,255,0.09); border-radius: 14px; padding: 20px; margin-bottom: 18px; page-break-inside: avoid; }
  .svg-wrap { overflow-x: auto; background: #070a10; border-radius: 10px; padding: 10px; border: 1px solid rgba(255,255,255,0.06); }
  .steps-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; margin-top: 12px; }
  .step-box { background: #131c2e; border-radius: 10px; padding: 12px; font-size: 0.84rem; }
  .step-head { font-size: 0.75rem; color: #cbd5e1; margin-bottom: 4px; }
  .step-title { font-weight: 800; color: #fff; font-size: 0.95rem; margin-bottom: 4px; }
  .branch { background: rgba(56,189,248,0.08); border: 1px solid rgba(56,189,248,0.25); border-radius: 8px; padding: 6px 8px; font-size: 0.76rem; margin: 6px 0; color: #e2e8f0; }
  .meta-line { font-size: 0.72rem; color: #94a3b8; margin-top: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 0.84rem; margin-top: 8px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid rgba(255,255,255,0.08); text-align: left; }
  th { color: #38bdf8; font-size: 0.75rem; text-transform: uppercase; }
  @media print {
    body { background: #fff; color: #0f172a; }
    .card, .kpi, header { background: #fff; color: #0f172a; border-color: #cbd5e1; }
    .step-box { background: #f8fafc; color: #0f172a; border: 1px solid #cbd5e1; }
    .step-title, h1 { color: #0f172a; }
    .muted, .meta-line { color: #475569; }
  }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>📘 Manual Gerencial, Flujos Dinámicos &amp; KPIs — WJGEEKS 3D PRO</h1>
      <p class="muted">Corte al <strong>${escapeHtml(report.fechaCorte)}</strong> • Bre-B Oficial: <strong>${escapeHtml(config?.bre_b || '0090778625')}</strong> • Contacto: ${escapeHtml(config?.telefono_contacto || '+57 320 2796115')}</p>
    </header>

    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Facturado Acumulado</div><div class="kpi-val" style="color:#38bdf8">$${ingresosPagos.totalFacturado.toLocaleString('es-CO')}</div><div class="muted">Recaudo: ${ingresosPagos.tasaRecaudoPct}% ($${ingresosPagos.totalRecaudado.toLocaleString('es-CO')})</div></div>
      <div class="kpi"><div class="kpi-label">Cartera &amp; Fiados</div><div class="kpi-val" style="color:#fbbf24">$${ingresosPagos.totalPorCobrar.toLocaleString('es-CO')}</div><div class="muted">Fiados: $${ingresosPagos.totalFiadosCOP.toLocaleString('es-CO')} (${ingresosPagos.cantidadFiados}) • Vencidos: ${ingresosPagos.cobrosVencidosCount}</div></div>
      <div class="kpi"><div class="kpi-label">Taller &amp; Faltantes</div><div class="kpi-val" style="color:#a855f7">${produccionFaltantes.colaImpresionJuan} en Cola</div><div class="muted">Faltantes POS: ${produccionFaltantes.unidadesFaltantesEntregaPOS} und. • Estancadas &gt;3d: ${produccionFaltantes.otsEstancadas3d} OTs</div></div>
      <div class="kpi"><div class="kpi-label">Stock &amp; Materiales</div><div class="kpi-val" style="color:#34d399">$${inventario.valorInventarioVitrinaCOP.toLocaleString('es-CO')}</div><div class="muted">Agotados vitrina: ${inventario.productosAgotados} • Resinas críticas: ${inventario.resinasCriticas} • S.O.S: ${inventario.solicitudesSOSAbiertas}</div></div>
    </div>

    ${flowsHtml}

    <section class="card">
      <h2>👥 Responsabilidades por Integrante (Germán, Wendy y Juan)</h2>
      <div class="steps-grid">
        ${ROLES_PLAYBOOK.map(
          r => `<div class="step-box" style="border-left:4px solid ${r.color}"><div class="step-title" style="color:${r.color}">${escapeHtml(r.nombre)}</div><ul>${r.responsabilidades.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>`
        ).join('')}
      </div>
    </section>

    <section class="card">
      <h2>📊 Diccionario Gerencial de KPIs &amp; Toma de Decisiones</h2>
      <table>
        <thead><tr><th>KPI</th><th>Fórmula</th><th>Meta Saludable</th><th>Decisión si está en Alerta</th></tr></thead>
        <tbody>
          ${KPI_DICTIONARY.map(
            k => `<tr><td><strong>${escapeHtml(k.nombre)}</strong></td><td>${escapeHtml(k.formula)}</td><td>${escapeHtml(k.meta)}</td><td>${escapeHtml(k.decision)}</td></tr>`
          ).join('')}
        </tbody>
      </table>
    </section>

    <section class="card">
      <h2>🏆 Top Productos y Top Deudores al Corte</h2>
      <div class="steps-grid">
        <div>
          <h3>Top Productos</h3>
          <table>
            <thead><tr><th>Producto</th><th>Und.</th><th>Ingresos</th><th>Faltan</th></tr></thead>
            <tbody>
              ${
                productos.topProductos.length === 0
                  ? '<tr><td colspan="4">Sin ventas registradas aún</td></tr>'
                  : productos.topProductos
                      .map(p => `<tr><td>${escapeHtml(p.nombre)}</td><td>${p.unidades}</td><td>$${p.ingresosCOP.toLocaleString('es-CO')}</td><td>${p.pendientes}</td></tr>`)
                      .join('')
              }
            </tbody>
          </table>
        </div>
        <div>
          <h3>Cartera Prioritaria (Top Deudores)</h3>
          <table>
            <thead><tr><th>Cliente</th><th>Saldo</th><th>Modalidad / Docs</th></tr></thead>
            <tbody>
              ${
                cartera.topDeudores.length === 0
                  ? '<tr><td colspan="3">Sin cartera pendiente</td></tr>'
                  : cartera.topDeudores
                      .map(d => `<tr><td>${escapeHtml(d.cliente)}</td><td>$${d.saldoPendienteCOP.toLocaleString('es-CO')}</td><td>${d.esFiado ? '🤝 Fiado ' : ''}${escapeHtml(d.documentos.join(', '))}</td></tr>`)
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </div>
</body>
</html>`;
}
