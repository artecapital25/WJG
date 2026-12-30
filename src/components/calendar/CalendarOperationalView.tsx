import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ExternalLink,
  X,
  CalendarDays,
  SlidersHorizontal,
  Plus,
  Video,
  RefreshCw,
  Settings,
  Trash2,
  Edit3,
  Users,
} from 'lucide-react';
import {
  CalendarEvent,
  TipoEventoCalendario,
  FiltrosCalendario,
  OrdenTrabajo,
  CuentaCobro,
  Cotizacion,
  TareaEquipo,
  SolicitudInsumo,
  ConfiguracionTaller,
  TabType,
  Cliente,
  GoogleCalendarStatus,
  ModuloOrigenCalendario,
} from '../../types';
import { VentaExpress } from '../../types/pos';
import { UsuarioTaller } from '../../types/usuarios.types';
import { canUserCancelOrDeleteEvent } from '../../services/googleCalendarService';
import { useDateNavigation } from './useDateNavigation';
import {
  WjgBadge,
  WjgButton,
  WjgConfirmModal,
  WjgEmptyState,
  WjgModal,
  WjgSearchInput,
  WjgSectionHeader,
  WjgSelect,
  WjgStatCard,
  WjgSwitch,
  toast,
} from '../ui';
import { MobileWeekStrip } from './MobileWeekStrip';
import { MobileEventCard } from './MobileEventCard';
import { MobileBottomSheet } from './MobileBottomSheet';
import { CalendarTimeGrid } from './CalendarTimeGrid';
import { CalendarEventModal } from './CalendarEventModal';
import { GoogleCalendarConnectModal } from './GoogleCalendarConnectModal';

interface CalendarOperationalViewProps {
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  cotizaciones: Cotizacion[];
  tareas: TareaEquipo[];
  solicitudesInsumos: SolicitudInsumo[];
  config: ConfiguracionTaller;
  ventasExpress?: VentaExpress[];
  usuarios?: UsuarioTaller[];
  clientes?: Cliente[];
  eventosCalendario?: CalendarEvent[];
  currentUser?: UsuarioTaller | null;
  activeOperator?: string;
  googleStatus?: GoogleCalendarStatus | null;
  onActualizarOT?: (ot: OrdenTrabajo) => void;
  onActualizarCuenta?: (cuenta: CuentaCobro) => void;
  onActualizarTarea?: (tarea: TareaEquipo) => void;
  onNavigateTab?: (tab: TabType) => void;
  onSaveCalendarEvent?: (
    event: CalendarEvent,
    options: { notifyTeam: boolean; syncGoogle: boolean }
  ) => Promise<void> | void;
  onDeleteCalendarEvent?: (event: CalendarEvent) => Promise<void> | void;
  onSyncGoogleCalendar?: () => Promise<void> | void;
  onRefreshGoogleStatus?: () => Promise<void> | void;
}

const COLORES_TIPO: Record<TipoEventoCalendario, { bg: string; border: string; text: string; icon: string; label: string }> = {
  reunion_equipo: { bg: 'rgba(56, 189, 248, 0.16)', border: 'rgba(56, 189, 248, 0.45)', text: '#38bdf8', icon: '🎥', label: 'Reunión Equipo' },
  reunion_cliente: { bg: 'rgba(168, 85, 247, 0.16)', border: 'rgba(168, 85, 247, 0.45)', text: '#c084fc', icon: '🤝', label: 'Reunión Cliente' },
  evento_manual: { bg: 'rgba(96, 165, 250, 0.16)', border: 'rgba(96, 165, 250, 0.42)', text: '#60a5fa', icon: '📅', label: 'Evento / Junta' },
  vencimiento_cobro: { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.4)', text: '#f87171', icon: '💰', label: 'Cobro Pendiente' },
  alerta_pos: { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.4)', text: '#f87171', icon: '🧾', label: 'POS Sin Pagar' },
  alerta_stock: { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.4)', text: '#fbbf24', icon: '📦', label: 'Stock Crítico' },
  entrega_pedido: { bg: 'rgba(56, 189, 248, 0.15)', border: 'rgba(56, 189, 248, 0.4)', text: '#38bdf8', icon: '🛠️', label: 'Entrega Pedido' },
  tarea_individual: { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.4)', text: '#fbbf24', icon: '👤', label: 'Tarea Personal' },
  tarea_grupal: { bg: 'rgba(168, 85, 247, 0.15)', border: 'rgba(168, 85, 247, 0.4)', text: '#c084fc', icon: '👥', label: 'Tarea Grupal' },
  rutina_diaria: { bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.4)', text: '#34d399', icon: '🔄', label: 'Rutina Periódica' },
  llegada_insumo: { bg: 'rgba(236, 72, 153, 0.15)', border: 'rgba(236, 72, 153, 0.4)', text: '#f472b6', icon: '🛒', label: 'Insumo Taller' },
  vencimiento_cotizacion: { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.4)', text: '#fbbf24', icon: '📄', label: 'Cotización' },
};

const AVATARES_RESPONSABLE: Record<string, { color: string; badge: string }> = {
  'Germán': { color: '#0ea5e9', badge: 'G' },
  'Wendy': { color: '#ec4899', badge: 'W' },
  'Juan': { color: '#f59e0b', badge: 'J' },
  'Todos': { color: '#10b981', badge: '★' },
};

function inferModulo(ev: CalendarEvent): ModuloOrigenCalendario {
  if (ev.modulo_origen) return ev.modulo_origen;
  if (['reunion_equipo', 'reunion_cliente', 'evento_manual', 'rutina_diaria'].includes(ev.tipo_evento)) {
    return 'calendario';
  }
  if (['vencimiento_cotizacion', 'alerta_pos'].includes(ev.tipo_evento)) return 'ventas';
  if (ev.tipo_evento === 'vencimiento_cobro') return 'finanzas';
  if (['llegada_insumo', 'alerta_stock'].includes(ev.tipo_evento)) return 'bodega';
  return 'taller';
}

export const CalendarOperationalView: React.FC<CalendarOperationalViewProps> = ({
  ordenes,
  cuentas,
  tareas,
  solicitudesInsumos,
  usuarios = [],
  clientes = [],
  eventosCalendario = [],
  currentUser,
  activeOperator = 'Equipo',
  googleStatus = null,
  onActualizarOT,
  onActualizarTarea,
  onNavigateTab,
  onSaveCalendarEvent,
  onDeleteCalendarEvent,
  onSyncGoogleCalendar,
  onRefreshGoogleStatus,
}) => {
  const {
    selectedDateStr,
    isMobile,
    weekDays,
    monthDays,
    monthYearLabel,
    selectedDayLabel,
    hoyStr,
    selectDate,
    nextWeek,
    prevWeek,
    nextMonth,
    prevMonth,
    goToToday,
    touchHandlers,
  } = useDateNavigation();

  const [vista, setVista] = useState<'mes' | 'semana' | 'dia' | 'agenda'>(() => (isMobile ? 'agenda' : 'mes'));

  useEffect(() => {
    if (isMobile && vista === 'mes') setVista('agenda');
  }, [isMobile]);

  const [filtros, setFiltros] = useState<FiltrosCalendario>({
    responsable: 'todos',
    tipoEvento: 'todos',
    estado: 'todos',
    modulo: 'todos',
    soloConMeet: false,
    busqueda: '',
  });

  const [mostrarFiltrosMobile, setMostrarFiltrosMobile] = useState<boolean>(false);
  const [eventoReprogramar, setEventoReprogramar] = useState<CalendarEvent | null>(null);
  const [nuevaFechaInput, setNuevaFechaInput] = useState<string>('');
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState<boolean>(false);
  const [diaDrawerDesktop, setDiaDrawerDesktop] = useState<string | null>(null);
  const [filtroEstadoDrawer, setFiltroEstadoDrawer] = useState<string>('todos');

  // Modales Google Calendar & Reuniones Meet
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [draftDateStr, setDraftDateStr] = useState<string | undefined>(undefined);
  const [draftHourStr, setDraftHourStr] = useState<string | undefined>(undefined);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const [deleteTargetEvent, setDeleteTargetEvent] = useState<CalendarEvent | null>(null);
  const [deletingEvent, setDeletingEvent] = useState(false);
  const [confirmClearAlertsOpen, setConfirmClearAlertsOpen] = useState(false);
  const [clearingAlerts, setClearingAlerts] = useState(false);

  const alertEvents = useMemo(
    () => (eventosCalendario || []).filter(ev => Boolean(ev.alert_key)),
    [eventosCalendario]
  );

  // 1. Eventos Unificados: persistidos en Supabase/Google + compromisos operativos derivados (sin duplicar)
  const eventosTotales = useMemo<CalendarEvent[]>(() => {
    const list: CalendarEvent[] = [...eventosCalendario];
    const persistedKeys = new Set<string>();
    eventosCalendario.forEach(ev => {
      if (ev.alert_key) persistedKeys.add(ev.alert_key);
      if (ev.entidad_origen_tipo && ev.entidad_origen_id) {
        persistedKeys.add(`${ev.entidad_origen_tipo}:${ev.entidad_origen_id}`);
      }
    });

    // A. Órdenes de Trabajo (Entregas programadas)
    ordenes.forEach(ot => {
      if (persistedKeys.has(`orden_trabajo:${ot.id}`) || persistedKeys.has(`alert:taller:ot:${ot.id}`)) return;
      const fecha = ot.fecha_finalizacion
        ? ot.fecha_finalizacion.slice(0, 10)
        : ot.fecha_inicio
          ? ot.fecha_inicio.slice(0, 10)
          : ot.fecha_creacion
            ? ot.fecha_creacion.slice(0, 10)
            : hoyStr;

      list.push({
        id: `event-ot-${ot.id}`,
        titulo: `${ot.numero_ot} • ${ot.item_nombre}`,
        descripcion: `Cliente: ${ot.cliente_nombre} • Cant: ${ot.cantidad} • Estado: ${ot.estado}`,
        fecha_inicio: fecha,
        hora: 'Todo el día',
        todo_el_dia: true,
        monto: ot.saldo_pendiente || 0,
        cliente_nombre: ot.cliente_nombre,
        tipo_evento: 'entrega_pedido',
        modulo_origen: 'taller',
        color: COLORES_TIPO.entrega_pedido.text,
        responsable: ot.operador_asignado?.includes('Juan') ? 'Juan' : ot.operador_asignado?.includes('Wendy') ? 'Wendy' : 'Germán',
        estado: ot.estado === 'Entregado' || ot.estado === 'Listo para Entrega' ? 'completado' : 'en_progreso',
        entidad_origen_tipo: 'orden_trabajo',
        entidad_origen_id: ot.id,
      });
    });

    // B. Cuentas de Cobro pendientes
    cuentas.forEach(cc => {
      if (cc.saldo_pendiente <= 0) return;
      if (persistedKeys.has(`cuenta_cobro:${cc.id}`) || persistedKeys.has(`alert:finanzas:cc:${cc.id}`)) return;
      let fechaVenc = cc.fecha_emision;
      try {
        const d = new Date(cc.fecha_emision);
        d.setDate(d.getDate() + 15);
        fechaVenc = d.toISOString().slice(0, 10);
      } catch {
        fechaVenc = cc.fecha_emision;
      }

      list.push({
        id: `event-cc-${cc.id}`,
        titulo: `Cobro ${cc.numero_cc} • $${cc.saldo_pendiente.toLocaleString('es-CO')}`,
        descripcion: `Cliente: ${cc.cliente?.nombre || 'Cliente'} • Total: $${cc.total.toLocaleString('es-CO')}`,
        fecha_inicio: fechaVenc,
        hora: 'Todo el día',
        todo_el_dia: true,
        monto: cc.saldo_pendiente,
        cliente_nombre: cc.cliente?.nombre,
        tipo_evento: 'vencimiento_cobro',
        modulo_origen: 'finanzas',
        color: COLORES_TIPO.vencimiento_cobro.text,
        responsable: 'Wendy',
        estado: 'pendiente',
        entidad_origen_tipo: 'cuenta_cobro',
        entidad_origen_id: cc.id,
      });
    });

    // C. Tareas de Equipo
    tareas.forEach(t => {
      if (persistedKeys.has(`tarea_equipo:${t.id}`)) return;
      const fecha = t.fecha_limite ? t.fecha_limite.slice(0, 10) : t.fecha_creacion.slice(0, 10);
      const tipo: TipoEventoCalendario =
        t.tipo === 'periodica' ? 'rutina_diaria' : t.asignado_a === 'Todos' ? 'tarea_grupal' : 'tarea_individual';

      list.push({
        id: `event-task-${t.id}`,
        titulo: `${t.asignado_a}: ${t.titulo}`,
        descripcion: t.descripcion || `Prioridad: ${t.prioridad}`,
        fecha_inicio: fecha,
        hora: t.fecha_limite ? 'Todo el día' : 'Todo el día',
        todo_el_dia: true,
        tipo_evento: tipo,
        modulo_origen: 'taller',
        color: COLORES_TIPO[tipo].text,
        responsable: t.asignado_a,
        es_recurrente: t.tipo === 'periodica',
        regla_recurrencia: t.frecuencia,
        estado: t.completada ? 'completado' : 'pendiente',
        entidad_origen_tipo: 'tarea_equipo',
        entidad_origen_id: t.id,
      });
    });

    // D. Solicitudes de Insumos
    solicitudesInsumos.forEach(s => {
      if (s.estado === 'recibido') return;
      if (persistedKeys.has(`solicitud_insumo:${s.id}`) || persistedKeys.has(`alert:bodega:solicitud:${s.id}`)) return;
      const fecha = s.fecha_estimada_llegada || (s.fecha_solicitud ? s.fecha_solicitud.slice(0, 10) : hoyStr);
      list.push({
        id: `event-insumo-${s.id}`,
        titulo: `Insumo: ${s.insumo_nombre} (${s.cantidad} ${s.unidad})`,
        descripcion: `Urgencia: ${s.urgencia} • Solicitado por: ${s.solicitado_por}`,
        fecha_inicio: fecha,
        hora: 'Todo el día',
        todo_el_dia: true,
        tipo_evento: 'llegada_insumo',
        modulo_origen: 'bodega',
        color: COLORES_TIPO.llegada_insumo.text,
        responsable: s.encargado_compra || s.solicitado_por || 'Wendy',
        estado: s.estado === 'en_camino' ? 'en_progreso' : 'pendiente',
        entidad_origen_tipo: 'solicitud_insumo',
        entidad_origen_id: s.id,
      });
    });

    return list;
  }, [eventosCalendario, ordenes, cuentas, tareas, solicitudesInsumos, hoyStr]);

  // 2. Filtros aplicados
  const eventosFiltrados = useMemo(() => {
    return eventosTotales.filter(ev => {
      if (filtros.modulo !== 'todos' && inferModulo(ev) !== filtros.modulo) return false;
      if (filtros.responsable !== 'todos' && ev.responsable !== filtros.responsable && ev.responsable !== 'Todos') {
        return false;
      }
      if (filtros.tipoEvento !== 'todos' && ev.tipo_evento !== filtros.tipoEvento) return false;
      if (filtros.estado !== 'todos' && ev.estado !== filtros.estado) return false;
      if (filtros.soloConMeet && !ev.meet_link) return false;
      if (filtros.busqueda.trim()) {
        const q = filtros.busqueda.toLowerCase();
        return (
          ev.titulo.toLowerCase().includes(q) ||
          (ev.descripcion && ev.descripcion.toLowerCase().includes(q)) ||
          (ev.cliente_nombre && ev.cliente_nombre.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [eventosTotales, filtros]);

  // 3. KPIs Ejecutivos del Calendario
  const kpis = useMemo(() => {
    const reunionesHoy = eventosTotales.filter(
      ev =>
        ev.fecha_inicio.startsWith(hoyStr) &&
        ['reunion_equipo', 'reunion_cliente', 'evento_manual'].includes(ev.tipo_evento) &&
        ev.estado !== 'cancelado'
    ).length;

    const hoyDate = new Date(`${hoyStr}T00:00:00`);
    const en7Dias = new Date(hoyDate.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
    const proximos7Dias = eventosTotales.filter(ev => {
      const f = ev.fecha_inicio.slice(0, 10);
      return f >= hoyStr && f <= en7Dias && ev.estado !== 'completado' && ev.estado !== 'cancelado';
    }).length;

    const entregasHoy = eventosTotales.filter(
      ev => ev.fecha_inicio.startsWith(hoyStr) && ev.tipo_evento === 'entrega_pedido' && ev.estado !== 'completado'
    ).length;

    const conGoogle = eventosCalendario.filter(ev => Boolean(ev.google_event_id)).length;
    return { reunionesHoy, proximos7Dias, entregasHoy, conGoogle };
  }, [eventosTotales, eventosCalendario, hoyStr]);

  const eventosDelDiaSeleccionado = useMemo(() => {
    return eventosFiltrados.filter(ev => ev.fecha_inicio.startsWith(selectedDateStr));
  }, [eventosFiltrados, selectedDateStr]);

  const eventosDelDiaDrawerDesktop = useMemo(() => {
    if (!diaDrawerDesktop) return [];
    return eventosFiltrados.filter(ev => {
      if (!ev.fecha_inicio.startsWith(diaDrawerDesktop)) return false;
      if (filtroEstadoDrawer !== 'todos' && ev.estado !== filtroEstadoDrawer) return false;
      return true;
    });
  }, [diaDrawerDesktop, eventosFiltrados, filtroEstadoDrawer]);

  const teamOptions = useMemo(() => {
    const active = usuarios.filter(u => u.activo !== false);
    const names = active.length > 0 ? active.map(u => u.nombre) : ['Germán', 'Wendy', 'Juan'];
    return [
      { value: 'todos', label: '👤 Todos los Responsables' },
      ...names.map(n => ({ value: n, label: n })),
    ];
  }, [usuarios]);

  const openCreateModal = (dateStr?: string, hourStr?: string) => {
    setEditingEvent(null);
    setDraftDateStr(dateStr || selectedDateStr);
    setDraftHourStr(hourStr);
    setEventModalOpen(true);
  };

  const openEditOrDeepLink = (ev: CalendarEvent) => {
    const isEditableEvent =
      !ev.entidad_origen_tipo ||
      ev.entidad_origen_tipo === 'evento_manual' ||
      Boolean(ev.google_event_id);

    if (isEditableEvent && onSaveCalendarEvent) {
      setEditingEvent(ev);
      setDraftDateStr(undefined);
      setDraftHourStr(undefined);
      setEventModalOpen(true);
      return;
    }
    handleDeepLink(ev);
  };

  const handleDeepLink = (ev: CalendarEvent) => {
    if (!onNavigateTab) return;
    switch (ev.entidad_origen_tipo) {
      case 'orden_trabajo':
        onNavigateTab('workflow');
        toast.info('Redirigiendo a Orden de Trabajo en Taller');
        break;
      case 'cuenta_cobro':
        onNavigateTab('cuentas');
        toast.info('Redirigiendo a Cuentas de Cobro');
        break;
      case 'cotizacion':
        onNavigateTab('cotizaciones');
        toast.info('Redirigiendo a Cotizaciones');
        break;
      case 'venta_express':
        onNavigateTab('pos');
        toast.info('Redirigiendo a POS Express');
        break;
      case 'producto_stock':
        onNavigateTab('stock');
        toast.info('Redirigiendo a Stock en Bodega');
        break;
      case 'solicitud_insumo':
      case 'tarea_equipo':
        onNavigateTab('tareas');
        toast.info('Redirigiendo a Tareas e Insumos');
        break;
      default:
        setEditingEvent(ev);
        setEventModalOpen(true);
        return;
    }
    setDiaDrawerDesktop(null);
    setIsBottomSheetOpen(false);
  };

  const handleManualSyncGoogle = async () => {
    if (!onSyncGoogleCalendar) {
      setGoogleModalOpen(true);
      return;
    }
    setSyncingGoogle(true);
    try {
      await onSyncGoogleCalendar();
    } finally {
      setSyncingGoogle(false);
    }
  };

  return (
    <div className="calendar-operational-module" style={{ paddingBottom: '44px', maxWidth: '100%', overflowX: 'hidden' }}>
      {/* 1. Header Profesional con Acciones Directas */}
      <WjgSectionHeader
        title="Calendario & Reuniones"
        subtitle={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span>{eventosFiltrados.length} compromisos activos</span>
            <span>•</span>
            {googleStatus?.connected ? (
              <WjgBadge variant="success">
                Google Calendar: {googleStatus.google_email}
              </WjgBadge>
            ) : (
              <WjgBadge variant="warning">Google Calendar sin vincular</WjgBadge>
            )}
          </span>
        }
        icon={<CalendarIcon size={isMobile ? 20 : 24} color="var(--brand-cyan)" />}
        actions={
          <>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<Settings size={15} />}
              onClick={() => setGoogleModalOpen(true)}
            >
              {isMobile ? 'Google' : 'Configurar Google'}
            </WjgButton>
            {googleStatus?.connected && (
              <WjgButton
                variant="secondary"
                size="sm"
                loading={syncingGoogle}
                leftIcon={<RefreshCw size={15} />}
                onClick={handleManualSyncGoogle}
              >
                Sincronizar
              </WjgButton>
            )}
            {alertEvents.length > 0 && onDeleteCalendarEvent && (
              <WjgButton
                variant="danger"
                size="sm"
                leftIcon={<Trash2 size={14} />}
                onClick={() => setConfirmClearAlertsOpen(true)}
              >
                {isMobile ? `Limpiar (${alertEvents.length})` : `Limpiar alertas (${alertEvents.length})`}
              </WjgButton>
            )}
            <WjgButton
              variant="cyan"
              size="sm"
              leftIcon={<Plus size={16} />}
              onClick={() => openCreateModal(selectedDateStr, '09:00')}
            >
              Nuevo Evento / Meet
            </WjgButton>
          </>
        }
      />

      {/* 2. KPIs Ejecutivos */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
          gap: '10px',
          marginBottom: '14px',
        }}
      >
        <WjgStatCard
          label="Reuniones Hoy"
          value={kpis.reunionesHoy}
          subtitle="Juntas y Google Meet"
          icon={<Video size={17} />}
          accentColor="var(--brand-cyan)"
        />
        <WjgStatCard
          label="Próximos 7 Días"
          value={kpis.proximos7Dias}
          subtitle="Compromisos abiertos"
          icon={<CalendarDays size={17} />}
          accentColor="var(--wjg-tone-purple-text)"
        />
        <WjgStatCard
          label="Entregas Hoy"
          value={kpis.entregasHoy}
          subtitle="Órdenes en taller"
          icon={<CheckCircle2 size={17} />}
          accentColor="var(--wjg-tone-success-text)"
        />
        <WjgStatCard
          label="En Google Calendar"
          value={kpis.conGoogle}
          subtitle={googleStatus?.connected ? 'Sincronizados' : 'Conecta tu cuenta'}
          icon={<Users size={17} />}
          accentColor={googleStatus?.connected ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-warning-text)'}
        />
      </div>

      {/* 3. Selector de Vistas + Navegación + Filtros por Módulo */}
      <div className="glass-card" style={{ padding: isMobile ? '10px 12px' : '12px 16px', marginBottom: '14px', borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          {/* Navegación de Fechas */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <WjgButton
              variant="secondary"
              size="sm"
              onClick={vista === 'semana' || (isMobile && vista === 'agenda') ? prevWeek : prevMonth}
              title="Periodo anterior"
              style={{ width: '36px', padding: 0 }}
              leftIcon={<ChevronLeft size={16} />}
            />
            <WjgButton variant="secondary" size="sm" onClick={goToToday}>
              Hoy
            </WjgButton>
            <WjgButton
              variant="secondary"
              size="sm"
              onClick={vista === 'semana' || (isMobile && vista === 'agenda') ? nextWeek : nextMonth}
              title="Periodo siguiente"
              style={{ width: '36px', padding: 0 }}
              leftIcon={<ChevronRight size={16} />}
            />

            <span style={{ fontSize: isMobile ? '0.95rem' : '1.05rem', fontWeight: 800, color: 'var(--text-main)', marginLeft: '4px', textTransform: 'capitalize' }}>
              {monthYearLabel}
            </span>

            <input
              type="date"
              className="form-input"
              value={selectedDateStr}
              onChange={e => e.target.value && selectDate(e.target.value)}
              style={{ minHeight: '36px', fontSize: '0.8rem', padding: '4px 8px', width: 'auto' }}
              title="Ir a fecha exacta"
            />
          </div>

          {/* Selector de Vistas */}
          <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.04)', padding: '3px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
            {(isMobile ? (['agenda', 'mes'] as const) : (['mes', 'semana', 'dia', 'agenda'] as const)).map(v => (
              <WjgButton
                key={v}
                variant={vista === v ? 'primary' : 'ghost'}
                size="sm"
                style={{ minHeight: '34px', padding: '4px 12px', textTransform: 'capitalize' }}
                onClick={() => setVista(v)}
              >
                {v === 'agenda' && isMobile ? 'Agenda' : v}
              </WjgButton>
            ))}
          </div>
        </div>

        {/* Chips de Separación por Módulo + Filtros */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', maxWidth: '100%', paddingBottom: '2px' }}>
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'calendario', label: '🎥 Reuniones & Eventos' },
              { id: 'ventas', label: '💼 Ventas' },
              { id: 'finanzas', label: '💰 Finanzas' },
              { id: 'taller', label: '🛠️ Taller' },
              { id: 'bodega', label: '📦 Bodega' },
            ].map(tab => {
              const active = filtros.modulo === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFiltros(f => ({ ...f, modulo: tab.id as any }))}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '9999px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    border: active ? '1px solid var(--wjg-tone-cyan-border)' : '1px solid var(--border-subtle)',
                    background: active ? 'var(--wjg-tone-cyan-bg)' : 'var(--bg-elevated)',
                    color: active ? 'var(--wjg-tone-cyan-text)' : 'var(--text-muted)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {isMobile ? (
            <WjgButton
              variant={mostrarFiltrosMobile ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={<SlidersHorizontal size={13} />}
              onClick={() => setMostrarFiltrosMobile(v => !v)}
            >
              Filtros
            </WjgButton>
          ) : (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ minWidth: '165px' }}>
                <WjgSelect
                  compact
                  value={filtros.responsable}
                  onChange={val => setFiltros(f => ({ ...f, responsable: val }))}
                  options={teamOptions}
                />
              </div>
              <div style={{ minWidth: '175px' }}>
                <WjgSelect
                  compact
                  value={filtros.tipoEvento}
                  onChange={val => setFiltros(f => ({ ...f, tipoEvento: val }))}
                  options={[
                    { value: 'todos', label: '🏷️ Todos los Tipos' },
                    { value: 'reunion_equipo', label: '🎥 Reunión Equipo' },
                    { value: 'reunion_cliente', label: '🤝 Reunión Cliente' },
                    { value: 'evento_manual', label: '📅 Evento Manual' },
                    { value: 'entrega_pedido', label: '🛠️ Entrega Pedido' },
                    { value: 'vencimiento_cobro', label: '💰 Cobro Pendiente' },
                    { value: 'alerta_pos', label: '🧾 POS Sin Pagar' },
                    { value: 'vencimiento_cotizacion', label: '📄 Cotización' },
                    { value: 'alerta_stock', label: '📦 Stock Crítico' },
                  ]}
                />
              </div>
              <WjgSearchInput
                compact
                placeholder="Buscar evento..."
                style={{ width: '170px' }}
                value={filtros.busqueda}
                onChange={val => setFiltros(f => ({ ...f, busqueda: val }))}
              />
              <button
                type="button"
                onClick={() => setFiltros(f => ({ ...f, soloConMeet: !f.soloConMeet }))}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  border: filtros.soloConMeet ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.12)',
                  background: filtros.soloConMeet ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.04)',
                  color: filtros.soloConMeet ? '#38bdf8' : '#94a3b8',
                }}
              >
                <Video size={13} /> Solo Meet
              </button>
            </div>
          )}
        </div>

        {isMobile && mostrarFiltrosMobile && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <WjgSelect
              compact
              value={filtros.responsable}
              onChange={val => setFiltros(f => ({ ...f, responsable: val }))}
              options={teamOptions}
            />
            <WjgSearchInput
              compact
              placeholder="Buscar por texto o cliente..."
              value={filtros.busqueda}
              onChange={val => setFiltros(f => ({ ...f, busqueda: val }))}
            />
            <WjgSwitch
              checked={Boolean(filtros.soloConMeet)}
              onChange={v => setFiltros(f => ({ ...f, soloConMeet: v }))}
              label="Solo reuniones con Google Meet"
            />
          </div>
        )}
      </div>

      {/* 4. VISTA MÓVIL PRINCIPAL (Strip Semanal + Tarjetas Táctiles) */}
      {isMobile && vista === 'agenda' && (
        <div className="mobile-calendar-view" style={{ width: '100%', overflowX: 'hidden' }}>
          <MobileWeekStrip
            weekDays={weekDays}
            eventos={eventosFiltrados}
            selectedDateStr={selectedDateStr}
            monthYearLabel={monthYearLabel}
            onSelectDate={selectDate}
            onPrevWeek={prevWeek}
            onNextWeek={nextWeek}
            onGoToToday={goToToday}
            touchHandlers={touchHandlers}
            onOpenBottomSheet={() => setIsBottomSheetOpen(true)}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', padding: '0 4px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: 'var(--text-main)' }}>{selectedDayLabel}</h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {eventosDelDiaSeleccionado.length} compromiso(s) en esta fecha
              </span>
            </div>
            <WjgButton variant="secondary" size="sm" onClick={() => setIsBottomSheetOpen(true)}>
              Filtrar Día
            </WjgButton>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {eventosDelDiaSeleccionado.length === 0 ? (
              <WjgEmptyState
                icon={<CheckCircle2 size={36} color="#10b981" />}
                title="Sin compromisos para esta fecha"
                description="Toca otro día arriba o agenda una nueva reunión con Google Meet."
                action={
                  <WjgButton variant="cyan" size="sm" leftIcon={<Plus size={15} />} onClick={() => openCreateModal(selectedDateStr, '09:00')}>
                    Agendar Reunión / Evento
                  </WjgButton>
                }
              />
            ) : (
              eventosDelDiaSeleccionado.map(ev => (
                <MobileEventCard
                  key={ev.id}
                  event={ev}
                  onDeepLink={handleDeepLink}
                  onEdit={openEditOrDeepLink}
                  onReschedule={e => {
                    setEventoReprogramar(e);
                    setNuevaFechaInput(e.fecha_inicio.slice(0, 10));
                  }}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. VISTA A: MENSUAL */}
      {vista === 'mes' && (
        <div className="glass-card" style={{ padding: isMobile ? '10px' : '16px', overflowX: 'auto', borderRadius: '16px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? 'repeat(7, 1fr)' : 'repeat(7, minmax(130px, 1fr))',
              gap: '4px',
              textAlign: 'center',
              fontWeight: 800,
              fontSize: isMobile ? '0.7rem' : '0.76rem',
              color: 'var(--text-muted)',
              marginBottom: '8px',
            }}
          >
            {(isMobile ? ['L', 'M', 'M', 'J', 'V', 'S', 'D'] : ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO', 'DOMINGO']).map((d, i) => (
              <div key={i}>{d}</div>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? 'repeat(7, 1fr)' : 'repeat(7, minmax(130px, 1fr))',
              gap: isMobile ? '3px' : '6px',
            }}
          >
            {monthDays.map(dia => {
              const esHoy = dia.dateStr === hoyStr;
              const esSeleccionado = dia.dateStr === selectedDateStr;
              const eventosDelDia = eventosFiltrados.filter(ev => ev.fecha_inicio.startsWith(dia.dateStr));

              return (
                <div
                  key={dia.dateStr}
                  onClick={() => {
                    selectDate(dia.dateStr);
                    if (isMobile) setIsBottomSheetOpen(true);
                    else setDiaDrawerDesktop(dia.dateStr);
                  }}
                  style={{
                    minHeight: isMobile ? '56px' : '118px',
                    background: dia.isCurrentMonth
                      ? esHoy
                        ? 'var(--wjg-tone-cyan-bg)'
                        : 'var(--bg-surface)'
                      : 'var(--bg-elevated)',
                    border: esHoy
                      ? '1.5px solid var(--brand-cyan)'
                      : esSeleccionado
                        ? '1px solid var(--wjg-tone-cyan-border)'
                        : '1px solid var(--border-subtle)',
                    borderRadius: isMobile ? '8px' : '10px',
                    padding: isMobile ? '4px 2px' : '7px',
                    display: 'flex',
                    flexDirection: 'column',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    opacity: dia.isCurrentMonth ? 1 : 0.45,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', padding: '0 2px' }}>
                    <span
                      style={{
                        fontSize: isMobile ? '0.75rem' : '0.82rem',
                        fontWeight: esHoy ? 900 : 700,
                        color: esHoy ? 'var(--brand-cyan)' : dia.isCurrentMonth ? 'var(--text-main)' : 'var(--text-muted)',
                      }}
                    >
                      {dia.dayNumber}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                      {eventosDelDia.length > 0 && (
                        <span
                          style={{
                            fontSize: '0.62rem',
                            background: 'rgba(56, 189, 248, 0.2)',
                            color: 'var(--brand-cyan)',
                            padding: '1px 5px',
                            borderRadius: '4px',
                            fontWeight: 800,
                          }}
                        >
                          {eventosDelDia.length}
                        </span>
                      )}
                      {!isMobile && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            openCreateModal(dia.dateStr, '09:00');
                          }}
                          title="Agendar evento en este día"
                          style={{
                            background: 'rgba(255,255,255,0.06)',
                            border: 'none',
                            borderRadius: '4px',
                            color: '#94a3b8',
                            width: '18px',
                            height: '18px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          <Plus size={11} />
                        </button>
                      )}
                    </div>
                  </div>

                  {isMobile ? (
                    <div style={{ display: 'flex', gap: '2px', justifyContent: 'center', marginTop: 'auto', minHeight: '6px' }}>
                      {eventosDelDia.slice(0, 3).map((ev, i) => (
                        <span
                          key={i}
                          style={{
                            width: '4px',
                            height: '4px',
                            borderRadius: '50%',
                            backgroundColor: COLORES_TIPO[ev.tipo_evento]?.text || '#38bdf8',
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, overflowY: 'hidden' }}>
                      {eventosDelDia.slice(0, 3).map(ev => {
                        const cfg = COLORES_TIPO[ev.tipo_evento] || COLORES_TIPO.evento_manual;
                        return (
                          <div
                            key={ev.id}
                            onClick={e => {
                              e.stopPropagation();
                              openEditOrDeepLink(ev);
                            }}
                            style={{
                              background: cfg.bg,
                              border: `1px solid ${cfg.border}`,
                              color: cfg.text,
                              borderRadius: '5px',
                              padding: '2px 5px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              opacity: ev.estado === 'completado' ? 0.65 : 1,
                            }}
                          >
                            <span>{cfg.icon}</span>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>{ev.titulo}</span>
                            {ev.meet_link && <Video size={10} color="#38bdf8" style={{ flexShrink: 0 }} />}
                          </div>
                        );
                      })}
                      {eventosDelDia.length > 3 && (
                        <span style={{ fontSize: '0.68rem', color: 'var(--brand-cyan)', fontWeight: 800, textAlign: 'center', marginTop: 'auto' }}>
                          +{eventosDelDia.length - 3} más
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. VISTA B & C: SEMANA / DÍA CON REJILLA HORARIA REAL */}
      {!isMobile && (vista === 'semana' || vista === 'dia') && (
        <CalendarTimeGrid
          mode={vista}
          days={weekDays}
          selectedDateStr={selectedDateStr}
          hoyStr={hoyStr}
          eventos={eventosFiltrados}
          colorMap={COLORES_TIPO}
          onSelectEvent={openEditOrDeepLink}
          onCreateAtSlot={(dateStr, hourStr) => openCreateModal(dateStr, hourStr)}
        />
      )}

      {/* 7. VISTA D: AGENDA COMPLETA (DESKTOP) */}
      {!isMobile && vista === 'agenda' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {eventosFiltrados.length === 0 ? (
            <WjgEmptyState
              icon={<CalendarIcon size={36} color="var(--brand-cyan)" />}
              title="No hay compromisos con los filtros seleccionados"
              description="Ajusta los filtros o agenda una nueva reunión con el equipo."
              action={
                <WjgButton variant="cyan" size="sm" leftIcon={<Plus size={15} />} onClick={() => openCreateModal(selectedDateStr, '09:00')}>
                  Nuevo Evento / Meet
                </WjgButton>
              }
            />
          ) : (
            eventosFiltrados.map(ev => {
              const cfg = COLORES_TIPO[ev.tipo_evento] || COLORES_TIPO.evento_manual;
              const resp = AVATARES_RESPONSABLE[ev.responsable] || { color: '#94a3b8', badge: '?' };
              const canDel = canUserCancelOrDeleteEvent(ev, currentUser) && (!ev.entidad_origen_tipo || ev.entidad_origen_tipo === 'evento_manual');

              return (
                <div
                  key={ev.id}
                  className="glass-card"
                  style={{
                    margin: 0,
                    padding: '14px 18px',
                    borderLeft: `4px solid ${cfg.text}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                    borderRadius: '12px',
                    opacity: ev.estado === 'completado' ? 0.72 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 280px' }}>
                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '10px',
                        background: cfg.bg,
                        border: `1px solid ${cfg.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.2rem',
                        flexShrink: 0,
                      }}
                    >
                      {cfg.icon}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.96rem' }}>{ev.titulo}</span>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            color: resp.color,
                            background: 'rgba(255,255,255,0.06)',
                            padding: '2px 7px',
                            borderRadius: '4px',
                          }}
                        >
                          {ev.responsable}
                        </span>
                        {ev.google_event_id && <WjgBadge variant="cyan">Google</WjgBadge>}
                      </div>
                      {ev.descripcion && (
                        <p style={{ margin: '3px 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {ev.descripcion}
                        </p>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {ev.monto !== undefined && ev.monto > 0 && (
                      <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#10b981' }}>
                        ${ev.monto.toLocaleString('es-CO')} COP
                      </span>
                    )}

                    <div style={{ textAlign: 'right', marginRight: '4px' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)' }}>
                        📅 {ev.fecha_inicio.slice(0, 10)} {ev.hora && !ev.todo_el_dia ? `• ${ev.hora}` : ''}
                      </div>
                      <span style={{ fontSize: '0.68rem', color: cfg.text, textTransform: 'uppercase', fontWeight: 800 }}>
                        {cfg.label}
                      </span>
                    </div>

                    {ev.meet_link && (
                      <WjgButton
                        variant="cyan"
                        size="sm"
                        leftIcon={<Video size={13} />}
                        onClick={() => window.open(ev.meet_link!, '_blank', 'noopener,noreferrer')}
                      >
                        Meet
                      </WjgButton>
                    )}

                    <WjgButton
                      variant="primary"
                      size="sm"
                      rightIcon={<ExternalLink size={13} />}
                      onClick={() => openEditOrDeepLink(ev)}
                    >
                      Abrir
                    </WjgButton>

                    {canDel && onDeleteCalendarEvent && (
                      <WjgButton
                        variant="danger"
                        size="sm"
                        leftIcon={<Trash2 size={13} />}
                        onClick={() => setDeleteTargetEvent(ev)}
                        title="Cancelar reunión"
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 8. BOTTOM SHEET MÓVIL */}
      <MobileBottomSheet
        isOpen={isBottomSheetOpen}
        dateStr={selectedDateStr}
        dayLabel={selectedDayLabel}
        eventos={eventosDelDiaSeleccionado}
        onClose={() => setIsBottomSheetOpen(false)}
        onDeepLink={handleDeepLink}
        onEditEvent={openEditOrDeepLink}
        onCreateEvent={dStr => openCreateModal(dStr, '09:00')}
        onReschedule={e => {
          setEventoReprogramar(e);
          setNuevaFechaInput(e.fecha_inicio.slice(0, 10));
        }}
      />

      {/* 9. DRAWER LATERAL DESKTOP */}
      {diaDrawerDesktop && !isMobile && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
          onClick={() => setDiaDrawerDesktop(null)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              height: '100%',
              background: 'var(--bg-popover)',
              borderLeft: '1px solid var(--border-subtle)',
              padding: '24px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: 'var(--shadow-popover)',
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CalendarIcon size={20} color="var(--brand-cyan)" />
                  Agenda del Día
                </h3>
                <span style={{ fontSize: '0.85rem', color: 'var(--brand-cyan)', fontWeight: 700 }}>
                  📅 {diaDrawerDesktop}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <WjgButton
                  variant="cyan"
                  size="sm"
                  leftIcon={<Plus size={14} />}
                  onClick={() => {
                    const target = diaDrawerDesktop;
                    setDiaDrawerDesktop(null);
                    openCreateModal(target, '09:00');
                  }}
                >
                  Agendar
                </WjgButton>
                <button
                  type="button"
                  onClick={() => setDiaDrawerDesktop(null)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['todos', 'pendiente', 'en_progreso', 'completado'] as const).map(st => (
                <WjgButton
                  key={st}
                  variant={filtroEstadoDrawer === st ? 'primary' : 'secondary'}
                  size="sm"
                  style={{ fontSize: '0.72rem', textTransform: 'capitalize' }}
                  onClick={() => setFiltroEstadoDrawer(st)}
                >
                  {st.replace('_', ' ')}
                </WjgButton>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
              {eventosDelDiaDrawerDesktop.length === 0 ? (
                <WjgEmptyState
                  icon={<CheckCircle2 size={34} color="#34d399" />}
                  title="Sin compromisos en esta fecha"
                  description="Puedes agendar una nueva reunión o recordatorio aquí."
                />
              ) : (
                eventosDelDiaDrawerDesktop.map(ev => {
                  const cfg = COLORES_TIPO[ev.tipo_evento] || COLORES_TIPO.evento_manual;
                  const canDel = canUserCancelOrDeleteEvent(ev, currentUser) && (!ev.entidad_origen_tipo || ev.entidad_origen_tipo === 'evento_manual');
                  return (
                    <div
                      key={ev.id}
                      style={{
                        background: cfg.bg,
                        border: `1px solid ${cfg.border}`,
                        borderLeft: `4px solid ${cfg.text}`,
                        borderRadius: '10px',
                        padding: '12px 14px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                        <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)' }}>{ev.titulo}</span>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: cfg.text, background: 'var(--bg-elevated)', padding: '2px 6px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                          {cfg.label}
                        </span>
                      </div>
                      {ev.descripcion && (
                        <p style={{ margin: '0 0 10px 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {ev.descripcion}
                        </p>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          👤 {ev.responsable} • {ev.hora || 'Todo el día'}
                        </span>

                        <div style={{ display: 'flex', gap: '6px' }}>
                          {ev.meet_link && (
                            <WjgButton
                              variant="cyan"
                              size="sm"
                              leftIcon={<Video size={12} />}
                              onClick={() => window.open(ev.meet_link!, '_blank', 'noopener,noreferrer')}
                            >
                              Meet
                            </WjgButton>
                          )}
                          <WjgButton
                            variant="primary"
                            size="sm"
                            rightIcon={<Edit3 size={12} />}
                            onClick={() => {
                              setDiaDrawerDesktop(null);
                              openEditOrDeepLink(ev);
                            }}
                          >
                            Abrir
                          </WjgButton>
                          {canDel && onDeleteCalendarEvent && (
                            <WjgButton
                              variant="danger"
                              size="sm"
                              leftIcon={<Trash2 size={12} />}
                              onClick={() => setDeleteTargetEvent(ev)}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 10. MODAL DE REPROGRAMACIÓN RÁPIDA DE ENTIDADES */}
      <WjgModal
        isOpen={Boolean(eventoReprogramar)}
        onClose={() => setEventoReprogramar(null)}
        maxWidth="420px"
        title="Reprogramar Compromiso"
        subtitle={eventoReprogramar?.titulo}
        icon={<CalendarIcon size={18} color="#38bdf8" />}
        footer={
          <>
            <WjgButton variant="secondary" size="sm" onClick={() => setEventoReprogramar(null)}>
              Cancelar
            </WjgButton>
            <WjgButton
              variant="save"
              size="sm"
              onClick={() => {
                if (!eventoReprogramar) return;
                if (eventoReprogramar.entidad_origen_tipo === 'orden_trabajo' && onActualizarOT) {
                  const match = ordenes.find(o => o.id === eventoReprogramar.entidad_origen_id);
                  if (match) {
                    onActualizarOT({ ...match, fecha_finalizacion: nuevaFechaInput });
                    toast.success(`Fecha de entrega actualizada para ${match.numero_ot}`);
                  }
                } else if (eventoReprogramar.entidad_origen_tipo === 'tarea_equipo' && onActualizarTarea) {
                  const match = tareas.find(t => t.id === eventoReprogramar.entidad_origen_id);
                  if (match) {
                    onActualizarTarea({ ...match, fecha_limite: nuevaFechaInput });
                    toast.success('Plazo de tarea actualizado');
                  }
                }
                setEventoReprogramar(null);
              }}
            >
              Guardar Cambios
            </WjgButton>
          </>
        }
      >
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 0 }}>
          {eventoReprogramar?.descripcion}
        </p>
        <label className="form-label">Nueva Fecha Programada</label>
        <input
          type="date"
          className="form-input"
          value={nuevaFechaInput}
          onChange={e => setNuevaFechaInput(e.target.value)}
        />
      </WjgModal>

      {/* 11. MODAL CREAR / EDITAR REUNIÓN MEET Y EVENTO */}
      <CalendarEventModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        initialEvent={editingEvent}
        defaultDateStr={draftDateStr}
        defaultHour={draftHourStr}
        usuarios={usuarios}
        clientes={clientes}
        currentUser={currentUser}
        activeOperator={activeOperator}
        googleConnected={Boolean(googleStatus?.connected)}
        onSave={async (ev, opts) => {
          if (onSaveCalendarEvent) {
            await onSaveCalendarEvent(ev, opts);
          }
        }}
        onDelete={onDeleteCalendarEvent}
      />

      {/* 12. MODAL CONFIGURACIÓN GOOGLE CALENDAR */}
      <GoogleCalendarConnectModal
        isOpen={googleModalOpen}
        onClose={() => setGoogleModalOpen(false)}
        status={googleStatus}
        usuarios={usuarios}
        onRefreshStatus={async () => {
          if (onRefreshGoogleStatus) await onRefreshGoogleStatus();
        }}
        onPullGoogleEvents={async () => {
          if (onSyncGoogleCalendar) await onSyncGoogleCalendar();
        }}
      />

      {/* 13. CONFIRMACIÓN ELIMINACIÓN DIRECTA */}
      <WjgConfirmModal
        isOpen={Boolean(deleteTargetEvent)}
        onClose={() => setDeleteTargetEvent(null)}
        loading={deletingEvent}
        variant="danger"
        title="¿Cancelar reunión o evento?"
        confirmText="Sí, cancelar evento"
        message={
          <span>
            Se eliminará <strong>{deleteTargetEvent?.titulo}</strong> de la agenda
            {deleteTargetEvent?.google_event_id ? ' y se notificará la cancelación en Google Calendar.' : '.'}
          </span>
        }
        onConfirm={async () => {
          if (!deleteTargetEvent || !onDeleteCalendarEvent) return;
          setDeletingEvent(true);
          try {
            await onDeleteCalendarEvent(deleteTargetEvent);
            setDeleteTargetEvent(null);
          } finally {
            setDeletingEvent(false);
          }
        }}
      />

      {/* 14. CONFIRMACIÓN LIMPIEZA MASIVA DE ALERTAS OPERATIVAS */}
      <WjgConfirmModal
        isOpen={confirmClearAlertsOpen}
        onClose={() => setConfirmClearAlertsOpen(false)}
        loading={clearingAlerts}
        variant="danger"
        title="Limpiar alertas acumuladas del calendario"
        confirmText={`Borrar ${alertEvents.length} alerta(s)`}
        cancelText="Cancelar"
        message={`¿Eliminar las ${alertEvents.length} alerta(s) operativa(s) acumulada(s) en calendar_events (las reuniones manuales y eventos de Google Meet NO se borran)?`}
        onConfirm={async () => {
          if (!onDeleteCalendarEvent) return;
          setClearingAlerts(true);
          try {
            for (const ev of alertEvents) {
              await onDeleteCalendarEvent(ev);
            }
            setConfirmClearAlertsOpen(false);
            toast.success(`${alertEvents.length} alerta(s) eliminada(s) del calendario.`);
          } finally {
            setClearingAlerts(false);
          }
        }}
      />
    </div>
  );
};
