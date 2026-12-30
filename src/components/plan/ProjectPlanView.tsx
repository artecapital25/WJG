import React, { useState, useEffect } from 'react';
import { WjgButton, WjgConfirmModal, WjgLinkButton, WjgProgressBar, WjgSelect, getAlertSurfaceClassName, toast } from '../ui';
import { 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  ExternalLink, 
  ShieldCheck, 
  Cpu, 
  Rocket, 
  Share2, 
  TrendingUp, 
  Zap, 
  Package, 
  DollarSign, 
  Activity, 
  Flame, 
  Truck, 
  CreditCard,
  ClipboardList,
  Plus,
  Trash2,
  Edit3,
  Save,
  X
} from 'lucide-react';
import { ItemBacklogEmpresa, EstadoBacklogEmpresa, PrioridadBacklogEmpresa } from '../../types';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { FrontendErrorMonitorPanel } from '../observability/FrontendErrorMonitorPanel';

interface FasePlan {
  id: number;
  nombre: string;
  tagline: string;
  estado: 'completada' | 'en_curso' | 'proxima';
  progreso: number;
  descripcion: string;
  entregables: { titulo: string; completado: boolean; detalle: string }[];
  puntosClave: string[];
}

export const ProjectPlanView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'roadmap' | 'diagnostico' | 'optimizaciones' | 'proximos' | 'backlog'>('roadmap');
  const [faseExpandida, setFaseExpandida] = useState<number | null>(12);
  const [confirmDeleteBacklog, setConfirmDeleteBacklog] = useState<ItemBacklogEmpresa | null>(null);

  // Estado de Bitácora & Futuras Validaciones (Sincronizado con Supabase + StorageService)
  const [backlogItems, setBacklogItems] = useState<ItemBacklogEmpresa[]>(() => StorageService.getBacklogEmpresa());
  const [filtroBacklogEstado, setFiltroBacklogEstado] = useState<'todos' | EstadoBacklogEmpresa>('todos');
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nuevoTitulo, setNuevoTitulo] = useState('');
  const [nuevoModulo, setNuevoModulo] = useState('General');
  const [nuevaPrioridad, setNuevaPrioridad] = useState<PrioridadBacklogEmpresa>('media');
  const [nuevoEstado, setNuevoEstado] = useState<EstadoBacklogEmpresa>('pendiente');
  const [nuevoAutor, setNuevoAutor] = useState('Equipo WJGEEKS');
  const [nuevaDescripcion, setNuevaDescripcion] = useState('');

  useEffect(() => {
    let mounted = true;
    const syncBacklog = async () => {
      const cloudItems = await CloudSyncService.fetchBacklogMejoras();
      if (mounted && cloudItems && cloudItems.length > 0) {
        setBacklogItems(cloudItems);
        StorageService.saveBacklogEmpresa(cloudItems);
      }
    };
    syncBacklog();
    return () => {
      mounted = false;
    };
  }, []);

  const handleGuardarBacklogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoTitulo.trim()) {
      toast.warning('Escribe un título para la mejora o validación pendiente.');
      return;
    }

    const item: ItemBacklogEmpresa = {
      id: editandoId || `bl-${Date.now()}`,
      titulo: nuevoTitulo.trim(),
      modulo: nuevoModulo.trim() || 'General',
      prioridad: nuevaPrioridad,
      estado: nuevoEstado,
      descripcion: nuevaDescripcion.trim(),
      autor: nuevoAutor.trim() || 'Equipo WJGEEKS',
      fecha_creacion: editandoId
        ? (backlogItems.find(i => i.id === editandoId)?.fecha_creacion || new Date().toISOString().slice(0, 10))
        : new Date().toISOString().slice(0, 10)
    };

    const updated = editandoId
      ? backlogItems.map(i => i.id === editandoId ? item : i)
      : [item, ...backlogItems];

    setBacklogItems(updated);
    StorageService.saveBacklogEmpresa(updated);
    const ok = await CloudSyncService.saveBacklogMejora(item);

    setEditandoId(null);
    setNuevoTitulo('');
    setNuevoModulo('General');
    setNuevaPrioridad('media');
    setNuevoEstado('pendiente');
    setNuevaDescripcion('');

    toast.success(
      editandoId
        ? (ok ? 'Registro actualizado en bitácora y Supabase.' : 'Actualizado localmente.')
        : (ok ? 'Nueva nota agregada a la bitácora y sincronizada con el equipo.' : 'Nota agregada localmente.')
    );
  };

  const handleEditarBacklogItem = (item: ItemBacklogEmpresa) => {
    setEditandoId(item.id);
    setNuevoTitulo(item.titulo);
    setNuevoModulo(item.modulo);
    setNuevaPrioridad(item.prioridad);
    setNuevoEstado(item.estado);
    setNuevoAutor(item.autor);
    setNuevaDescripcion(item.descripcion);
  };

  const handleCancelarEdicionBacklog = () => {
    setEditandoId(null);
    setNuevoTitulo('');
    setNuevoModulo('General');
    setNuevaPrioridad('media');
    setNuevoEstado('pendiente');
    setNuevaDescripcion('');
  };

  const handleCambiarEstadoBacklog = async (id: string, estado: EstadoBacklogEmpresa) => {
    const target = backlogItems.find(i => i.id === id);
    if (!target) return;
    const updatedItem: ItemBacklogEmpresa = { ...target, estado };
    const updated = backlogItems.map(i => i.id === id ? updatedItem : i);
    setBacklogItems(updated);
    StorageService.saveBacklogEmpresa(updated);
    await CloudSyncService.saveBacklogMejora(updatedItem);
    toast.info(`Estado cambiado a "${estado === 'en_validacion' ? 'En Validación' : estado === 'implementado' ? 'Implementado' : 'Pendiente'}"`);
  };

  const handleEliminarBacklogItem = (id: string) => {
    const target = backlogItems.find(i => i.id === id);
    if (!target) return;
    setConfirmDeleteBacklog(target);
  };

  const confirmEliminarBacklogItem = async () => {
    if (!confirmDeleteBacklog) return;
    const updated = backlogItems.filter(i => i.id !== confirmDeleteBacklog.id);
    setBacklogItems(updated);
    StorageService.saveBacklogEmpresa(updated);
    await CloudSyncService.deleteBacklogMejora(confirmDeleteBacklog.id);
    toast.success('Elemento eliminado de la bitácora.');
    setConfirmDeleteBacklog(null);
  };

  const pendientesBacklogCount = backlogItems.filter(i => i.estado !== 'implementado').length;

  const fases: FasePlan[] = [
    {
      id: 1,
      nombre: "Fase 1: Extracción & Migración de Datos del Excel",
      tagline: "Digitalización de la base contable y catálogos de WJGEEKS.xlsx",
      estado: "completada",
      progreso: 100,
      descripcion: "Se migró toda la información acumulada en el libro Excel a código TypeScript estructurado y sentencias SQL listas para producción.",
      entregables: [
        { titulo: "31 Clientes Históricos", completado: true, detalle: "Nombres completos, NIT/CC, teléfonos y correos vinculados." },
        { titulo: "Catálogo de Resinas (10 Tipos)", completado: true, detalle: "Anycubic Standard, High Speed, ABS-like, densidades (1.13 g/cm³), costos por gramo y velocidades." },
        { titulo: "Parque de Maquinaria (6 Máquinas)", completado: true, detalle: "Photon Mono 4, Mono X, M5s, Wash & Cure 2.0 y consumo eléctrico (kWh)." },
        { titulo: "Insumos de Taller (31 Ítems)", completado: true, detalle: "Alcoholes, pinturas acrílicas, primers, empaques, argollas y herrajes." },
        { titulo: "Historial de 72 Cotizaciones Oficiales", completado: true, detalle: "Desde la 25-001 hasta la 25-073 con 149 piezas cotizadas individuales." },
        { titulo: "Script SQL Maestro (supabase_schema.sql)", completado: true, detalle: "124 KB con DDL, DML, índices y Realtime preparado para 1 clic." }
      ],
      puntosClave: [
        "Eliminación definitiva de la dependencia del archivo Excel para cotizaciones diarias.",
        "Los datos ahora persisten en localStorage y en Supabase PostgreSQL en tiempo real."
      ]
    },
    {
      id: 2,
      nombre: "Fase 2: Motor de Cálculo 3D & Producción en Taller",
      tagline: "Cálculos matemáticos exactos y gestión física de manufactura",
      estado: "completada",
      progreso: 100,
      descripcion: "Desarrollo del motor de cálculo que emula las fórmulas exactas del taller e integración con el flujo de producción.",
      entregables: [
        { titulo: "Motor de Cálculo Paramétrico 3D", completado: true, detalle: "Volumen cm³, 40% de merma de resina, curado UV/etanol y costos por minuto de máquina." },
        { titulo: "Cálculo por Gramos Exactos (Slicer)", completado: true, detalle: "Opción de ingresar el peso reportado por Chitubox/Lychee directamente." },
        { titulo: "Estandarización de Ejes (Z, X, Y)", completado: true, detalle: "Z = Vertical/Altura (tiempo de resina), X = Horizontal/Ancho, Y = Fondo/Profundidad." },
        { titulo: "Pipeline Kanban de Taller (Órdenes de Trabajo)", completado: true, detalle: "6 estados de producción: En Cola, Imprimiendo, Curado, Post-Proceso, Calidad y Listo." },
        { titulo: "Módulo de Cuentas de Cobro", completado: true, detalle: "Control de anticipos (50%), saldos pendientes y estado de pago." }
      ],
      puntosClave: [
        "Precisión en márgenes de utilidad garantizados (40%+ por pieza).",
        "Trazabilidad desde presupuesto hasta entrega final con número de OT."
      ]
    },
    {
      id: 3,
      nombre: "Fase 3: Cotizaciones Parciales, Filtros & Documentos",
      tagline: "Flexibilidad comercial para cotizar sin programas abiertos y búsqueda rápida",
      estado: "completada",
      progreso: 100,
      descripcion: "Mejoras solicitadas para agilizar la atención a clientes por WhatsApp sin exigir de inmediato la apertura del laminador 3D.",
      entregables: [
        { titulo: "Cotizaciones Parciales / Preliminares", completado: true, detalle: "Posibilidad de dejar medidas y gramos de resina pendientes de confirmar en Slicer." },
        { titulo: "Consecutivo Automático", completado: true, detalle: "Generación inteligente del correlativo siguiente (ej: 25-074, 25-075) sin duplicados." },
        { titulo: "Buscador y Filtros en Tiempo Real", completado: true, detalle: "Búsqueda por número, cliente o pieza, filtro desplegable por cliente y pestañas de estado." },
        { titulo: "Ordenamiento Multicriterio", completado: true, detalle: "Más reciente primero, más antigua, alfabético A-Z/Z-A y por mayor/menor valor." },
        { titulo: "Generación de PDF Oficiales (jsPDF)", completado: true, detalle: "Documentos con logotipo, datos bancarios (Bancolombia, Nequi, Daviplata) y marcas de agua de estado." },
        { titulo: "Integración Directa con WhatsApp", completado: true, detalle: "Mensajes redactados listos para enviar en un clic vía web o móvil." }
      ],
      puntosClave: [
        "Aprobación rápida a taller con confeti visual y generación instantánea de OTs.",
        "Advertencias claras en PDF y WhatsApp cuando una cotización es preliminar."
      ]
    },
    {
      id: 4,
      nombre: "Fase 4: Repositorio GitHub, Seguridad & Optimización",
      tagline: "Limpieza profunda del código, control de versiones y preparación para despliegue",
      estado: "completada",
      progreso: 100,
      descripcion: "Estructuración del proyecto bajo estándares modernos de software, protegiendo credenciales y garantizando tiempos de carga ultrarrápidos.",
      entregables: [
        { titulo: "Repositorio GitHub: artecapital25/WJG", completado: true, detalle: "Ramas sincronizadas con commit inicial y documentación oficial." },
        { titulo: "Protección de Secretos (.gitignore)", completado: true, detalle: "Archivo .env protegido para no exponer credenciales de Supabase." },
        { titulo: "Limpieza de Archivos Temporales", completado: true, detalle: "Eliminación de scripts de inspección Python, imágenes duplicadas y borradores." },
        { titulo: "Configuración Dual de Variables de Entorno", completado: true, detalle: "Soporte nativo para prefijos VITE_ y NEXT_PUBLIC_ para compatibilidad universal." },
        { titulo: "Enrutamiento SPA con vercel.json", completado: true, detalle: "Evita errores 404 al recargar páginas en producción." },
        { titulo: "Compilación de Producción Verificada", completado: true, detalle: "npm run build pasa en ~8 segundos con 0 errores TypeScript." }
      ],
      puntosClave: [
        "Estructura liviana y profesional lista para producción.",
        "README.md completo con guía arquitectónica y manual de uso."
      ]
    },
    {
      id: 5,
      nombre: "Fase 5: Base de Datos Supabase en Vivo & Persistencia Cloud",
      tagline: "Sincronización bidireccional entre taller, PC y celular",
      estado: "completada",
      progreso: 100,
      descripcion: "Ejecución de los scripts de esquema SQL en Supabase, configuración de Row Level Security (RLS) y conexión activa en tiempo real.",
      entregables: [
        { titulo: "Tablas Maestras en Supabase (PostgreSQL)", completado: true, detalle: "11 tablas creadas: clientes, cotizaciones, resinas, máquinas, insumos, etc." },
        { titulo: "Tablas Operativas v2 (supabase_update_v2.sql)", completado: true, detalle: "ventas_express, tareas_equipo, solicitudes_insumos y tarifas_tamanos creadas con RLS." },
        { titulo: "Estrategia Offline-First con Respaldo en la Nube", completado: true, detalle: "Los datos se guardan inmediatamente en local y se replican en segundo plano a Supabase." },
        { titulo: "Control de Conexión en Tiempo Real", completado: true, detalle: "Pill indicador de estado (Supabase Online, Sincronizando, Local) en la plataforma." }
      ],
      puntosClave: [
        "Control total de datos en la nube sin riesgo de pérdida por borrado de caché.",
        "Manejo fluido para trabajar sin conexión en el taller si la red falla."
      ]
    },
    {
      id: 6,
      nombre: "Fase 6: Tarifario Estándar ($10k/cm), Balance & Visor STL",
      tagline: "Lista de precios oficial por altura, visor 3D en navegador y contabilidad",
      estado: "completada",
      progreso: 100,
      descripcion: "Implementación de la nueva política de precios rápidos, balance mensual de finanzas y visor STL sin necesidad de Chitubox.",
      entregables: [
        { titulo: "Nuevo Tarifario Oficial ($10.000 / cm)", completado: true, detalle: "5cm ($50k), 6cm ($60k), 7cm ($70k), 8cm ($80k), 9cm ($90k), 10cm ($100k), 11cm ($110k), 12cm ($120k)." },
        { titulo: "Visor STL 3D Integrado con Three.js", completado: true, detalle: "Arrastrar el archivo .stl y visualizar la malla calculando dimensiones en milímetros." },
        { titulo: "Módulo de Finanzas & Balance Contable", completado: true, detalle: "Ingresos totales, costos de producción, margen bruto y exportación a Excel nativo (.xls)." },
        { titulo: "PWA Instalable con Service Worker", completado: true, detalle: "Instalación en Android, iOS y PC como aplicación independiente." }
      ],
      puntosClave: [
        "Cotizaciones express en segundos para clientes de Instagram/WhatsApp.",
        "Finanzas transparentes para saber con exactitud cuánto gana el taller cada mes."
      ]
    },
    {
      id: 7,
      nombre: "Fase 7: Ecosistema Operativo de Taller & Escudo de Privacidad",
      tagline: "POS Express, Central de Deudores, Equipo S.O.S, Marketing Hub y Enlace Privado",
      estado: "completada",
      progreso: 100,
      descripcion: "Desarrollo completo de los 5 requerimientos de choque: ventas con foto, seguimiento de quién debe dinero, asignación de tareas a Germán, Wendy y Juan, marketing para Meta y portal de cliente aislado.",
      entregables: [
        { titulo: "POS Express con Foto y Recordatorio", completado: true, detalle: "Captura de foto de figura, registro de comprador, abono inicial y fecha prometida de pago." },
        { titulo: "Central de Cartera & Base de Deudores", completado: true, detalle: "Cruce consolidado de ventas express y cuentas de cobro, badges de morosidad y cobro por WhatsApp con 1 clic." },
        { titulo: "Módulo de Equipo & S.O.S Insumos", completado: true, detalle: "Pestañas para Germán, Wendy y Juan, rutinas de calibración y botón de pánico para compras de insumos." },
        { titulo: "Marketing Hub & Catálogo Meta CSV", completado: true, detalle: "Exportador para Instagram Shopping y Facebook Catalog + generador de copys persuasivos." },
        { titulo: "Escudo de Privacidad para Clientes", completado: true, detalle: "Portal confidencial /?portal=cliente&ot=OT-XXXX que muestra solo la etapa de impresión sin costos ni barra de navegación." }
      ],
      puntosClave: [
        "Control total de deudas en la calle en tiempo real.",
        "El cliente puede ver el avance de su figura sin acceder a la administración interna de la empresa."
      ]
    },
    {
      id: 8,
      nombre: "Fase 8: Experiencia Móvil Vertical & Cuadrícula Ultra-Ergonómica",
      tagline: "Header minimalista, eliminación total de scroll horizontal y cuadrículas táctiles",
      estado: "completada",
      progreso: 100,
      descripcion: "Optimización integral de la interfaz de usuario en celulares: barra superior limpia con solo 2 botones táctiles sin texto, flujo 100% vertical y botones alineados en cuadrícula simétrica.",
      entregables: [
        { titulo: "Banner Superior Móvil Minimalista", completado: true, detalle: "Muestra solo logo WJGEEKS y 2 botones de ícono (Instalar App y Cotizar) sin texto, ocultando botones secundarios." },
        { titulo: "Flujo 100% Vertical sin Desplazamiento Lateral", completado: true, detalle: "Bloqueo total de scroll horizontal (overflow-x: hidden), apilando los paneles a una sola columna en pantallas pequeñas." },
        { titulo: "Botones en Cuadrícula Simétrica", completado: true, detalle: "Precios rápidos, fechas prometidas, filtros y sub-pestañas organizados en CSS Grid sin desalineaciones." },
        { titulo: "Botón de Instalación PWA Asistido", completado: true, detalle: "Instrucciones automáticas para agregar a pantalla de inicio en Android y iPhone/Safari." }
      ],
      puntosClave: [
        "Experiencia en celular sumamente ágil, limpia y sin saturación visual.",
        "Facilidad para operar el sistema con una sola mano en el taller."
      ]
    },
    {
      id: 9,
      nombre: "Fase 9: Motor Financiero Dual, Tiempo Real, Personal & Herramientas",
      tagline: "Margen Bruto vs Markup, Supabase Realtime, Gateway WA Render, Personal e Insumos SOS",
      estado: "completada",
      progreso: 100,
      descripcion: "Consolidación del motor Cotizador 2.0 (Margen Bruto vs Markup, prorrateo de lote, consumos reales de taller/pintura), sincronización bidireccional Realtime multi-dispositivo, Hub primario de Herramientas, integración de tarifas por empleado y reabastecimiento automático de bodega.",
      entregables: [
        { titulo: "Switch Dual Margen Bruto vs Markup + Prorrateo Lote", completado: true, detalle: "Cálculo comparativo en vivo con costos prorrateados de diseño/archivo y consumos promedio reales." },
        { titulo: "Sincronización Realtime Supabase + Gateway WA Render", completado: true, detalle: "Publicación Realtime en tablas críticas, seguridad RLS corregida y gateway Baileys con reconexión persistente." },
        { titulo: "Hub Primario Herramientas & Tarifario por Personal", completado: true, detalle: "5ta pestaña maestra para calculadoras/STL y vinculación de costo hora/minuto desde Personal a Cotizaciones." },
        { titulo: "Trazabilidad de Solicitudes e Insumos SOS", completado: true, detalle: "Estados de seguimiento, enlaces de rastreo y descuento/reabastecimiento automático al recibir compras." }
      ],
      puntosClave: [
        "Visibilidad financiera exacta entre lo cotizado y lo consumido realmente en resina, pintura y PPE.",
        "Sincronización inmediata entre celular y PC en todo el taller."
      ]
    },
    {
      id: 10,
      nombre: "Fase 10: Design System Centralizado & Pre-Revisión Interna WA/PDF",
      tagline: "Primitivas ui/, migración completa Ola 1 + Ola 2 y envío de informe + PDFs al equipo",
      estado: "completada",
      progreso: 100,
      descripcion: "Estandarización visual total mediante componentes centralizados en src/components/ui, botones semánticos diferenciados (Cotizar vs Guardar), eliminación de confirm() nativos y flujo de revisión interna en WhatsApp + PDFs antes de agregar piezas a una cotización.",
      entregables: [
        { titulo: "Biblioteca Centralizada WJG Design System (src/components/ui)", completado: true, detalle: "14 primitivas unificadas: WjgButton, WjgSearchInput, WjgNumberInput, WjgModal, WjgConfirmModal, WjgSelect, WjgTabs, etc." },
        { titulo: "Pre-Revisión WhatsApp + PDF (Interno NO_ENVIAR_CLIENTE & Cliente)", completado: true, detalle: "Envío automático a Germán/Juan/Wendy o Grupo Interno con enlace directo de edición ?draft_review=." },
        { titulo: "Ola 1: Migración de Vistas Críticas y Modales", completado: true, detalle: "ProductosStockView, MarketingHubView, PersonalView, ProjectPlanView e inputs del Cotizador actualizados." },
        { titulo: "Ola 2: Migración de Todas las Vistas Operativas (Lotes 2A y 2B)", completado: true, detalle: "CatalogosManager, TeamTasksView, ToolsHubView, WorkOrdersPipeline, CotizacionesList, POSExpress, CuentasCobro, Calendario, Reportes, STL y Tracking migrados sin confirm() nativos." }
      ],
      puntosClave: [
        "Cero cambios en base de datos durante toda la migración visual y de usabilidad.",
        "Revisión en equipo en 1 clic sin ensuciar el historial ni filtrar costos al cliente."
      ]
    },
    {
      id: 11,
      nombre: "Fase 11: Lector Universal Slicer & Escalamiento (Benchmark Global 3D)",
      tagline: "Lector .3mf/.gcode/.ctb/.goo/.pwmb activo + pasarelas online, guías nacionales y FEP/LCD",
      estado: "en_curso",
      progreso: 35,
      descripcion: "Implementación del Lector Universal de Slicer 100% en navegador con extracción de miniaturas y metas estratégicas inspiradas en plataformas líderes (3DPrintMetric, 3DPCC, 3DKoneko, Calculadora 3D) para automatizar cobros y logística.",
      entregables: [
        { titulo: "Lector Universal de Slicer (.3mf, .gcode, .ctb, .goo, .pwmb)", completado: true, detalle: "Carga tiempo real, peso/ml, capas, colores AMS, purga y miniatura directo en el Cotizador y el Inspector del Hub Herramientas." },
        { titulo: "Pasarela de Pagos Automática (Wompi / Bold PSE)", completado: false, detalle: "Links de cobro directos en WhatsApp y portal de cliente con conciliación automática." },
        { titulo: "Despachos Nacionales & Generación de Rótulos", completado: false, detalle: "Cotización y rastreo de guías de Interrapidísimo, Servientrega y Envía integradas en OTs." },
        { titulo: "Trazabilidad FEP/LCD, Consumo Energético por Lote & DIAN", completado: false, detalle: "Alertas de mantenimiento preventivo por horas UV y facturación electrónica para clientes B2B." }
      ],
      puntosClave: [
        "Automatización de lectura de archivos laminados FDM y Resina SLA sin subir archivos pesados.",
        "Control preventivo de maquinaria, pagos automáticos y logística nacional."
      ]
    },
    {
      id: 12,
      nombre: "Fase 12: Ecosistema Diciembre 2026 — BI Recharts Pro, UX Móvil y Seguridad",
      tagline: "Plantillas multicanal, POS 2.0 + Regla 50%/Fiado, Radar 7AM, Recharts Pro, Tablas Móviles y Hardening BD",
      estado: "completada",
      progreso: 100,
      descripcion: "Consolidación integral del ecosistema operativo y analítico: mensajería centralizada, control de cierres 100%, gráficas BI comparativas con Recharts Pro, lectura tabular compacta en celular, 100% primitivas WjgNumberInput, sincronización diferencial de bodega y endurecimiento de seguridad en Supabase.",
      entregables: [
        { titulo: "Centro de Plantillas & Radar 7:00 AM Cron", completado: true, detalle: "30 plantillas WhatsApp + Correo HTML en Supabase (plantillas_mensajes), salvaguarda de saldo pendiente y despacho automático diario 7:00 AM Colombia." },
        { titulo: "POS Express 2.0, Regla 50%/Fiado & Pedidos Cerrados 100%", completado: true, detalle: "Conversión automática por abono < 50%, RBAC por copropietario, cupones de descuento, Libro de Recaudos unificado y archivo de Pedidos Cerrados." },
        { titulo: "Hub KPIs, Manual Gerencial & Tema Claro/Oscuro", completado: true, detalle: "Resumen ejecutivo Recharts, Simulador de Rentabilidad, Manual Gerencial in-app/PDF/HTML y selector Tema Claro/Oscuro en toda la plataforma." },
        { titulo: "Analítica Dinámica BI Recharts Pro & Tablas Compactas Móviles", completado: true, detalle: "Gráfica comparativa dual Barras+Línea (Ingresos vs Egresos), etiquetas compactas, % participación y tablas móviles expandibles en Libro de Recaudos y Pedidos Cerrados." },
        { titulo: "WjgNumberInput 100%, Sync Diferencial Catálogos & Seguridad BD", completado: true, detalle: "Marca de agua no intrusiva global, sincronización diferencial con rollback en Stock/Resinas/Filamentos/Insumos y vista_balance_taller con security_invoker." }
      ],
      puntosClave: [
        "Lectura financiera ultra rápida desde celular sin perder detalle ni botones de acción.",
        "Base de datos endurecida con 0 errores de seguridad en Security Advisor."
      ]
    }
  ];

  const fasesCompletadas = fases.filter(f => f.estado === 'completada').length;
  const porcentajeGlobal = Math.round((fasesCompletadas / fases.length) * 100);

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      {/* Encabezado Principal */}
      <div className="section-header" style={{ marginBottom: '20px' }}>
        <div>
          <h2 className="section-title">
            <Rocket size={24} color="var(--brand-cyan)" />
            Plan Estratégico & Estado de la Empresa WJGEEKS 3D
          </h2>
          <p className="section-subtitle">
            Validación de hitos alcanzados, diagnóstico en vivo de dónde estamos, qué nos falta y manual de optimizaciones operativas.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ 
            background: 'rgba(56, 189, 248, 0.15)', 
            border: '1px solid rgba(56, 189, 248, 0.4)',
            color: 'var(--brand-cyan)', 
            padding: '6px 14px', 
            borderRadius: 'var(--radius-full)',
            fontSize: '0.88rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <TrendingUp size={16} />
            {fasesCompletadas} de {fases.length} Fases Completadas ({porcentajeGlobal}%)
          </span>
        </div>
      </div>

      {/* Selector de Pestañas Principales en Cuadrícula Simétrica */}
      <div className="subtabs-grid-mobile" style={{ marginBottom: '22px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
        <WjgButton
          type="button"
          variant={activeTab === 'roadmap' ? 'primary' : 'secondary'}
          leftIcon={<Rocket size={16} />}
          onClick={() => setActiveTab('roadmap')}
        >
          🗺️ Hoja de Ruta & Fases
        </WjgButton>

        <WjgButton
          type="button"
          variant={activeTab === 'diagnostico' ? 'primary' : 'secondary'}
          leftIcon={<Activity size={16} />}
          onClick={() => setActiveTab('diagnostico')}
        >
          🔍 ¿Dónde Estamos & Qué Falta?
        </WjgButton>

        <WjgButton
          type="button"
          variant={activeTab === 'optimizaciones' ? 'primary' : 'secondary'}
          leftIcon={<Zap size={16} />}
          onClick={() => setActiveTab('optimizaciones')}
        >
          ⚡ Manual de Optimizaciones 3D
        </WjgButton>

        <WjgButton
          type="button"
          variant={activeTab === 'proximos' ? 'primary' : 'secondary'}
          leftIcon={<Sparkles size={16} />}
          onClick={() => setActiveTab('proximos')}
        >
          🚀 Próximos Módulos Estratégicos
        </WjgButton>

        <WjgButton
          type="button"
          variant={activeTab === 'backlog' ? 'primary' : 'secondary'}
          leftIcon={<ClipboardList size={16} />}
          onClick={() => setActiveTab('backlog')}
        >
          📝 Bitácora & Futuras Validaciones ({pendientesBacklogCount})
        </WjgButton>
      </div>

      {/* ==============================================================
          PESTAÑA 1: HOJA DE RUTA & FASES
          ============================================================== */}
      {activeTab === 'roadmap' && (
        <div>
          {/* Tarjeta de Posición Actual (Checkpoint) */}
          <div className="glass-card highlight" style={{ 
            background: 'linear-gradient(135deg, var(--wjg-tone-cyan-bg), var(--bg-surface))', 
            borderColor: 'var(--wjg-tone-cyan-border)',
            padding: '22px',
            marginBottom: '22px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                  <span style={{ 
                    background: 'var(--wjg-tone-success-bg)', 
                    color: 'var(--wjg-tone-success-text)',
                    border: '1px solid var(--wjg-tone-success-border)',
                    fontWeight: 800, 
                    fontSize: '0.74rem', 
                    padding: '3px 9px', 
                    borderRadius: '6px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    📍 CHECKPOINT ACTUAL
                  </span>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                    Estado de Desarrollo: 11 Fases Completadas + Fase 11 Estratégica En Curso
                  </h3>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '850px', lineHeight: 1.5, margin: 0 }}>
                  WJGEEKS 3D PRO cuenta actualmente con su ecosistema central 100% operativo en la nube y móvil: calculador 3D con tarifario por altura ($10k/cm), sistema POS Express con fotografía y control de abonos, central consolidada de deudores, tablero de tareas para Germán, Wendy y Juan con compras S.O.S, exportador de catálogo Meta/Instagram, escudo de seguimiento confidencial para clientes y una interfaz móvil vertical ultra-limpia.
                </p>
              </div>

              <WjgLinkButton
                href="https://github.com/artecapital25/WJG"
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                size="sm"
                rightIcon={<ExternalLink size={14} />}
              >
                Ver Repo en GitHub
              </WjgLinkButton>
            </div>

            {/* Resumen de Capacidad Actual */}
            <div style={{ 
              marginTop: '18px', 
              padding: '14px', 
              background: 'var(--bg-elevated)', 
              borderRadius: '12px',
              border: '1px solid var(--border-subtle)'
            }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--brand-cyan)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={16} color="var(--wjg-tone-success-text)" />
                LOGROS CONSOLIDADOS DEL SISTEMA:
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '8px', borderLeft: '3px solid var(--wjg-tone-success-accent)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-main)' }}>⚡ Base de Datos Supabase</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>11 tablas relacionales con RLS y sincronización bidireccional en vivo.</div>
                </div>

                <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '8px', borderLeft: '3px solid var(--wjg-tone-cyan-accent)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-main)' }}>📸 POS Express & Deudores</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Ventas rápidas con foto WebP, alertas inteligentes de morosidad y cobro WhatsApp.</div>
                </div>

                <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '8px', borderLeft: '3px solid var(--wjg-tone-purple-accent)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-main)' }}>👥 Taller & Equipo WJG</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Gestión por integrante (Germán, Wendy, Juan), rutinas periódicas y S.O.S Insumos.</div>
                </div>

                <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '8px', borderLeft: '3px solid #db2777' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-main)' }}>🛡️ Escudo & Meta Hub</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Portal cliente privado sin costos internos y catálogo CSV para Instagram Shopping.</div>
                </div>
              </div>
            </div>
          </div>

          {/* Lista Desplegable de Fases */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {fases.map(fase => {
              const isExpanded = faseExpandida === fase.id;

              const badgeStyles = {
                completada: { bg: 'var(--wjg-tone-success-bg)', border: 'var(--wjg-tone-success-border)', text: 'var(--wjg-tone-success-text)', label: '✅ Completada', tone: 'success-soft' as const },
                en_curso: { bg: 'var(--wjg-tone-warning-bg)', border: 'var(--wjg-tone-warning-border)', text: 'var(--wjg-tone-warning-text)', label: '📍 En Curso', tone: 'warning' as const },
                proxima: { bg: 'var(--wjg-tone-info-bg)', border: 'var(--wjg-tone-info-border)', text: 'var(--wjg-tone-info-text)', label: '🚀 Próximo Nivel', tone: 'info' as const }
              }[fase.estado];

              return (
                <div 
                  key={fase.id} 
                  className={getAlertSurfaceClassName(badgeStyles.tone, `glass-card ${fase.estado === 'proxima' ? 'highlight' : ''}`.trim())}
                  style={{ margin: 0, padding: '18px' }}
                >
                  {/* Encabezado de la Fase */}
                  <div 
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: '10px', flexWrap: 'wrap' }}
                    onClick={() => setFaseExpandida(isExpanded ? null : fase.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ 
                        width: '38px', 
                        height: '38px', 
                        borderRadius: '10px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        background: fase.estado === 'completada' ? 'rgba(34, 197, 94, 0.2)' : fase.estado === 'en_curso' ? 'rgba(234, 179, 8, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                        color: badgeStyles.text,
                        fontWeight: 800,
                        fontSize: '1.05rem'
                      }}>
                        {fase.id}
                      </div>

                      <div>
                        <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                          {fase.nombre}
                        </h3>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                          {fase.tagline}
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ 
                        background: badgeStyles.bg, 
                        border: `1px solid ${badgeStyles.border}`,
                        color: badgeStyles.text,
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '3px 10px',
                        borderRadius: 'var(--radius-full)'
                      }}>
                        {badgeStyles.label}
                      </span>

                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                        {isExpanded ? '▲' : '▼'}
                      </span>
                    </div>
                  </div>

                  {/* Barra de Progreso de la Fase (0% Rojo -> 100% Verde) */}
                  <div style={{ marginTop: '14px' }}>
                    <WjgProgressBar percent={fase.progreso} label="Avance de Fase" size="sm" />
                  </div>

                  {/* Detalle Desplegado */}
                  {isExpanded && (
                    <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '14px' }}>
                        {fase.descripcion}
                      </p>

                      {/* Entregables */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                        {fase.entregables.map((ent, idx) => (
                          <div 
                            key={idx}
                            style={{ 
                              background: 'rgba(0, 0, 0, 0.25)', 
                              padding: '10px 12px', 
                              borderRadius: '8px',
                              border: '1px solid rgba(255,255,255,0.04)',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '8px'
                            }}
                          >
                            {ent.completado ? (
                              <CheckCircle2 size={16} color="#4ade80" style={{ flexShrink: 0, marginTop: '2px' }} />
                            ) : (
                              <Clock size={16} color="#38bdf8" style={{ flexShrink: 0, marginTop: '2px' }} />
                            )}
                            <div>
                              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: ent.completado ? 'var(--text-main)' : 'var(--brand-cyan)' }}>
                                {ent.titulo}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                {ent.detalle}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Puntos Clave */}
                      <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <strong style={{ color: 'var(--text-main)', display: 'block', marginBottom: '4px' }}>Impacto Clave para WJGEEKS:</strong>
                        <ul style={{ margin: 0, paddingLeft: '18px' }}>
                          {fase.puntosClave.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==============================================================
          PESTAÑA 2: DIAGNÓSTICO (¿DÓNDE ESTAMOS & QUÉ FALTA?)
          ============================================================== */}
      {activeTab === 'diagnostico' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={20} color="var(--brand-cyan)" />
              Matriz Operativa de Diagnóstico: Dónde Estamos vs. Qué Nos Falta
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0 0 16px 0' }}>
              Evaluación módulo por módulo del estado técnico, nivel de automatización alcanzado y hoja de ruta para la expansión de la empresa.
            </p>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)' }}>
                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>Módulo / Área</th>
                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>Estado Actual</th>
                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>Validación en Vivo</th>
                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>¿Qué Falta para Escalar?</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>📐 Calculador 3D & Slicer</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>Tarifario oficial ($10k/cm), cálculo de merma 40%, horas de máquina e insumos.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Laminador web ligero para importar STL y auto-orientar soportes.</td>
                  </tr>

                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>📸 POS Express</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>Registro con foto WebP ultra-rápida, abonos, fecha de cobro y guardado instantáneo.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Generador de código QR impreso para pegar en la base o caja de la figura.</td>
                  </tr>

                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>👥 Base de Deudores</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>Cruce total de cartera (POS + Cotizaciones), cálculo de saldos y WhatsApp directo.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Link de pago en línea (Wompi/PSE) que marque como pagado al recibir la transferencia.</td>
                  </tr>

                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>🏭 Taller Kanban & OTs</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>6 estados de producción, creación de Proyectos Rápidos y envío de STL a Juan.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Asignación de impresoras específicas con cronómetro de término de impresión.</td>
                  </tr>

                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>👤 Equipo & S.O.S Insumos</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>Pestañas asignadas (Germán, Wendy, Juan), rutinas y solicitud de compra con link.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Notificaciones push nativas al móvil cuando se asigna una tarea urgente.</td>
                  </tr>

                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>📣 Marketing Hub Meta</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>Exportador CSV para Instagram Shopping / Facebook Catalog y generador de copys.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Publicación automática en Instagram Reels/Stories mediante Meta Graph API.</td>
                  </tr>

                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>🛡️ Escudo de Privacidad</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>Portal de seguimiento para el cliente (/portal=cliente) sin costos ni barra admin.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Galería de fotos de control de calidad para que el cliente apruebe antes del despacho.</td>
                  </tr>

                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>📱 Experiencia Móvil</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>Header limpio con solo 2 botones táctiles sin texto, flujo 100% vertical y cuadrícula.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Empaquetado PWA a Google Play Store con Trusted Web Activity (TWA).</td>
                  </tr>

                  <tr>
                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>☁️ Supabase Cloud</td>
                    <td style={{ padding: '12px' }}><span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>100% Operativo</span></td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>PostgreSQL con RLS, sincronización bidireccional y persistencia Offline-First.</td>
                    <td style={{ padding: '12px', color: 'var(--brand-cyan)' }}>Automatización de backups diarios en un bucket S3 / Supabase Storage.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <FrontendErrorMonitorPanel />
        </div>
      )}

      {/* ==============================================================
          PESTAÑA 3: MANUAL DE OPTIMIZACIONES PARA EMPRESA 3D
          ============================================================== */}
      {activeTab === 'optimizaciones' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Banner introductorio */}
          <div className="glass-card highlight" style={{ 
            background: 'var(--wjg-tone-warning-bg)', 
            borderColor: 'var(--wjg-tone-warning-border)',
            padding: '20px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <Flame size={22} color="var(--wjg-tone-warning-accent)" />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                Guía de Buenas Prácticas & Optimizaciones para WJGEEKS 3D PRO
              </h3>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: 0 }}>
              Recomendaciones operativas, financieras, técnicas y comerciales diseñadas específicamente para un taller de impresión 3D en resina, orientadas a maximizar margen neto, evitar fallos de impresión y blindar la tesorería.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
            {/* PILAR 1: TALLER & MANUFACTURA LEAN */}
            <div className="glass-card" style={{ margin: 0, padding: '20px', borderLeft: '4px solid var(--brand-cyan)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Cpu size={20} color="var(--brand-cyan)" />
                <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                  1. Taller & Manufactura Lean (Cero Merma)
                </h4>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Agrupación por Altura Z (Nesting Inteligente):</strong>
                  El tiempo en resina depende 100% de la altura Z. Si imprimes una figura de 12cm sola, el plato sobrante es costo desaprovechado. Agrupa siempre 3 a 5 figuras de la misma altura en la misma tanda.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Sistema de Lavado IPA en 2 Etapas:</strong>
                  Usa un "Tanque 1" con alcohol reutilizado para remover el 85% de la resina suelta y un "Tanque 2" con IPA puro 99.8% para el acabado final. El alcohol limpio durará hasta 4 veces más.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Calentamiento Previo de Resina (24°C - 28°C):</strong>
                  En temporadas frías, la resina espesa provoca fallos de succión y delaminación. Agitar bien y calentar el recipiente con faja térmica reduce los fallos de soporte en un 90%.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Filtrado Obligatorio tras Cada Fallo:</strong>
                  Si una impresión falla o se despega, es obligatorio colar la resina de la cuba con filtro de 190 micras. Un fragmento sólido flotando romperá la pantalla LCD en la siguiente bajada de la plataforma.
                </div>
              </div>
            </div>

            {/* PILAR 2: FINANZAS & FLUJO DE CAJA */}
            <div className="glass-card" style={{ margin: 0, padding: '20px', borderLeft: '4px solid var(--wjg-tone-success-accent)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <DollarSign size={20} color="var(--wjg-tone-success-text)" />
                <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                  2. Finanzas, Anticipos & Flujo de Caja
                </h4>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Regla de Oro del 50% de Anticipo:</strong>
                  Bajo ninguna circunstancia se enciende una impresora 3D sin el 50% del dinero transferido. La resina y el tiempo de máquina son costos irreversibles.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Cruce Matutino de Cartera:</strong>
                  Dedicar 5 minutos cada mañana en el módulo <em>Central de Deudores</em> para revisar fechas prometidas de pago cumplidas y pulsar el botón verde de WhatsApp.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Política de Almacenamiento & Abandono (30 días):</strong>
                  Incluir en la nota de entrega: las figuras terminadas no reclamadas tras 30 días de notificación entrarán a subasta o catálogo de entrega inmediata para recuperar costos.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Separación de Cuentas (Costo vs. Margen):</strong>
                  El 40% del dinero que entra de cada figura pertenece a insumos, luz, FEP y depreciación de máquinas. Solo el excedente es utilidad líquida repartible.
                </div>
              </div>
            </div>

            {/* PILAR 3: COMERCIAL & MARKETING DIGITAL */}
            <div className="glass-card" style={{ margin: 0, padding: '20px', borderLeft: '4px solid #db2777' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Share2 size={20} color="#db2777" />
                <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                  3. Comercial, Redes & Fidelización
                </h4>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Sincronizar el Catálogo Meta en Instagram:</strong>
                  Cargar semanalmente el archivo CSV descargado de <em>Marketing Hub</em> a Meta Commerce Manager. Permite etiquetar figuras coleccionables con su precio directo en Instagram Reels y fotos.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Uso del Escudo de Privacidad de Seguimiento:</strong>
                  Al compartir el link de la orden de trabajo (`/?portal=cliente&ot=OT-XXXX`), el cliente se siente en una multinacional de tecnología viendo el progreso en vivo, sin ver costos ni márgenes del taller.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Fotos de Calidad para Catálogo:</strong>
                  Tomar siempre la foto de la figura en el módulo POS Express antes de entregarla. Eso nutre automáticamente el catálogo de stock y los copys de marketing.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Respuesta Inmediata con Tarifario Oficial:</strong>
                  Al cliente no le gusta esperar a que abran un programa para saber cuánto cuesta. Para figuras estándar, responder de inmediato con la tabla de 5cm ($50k) a 12cm ($120k).
                </div>
              </div>
            </div>

            {/* PILAR 4: TECNOLOGÍA & MANTENIMIENTO */}
            <div className="glass-card" style={{ margin: 0, padding: '20px', borderLeft: '4px solid var(--wjg-tone-purple-accent)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <ShieldCheck size={20} color="var(--wjg-tone-purple-text)" />
                <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                  4. Tecnología, Seguridad & Mantenimiento
                </h4>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Respaldo JSON Semanal:</strong>
                  Aunque Supabase guarda todo en PostgreSQL, descargar un backup físico en JSON mediante el botón "Respaldo" asegura una copia de contingencia total en disco duro.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Control Preventivo de Películas FEP/NFEP:</strong>
                  Monitorear la tensión y marcas en la lámina. Un film perforado por un soporte afilado daña irremediablemente la pantalla monocromática UV ($300k - $600k COP de daño).
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Modo PWA en Celular:</strong>
                  Instalar la aplicación en la pantalla de inicio del celular de Germán, Wendy y Juan para operarla como una app nativa con apertura en 1 toque.
                </div>

                <div>
                  <strong style={{ color: 'var(--text-main)', display: 'block' }}>• Registro Inmediato en S.O.S Insumos:</strong>
                  No esperar a que se acabe el alcohol o la resina. Apenas una botella llegue al 20%, pulsar el botón <em>🚨 S.O.S Insumos</em> para que compras lo despache a tiempo.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==============================================================
          PESTAÑA 4: PRÓXIMOS MÓDULOS ESTRATÉGICOS
          ============================================================== */}
      {activeTab === 'proximos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={20} color="var(--brand-cyan)" />
              Módulos Sugeridos para la Fase 9: Escalamiento Industrial
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0 0 16px 0' }}>
              Funcionalidades de alto impacto que transformarán a WJGEEKS en una fábrica 3D de alta capacidad automatizada.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
              {/* Módulo 1: Pagos Automáticos */}
              <div className="glass-card" style={{ margin: 0, padding: '16px', border: '1px solid var(--wjg-tone-cyan-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <CreditCard size={18} color="var(--brand-cyan)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                    1. Pasarela de Pagos PSE / Wompi / Bold
                  </h4>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4, margin: '0 0 10px 0' }}>
                  Generar un botón de pago con link seguro al enviar la cotización por WhatsApp o en el portal de cliente. Al pagar el cliente, el pedido pasa automáticamente a "Abono Pagado" sin verificar manualmente la cuenta bancaria.
                </p>
                <span style={{ fontSize: '0.72rem', background: 'var(--wjg-tone-cyan-bg)', color: 'var(--wjg-tone-cyan-text)', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  Impacto: Cero fricción en cobros
                </span>
              </div>

              {/* Módulo 2: Despachos y Guías de Envío */}
              <div className="glass-card" style={{ margin: 0, padding: '16px', border: '1px solid var(--wjg-tone-success-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Truck size={18} color="var(--wjg-tone-success-text)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                    2. Módulo de Envíos & Guías Nacionales
                  </h4>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4, margin: '0 0 10px 0' }}>
                  Registro de empresa de transporte (Interrapidísimo, Envía, Servientrega), número de guía, estado del paquete (En tránsito, Entregado) e impresión directa del rótulo con aviso de "Frágil / Figura Coleccionable".
                </p>
                <span style={{ fontSize: '0.72rem', background: 'var(--wjg-tone-success-bg)', color: 'var(--wjg-tone-success-text)', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  Impacto: Cero reclamos por extravío
                </span>
              </div>

              {/* Módulo 3: Contador de Horas FEP & LCD */}
              <div className="glass-card" style={{ margin: 0, padding: '16px', border: '1px solid var(--wjg-tone-purple-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Clock size={18} color="var(--wjg-tone-purple-text)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                    3. Horómetro de Máquinas & Desgaste FEP
                  </h4>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4, margin: '0 0 10px 0' }}>
                  Acumula automáticamente las horas de luz UV de cada orden de trabajo sobre las impresoras Photon Mono. Muestra una barra de vida útil y envía alerta a Juan cuando falten 50 horas para cambiar el film FEP.
                </p>
                <span style={{ fontSize: '0.72rem', background: 'var(--wjg-tone-purple-bg)', color: 'var(--wjg-tone-purple-text)', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  Impacto: Previene roturas de pantalla
                </span>
              </div>

              {/* Módulo 4: Trazabilidad de Botellas y Lotes */}
              <div className="glass-card" style={{ margin: 0, padding: '16px', border: '1px solid rgba(219, 39, 119, 0.35)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Package size={18} color="#db2777" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                    4. Lotes de Resina & Parámetros Slicer
                  </h4>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4, margin: '0 0 10px 0' }}>
                  Vincular la marca de resina exacta y el tiempo de exposición por capa (ej: 2.3 seg en Anycubic Grey) a cada figura. Si una pieza sale perfecta, sus parámetros quedan guardados para reimpresiones futuras idénticas.
                </p>
                <span style={{ fontSize: '0.72rem', background: 'rgba(219, 39, 119, 0.12)', color: '#be185d', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  Impacto: Calidad 100% estandarizada
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==============================================================
          PESTAÑA 5: BITÁCORA & FUTURAS VALIDACIONES (BACKLOG EN VIVO)
          ============================================================== */}
      {activeTab === 'backlog' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="glass-card" style={{ padding: '20px', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ClipboardList size={20} color="var(--brand-cyan)" />
                  Bitácora de Mejoras, Pendientes & Futuras Validaciones
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                  Espacio vivo para anotar todo lo que hace falta implementar o validar con el equipo (ej. reglas de descuentos en inventario) y sincronizarlo entre Germán, Wendy y Juan.
                </p>
              </div>
              <span style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: '9999px',
                background: 'var(--wjg-tone-warning-bg)',
                border: '1px solid var(--wjg-tone-warning-border)',
                color: 'var(--wjg-tone-warning-text)'
              }}>
                {pendientesBacklogCount} pendiente(s) / en validación
              </span>
            </div>

            {/* Formulario para agregar / editar ítem */}
            <form onSubmit={handleGuardarBacklogItem} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '12px', padding: '14px', marginBottom: '16px' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--brand-cyan)', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{editandoId ? '✏️ Editando Nota de Bitácora' : '➕ Agregar Nuevo Pendiente / Mejora / Validación'}</span>
                {editandoId && (
                  <WjgButton type="button" variant="secondary" size="sm" leftIcon={<X size={12} />} onClick={handleCancelarEdicionBacklog} style={{ padding: '2px 8px', fontSize: '0.72rem' }}>
                    Cancelar edición
                  </WjgButton>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '10px' }}>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    TÍTULO DEL REQUERIMIENTO O VALIDACIÓN *
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Validar descuento automático de stock físico al confirmar POS"
                    value={nuevoTitulo}
                    onChange={e => setNuevoTitulo(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    MÓDULO / ÁREA
                  </label>
                  <WjgSelect
                    value={nuevoModulo}
                    onChange={setNuevoModulo}
                    options={[
                      { value: 'General', label: 'General / Sistema' },
                      { value: 'Inventario & Bodega', label: 'Inventario & Bodega' },
                      { value: 'POS Express', label: 'POS Express' },
                      { value: 'Cotizador 3D', label: 'Cotizador 3D' },
                      { value: 'Mensajería WhatsApp', label: 'Mensajería WhatsApp' },
                      { value: 'Clientes & CRM', label: 'Clientes & CRM' },
                      { value: 'Taller & OTs', label: 'Taller & OTs' },
                      { value: 'Finanzas & Cobros', label: 'Finanzas & Cobros' },
                    ]}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    PRIORIDAD
                  </label>
                  <WjgSelect
                    value={nuevaPrioridad}
                    onChange={(val) => setNuevaPrioridad(val as PrioridadBacklogEmpresa)}
                    options={[
                      { value: 'alta', label: '🔴 Alta' },
                      { value: 'media', label: '🟡 Media' },
                      { value: 'baja', label: '🔵 Baja' },
                    ]}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    ESTADO
                  </label>
                  <WjgSelect
                    value={nuevoEstado}
                    onChange={(val) => setNuevoEstado(val as EstadoBacklogEmpresa)}
                    options={[
                      { value: 'pendiente', label: '⏳ Pendiente' },
                      { value: 'en_validacion', label: '🧪 En Validación' },
                      { value: 'implementado', label: '✅ Implementado' },
                    ]}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    REPORTADO POR
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoAutor}
                    onChange={e => setNuevoAutor(e.target.value)}
                    placeholder="Germán / Wendy / Juan"
                  />
                </div>
              </div>

              <div style={{ marginBottom: '10px' }}>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  DETALLES / NOTAS TÉCNICAS / OBSERVACIONES
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="Describe qué falta por ajustar o qué caso real se observó en el taller..."
                  value={nuevaDescripcion}
                  onChange={e => setNuevaDescripcion(e.target.value)}
                  style={{ resize: 'vertical' }}
                />
              </div>

              <WjgButton type="submit" variant="primary" size="sm" leftIcon={editandoId ? <Save size={14} /> : <Plus size={14} />} style={{ fontWeight: 800 }}>
                {editandoId ? 'Actualizar Nota en Bitácora' : 'Guardar Nota en Bitácora'}
              </WjgButton>
            </form>

            {/* Filtros por estado */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
              {([
                { id: 'todos', label: `Todos (${backlogItems.length})` },
                { id: 'en_validacion', label: `🧪 En Validación (${backlogItems.filter(i => i.estado === 'en_validacion').length})` },
                { id: 'pendiente', label: `⏳ Pendientes (${backlogItems.filter(i => i.estado === 'pendiente').length})` },
                { id: 'implementado', label: `✅ Implementados (${backlogItems.filter(i => i.estado === 'implementado').length})` }
              ] as const).map(f => (
                <WjgButton
                  key={f.id}
                  type="button"
                  variant={filtroBacklogEstado === f.id ? 'cyan' : 'secondary'}
                  size="sm"
                  onClick={() => setFiltroBacklogEstado(f.id)}
                >
                  {f.label}
                </WjgButton>
              ))}
            </div>

            {/* Lista de ítems */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {backlogItems
                .filter(item => filtroBacklogEstado === 'todos' || item.estado === filtroBacklogEstado)
                .map(item => {
                  const colorEstado = item.estado === 'implementado'
                    ? '#4ade80'
                    : item.estado === 'en_validacion'
                    ? '#fbbf24'
                    : '#38bdf8';
                  const backlogTone =
                    item.estado === 'implementado'
                      ? 'success-soft'
                      : item.estado === 'en_validacion'
                        ? 'info'
                        : item.prioridad === 'alta'
                          ? 'danger'
                          : 'warning';
                  return (
                    <div
                      key={item.id}
                      className={getAlertSurfaceClassName(backlogTone)}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '10px',
                        padding: '12px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: '220px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '6px', background: 'var(--wjg-tone-cyan-bg)', color: 'var(--wjg-tone-cyan-text)' }}>
                              {item.modulo}
                            </span>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', background: item.prioridad === 'alta' ? 'var(--wjg-tone-danger-bg)' : item.prioridad === 'media' ? 'var(--wjg-tone-warning-bg)' : 'var(--wjg-tone-neutral-bg)', color: item.prioridad === 'alta' ? 'var(--wjg-tone-danger-text)' : item.prioridad === 'media' ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-neutral-text)' }}>
                              Prioridad {item.prioridad.toUpperCase()}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                              📅 {item.fecha_creacion} • 👤 {item.autor}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.94rem', fontWeight: 800, color: 'var(--text-main)' }}>
                            {item.titulo}
                          </div>
                          {item.descripcion && (
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0', lineHeight: 1.45 }}>
                              {item.descripcion}
                            </p>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <div style={{ minWidth: '145px' }}>
                            <WjgSelect
                              compact
                              value={item.estado}
                              onChange={(val) => handleCambiarEstadoBacklog(item.id, val as EstadoBacklogEmpresa)}
                              style={{ color: colorEstado, fontWeight: 700 }}
                              options={[
                                { value: 'pendiente', label: '⏳ Pendiente' },
                                { value: 'en_validacion', label: '🧪 En Validación' },
                                { value: 'implementado', label: '✅ Implementado' },
                              ]}
                            />
                          </div>
                          <WjgButton
                            variant="secondary"
                            size="sm"
                            style={{ padding: '4px 7px', minHeight: 'auto' }}
                            onClick={() => handleEditarBacklogItem(item)}
                            title="Editar nota"
                            leftIcon={<Edit3 size={13} />}
                          />
                          <WjgButton
                            variant="danger"
                            size="sm"
                            style={{ padding: '4px 7px', minHeight: 'auto' }}
                            onClick={() => handleEliminarBacklogItem(item.id)}
                            title="Eliminar nota"
                            leftIcon={<Trash2 size={13} />}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      <WjgConfirmModal
        isOpen={Boolean(confirmDeleteBacklog)}
        onClose={() => setConfirmDeleteBacklog(null)}
        onConfirm={confirmEliminarBacklogItem}
        title="Eliminar Nota de Bitácora"
        message={
          confirmDeleteBacklog
            ? `¿Eliminar de la bitácora "${confirmDeleteBacklog.titulo}"? Esta acción actualizará Supabase y la caché local.`
            : ''
        }
        confirmText="Eliminar"
        variant="danger"
      />
    </div>
  );
};
