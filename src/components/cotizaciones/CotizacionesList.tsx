import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Send, 
  FileDown, 
  CheckCircle2, 
  AlertCircle, 
  Plus,
  ArrowUpDown,
  X,
  User,
  UserPlus,
  UserCheck,
  Image as ImageIcon,
  Edit,
  RotateCw,
  Check,
  CreditCard,
  Trash2,
  Lock,
  BellRing,
  Eye,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { CalendarEvent, CancelacionCotizacionOptions, ConsumoRealProduccion, Cotizacion, EstadoCotizacion, EstadoRevisionDocumento, ConfiguracionTaller, OrdenTrabajo, DatosPagoRegistro, ModoMargen, TabType } from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';
import { WjgActionMenu, WjgAlertBanner, WjgBadge, WjgButton, WjgConfirmModal, WjgProgressBar, WjgSelect, getAlertSurfaceClassName, resolvePaymentAlert, toast, type WjgActionMenuItem } from '../ui';
import { SalesFilterToolbar } from '../common/SalesFilterToolbar';
import { ArchivedOrdersAccordion, type ArchivedSubFilter } from '../common/ArchivedOrdersAccordion';
import { ModalCancelarCotizacion } from './ModalCancelarCotizacion';
import { ModuleAlertBar } from '../alerts/ModuleAlertBar';
import {
  buildCotizacionAlertCandidate,
  dispatchOperationalAlert,
  evaluateVentasCotizacionAlerts
} from '../../services/operationalAlertsService';
import { VentaExpress } from '../../types/pos';
import {
  buildContextFromCotizacion,
  getTemplateByKey,
  renderPlantilla
} from '../../features/messagingTemplates';
import { generarPDFCotizacion, generarPDFCotizacionBase64, compartirPDFWhatsApp } from '../../services/pdfService';
import { generateCotizacionWhatsAppText } from '../../services/whatsappService';
import { WjgMessageDispatcherModal } from '../messaging/WjgMessageDispatcherModal';
import { detect3DPlatform, formatExternalUrl } from '../../services/platformUtils';
import { ModalRegistrarPago } from '../common/ModalRegistrarPago';
import { ComprobanteLightboxModal } from '../payments/ComprobanteLightboxModal';
import { isImageProofRef } from '../../services/paymentProofStorageService';
import { StorageService } from '../../services/storageService';
import { CatalogoClientesStats, FiltroTipoCliente, coincideBusquedaCliente } from '../../utils/customerClassification';
import { OwnerBadgeSelector } from '../common/OwnerBadgeSelector';
import { matchesOwnerFilter } from '../../utils/salesOwnership';
import {
  isCotizacionArchived,
  isCotizacionCanceled,
  isCotizacionDelivered100
} from '../../utils/orderClosureHelper';

interface CotizacionesListProps {
  cotizaciones: Cotizacion[];
  config: ConfiguracionTaller;
  ordenes?: OrdenTrabajo[];
  ventas?: VentaExpress[];
  consumosReales?: ConsumoRealProduccion[];
  pendingSyncCount?: number;
  onForceSyncLocal?: () => Promise<void> | void;
  onUpdateEstado: (cotId: string, nuevoEstado: EstadoCotizacion) => void;
  onEditarCotizacion?: (cot: Cotizacion) => void;
  onAprobarCotizacion: (cot: Cotizacion, datosPago?: DatosPagoRegistro, redirigirTaller?: boolean) => void;
  onActualizarPagoCotizacion?: (cotId: string, datosPago: DatosPagoRegistro) => void;
  onCancelarCotizacion?: (cotId: string, opciones: CancelacionCotizacionOptions) => Promise<void> | void;
  onEliminarCotizacion?: (cotId: string, numeroCot?: string) => void;
  onToggleModoMargenCotizacion?: (cot: Cotizacion, nuevoModo: ModoMargen) => void;
  onActualizarRevisionCotizacion?: (
    cotId: string,
    patch: { estado_revision: EstadoRevisionDocumento; revisado_por?: string; revisado_at?: string }
  ) => void;
  onReasignarResponsable?: (cotId: string, nuevoResponsable: string | null) => void;
  onNuevaCotizacion: () => void;
  onNavigateTab?: (tab: TabType) => void;
  onOpenClosedArchive?: () => void;
  usuarios?: UsuarioTaller[];
  calendarEvents?: CalendarEvent[];
  googleCalendarConnected?: boolean;
  activeOperator?: string;
  activeOperatorId?: string;
  canManagePayments?: boolean;
  canReversePayments?: boolean;
  onAlertEventSaved?: (event: CalendarEvent) => void;
}

export type TipoOrden = 'reciente' | 'antigua' | 'cliente_az' | 'cliente_za' | 'monto_desc' | 'monto_asc';

export const CotizacionesList: React.FC<CotizacionesListProps> = ({
  cotizaciones,
  config,
  ordenes = [],
  ventas = [],
  consumosReales = [],
  pendingSyncCount = 0,
  onForceSyncLocal,
  onUpdateEstado,
  onEditarCotizacion,
  onAprobarCotizacion,
  onActualizarPagoCotizacion,
  onCancelarCotizacion,
  onEliminarCotizacion,
  onToggleModoMargenCotizacion,
  onActualizarRevisionCotizacion,
  onReasignarResponsable,
  onNuevaCotizacion,
  onNavigateTab,
  onOpenClosedArchive,
  usuarios = [],
  calendarEvents = [],
  googleCalendarConnected = false,
  activeOperator,
  activeOperatorId,
  canManagePayments = true,
  canReversePayments = true,
  onAlertEventSaved
}) => {
  const [syncingLocals, setSyncingLocals] = useState(false);
  const [sendingAlertCotId, setSendingAlertCotId] = useState<string | null>(null);
  const [cotParaNotificar, setCotParaNotificar] = useState<{ cot: Cotizacion; destino: 'revision' | 'cliente' } | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroPago, setFiltroPago] = useState<'todos' | 'pendiente' | 'abono' | 'fiado' | 'pagado'>('todos');
  const [filtroResponsable, setFiltroResponsable] = useState<string>('todos');
  const [filtroTipoCliente, setFiltroTipoCliente] = useState<FiltroTipoCliente>('todos');
  const [busqueda, setBusqueda] = useState<string>('');
  const [clienteSeleccionado, setClienteSeleccionado] = useState<string>('todos');
  const [criterioOrden, setCriterioOrden] = useState<TipoOrden>('reciente');
  const [previewModalImg, setPreviewModalImg] = useState<{ url: string; title: string } | null>(null);
  const [cotParaGestionarPago, setCotParaGestionarPago] = useState<{ cot: Cotizacion; esAprobacion: boolean } | null>(null);
  const [soporteCotLightbox, setSoporteCotLightbox] = useState<Cotizacion | null>(null);
  const [cotParaCancelar, setCotParaCancelar] = useState<Cotizacion | null>(null);
  const [cotParaEliminar, setCotParaEliminar] = useState<Cotizacion | null>(null);
  const [cotConfirmarEnvio, setCotConfirmarEnvio] = useState<Cotizacion | null>(null);
  const [archivedOpen, setArchivedOpen] = useState<boolean>(false);
  const [archivedSubFilter, setArchivedSubFilter] = useState<ArchivedSubFilter>('todos');

  const cotizacionesSinProduccionAlerts = useMemo(
    () => evaluateVentasCotizacionAlerts(cotizaciones, ordenes),
    [cotizaciones, ordenes]
  );

  // Catálogo consolidado de clientes y métricas de transacciones
  const clientesStats = useMemo(() => {
    const listadoVentas = ventas && ventas.length > 0 
      ? ventas 
      : (typeof window !== 'undefined' ? StorageService.getVentasExpress() : []);
    return new CatalogoClientesStats(cotizaciones, listadoVentas);
  }, [cotizaciones, ventas]);

  // Cotizaciones operativas activas vs Entregadas y Canceladas (desplegable al fondo + Finanzas)
  const cotizacionesOperativas = useMemo(
    () => cotizaciones.filter(c => !isCotizacionArchived(c, ordenes)),
    [cotizaciones, ordenes]
  );
  const cotizacionesArchivadas = useMemo(
    () => cotizaciones.filter(c => isCotizacionArchived(c, ordenes)),
    [cotizaciones, ordenes]
  );
  const cotizacionesCerradasCount = cotizacionesArchivadas.length;

  // Conteos para los chips segmentadores por tipo de cliente
  const conteosTipoCliente = useMemo(() => {
    let nuevos = 0;
    let recurrentes = 0;
    cotizacionesOperativas.forEach(c => {
      if (clientesStats.esClienteNuevo(c.cliente)) {
        nuevos++;
      } else {
        recurrentes++;
      }
    });
    return { todos: cotizacionesOperativas.length, nuevos, recurrentes };
  }, [cotizacionesOperativas, clientesStats]);

  // Función auxiliar para parsear y comparar números de cotización como "25-073"
  const parseCotNumber = (num: string): number => {
    const clean = (num || '').trim();
    const match = clean.match(/^(\d{2})-(\d+)$/);
    if (match) {
      const year = parseInt(match[1], 10) || 0;
      const seq = parseInt(match[2], 10) || 0;
      return year * 100000 + seq;
    }
    const digitsOnly = parseInt(clean.replace(/\D/g, ''), 10);
    return isNaN(digitsOnly) ? 0 : digitsOnly;
  };

  // Lista de clientes únicos con conteo de cotizaciones
  const listaClientesUnicos = useMemo(() => {
    const map = new Map<string, number>();
    cotizaciones.forEach(c => {
      const nombre = c.cliente?.nombre?.trim();
      if (nombre) {
        map.set(nombre, (map.get(nombre) || 0) + 1);
      }
    });
    return Array.from(map.entries())
      .map(([nombre, count]) => ({ nombre, count }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [cotizaciones]);

  // Filtrado y ordenamiento compartido para operativas y archivadas
  const applyCommonQuoteFiltersAndSort = (base: Cotizacion[], applyStatusAndPago: boolean) => {
    let resultado = [...base];

    if (applyStatusAndPago && filtroEstado !== 'todos' && filtroEstado !== 'archivadas') {
      resultado = resultado.filter(c => c.estado === filtroEstado);
    }

    if (applyStatusAndPago && filtroPago !== 'todos') {
      resultado = resultado.filter(c => {
        if (filtroPago === 'pagado') return c.estado_pago === 'Pagado Total';
        if (filtroPago === 'fiado') return c.estado_pago === 'Fiado / Crédito';
        if (filtroPago === 'abono') return c.estado_pago === 'Abono Parcial';
        if (filtroPago === 'pendiente') return !c.estado_pago || c.estado_pago === 'Pendiente';
        return true;
      });
    }

    if (filtroResponsable !== 'todos') {
      resultado = resultado.filter(c => matchesOwnerFilter(c.vendedor, filtroResponsable, activeOperator));
    }

    if (filtroTipoCliente === 'nuevos') {
      resultado = resultado.filter(c => clientesStats.esClienteNuevo(c.cliente));
    } else if (filtroTipoCliente === 'recurrentes') {
      resultado = resultado.filter(c => clientesStats.esClienteRecurrente(c.cliente));
    }

    if (clienteSeleccionado !== 'todos') {
      resultado = resultado.filter(c =>
        c.cliente?.nombre?.toLowerCase().trim() === clienteSeleccionado.toLowerCase().trim()
      );
    }

    if (busqueda.trim()) {
      const q = busqueda.toLowerCase().trim();
      resultado = resultado.filter(c => {
        const matchNumero = c.numero_cot?.toLowerCase().includes(q);
        const matchCliente = coincideBusquedaCliente(c.cliente, q);
        const matchItems = c.items?.some(it => it.nombre_item?.toLowerCase().includes(q));
        return matchNumero || matchCliente || matchItems;
      });
    }

    resultado.sort((a, b) => {
      switch (criterioOrden) {
        case 'reciente':
          return parseCotNumber(b.numero_cot) - parseCotNumber(a.numero_cot);
        case 'antigua':
          return parseCotNumber(a.numero_cot) - parseCotNumber(b.numero_cot);
        case 'cliente_az':
          return (a.cliente?.nombre || '').localeCompare(b.cliente?.nombre || '');
        case 'cliente_za':
          return (b.cliente?.nombre || '').localeCompare(a.cliente?.nombre || '');
        case 'monto_desc':
          return b.total - a.total;
        case 'monto_asc':
          return a.total - b.total;
        default:
          return parseCotNumber(b.numero_cot) - parseCotNumber(a.numero_cot);
      }
    });

    return resultado;
  };

  const cotizacionesProcesadas = useMemo(
    () =>
      applyCommonQuoteFiltersAndSort(
        filtroEstado === 'archivadas' ? cotizacionesArchivadas : cotizacionesOperativas,
        filtroEstado !== 'archivadas'
      ),
    [cotizacionesOperativas, cotizacionesArchivadas, filtroEstado, filtroPago, filtroResponsable, filtroTipoCliente, clienteSeleccionado, busqueda, criterioOrden, clientesStats, activeOperator]
  );

  const cotizacionesArchivadasBase = useMemo(
    () => applyCommonQuoteFiltersAndSort(cotizacionesArchivadas, false),
    [cotizacionesArchivadas, filtroResponsable, filtroTipoCliente, clienteSeleccionado, busqueda, criterioOrden, clientesStats, activeOperator]
  );
  const cotizacionesArchivadasEntregadasCount = cotizacionesArchivadasBase.filter(c => !isCotizacionCanceled(c)).length;
  const cotizacionesArchivadasCanceladasCount = cotizacionesArchivadasBase.filter(c => isCotizacionCanceled(c)).length;
  const cotizacionesArchivadasProcesadas = cotizacionesArchivadasBase.filter(c => {
    if (archivedSubFilter === 'entregados') return !isCotizacionCanceled(c);
    if (archivedSubFilter === 'cancelados') return isCotizacionCanceled(c);
    return true;
  });
  const effectiveArchivedOpen = archivedOpen || (busqueda.trim() !== '' && cotizacionesArchivadasBase.length > 0);

  const hayFiltrosActivos = busqueda.trim() !== '' || clienteSeleccionado !== 'todos' || filtroEstado !== 'todos' || filtroPago !== 'todos' || filtroResponsable !== 'todos' || filtroTipoCliente !== 'todos';

  const limpiarFiltros = () => {
    setBusqueda('');
    setClienteSeleccionado('todos');
    setFiltroEstado('todos');
    setFiltroPago('todos');
    setFiltroResponsable('todos');
    setFiltroTipoCliente('todos');
    setCriterioOrden('reciente');
  };

  const handleAceptar = (cot: Cotizacion) => {
    // Abrir modal de aprobación para registrar pago de inmediato
    setCotParaGestionarPago({ cot, esAprobacion: true });
  };

  const handleConfirmarPagoModal = (
    datos: DatosPagoRegistro,
    accion: 'aprobar_y_taller' | 'solo_guardar'
  ) => {
    if (!cotParaGestionarPago) return;
    const { cot, esAprobacion } = cotParaGestionarPago;

    if (accion === 'aprobar_y_taller' || esAprobacion) {
      onAprobarCotizacion(cot, datos, accion === 'aprobar_y_taller');
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.5 }
      });
    } else {
      if (onActualizarPagoCotizacion) {
        onActualizarPagoCotizacion(cot.id, datos);
      } else {
        onAprobarCotizacion(cot, datos, false);
      }
    }
    setCotParaGestionarPago(null);
  };

  // Helper único de tarjeta de cotización (lista activa + acordeón Entregados y Cancelados)
  const renderCotizacionCard = (cot: Cotizacion) => {
    const esCancelada = isCotizacionCanceled(cot);
    const esEntregada100 = !esCancelada && isCotizacionDelivered100(cot, ordenes);
    const saldoCot =
      cot.saldo_pendiente !== undefined
        ? Math.max(0, Number(cot.saldo_pendiente) || 0)
        : Math.max(0, (Number(cot.total) || 0) - (Number(cot.abono) || 0));
    const esPagadoTotal = !esCancelada && (cot.estado_pago === 'Pagado Total' || (saldoCot <= 0 && Number(cot.total) > 0));
    const payAlert = resolvePaymentAlert({
      total: cot.total,
      abono: cot.abono || 0,
      saldoPendiente: cot.saldo_pendiente,
      estadoPago: cot.estado_pago,
      cancelado: esCancelada,
    });
    const otsAsociadas = ordenes.filter(
      o =>
        o.cotizacion_id === cot.id ||
        o.cotizacion_numero === cot.numero_cot ||
        (o.cliente_nombre?.toLowerCase() === cot.cliente?.nombre?.toLowerCase() &&
          cot.items.some(it => it.nombre_item?.toLowerCase() === o.item_nombre?.toLowerCase()))
    );
    const estaAceptada = cot.estado === 'Aceptada' || cot.estado === 'Facturada';
    const esAprobadaProtegida = (cot.estado || '').toLowerCase().includes('aprob') || (cot.estado || '').toLowerCase().includes('factur');
    const esRevisionAprobada = cot.estado_revision === 'aprobada';

    const handleSolicitarEnvioCliente = () => {
      if (esRevisionAprobada) {
        setCotParaNotificar({ cot, destino: 'cliente' });
      } else {
        setCotConfirmarEnvio(cot);
      }
    };

    const menuItems: WjgActionMenuItem[] = [
      ...(!esCancelada
        ? [
            {
              id: 'pago',
              label: 'Pago / Abono',
              icon: <CreditCard size={14} />,
              tone: (esPagadoTotal ? 'success' : 'warning') as 'success' | 'warning',
              onClick: () => setCotParaGestionarPago({ cot, esAprobacion: false }),
            },
            {
              id: 'taller',
              label: estaAceptada
                ? otsAsociadas.length === 0
                  ? 'Aprobar y Enviar a Taller'
                  : 'Reenviar / Gestionar OTs en Taller'
                : 'Aprobar ➔ Taller',
              subtitle:
                otsAsociadas.length > 0
                  ? `${otsAsociadas.length} OT(s): ${otsAsociadas.map(o => o.numero_ot).join(', ')}`
                  : undefined,
              icon: <RotateCw size={14} />,
              tone: 'cyan' as const,
              onClick: () => handleAceptar(cot),
            },
          ]
        : [
            {
              id: 'reactivar',
              label: 'Reactivar a Borrador',
              subtitle: 'Regresa a la lista activa de Cotizaciones',
              icon: <RotateCw size={14} />,
              tone: 'cyan' as const,
              onClick: () => {
                onUpdateEstado(cot.id, 'Borrador');
                toast.success(`Cotización ${cot.numero_cot} reactivada como Borrador.`);
              },
            },
          ]),
      ...(onEditarCotizacion
        ? [
            {
              id: 'editar',
              label: 'Modificar Cotización',
              icon: <Edit size={14} />,
              tone: 'warning' as const,
              onClick: () => onEditarCotizacion(cot),
            },
          ]
        : []),
      {
        id: 'pdf-descargar',
        label: 'Descargar PDF',
        icon: <FileDown size={14} />,
        onClick: () => generarPDFCotizacion(cot, config),
      },
      {
        id: 'pdf-wa',
        label: 'Compartir PDF WhatsApp',
        icon: <FileDown size={14} />,
        tone: 'cyan',
        onClick: () => compartirPDFWhatsApp(cot, config),
      },
      {
        id: 'revisar',
        label: 'Revisar (Grupo WA)',
        icon: <Eye size={14} />,
        dividerBefore: true,
        onClick: () => setCotParaNotificar({ cot, destino: 'revision' }),
      },
      ...(!esRevisionAprobada
        ? [
            {
              id: 'aprobar-rev',
              label: 'Aprobar Revisión Interna',
              icon: <ShieldCheck size={14} />,
              tone: 'success' as const,
              onClick: () => {
                onActualizarRevisionCotizacion?.(cot.id, {
                  estado_revision: 'aprobada',
                  revisado_por: activeOperator || 'Equipo WJGEEKS',
                  revisado_at: new Date().toISOString(),
                });
                toast.success(`Cotización ${cot.numero_cot} aprobada para envío al cliente.`);
              },
            },
          ]
        : []),
      ...(!esCancelada
        ? [
            {
              id: 'enviar-cli',
              label: 'Enviar al Cliente',
              icon: <Send size={14} />,
              tone: 'success' as const,
              onClick: handleSolicitarEnvioCliente,
            },
          ]
        : []),
      ...((cot.estado === 'Borrador' || cot.estado === 'Enviada') &&
      !ordenes.some(o => o.cotizacion_id === cot.id || o.cotizacion_id === cot.numero_cot)
        ? [
            {
              id: 'alertar',
              label: sendingAlertCotId === cot.id ? 'Enviando Alerta...' : 'Alertar equipo (sin OT)',
              icon: <BellRing size={14} />,
              tone: 'warning' as const,
              disabled: sendingAlertCotId === cot.id,
              onClick: async () => {
                setSendingAlertCotId(cot.id);
                try {
                  const cand = buildCotizacionAlertCandidate(cot);
                  const res = await dispatchOperationalAlert(cand, {
                    existingEvents: calendarEvents,
                    usuarios,
                    config,
                    activeOperator,
                    activeOperatorId,
                    googleConnected: googleCalendarConnected,
                    forceNotify: true,
                  });
                  if (onAlertEventSaved) onAlertEventSaved(res.event);
                  toast.success(`Alerta programada para ${cot.numero_cot} (Google Calendar + WA/Correo)`);
                } finally {
                  setSendingAlertCotId(null);
                }
              },
            },
          ]
        : []),
      ...(!esCancelada && onCancelarCotizacion
        ? [
            {
              id: 'archivar-cancelada',
              label: 'No Aceptada / Cancelar',
              subtitle: 'Archiva en Entregados y Cancelados sin borrar',
              icon: <XCircle size={14} />,
              tone: 'warning' as const,
              dividerBefore: true,
              onClick: () => setCotParaCancelar(cot),
            },
          ]
        : []),
      ...(esAprobadaProtegida
        ? [
            {
              id: 'protegida',
              label: 'Protegida (Aprobada/Facturada)',
              subtitle: 'No se puede borrar; usa Cancelar si aplica',
              icon: <Lock size={14} />,
              disabled: true,
              dividerBefore: !onCancelarCotizacion || esCancelada,
              onClick: () => {},
            },
          ]
        : onEliminarCotizacion
          ? [
              {
                id: 'eliminar',
                label: 'Eliminar Definitivamente',
                icon: <Trash2 size={14} />,
                tone: 'danger' as const,
                dividerBefore: esCancelada || !onCancelarCotizacion,
                onClick: () => setCotParaEliminar(cot),
              },
            ]
          : []),
    ];

    return (
      <div key={cot.id} className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')} style={{ margin: 0, padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--brand-cyan)' }}>
                #{cot.numero_cot}
              </span>
              <span
                className={`status-pill ${
                  cot.estado === 'Facturada'
                    ? 'status-terminado'
                    : cot.estado === 'Aceptada'
                    ? 'status-curado'
                    : cot.estado === 'Enviada'
                    ? 'status-imprimiendo'
                    : 'status-cola'
                }`}
                style={
                  cot.estado === 'Parcial'
                    ? { background: 'rgba(234, 179, 8, 0.2)', color: '#fde047', border: '1px solid rgba(234, 179, 8, 0.4)' }
                    : cot.estado === 'Rechazada'
                      ? { background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.4)' }
                      : cot.estado === 'Cancelada'
                        ? { background: 'rgba(148, 163, 184, 0.18)', color: '#cbd5e1', border: '1px solid rgba(148, 163, 184, 0.35)' }
                        : {}
                }
              >
                {cot.estado === 'Parcial'
                  ? '🟡 Parcial (Pendiente Slicer)'
                  : cot.estado === 'Rechazada'
                    ? '❌ No Aceptada'
                    : cot.estado === 'Cancelada'
                      ? '🚫 Cancelada'
                      : cot.estado}
              </span>

              {esEntregada100 && !esPagadoTotal && (
                <WjgBadge variant="warning">📦 Entregada · Saldo pendiente</WjgBadge>
              )}
              {esEntregada100 && esPagadoTotal && (
                <WjgBadge variant="success">✅ Entregada · Pagada 100%</WjgBadge>
              )}
              {esCancelada && cot.cancelada_motivo && (
                <WjgBadge variant="neutral">Motivo: {cot.cancelada_motivo}</WjgBadge>
              )}
              {!esCancelada && (
                <WjgBadge variant={esRevisionAprobada ? 'success' : cot.estado_revision === 'en_revision' ? 'warning' : 'neutral'}>
                  {esRevisionAprobada ? '✓ Rev. Aprobada' : cot.estado_revision === 'en_revision' ? 'En revisión' : 'Sin revisión'}
                </WjgBadge>
              )}

              {(() => {
                const modoActual: ModoMargen = cot.modo_margen || cot.items?.[0]?.modo_margen || config.modo_margen_default || 'margen_bruto';
                const estLower = (cot.estado || '').toLowerCase();
                const blqCambio = estLower.includes('acept') || estLower.includes('aprob') || estLower.includes('factur') || esCancelada;
                const utilidadEst = cot.utilidad_neta_estimada ?? cot.items?.reduce((s, it) => s + ((it.utilidad_neta_unitaria ?? 0) * (it.cantidad || 1)), 0);
                return (
                  <>
                    {onToggleModoMargenCotizacion && !blqCambio ? (
                      <button
                        type="button"
                        onClick={() => onToggleModoMargenCotizacion(cot, modoActual === 'margen_bruto' ? 'markup' : 'margen_bruto')}
                        title="USO INTERNO: clic para alternar esta cotización entre Margen Bruto y Markup"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          border: '1px solid rgba(245, 158, 11, 0.45)',
                          background: 'rgba(245, 158, 11, 0.14)',
                          color: '#fbbf24',
                          cursor: 'pointer'
                        }}
                      >
                        <Lock size={10} />
                        <span>{modoActual === 'margen_bruto' ? 'Margen Bruto ⇄' : 'Markup ⇄'}</span>
                      </button>
                    ) : (
                      <span
                        title="Fórmula interna usada en esta cotización (no visible para el cliente)"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          border: '1px solid rgba(245, 158, 11, 0.3)',
                          background: 'rgba(245, 158, 11, 0.08)',
                          color: '#fcd34d'
                        }}
                      >
                        <Lock size={10} />
                        <span>{modoActual === 'margen_bruto' ? 'Margen Bruto' : 'Markup'}</span>
                      </span>
                    )}
                    {utilidadEst !== undefined && utilidadEst !== 0 && (
                      <span
                        className="tabular-nums"
                        title="Utilidad neta estimada de taller (uso interno)"
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: utilidadEst >= 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                          color: utilidadEst >= 0 ? '#34d399' : '#f87171',
                          border: `1px solid ${utilidadEst >= 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                        }}
                      >
                        Utilidad: ${Math.round(utilidadEst).toLocaleString('es-CO')}
                      </span>
                    )}
                  </>
                );
              })()}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>
                👤 {cot.cliente.nombre}
              </div>
              {clientesStats.esClienteNuevo(cot.cliente) ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    background: 'rgba(16, 185, 129, 0.15)',
                    color: '#34d399',
                    border: '1px solid rgba(16, 185, 129, 0.35)'
                  }}
                  title="Primera cotización registrada en el sistema"
                >
                  <UserPlus size={11} />
                  Cliente Nuevo
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    background: 'rgba(59, 130, 246, 0.15)',
                    color: '#60a5fa',
                    border: '1px solid rgba(59, 130, 246, 0.35)'
                  }}
                  title={`Cliente frecuente (${clientesStats.getTransaccionesCount(cot.cliente)} transacciones)`}
                >
                  <UserCheck size={11} />
                  Cliente Frecuente
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span>📅 {cot.fecha} {cot.cliente.telefono && `| 📱 ${cot.cliente.telefono}`}</span>
              <OwnerBadgeSelector
                owner={cot.vendedor}
                usuarios={usuarios}
                prefix="Vendedor"
                compact
                onReassign={onReasignarResponsable ? (val) => onReasignarResponsable(cot.id, val) : undefined}
              />
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.35rem', color: '#fff' }}>
              ${cot.total.toLocaleString('es-CO')}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {cot.items.length} pieza(s) cotizada(s)
            </div>
            <div style={{ marginTop: '5px' }}>
              {esCancelada ? (
                <WjgBadge variant="neutral">
                  {Number(cot.abono || 0) > 0 ? `Abono retenido: $${Number(cot.abono).toLocaleString('es-CO')}` : 'Archivada ($0 saldo)'}
                </WjgBadge>
              ) : cot.estado_pago === 'Pagado Total' ? (
                <span style={{ fontSize: '0.72rem', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.4)', padding: '2px 8px', borderRadius: '6px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span>🟢 Pagado Total</span>
                  {cot.metodo_pago && <span style={{ opacity: 0.8, fontSize: '0.66rem' }}>({cot.metodo_pago})</span>}
                </span>
              ) : cot.estado_pago === 'Fiado / Crédito' ? (
                <span style={{ fontSize: '0.72rem', background: 'rgba(168, 85, 247, 0.16)', color: '#d8b4fe', border: '1px solid rgba(168, 85, 247, 0.45)', padding: '2px 8px', borderRadius: '6px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span>🤝 Fiado / Crédito</span>
                  <span style={{ color: '#e9d5ff', fontWeight: 800 }}>• Debe: ${saldoCot.toLocaleString('es-CO')}</span>
                </span>
              ) : cot.estado_pago === 'Abono Parcial' ? (
                <span style={{ fontSize: '0.72rem', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.4)', padding: '2px 8px', borderRadius: '6px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span>🟡 Abono: ${(cot.abono || 0).toLocaleString('es-CO')}</span>
                  <span style={{ color: '#f87171', fontWeight: 800 }}>• Debe: ${saldoCot.toLocaleString('es-CO')}</span>
                </span>
              ) : (
                <span style={{ fontSize: '0.72rem', background: 'rgba(239, 68, 68, 0.12)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '2px 8px', borderRadius: '6px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span>🔴 Sin Pago</span>
                  <span style={{ opacity: 0.85, fontSize: '0.68rem' }}>($ {cot.total.toLocaleString('es-CO')})</span>
                </span>
              )}
              {(() => {
                const refTxt = cot.referencia_pago || (!isImageProofRef(cot.comprobante_pago) ? cot.comprobante_pago : '');
                const imgRef = cot.comprobante_url || (isImageProofRef(cot.comprobante_pago) ? cot.comprobante_pago : undefined);
                if (!refTxt && !imgRef) return null;
                return (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '6px', marginTop: '5px', flexWrap: 'wrap' }}>
                    {refTxt && (
                      <span style={{ fontSize: '0.68rem', color: '#7dd3fc', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '5px', padding: '1px 6px', fontWeight: 700 }}>
                        Ref: {refTxt}
                      </span>
                    )}
                    {imgRef && (
                      <button
                        type="button"
                        onClick={() => setSoporteCotLightbox(cot)}
                        style={{ fontSize: '0.68rem', color: '#34d399', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '5px', padding: '1px 7px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        📎 Ver soporte
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Barra de Avance de Pago */}
        {!esCancelada && (
          <div style={{ marginBottom: '12px' }}>
            <WjgProgressBar
              percent={payAlert.percent ?? 0}
              label="Avance de Pago"
              size="sm"
            />
          </div>
        )}

        {/* Resumen de piezas */}
        <div style={{ background: 'rgba(0,0,0,0.25)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {cot.items.map((it) => (
            <div key={it.id} style={{ padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {it.imagen_url && (
                    <img
                      src={it.imagen_url}
                      alt={it.nombre_item}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '5px',
                        objectFit: 'cover',
                        border: '1px solid var(--border-subtle)',
                        background: '#090d15',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                      onClick={() => setPreviewModalImg({ url: it.imagen_url!, title: it.nombre_item })}
                      title="Clic para ver foto en grande"
                    />
                  )}
                  <span>
                    • <strong style={{ color: 'var(--text-main)' }}>{it.nombre_item}</strong> (x{it.cantidad})
                    {it.alto_mm > 0 && <span style={{ opacity: 0.7, marginLeft: '6px', fontSize: '0.75rem' }}>[{it.alto_mm}x{it.ancho_mm}x{it.profundidad_mm}mm]</span>}
                  </span>
                </div>
                <span style={{ fontWeight: 600 }}>${it.precio_total.toLocaleString('es-CO')}</span>
              </div>

              {it.enlaces_compra && it.enlaces_compra.length > 0 && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginLeft: it.imagen_url ? '36px' : '14px', marginTop: '4px' }}>
                  {it.enlaces_compra.map((enl, elIdx) => {
                    const plat = detect3DPlatform(enl.url);
                    return (
                      <a
                        key={elIdx}
                        href={formatExternalUrl(enl.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: '0.7rem',
                          color: plat.color,
                          background: plat.bg,
                          border: `1px solid ${plat.borderColor}`,
                          borderRadius: '4px',
                          padding: '2px 7px',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontWeight: 700
                        }}
                        title={`Abrir ${enl.url}`}
                      >
                        <span>{plat.icon}</span>
                        <span>{enl.titulo || plat.name} ↗</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Acciones simplificadas: OTs/estado + máx 2 botones primarios + menú Más (⋯) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {estaAceptada && !esCancelada && (
              otsAsociadas.length > 0 ? (
                <WjgBadge variant="success" icon={<Check size={11} />}>
                  {otsAsociadas.length} OT ({otsAsociadas.map(o => o.numero_ot).join(', ')})
                </WjgBadge>
              ) : (
                <WjgBadge variant="warning">⚠️ Sin OT en Taller</WjgBadge>
              )
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginLeft: 'auto' }}>
            {esCancelada ? (
              <>
                <WjgButton
                  type="button"
                  variant="cyan"
                  size="sm"
                  leftIcon={<RotateCw size={13} />}
                  onClick={() => {
                    onUpdateEstado(cot.id, 'Borrador');
                    toast.success(`Cotización ${cot.numero_cot} reactivada como Borrador.`);
                  }}
                >
                  Reactivar
                </WjgButton>
                <WjgButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileDown size={13} />}
                  onClick={() => generarPDFCotizacion(cot, config)}
                >
                  PDF
                </WjgButton>
              </>
            ) : (
              <>
                {!estaAceptada ? (
                  <WjgButton
                    type="button"
                    variant="primary"
                    size="sm"
                    leftIcon={<CheckCircle2 size={14} />}
                    onClick={() => handleAceptar(cot)}
                    title="Aprobar esta cotización y generar sus Órdenes de Trabajo en el Taller"
                  >
                    Aprobar ➔ Taller
                  </WjgButton>
                ) : !esPagadoTotal ? (
                  <WjgButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<CreditCard size={13} color="#fbbf24" />}
                    onClick={() => setCotParaGestionarPago({ cot, esAprobacion: false })}
                    style={{ borderColor: 'rgba(245, 158, 11, 0.45)', color: '#fbbf24' }}
                  >
                    Pago / Abono
                  </WjgButton>
                ) : null}

                <WjgButton
                  type="button"
                  variant="whatsapp"
                  size="sm"
                  leftIcon={<Send size={13} />}
                  onClick={handleSolicitarEnvioCliente}
                  title="Enviar cotización al cliente"
                >
                  Enviar
                </WjgButton>
              </>
            )}

            <WjgActionMenu items={menuItems} triggerLabel="Más" />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ width: '100%', minWidth: 0, overflowX: 'clip' }}>
      {/* Encabezado */}
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <FileText size={22} color="var(--brand-cyan)" />
            Historial de Cotizaciones
          </h2>
          <p className="section-subtitle">
            {cotizacionesOperativas.length} cotizaciones activas • Búsqueda rápida, filtros y orden personalizado
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {cotizacionesCerradasCount > 0 && (
            <WjgButton
              variant="secondary"
              size="sm"
              onClick={() => (onOpenClosedArchive ? onOpenClosedArchive() : onNavigateTab?.('finanzas'))}
              title="Ver historial completo en Entregados y Cancelados (Finanzas)"
              style={{ borderColor: 'rgba(16, 185, 129, 0.35)', color: '#34d399', borderRadius: '9999px' }}
            >
              📦 {cotizacionesCerradasCount} en Entregados y Cancelados
            </WjgButton>
          )}
          <WjgButton variant="quote" size="sm" leftIcon={<Plus size={16} />} onClick={onNuevaCotizacion}>
            Nueva Cotización
          </WjgButton>
        </div>
      </div>

      {pendingSyncCount > 0 && (
        <WjgAlertBanner
          tone="warning"
          icon={<AlertCircle size={17} />}
          style={{ marginBottom: '14px' }}
          action={
            onForceSyncLocal ? (
              <WjgButton
                variant="save"
                size="sm"
                loading={syncingLocals}
                leftIcon={<RotateCw size={14} />}
                onClick={async () => {
                  setSyncingLocals(true);
                  try {
                    await onForceSyncLocal();
                  } finally {
                    setSyncingLocals(false);
                  }
                }}
                style={{ minHeight: '36px' }}
              >
                {syncingLocals ? 'Subiendo...' : 'Subir ahora a la nube'}
              </WjgButton>
            ) : undefined
          }
        >
          Hay {pendingSyncCount} cotización(es) guardada(s) solo en este dispositivo sin subir a Supabase.
        </WjgAlertBanner>
      )}

      <ModuleAlertBar
        moduloLabel="Cotizaciones sin pasar a producción"
        candidates={cotizacionesSinProduccionAlerts}
        existingEvents={calendarEvents}
        usuarios={usuarios}
        config={config}
        googleConnected={googleCalendarConnected}
        activeOperator={activeOperator}
        activeOperatorId={activeOperatorId}
        onAlertEventSaved={onAlertEventSaved}
      />

      {/* Barra Unificada de Búsqueda, Filtros y Pestañas de Estado */}
      <SalesFilterToolbar
        busqueda={busqueda}
        onBusquedaChange={setBusqueda}
        searchLabel="BUSCAR POR CLIENTE, N° O ÍTEM"
        searchPlaceholder="Ej: Juan Pérez, 320..., 25-073, Figura..."
        filtroEstado={filtroEstado}
        onFiltroEstadoChange={setFiltroEstado}
        estadoTabs={[
          { id: 'todos', label: 'Todas', badge: cotizacionesOperativas.length },
          { id: 'Parcial', label: '🟡 Parciales', badge: cotizacionesOperativas.filter(c => c.estado === 'Parcial').length },
          { id: 'Facturada', label: 'Facturadas', badge: cotizacionesOperativas.filter(c => c.estado === 'Facturada').length },
          { id: 'Aceptada', label: 'Aceptadas', badge: cotizacionesOperativas.filter(c => c.estado === 'Aceptada').length },
          { id: 'Enviada', label: 'Enviadas', badge: cotizacionesOperativas.filter(c => c.estado === 'Enviada').length },
          { id: 'Borrador', label: 'Borradores', badge: cotizacionesOperativas.filter(c => c.estado === 'Borrador').length },
          { id: 'archivadas', label: '📦 Entregadas / Canceladas', badge: cotizacionesArchivadas.length, accentColor: '#34d399' }
        ]}
        filtroTipoCliente={filtroTipoCliente}
        onFiltroTipoClienteChange={setFiltroTipoCliente}
        conteosTipoCliente={conteosTipoCliente}
        filtroResponsable={filtroResponsable}
        onFiltroResponsableChange={setFiltroResponsable}
        usuarios={usuarios}
        activeOperator={activeOperator}
        extraSelects={
          <>
            <div style={{ minWidth: 0 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <User size={13} color="var(--brand-blue)" />
                FILTRAR POR CLIENTE
              </label>
              <WjgSelect
                compact
                value={clienteSeleccionado}
                onChange={setClienteSeleccionado}
                searchPlaceholder="Buscar cliente..."
                options={[
                  { value: 'todos', label: `Todos los clientes (${listaClientesUnicos.length})` },
                  ...listaClientesUnicos.map(({ nombre, count }) => ({
                    value: nombre,
                    label: nombre,
                    badge: `${count}`,
                  })),
                ]}
              />
            </div>

            <div style={{ minWidth: 0 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <ArrowUpDown size={13} color="var(--brand-purple)" />
                ORDENAR POR
              </label>
              <WjgSelect
                compact
                value={criterioOrden}
                onChange={(val) => setCriterioOrden(val as TipoOrden)}
                options={[
                  { value: 'reciente', label: '⚡ Más reciente a más antigua', subtitle: '25-073 → 25-001' },
                  { value: 'antigua', label: '🕰️ Más antigua a más reciente', subtitle: '25-001 → 25-073' },
                  { value: 'cliente_az', label: '👤 Cliente (A ➔ Z)' },
                  { value: 'cliente_za', label: '👤 Cliente (Z ➔ A)' },
                  { value: 'monto_desc', label: '💰 Mayor a menor valor ($$$ → $)' },
                  { value: 'monto_asc', label: '💵 Menor a mayor valor ($ → $$$)' },
                ]}
              />
            </div>

            <div style={{ minWidth: 0 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <CreditCard size={13} color="#10b981" />
                ESTADO DE PAGO
              </label>
              <WjgSelect
                compact
                value={filtroPago}
                onChange={(val) => setFiltroPago(val as any)}
                options={[
                  { value: 'todos', label: 'Todos los pagos' },
                  { value: 'pagado', label: '🟢 Pagado Total' },
                  { value: 'fiado', label: '🤝 Fiado / Crédito' },
                  { value: 'abono', label: '🟡 Con Abono Parcial' },
                  { value: 'pendiente', label: '🔴 Sin Pago / Pendiente' },
                ]}
              />
            </div>
          </>
        }
        summaryText={
          filtroEstado === 'archivadas' ? (
            <>
              Mostrando <strong style={{ color: '#34d399' }}>{cotizacionesProcesadas.length}</strong> de <strong>{cotizacionesArchivadas.length}</strong> cotizaciones entregadas/canceladas
            </>
          ) : (
            <>
              Mostrando <strong style={{ color: 'var(--brand-cyan)' }}>{cotizacionesProcesadas.length}</strong> de <strong>{cotizacionesOperativas.length}</strong> cotizaciones activas
            </>
          )
        }
        hasActiveFilters={hayFiltrosActivos}
        onClearFilters={limpiarFiltros}
      />

      {/* Lista de Cotizaciones */}
      {cotizacionesProcesadas.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          <FileText size={36} style={{ marginBottom: '12px', opacity: 0.5 }} />
          <p>
            {filtroEstado === 'archivadas'
              ? 'No hay cotizaciones en Entregadas y Canceladas con este filtro.'
              : 'No se encontraron cotizaciones activas con los filtros aplicados.'}
          </p>
          {hayFiltrosActivos ? (
            <button className="btn btn-secondary btn-sm" style={{ marginTop: '14px' }} onClick={limpiarFiltros}>
              Restablecer Filtros
            </button>
          ) : (
            <button className="btn btn-primary btn-sm" style={{ marginTop: '14px' }} onClick={onNuevaCotizacion}>
              Crear Primera Cotización
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {cotizacionesProcesadas.map(cot => renderCotizacionCard(cot))}
        </div>
      )}

      {/* Desplegable al fondo: Entregados y Cancelados */}
      {filtroEstado !== 'archivadas' && (
        <ArchivedOrdersAccordion
          isOpen={effectiveArchivedOpen}
          onToggle={() => setArchivedOpen(prev => !prev)}
          totalCount={cotizacionesArchivadasBase.length}
          deliveredCount={cotizacionesArchivadasEntregadasCount}
          canceledCount={cotizacionesArchivadasCanceladasCount}
          subFilter={archivedSubFilter}
          onSubFilterChange={setArchivedSubFilter}
          hasSearchQuery={busqueda.trim() !== ''}
          onOpenFinanceArchive={onOpenClosedArchive || (() => onNavigateTab?.('finanzas'))}
          entityLabel="cotizaciones"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {cotizacionesArchivadasProcesadas.map(cot => renderCotizacionCard(cot))}
          </div>
        </ArchivedOrdersAccordion>
      )}

      {/* Modal Lightbox para foto de pieza en cotizaciones */}
      {previewModalImg && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setPreviewModalImg(null)}
        >
          <div 
            style={{
              background: 'var(--bg-card, #0f172a)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '16px',
              maxWidth: '90vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ImageIcon size={16} color="var(--brand-cyan)" />
                <span>{previewModalImg.title} — Vista de Referencia</span>
              </div>
              <button 
                type="button" 
                className="btn btn-secondary btn-sm"
                onClick={() => setPreviewModalImg(null)}
                style={{ padding: '4px 8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderRadius: '10px', background: '#090d15', minHeight: '200px' }}>
              <img 
                src={previewModalImg.url} 
                alt={previewModalImg.title} 
                style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                className="btn btn-secondary btn-sm"
                onClick={() => setPreviewModalImg(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Unificado para Registrar o Modificar Pago de Cotización */}
      {cotParaGestionarPago && (
        <ModalRegistrarPago
          isOpen={true}
          onClose={() => setCotParaGestionarPago(null)}
          entityKey={`cot-${cotParaGestionarPago.cot.id}-${cotParaGestionarPago.esAprobacion ? 'aprob' : 'pago'}`}
          contextoEntidad={{
            tipo: 'cotizacion',
            cotizacion_id: cotParaGestionarPago.cot.id,
            numero_doc: cotParaGestionarPago.cot.numero_cot,
          }}
          titulo={cotParaGestionarPago.esAprobacion ? 'Aprobar Cotización y Registrar Pago' : `Gestión de Pago • Cot: ${cotParaGestionarPago.cot.numero_cot}`}
          subtitulo={`Cliente: ${cotParaGestionarPago.cot.cliente.nombre} • Total: $${cotParaGestionarPago.cot.total.toLocaleString('es-CO')} COP`}
          referenciaDoc={`Cot: ${cotParaGestionarPago.cot.numero_cot}`}
          clienteNombre={cotParaGestionarPago.cot.cliente.nombre}
          clienteTelefono={cotParaGestionarPago.cot.cliente.telefono}
          montoTotal={cotParaGestionarPago.cot.total}
          pagoActual={{
            estado_pago: cotParaGestionarPago.cot.estado_pago,
            abono: cotParaGestionarPago.cot.abono,
            saldo_pendiente: cotParaGestionarPago.cot.saldo_pendiente,
            metodo_pago: cotParaGestionarPago.cot.metodo_pago,
            comprobante_pago: cotParaGestionarPago.cot.comprobante_pago,
            referencia_pago: cotParaGestionarPago.cot.referencia_pago,
            comprobante_url: cotParaGestionarPago.cot.comprobante_url
          }}
          esAprobacionCotizacion={cotParaGestionarPago.esAprobacion}
          canManagePayments={canManagePayments}
          canReversePayments={canReversePayments}
          onConfirmarPago={handleConfirmarPagoModal}
        />
      )}

      {/* Visor Privado de Comprobante de Cotización */}
      <ComprobanteLightboxModal
        isOpen={Boolean(soporteCotLightbox)}
        onClose={() => setSoporteCotLightbox(null)}
        comprobanteRef={
          soporteCotLightbox?.comprobante_url ||
          (isImageProofRef(soporteCotLightbox?.comprobante_pago) ? soporteCotLightbox?.comprobante_pago : undefined)
        }
        referencia={
          soporteCotLightbox?.referencia_pago ||
          (!isImageProofRef(soporteCotLightbox?.comprobante_pago) ? soporteCotLightbox?.comprobante_pago : undefined)
        }
        monto={soporteCotLightbox?.abono}
        metodo={soporteCotLightbox?.metodo_pago}
        fecha={soporteCotLightbox?.fecha}
        titulo={`Comprobante • Cot. ${soporteCotLightbox?.numero_cot || ''}`}
        subtitulo={soporteCotLightbox?.cliente?.nombre}
      />

      {/* Modal de Cancelación / No Aceptada Cotización */}
      <ModalCancelarCotizacion
        isOpen={Boolean(cotParaCancelar)}
        cotizacion={cotParaCancelar}
        ordenes={ordenes}
        consumosReales={consumosReales}
        onClose={() => setCotParaCancelar(null)}
        onConfirmar={(id, opts) => {
          if (onCancelarCotizacion) {
            void onCancelarCotizacion(id, opts);
          }
          setCotParaCancelar(null);
        }}
      />

      {/* Guardia de revisión interna al enviar desde el botón simplificado */}
      <WjgConfirmModal
        isOpen={Boolean(cotConfirmarEnvio)}
        onClose={() => setCotConfirmarEnvio(null)}
        onConfirm={() => {
          const target = cotConfirmarEnvio;
          setCotConfirmarEnvio(null);
          if (target) {
            setCotParaNotificar({ cot: target, destino: 'cliente' });
          }
        }}
        title={cotConfirmarEnvio ? `Enviar Cotización ${cotConfirmarEnvio.numero_cot} sin revisión aprobada` : 'Enviar sin revisión'}
        message="Este documento aún no tiene el visto bueno del equipo en el Grupo de Revisión. ¿Deseas enviarlo al cliente de todas formas?"
        confirmText="Sí, enviar al cliente"
        cancelText="Volver a revisar"
        variant="warning"
      />

      {/* Modal de Confirmación para Eliminar Cotización */}
      {cotParaEliminar && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.85)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '16px'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: '16px',
            maxWidth: '480px',
            width: '100%',
            padding: '24px',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#f87171', marginBottom: '14px' }}>
              <AlertCircle size={24} />
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>¿Eliminar Cotización {cotParaEliminar.numero_cot}?</h3>
            </div>
            
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: '1.5', margin: '0 0 16px' }}>
              Se removerá la cotización de <strong style={{ color: '#fff' }}>{cotParaEliminar.cliente.nombre}</strong> con valor total de <strong style={{ color: '#fff' }}>${cotParaEliminar.total.toLocaleString('es-CO')} COP</strong>.
            </p>

            {Number(cotParaEliminar.abono) > 0 && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                borderRadius: '8px',
                padding: '12px',
                marginBottom: '16px',
                fontSize: '0.82rem',
                color: '#fca5a5'
              }}>
                ⚠️ <strong>Aviso Contable:</strong> Esta cotización cuenta con un abono registrado de <strong>${Number(cotParaEliminar.abono).toLocaleString('es-CO')} COP</strong>. Al eliminarla, este abono será purgado de los registros contables y del balance general para mantener consistencia.
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCotParaEliminar(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: '#ef4444', color: '#fff', borderColor: '#ef4444', fontWeight: 700 }}
                onClick={() => {
                  if (onEliminarCotizacion) {
                    onEliminarCotizacion(cotParaEliminar.id, cotParaEliminar.numero_cot);
                  }
                  setCotParaEliminar(null);
                }}
              >
                Sí, Eliminar Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {cotParaNotificar && (() => {
        const cotObj = cotParaNotificar.cot;
        const esRevision = cotParaNotificar.destino === 'revision';
        const primeraFoto = cotObj.items.find(it => Boolean(it.imagen_url))?.imagen_url;
        const ctxCot = buildContextFromCotizacion(cotObj, config);
        const tplKey = esRevision
          ? 'revision_interna_doc'
          : cotObj.estado === 'Parcial'
            ? 'cotizacion_parcial'
            : 'cotizacion_oficial';
        const tplObj = getTemplateByKey(tplKey);
        const rendered = tplObj ? renderPlantilla(tplObj, ctxCot) : null;
        const textoBase = generateCotizacionWhatsAppText(cotObj, config);

        return (
          <WjgMessageDispatcherModal
            isOpen={Boolean(cotParaNotificar)}
            onClose={() => setCotParaNotificar(null)}
            title={
              esRevision
                ? `🔎 Enviar Cotización ${cotObj.numero_cot} a Revisión`
                : `Enviar Cotización N° ${cotObj.numero_cot} al Cliente`
            }
            subtitle={
              esRevision
                ? 'Envía al Grupo Revisión Cotizaciones y POS con PDF y foto para visto bueno del equipo'
                : 'Envía la cotización oficial por WhatsApp y/o Correo electrónico verificado'
            }
            context="cotizacion"
            moduloActividad="cotizaciones"
            templateAudiencia={esRevision ? 'equipo' : 'cliente'}
            templateContext={ctxCot}
            initialTemplateKey={tplKey}
            defaultTargetMode={esRevision ? 'grupo' : 'cliente'}
            defaultGroupChannel={esRevision ? 'cotizaciones' : 'general'}
            hideModeSelector={!esRevision}
            externalRecipient={{
              nombre: cotObj.cliente.nombre,
              telefono: cotObj.cliente.telefono,
              correo: cotObj.cliente.correo
            }}
            initialWhatsAppText={rendered?.whatsappText || textoBase}
            initialEmailSubject={rendered?.emailSubject || `📄 Cotización N° ${cotObj.numero_cot} — WJGEEKS 3D`}
            emailType={rendered?.emailType || 'cotizacion'}
            initialEmailBadge={rendered?.emailBadge}
            initialEmailTitle={rendered?.emailTitle}
            initialEmailBody={rendered?.emailBody}
            initialEmailCtaLabel={rendered?.emailCtaLabel}
            accentTone={rendered?.accentTone}
            trackingUrl={rendered?.trackingUrl}
            emailData={{
              ...(rendered?.emailData || {}),
              numero_doc: cotObj.numero_cot,
              total: cotObj.total,
              abono: cotObj.abono || 0,
              saldo_pendiente: cotObj.saldo_pendiente || 0,
              tiempo_entrega: cotObj.tiempo_entrega_estimado,
              fecha: cotObj.fecha
            }}
            resumenDetalle={[
              { etiqueta: 'Cliente', valor: cotObj.cliente.nombre },
              { etiqueta: 'Piezas', valor: `${cotObj.items.length} pieza(s)` },
              { etiqueta: 'Total', valor: `$${cotObj.total.toLocaleString('es-CO')} COP`, destacado: true },
              { etiqueta: 'Abono', valor: `$${(cotObj.abono || 0).toLocaleString('es-CO')} COP` },
              { etiqueta: 'Saldo Pendiente', valor: `$${(cotObj.saldo_pendiente || 0).toLocaleString('es-CO')} COP` },
              { etiqueta: 'Entrega Estimada', valor: cotObj.tiempo_entrega_estimado }
            ]}
            entidadTipo="cotizacion"
            entidadId={cotObj.id}
            usuarios={usuarios}
            config={config}
            pdfAttachmentBuilder={() => generarPDFCotizacionBase64(cotObj, config)}
            defaultAttachPdf={true}
            imageAttachment={
              primeraFoto
                ? {
                    imageBase64: primeraFoto,
                    caption: `${cotObj.numero_cot} — ${cotObj.cliente.nombre}`
                  }
                : null
            }
            defaultAttachImage={false}
            onDispatched={summary => {
              if (esRevision && summary.success) {
                onActualizarRevisionCotizacion?.(cotObj.id, { estado_revision: 'en_revision' });
              }
            }}
          />
        );
      })()}
    </div>
  );
};

export default CotizacionesList;
