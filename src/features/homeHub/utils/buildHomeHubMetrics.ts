import { resolveStockAlert, type WjgAlertTone } from '../../../components/ui/alertSystem';
import { buildSeguimientoComercial } from '../../seguimientoComercial/utils/seguimientoComercialHelper';
import { loadEnviosLocal } from '../../envios/services/enviosService';
import {
  isCotizacionCanceled,
  isCotizacionClosed,
  isOrdenTrabajoClosed,
  isVentaExpressCanceled,
  isVentaExpressClosed,
} from '../../../utils/orderClosureHelper';
import type {
  HomeHubGroup,
  HomeHubLiveData,
  HomeHubModel,
  HomeHubSummaryStats,
  HomeModuleTile,
} from '../types/homeHub.types';

function formatCOPCompact(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  if (safe >= 1_000_000) {
    const m = (safe / 1_000_000).toFixed(safe % 1_000_000 === 0 ? 0 : 1);
    return `$${m.replace('.', ',')}M`;
  }
  return `$${safe.toLocaleString('es-CO')}`;
}

function resolveCountAlert(count: number, dangerThreshold: number, warningThreshold = 1): WjgAlertTone {
  if (count >= dangerThreshold) return 'danger';
  if (count >= warningThreshold) return 'warning';
  return 'success';
}

export function buildHomeHubModel(data: HomeHubLiveData): HomeHubModel {
  const cotizaciones = data.cotizaciones || [];
  const ventasExpress = data.ventasExpress || [];
  const ordenes = data.ordenes || [];
  const cuentas = data.cuentas || [];
  const productosStock = data.productosStock || [];
  const resinas = data.resinas || [];
  const filamentos = data.filamentos || [];
  const insumos = data.insumos || [];
  const tareas = data.tareas || [];
  const solicitudesInsumos = data.solicitudesInsumos || [];
  const calendarEvents = data.calendarEvents || [];
  const clientes = data.clientes || [];
  const proveedores = data.proveedores || [];
  const plantillasMensajes = data.plantillasMensajes || [];
  const herramientas = data.herramientas || [];
  const usuariosTaller = data.usuariosTaller || [];
  const draftPiecesCount = Math.max(0, Number(data.draftPiecesCount) || 0);

  // Cotizaciones abiertas y por responder
  const openQuotes = cotizaciones.filter(c => !isCotizacionClosed(c, ordenes) && !isCotizacionCanceled(c));
  const pendingQuotes = cotizaciones.filter(c => c.estado === 'Borrador' || c.estado === 'Enviada');
  const closedQuotes = cotizaciones.filter(c => isCotizacionClosed(c, ordenes));

  // Ventas POS activas y sin pagar
  const activePOS = ventasExpress.filter(v => !isVentaExpressClosed(v, ordenes) && !isVentaExpressCanceled(v));
  const unpaidPOS = activePOS.filter(v => (Number(v.saldo_pendiente) || 0) > 0);
  const closedPOS = ventasExpress.filter(v => isVentaExpressClosed(v, ordenes));

  // Órdenes de trabajo activas y listas para entrega
  const openOTs = ordenes.filter(o => !isOrdenTrabajoClosed(o, cotizaciones, ventasExpress));
  const readyToDeliverOTs = openOTs.filter(o => o.estado === 'Listo para Entrega');
  const activeOTs = openOTs.filter(o => o.estado !== 'Listo para Entrega');

  // Cuentas de cobro / cartera
  const pendingAccounts = cuentas.filter(c => (Number(c.saldo_pendiente) || 0) > 0);
  const pendingDebtsTotalCOP = pendingAccounts.reduce(
    (sum, c) => sum + Math.max(0, Number(c.saldo_pendiente) || 0),
    0
  );

  // Inventario físico (Stock vitrina)
  let productOutCount = 0;
  let productLowCount = 0;
  for (const prod of productosStock) {
    const state = resolveStockAlert({
      actual: Number(prod.stock_actual) || 0,
      minimo: prod.stock_minimo,
      tipo: 'producto',
    });
    if (state.tone === 'danger') productOutCount += 1;
    else if (state.tone === 'warning') productLowCount += 1;
  }

  // Materiales & insumos (Filamentos + Resinas + Insumos)
  let matOutCount = 0;
  let matLowCount = 0;
  for (const fil of filamentos) {
    if (fil.activo === false) continue;
    const state = resolveStockAlert({
      actual: Number(fil.stock_actual_g) || 0,
      tipo: 'filamento',
    });
    if (state.tone === 'danger') matOutCount += 1;
    else if (state.tone === 'warning') matLowCount += 1;
  }
  for (const ins of insumos) {
    if (ins.activo === false || ins.stock_actual === undefined || ins.stock_actual === null) continue;
    const state = resolveStockAlert({
      actual: Number(ins.stock_actual) || 0,
      tipo: 'insumo',
    });
    if (state.tone === 'danger') matOutCount += 1;
    else if (state.tone === 'warning') matLowCount += 1;
  }
  const activeResinasCount = resinas.filter(r => r.activo !== false).length;
  const activeFilamentosCount = filamentos.filter(f => f.activo !== false).length;
  const totalMaterialsCount = activeResinasCount + activeFilamentosCount;

  const stockOutCount = productOutCount + matOutCount;
  const stockAlertsCount = productOutCount + productLowCount + matOutCount + matLowCount;

  // Tareas y S.O.S de insumos
  const pendingTasks = tareas.filter(t => !t.completada);
  const urgentTasks = pendingTasks.filter(t => t.prioridad === 'urgente' || t.prioridad === 'alta');
  const pendingSupplies = solicitudesInsumos.filter(
    s => s.estado !== 'recibido' && s.estado !== 'cancelado'
  );
  const stoppedWorkshopSupplies = pendingSupplies.filter(s => s.urgencia === 'taller_detenido');

  // Calendario (próximos/hoy pendientes)
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayOrUpcomingEvents = calendarEvents.filter(
    ev => ev.estado !== 'cancelado' && ev.estado !== 'completado' && (ev.fecha_inicio || '').slice(0, 10) >= todayStr
  );
  const todayEventsCount = todayOrUpcomingEvents.filter(
    ev => (ev.fecha_inicio || '').slice(0, 10) === todayStr
  ).length;

  // Usuarios activos
  const activeUsersCount = usuariosTaller.filter(u => u.activo !== false).length;

  const summary: HomeHubSummaryStats = {
    activeOTsCount: activeOTs.length,
    readyToDeliverCount: readyToDeliverOTs.length,
    pendingQuotesCount: pendingQuotes.length,
    pendingDebtsCount: pendingAccounts.length,
    pendingDebtsTotalCOP,
    stockAlertsCount,
    stockOutCount,
    pendingTasksCount: pendingTasks.length,
    pendingSuppliesCount: pendingSupplies.length,
  };

  // Seguimiento comercial unificado y envíos locales en caché (cero llamadas de red)
  const seguimientoComercial = buildSeguimientoComercial({
    cotizaciones,
    ventasExpress,
    ordenes,
    incluirCerrados: false,
  });
  const enviosLocales = loadEnviosLocal();
  const enviosActivos = enviosLocales.filter(e => e.estado !== 'Entregado');
  const enviosConNovedad = enviosActivos.filter(e => e.estado === 'Novedad');
  const enviosPorEmpacar = enviosActivos.filter(e => e.estado === 'Por Empacar');
  const seguimientoAlertas =
    seguimientoComercial.resumen.criticos + seguimientoComercial.resumen.atencion;

  // --- Construcción de los 5 Hubs (cobertura 100% de las 23 pestañas) ---

  const ventasTiles: HomeModuleTile[] = [
    {
      id: 'ventas-cotizador',
      tab: 'cotizador',
      hub: 'ventas',
      title: 'Cotizador 3D',
      description: 'Calcula SLA, FDM, mano de obra y margen en tiempo real.',
      iconName: 'calculator',
      metricValue: draftPiecesCount > 0 ? String(draftPiecesCount) : 'Nuevo',
      metricLabel: draftPiecesCount > 0 ? 'pieza(s) en borrador' : 'listo para cotizar',
      alertTone: draftPiecesCount > 0 ? 'info' : 'neutral',
      alertBadge: draftPiecesCount > 0 ? `${draftPiecesCount} borrador` : undefined,
      keywords: ['cotizador', 'cotizar', 'precio', 'sla', 'fdm', 'resina', 'filamento', '3dpcc'],
    },
    {
      id: 'ventas-cotizaciones',
      tab: 'cotizaciones',
      hub: 'ventas',
      title: 'Cotizaciones',
      description: 'Seguimiento comercial, PDFs, pagos y aprobación a taller.',
      iconName: 'file-text',
      metricValue: String(pendingQuotes.length),
      metricLabel: `${openQuotes.length} abiertas`,
      alertTone: pendingQuotes.length > 0 ? 'warning' : 'success',
      alertBadge: pendingQuotes.length > 0 ? `${pendingQuotes.length} por responder` : 'Al día',
      keywords: ['cotizaciones', 'presupuesto', 'pdf', 'aprobar', 'comercial', 'ventas'],
    },
    {
      id: 'ventas-pos',
      tab: 'pos',
      hub: 'ventas',
      title: 'POS Express',
      description: 'Venta rápida de mostrador o WhatsApp con control de saldo.',
      iconName: 'zap',
      metricValue: String(activePOS.length),
      metricLabel: unpaidPOS.length > 0 ? `${unpaidPOS.length} con saldo` : 'pedidos activos',
      alertTone: unpaidPOS.length > 0 ? 'warning' : 'info',
      alertBadge: unpaidPOS.length > 0 ? `${unpaidPOS.length} por cobrar` : undefined,
      keywords: ['pos', 'venta', 'express', 'mostrador', 'caja', 'abono', 'entrega'],
    },
    {
      id: 'ventas-radar-comercial',
      tab: 'radar_comercial',
      hub: 'ventas',
      title: 'Seguimiento Comercial',
      description: 'Radar unificado de cotizaciones y POS con alertas de inactividad.',
      iconName: 'radar',
      metricValue: String(
        seguimientoAlertas > 0 ? seguimientoAlertas : seguimientoComercial.resumen.totalActivos
      ),
      metricLabel:
        seguimientoComercial.resumen.criticos > 0
          ? `${seguimientoComercial.resumen.criticos} crítico(s)`
          : seguimientoComercial.resumen.atencion > 0
            ? `${seguimientoComercial.resumen.atencion} en atención`
            : `${seguimientoComercial.resumen.totalActivos} activos`,
      alertTone:
        seguimientoComercial.resumen.criticos > 0
          ? 'danger'
          : seguimientoComercial.resumen.atencion > 0
            ? 'warning'
            : 'success',
      alertBadge:
        seguimientoComercial.resumen.criticos > 0
          ? `${seguimientoComercial.resumen.criticos} crítico(s)`
          : seguimientoComercial.resumen.atencion > 0
            ? `${seguimientoComercial.resumen.atencion} atención`
            : 'Al día',
      keywords: ['seguimiento', 'radar', 'comercial', 'inactividad', 'whatsapp', 'cotizaciones', 'pos'],
    },
    {
      id: 'ventas-envios',
      tab: 'envios',
      hub: 'ventas',
      title: 'Envíos Nacionales',
      description: 'Guías, transportadoras, rastreo WhatsApp y rótulo PDF A6 frágil.',
      iconName: 'truck',
      metricValue: String(enviosActivos.length),
      metricLabel:
        enviosConNovedad.length > 0
          ? `${enviosConNovedad.length} con novedad`
          : enviosPorEmpacar.length > 0
            ? `${enviosPorEmpacar.length} por empacar`
            : enviosActivos.length > 0
              ? 'en tránsito / despacho'
              : 'sin envíos activos',
      alertTone:
        enviosConNovedad.length > 0
          ? 'danger'
          : enviosPorEmpacar.length > 0
            ? 'warning'
            : enviosActivos.length > 0
              ? 'info'
              : 'neutral',
      alertBadge:
        enviosConNovedad.length > 0
          ? `${enviosConNovedad.length} novedad`
          : enviosPorEmpacar.length > 0
            ? `${enviosPorEmpacar.length} por empacar`
            : undefined,
      keywords: ['envios', 'envíos', 'guia', 'guía', 'transportadora', 'interrapidisimo', 'servientrega', 'despacho', 'rotulo', 'fragil'],
    },
  ];

  const tallerTiles: HomeModuleTile[] = [
    {
      id: 'taller-workflow',
      tab: 'workflow',
      hub: 'taller',
      title: 'Kanban OTs',
      description: 'Pipeline de producción por fases, consumos reales y entregas.',
      iconName: 'kanban',
      metricValue: String(activeOTs.length),
      metricLabel: readyToDeliverOTs.length > 0 ? `${readyToDeliverOTs.length} listas para entrega` : 'en producción',
      alertTone: readyToDeliverOTs.length > 0 ? 'success' : activeOTs.length > 0 ? 'info' : 'neutral',
      alertBadge: readyToDeliverOTs.length > 0 ? `${readyToDeliverOTs.length} lista(s)` : undefined,
      keywords: ['kanban', 'ot', 'ordenes', 'taller', 'produccion', 'impresion', 'pintura', 'entrega'],
    },
    {
      id: 'taller-tareas',
      tab: 'tareas',
      hub: 'taller',
      title: 'Tareas Taller',
      description: 'Pendientes del equipo y solicitudes S.O.S de insumos.',
      iconName: 'check-square',
      metricValue: String(pendingTasks.length),
      metricLabel: pendingSupplies.length > 0 ? `${pendingSupplies.length} S.O.S insumos` : 'pendientes',
      alertTone:
        stoppedWorkshopSupplies.length > 0
          ? 'danger'
          : urgentTasks.length > 0 || pendingSupplies.length > 0
            ? 'warning'
            : 'success',
      alertBadge:
        stoppedWorkshopSupplies.length > 0
          ? 'Taller detenido'
          : urgentTasks.length > 0
            ? `${urgentTasks.length} urgente(s)`
            : undefined,
      keywords: ['tareas', 'equipo', 'sos', 'insumos', 'pendientes', 'checklist'],
    },
    {
      id: 'taller-stock',
      tab: 'stock',
      hub: 'taller',
      title: 'Stock Vitrina',
      description: 'Figuras y productos listos para venta inmediata y bodega.',
      iconName: 'package',
      metricValue: String(productosStock.length),
      metricLabel:
        productOutCount > 0
          ? `${productOutCount} agotado(s)`
          : productLowCount > 0
            ? `${productLowCount} stock bajo`
            : 'disponibles',
      alertTone: productOutCount > 0 ? 'danger' : productLowCount > 0 ? 'warning' : 'success',
      alertBadge:
        productOutCount > 0
          ? `${productOutCount} agotado(s)`
          : productLowCount > 0
            ? `${productLowCount} bajo(s)`
            : 'Óptimo',
      keywords: ['stock', 'inventario', 'bodega', 'figuras', 'productos', 'vitrina'],
    },
    {
      id: 'taller-materiales',
      tab: 'materiales',
      hub: 'taller',
      title: 'Materiales & Filamentos',
      description: 'Resinas SLA, bobinas FDM e insumos técnicos con alertas.',
      iconName: 'layers',
      metricValue: String(totalMaterialsCount),
      metricLabel: `${activeResinasCount} resinas · ${activeFilamentosCount} filam.`,
      alertTone: matOutCount > 0 ? 'danger' : matLowCount > 0 ? 'warning' : 'success',
      alertBadge:
        matOutCount > 0
          ? `${matOutCount} agotado(s)`
          : matLowCount > 0
            ? `${matLowCount} bajo(s)`
            : 'Saludable',
      keywords: ['materiales', 'filamentos', 'resinas', 'insumos', 'bobinas', 'gramos'],
    },
    {
      id: 'taller-stl',
      tab: 'stl',
      hub: 'taller',
      title: 'Visor STL',
      description: 'Inspección 3D WebGL de medidas, volumen y envío al cotizador.',
      iconName: 'box',
      metricValue: '3D',
      metricLabel: 'visor interactivo',
      alertTone: 'purple',
      keywords: ['stl', 'visor', '3d', 'webgl', 'gcode', 'modelo', 'malla'],
    },
    {
      id: 'taller-calendario',
      tab: 'calendario',
      hub: 'taller',
      title: 'Calendario',
      description: 'Agenda operativa, reuniones Google Meet y alertas diarias.',
      iconName: 'calendar',
      metricValue: String(todayOrUpcomingEvents.length),
      metricLabel: todayEventsCount > 0 ? `${todayEventsCount} evento(s) hoy` : 'próximos eventos',
      alertTone: todayEventsCount > 0 ? 'info' : 'neutral',
      alertBadge: todayEventsCount > 0 ? `${todayEventsCount} hoy` : undefined,
      keywords: ['calendario', 'agenda', 'meet', 'google', 'reunion', 'recordatorio'],
    },
    {
      id: 'taller-seguimiento',
      tab: 'seguimiento',
      hub: 'taller',
      title: 'Rastreo Cliente',
      description: 'Consulta pública del avance de órdenes y cotizaciones.',
      iconName: 'search-check',
      metricValue: String(openOTs.length),
      metricLabel: 'órdenes rastreables',
      alertTone: 'neutral',
      keywords: ['rastreo', 'seguimiento', 'portal', 'cliente', 'estado', 'ot'],
    },
  ];

  const finanzasTiles: HomeModuleTile[] = [
    {
      id: 'finanzas-analitica',
      tab: 'analitica',
      hub: 'finanzas',
      title: 'KPIs & Analítica',
      description: 'Gráficas BI de ingresos, utilidades, rotación y desempeño.',
      iconName: 'bar-chart',
      metricValue: `${closedQuotes.length + closedPOS.length}`,
      metricLabel: 'cierres analizados',
      alertTone: 'info',
      keywords: ['kpi', 'analitica', 'bi', 'graficas', 'reporte', 'recharts', 'utilidad'],
    },
    {
      id: 'finanzas-cuentas',
      tab: 'cuentas',
      hub: 'finanzas',
      title: 'Cobranzas',
      description: 'Cartera consolidada, saldos pendientes y registro de abonos.',
      iconName: 'credit-card',
      metricValue: formatCOPCompact(pendingDebtsTotalCOP),
      metricLabel: `${pendingAccounts.length} cuenta(s) con saldo`,
      alertTone: resolveCountAlert(pendingAccounts.length, 5, 1),
      alertBadge: pendingAccounts.length > 0 ? `${pendingAccounts.length} por cobrar` : 'Sin mora',
      keywords: ['cobranzas', 'cartera', 'deuda', 'saldo', 'abono', 'cobrar', 'cuentas'],
    },
    {
      id: 'finanzas-finanzas',
      tab: 'finanzas',
      hub: 'finanzas',
      title: 'Finanzas & Cerrados',
      description: 'Libro de recaudos, histórico contable, cupones y archivo 100%.',
      iconName: 'wallet',
      metricValue: String(closedQuotes.length + closedPOS.length),
      metricLabel: 'pedidos cerrados 100%',
      alertTone: 'success',
      keywords: ['finanzas', 'abonos', 'ledger', 'recaudo', 'cerrados', 'cupones', 'contabilidad'],
    },
    {
      id: 'finanzas-plan',
      tab: 'plan',
      hub: 'finanzas',
      title: 'Plan WJG',
      description: 'Hoja de ruta operativa, metas y seguimiento de mejoras.',
      iconName: 'clipboard-list',
      metricValue: 'Roadmap',
      metricLabel: 'objetivos taller',
      alertTone: 'neutral',
      keywords: ['plan', 'roadmap', 'metas', 'mejoras', 'estrategia'],
    },
  ];

  const gestionTiles: HomeModuleTile[] = [
    {
      id: 'gestion-tareas',
      tab: 'tareas',
      hub: 'gestion',
      title: 'Equipo & S.O.S',
      description: 'Coordinación de Germán, Wendy y Juan con compras urgentes.',
      iconName: 'check-square',
      metricValue: String(pendingTasks.length + pendingSupplies.length),
      metricLabel: `${pendingTasks.length} tareas · ${pendingSupplies.length} S.O.S`,
      alertTone:
        stoppedWorkshopSupplies.length > 0
          ? 'danger'
          : pendingTasks.length + pendingSupplies.length > 0
            ? 'warning'
            : 'success',
      keywords: ['equipo', 'tareas', 'sos', 'compras', 'coordinacion'],
    },
    {
      id: 'gestion-usuarios',
      tab: 'usuarios',
      hub: 'gestion',
      title: 'Personal & Roles',
      description: 'Operadores del taller, permisos RBAC, PIN y dispositivos.',
      iconName: 'users',
      metricValue: String(activeUsersCount),
      metricLabel: 'operadores activos',
      alertTone: 'neutral',
      keywords: ['usuarios', 'personal', 'roles', 'rbac', 'permisos', 'pin'],
    },
    {
      id: 'gestion-directorio',
      tab: 'directorio',
      hub: 'gestion',
      title: 'Directorio',
      description: 'Base unificada de clientes y proveedores con historial.',
      iconName: 'book-user',
      metricValue: String(clientes.length),
      metricLabel: `${proveedores.length} proveedor(es)`,
      alertTone: 'neutral',
      keywords: ['directorio', 'clientes', 'proveedores', 'contactos', 'nit'],
    },
    {
      id: 'gestion-plantillas',
      tab: 'plantillas',
      hub: 'gestion',
      title: 'Plantillas WA / Email',
      description: 'Mensajes oficiales personalizables para WhatsApp y correo.',
      iconName: 'message-square',
      metricValue: String(plantillasMensajes.length),
      metricLabel: 'plantillas activas',
      alertTone: 'info',
      keywords: ['plantillas', 'whatsapp', 'correo', 'email', 'mensajes', 'notificaciones'],
    },
    {
      id: 'gestion-marketing',
      tab: 'marketing',
      hub: 'gestion',
      title: 'Marketing IA',
      description: 'Catálogo promocional, campañas y difusión comercial.',
      iconName: 'megaphone',
      metricValue: 'Studio',
      metricLabel: 'contenido y promos',
      alertTone: 'purple',
      keywords: ['marketing', 'ia', 'campana', 'redes', 'catalogo', 'promos'],
    },
    {
      id: 'gestion-manual',
      tab: 'manual',
      hub: 'gestion',
      title: 'Manual & KPIs',
      description: 'Flujos gerenciales, roles del equipo y métricas en vivo.',
      iconName: 'book-open',
      metricValue: 'Guía',
      metricLabel: 'manual interactivo',
      alertTone: 'neutral',
      keywords: ['manual', 'flujos', 'gerencial', 'ayuda', 'documentacion', 'procesos'],
    },
    {
      id: 'gestion-catalogos',
      tab: 'catalogos',
      hub: 'gestion',
      title: 'Ajustes Taller',
      description: 'Máquinas, tarifas, mano de obra y parámetros generales.',
      iconName: 'settings',
      metricValue: 'Config',
      metricLabel: 'catálogos y tarifas',
      alertTone: 'neutral',
      keywords: ['ajustes', 'configuracion', 'catalogos', 'maquinas', 'tarifas'],
    },
  ];

  const herramientasTiles: HomeModuleTile[] = [
    {
      id: 'herramientas-suite',
      tab: 'herramientas',
      hub: 'herramientas',
      title: 'Suite 3D & Apps',
      description: '7 generadores STL/SVG nativos, calculadoras y directorio 3D.',
      iconName: 'wrench',
      metricValue: String(herramientas.length),
      metricLabel: 'apps y generadores',
      alertTone: 'info',
      keywords: ['herramientas', 'suite', 'generadores', 'llavero', 'litofania', 'qr', 'svg'],
    },
    {
      id: 'herramientas-stl',
      tab: 'stl',
      hub: 'herramientas',
      title: 'Visor STL Pro',
      description: 'Analizador 3D de geometría, relleno y tiempo estimado.',
      iconName: 'box',
      metricValue: '3D',
      metricLabel: 'análisis STL',
      alertTone: 'purple',
      keywords: ['stl', 'visor', 'analizador', 'volumen', '3d', 'impresion'],
    },
  ];

  const countGroupAlerts = (tiles: HomeModuleTile[]) =>
    tiles.filter(t => t.alertTone === 'danger' || t.alertTone === 'warning').length;

  const groups: HomeHubGroup[] = [
    {
      id: 'ventas',
      title: 'Ventas & Comercial',
      subtitle: 'Cotizaciones, seguimiento al cliente y venta rápida POS.',
      accentColor: '#38bdf8',
      tiles: ventasTiles,
      alertCount: countGroupAlerts(ventasTiles),
    },
    {
      id: 'taller',
      title: 'Taller & Producción',
      subtitle: 'Kanban de OTs, inventario, materiales, calendario y rastreo.',
      accentColor: '#10b981',
      tiles: tallerTiles,
      alertCount: countGroupAlerts(tallerTiles),
    },
    {
      id: 'finanzas',
      title: 'Finanzas & Cartera',
      subtitle: 'Indicadores BI, cobranzas activas, recaudos y hoja de ruta.',
      accentColor: '#f59e0b',
      tiles: finanzasTiles,
      alertCount: countGroupAlerts(finanzasTiles),
    },
    {
      id: 'gestion',
      title: 'Gestión & Administración',
      subtitle: 'Equipo, directorio, plantillas, marketing, manual y ajustes.',
      accentColor: '#8b5cf6',
      tiles: gestionTiles,
      alertCount: countGroupAlerts(gestionTiles),
    },
    {
      id: 'herramientas',
      title: 'Herramientas 3D',
      subtitle: 'Generadores nativos STL/SVG y analizador WebGL.',
      accentColor: '#06b6d4',
      tiles: herramientasTiles,
      alertCount: countGroupAlerts(herramientasTiles),
    },
  ];

  // Bloque superior Bento de Accesos Rápidos (6 módulos de mayor uso diario)
  const quickLookupIds = [
    'ventas-cotizador',
    'ventas-pos',
    'taller-workflow',
    'finanzas-cuentas',
    'taller-stock',
    'ventas-cotizaciones',
  ];
  const allTiles = groups.flatMap(g => g.tiles);
  const quickAccess: HomeModuleTile[] = quickLookupIds
    .map(id => allTiles.find(t => t.id === id))
    .filter((t): t is HomeModuleTile => Boolean(t))
    .map(t => ({ ...t, id: `quick-${t.id}`, isQuickAccess: true }));

  return { summary, quickAccess, groups };
}
