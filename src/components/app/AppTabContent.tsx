import React from 'react';
import { TabLoadingSkeleton } from '../ui/TabLoadingSkeleton';
import { toast } from '../ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import type { FinanceSubTab } from '../reports/FinancialReportView';
import type { HubType } from '../ui/BottomNavBar';
import type {
  CalendarEvent,
  CancelacionCotizacionOptions,
  Cliente,
  ConfiguracionTaller,
  ConsumoRealProduccion,
  Cotizacion,
  CuentaCobro,
  CuponDescuento,
  DatosPagoRegistro,
  EstadoCotizacion,
  EstadoOT,
  EstadoRevisionDocumento,
  Filamento,
  GoogleCalendarStatus,
  HerramientaLink,
  Insumo,
  Maquina,
  ModoMargen,
  OrdenTrabajo,
  Personal,
  PiezaCotizada,
  PlantillaMensaje,
  ProductoStock,
  Proveedor,
  Resina,
  SolicitudInsumo,
  TabType,
  TareaEquipo,
  TarifaTamano,
  TarifarioCategoria,
  TratamientoAbonoOT,
  VentaExpress
} from '../../types';
import type { CancelacionPOSOptions } from '../../types/pos';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { ItemDeudaConsolidado } from '../cuentasCobro/cuentasCobroUtils';

const CotizadorForm = React.lazy(() => import('../cotizador/CotizadorForm').then(m => ({ default: m.CotizadorForm })));
const CotizacionBuilder = React.lazy(() => import('../cotizador/CotizacionBuilder').then(m => ({ default: m.CotizacionBuilder })));
const WorkOrdersPipeline = React.lazy(() => import('../workflow/WorkOrdersPipeline').then(m => ({ default: m.WorkOrdersPipeline })));
const CotizacionesList = React.lazy(() => import('../cotizaciones/CotizacionesList').then(m => ({ default: m.CotizacionesList })));
const CuentasCobroList = React.lazy(() => import('../cuentasCobro/CuentasCobroList').then(m => ({ default: m.CuentasCobroList })));
const CatalogosManager = React.lazy(() => import('../catalogos/CatalogosManager').then(m => ({ default: m.CatalogosManager })));
const ProjectPlanView = React.lazy(() => import('../plan/ProjectPlanView').then(m => ({ default: m.ProjectPlanView })));
const STLAnalyzer = React.lazy(() => import('../stl/STLAnalyzer').then(m => ({ default: m.STLAnalyzer })));
const ProductosStockView = React.lazy(() => import('../stock/ProductosStockView').then(m => ({ default: m.ProductosStockView })));
const CustomerTrackingView = React.lazy(() => import('../tracking/CustomerTrackingView').then(m => ({ default: m.CustomerTrackingView })));
const FinancialReportView = React.lazy(() => import('../reports/FinancialReportView').then(m => ({ default: m.FinancialReportView })));
const AnalyticsHubView = React.lazy(() => import('../../features/dashboard/components/AnalyticsHubView').then(m => ({ default: m.AnalyticsHubView })));
const POSExpressView = React.lazy(() => import('../pos/POSExpressView').then(m => ({ default: m.POSExpressView })));
const TeamTasksView = React.lazy(() => import('../team/TeamTasksView').then(m => ({ default: m.TeamTasksView })));
const MarketingHubView = React.lazy(() => import('../marketing/MarketingHubView').then(m => ({ default: m.MarketingHubView })));
const ToolsHubView = React.lazy(() => import('../tools/ToolsHubView').then(m => ({ default: m.ToolsHubView })));
const CalendarOperationalView = React.lazy(() => import('../calendar/CalendarOperationalView').then(m => ({ default: m.CalendarOperationalView })));
const UsuariosManagerView = React.lazy(() => import('../admin/UsuariosManagerView').then(m => ({ default: m.UsuariosManagerView })));
const PlantillasManagerView = React.lazy(() => import('../../features/messagingTemplates/components/PlantillasManagerView').then(m => ({ default: m.PlantillasManagerView })));
const ManagerialManualView = React.lazy(() => import('../../features/manual/ManagerialManualView').then(m => ({ default: m.ManagerialManualView })));
const HomeHubView = React.lazy(() => import('../../features/homeHub').then(m => ({ default: m.HomeHubView })));
const EnviosNacionalesView = React.lazy(() => import('../../features/envios').then(m => ({ default: m.EnviosNacionalesView })));
const SeguimientoComercialView = React.lazy(() => import('../../features/seguimientoComercial').then(m => ({ default: m.SeguimientoComercialView })));
const WhatsAppCommerceView = React.lazy(() => import('../../features/whatsappCommerce').then(m => ({ default: m.WhatsAppCommerceView })));

export interface AppTabContentProps {
  activeTab: TabType;
  setActiveTab: React.Dispatch<React.SetStateAction<TabType>>;
  setActiveHub: React.Dispatch<React.SetStateAction<HubType>>;
  activeOperator: string;
  currentUser: any;
  permisos: any;
  canAccessHub: (hub: HubType) => boolean;
  canAccessTab: (tab: TabType) => boolean;
  canManagePayments: boolean;
  canReversePayments: boolean;
  whatsappHealthStatus: 'operativo' | 'alerta_critica' | 'desconocido';
  cloudSyncStatus: 'connected' | 'syncing' | 'offline';
  usuariosTaller: UsuarioTaller[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  maquinas: Maquina[];
  personal: Personal[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  config: ConfiguracionTaller;
  tarifarioCategorias: TarifarioCategoria[];
  tarifasTamanos: TarifaTamano[];
  cupones: CuponDescuento[];
  productosStock: ProductoStock[];
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  ventasExpress: VentaExpress[];
  tareas: TareaEquipo[];
  solicitudesInsumos: SolicitudInsumo[];
  consumosReales: ConsumoRealProduccion[];
  herramientas: HerramientaLink[];
  calendarEvents: CalendarEvent[];
  plantillasMensajes: PlantillaMensaje[];
  googleCalendarStatus: GoogleCalendarStatus | null;
  draftPieces: PiezaCotizada[];
  editingCotizacion: Cotizacion | null;
  stlAppliedData: any;
  setStlAppliedData: (v: any) => void;
  pieceToEditInCalculator: PiezaCotizada | null;
  setPieceToEditInCalculator: (v: PiezaCotizada | null) => void;
  financeInitialSubTab: FinanceSubTab | null;
  setFinanceInitialSubTab: React.Dispatch<React.SetStateAction<FinanceSubTab | null>>;
  pendingCotSyncCount: number;
  setDraftPieces: React.Dispatch<React.SetStateAction<PiezaCotizada[]>>;
  setCotizaciones: React.Dispatch<React.SetStateAction<Cotizacion[]>>;
  setTarifarioCategorias: React.Dispatch<React.SetStateAction<TarifarioCategoria[]>>;
  setProductosStock: React.Dispatch<React.SetStateAction<ProductoStock[]>>;
  setResinas: React.Dispatch<React.SetStateAction<Resina[]>>;
  setFilamentos: React.Dispatch<React.SetStateAction<Filamento[]>>;
  setInsumos: React.Dispatch<React.SetStateAction<Insumo[]>>;
  setMaquinas: React.Dispatch<React.SetStateAction<Maquina[]>>;
  setPersonal: React.Dispatch<React.SetStateAction<Personal[]>>;
  setClientes: React.Dispatch<React.SetStateAction<Cliente[]>>;
  setProveedores: React.Dispatch<React.SetStateAction<Proveedor[]>>;
  setConfig: React.Dispatch<React.SetStateAction<ConfiguracionTaller>>;
  setTarifasTamanos: React.Dispatch<React.SetStateAction<TarifaTamano[]>>;
  setCalendarEvents: React.Dispatch<React.SetStateAction<CalendarEvent[]>>;
  setShowDailyBriefingModal: (v: boolean) => void;
  setShowBackupModal: (v: boolean) => void;
  setShowWhatsAppModal: (v: boolean) => void;
  setShowGoogleCalendarModal: (v: boolean) => void;
  setShowModalProduccionInterna: (v: boolean) => void;
  onOpenClosedOrdersArchive: () => void;
  markLocalMutation: (entity?: string) => void;
  handleManualSyncNow: () => Promise<void>;
  recalcularCotizacionesNoAceptadas: any;
  handleAgregarPieza: (pieza: PiezaCotizada) => void;
  handleLoadPieceToCalculator: (pieza: PiezaCotizada) => void;
  handleRemoveDraftPiece: (id: string) => void;
  handleUpdateDraftPiece: (pieza: PiezaCotizada) => void;
  handleUpdateDraftPieceQuantity: (id: string, qty: number) => void;
  handleUpdateDraftPieceImage: (id: string, url: string) => void;
  handleEditarCotizacion: (cot: Cotizacion) => void;
  handleCancelarEdicion: () => void;
  handleNuevaCotizacion: () => void;
  handleSaveCotizacion: (cot: Cotizacion) => Promise<void>;
  handleAprobarCotizacion: any;
  handleActualizarRevisionCotizacion: (cotId: string, patch: { estado_revision: EstadoRevisionDocumento; revisado_por?: string; revisado_at?: string }) => Promise<void>;
  handleActualizarPagoCotizacion: (cotId: string, datos: DatosPagoRegistro) => Promise<void>;
  handleToggleModoMargenCotizacion: (cot: Cotizacion, nuevoModo: ModoMargen) => void;
  handleCancelarCotizacion: (cotId: string, opciones: CancelacionCotizacionOptions) => Promise<void>;
  handleEliminarCotizacion: (cotId: string, numeroCot?: string) => void;
  handleForceSyncLocalCotizaciones: () => Promise<void>;
  handleReasignarResponsableCotizacion: (cotId: string, nuevoResponsable: string | null) => Promise<void>;
  handleUpdateEstadoOT: any;
  handleCrearOrdenRapida: (nuevaOT: OrdenTrabajo, crearCobroPOS?: boolean) => void;
  handleActualizarOT: (ot: OrdenTrabajo) => Promise<void>;
  handleEliminarOT: any;
  handleSaveConsumoReal: (consumo: ConsumoRealProduccion, descontarInventario: boolean) => Promise<void>;
  handleDeleteConsumoReal: (consumoId: string) => Promise<void>;
  handleGenerarCuentaCobro: (ot: OrdenTrabajo) => void;
  handleUpdatePago: (cuentaId: string, nuevoAbono: number) => void;
  handleCrearCuentaCobro: (nuevaCC: CuentaCobro) => void;
  handleEliminarCuentaCobro: (cuentaId: string) => void;
  handleRegistrarPagoConsolidado: any;
  handleGuardarVentaExpress: (venta: VentaExpress) => Promise<void>;
  handleActualizarVentaExpress: any;
  handleMarcarPOSEntregada: (venta: VentaExpress) => Promise<void>;
  handleEliminarVentaExpress: (ventaId: string, opciones?: CancelacionPOSOptions) => void;
  handleReasignarResponsablePOS: (ventaId: string, nuevoResponsable: string | null) => Promise<void>;
  handleRegistrarContactoComercial: (tipo: 'cotizacion' | 'pos', id: string) => Promise<void>;
  handleAddCliente: (c: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente;
  handleUpdateResinas: (r: Resina[]) => void;
  handleDeleteResina: (id: string) => Promise<{ success: boolean; error?: string }>;
  handleUpdateFilamentos: (f: Filamento[]) => void;
  handleDeleteFilamento: (id: string) => Promise<{ success: boolean; error?: string }>;
  handleUpdateInsumos: (i: Insumo[]) => void;
  handleDeleteInsumo: (id: string) => Promise<{ success: boolean; error?: string }>;
  handleUpdateProductosStock: (items: ProductoStock[]) => void;
  handleDeleteProductoStock: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  handleGuardarTarea: (t: TareaEquipo) => void;
  handleActualizarTarea: (t: TareaEquipo) => void;
  handleEliminarTarea: (id: string) => void;
  handleCrearSolicitudInsumo: (s: SolicitudInsumo) => void;
  handleActualizarSolicitudInsumo: any;
  handleEliminarSolicitudInsumo: (id: string) => void;
  handleSaveHerramienta: (tool: HerramientaLink) => Promise<void>;
  handleDeleteHerramienta: (id: string) => Promise<void>;
  handleRestoreDefaultHerramientas: () => Promise<void>;
  refreshGoogleCalendarStatus: () => Promise<void>;
  handleSyncGoogleCalendar: () => Promise<void>;
  handleSaveCalendarEvent: any;
  handleDeleteCalendarEvent: (ev: CalendarEvent) => Promise<void>;
  handleSavePlantilla: (p: PlantillaMensaje) => Promise<any>;
  handleDeletePlantilla: (p: PlantillaMensaje) => Promise<any>;
  handleRestoreDefaultPlantilla: (clave: string) => Promise<void>;
  handleSaveTarifarioCategoria: (cat: TarifarioCategoria, isEdit: boolean) => void;
  handleDeleteTarifarioCategoria: (id: string) => void;
  handleSaveTarifaTamano: (t: TarifaTamano, isEdit: boolean) => void;
  handleDeleteTarifaTamano: (id: string) => void;
  handleSaveCupon: (c: CuponDescuento) => Promise<void>;
  handleDeleteCupon: (id: string) => Promise<void>;
  handleRegistrarUsoCupon: (codigo: string) => void;
  handleActualizarPrecioVitrina: (producto: ProductoStock) => void;
  onRefreshUsuarios: () => Promise<void>;
}

export const AppTabContent: React.FC<AppTabContentProps> = (props) => {
  const {
    activeTab, setActiveTab, setActiveHub, activeOperator, currentUser, permisos,
    canAccessHub, canAccessTab, canManagePayments, canReversePayments,
    whatsappHealthStatus, cloudSyncStatus, usuariosTaller, resinas, filamentos, insumos,
    maquinas, personal, clientes, proveedores, config, tarifarioCategorias, tarifasTamanos,
    cupones, productosStock, cotizaciones, ordenes, cuentas, ventasExpress, tareas,
    solicitudesInsumos, consumosReales, herramientas, calendarEvents, plantillasMensajes,
    googleCalendarStatus, draftPieces, editingCotizacion, stlAppliedData, setStlAppliedData,
    pieceToEditInCalculator, setPieceToEditInCalculator, financeInitialSubTab, setFinanceInitialSubTab,
    pendingCotSyncCount, setDraftPieces, setCotizaciones, setTarifarioCategorias, setProductosStock,
    setResinas, setFilamentos, setInsumos, setMaquinas, setPersonal,
    setClientes, setProveedores, setConfig, setTarifasTamanos, setCalendarEvents,
    setShowDailyBriefingModal, setShowBackupModal, setShowWhatsAppModal, setShowGoogleCalendarModal,
    setShowModalProduccionInterna, onOpenClosedOrdersArchive, markLocalMutation, handleManualSyncNow,
    recalcularCotizacionesNoAceptadas, handleAgregarPieza, handleLoadPieceToCalculator,
    handleRemoveDraftPiece, handleUpdateDraftPiece, handleUpdateDraftPieceQuantity,
    handleUpdateDraftPieceImage, handleEditarCotizacion, handleCancelarEdicion, handleNuevaCotizacion,
    handleSaveCotizacion, handleAprobarCotizacion, handleActualizarRevisionCotizacion,
    handleActualizarPagoCotizacion, handleToggleModoMargenCotizacion, handleCancelarCotizacion,
    handleEliminarCotizacion, handleForceSyncLocalCotizaciones, handleReasignarResponsableCotizacion,
    handleUpdateEstadoOT, handleCrearOrdenRapida, handleActualizarOT, handleEliminarOT,
    handleSaveConsumoReal, handleDeleteConsumoReal, handleGenerarCuentaCobro, handleUpdatePago,
    handleCrearCuentaCobro, handleEliminarCuentaCobro, handleRegistrarPagoConsolidado,
    handleGuardarVentaExpress, handleActualizarVentaExpress, handleMarcarPOSEntregada,
    handleEliminarVentaExpress, handleReasignarResponsablePOS, handleRegistrarContactoComercial, handleAddCliente,
    handleUpdateResinas, handleDeleteResina, handleUpdateFilamentos, handleDeleteFilamento,
    handleUpdateInsumos, handleDeleteInsumo, handleUpdateProductosStock, handleDeleteProductoStock,
    handleGuardarTarea, handleActualizarTarea, handleEliminarTarea, handleCrearSolicitudInsumo,
    handleActualizarSolicitudInsumo, handleEliminarSolicitudInsumo, handleSaveHerramienta,
    handleDeleteHerramienta, handleRestoreDefaultHerramientas, refreshGoogleCalendarStatus,
    handleSyncGoogleCalendar, handleSaveCalendarEvent, handleDeleteCalendarEvent,
    handleSavePlantilla, handleDeletePlantilla, handleRestoreDefaultPlantilla,
    handleSaveTarifarioCategoria, handleDeleteTarifarioCategoria, handleSaveTarifaTamano,
    handleDeleteTarifaTamano, handleSaveCupon, handleDeleteCupon, handleRegistrarUsoCupon,
    handleActualizarPrecioVitrina, onRefreshUsuarios
  } = props;

  const handleOpenClosedOrdersArchive = onOpenClosedOrdersArchive;
  const loadUsuarios = onRefreshUsuarios;

  return (
            <React.Suspense fallback={<TabLoadingSkeleton />}>
              {activeTab === 'inicio' && (
                <HomeHubView
                  activeOperator={activeOperator}
                  data={{
                    cotizaciones,
                    ventasExpress,
                    ordenes,
                    cuentas,
                    productosStock,
                    resinas,
                    filamentos,
                    insumos,
                    tareas,
                    solicitudesInsumos,
                    calendarEvents,
                    clientes,
                    proveedores,
                    plantillasMensajes,
                    herramientas,
                    usuariosTaller,
                    draftPiecesCount: draftPieces.length,
                  }}
                  canAccessHub={canAccessHub}
                  canAccessTab={canAccessTab}
                  onNavigate={(tab, hub) => {
                    setActiveHub(hub);
                    setActiveTab(tab);
                  }}
                />
              )}

              {activeTab === 'cotizador' && (
                <div>
                  <CotizadorForm
                    resinas={resinas}
                    filamentos={filamentos}
                    maquinas={maquinas}
                    insumos={insumos}
                    personal={personal}
                    config={config}
                    tarifasTamanos={tarifasTamanos}
                    tarifarioCategorias={tarifarioCategorias}
                    onAgregarPieza={handleAgregarPieza}
                    onOpenSTLViewer={() => setActiveTab('stl')}
                    onNavigateToCatalogos={() => setActiveTab('catalogos')}
                    initialPieceData={stlAppliedData}
                    piezaEnEdicion={pieceToEditInCalculator}
                    onCancelarEdicionPieza={() => setPieceToEditInCalculator(null)}
                    consumosReales={consumosReales}
                  />

                  <CotizacionBuilder
                    items={draftPieces}
                    clientes={clientes}
                    config={config}
                    cotizaciones={cotizaciones}
                    cotizacionEnEdicion={editingCotizacion}
                    resinas={resinas}
                    filamentos={filamentos}
                    maquinas={maquinas}
                    insumos={insumos}
                    personal={personal}
                    onCancelarEdicion={handleCancelarEdicion}
                    onLimpiarBorrador={() => {
                      StorageService.clearDraftPieces();
                      StorageService.clearDraftBuilderMeta();
                      setDraftPieces([]);
                      setPieceToEditInCalculator(null);
                      setStlAppliedData(null);
                      toast.info('Constructor reiniciado para una nueva cotización en blanco.');
                    }}
                    onRemoveItem={handleRemoveDraftPiece}
                    onUpdatePiece={handleUpdateDraftPiece}
                    onUpdatePieceQuantity={handleUpdateDraftPieceQuantity}
                    onUpdatePieceImage={handleUpdateDraftPieceImage}
                    onSaveCotizacion={handleSaveCotizacion}
                    onAddCliente={handleAddCliente}
                    onLoadPieceToCalculator={handleLoadPieceToCalculator}
                    activeOperator={activeOperator}
                    activeOperatorId={currentUser?.id}
                    usuarios={usuariosTaller}
                    cupones={cupones}
                    onAplicarCupon={handleRegistrarUsoCupon}
                  />
                </div>
              )}

              {activeTab === 'workflow' && (
                <WorkOrdersPipeline
                  ordenes={ordenes}
                  config={config}
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  tarifasTamanos={tarifasTamanos}
                  clientes={clientes}
                  insumos={insumos}
                  resinas={resinas}
                  filamentos={filamentos}
                  personal={personal}
                  usuarios={usuariosTaller}
                  consumosReales={consumosReales}
                  activeOperator={activeOperator}
                  activeOperatorId={currentUser?.id}
                  onUpdateEstado={handleUpdateEstadoOT}
                  onGenerarCuentaCobro={handleGenerarCuentaCobro}
                  onCrearOrdenRapida={handleCrearOrdenRapida}
                  onActualizarOT={handleActualizarOT}
                  onEliminarOT={handleEliminarOT}
                  onSaveConsumoReal={handleSaveConsumoReal}
                  onDeleteConsumoReal={handleDeleteConsumoReal}
                  onNavigateToCotizaciones={() => {
                    setActiveTab('cotizaciones');
                  }}
                  onNavigateTab={setActiveTab}
                  onOpenDailyBriefing={() => setShowDailyBriefingModal(true)}
                  onOpenProduccionInterna={() => setShowModalProduccionInterna(true)}
                  canManagePayments={canManagePayments}
                  canReversePayments={canReversePayments}
                />
              )}

              {activeTab === 'cotizaciones' && (
                <CotizacionesList
                  cotizaciones={cotizaciones}
                  config={config}
                  ordenes={ordenes}
                  ventas={ventasExpress}
                  consumosReales={consumosReales}
                  pendingSyncCount={pendingCotSyncCount}
                  onForceSyncLocal={handleForceSyncLocalCotizaciones}
                  onUpdateEstado={(id, st) => {
                    markLocalMutation();
                    let cotActualizada: Cotizacion | undefined;
                    const u = cotizaciones.map(c => {
                      if (c.id === id) {
                        cotActualizada = { ...c, estado: st, cancelada_at: undefined, cancelada_motivo: undefined, cancelada_por: undefined };
                        return cotActualizada;
                      }
                      return c;
                    });
                    setCotizaciones(u);
                    StorageService.saveCotizaciones(u);
                    if (cotActualizada) {
                      StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
                      CloudSyncService.saveCotizacion(cotActualizada).then(() => markLocalMutation());
                    }
                  }}
                  onEditarCotizacion={handleEditarCotizacion}
                  onAprobarCotizacion={handleAprobarCotizacion}
                  onActualizarPagoCotizacion={handleActualizarPagoCotizacion}
                  onCancelarCotizacion={handleCancelarCotizacion}
                  onEliminarCotizacion={handleEliminarCotizacion}
                  onToggleModoMargenCotizacion={handleToggleModoMargenCotizacion}
                  onActualizarRevisionCotizacion={handleActualizarRevisionCotizacion}
                  onReasignarResponsable={handleReasignarResponsableCotizacion}
                  onNuevaCotizacion={handleNuevaCotizacion}
                  onNavigateTab={setActiveTab}
                  onOpenClosedArchive={handleOpenClosedOrdersArchive}
                  usuarios={usuariosTaller}
                  calendarEvents={calendarEvents}
                  googleCalendarConnected={Boolean(googleCalendarStatus?.connected)}
                  activeOperator={activeOperator}
                  activeOperatorId={currentUser?.id}
                  canManagePayments={canManagePayments}
                  canReversePayments={canReversePayments}
                  onAlertEventSaved={(ev) => {
                    setCalendarEvents(prev => {
                      const next = prev.some(e => e.id === ev.id) ? prev.map(e => (e.id === ev.id ? ev : e)) : [ev, ...prev];
                      StorageService.saveCalendarEvents(next);
                      return next;
                    });
                  }}
                />
              )}

              {activeTab === 'pos' && (
                <POSExpressView
                  ventas={ventasExpress}
                  clientes={clientes}
                  config={config}
                  ordenes={ordenes}
                  productosStock={productosStock}
                  cotizaciones={cotizaciones}
                  tarifasTamanos={tarifasTamanos}
                  tarifarioCategorias={tarifarioCategorias}
                  insumos={insumos}
                  consumosReales={consumosReales}
                  onGuardarVenta={handleGuardarVentaExpress}
                  onActualizarVenta={handleActualizarVentaExpress}
                  onMarcarEntregada={handleMarcarPOSEntregada}
                  onReasignarResponsable={handleReasignarResponsablePOS}
                  onEliminarVenta={handleEliminarVentaExpress}
                  onCrearCliente={handleAddCliente}
                  onNavigateTab={setActiveTab}
                  onOpenClosedArchive={handleOpenClosedOrdersArchive}
                  usuarios={usuariosTaller}
                  calendarEvents={calendarEvents}
                  googleCalendarConnected={Boolean(googleCalendarStatus?.connected)}
                  activeOperator={activeOperator}
                  activeOperatorId={currentUser?.id}
                  cupones={cupones}
                  onAplicarCupon={handleRegistrarUsoCupon}
                  canManagePayments={canManagePayments}
                  canReversePayments={canReversePayments}
                  onAlertEventSaved={(ev) => {
                    setCalendarEvents(prev => {
                      const next = prev.some(e => e.id === ev.id) ? prev.map(e => (e.id === ev.id ? ev : e)) : [ev, ...prev];
                      StorageService.saveCalendarEvents(next);
                      return next;
                    });
                  }}
                />
              )}

              {activeTab === 'cuentas' && (
                <CuentasCobroList
                  cuentas={cuentas}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  cotizaciones={cotizaciones}
                  clientes={clientes}
                  productosStock={productosStock}
                  config={config}
                  onUpdatePago={handleUpdatePago}
                  onUpdateVentaExpress={handleActualizarVentaExpress}
                  onEliminarVentaExpress={handleEliminarVentaExpress}
                  onEliminarCuentaCobro={handleEliminarCuentaCobro}
                  onActualizarOT={handleActualizarOT}
                  onCrearCuentaCobro={handleCrearCuentaCobro}
                  onRegistrarPagoConsolidado={handleRegistrarPagoConsolidado}
                  onNavigateTab={setActiveTab}
                  usuarios={usuariosTaller}
                  calendarEvents={calendarEvents}
                  googleCalendarConnected={Boolean(googleCalendarStatus?.connected)}
                  activeOperator={activeOperator}
                  activeOperatorId={currentUser?.id}
                  canManagePayments={canManagePayments}
                  canReversePayments={canReversePayments}
                  onAlertEventSaved={(ev) => {
                    setCalendarEvents(prev => {
                      const next = prev.some(e => e.id === ev.id) ? prev.map(e => (e.id === ev.id ? ev : e)) : [ev, ...prev];
                      StorageService.saveCalendarEvents(next);
                      return next;
                    });
                  }}
                />
              )}

              {(activeTab === 'catalogos' || activeTab === 'materiales' || activeTab === 'directorio') && (
                <CatalogosManager
                  initialCategory={activeTab === 'materiales' ? 'materiales' : activeTab === 'directorio' ? 'directorio' : 'ajustes'}
                  resinas={resinas}
                  filamentos={filamentos}
                  insumos={insumos}
                  maquinas={maquinas}
                  personal={personal}
                  clientes={clientes}
                  proveedores={proveedores}
                  config={config}
                  tarifasTamanos={tarifasTamanos}
                  tarifarioCategorias={tarifarioCategorias}
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  onUpsertCliente={handleAddCliente}
                  onUpdateResinas={handleUpdateResinas}
                  onDeleteResina={handleDeleteResina}
                  onUpdateFilamentos={handleUpdateFilamentos}
                  onDeleteFilamento={handleDeleteFilamento}
                  onUpdateInsumos={handleUpdateInsumos}
                  onDeleteInsumo={handleDeleteInsumo}
                  onUpdateMaquinas={m => {
                    setMaquinas(m);
                    StorageService.saveMaquinas(m);
                    m.forEach(maq => CloudSyncService.saveMaquina(maq));
                  }}
                  onUpdatePersonal={p => {
                    setPersonal(p);
                    StorageService.savePersonal(p);
                    p.forEach(per => CloudSyncService.saveTarifaPersonal(per));
                    recalcularCotizacionesNoAceptadas(resinas, filamentos, insumos, maquinas, p, config);
                  }}
                  onUpdateClientes={c => { setClientes(c); StorageService.saveClientes(c); }}
                  onUpdateProveedores={pr => {
                    setProveedores(pr);
                    StorageService.saveProveedores(pr);
                    pr.forEach(prov => CloudSyncService.saveProveedor(prov));
                  }}
                  onUpdateConfig={cfg => {
                    setConfig(cfg);
                    StorageService.saveConfig(cfg);
                    CloudSyncService.saveConfiguracion(cfg);
                  }}
                  onUpdateTarifasTamanos={t => {
                    setTarifasTamanos(t);
                    StorageService.saveTarifasTamanos(t);
                    t.forEach(tar => CloudSyncService.saveTarifaTamano(tar));
                  }}
                  onSaveTarifaTamano={handleSaveTarifaTamano}
                  onDeleteTarifaTamano={handleDeleteTarifaTamano}
                  onSaveTarifarioCategoria={handleSaveTarifarioCategoria}
                  onDeleteTarifarioCategoria={handleDeleteTarifarioCategoria}
                  onRefreshCatalogos={async () => {
                    const [freshMaq, freshIns, freshRes, freshFil, freshCfg, freshPer, freshProv, freshCatTar, freshTar, freshClis] = await Promise.all([
                      CloudSyncService.fetchMaquinas(),
                      CloudSyncService.fetchInsumos(),
                      CloudSyncService.fetchResinas(),
                      CloudSyncService.fetchFilamentos(),
                      CloudSyncService.fetchConfiguracion(),
                      CloudSyncService.fetchTarifasPersonal(),
                      CloudSyncService.fetchProveedores(),
                      CloudSyncService.fetchTarifarioCategorias(),
                      CloudSyncService.fetchTarifasTamanos(),
                      CloudSyncService.fetchClientes()
                    ]);
                    if (freshMaq && freshMaq.length > 0) { setMaquinas(freshMaq); StorageService.saveMaquinas(freshMaq); }
                    if (freshIns && freshIns.length > 0) { setInsumos(freshIns); StorageService.saveInsumos(freshIns); }
                    if (freshRes && freshRes.length > 0) { setResinas(freshRes); StorageService.saveResinas(freshRes); }
                    if (freshFil && freshFil.length > 0) { setFilamentos(freshFil); StorageService.saveFilamentos(freshFil); }
                    if (freshCfg) { setConfig(freshCfg); StorageService.saveConfig(freshCfg); }
                    if (freshPer && freshPer.length > 0) { setPersonal(freshPer); StorageService.savePersonal(freshPer); }
                    if (freshProv && freshProv.length > 0) { setProveedores(freshProv); StorageService.saveProveedores(freshProv); }
                    if (freshCatTar && freshCatTar.length > 0) { setTarifarioCategorias(freshCatTar); StorageService.saveTarifarioCategorias(freshCatTar); }
                    if (freshTar && freshTar.length > 0) { setTarifasTamanos(freshTar); StorageService.saveTarifasTamanos(freshTar); }
                    if (freshClis !== null) { setClientes(freshClis); StorageService.saveClientes(freshClis); }
                  }}
                  onOpenBackup={() => setShowBackupModal(true)}
                  onNavigateToPersonal={() => {
                    setActiveHub('gestion');
                    setActiveTab('usuarios');
                  }}
                />
              )}

              {activeTab === 'plan' && (
                <ProjectPlanView />
              )}

              {activeTab === 'stl' && (
                <STLAnalyzer
                  resinas={resinas}
                  filamentos={filamentos}
                  maquinas={maquinas}
                  onApplyToCotizador={(data) => {
                    setStlAppliedData(data);
                    setActiveTab('cotizador');
                  }}
                />
              )}

              {activeTab === 'stock' && (
                <ProductosStockView
                  productos={productosStock}
                  onUpdateProductos={handleUpdateProductosStock}
                  onDeleteProducto={handleDeleteProductoStock}
                  onAgregarACotizacion={(pieza) => {
                    handleAgregarPieza(pieza);
                  }}
                  onNavigateToCotizador={() => setActiveTab('cotizador')}
                  onRefreshStock={async () => {
                    const freshStock = await CloudSyncService.fetchProductosStock();
                    if (freshStock !== null) {
                      setProductosStock(freshStock);
                      StorageService.saveProductosStock(freshStock);
                    }
                    return freshStock;
                  }}
                  onOpenProduccionInterna={() => setShowModalProduccionInterna(true)}
                  resinas={resinas}
                  filamentos={filamentos}
                  insumos={insumos}
                  solicitudesInsumos={solicitudesInsumos}
                  ventasExpress={ventasExpress}
                  config={config}
                  usuarios={usuariosTaller}
                  calendarEvents={calendarEvents}
                  googleCalendarConnected={Boolean(googleCalendarStatus?.connected)}
                  activeOperator={activeOperator}
                  activeOperatorId={currentUser?.id}
                  onAlertEventSaved={(ev) => {
                    setCalendarEvents(prev => {
                      const next = prev.some(e => e.id === ev.id) ? prev.map(e => (e.id === ev.id ? ev : e)) : [ev, ...prev];
                      StorageService.saveCalendarEvents(next);
                      return next;
                    });
                  }}
                />
              )}

              {activeTab === 'finanzas' && (
                <FinancialReportView
                  cotizaciones={cotizaciones}
                  ordenes={ordenes}
                  cuentas={cuentas}
                  resinas={resinas}
                  config={config}
                  filamentos={filamentos}
                  productosStock={productosStock}
                  tarifasTamanos={tarifasTamanos}
                  clientes={clientes}
                  cupones={cupones}
                  ventasExpress={ventasExpress}
                  solicitudesInsumos={solicitudesInsumos}
                  consumosReales={consumosReales}
                  usuarios={usuariosTaller}
                  activeOperator={activeOperator}
                  whatsappStatus={whatsappHealthStatus}
                  onOpenDailyBriefing={() => setShowDailyBriefingModal(true)}
                  onOpenBackup={() => setShowBackupModal(true)}
                  onActualizarVenta={handleActualizarVentaExpress}
                  onActualizarPagoCotizacion={handleActualizarPagoCotizacion}
                  onNavigateTab={setActiveTab}
                  onSaveCupon={handleSaveCupon}
                  onDeleteCupon={handleDeleteCupon}
                  onActualizarPrecioTarifa={(tarifa) => handleSaveTarifaTamano(tarifa, true)}
                  onActualizarPrecioVitrina={handleActualizarPrecioVitrina}
                  canManagePayments={canManagePayments}
                  canReversePayments={canReversePayments}
                  initialSubTab={financeInitialSubTab}
                  onConsumeInitialSubTab={() => setFinanceInitialSubTab(null)}
                />
              )}

              {activeTab === 'analitica' && (
                <AnalyticsHubView
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  cuentas={cuentas}
                  resinas={resinas}
                  filamentos={filamentos}
                  productosStock={productosStock}
                  tarifasTamanos={tarifasTamanos}
                  clientes={clientes}
                  cupones={cupones}
                  consumosReales={consumosReales}
                  usuarios={usuariosTaller}
                  activeOperator={activeOperator}
                  onActualizarPrecioTarifa={(tarifa) => handleSaveTarifaTamano(tarifa, true)}
                  onActualizarPrecioVitrina={handleActualizarPrecioVitrina}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'seguimiento' && (
                <CustomerTrackingView
                  ordenes={ordenes}
                  cotizaciones={cotizaciones}
                  config={config}
                />
              )}

              {activeTab === 'tareas' && (
                <TeamTasksView
                  tareas={tareas}
                  solicitudesInsumos={solicitudesInsumos}
                  insumosCatalogo={insumos}
                  resinasCatalogo={resinas}
                  filamentosCatalogo={filamentos}
                  config={config}
                  usuarios={usuariosTaller}
                  onGuardarTarea={handleGuardarTarea}
                  onActualizarTarea={handleActualizarTarea}
                  onEliminarTarea={handleEliminarTarea}
                  onCrearSolicitudInsumo={handleCrearSolicitudInsumo}
                  onActualizarSolicitudInsumo={handleActualizarSolicitudInsumo}
                  onEliminarSolicitudInsumo={handleEliminarSolicitudInsumo}
                  activeOperator={activeOperator}
                  currentUser={currentUser}
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  onNavigateTab={setActiveTab}
                  onOpenDailyBriefing={() => setShowDailyBriefingModal(true)}
                />
              )}

              {activeTab === 'marketing' && (
                <MarketingHubView
                  productosStock={productosStock}
                  tarifasTamanos={tarifasTamanos}
                  tarifarioCategorias={tarifarioCategorias}
                  config={config}
                  usuarios={usuariosTaller}
                  onOpenWhatsAppConfig={() => setShowWhatsAppModal(true)}
                  onUpdateProductoStock={(prod) => {
                    const updated = productosStock.map(p => p.id === prod.id ? prod : p);
                    handleUpdateProductosStock(updated);
                  }}
                />
              )}

              {activeTab === 'herramientas' && (
                <ToolsHubView
                  resinas={resinas}
                  filamentos={filamentos}
                  maquinas={maquinas}
                  config={config}
                  herramientas={herramientas}
                  cloudConnected={cloudSyncStatus !== 'offline'}
                  onSaveHerramienta={handleSaveHerramienta}
                  onDeleteHerramienta={handleDeleteHerramienta}
                  onRestoreDefaultHerramientas={handleRestoreDefaultHerramientas}
                  onApplyToCotizador={(data) => {
                    setStlAppliedData(data);
                    setActiveTab('cotizador');
                  }}
                />
              )}

              {activeTab === 'calendario' && (
                <CalendarOperationalView
                  ordenes={ordenes}
                  cuentas={cuentas}
                  cotizaciones={cotizaciones}
                  tareas={tareas}
                  solicitudesInsumos={solicitudesInsumos}
                  config={config}
                  ventasExpress={ventasExpress}
                  usuarios={usuariosTaller}
                  clientes={clientes}
                  eventosCalendario={calendarEvents}
                  currentUser={currentUser}
                  activeOperator={activeOperator}
                  googleStatus={googleCalendarStatus}
                  onActualizarOT={handleActualizarOT}
                  onActualizarCuenta={handleUpdatePago ? (cuenta) => handleUpdatePago(cuenta.id, cuenta.abono) : undefined}
                  onActualizarTarea={handleActualizarTarea}
                  onNavigateTab={setActiveTab}
                  onSaveCalendarEvent={handleSaveCalendarEvent}
                  onDeleteCalendarEvent={handleDeleteCalendarEvent}
                  onSyncGoogleCalendar={handleSyncGoogleCalendar}
                  onRefreshGoogleStatus={refreshGoogleCalendarStatus}
                />
              )}

              {(activeTab === 'usuarios' || (activeTab as string) === 'personal') && (
                <UsuariosManagerView />
              )}

              {activeTab === 'plantillas' && (
                <PlantillasManagerView
                  plantillas={plantillasMensajes}
                  config={config}
                  usuarios={usuariosTaller}
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  cuentas={cuentas}
                  activeOperator={activeOperator}
                  onSavePlantilla={handleSavePlantilla}
                  onDeletePlantilla={handleDeletePlantilla}
                  onRestoreDefaultPlantilla={handleRestoreDefaultPlantilla}
                />
              )}

              {activeTab === 'manual' && (
                <ManagerialManualView
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  cuentas={cuentas}
                  productosStock={productosStock}
                  resinas={resinas}
                  filamentos={filamentos}
                  insumos={insumos}
                  solicitudesInsumos={solicitudesInsumos}
                  config={config}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'radar_comercial' && (
                <SeguimientoComercialView
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  usuarios={usuariosTaller}
                  onEditarCotizacion={handleEditarCotizacion}
                  onRegistrarContactoHoy={handleRegistrarContactoComercial}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'whatsapp_comercial' && (
                <WhatsAppCommerceView
                  productosStock={productosStock}
                  tarifasTamanos={tarifasTamanos}
                  tarifarioCategorias={tarifarioCategorias}
                  ordenes={ordenes}
                  clientes={clientes}
                  tallerConfig={config}
                  activeOperator={activeOperator}
                  onAgregarPieza={handleAgregarPieza}
                  onGuardarVentaExpress={handleGuardarVentaExpress}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'envios' && (
                <EnviosNacionalesView
                  clientes={clientes}
                  cotizaciones={cotizaciones}
                  ventasExpress={ventasExpress}
                  ordenes={ordenes}
                  config={config}
                  activeOperator={activeOperator}
                  onNavigateTab={setActiveTab}
                />
              )}
            </React.Suspense>
  );
};
