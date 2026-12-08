import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Send, 
  FileDown, 
  CheckCircle2, 
  AlertCircle, 
  Plus,
  Search,
  ArrowUpDown,
  X,
  User,
  UserPlus,
  UserCheck,
  Users,
  Image as ImageIcon,
  Edit,
  RotateCw,
  Check,
  CreditCard,
  Trash2,
  Lock,
  BellRing
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { CalendarEvent, Cotizacion, EstadoCotizacion, EstadoRevisionDocumento, ConfiguracionTaller, OrdenTrabajo, DatosPagoRegistro, ModoMargen } from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';
import { WjgAlertBanner, WjgButton, WjgProgressBar, WjgSearchInput, WjgSelect, getAlertSurfaceClassName, resolvePaymentAlert, toast } from '../ui';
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
import { DocumentDispatchActions } from '../messaging/DocumentDispatchActions';
import { detect3DPlatform, formatExternalUrl } from '../../services/platformUtils';
import { ModalRegistrarPago } from '../common/ModalRegistrarPago';
import { StorageService } from '../../services/storageService';
import { CatalogoClientesStats, FiltroTipoCliente, coincideBusquedaCliente } from '../../utils/customerClassification';
import { OwnerBadgeSelector } from '../common/OwnerBadgeSelector';
import { getOwnerFilterOptions, matchesOwnerFilter } from '../../utils/salesOwnership';

interface CotizacionesListProps {
  cotizaciones: Cotizacion[];
  config: ConfiguracionTaller;
  ordenes?: OrdenTrabajo[];
  ventas?: VentaExpress[];
  pendingSyncCount?: number;
  onForceSyncLocal?: () => Promise<void> | void;
  onUpdateEstado: (cotId: string, nuevoEstado: EstadoCotizacion) => void;
  onEditarCotizacion?: (cot: Cotizacion) => void;
  onAprobarCotizacion: (cot: Cotizacion, datosPago?: DatosPagoRegistro, redirigirTaller?: boolean) => void;
  onActualizarPagoCotizacion?: (cotId: string, datosPago: DatosPagoRegistro) => void;
  onEliminarCotizacion?: (cotId: string, numeroCot?: string) => void;
  onToggleModoMargenCotizacion?: (cot: Cotizacion, nuevoModo: ModoMargen) => void;
  onActualizarRevisionCotizacion?: (
    cotId: string,
    patch: { estado_revision: EstadoRevisionDocumento; revisado_por?: string; revisado_at?: string }
  ) => void;
  onReasignarResponsable?: (cotId: string, nuevoResponsable: string | null) => void;
  onNuevaCotizacion: () => void;
  usuarios?: UsuarioTaller[];
  calendarEvents?: CalendarEvent[];
  googleCalendarConnected?: boolean;
  activeOperator?: string;
  activeOperatorId?: string;
  onAlertEventSaved?: (event: CalendarEvent) => void;
}

export type TipoOrden = 'reciente' | 'antigua' | 'cliente_az' | 'cliente_za' | 'monto_desc' | 'monto_asc';

export const CotizacionesList: React.FC<CotizacionesListProps> = ({
  cotizaciones,
  config,
  ordenes = [],
  ventas = [],
  pendingSyncCount = 0,
  onForceSyncLocal,
  onEditarCotizacion,
  onAprobarCotizacion,
  onActualizarPagoCotizacion,
  onEliminarCotizacion,
  onToggleModoMargenCotizacion,
  onActualizarRevisionCotizacion,
  onReasignarResponsable,
  onNuevaCotizacion,
  usuarios = [],
  calendarEvents = [],
  googleCalendarConnected = false,
  activeOperator,
  activeOperatorId,
  onAlertEventSaved
}) => {
  const [syncingLocals, setSyncingLocals] = useState(false);
  const [sendingAlertCotId, setSendingAlertCotId] = useState<string | null>(null);
  const [cotParaNotificar, setCotParaNotificar] = useState<{ cot: Cotizacion; destino: 'revision' | 'cliente' } | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroPago, setFiltroPago] = useState<'todos' | 'pendiente' | 'abono' | 'pagado'>('todos');
  const [filtroResponsable, setFiltroResponsable] = useState<string>('todos');
  const [filtroTipoCliente, setFiltroTipoCliente] = useState<FiltroTipoCliente>('todos');
  const [busqueda, setBusqueda] = useState<string>('');
  const [clienteSeleccionado, setClienteSeleccionado] = useState<string>('todos');
  const [criterioOrden, setCriterioOrden] = useState<TipoOrden>('reciente');
  const [previewModalImg, setPreviewModalImg] = useState<{ url: string; title: string } | null>(null);
  const [cotParaGestionarPago, setCotParaGestionarPago] = useState<{ cot: Cotizacion; esAprobacion: boolean } | null>(null);
  const [cotParaEliminar, setCotParaEliminar] = useState<Cotizacion | null>(null);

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

  // Conteos para los chips segmentadores por tipo de cliente
  const conteosTipoCliente = useMemo(() => {
    let nuevos = 0;
    let recurrentes = 0;
    cotizaciones.forEach(c => {
      if (clientesStats.esClienteNuevo(c.cliente)) {
        nuevos++;
      } else {
        recurrentes++;
      }
    });
    return { todos: cotizaciones.length, nuevos, recurrentes };
  }, [cotizaciones, clientesStats]);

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

  // Filtrado y ordenamiento de cotizaciones
  const cotizacionesProcesadas = useMemo(() => {
    let resultado = [...cotizaciones];

    // 1. Filtro por Estado
    if (filtroEstado !== 'todos') {
      resultado = resultado.filter(c => c.estado === filtroEstado);
    }

    // 2. Filtro por Estado de Pago
    if (filtroPago !== 'todos') {
      resultado = resultado.filter(c => {
        if (filtroPago === 'pagado') return c.estado_pago === 'Pagado Total';
        if (filtroPago === 'abono') return c.estado_pago === 'Abono Parcial';
        if (filtroPago === 'pendiente') return !c.estado_pago || c.estado_pago === 'Pendiente';
        return true;
      });
    }

    // 3. Filtro por Responsable Comercial
    if (filtroResponsable !== 'todos') {
      resultado = resultado.filter(c => matchesOwnerFilter(c.vendedor, filtroResponsable, activeOperator));
    }

    // 4. Filtro por Tipo de Cliente (Nuevo vs Recurrente)
    if (filtroTipoCliente === 'nuevos') {
      resultado = resultado.filter(c => clientesStats.esClienteNuevo(c.cliente));
    } else if (filtroTipoCliente === 'recurrentes') {
      resultado = resultado.filter(c => clientesStats.esClienteRecurrente(c.cliente));
    }

    // 4. Filtro por Cliente Específico
    if (clienteSeleccionado !== 'todos') {
      resultado = resultado.filter(c => 
        c.cliente?.nombre?.toLowerCase().trim() === clienteSeleccionado.toLowerCase().trim()
      );
    }

    // 5. Filtro por Búsqueda Multicriterio (Número, Cliente [nombre/teléfono/NIT], o Ítem)
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase().trim();
      resultado = resultado.filter(c => {
        const matchNumero = c.numero_cot?.toLowerCase().includes(q);
        const matchCliente = coincideBusquedaCliente(c.cliente, q);
        const matchItems = c.items?.some(it => it.nombre_item?.toLowerCase().includes(q));
        return matchNumero || matchCliente || matchItems;
      });
    }

    // 6. Ordenamiento
    resultado.sort((a, b) => {
      switch (criterioOrden) {
        case 'reciente': // Más reciente primero (ej: 25-073 a 25-001)
          return parseCotNumber(b.numero_cot) - parseCotNumber(a.numero_cot);
        case 'antigua': // Más antigua primero (ej: 25-001 a 25-073)
          return parseCotNumber(a.numero_cot) - parseCotNumber(b.numero_cot);
        case 'cliente_az': // Por cliente A-Z
          return (a.cliente?.nombre || '').localeCompare(b.cliente?.nombre || '');
        case 'cliente_za': // Por cliente Z-A
          return (b.cliente?.nombre || '').localeCompare(a.cliente?.nombre || '');
        case 'monto_desc': // Mayor valor primero
          return b.total - a.total;
        case 'monto_asc': // Menor valor primero
          return a.total - b.total;
        default:
          return parseCotNumber(b.numero_cot) - parseCotNumber(a.numero_cot);
      }
    });

    return resultado;
  }, [cotizaciones, filtroEstado, filtroPago, filtroResponsable, filtroTipoCliente, clienteSeleccionado, busqueda, criterioOrden, clientesStats, activeOperator]);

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

  return (
    <div>
      {/* Encabezado */}
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <FileText size={22} color="var(--brand-cyan)" />
            Historial de Cotizaciones
          </h2>
          <p className="section-subtitle">
            {cotizaciones.length} cotizaciones registradas • Búsqueda rápida, filtros y orden personalizado
          </p>
        </div>

        <WjgButton variant="quote" size="sm" leftIcon={<Plus size={16} />} onClick={onNuevaCotizacion}>
          Nueva Cotización
        </WjgButton>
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

      {/* Barra de Búsqueda, Filtro por Cliente y Ordenamiento */}
      <div className="glass-card" style={{ padding: '16px', marginBottom: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', alignItems: 'center' }}>
          
          {/* Búsqueda Multicriterio por Cliente, Número o Ítem */}
          <WjgSearchInput
            label="BUSCAR POR CLIENTE, N° O ÍTEM"
            compact
            value={busqueda}
            onChange={setBusqueda}
            placeholder="Ej: Juan Pérez, 320..., 25-073, Figura..."
          />

          {/* Filtro por Cliente */}
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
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

          {/* Ordenamiento */}
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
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

          {/* Filtro por Estado de Pago */}
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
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
                { value: 'abono', label: '🟡 Con Abono Parcial' },
                { value: 'pendiente', label: '🔴 Sin Pago / Pendiente' },
              ]}
            />
          </div>

          {/* Filtro por Responsable */}
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Users size={13} color="#a855f7" />
              RESPONSABLE
            </label>
            <WjgSelect
              compact
              value={filtroResponsable}
              onChange={setFiltroResponsable}
              options={getOwnerFilterOptions(usuarios, activeOperator)}
            />
          </div>
        </div>

        {/* Segmentador Rápido por Tipo de Cliente (Nuevos vs Recurrentes) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Users size={13} color="var(--brand-cyan)" />
            TIPO DE CLIENTE:
          </span>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setFiltroTipoCliente('todos')}
              className={`btn btn-sm ${filtroTipoCliente === 'todos' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '3px 10px', fontSize: '0.78rem', borderRadius: '6px' }}
            >
              Todos ({conteosTipoCliente.todos})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTipoCliente('nuevos')}
              className={`btn btn-sm ${filtroTipoCliente === 'nuevos' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ 
                padding: '3px 10px', 
                fontSize: '0.78rem', 
                borderRadius: '6px',
                borderColor: filtroTipoCliente === 'nuevos' ? undefined : 'rgba(16, 185, 129, 0.4)',
                color: filtroTipoCliente === 'nuevos' ? undefined : '#34d399'
              }}
            >
              <UserPlus size={12} style={{ marginRight: '4px' }} />
              Nuevos ({conteosTipoCliente.nuevos})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTipoCliente('recurrentes')}
              className={`btn btn-sm ${filtroTipoCliente === 'recurrentes' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ 
                padding: '3px 10px', 
                fontSize: '0.78rem', 
                borderRadius: '6px',
                borderColor: filtroTipoCliente === 'recurrentes' ? undefined : 'rgba(59, 130, 246, 0.4)',
                color: filtroTipoCliente === 'recurrentes' ? undefined : '#60a5fa'
              }}
            >
              <UserCheck size={12} style={{ marginRight: '4px' }} />
              Recurrentes ({conteosTipoCliente.recurrentes})
            </button>
          </div>
        </div>

        {/* Resumen de estado de los filtros */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.06)', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Mostrando <strong style={{ color: 'var(--brand-cyan)' }}>{cotizacionesProcesadas.length}</strong> de <strong>{cotizaciones.length}</strong> cotizaciones
          </span>

          {hayFiltrosActivos && (
            <button 
              className="btn btn-secondary btn-sm"
              style={{ padding: '4px 10px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              onClick={limpiarFiltros}
            >
              <X size={13} />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* Pestañas de Filtro por Estado */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {[
          { id: 'todos', label: 'Todas' },
          { id: 'Parcial', label: '🟡 Parciales' },
          { id: 'Facturada', label: 'Facturadas' },
          { id: 'Aceptada', label: 'Aceptadas' },
          { id: 'Enviada', label: 'Enviadas' },
          { id: 'Borrador', label: 'Borradores' }
        ].map(({ id, label }) => {
          const count = id === 'todos' 
            ? cotizaciones.length 
            : cotizaciones.filter(c => c.estado === id).length;

          return (
            <button 
              key={id}
              className={`btn btn-sm ${filtroEstado === id ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setFiltroEstado(id)}
              style={{ whiteSpace: 'nowrap' }}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      {/* Lista de Cotizaciones */}
      {cotizacionesProcesadas.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          <FileText size={36} style={{ marginBottom: '12px', opacity: 0.5 }} />
          <p>No se encontraron cotizaciones con los filtros aplicados.</p>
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
          {cotizacionesProcesadas.map(cot => {
            const esCancelada = /cancel|rechaz|anul/i.test(cot.estado || '');
            const payAlert = resolvePaymentAlert({
              total: cot.total,
              abono: cot.abono || 0,
              saldoPendiente: cot.saldo_pendiente,
              estadoPago: cot.estado_pago,
              cancelado: esCancelada,
            });
            return (
            <div key={cot.id} className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')} style={{ margin: 0, padding: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--brand-cyan)' }}>
                      #{cot.numero_cot}
                    </span>
                    <span className={`status-pill ${
                      cot.estado === 'Facturada' 
                        ? 'status-terminado' 
                        : cot.estado === 'Aceptada'
                        ? 'status-curado'
                        : cot.estado === 'Enviada'
                        ? 'status-imprimiendo'
                        : cot.estado === 'Parcial'
                        ? 'status-cola'
                        : 'status-cola'
                    }`}
                    style={cot.estado === 'Parcial' ? { background: 'rgba(234, 179, 8, 0.2)', color: '#fde047', border: '1px solid rgba(234, 179, 8, 0.4)' } : {}}
                    >
                      {cot.estado === 'Parcial' ? '🟡 Parcial (Pendiente Slicer)' : cot.estado}
                    </span>
                    {(() => {
                      const modoActual: ModoMargen = cot.modo_margen || cot.items?.[0]?.modo_margen || config.modo_margen_default || 'margen_bruto';
                      const estLower = (cot.estado || '').toLowerCase();
                      const blqCambio = estLower.includes('acept') || estLower.includes('aprob') || estLower.includes('factur');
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
                  {/* Badge de Estado Financiero y Pago */}
                  <div style={{ marginTop: '5px' }}>
                    {cot.estado_pago === 'Pagado Total' ? (
                      <span 
                        style={{ 
                          fontSize: '0.72rem', 
                          background: 'rgba(16, 185, 129, 0.15)', 
                          color: '#34d399', 
                          border: '1px solid rgba(16, 185, 129, 0.4)', 
                          padding: '2px 8px', 
                          borderRadius: '6px', 
                          fontWeight: 700, 
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <span>🟢 Pagado Total</span>
                        {cot.metodo_pago && <span style={{ opacity: 0.8, fontSize: '0.66rem' }}>({cot.metodo_pago})</span>}
                      </span>
                    ) : cot.estado_pago === 'Abono Parcial' ? (
                      <span 
                        style={{ 
                          fontSize: '0.72rem', 
                          background: 'rgba(245, 158, 11, 0.15)', 
                          color: '#fbbf24', 
                          border: '1px solid rgba(245, 158, 11, 0.4)', 
                          padding: '2px 8px', 
                          borderRadius: '6px', 
                          fontWeight: 700, 
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                        title={`Abonó: $${(cot.abono || 0).toLocaleString('es-CO')} | Resta: $${(cot.saldo_pendiente ?? Math.max(0, cot.total - (cot.abono || 0))).toLocaleString('es-CO')}`}
                      >
                        <span>🟡 Abono: ${(cot.abono || 0).toLocaleString('es-CO')}</span>
                        <span style={{ color: '#f87171', fontWeight: 800 }}>• Debe: ${(cot.saldo_pendiente ?? Math.max(0, cot.total - (cot.abono || 0))).toLocaleString('es-CO')}</span>
                      </span>
                    ) : (
                      <span 
                        style={{ 
                          fontSize: '0.72rem', 
                          background: 'rgba(239, 68, 68, 0.12)', 
                          color: '#f87171', 
                          border: '1px solid rgba(239, 68, 68, 0.3)', 
                          padding: '2px 8px', 
                          borderRadius: '6px', 
                          fontWeight: 700, 
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <span>🔴 Sin Pago</span>
                        <span style={{ opacity: 0.85, fontSize: '0.68rem' }}>($ {cot.total.toLocaleString('es-CO')})</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Barra de Avance de Pago 0% -> 100% */}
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

                    {/* Enlaces de Compra / Modelo 3D Web */}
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

              {/* Botones de Acción */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <DocumentDispatchActions
                  documentType="cotizacion"
                  documentNumber={cot.numero_cot}
                  estadoRevision={cot.estado_revision}
                  revisadoPor={cot.revisado_por}
                  revisadoAt={cot.revisado_at}
                  clientActionLabel="Enviar al Cliente"
                  onSendToReview={() => setCotParaNotificar({ cot, destino: 'revision' })}
                  onApproveReview={() => {
                    onActualizarRevisionCotizacion?.(cot.id, {
                      estado_revision: 'aprobada',
                      revisado_por: activeOperator || 'Equipo WJGEEKS',
                      revisado_at: new Date().toISOString()
                    });
                    toast.success(`Cotización ${cot.numero_cot} aprobada para envío al cliente.`);
                  }}
                  onSendToClient={() => setCotParaNotificar({ cot, destino: 'cliente' })}
                />

                {(cot.estado === 'Borrador' || cot.estado === 'Enviada') &&
                  !ordenes.some(o => o.cotizacion_id === cot.id || o.cotizacion_id === cot.numero_cot) && (
                  <WjgButton
                    variant="warning"
                    size="sm"
                    loading={sendingAlertCotId === cot.id}
                    leftIcon={<BellRing size={14} />}
                    onClick={async () => {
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
                          forceNotify: true
                        });
                        if (onAlertEventSaved) onAlertEventSaved(res.event);
                        toast.success(`Alerta programada para ${cot.numero_cot} (Google Calendar + WA/Correo)`);
                      } finally {
                        setSendingAlertCotId(null);
                      }
                    }}
                    title="Alertar al equipo por esta cotización sin producción"
                  >
                    Alertar
                  </WjgButton>
                )}

                <button 
                  className="btn btn-cyan btn-sm"
                  onClick={() => compartirPDFWhatsApp(cot, config)}
                  title="Compartir PDF oficial por WhatsApp"
                >
                  <FileDown size={14} />
                  <span>PDF WhatsApp</span>
                </button>

                <button 
                  className="btn btn-secondary btn-sm"
                  onClick={() => generarPDFCotizacion(cot, config)}
                  title="Descargar documento PDF"
                >
                  <FileDown size={14} />
                  <span>Descargar PDF</span>
                </button>

                {/* Modificar Cotización (Habilitado en todos los estados con sincronización de OTs y Cuentas) */}
                {onEditarCotizacion && (
                  <button 
                    className="btn btn-secondary btn-sm"
                    onClick={() => onEditarCotizacion(cot)}
                    style={{ borderColor: 'rgba(245, 158, 11, 0.45)', color: '#fbbf24', background: 'rgba(245, 158, 11, 0.08)' }}
                    title="Modificar esta cotización y mantener los cambios sincronizados"
                  >
                    <Edit size={14} />
                    <span>Modificar</span>
                  </button>
                )}

                {/* Eliminar Cotización (Protección: Bloqueado si ya está aprobada o facturada) */}
                {(() => {
                  const esAprobada = (cot.estado || '').toLowerCase().includes('aprob') || (cot.estado || '').toLowerCase().includes('factur');
                  if (esAprobada) {
                    return (
                      <button 
                        disabled
                        className="btn btn-secondary btn-sm"
                        style={{ opacity: 0.5, cursor: 'not-allowed', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}
                        title="Cotización Aprobada: No se puede eliminar para mantener la trazabilidad contable y legal."
                      >
                        <Lock size={13} />
                        <span>Protegida</span>
                      </button>
                    );
                  }
                  if (onEliminarCotizacion) {
                    return (
                      <button 
                        className="btn btn-secondary btn-sm"
                        onClick={() => setCotParaEliminar(cot)}
                        style={{ borderColor: 'rgba(239, 68, 68, 0.45)', color: '#f87171', background: 'rgba(239, 68, 68, 0.08)', display: 'flex', alignItems: 'center', gap: '5px' }}
                        title="Eliminar esta cotización en borrador"
                      >
                        <Trash2 size={13} />
                        <span>Eliminar</span>
                      </button>
                    );
                  }
                  return null;
                })()}

                {/* Botón Gestión Rápida de Pago / Anticipo */}
                <button 
                  className="btn btn-secondary btn-sm"
                  onClick={() => setCotParaGestionarPago({ cot, esAprobacion: false })}
                  style={{ 
                    borderColor: cot.estado_pago === 'Pagado Total' ? 'rgba(16, 185, 129, 0.4)' : cot.estado_pago === 'Abono Parcial' ? 'rgba(245, 158, 11, 0.45)' : 'rgba(239, 68, 68, 0.35)', 
                    color: cot.estado_pago === 'Pagado Total' ? '#34d399' : cot.estado_pago === 'Abono Parcial' ? '#fbbf24' : '#f87171', 
                    background: 'rgba(255, 255, 255, 0.04)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                  title="Registrar o actualizar estado de pago, anticipo, abono o comprobante de esta cotización"
                >
                  <CreditCard size={13} />
                  <span>Pago / Abono</span>
                </button>

                {/* Botón Inteligente: Aprobar / Reenviar OTs a Taller */}
                {(() => {
                  const otsAsociadas = ordenes.filter(o => 
                    o.cotizacion_id === cot.id || 
                    o.cotizacion_numero === cot.numero_cot ||
                    (o.cliente_nombre?.toLowerCase() === cot.cliente?.nombre?.toLowerCase() && 
                     cot.items.some(it => it.nombre_item?.toLowerCase() === o.item_nombre?.toLowerCase()))
                  );
                  const estaAceptada = cot.estado === 'Aceptada' || cot.estado === 'Facturada';

                  if (!estaAceptada) {
                    return (
                      <button 
                        className="btn btn-primary btn-sm"
                        style={{ marginLeft: 'auto' }}
                        onClick={() => handleAceptar(cot)}
                        title="Aprobar esta cotización y generar sus Órdenes de Trabajo en el Taller"
                      >
                        <CheckCircle2 size={14} />
                        <span>Aprobar ➔ Taller</span>
                      </button>
                    );
                  }

                  return (
                    <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {otsAsociadas.length > 0 ? (
                        <span 
                          style={{ 
                            fontSize: '0.74rem', 
                            fontWeight: 700, 
                            color: '#34d399', 
                            background: 'rgba(34, 197, 94, 0.12)', 
                            border: '1px solid rgba(34, 197, 94, 0.3)', 
                            padding: '4px 10px', 
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px'
                          }}
                          title={`Órdenes activas en taller: ${otsAsociadas.map(o => o.numero_ot).join(', ')}`}
                        >
                          <Check size={12} />
                          <span>{otsAsociadas.length} OT en Taller ({otsAsociadas.map(o => o.numero_ot).join(', ')})</span>
                        </span>
                      ) : (
                        <span 
                          style={{ 
                            fontSize: '0.74rem', 
                            fontWeight: 700, 
                            color: '#fbbf24', 
                            background: 'rgba(245, 158, 11, 0.12)', 
                            border: '1px solid rgba(245, 158, 11, 0.3)', 
                            padding: '4px 8px', 
                            borderRadius: '6px'
                          }}
                        >
                          ⚠️ Sin OT en Taller
                        </span>
                      )}

                      <button 
                        className="btn btn-sm"
                        style={{ 
                          background: otsAsociadas.length === 0 ? 'linear-gradient(135deg, #10b981, #0ea5e9)' : 'rgba(56, 189, 248, 0.12)',
                          borderColor: 'var(--brand-cyan)',
                          color: '#fff',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                        onClick={() => handleAceptar(cot)}
                        title={otsAsociadas.length === 0 ? 'Generar OTs de esta cotización en el Taller' : 'Reenviar o restaurar OTs en el Taller'}
                      >
                        <RotateCw size={13} />
                        <span>{otsAsociadas.length === 0 ? 'Aprobar & Enviar a Taller' : 'Reenviar a Taller'}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
            );
          })}
        </div>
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

      {/* Modal para Registrar o Modificar Pago de Cotización */}
      {cotParaGestionarPago && (
        <ModalRegistrarPago
          isOpen={true}
          onClose={() => setCotParaGestionarPago(null)}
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
            comprobante_pago: cotParaGestionarPago.cot.comprobante_pago
          }}
          esAprobacionCotizacion={cotParaGestionarPago.esAprobacion}
          onConfirmarPago={handleConfirmarPagoModal}
        />
      )}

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
