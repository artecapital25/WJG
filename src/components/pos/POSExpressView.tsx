import React, { useState, useMemo } from 'react';
import { Camera, DollarSign, AlertTriangle, Receipt, Plus } from 'lucide-react';
import confetti from 'canvas-confetti';
import { WjgButton, toast } from '../ui';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { SalesFilterToolbar } from '../common/SalesFilterToolbar';
import { ArchivedOrdersAccordion, type ArchivedSubFilter } from '../common/ArchivedOrdersAccordion';
import { isVentaExpressArchived, isVentaExpressCanceled } from '../../utils/orderClosureHelper';
import type {
  VentaExpress,
  EstadoPagoExpress,
  CancelacionPOSOptions
} from '../../types/pos';
import type {
  CalendarEvent,
  Cliente,
  ConfiguracionTaller,
  DatosPagoRegistro,
  Insumo,
  OrdenTrabajo,
  TabType,
  ProductoStock,
  Cotizacion,
  TarifaTamano,
  TarifarioCategoria,
  ConsumoRealProduccion,
  CuponDescuento
} from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';
import { ModuleAlertBar } from '../alerts/ModuleAlertBar';
import { evaluateVentasPosAlerts } from '../../services/operationalAlertsService';
import { calcularAlertaCobro, generarTextoComprobantePOS } from '../../services/posService';
import { obtenerBlobURLReciboPOS } from '../../services/pdfService';
import { StorageService } from '../../services/storageService';
import { CatalogoClientesStats, FiltroTipoCliente, coincideBusquedaCliente } from '../../utils/customerClassification';
import { matchesOwnerFilter } from '../../utils/salesOwnership';
import { POSNewSaleForm } from './POSNewSaleForm';
import { POSSaleCard } from './POSSaleCard';
import { POSModalsHost, type POSDocumentoVisualizar } from './POSModalsHost';

interface POSExpressViewProps {
  ventas: VentaExpress[];
  clientes: Cliente[];
  config: ConfiguracionTaller;
  ordenes?: OrdenTrabajo[];
  productosStock?: ProductoStock[];
  cotizaciones?: Cotizacion[];
  tarifasTamanos?: TarifaTamano[];
  tarifarioCategorias?: TarifarioCategoria[];
  insumos?: Insumo[];
  consumosReales?: ConsumoRealProduccion[];
  onGuardarVenta: (nuevaVenta: VentaExpress) => void;
  onActualizarVenta: (ventaActualizada: VentaExpress, opciones?: { origen?: 'edicion' | 'abono' | 'revision' }) => void;
  onMarcarEntregada?: (venta: VentaExpress) => Promise<void> | void;
  onReasignarResponsable?: (ventaId: string, nuevoResponsable: string | null) => void;
  onEliminarVenta?: (ventaId: string, opciones?: CancelacionPOSOptions) => void;
  onCrearCliente?: (cliente: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente | void;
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
  cupones?: CuponDescuento[];
  onAplicarCupon?: (codigo: string) => void;
}

const PRECIOS_RAPIDOS = [50000, 60000, 70000, 80000, 100000, 120000];

export const POSExpressView: React.FC<POSExpressViewProps> = ({
  ventas,
  clientes,
  config,
  ordenes = [],
  productosStock = [],
  cotizaciones = [],
  tarifasTamanos = [],
  tarifarioCategorias = [],
  insumos = [],
  consumosReales = [],
  onGuardarVenta,
  onActualizarVenta,
  onMarcarEntregada,
  onReasignarResponsable,
  onEliminarVenta,
  onCrearCliente,
  onNavigateTab,
  onOpenClosedArchive,
  usuarios = [],
  calendarEvents = [],
  googleCalendarConnected = false,
  activeOperator,
  activeOperatorId,
  canManagePayments = true,
  canReversePayments = true,
  onAlertEventSaved,
  cupones = [],
  onAplicarCupon
}) => {
  const posSinPagarAlerts = useMemo(() => evaluateVentasPosAlerts(ventas), [ventas]);
  // Panel de creación contraído por defecto en escritorio y móvil (con protección de borrador)
  const [formNuevaVentaOpen, setFormNuevaVentaOpen] = useState<boolean>(false);
  // Form State (POS 2.0 multi-producto)

  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroResponsable, setFiltroResponsable] = useState<string>('todos');
  const [filtroTipoCliente, setFiltroTipoCliente] = useState<FiltroTipoCliente>('todos');
  const [busqueda, setBusqueda] = useState<string>('');

  // Catálogo consolidado de clientes y métricas de transacciones
  const clientesStats = useMemo(() => {
    const listadoCotizaciones = cotizaciones && cotizaciones.length > 0
      ? cotizaciones
      : (typeof window !== 'undefined' ? StorageService.getCotizaciones() : []);
    return new CatalogoClientesStats(listadoCotizaciones, ventas);
  }, [cotizaciones, ventas]);

  // Ventas operativas activas vs Entregados y Cancelados (desplegable al fondo + Finanzas)
  const ventasOperativas = useMemo(
    () => ventas.filter(v => !isVentaExpressArchived(v, ordenes)),
    [ventas, ordenes]
  );
  const ventasArchivadas = useMemo(
    () => ventas.filter(v => isVentaExpressArchived(v, ordenes)),
    [ventas, ordenes]
  );
  const ventasCerradasCount = ventasArchivadas.length;
  const [archivedOpen, setArchivedOpen] = useState<boolean>(false);
  const [archivedSubFilter, setArchivedSubFilter] = useState<ArchivedSubFilter>('todos');
  const [ventaParaEntregar, setVentaParaEntregar] = useState<VentaExpress | null>(null);
  const [ventaConfirmarEnvio, setVentaConfirmarEnvio] = useState<VentaExpress | null>(null);

  // Conteos para los chips segmentadores por tipo de cliente
  const conteosTipoCliente = useMemo(() => {
    let nuevos = 0;
    let recurrentes = 0;
    ventasOperativas.forEach(v => {
      if (clientesStats.esClienteNuevo({ nombre: v.cliente_nombre, telefono: v.cliente_telefono })) {
        nuevos++;
      } else {
        recurrentes++;
      }
    });
    return { todos: ventasOperativas.length, nuevos, recurrentes };
  }, [ventasOperativas, clientesStats]);

  // Modales de Edición, Eliminación y Gestión / Corrección de Pago Rápido
  const [ventaParaEditar, setVentaParaEditar] = useState<VentaExpress | null>(null);
  const [ventaParaNotificar, setVentaParaNotificar] = useState<{ venta: VentaExpress; modo: 'comprobante' | 'cobro' | 'revision' } | null>(null);

  const resolveClienteCorreoPOS = (v: VentaExpress): string => {
    if (v.cliente_correo && v.cliente_correo.includes('@')) return v.cliente_correo.trim();
    const match = clientes.find(
      c =>
        (v.cliente_id && c.id === v.cliente_id) ||
        c.nombre.trim().toLowerCase() === v.cliente_nombre.trim().toLowerCase()
    );
    return match?.correo || '';
  };
  const [ventaParaEliminar, setVentaParaEliminar] = useState<VentaExpress | null>(null);
  const [ventaParaAbono, setVentaParaAbono] = useState<VentaExpress | null>(null);
  const [soportePosLightbox, setSoportePosLightbox] = useState<VentaExpress | null>(null);
  const [ventaParaConfirmarWhatsApp, setVentaParaConfirmarWhatsApp] = useState<VentaExpress | null>(null);

  const [documentoVisualizar, setDocumentoVisualizar] = useState<POSDocumentoVisualizar | null>(null);

  const handleAbrirVisorDocumento = async (venta: VentaExpress, formato: 'ticket80mm' | 'reciboCarta' = 'reciboCarta') => {
    try {
      const blobUrl = await obtenerBlobURLReciboPOS(venta, config, formato);
      const texto = generarTextoComprobantePOS(venta, config);
      setDocumentoVisualizar({
        venta,
        formato,
        blobUrl,
        textoDescriptivo: texto
      });
    } catch (e) {
      console.error('Error generando preview de recibo POS:', e);
      toast.error('No se pudo generar la vista previa del recibo.');
    }
  };

  const handleCambiarFormatoVisor = async (nuevoFormato: 'ticket80mm' | 'reciboCarta') => {
    if (!documentoVisualizar) return;
    try {
      const blobUrl = await obtenerBlobURLReciboPOS(documentoVisualizar.venta, config, nuevoFormato);
      setDocumentoVisualizar(prev => prev ? { ...prev, formato: nuevoFormato, blobUrl } : null);
    } catch (e) {
      console.error('Error cambiando formato de recibo:', e);
    }
  };


  const abrirModalGestionPagoPOS = (venta: VentaExpress) => {
    setVentaParaAbono(venta);
  };

  // Confirmar pago desde ModalRegistrarPago unificado
  const handleConfirmarPagoPOSModal = (datos: DatosPagoRegistro) => {
    if (!ventaParaAbono) return;
    const nuevoSaldo = Math.max(0, ventaParaAbono.total - datos.abono);
    const esFiadoFinal = datos.estado_pago === 'Fiado / Crédito' && nuevoSaldo > 0;

    const updated: VentaExpress = {
      ...ventaParaAbono,
      abono: datos.abono,
      saldo_pendiente: nuevoSaldo,
      estado_pago: datos.estado_pago as EstadoPagoExpress,
      es_fiado: esFiadoFinal,
      fecha_prometida_pago: nuevoSaldo > 0 ? (datos.fecha_prometida_pago || ventaParaAbono.fecha_prometida_pago) : undefined,
      metodo_pago: datos.metodo_pago || ventaParaAbono.metodo_pago || 'Bre-B',
      referencia_pago: datos.referencia_pago !== undefined ? datos.referencia_pago : ventaParaAbono.referencia_pago,
      comprobante_url: datos.comprobante_url === null ? undefined : (datos.comprobante_url ?? ventaParaAbono.comprobante_url)
    };

    onActualizarVenta(updated, { origen: 'abono' });
    setVentaParaAbono(null);
    requestScrollToPageTop('smooth');

    if (nuevoSaldo <= 0 && ventaParaAbono.total > 0) {
      confetti({ particleCount: 50, spread: 50 });
    }
  };

  // Filtrado de ventas operativas y archivadas con búsqueda y segmentación por tipo de cliente
  const matchesCommonPosFilters = (v: VentaExpress) => {
    const q = busqueda.toLowerCase();
    const matchItems = (v.items || []).some(it => it.nombre_producto.toLowerCase().includes(q));
    const matchBusqueda = coincideBusquedaCliente({ nombre: v.cliente_nombre, telefono: v.cliente_telefono }, busqueda) ||
      v.nombre_producto.toLowerCase().includes(q) ||
      v.numero_venta.toLowerCase().includes(q) ||
      matchItems;

    if (!matchBusqueda) return false;

    if (filtroTipoCliente === 'nuevos' && !clientesStats.esClienteNuevo({ nombre: v.cliente_nombre, telefono: v.cliente_telefono })) {
      return false;
    }
    if (filtroTipoCliente === 'recurrentes' && !clientesStats.esClienteRecurrente({ nombre: v.cliente_nombre, telefono: v.cliente_telefono })) {
      return false;
    }

    if (!matchesOwnerFilter(v.creado_por, filtroResponsable, activeOperator)) {
      return false;
    }

    return true;
  };

  const ventasFiltradas = (filtroEstado === 'archivados' ? ventasArchivadas : ventasOperativas).filter(v => {
    if (!matchesCommonPosFilters(v)) return false;

    if (filtroEstado === 'todos' || filtroEstado === 'archivados') return true;
    if (filtroEstado === 'pendientes') return v.saldo_pendiente > 0;
    if (filtroEstado === 'fiados') return (Boolean(v.es_fiado) || v.estado_pago === 'Fiado / Crédito') && v.saldo_pendiente > 0;
    if (filtroEstado === 'pagados') return v.saldo_pendiente <= 0;
    if (filtroEstado === 'urgentes') {
      const alerta = calcularAlertaCobro(v.fecha_prometida_pago, v.saldo_pendiente);
      return alerta.nivel === 'vencido' || alerta.nivel === 'hoy' || alerta.nivel === 'proximo';
    }

    return true;
  });

  const ventasArchivadasBase = ventasArchivadas.filter(matchesCommonPosFilters);
  const ventasArchivadasEntregadasCount = ventasArchivadasBase.filter(v => !isVentaExpressCanceled(v)).length;
  const ventasArchivadasCanceladasCount = ventasArchivadasBase.filter(v => isVentaExpressCanceled(v)).length;
  const ventasArchivadasFiltradas = ventasArchivadasBase.filter(v => {
    if (archivedSubFilter === 'entregados') return !isVentaExpressCanceled(v);
    if (archivedSubFilter === 'cancelados') return isVentaExpressCanceled(v);
    return true;
  });
  const effectiveArchivedOpen = archivedOpen || (busqueda.trim() !== '' && ventasArchivadasBase.length > 0);

  // Métricas rápidas del POS (excluye ventas canceladas)
  const totalPorCobrar = ventas
    .filter(v => !isVentaExpressCanceled(v))
    .reduce((sum, v) => sum + v.saldo_pendiente, 0);
  const totalAlertasUrgentes = ventas.filter(v => {
    if (isVentaExpressCanceled(v)) return false;
    const a = calcularAlertaCobro(v.fecha_prometida_pago, v.saldo_pendiente);
    return a.nivel === 'vencido' || a.nivel === 'hoy';
  }).length;



  return (
    <div style={{ maxWidth: '1200px', width: '100%', minWidth: 0, overflowX: 'clip', margin: '0 auto', paddingBottom: '70px' }}>
      {/* Encabezado */}
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <Camera size={24} color="var(--brand-cyan)" />
            POS Express • Ventas & Cobro Rápido
          </h2>
          <p className="section-subtitle">
            Toma una foto, registra el comprador, asigna abono y programa recordatorios de pago inteligentes.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ 
            background: 'rgba(56, 189, 248, 0.12)', 
            border: '1px solid rgba(56, 189, 248, 0.35)', 
            color: 'var(--brand-cyan)', 
            padding: '6px 12px', 
            borderRadius: '9999px',
            fontSize: '0.82rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <DollarSign size={14} />
            <span>Por Cobrar: ${totalPorCobrar.toLocaleString('es-CO')}</span>
          </div>

          {totalAlertasUrgentes > 0 && (
            <div style={{ 
              background: 'rgba(239, 68, 68, 0.15)', 
              border: '1px solid rgba(239, 68, 68, 0.4)', 
              color: '#f87171', 
              padding: '6px 12px', 
              borderRadius: '9999px',
              fontSize: '0.82rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <AlertTriangle size={14} />
              <span>{totalAlertasUrgentes} cobro(s) hoy/vencidos</span>
            </div>
          )}

          {ventasCerradasCount > 0 && (
            <WjgButton
              size="sm"
              variant="secondary"
              onClick={() => (onOpenClosedArchive ? onOpenClosedArchive() : onNavigateTab?.('finanzas'))}
              title="Ver historial completo en Entregados y Cancelados (Finanzas)"
              style={{ borderColor: 'rgba(16, 185, 129, 0.35)', color: '#34d399', borderRadius: '9999px' }}
            >
              📦 {ventasCerradasCount} en Entregados y Cancelados
            </WjgButton>
          )}
        </div>
      </div>

      <ModuleAlertBar
        moduloLabel="Ventas POS sin pagar / saldo pendiente"
        candidates={posSinPagarAlerts}
        existingEvents={calendarEvents}
        usuarios={usuarios}
        config={config}
        googleConnected={googleCalendarConnected}
        activeOperator={activeOperator}
        activeOperatorId={activeOperatorId}
        onAlertEventSaved={onAlertEventSaved}
      />

      <div className={formNuevaVentaOpen ? 'pos-layout-grid' : 'pos-layout-grid pos-layout-collapsed'}>

        <POSNewSaleForm
          formNuevaVentaOpen={formNuevaVentaOpen}
          onToggleOpen={setFormNuevaVentaOpen}
          ventas={ventas}
          clientes={clientes}
          config={config}
          ordenes={ordenes}
          productosStock={productosStock}
          tarifasTamanos={tarifasTamanos}
          tarifarioCategorias={tarifarioCategorias}
          insumos={insumos}
          consumosReales={consumosReales}
          usuarios={usuarios}
          activeOperator={activeOperator}
          activeOperatorId={activeOperatorId}
          canManagePayments={canManagePayments}
          cupones={cupones}
          onGuardarVenta={onGuardarVenta}
          onCrearCliente={onCrearCliente}
          onAplicarCupon={onAplicarCupon}
          resolveClienteCorreoPOS={resolveClienteCorreoPOS}
        />

        {/* COLUMNA DERECHA: HISTORIAL DE VENTAS EXPRESS & ALERTAS DE COBRO */}
        <div style={{ minWidth: 0, width: '100%', maxWidth: '100%' }}>
          {/* Barra Unificada de Filtros y Búsqueda */}
          <SalesFilterToolbar
            busqueda={busqueda}
            onBusquedaChange={setBusqueda}
            searchPlaceholder="Buscar por cliente, figura o código..."
            filtroEstado={filtroEstado}
            onFiltroEstadoChange={setFiltroEstado}
            estadoTabs={[
              { id: 'todos', label: 'Todas', badge: ventasOperativas.length },
              { id: 'urgentes', label: '⚠️ Alertas', accentColor: '#f87171' },
              { id: 'pendientes', label: 'Por Cobrar' },
              { id: 'fiados', label: '🤝 Fiado', accentColor: '#d8b4fc' },
              { id: 'pagados', label: 'Pagadas (Por entregar)' },
              { id: 'archivados', label: '📦 Entregados / Cancelados', badge: ventasArchivadas.length, accentColor: '#34d399' },
            ]}
            filtroTipoCliente={filtroTipoCliente}
            onFiltroTipoClienteChange={setFiltroTipoCliente}
            conteosTipoCliente={conteosTipoCliente}
            filtroResponsable={filtroResponsable}
            onFiltroResponsableChange={setFiltroResponsable}
            usuarios={usuarios}
            activeOperator={activeOperator}
            summaryText={
              filtroEstado === 'archivados' ? (
                <>
                  Mostrando <strong style={{ color: '#34d399' }}>{ventasFiltradas.length}</strong> de <strong>{ventasArchivadas.length}</strong> pedidos entregados/cancelados
                </>
              ) : (
                <>
                  Mostrando <strong style={{ color: 'var(--brand-cyan)' }}>{ventasFiltradas.length}</strong> de <strong>{ventasOperativas.length}</strong> ventas activas
                </>
              )
            }
            hasActiveFilters={
              busqueda.trim() !== '' ||
              filtroEstado !== 'todos' ||
              filtroResponsable !== 'todos' ||
              filtroTipoCliente !== 'todos'
            }
            onClearFilters={() => {
              setBusqueda('');
              setFiltroEstado('todos');
              setFiltroResponsable('todos');
              setFiltroTipoCliente('todos');
            }}
          />

          {/* Listado de Ventas Express */}
          {ventasFiltradas.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              <Receipt size={40} style={{ opacity: 0.4, marginBottom: '10px' }} />
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                {filtroEstado === 'archivados'
                  ? 'No hay pedidos en Entregados y Cancelados con este filtro'
                  : 'No hay ventas express pendientes con este filtro'}
              </div>
              <p style={{ fontSize: '0.82rem', marginTop: '4px', marginBottom: '14px' }}>
                {filtroEstado === 'archivados'
                  ? 'Los pedidos pagados y entregados al 100% o cancelados aparecerán aquí.'
                  : 'Despliega el formulario de Nueva Venta Express para registrar una venta rápida.'}
              </p>
              {filtroEstado !== 'archivados' && (
                <WjgButton
                  type="button"
                  size="sm"
                  variant="cyan"
                  leftIcon={<Plus size={15} />}
                  onClick={() => {
                    setFormNuevaVentaOpen(true);
                    requestScrollToPageTop('smooth');
                  }}
                >
                  Nueva Venta Express
                </WjgButton>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', minWidth: 0 }}>
              {ventasFiltradas.map(venta => (
                <POSSaleCard
                  key={venta.id}
                  venta={venta}
                  config={config}
                  clientesStats={clientesStats}
                  ordenes={ordenes}
                  usuarios={usuarios}
                  activeOperator={activeOperator}
                  onReasignarResponsable={onReasignarResponsable}
                  onMarcarEntregada={onMarcarEntregada}
                  onNavigateTab={onNavigateTab}
                  onActualizarVenta={onActualizarVenta}
                  onEliminarVenta={onEliminarVenta}
                  onAbrirGestionPago={abrirModalGestionPagoPOS}
                  onSolicitarEntregar={setVentaParaEntregar}
                  onEditar={setVentaParaEditar}
                  onAbrirVisor={handleAbrirVisorDocumento}
                  onNotificar={setVentaParaNotificar}
                  onConfirmarEnvio={setVentaConfirmarEnvio}
                  onVerSoporte={setSoportePosLightbox}
                  onSolicitarEliminar={setVentaParaEliminar}
                />
              ))}
            </div>
          )}

          {/* Desplegable al fondo: Entregados y Cancelados */}
          {filtroEstado !== 'archivados' && (
            <ArchivedOrdersAccordion
              isOpen={effectiveArchivedOpen}
              onToggle={() => setArchivedOpen(prev => !prev)}
              totalCount={ventasArchivadasBase.length}
              deliveredCount={ventasArchivadasEntregadasCount}
              canceledCount={ventasArchivadasCanceladasCount}
              subFilter={archivedSubFilter}
              onSubFilterChange={setArchivedSubFilter}
              hasSearchQuery={busqueda.trim() !== ''}
              onOpenFinanceArchive={onOpenClosedArchive || (() => onNavigateTab?.('finanzas'))}
              entityLabel="ventas POS"
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', minWidth: 0 }}>
                {ventasArchivadasFiltradas.map(venta => (
                  <POSSaleCard
                    key={venta.id}
                    venta={venta}
                    config={config}
                    clientesStats={clientesStats}
                    ordenes={ordenes}
                    usuarios={usuarios}
                    activeOperator={activeOperator}
                    onReasignarResponsable={onReasignarResponsable}
                    onMarcarEntregada={onMarcarEntregada}
                    onNavigateTab={onNavigateTab}
                    onActualizarVenta={onActualizarVenta}
                    onEliminarVenta={onEliminarVenta}
                    onAbrirGestionPago={abrirModalGestionPagoPOS}
                    onSolicitarEntregar={setVentaParaEntregar}
                    onEditar={setVentaParaEditar}
                    onAbrirVisor={handleAbrirVisorDocumento}
                    onNotificar={setVentaParaNotificar}
                    onConfirmarEnvio={setVentaConfirmarEnvio}
                    onVerSoporte={setSoportePosLightbox}
                    onSolicitarEliminar={setVentaParaEliminar}
                  />
                ))}
              </div>
            </ArchivedOrdersAccordion>
          )}
        </div>
      </div>

      <POSModalsHost
        config={config}
        clientes={clientes}
        ordenes={ordenes}
        productosStock={productosStock}
        tarifasTamanos={tarifasTamanos}
        tarifarioCategorias={tarifarioCategorias}
        insumos={insumos}
        consumosReales={consumosReales}
        usuarios={usuarios}
        activeOperator={activeOperator}
        canManagePayments={canManagePayments}
        canReversePayments={canReversePayments}
        onCrearCliente={onCrearCliente}
        ventaParaAbono={ventaParaAbono}
        setVentaParaAbono={setVentaParaAbono}
        soportePosLightbox={soportePosLightbox}
        setSoportePosLightbox={setSoportePosLightbox}
        ventaParaEditar={ventaParaEditar}
        setVentaParaEditar={setVentaParaEditar}
        ventaParaEliminar={ventaParaEliminar}
        setVentaParaEliminar={setVentaParaEliminar}
        ventaParaEntregar={ventaParaEntregar}
        setVentaParaEntregar={setVentaParaEntregar}
        ventaConfirmarEnvio={ventaConfirmarEnvio}
        setVentaConfirmarEnvio={setVentaConfirmarEnvio}
        ventaParaNotificar={ventaParaNotificar}
        setVentaParaNotificar={setVentaParaNotificar}
        documentoVisualizar={documentoVisualizar}
        setDocumentoVisualizar={setDocumentoVisualizar}
        onConfirmarPagoPOSModal={handleConfirmarPagoPOSModal}
        onActualizarVenta={onActualizarVenta}
        onEliminarVenta={onEliminarVenta}
        onMarcarEntregada={onMarcarEntregada}
        onCambiarFormatoVisor={handleCambiarFormatoVisor}
        resolveClienteCorreoPOS={resolveClienteCorreoPOS}
      />
    </div>
  );
};

export default POSExpressView;
