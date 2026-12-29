import React, { useState, useEffect } from 'react';
import { HeaderMinimal } from './components/ui/HeaderMinimal';
import { BottomNavBar, HubType } from './components/ui/BottomNavBar';
import { HubNavigationController } from './components/ui/HubNavigationController';
const CotizadorForm = React.lazy(() => import('./components/cotizador/CotizadorForm').then(m => ({ default: m.CotizadorForm })));
const CotizacionBuilder = React.lazy(() => import('./components/cotizador/CotizacionBuilder').then(m => ({ default: m.CotizacionBuilder })));
import { TabLoadingSkeleton } from './components/ui/TabLoadingSkeleton';
import { StaffLoginModal } from './components/auth/StaffLoginModal';
import { StaffAuthGuard } from './components/auth/StaffAuthGuard';
import { toast } from './components/ui/ToastProvider';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const WorkOrdersPipeline = React.lazy(() => import('./components/workflow/WorkOrdersPipeline').then(m => ({ default: m.WorkOrdersPipeline })));
const CotizacionesList = React.lazy(() => import('./components/cotizaciones/CotizacionesList').then(m => ({ default: m.CotizacionesList })));
const CuentasCobroList = React.lazy(() => import('./components/cuentasCobro/CuentasCobroList').then(m => ({ default: m.CuentasCobroList })));
const CatalogosManager = React.lazy(() => import('./components/catalogos/CatalogosManager').then(m => ({ default: m.CatalogosManager })));
const ProjectPlanView = React.lazy(() => import('./components/plan/ProjectPlanView').then(m => ({ default: m.ProjectPlanView })));
const STLAnalyzer = React.lazy(() => import('./components/stl/STLAnalyzer').then(m => ({ default: m.STLAnalyzer })));
const ProductosStockView = React.lazy(() => import('./components/stock/ProductosStockView').then(m => ({ default: m.ProductosStockView })));
const CustomerTrackingView = React.lazy(() => import('./components/tracking/CustomerTrackingView').then(m => ({ default: m.CustomerTrackingView })));
const FinancialReportView = React.lazy(() => import('./components/reports/FinancialReportView').then(m => ({ default: m.FinancialReportView })));
import type { FinanceSubTab } from './components/reports/FinancialReportView';
const AnalyticsHubView = React.lazy(() => import('./features/dashboard/components/AnalyticsHubView').then(m => ({ default: m.AnalyticsHubView })));
const POSExpressView = React.lazy(() => import('./components/pos/POSExpressView').then(m => ({ default: m.POSExpressView })));
const TeamTasksView = React.lazy(() => import('./components/team/TeamTasksView').then(m => ({ default: m.TeamTasksView })));
const MarketingHubView = React.lazy(() => import('./components/marketing/MarketingHubView').then(m => ({ default: m.MarketingHubView })));
const ToolsHubView = React.lazy(() => import('./components/tools/ToolsHubView').then(m => ({ default: m.ToolsHubView })));
const BackupDriveModal = React.lazy(() => import('./components/backup/BackupDriveModal').then(m => ({ default: m.BackupDriveModal })));
const CalendarOperationalView = React.lazy(() => import('./components/calendar/CalendarOperationalView').then(m => ({ default: m.CalendarOperationalView })));
const GoogleCalendarConnectModal = React.lazy(() => import('./components/calendar/GoogleCalendarConnectModal').then(m => ({ default: m.GoogleCalendarConnectModal })));
const UsuariosManagerView = React.lazy(() => import('./components/admin/UsuariosManagerView').then(m => ({ default: m.UsuariosManagerView })));
const DailyBriefingModal = React.lazy(() => import('./components/admin/DailyBriefingModal').then(m => ({ default: m.DailyBriefingModal })));
const WhatsAppConnectModal = React.lazy(() => import('./components/whatsapp/WhatsAppConnectModal').then(m => ({ default: m.WhatsAppConnectModal })));
const PlantillasManagerView = React.lazy(() => import('./features/messagingTemplates').then(m => ({ default: m.PlantillasManagerView })));
const ManagerialManualView = React.lazy(() => import('./features/manual/ManagerialManualView').then(m => ({ default: m.ManagerialManualView })));
import { AuthSecurityService } from './services/authSecurityService';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';
import { WhatsAppNotificationService } from './services/whatsappNotificationService';
import { useUsuariosTaller } from './hooks/useUsuariosTaller';
import { useAuthorization } from './hooks/useAuthorization';
import { AccessDeniedView } from './components/ui/AccessDeniedView';
import { CambiarPinModal } from './components/auth/CambiarPinModal';
import { ModalProduccionInterna } from './components/produccionInterna/ModalProduccionInterna';
import { WjgScrollToTopButton } from './components/ui';
import { requestScrollToPageTop, scrollToPageTop } from './utils/scrollHelper';

import {
  TabType,
  Resina,
  Filamento,
  RegistroProduccionInterna,
  Insumo,
  Maquina,
  Personal,
  Cliente,
  Proveedor,
  ConfiguracionTaller,
  PiezaCotizada,
  Cotizacion,
  OrdenTrabajo,
  CuentaCobro,
  EstadoOT,
  EstadoCotizacion,
  EstadoPago,
  DatosPagoRegistro,
  TarifaTamano,
  TarifarioCategoria,
  EstadoRevisionDocumento,
  ProductoStock,
  VentaExpress,
  TareaEquipo,
  SolicitudInsumo,
  ConsumoRealProduccion,
  ModoMargen,
  TratamientoAbonoOT,
  HerramientaLink,
  CalendarEvent,
  GoogleCalendarStatus,
  PlantillaMensaje,
  CuponDescuento,
  CancelacionCotizacionOptions
} from './types';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  mergeTemplatesWithDefaults,
  getDefaultTemplateByKey
} from './features/messagingTemplates';
import {
  type ItemDeudaConsolidado,
  otMatchesVenta,
  otMatchesCuenta,
  ventaMatchesCuenta
} from './components/cuentasCobro/cuentasCobroUtils';
import { generarConsecutivoPOS } from './services/posService';
import { StorageService } from './services/storageService';
import { CloudSyncService } from './services/cloudSyncService';
import { WhatsAppGatewayService } from './services/whatsappGatewayService';
import { MessagingHubService } from './services/messaging';
import {
  GoogleCalendarService,
  buildMeetingNotificationPayload,
  canUserCancelOrDeleteEvent
} from './services/googleCalendarService';
import { reconcileResolvedOperationalAlerts } from './services/operationalAlertsService';
import { mergeRemoteWithLocalEntities } from './utils/realtimeMerge';
import {
  detectarYCrearSolicitudesStockBajo,
  calcularReabastecimientoAlRecibir
} from './services/inventoryReplenishmentService';
import {
  calcularAjusteStockEdicionPOS,
  calcularGramosADescontarConsumoReal,
  debeDescontarStockDefinitivo,
  resolveModoDescuentoStockPOS,
  ventaTieneStockDescontado
} from './services/inventoryDeductionHelper';
import { calcularDescuentoVolumenSugerido, calcularTotalesCotizacion } from './features/cotizador/utils/pricingCalculator';
import { calcularCotizacionIntegral, recalcularPiezaPorModoMargen, ParametrosPiezaInput } from './services/calculationEngine';
import { decodeDraftReviewPayload } from './services/cotizadorInternalShareService';
import {
  buscarCoincidenciasCliente,
  enriquecerClienteExistente,
  normalizarNitCc,
  normalizarCorreo
} from './utils/customerClassification';
import { isCotizacionClosed, isOrdenTrabajoClosed, isVentaExpressClosed } from './utils/orderClosureHelper';
import {
  distributeParentPaymentToOTs,
  reconcileParentPaymentFromOT
} from './utils/paymentSyncHelper';
import {
  DEFAULT_WORKSHOP_OPERATOR,
  normalizeOwnerName,
  resolveOwnerId
} from './utils/salesOwnership';
import type { CancelacionPOSOptions } from './types/pos';
import {
  normalizeVentaItems,
  summarizeVentaItems,
  resolveEstadoPagoPOS,
  calcularStockEsperadoPorProductoPOS,
  calcularAjustesStockMultiItemPOS,
  distribuirPagoEntreItemsOT,
  markVentaFullyDelivered,
  syncVentaDeliveryFromDeliveredOTs
} from './utils/posItemsHelper';
import {
  isEstadoPagoFiado,
  requiresFiadoConversionBy50Rule,
  resolveFiadoFechaPrometida
} from './services/operationalRulesService';
import { resolveCotizacionEstadoTrasPago } from './components/payments/paymentModalState';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as TabType;
      const validTabs: TabType[] = [
        'cotizador', 'pos', 'workflow', 'cotizaciones', 'cuentas', 'catalogos', 'materiales', 'directorio',
        'plan', 'stl', 'stock', 'seguimiento', 'finanzas', 'analitica', 'tareas', 'marketing', 'herramientas', 'calendario', 'usuarios', 'plantillas', 'manual'
      ];
      if (tabParam && validTabs.includes(tabParam)) {
        return tabParam;
      }
      if (params.get('ot') || params.get('cot')) {
        return 'seguimiento';
      }
      const savedTab = localStorage.getItem('wjg_last_active_tab') as TabType;
      if (savedTab && validTabs.includes(savedTab)) {
        return savedTab;
      }
    }
    return 'cotizador';
  });

  const [activeHub, setActiveHub] = useState<HubType>(() => {
    if (['cotizador', 'cotizaciones', 'pos'].includes(activeTab)) return 'ventas';
    if (['workflow', 'stock', 'materiales', 'calendario', 'seguimiento'].includes(activeTab)) return 'taller';
    if (['cuentas', 'finanzas', 'analitica', 'plan'].includes(activeTab)) return 'finanzas';
    if (['herramientas', 'stl'].includes(activeTab)) return 'herramientas';
    return 'gestion';
  });

  const [activeOperator, setActiveOperator] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const trusted = AuthSecurityService.checkTrustedDevice();
      if (trusted.isTrusted && trusted.staffUser) return trusted.staffUser;
      const stored = localStorage.getItem('wjg_staff_user');
      if (stored) return stored;
    }
    return 'Juan';
  });
  const [showChangePinModal, setShowChangePinModal] = useState<boolean>(false);

  // Estado de verificación JWT real (Supabase Auth) y detección de Portal de Cliente
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(() => isSupabaseConfigured);
  const [hasSupabaseJwt, setHasSupabaseJwt] = useState<boolean>(false);
  const [isClientPortalMode, setIsClientPortalMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const isExplicitPortal = params.get('portal') === 'cliente';
      const hasTrackingParam = Boolean(params.get('ot') || params.get('cot') || params.get('token'));
      const isExplicitAdmin = sessionStorage.getItem('wjg_admin_unlocked') === 'true' || AuthSecurityService.checkTrustedDevice().isTrusted;

      if ((isExplicitPortal || hasTrackingParam) && !isExplicitAdmin) {
        return true;
      }
    }
    return false;
  });

  const [showStaffModal, setShowStaffModal] = useState<boolean>(false);

  const [staffUser, setStaffUser] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const trusted = AuthSecurityService.checkTrustedDevice();
      if (trusted.isTrusted && trusted.staffUser) return trusted.staffUser;
      return localStorage.getItem('wjg_staff_user');
    }
    return null;
  });

  const [isStaffAuthenticated, setIsStaffAuthenticated] = useState<boolean>(() => {
    if (!isSupabaseConfigured && typeof window !== 'undefined') {
      const trusted = AuthSecurityService.checkTrustedDevice();
      if (trusted.isTrusted) return true;
      return sessionStorage.getItem('wjg_admin_unlocked') === 'true';
    }
    return false;
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsCheckingAuth(false);
      return;
    }

    let mounted = true;
    const applySession = (session: any | null) => {
      if (!mounted) return;
      const hasUser = Boolean(session?.user);
      if (hasUser && session?.access_token && supabase?.realtime) {
        try {
          supabase.realtime.setAuth(session.access_token);
        } catch {}
      }
      setHasSupabaseJwt(hasUser);
      setIsStaffAuthenticated(hasUser);
      if (hasUser) {
        const metaName =
          session.user?.user_metadata?.nombre ||
          session.user?.email?.split('@')[0] ||
          localStorage.getItem('wjg_staff_user') ||
          'Operador';
        const label = String(metaName).trim().toUpperCase();
        setStaffUser(label);
        setActiveOperator(String(metaName).trim());
      } else {
        setStaffUser(null);
      }
      setIsCheckingAuth(false);
    };

    supabase.auth.getSession().then(({ data }) => {
      applySession(data?.session || null);
    }).catch(() => {
      if (mounted) setIsCheckingAuth(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session || null);
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const canLoadStaffData = isStaffAuthenticated && !isClientPortalMode && (!isSupabaseConfigured || hasSupabaseJwt);

  // Hook de Usuarios de Taller y RBAC (solo consulta cuando el operador está autenticado con JWT)
  const { usuarios: usuariosTaller, cambiarPin, recuperarPin } = useUsuariosTaller(canLoadStaffData);
  const { currentUser, permisos, canAccessHub, canAccessTab, canManagePayments, canReversePayments } = useAuthorization(activeOperator, usuariosTaller);

  useEffect(() => {
    if (['cotizador', 'cotizaciones', 'pos'].includes(activeTab)) setActiveHub('ventas');
    else if (['workflow', 'stock', 'materiales', 'calendario', 'seguimiento'].includes(activeTab)) setActiveHub('taller');
    else if (['cuentas', 'finanzas', 'analitica', 'plan'].includes(activeTab)) setActiveHub('finanzas');
    else if (activeTab === 'herramientas') setActiveHub('herramientas');
    else if (activeTab === 'stl') {
      setActiveHub(prev => (prev === 'herramientas' ? 'herramientas' : 'taller'));
    } else if (activeTab === 'tareas') {
      if (activeHub === 'taller' || !canAccessHub('gestion')) {
        setActiveHub('taller');
      } else {
        setActiveHub('gestion');
      }
    } else setActiveHub('gestion');
  }, [activeTab, activeHub, canAccessHub]);

  // Permanencia: guardar última pestaña activa en el dispositivo
  useEffect(() => {
    if (typeof window !== 'undefined' && activeTab) {
      localStorage.setItem('wjg_last_active_tab', activeTab);
    }
  }, [activeTab]);

  // Subida automática al inicio al cambiar entre pestañas o Hubs
  useEffect(() => {
    scrollToPageTop({ behavior: 'smooth', defer: true });
  }, [activeTab, activeHub]);

  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showDailyBriefingModal, setShowDailyBriefingModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [showGoogleCalendarModal, setShowGoogleCalendarModal] = useState(false);
  const [showModalProduccionInterna, setShowModalProduccionInterna] = useState(false);
  const [financeInitialSubTab, setFinanceInitialSubTab] = useState<FinanceSubTab | null>(null);
  const [whatsappHealthStatus, setWhatsappHealthStatus] = useState<'operativo' | 'alerta_critica' | 'desconocido'>('operativo');

  const handleOpenClosedOrdersArchive = () => {
    setFinanceInitialSubTab('cerrados');
    setActiveTab('finanzas');
  };
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const syncCloudDataRef = React.useRef<(() => Promise<void>) | null>(null);
  const rescuedLocalCotsRef = React.useRef<Set<string>>(new Set());

  const isUuidStrict = (str?: string): boolean =>
    Boolean(str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str));

  const handleManualSyncNow = async () => {
    if (!CloudSyncService.isAvailable()) {
      toast.warning('Sin conexión a Supabase en este dispositivo.');
      return;
    }
    setCloudSyncStatus('syncing');
    try {
      await CloudSyncService.flushOutboxQueue();
      if (syncCloudDataRef.current) {
        await syncCloudDataRef.current();
      }
      toast.success('Datos sincronizados con Supabase en tiempo real.');
    } catch {
      toast.error('No fue posible completar la sincronización.');
    }
  };

  // Monitor periódico de salud de WhatsApp (+57 320 2796115) + keep-alive Gateway cada 8 min (solo staff autenticado)
  useEffect(() => {
    if (!canLoadStaffData) return;
    let isMounted = true;
    const checkWA = async () => {
      try {
        // Ping ligero /status para mantener vivo el gateway en nube (Render) y conocer su estado real
        WhatsAppGatewayService.checkStatus().then(st => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('wjg:wa-status-updated', { detail: { connected: st.connected } }));
          }
        }).catch(() => {});

        const res = await WhatsAppNotificationService.obtenerSaludWhatsApp();
        if (isMounted && res?.status) {
          setWhatsappHealthStatus(res.status);
        }
      } catch {
        if (isMounted) setWhatsappHealthStatus('operativo');
      }
    };
    checkWA();
    const intervalId = setInterval(checkWA, 8 * 60 * 1000); // Cada 8 minutos (< 15 min sleep de Render)
    const handleOpenWaModal = () => setShowWhatsAppModal(true);
    const handleNavigateTab = (ev: Event) => {
      const detail = (ev as CustomEvent<{ hub?: HubType; tab?: TabType }>).detail;
      if (detail?.hub) setActiveHub(detail.hub);
      if (detail?.tab) setActiveTab(detail.tab);
    };
    window.addEventListener('wjg:open-whatsapp-modal', handleOpenWaModal);
    window.addEventListener('wjg:navigate-tab', handleNavigateTab);
    return () => {
      isMounted = false;
      clearInterval(intervalId);
      window.removeEventListener('wjg:open-whatsapp-modal', handleOpenWaModal);
      window.removeEventListener('wjg:navigate-tab', handleNavigateTab);
    };
  }, [canLoadStaffData]);

  const handleStaffLoginSuccess = (userLabel: string) => {
    setStaffUser(userLabel);
    setActiveOperator(userLabel);
    setHasSupabaseJwt(true);
    setIsStaffAuthenticated(true);
    setIsClientPortalMode(false);
  };

  const handleStaffLogout = async () => {
    setStaffUser(null);
    setHasSupabaseJwt(false);
    setIsStaffAuthenticated(false);
    await AuthSecurityService.signOutAndPurgeSensitiveCache();
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const isExplicitPortal = params?.get('portal') === 'cliente';
    const hasTrackingParam = Boolean(params?.get('ot') || params?.get('cot') || params?.get('token'));
    setIsClientPortalMode(Boolean(isExplicitPortal || hasTrackingParam));
  };

  // Estado PWA: interceptar prompt nativo del navegador si la app aún no está instalada
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    const isAlreadyInstalled = localStorage.getItem('wjg_pwa_installed') === 'true';

    // Si la app ya está instalada en el dispositivo, no interceptar ni mostrar avisos
    if (isStandalone || isAlreadyInstalled) {
      return;
    }

    const handleBeforeInstall = (e: Event) => {
      // Prevenir el banner invasivo automático solo si no está instalada
      e.preventDefault();
    };

    const handleAppInstalled = () => {
      localStorage.setItem('wjg_pwa_installed', 'true');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const [stlAppliedData, setStlAppliedData] = useState<{
    altoMm: number;
    anchoMm: number;
    profundidadMm: number;
    pesoResinaG: number;
    pesoFilamentoG?: number;
    tiempoImpresionMin?: number;
    tecnologia?: import('./types').TecnologiaFabricacion;
    resinaId?: string;
    filamentoId?: string;
    nombrePieza: string;
    imagenUrl?: string;
    tipoEstructura?: 'solido' | 'ahuecado';
    porcentajeRelleno?: number;
    amsActivo?: boolean;
    amsColores?: number;
    amsPurgaGramos?: number;
    enlacesCompra?: { titulo: string; url: string; costo_estimado?: number }[];
  } | null>(null);

  // Datos Maestros
  const [resinas, setResinas] = useState<Resina[]>(() => StorageService.getResinas());
  const [filamentos, setFilamentos] = useState<Filamento[]>(() => StorageService.getFilamentos());
  const [produccionesInternas, setProduccionesInternas] = useState<RegistroProduccionInterna[]>(() => StorageService.getProduccionesInternas());
  const [insumos, setInsumos] = useState<Insumo[]>(() => StorageService.getInsumos());
  const [maquinas, setMaquinas] = useState<Maquina[]>(() => StorageService.getMaquinas());
  const [personal, setPersonal] = useState<Personal[]>(() => StorageService.getPersonal());
  const [clientes, setClientes] = useState<Cliente[]>(() => StorageService.getClientes());
  const [proveedores, setProveedores] = useState<Proveedor[]>(() => StorageService.getProveedores());
  const [config, setConfig] = useState<ConfiguracionTaller>(() => StorageService.getConfig());
  const [tarifarioCategorias, setTarifarioCategorias] = useState<TarifarioCategoria[]>(() => StorageService.getTarifarioCategorias());
  const [tarifasTamanos, setTarifasTamanos] = useState<TarifaTamano[]>(() => StorageService.getTarifasTamanos());
  const [cupones, setCupones] = useState<CuponDescuento[]>(() => StorageService.getCupones());
  const [productosStock, setProductosStock] = useState<ProductoStock[]>(() => StorageService.getProductosStock());

  // Estado Transaccional: Restaura automáticamente la cotización o borrador activo ante recargas en celular
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>(() => StorageService.getCotizaciones());
  const [editingCotizacion, setEditingCotizacion] = useState<Cotizacion | null>(() =>
    StorageService.getEditingCotizacion()
  );
  const [draftPieces, setDraftPieces] = useState<PiezaCotizada[]>(() => {
    const editing = StorageService.getEditingCotizacion();
    if (editing && Array.isArray(editing.items) && editing.items.length > 0) {
      return editing.items;
    }
    return StorageService.getDraftPieces();
  });
  const [pieceToEditInCalculator, setPieceToEditInCalculator] = useState<PiezaCotizada | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !isStaffAuthenticated) return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('draft_review');
    if (!token) return;
    const decodedPiece = decodeDraftReviewPayload(token);
    if (decodedPiece) {
      setPieceToEditInCalculator(decodedPiece);
      setActiveHub('ventas');
      setActiveTab('cotizador');
      toast.success(`Pieza "${decodedPiece.nombre_item}" cargada para revisión y ajustes.`);
    } else {
      toast.error('El enlace de revisión de pieza no es válido o está incompleto.');
    }
    params.delete('draft_review');
    const nextQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash || ''}`;
    window.history.replaceState({}, '', cleanUrl);
  }, [isStaffAuthenticated]);

  // Sincronizar cotización en edición en caché local para sobrevivir cambios de pestaña / cámara móvil
  useEffect(() => {
    StorageService.saveEditingCotizacion(editingCotizacion);
  }, [editingCotizacion]);

  // Auto-guardado de piezas del borrador solo cuando NO se está editando una cotización existente
  useEffect(() => {
    if (!editingCotizacion) {
      StorageService.saveDraftPieces(draftPieces);
    }
  }, [draftPieces, editingCotizacion]);
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>(() => StorageService.getOrdenes());
  const [cuentas, setCuentas] = useState<CuentaCobro[]>(() => StorageService.getCuentas());
  const [ventasExpress, setVentasExpress] = useState<VentaExpress[]>(() => StorageService.getVentasExpress());
  const [tareas, setTareas] = useState<TareaEquipo[]>(() => StorageService.getTareas());
  const [solicitudesInsumos, setSolicitudesInsumos] = useState<SolicitudInsumo[]>(() => StorageService.getSolicitudesInsumos());
  const [consumosReales, setConsumosReales] = useState<ConsumoRealProduccion[]>(() => StorageService.getConsumosReales());
  const [herramientas, setHerramientas] = useState<HerramientaLink[]>(() => StorageService.getHerramientas());
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => StorageService.getCalendarEvents());
  const [plantillasMensajes, setPlantillasMensajes] = useState<PlantillaMensaje[]>(() => StorageService.getPlantillasMensajes());
  const [googleCalendarStatus, setGoogleCalendarStatus] = useState<GoogleCalendarStatus | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'connected' | 'syncing' | 'offline'>('syncing');
  const [savingCloudLabel, setSavingCloudLabel] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<'live' | 'reconnecting' | 'offline'>(() =>
    CloudSyncService.isAvailable() ? 'reconnecting' : 'offline'
  );
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(() =>
    CloudSyncService.getOutboxQueue().length
  );
  const realtimeStatusRef = React.useRef<'live' | 'reconnecting' | 'offline'>(realtimeStatus);
  realtimeStatusRef.current = realtimeStatus;
  const isSyncingCloudRef = React.useRef<boolean>(false);
  const lastFullSyncAtRef = React.useRef<number>(0);
  const lastLocalMutationRef = React.useRef<number>(0);
  const lastEntityMutationRef = React.useRef<Record<string, number>>({});
  const lastActivityToastRef = React.useRef<Record<string, number>>({});
  const markLocalMutation = (entity: string = 'global') => {
    const now = Date.now();
    lastLocalMutationRef.current = now;
    lastEntityMutationRef.current[entity] = now;
    lastEntityMutationRef.current['global'] = now;
  };

  useEffect(() => {
    CloudSyncService.setActiveActor(activeOperator);
  }, [activeOperator]);

  useEffect(() => {
    const handleOutboxUpdated = (ev: Event) => {
      const detailCount = (ev as CustomEvent)?.detail?.count;
      setPendingOutboxCount(
        typeof detailCount === 'number' ? detailCount : CloudSyncService.getOutboxQueue().length
      );
    };
    const handleOutboxDiscarded = (ev: Event) => {
      const details = (ev as CustomEvent)?.detail?.details;
      if (Array.isArray(details) && details.length > 0) {
        toast.warning(
          `Se limpiaron ${details.length} pendiente(s) rechazado(s) por la nube (ej. ${details[0].ref}: ${details[0].reason}).`
        );
      }
    };
    window.addEventListener('wjg:outbox-updated', handleOutboxUpdated);
    window.addEventListener('wjg:outbox-discarded', handleOutboxDiscarded);
    return () => {
      window.removeEventListener('wjg:outbox-updated', handleOutboxUpdated);
      window.removeEventListener('wjg:outbox-discarded', handleOutboxDiscarded);
    };
  }, []);

  // Cargar datos iniciales y sincronizar bidireccionalmente con Supabase SOLO cuando el operador está autenticado
  useEffect(() => {
    if (!canLoadStaffData) return;

    // 1. Carga local inmediata para rapidez y soporte offline
    setResinas(StorageService.getResinas());
    setFilamentos(StorageService.getFilamentos());
    setProduccionesInternas(StorageService.getProduccionesInternas());
    setInsumos(StorageService.getInsumos());
    setMaquinas(StorageService.getMaquinas());
    setPersonal(StorageService.getPersonal());
    setClientes(StorageService.getClientes());
    setProveedores(StorageService.getProveedores());
    setConfig(StorageService.getConfig());
    setTarifarioCategorias(StorageService.getTarifarioCategorias());
    setTarifasTamanos(StorageService.getTarifasTamanos());
    setProductosStock(StorageService.getProductosStock());
    setCotizaciones(StorageService.getCotizaciones());
    setOrdenes(StorageService.getOrdenes());
    setCuentas(StorageService.getCuentas());
    setVentasExpress(StorageService.getVentasExpress());
    setTareas(StorageService.getTareas());
    setSolicitudesInsumos(StorageService.getSolicitudesInsumos());
    setConsumosReales(StorageService.getConsumosReales());
    setCalendarEvents(StorageService.getCalendarEvents());
    setPlantillasMensajes(StorageService.getPlantillasMensajes());

    if (!CloudSyncService.isAvailable()) {
      setCloudSyncStatus('offline');
      return;
    }

    setCloudSyncStatus('syncing');

    // 2. Traer datos frescos de Supabase en segundo plano como Fuente Única de la Verdad (Single Source of Truth)
    const syncCloudData = async () => {
      if (isSyncingCloudRef.current) return;
      isSyncingCloudRef.current = true;
      try {
        // Primero vaciar cualquier mutación pendiente en outbox local antes de descargar
        const preFlush = await CloudSyncService.flushOutboxQueue();
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
        if (preFlush.synced > 0) {
          toast.success(`☁️ ${preFlush.synced} registro(s) pendiente(s) de este dispositivo sincronizados con la nube.`);
        }

        const [
          cloudCots,
          cloudClis,
          cloudOTs,
          cloudVentas,
          cloudTareas,
          cloudSolicitudes,
          cloudStock,
          cloudPayments,
          cloudMaquinas,
          cloudInsumos,
          cloudResinas,
          cloudFilamentos,
          cloudProducciones,
          cloudConfig,
          cloudPersonal,
          cloudProveedores,
          cloudTarifarioCategorias,
          cloudTarifasTamanos,
          cloudConsumosReales,
          cloudHerramientas,
          cloudCalendarEvents,
          cloudPlantillas,
          cloudCupones,
          gcalStatus
        ] = await Promise.all([
          CloudSyncService.fetchCotizaciones(),
          CloudSyncService.fetchClientes(),
          CloudSyncService.fetchOrdenes(),
          CloudSyncService.fetchVentasExpress(),
          CloudSyncService.fetchTareasEquipo(),
          CloudSyncService.fetchSolicitudesInsumos(),
          CloudSyncService.fetchProductosStock(),
          CloudSyncService.fetchPayments(),
          CloudSyncService.fetchMaquinas(),
          CloudSyncService.fetchInsumos(),
          CloudSyncService.fetchResinas(),
          CloudSyncService.fetchFilamentos(),
          CloudSyncService.fetchProduccionInterna(),
          CloudSyncService.fetchConfiguracion(),
          CloudSyncService.fetchTarifasPersonal(),
          CloudSyncService.fetchProveedores(),
          CloudSyncService.fetchTarifarioCategorias(),
          CloudSyncService.fetchTarifasTamanos(),
          CloudSyncService.fetchConsumosReales(),
          CloudSyncService.fetchHerramientas(),
          CloudSyncService.fetchCalendarEvents(),
          CloudSyncService.fetchPlantillasMensajes(),
          CloudSyncService.fetchCupones(),
          GoogleCalendarService.getStatus()
        ]);
        // Derivar cuentas de cobro desde ordenes_trabajo sin duplicar consulta de red
        const cloudCCs = cloudOTs !== null ? CloudSyncService.mapOrdenesToCuentas(cloudOTs) : null;

        const pagosLedger = cloudPayments || [];
        const outbox = CloudSyncService.getOutboxQueue();
        const pendingCotNums = new Set(outbox.filter(t => t.type === 'cotizacion').map(t => t.payload?.numero_cot).filter(Boolean));
        const pendingVentaIds = new Set(outbox.filter(t => t.type === 'venta_express').map(t => t.payload?.id).filter(Boolean));
        const pendingOTNums = new Set(outbox.filter(t => t.type === 'orden').map(t => t.payload?.numero_ot).filter(Boolean));

        if (cloudCots !== null) {
          const cloudCotNumsSet = new Set(cloudCots.map(c => c.numero_cot));
          const cotLocalesSinSubir = StorageService.getCotizaciones().filter(
            c => !isUuidStrict(c.id) && !cloudCotNumsSet.has(c.numero_cot)
          );

          // Rescate automático silencioso de cotizaciones locales que fallaron al subir en versiones previas
          const porRescatar = cotLocalesSinSubir.filter(
            c => !rescuedLocalCotsRef.current.has(c.numero_cot) && !pendingCotNums.has(c.numero_cot)
          );
          if (porRescatar.length > 0) {
            porRescatar.forEach(c => rescuedLocalCotsRef.current.add(c.numero_cot));
            Promise.all(porRescatar.map(c => CloudSyncService.saveCotizacion(c, true)))
              .then(async results => {
                const subidas = results.filter(Boolean).length;
                if (subidas > 0) {
                  toast.success(`☁️ ${subidas} cotización(es) rescatada(s) desde este dispositivo y subida(s) a Supabase.`);
                  const reloaded = await CloudSyncService.fetchCotizaciones();
                  if (reloaded !== null) {
                    setCotizaciones(reloaded);
                    StorageService.saveCotizaciones(reloaded);
                  }
                }
              })
              .catch(() => {});
          }

          setCotizaciones(prev => {
            const mergedList = mergeRemoteWithLocalEntities<Cotizacion>({
              fresh: cloudCots,
              prev,
              getKeys: c => [c.numero_cot, c.id],
              isInOutbox: c =>
                pendingCotNums.has(c.numero_cot) ||
                (!isUuidStrict(c.id) && !cloudCotNumsSet.has(c.numero_cot)),
              getRecentLocal: c =>
                StorageService.getRecentMutation<Cotizacion>('cotizacion', c.numero_cot) ||
                StorageService.getRecentMutation<Cotizacion>('cotizacion', c.id),
              sortFn: (a, b) => b.numero_cot.localeCompare(a.numero_cot)
            });
            StorageService.saveCotizaciones(mergedList);
            return mergedList;
          });
        }

        if (cloudClis !== null) {
          setClientes(cloudClis);
          StorageService.saveClientes(cloudClis);
        }

        if (cloudOTs !== null) {
          // Respetar los valores guardados en ordenes_trabajo (y usar abonos_pagos solo si el registro no tiene datos de pago definidos)
          const reconciledOTs = cloudOTs.map(ot => {
            if (ot.abono !== undefined && ot.estado_pago !== undefined) {
              return ot;
            }
            const pagosDeOT = pagosLedger.filter(p =>
              (p.orden_trabajo_id && (p.orden_trabajo_id === ot.id || p.orden_trabajo_id === ot.numero_ot)) ||
              (ot.pos_venta_id && p.pos_venta_id === ot.pos_venta_id) ||
              (p.nota && (p.nota.includes(ot.numero_ot) || (ot.pos_venta_id && p.nota.includes(ot.pos_venta_id))))
            );
            const sumPagos = pagosDeOT.reduce((sum, p) => sum + (Number(p.monto) || 0), 0);
            const totalRef = ot.precio_cobrado || (ot.abono || 0) + (ot.saldo_pendiente || 0);

            if (sumPagos > 0 && totalRef > 0) {
              const abonoCalc = Math.min(totalRef, sumPagos);
              const nuevoSaldo = Math.max(0, totalRef - abonoCalc);
              return {
                ...ot,
                abono: abonoCalc,
                saldo_pendiente: nuevoSaldo,
                estado_pago: (nuevoSaldo <= 0 ? 'Pagado Total' : 'Abono Parcial') as EstadoPago
              };
            }
            return ot;
          });

          setOrdenes(prev => {
            const merged = mergeRemoteWithLocalEntities<OrdenTrabajo>({
              fresh: reconciledOTs,
              prev,
              getKeys: ot => [ot.numero_ot, ot.id],
              isInOutbox: ot => pendingOTNums.has(ot.numero_ot),
              getRecentLocal: ot =>
                StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.numero_ot) ||
                StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.id)
            });
            StorageService.saveOrdenes(merged);
            return merged;
          });
        }

        if (cloudVentas !== null) {
          // Respetar el abono/saldo guardado en ventas_express (nunca pisar correcciones de pago con historial viejo)
          const reconciledVentas = cloudVentas.map(v => {
            if (v.abono !== undefined && v.estado_pago !== undefined) {
              return v;
            }
            const pagosDeVenta = pagosLedger.filter(p =>
              (p.pos_venta_id && (p.pos_venta_id === v.id || p.pos_venta_id === v.numero_venta)) ||
              (v.ot_id && p.orden_trabajo_id === v.ot_id) ||
              (v.ot_numero && p.orden_trabajo_id === v.ot_numero) ||
              (p.nota && (p.nota.includes(v.numero_venta) || p.nota.includes(v.id)))
            );
            const sumPagos = pagosDeVenta.reduce((sum, p) => sum + (Number(p.monto) || 0), 0);

            if (sumPagos > 0 && v.total > 0) {
              const abonoCalc = Math.min(v.total, sumPagos);
              const nuevoSaldo = Math.max(0, v.total - abonoCalc);
              return {
                ...v,
                abono: abonoCalc,
                saldo_pendiente: nuevoSaldo,
                estado_pago: (nuevoSaldo <= 0 ? 'Pagado Total' : 'Abono Parcial') as any
              };
            }
            return v;
          });

          setVentasExpress(prev => {
            const merged = mergeRemoteWithLocalEntities<VentaExpress>({
              fresh: reconciledVentas,
              prev,
              getKeys: v => [v.id, v.numero_venta],
              isInOutbox: v => pendingVentaIds.has(v.id),
              getRecentLocal: v =>
                StorageService.getRecentMutation<VentaExpress>('venta', v.id) ||
                StorageService.getRecentMutation<VentaExpress>('venta', v.numero_venta)
            });
            StorageService.saveVentasExpress(merged);
            return merged;
          });
        }

        if (cloudCCs !== null) {
          const reconciledCCs = cloudCCs.map(cc => {
            if (cc.abono !== undefined && cc.estado_pago !== undefined) {
              return cc;
            }
            const pagosDeCC = pagosLedger.filter(p =>
              (p.cuenta_cobro_id && p.cuenta_cobro_id === cc.id) ||
              (cc.cotizacion_numero && p.nota && p.nota.includes(cc.cotizacion_numero)) ||
              (p.nota && p.nota.includes(cc.numero_cc))
            );
            const sumPagos = pagosDeCC.reduce((sum, p) => sum + (Number(p.monto) || 0), 0);

            if (sumPagos > 0 && cc.total > 0) {
              const abonoCalc = Math.min(cc.total, sumPagos);
              const nuevoSaldo = Math.max(0, cc.total - abonoCalc);
              return {
                ...cc,
                abono: abonoCalc,
                saldo_pendiente: nuevoSaldo,
                estado_pago: (nuevoSaldo <= 0 ? 'Pagado Total' : 'Abono Parcial') as EstadoPago
              };
            }
            return cc;
          });

          const pendingCCIds = new Set(outbox.filter(t => t.type === 'cuenta').map(t => t.payload?.id).filter(Boolean));
          setCuentas(prev => {
            const merged = mergeRemoteWithLocalEntities<CuentaCobro>({
              fresh: reconciledCCs,
              prev,
              getKeys: cc => [cc.id, cc.numero_cc],
              isInOutbox: cc => pendingCCIds.has(cc.id),
              getRecentLocal: cc =>
                StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.id) ||
                StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.numero_cc)
            });
            StorageService.saveCuentas(merged);
            return merged;
          });
        }

        if (cloudTareas !== null) {
          setTareas(cloudTareas);
          StorageService.saveTareas(cloudTareas);
        }

        if (cloudSolicitudes !== null) {
          setSolicitudesInsumos(cloudSolicitudes);
          StorageService.saveSolicitudesInsumos(cloudSolicitudes);
        }

        // Sincronización Canónica (SSOT): Supabase es la única fuente oficial de verdad
        if (cloudMaquinas !== null) {
          const localMaquinas = StorageService.getMaquinas();
          const localMap = new Map(localMaquinas.map(m => [m.id, m]));
          const mergedMaquinas = cloudMaquinas.map(serverM => {
            const localM = localMap.get(serverM.id);
            if ((!serverM.repuestos || serverM.repuestos.length === 0) && localM && Array.isArray(localM.repuestos) && localM.repuestos.length > 0) {
              return { ...serverM, repuestos: localM.repuestos };
            }
            return serverM;
          });
          setMaquinas(mergedMaquinas);
          StorageService.saveMaquinas(mergedMaquinas);
        }

        if (cloudInsumos !== null) {
          const localInsumos = StorageService.getInsumos();
          const localInsMap = new Map(localInsumos.map(i => [i.id, i]));
          const mergedInsumos = cloudInsumos.map(serverI => {
            const localI = localInsMap.get(serverI.id) || localInsumos.find(li => li.nombre.toLowerCase() === serverI.nombre.toLowerCase());
            return {
              ...serverI,
              stock_actual: serverI.stock_actual !== undefined ? serverI.stock_actual : (localI?.stock_actual ?? serverI.presentacion ?? 1),
              permite_fraccion: serverI.permite_fraccion !== undefined ? serverI.permite_fraccion : (localI?.permite_fraccion ?? true),
              unidad_medida: serverI.unidad_medida || localI?.unidad_medida
            };
          });
          setInsumos(mergedInsumos);
          StorageService.saveInsumos(mergedInsumos);
        }

        if (cloudResinas !== null) {
          setResinas(cloudResinas);
          StorageService.saveResinas(cloudResinas);
        }

        if (cloudFilamentos !== null) {
          setFilamentos(cloudFilamentos);
          StorageService.saveFilamentos(cloudFilamentos);
        }

        if (cloudProducciones !== null) {
          setProduccionesInternas(cloudProducciones);
          StorageService.saveProduccionesInternas(cloudProducciones);
        }

        // Sincronización de Configuración de Taller (Tarifa Eléctrica / Luz, Medios de Pago)
        if (cloudConfig !== null) {
          setConfig(cloudConfig);
          StorageService.saveConfig(cloudConfig);
          WhatsAppGatewayService.syncFromTallerConfig(cloudConfig);
        }

        // Sincronización de Tarifas de Personal
        if (cloudPersonal !== null && cloudPersonal.length > 0) {
          setPersonal(cloudPersonal);
          StorageService.savePersonal(cloudPersonal);
        }

        // Sincronización de Proveedores
        if (cloudProveedores !== null && cloudProveedores.length > 0) {
          setProveedores(cloudProveedores);
          StorageService.saveProveedores(cloudProveedores);
        }

        // Sincronización de Categorías y Tarifas de Tamaños / Kits
        if (cloudTarifarioCategorias !== null && cloudTarifarioCategorias.length > 0) {
          setTarifarioCategorias(cloudTarifarioCategorias);
          StorageService.saveTarifarioCategorias(cloudTarifarioCategorias);
        }

        if (cloudTarifasTamanos !== null && cloudTarifasTamanos.length > 0) {
          setTarifasTamanos(cloudTarifasTamanos);
          StorageService.saveTarifasTamanos(cloudTarifasTamanos);
        }

        if (cloudStock !== null) {
          setProductosStock(cloudStock);
          StorageService.saveProductosStock(cloudStock);
        }

        if (cloudConsumosReales !== null) {
          setConsumosReales(cloudConsumosReales);
          StorageService.saveConsumosReales(cloudConsumosReales);
        }

        if (cloudHerramientas !== null) {
          setHerramientas(cloudHerramientas);
          StorageService.saveHerramientas(cloudHerramientas);
        }

        if (cloudCalendarEvents !== null) {
          setCalendarEvents(cloudCalendarEvents);
          StorageService.saveCalendarEvents(cloudCalendarEvents);
        }

        if (cloudPlantillas !== null) {
          if (cloudPlantillas.length === 0) {
            const seeded = await CloudSyncService.savePlantillasMensajesBatch(DEFAULT_MESSAGE_TEMPLATES);
            const merged = mergeTemplatesWithDefaults(seeded || DEFAULT_MESSAGE_TEMPLATES);
            setPlantillasMensajes(merged);
            StorageService.savePlantillasMensajes(merged);
          } else {
            const merged = mergeTemplatesWithDefaults(cloudPlantillas);
            setPlantillasMensajes(merged);
            StorageService.savePlantillasMensajes(merged);
          }
        }

        if (cloudCupones !== null) {
          setCupones(cloudCupones);
          StorageService.saveCupones(cloudCupones);
        }

        if (gcalStatus) {
          setGoogleCalendarStatus(gcalStatus);
        }

        setCloudSyncStatus('connected');
        setLastSyncAt(
          new Date().toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          })
        );
      } catch (err) {
        console.warn('Error sincronizando con Supabase:', err);
        setCloudSyncStatus('offline');
      } finally {
        isSyncingCloudRef.current = false;
        lastFullSyncAtRef.current = Date.now();
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
      }
    };

    syncCloudDataRef.current = syncCloudData;

    // Saneamiento proactivo de memoria en localStorage para evitar errores de cuota en móviles
    StorageService.sanitizeLocalStorage();

    syncCloudData();

    // 3. Suscripción reactiva en tiempo real a cambios de taller entre todos los dispositivos (con ventana de gracia por entidad de 1.5s)
    const isEntityInGracePeriod = (entity: string = 'global') =>
      Date.now() - (lastEntityMutationRef.current[entity] || 0) < 1500;
    const isInMutationGracePeriod = () =>
      Date.now() - lastLocalMutationRef.current < 1500;

    const mergeCotizacionesConLocales = (freshCots: Cotizacion[]) => {
      const pendingCotNums = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'cotizacion')
          .map(t => t.payload?.numero_cot)
          .filter(Boolean)
      );
      setCotizaciones(prev => {
        const mergedList = mergeRemoteWithLocalEntities<Cotizacion>({
          fresh: freshCots,
          prev,
          getKeys: c => [c.numero_cot, c.id],
          isInOutbox: c => pendingCotNums.has(c.numero_cot),
          getRecentLocal: c =>
            StorageService.getRecentMutation<Cotizacion>('cotizacion', c.numero_cot) ||
            StorageService.getRecentMutation<Cotizacion>('cotizacion', c.id),
          sortFn: (a, b) => b.numero_cot.localeCompare(a.numero_cot)
        });
        StorageService.saveCotizaciones(mergedList);
        return mergedList;
      });
    };

    const mergeOrdenesConLocales = (freshOTs: OrdenTrabajo[]) => {
      const pendingOTNums = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'orden')
          .map(t => t.payload?.numero_ot)
          .filter(Boolean)
      );
      setOrdenes(prev => {
        const merged = mergeRemoteWithLocalEntities<OrdenTrabajo>({
          fresh: freshOTs,
          prev,
          getKeys: ot => [ot.numero_ot, ot.id],
          isInOutbox: ot => pendingOTNums.has(ot.numero_ot),
          getRecentLocal: ot =>
            StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.numero_ot) ||
            StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.id)
        });
        StorageService.saveOrdenes(merged);
        return merged;
      });
    };

    const mergeCuentasConLocales = (freshCCs: CuentaCobro[]) => {
      const pendingCCIds = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'cuenta')
          .map(t => t.payload?.id)
          .filter(Boolean)
      );
      setCuentas(prev => {
        const merged = mergeRemoteWithLocalEntities<CuentaCobro>({
          fresh: freshCCs,
          prev,
          getKeys: cc => [cc.id, cc.numero_cc],
          isInOutbox: cc => pendingCCIds.has(cc.id),
          getRecentLocal: cc =>
            StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.id) ||
            StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.numero_cc)
        });
        StorageService.saveCuentas(merged);
        return merged;
      });
    };

    const mergeVentasConLocales = (freshVentas: VentaExpress[]) => {
      const pendingVentaIds = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'venta_express')
          .map(t => t.payload?.id)
          .filter(Boolean)
      );
      setVentasExpress(prev => {
        const merged = mergeRemoteWithLocalEntities<VentaExpress>({
          fresh: freshVentas,
          prev,
          getKeys: v => [v.id, v.numero_venta],
          isInOutbox: v => pendingVentaIds.has(v.id),
          getRecentLocal: v =>
            StorageService.getRecentMutation<VentaExpress>('venta', v.id) ||
            StorageService.getRecentMutation<VentaExpress>('venta', v.numero_venta)
        });
        StorageService.saveVentasExpress(merged);
        return merged;
      });
    };

    const touchSyncTime = () => {
      setLastSyncAt(
        new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      );
    };

    const channel = CloudSyncService.subscribeRealtime(
      async () => {
        if (isEntityInGracePeriod('cotizacion')) return;
        const freshCots = await CloudSyncService.fetchCotizaciones();
        if (freshCots !== null) {
          mergeCotizacionesConLocales(freshCots);
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('orden')) return;
        const freshOTs = await CloudSyncService.fetchOrdenes();
        if (freshOTs !== null) {
          mergeOrdenesConLocales(freshOTs);
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('cuenta') && isEntityInGracePeriod('orden')) return;
        const freshOTs = await CloudSyncService.fetchOrdenes();
        if (freshOTs !== null) {
          mergeCuentasConLocales(CloudSyncService.mapOrdenesToCuentas(freshOTs));
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('venta_express')) return;
        const freshVentas = await CloudSyncService.fetchVentasExpress();
        if (freshVentas !== null) {
          mergeVentasConLocales(freshVentas);
          touchSyncTime();
        }
      },
      async () => {
        const freshTareas = await CloudSyncService.fetchTareasEquipo();
        if (freshTareas !== null) {
          setTareas(freshTareas);
          StorageService.saveTareas(freshTareas);
          touchSyncTime();
        }
      },
      async () => {
        const freshSols = await CloudSyncService.fetchSolicitudesInsumos();
        if (freshSols !== null) {
          setSolicitudesInsumos(freshSols);
          StorageService.saveSolicitudesInsumos(freshSols);
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('payment') && isEntityInGracePeriod('orden') && isEntityInGracePeriod('venta_express')) return;
        const [cots, ots, vts] = await Promise.all([
          CloudSyncService.fetchCotizaciones(),
          CloudSyncService.fetchOrdenes(),
          CloudSyncService.fetchVentasExpress()
        ]);
        if (cots) mergeCotizacionesConLocales(cots);
        if (ots) {
          mergeOrdenesConLocales(ots);
          mergeCuentasConLocales(CloudSyncService.mapOrdenesToCuentas(ots));
        }
        if (vts) mergeVentasConLocales(vts);
        touchSyncTime();
      },
      async () => {
        // Sincronización en tiempo real de productos_stock
        if (isEntityInGracePeriod('stock')) return;
        const freshStock = await CloudSyncService.fetchProductosStock();
        if (freshStock !== null) {
          setProductosStock(freshStock);
          StorageService.saveProductosStock(freshStock);
          touchSyncTime();
        }
      },
      async () => {
        // Sincronización en tiempo real de maquinas (ej. Bambulab P2S)
        const freshMaq = await CloudSyncService.fetchMaquinas();
        if (freshMaq !== null) {
          setMaquinas(freshMaq);
          StorageService.saveMaquinas(freshMaq);
          touchSyncTime();
        }
      },
      async () => {
        // Sincronización en tiempo real de todos los catálogos maestros e insumos entre colaboradores
        if (isEntityInGracePeriod('catalogo')) return;
        const [freshMaq, freshIns, freshRes, freshFil, freshProd, freshCfg, freshPer, freshProv, freshCatTar, freshTar] = await Promise.all([
          CloudSyncService.fetchMaquinas(),
          CloudSyncService.fetchInsumos(),
          CloudSyncService.fetchResinas(),
          CloudSyncService.fetchFilamentos(),
          CloudSyncService.fetchProduccionInterna(),
          CloudSyncService.fetchConfiguracion(),
          CloudSyncService.fetchTarifasPersonal(),
          CloudSyncService.fetchProveedores(),
          CloudSyncService.fetchTarifarioCategorias(),
          CloudSyncService.fetchTarifasTamanos()
        ]);
        if (freshMaq !== null) { setMaquinas(freshMaq); StorageService.saveMaquinas(freshMaq); }
        if (freshIns !== null) { setInsumos(freshIns); StorageService.saveInsumos(freshIns); }
        if (freshRes !== null) { setResinas(freshRes); StorageService.saveResinas(freshRes); }
        if (freshFil !== null) { setFilamentos(freshFil); StorageService.saveFilamentos(freshFil); }
        if (freshProd !== null) { setProduccionesInternas(freshProd); StorageService.saveProduccionesInternas(freshProd); }
        if (freshCfg !== null) { setConfig(freshCfg); StorageService.saveConfig(freshCfg); }
        if (freshPer !== null && freshPer.length > 0) { setPersonal(freshPer); StorageService.savePersonal(freshPer); }
        if (freshProv !== null) { setProveedores(freshProv); StorageService.saveProveedores(freshProv); }
        if (freshCatTar !== null && freshCatTar.length > 0) { setTarifarioCategorias(freshCatTar); StorageService.saveTarifarioCategorias(freshCatTar); }
        if (freshTar !== null && freshTar.length > 0) { setTarifasTamanos(freshTar); StorageService.saveTarifasTamanos(freshTar); }
        touchSyncTime();
      },
      async () => {
        if (isEntityInGracePeriod('cliente')) return;
        const freshClis = await CloudSyncService.fetchClientes();
        if (freshClis !== null) {
          setClientes(freshClis);
          StorageService.saveClientes(freshClis);
          touchSyncTime();
        }
      },
      undefined,
      async () => {
        if (isEntityInGracePeriod('consumo_real')) return;
        const freshConsumos = await CloudSyncService.fetchConsumosReales();
        if (freshConsumos !== null) {
          setConsumosReales(freshConsumos);
          StorageService.saveConsumosReales(freshConsumos);
          touchSyncTime();
        }
      },
      async () => {
        const freshHerramientas = await CloudSyncService.fetchHerramientas();
        if (freshHerramientas !== null) {
          setHerramientas(freshHerramientas);
          StorageService.saveHerramientas(freshHerramientas);
          touchSyncTime();
        }
      },
      async () => {
        const freshCalEvents = await CloudSyncService.fetchCalendarEvents();
        if (freshCalEvents !== null) {
          setCalendarEvents(freshCalEvents);
          StorageService.saveCalendarEvents(freshCalEvents);
          touchSyncTime();
        }
      },
      async () => {
        const freshPlantillas = await CloudSyncService.fetchPlantillasMensajes();
        if (freshPlantillas !== null) {
          const merged = mergeTemplatesWithDefaults(freshPlantillas);
          setPlantillasMensajes(merged);
          StorageService.savePlantillasMensajes(merged);
          touchSyncTime();
        }
      },
      {
        onStatusChange: (status) => {
          setRealtimeStatus(status);
        },
        onFinanceLedgerChange: () => {
          touchSyncTime();
        },
        onRemoteActivity: ({ entity, actor }) => {
          if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
          if (isEntityInGracePeriod(entity) || isEntityInGracePeriod('global')) return;
          const now = Date.now();
          const lastAt = lastActivityToastRef.current[entity] || 0;
          if (now - lastAt < 4000) return;
          const labels: Record<string, string> = {
            orden: 'Órdenes de Trabajo',
            cotizacion: 'Cotizaciones',
            venta_express: 'POS Express',
            payment: 'Pagos / Abonos',
            egreso: 'Egresos',
            insumo: 'Insumos',
            resina: 'Resinas',
            filamento: 'Filamentos',
            stock: 'Stock',
            bi_chart: 'Gráficas BI',
            consumo_real: 'Consumos Reales',
            tarea: 'Tareas',
            solicitud: 'Solicitudes S.O.S',
            cliente: 'Clientes',
          };
          const label = labels[entity];
          if (!label) return;
          lastActivityToastRef.current[entity] = now;
          toast.info(`🔄 ${actor || 'Equipo'} actualizó ${label}`);
        }
      }
    );

    // Sincronización Inmediata al Reconectar a Internet: vacía la cola outbox y actualiza la UI
    const unbindReconnection = CloudSyncService.initReconnectionListener(async () => {
      await syncCloudData();
    });

    const handleOutboxFlushed = () => {
      syncCloudData();
    };
    window.addEventListener('wjg:outbox-flushed', handleOutboxFlushed);

    const handlePersonalUpdated = async () => {
      try {
        const freshPer = await CloudSyncService.fetchTarifasPersonal();
        if (freshPer && freshPer.length > 0) {
          setPersonal(freshPer);
          StorageService.savePersonal(freshPer);
          recalcularCotizacionesNoAceptadas(resinas, filamentos, insumos, maquinas, freshPer, config);
          return;
        }
        // Fallback local offline
        const cachedRaw = localStorage.getItem('wjg_usuarios_taller_cache');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const localPer: Personal[] = parsed
              .filter((u: any) => u.activo !== false)
              .map((u: any) => ({
                id: u.id,
                nombre: u.nombre,
                rol: u.rol || u.nombre || 'ADMIN_COBRANZAS',
                area_responsabilidad: u.area_responsabilidad,
                aplica_mano_obra: u.aplica_mano_obra !== undefined ? Boolean(u.aplica_mano_obra) : true,
                costo_hora: Number(u.costo_hora) > 0 ? Number(u.costo_hora) : 10000,
                costo_minuto: Number(u.costo_minuto) > 0 ? Number(u.costo_minuto) : 166.67
              }));
            setPersonal(localPer);
            StorageService.savePersonal(localPer);
            recalcularCotizacionesNoAceptadas(resinas, filamentos, insumos, maquinas, localPer, config);
          }
        }
      } catch {}
    };
    window.addEventListener('wjg:personal-updated', handlePersonalUpdated);

    const handleLedgerResyncEntities = async (e: Event) => {
      if (!(e as CustomEvent)?.detail?.resyncEntities) return;
      try {
        const [freshOTs, freshVentas, freshCots] = await Promise.all([
          CloudSyncService.fetchOrdenes(),
          CloudSyncService.fetchVentasExpress(),
          CloudSyncService.fetchCotizaciones(),
        ]);
        if (freshOTs !== null) {
          setOrdenes(freshOTs);
          StorageService.saveOrdenes(freshOTs);
        }
        if (freshVentas !== null) {
          setVentasExpress(freshVentas);
          StorageService.saveVentasExpress(freshVentas);
        }
        if (freshCots !== null) {
          setCotizaciones(freshCots);
          StorageService.saveCotizaciones(freshCots);
        }
      } catch (_) {}
    };
    window.addEventListener('wjg:ledger-updated', handleLedgerResyncEntities);

    // Detección de visibilidad y foco: sincronizar datos al regresar a la app si han pasado al menos 15s desde el último sync completo
    const handleVisibilityOrFocus = () => {
      if (Date.now() - lastLocalMutationRef.current < 5000) return;
      if (Date.now() - lastFullSyncAtRef.current < 15000) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && CloudSyncService.isAvailable()) {
        syncCloudData();
      }
    };
    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    // Respaldo periódico conservador: cada 60s cuando Realtime está LIVE, o cada 30s cuando está reconectando
    let pollingTick = 0;
    const pollingIntervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (isInMutationGracePeriod()) return;
      pollingTick += 1;
      const shouldPoll = realtimeStatusRef.current !== 'live' || pollingTick % 2 === 0;
      if (shouldPoll && CloudSyncService.isAvailable()) {
        syncCloudData();
      }
    }, 30000);

    return () => {
      clearInterval(pollingIntervalId);
      if (channel) channel.unsubscribe();
      unbindReconnection();
      window.removeEventListener('wjg:outbox-flushed', handleOutboxFlushed);
      window.removeEventListener('wjg:personal-updated', handlePersonalUpdated);
      window.removeEventListener('wjg:ledger-updated', handleLedgerResyncEntities);
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [canLoadStaffData]);

  // Helper para persistir de inmediato cualquier edición de pieza dentro de una cotización activa (en cualquier estado)
  const sincronizarPiezasEnCotizacionActiva = (nuevasPiezas: PiezaCotizada[]) => {
    if (!editingCotizacion) return;
    markLocalMutation();

    const subtotal = nuevasPiezas.reduce((sum, it) => sum + it.precio_total, 0);
    const descuentoMonto = editingCotizacion.descuento_porcentaje
      ? Math.round(subtotal * (editingCotizacion.descuento_porcentaje / 100))
      : (editingCotizacion.descuento_monto || 0);
    const subtotalConDescuento = Math.max(0, subtotal - descuentoMonto);
    const ivaMonto = editingCotizacion.iva_porcentaje
      ? Math.round(subtotalConDescuento * (editingCotizacion.iva_porcentaje / 100))
      : 0;
    const nuevoTotal = Math.ceil((subtotalConDescuento + ivaMonto) / 100) * 100;
    const abonoActual = editingCotizacion.abono || 0;
    const nuevoSaldo = Math.max(0, nuevoTotal - abonoActual);

    const cotActualizada: Cotizacion = {
      ...editingCotizacion,
      items: nuevasPiezas,
      subtotal,
      descuento_monto: descuentoMonto,
      iva_monto: ivaMonto,
      total: nuevoTotal,
      saldo_pendiente: nuevoSaldo
    };

    setEditingCotizacion(cotActualizada);
    setCotizaciones(prev => {
      const updated = prev.map(c => c.id === cotActualizada.id ? cotActualizada : c);
      StorageService.saveCotizaciones(updated);
      return updated;
    });
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
    CloudSyncService.saveCotizacion(cotActualizada).then(() => markLocalMutation());
  };

  // Recalcular automáticamente las cotizaciones NO aceptadas cuando cambian tarifas/costos de insumos o materiales
  const recalcularCotizacionesNoAceptadas = (
    nextResinas: Resina[],
    nextFilamentos: Filamento[],
    nextInsumos: Insumo[],
    nextMaquinas: Maquina[],
    nextPersonal: Personal[],
    nextConfig: ConfiguracionTaller
  ) => {
    let cotizacionesRecalculadasCount = 0;

    const recalcularListaPiezas = (piezas: PiezaCotizada[]): { nuevas: PiezaCotizada[]; huboCambio: boolean } => {
      let huboCambio = false;
      const nuevas = piezas.map(it => {
        const esFDM = it.tecnologia === 'FDM_FILAMENTO' || !!it.filamento_id;
        const resina = (nextResinas || []).find(r => r.id === it.resina_id || r.tipo.toLowerCase() === it.resina_nombre?.toLowerCase()) || (nextResinas || [])[0];
        const filamento = (nextFilamentos || []).find(f => f.id === it.filamento_id || `${f.marca} ${f.tipo} ${f.color}`.toLowerCase() === (it.filamento_nombre || '').toLowerCase()) || (nextFilamentos || [])[0];
        const impresora = (nextMaquinas || []).find(m => m.id === it.maquina_id || m.nombre.toLowerCase() === it.maquina_nombre?.toLowerCase()) || (nextMaquinas || [])[0];

        if (!impresora || (!esFDM && !resina) || (esFDM && !filamento && !resina)) return it;

        const pinturas = (it.lista_pinturas || []).map(p => {
          const ins = (nextInsumos || []).find(i => (p.insumo_id && i.id === p.insumo_id) || i.nombre.toLowerCase() === p.nombre.toLowerCase()) || {
            id: p.insumo_id || 'ins-p', nombre: p.nombre, costo_unitario: p.cantidad_ml > 0 ? p.costo / p.cantidad_ml : 0, categoria: 'Pintura'
          };
          return { insumo: ins as any, cantidad_ml: p.cantidad_ml };
        });

        const accesorios = (it.lista_accesorios || []).map(a => {
          const ins = (nextInsumos || []).find(i => (a.insumo_id && i.id === a.insumo_id) || i.nombre.toLowerCase() === a.nombre.toLowerCase()) || {
            id: a.insumo_id || 'ins-a', nombre: a.nombre, costo_unitario: a.cantidad > 0 ? a.costo / a.cantidad : 0, categoria: 'Accesorio'
          };
          return {
            insumo: ins as any,
            cantidad: a.cantidad,
            modo_consumo: a.modo_consumo || 'unidad',
            valor_entrada: a.valor_entrada ?? (a.modo_consumo === 'porcentaje' ? Math.round(a.cantidad * 10000) / 100 : a.cantidad)
          };
        });

        const empaques = (it.lista_empaques || []).map(e => {
          const ins = (nextInsumos || []).find(i => (e.insumo_id && i.id === e.insumo_id) || i.nombre.toLowerCase() === e.nombre.toLowerCase()) || {
            id: e.insumo_id || 'ins-e', nombre: e.nombre, costo_unitario: e.cantidad > 0 ? e.costo / e.cantidad : 0, categoria: 'Empaque'
          };
          return { insumo: ins as any, cantidad: e.cantidad };
        });

        const estacionCurado = it.curado_maquina_id ? (nextMaquinas || []).find(m => m.id === it.curado_maquina_id) : undefined;
        const maquinaPintura = it.compresor_maquina_id ? (nextMaquinas || []).find(m => m.id === it.compresor_maquina_id) : undefined;

        const inputRecalc: ParametrosPiezaInput = {
          nombre_item: it.nombre_item,
          cantidad: it.cantidad,
          alto_mm: it.alto_mm,
          ancho_mm: it.ancho_mm,
          profundidad_mm: it.profundidad_mm,
          tecnologia: esFDM ? 'FDM_FILAMENTO' : 'SLA_RESINA',
          resina,
          filamentoSeleccionado: filamento,
          materialFilamento: it.material_filamento || filamento?.tipo,
          pesoFilamentoG: it.peso_filamento_g ?? it.peso_estimado_g,
          costoRolloKg: filamento ? Math.round(filamento.costo_gramo * 1000) : it.costo_filamento_kg,
          tiempoFDMMin: it.tiempo_impresion_min,
          impresora,
          tiempoImpresionManualMin: it.tiempo_impresion_min,
          tiempoImpresionModo: it.tiempo_impresion_modo || 'manual',
          modoCalculoResina: it.modo_calculo_resina,
          pesoResinaManualG: it.gramos_resina_manual,
          mermaPorcentajeResina: it.merma_porcentaje,
          mermaPorcentajeFdm: it.merma_porcentaje,
          tipoEstructura: it.tipo_estructura,
          porcentajeRelleno: it.porcentaje_relleno,
          requiereCurado: it.requiere_curado ?? ((it.costo_curado || 0) > 0),
          estacionCurado,
          tiempoCuradoMin: it.tiempo_curado_min || 10,
          tiempoCuradoPersonalizado: it.tiempo_curado_personalizado,
          requiereCompresorPintura: it.requiere_compresor_pintura,
          maquinaPintura,
          tiempoCompresorMin: it.tiempo_compresor_min,
          tiempoCompresorSincronizado: it.tiempo_compresor_sincronizado,
          tiempoDesarrolloMin: it.tiempo_desarrollo_min || 0,
          tiempoArmadoMin: it.tiempo_armado_min || 0,
          tiempoPinturaMin: it.tiempo_pintura_min || 0,
          operadorPinturaId: it.operador_pintura_id,
          operadorArmadoId: it.operador_armado_id,
          operadorDisenoId: it.operador_diseno_id,
          costoModeloComprado: it.costo_modelo_comprado || 0,
          margenGanancia: it.margen_ganancia || 0.40,
          precioUnitarioManual: it.precio_fijado_tarifa ? it.precio_unitario : undefined,
          precioFijadoTarifa: it.precio_fijado_tarifa,
          tarifaTamanoAplicada: it.tarifa_tamano_aplicada,
          aplicaDescuentoVolumen: it.aplica_descuento_volumen,
          descuentoVolumenPorcentaje: it.descuento_volumen_porcentaje,
          modoMargen: it.modo_margen || nextConfig.modo_margen_default || 'margen_bruto',
          tipoObjetivoPrecio: it.tipo_objetivo_precio,
          gananciaDeseadaCop: it.ganancia_deseada_cop,
          prorratearArchivo3D: it.prorratear_archivo_3d,
          prorratearDiseno3D: it.prorratear_diseno_3d,
          tasaFalloPct: it.tasa_fallo_pct ?? 0,
          nivelComplejidad: it.nivel_complejidad,
          comisionPasarelaPct: it.comision_pasarela_pct ?? 0,
          costoEnvio: it.costo_envio ?? 0,
          amsActivo: it.ams_activo,
          amsColores: it.ams_colores,
          amsPurgaPct: it.ams_purga_pct,
          amsPurgaGramosManual: it.ams_purga_gramos,
          consumiblesSlaPorImpresion: it.costo_consumibles_sla_extra ?? 0,
          accesorios,
          pinturas,
          empaques,
          enlacesCompra: it.enlaces_compra,
          imagen_url: it.imagen_url,
          datosPendientes: it.datos_pendientes,
          maquinasAdicionales: (it.maquinas_involucradas || [])
            .filter(m => m.proceso !== 'Impresión 3D' && m.proceso !== 'Impresión 3D FDM' && m.proceso !== 'Lavado y Curado UV' && !m.proceso.toLowerCase().includes('compresor'))
            .map(m => {
              const maqActual = (nextMaquinas || []).find(maq => maq.id === m.maquina_id || maq.nombre.toLowerCase() === m.maquina_nombre.toLowerCase()) || {
                id: m.maquina_id, nombre: m.maquina_nombre, tipo: m.tipo, consumo_kwh: 0.1, costo_minuto: m.costo_minuto
              };
              return {
                maquina: maqActual as any,
                proceso: m.proceso,
                tiempo_min: m.tiempo_min,
                mostrar_en_cliente: m.mostrar_en_cliente
              };
            })
        };

        const piezaNueva = calcularCotizacionIntegral(inputRecalc, nextPersonal || [], nextConfig);
        if (
          piezaNueva.precio_total !== it.precio_total ||
          piezaNueva.costo_base_produccion !== it.costo_base_produccion ||
          piezaNueva.costo_insumos !== it.costo_insumos
        ) {
          huboCambio = true;
        }
        return {
          ...piezaNueva,
          id: it.id
        };
      });
      return { nuevas, huboCambio };
    };

    const nuevasCotizaciones = cotizaciones.map(cot => {
      const estadoLower = (cot.estado || '').toLowerCase();
      const esAceptada = estadoLower.includes('acept') || estadoLower.includes('aprob') || estadoLower.includes('factur');
      if (esAceptada || !cot.items || cot.items.length === 0) {
        return cot; // Las cotizaciones aceptadas continúan igual con su precio pactado
      }

      const { nuevas, huboCambio } = recalcularListaPiezas(cot.items);
      if (!huboCambio) return cot;

      const subtotal = nuevas.reduce((sum, it) => sum + it.precio_total, 0);
      const descuentoMonto = cot.descuento_porcentaje
        ? Math.round(subtotal * (cot.descuento_porcentaje / 100))
        : (cot.descuento_monto || 0);
      const subtotalConDescuento = Math.max(0, subtotal - descuentoMonto);
      const ivaMonto = cot.iva_porcentaje
        ? Math.round(subtotalConDescuento * (cot.iva_porcentaje / 100))
        : 0;
      const nuevoTotal = Math.ceil((subtotalConDescuento + ivaMonto) / 100) * 100;
      const nuevoSaldo = Math.max(0, nuevoTotal - (cot.abono || 0));
      const costoTotalTaller = Math.round(
        nuevas.reduce((s, it) => s + (it.costo_base_produccion || 0) * (it.cantidad || 1), 0)
      );
      const comisionTotal = nuevas.reduce(
        (s, it) => s + (it.costo_comision_pasarela || 0) * (it.cantidad || 1),
        0
      );
      const utilidadNeta = Math.round(subtotalConDescuento - costoTotalTaller - comisionTotal);

      cotizacionesRecalculadasCount++;
      const cotRecalculada: Cotizacion = {
        ...cot,
        items: nuevas,
        subtotal,
        descuento_monto: descuentoMonto,
        iva_monto: ivaMonto,
        total: nuevoTotal,
        saldo_pendiente: nuevoSaldo,
        costo_total_taller: costoTotalTaller,
        utilidad_neta_estimada: utilidadNeta
      };
      CloudSyncService.saveCotizacion(cotRecalculada);
      return cotRecalculada;
    });

    if (cotizacionesRecalculadasCount > 0) {
      setCotizaciones(nuevasCotizaciones);
      StorageService.saveCotizaciones(nuevasCotizaciones);
      toast.info(`🔄 Se recalcularon automáticamente ${cotizacionesRecalculadasCount} cotización(es) pendiente(s) con las nuevas tarifas. Las aprobadas permanecen intactas.`);
    }

    if (draftPieces.length > 0) {
      const { nuevas } = recalcularListaPiezas(draftPieces);
      setDraftPieces(nuevas);
    }
  };

  // Alternar modo de cobro (Margen Bruto ⇄ Markup) en una cotización desde la lista
  const handleToggleModoMargenCotizacion = (cot: Cotizacion, nuevoModo: ModoMargen) => {
    markLocalMutation();
    const itemsActualizados = (cot.items || []).map(it => recalcularPiezaPorModoMargen(it, nuevoModo));
    const totales = calcularTotalesCotizacion(
      itemsActualizados,
      cot.descuento_porcentaje || 0,
      cot.iva_porcentaje || 0
    );
    const costoTotalTaller = Math.round(
      itemsActualizados.reduce((s, it) => s + (it.costo_base_produccion || 0) * (it.cantidad || 1), 0)
    );
    const comisionTotal = itemsActualizados.reduce(
      (s, it) => s + (it.costo_comision_pasarela || 0) * (it.cantidad || 1),
      0
    );
    const utilidadNeta = Math.round(totales.subtotalConDescuento - costoTotalTaller - comisionTotal);
    const cotActualizada: Cotizacion = {
      ...cot,
      items: itemsActualizados,
      subtotal: totales.subtotal,
      descuento_monto: totales.descuentoMonto,
      iva_monto: totales.ivaMonto,
      total: totales.total,
      saldo_pendiente: Math.max(0, totales.total - (cot.abono || 0)),
      modo_margen: nuevoModo,
      costo_total_taller: costoTotalTaller,
      utilidad_neta_estimada: utilidadNeta
    };
    const nextCots = cotizaciones.map(c => (c.id === cot.id ? cotActualizada : c));
    setCotizaciones(nextCots);
    StorageService.saveCotizaciones(nextCots);
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
    CloudSyncService.saveCotizacion(cotActualizada).then(() => markLocalMutation());
    toast.info(
      nuevoModo === 'margen_bruto'
        ? `Cotización #${cot.numero_cot} cambiada a Margen Bruto ($${totales.total.toLocaleString('es-CO')})`
        : `Cotización #${cot.numero_cot} cambiada a Markup ($${totales.total.toLocaleString('es-CO')})`
    );
  };

  // Handlers para Piezas en Borrador / Cotización en Edición
  const programarSincronizacionPiezas = (next: PiezaCotizada[]) => {
    queueMicrotask(() => {
      if (editingCotizacion) {
        sincronizarPiezasEnCotizacionActiva(next);
      } else {
        StorageService.saveDraftPieces(next);
      }
    });
  };

  const handleAgregarPieza = (pieza: PiezaCotizada) => {
    setDraftPieces(prev => {
      const exists = prev.some(p => p.id === pieza.id);
      const next = exists
        ? prev.map(p => p.id === pieza.id ? pieza : p)
        : [...prev, pieza];
      programarSincronizacionPiezas(next);
      return next;
    });
    setPieceToEditInCalculator(null);
  };

  const handleLoadPieceToCalculator = (pieza: PiezaCotizada) => {
    setActiveTab('cotizador');
    setPieceToEditInCalculator(pieza);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.info(`Cargando "${pieza.nombre_item}" en el calculador principal...`);
  };

  const handleRemoveDraftPiece = (id: string) => {
    setDraftPieces(prev => {
      const next = prev.filter(p => p.id !== id);
      programarSincronizacionPiezas(next);
      return next;
    });
    if (pieceToEditInCalculator?.id === id) {
      setPieceToEditInCalculator(null);
    }
  };

  const handleUpdateDraftPiece = (updatedPiece: PiezaCotizada) => {
    setDraftPieces(prev => {
      const next = prev.map(p => p.id === updatedPiece.id ? updatedPiece : p);
      programarSincronizacionPiezas(next);
      return next;
    });
  };

  const handleUpdateDraftPieceQuantity = (id: string, newCantidad: number) => {
    if (newCantidad < 1) return;
    setDraftPieces(prev => {
      const next = prev.map(p => {
        if (p.id === id) {
          let precioUnitario = p.precio_unitario;
          let precioOriginal = p.precio_unitario_original || p.precio_unitario;
          let descVolumenPct = p.descuento_volumen_porcentaje || 0;
          let descVolumenMonto = p.descuento_volumen_monto || 0;

          // Si la pieza tiene activado el descuento por volumen (o por defecto activo)
          if (p.aplica_descuento_volumen !== false) {
            descVolumenPct = calcularDescuentoVolumenSugerido(newCantidad);
            descVolumenMonto = Math.round(precioOriginal * (descVolumenPct / 100));
            precioUnitario = precioOriginal - descVolumenMonto;
          }

          const precio_total = Math.ceil((precioUnitario * newCantidad) / 100) * 100;
          return {
            ...p,
            cantidad: newCantidad,
            precio_unitario: precioUnitario,
            precio_unitario_original: precioOriginal,
            descuento_volumen_porcentaje: descVolumenPct,
            descuento_volumen_monto: descVolumenMonto,
            precio_total
          };
        }
        return p;
      });
      programarSincronizacionPiezas(next);
      return next;
    });
  };

  const handleUpdateDraftPieceImage = (id: string, imagenUrl: string) => {
    setDraftPieces(prev => {
      const next = prev.map(p => p.id === id ? { ...p, imagen_url: imagenUrl } : p);
      programarSincronizacionPiezas(next);
      return next;
    });
  };

  const handleEditarCotizacion = (cot: Cotizacion) => {
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    setEditingCotizacion(cot);
    setDraftPieces([...cot.items]);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizador');
    requestScrollToPageTop('smooth');
  };

  const handleCancelarEdicion = () => {
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    setEditingCotizacion(null);
    setDraftPieces([]);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizaciones');
  };

  const handleNuevaCotizacion = () => {
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    setEditingCotizacion(null);
    setDraftPieces([]);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizador');
    requestScrollToPageTop('smooth');
  };

  // Guardar Cotización (nueva o modificada con Reconciliación Transaccional de OTs, Cuentas y Ledger)
  const handleSaveCotizacion = async (cotizacionInput: Cotizacion) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const vendedorCanonico = normalizeOwnerName(cotizacionInput.vendedor) || normalizeOwnerName(activeOperator) || '';
    const creadorId = cotizacionInput.creado_por_id || resolveOwnerId(vendedorCanonico, usuariosTaller) || currentUser?.id;
    const cotizacion: Cotizacion = {
      ...cotizacionInput,
      vendedor: vendedorCanonico,
      creado_por_id: creadorId,
      ultima_actividad_at: nowIso
    };
    const prevCot = editingCotizacion && editingCotizacion.id === cotizacion.id
      ? editingCotizacion
      : cotizaciones.find(c => c.id === cotizacion.id || c.numero_cot === cotizacion.numero_cot);

    let updated: Cotizacion[];
    if (editingCotizacion && editingCotizacion.id === cotizacion.id) {
      if (editingCotizacion.total !== cotizacion.total) {
        toast.info(`Total de cotización recalculado de $${editingCotizacion.total.toLocaleString('es-CO')} a $${cotizacion.total.toLocaleString('es-CO')}. Saldos y notas contables actualizados.`);
      }
      updated = cotizaciones.map(c => c.id === cotizacion.id ? cotizacion : c);
    } else {
      updated = [cotizacion, ...cotizaciones.filter(c => c.id !== cotizacion.id && c.numero_cot !== cotizacion.numero_cot)];
    }
    setCotizaciones(updated);
    StorageService.saveCotizaciones(updated);
    StorageService.markEntityMutated('cotizacion', cotizacion.numero_cot, cotizacion);
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    StorageService.saveEditingCotizacion(null);
    setDraftPieces([]); // Limpiar borrador
    setEditingCotizacion(null);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizaciones');

    setSavingCloudLabel(`Guardando ${cotizacion.numero_cot}...`);
    try {
      // Sincronizar abono en abonos_pagos si cambió o es nuevo abono
      const nuevoAbonoCot = Number(cotizacion.abono) || 0;
      const prevAbonoCot = Number(prevCot?.abono) || 0;
      let ledgerOk = true;
      if (nuevoAbonoCot !== prevAbonoCot || (nuevoAbonoCot > 0 && !prevCot)) {
        const ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: cotizacion.id,
          numero_cot: cotizacion.numero_cot,
          nuevoAbonoTotal: nuevoAbonoCot,
          metodo_pago: cotizacion.metodo_pago || 'Bre-B',
          comprobante_url: cotizacion.comprobante_pago,
          nota: `Pago en Cotización ${cotizacion.numero_cot}: $${nuevoAbonoCot.toLocaleString('es-CO')} COP`
        });
        ledgerOk = ledgerRes.success;
      }

      // Sincronizar en la nube Supabase con notificación operativa
      const ok = await CloudSyncService.saveCotizacion(cotizacion);
      markLocalMutation('cotizacion');
      if (!ok || !ledgerOk) {
        toast.warning(`Cotización ${cotizacion.numero_cot} guardada localmente. Sincronización pendiente en la nube (usa "Reintentar").`);
      } else {
        StorageService.clearEntityMutation('cotizacion', cotizacion.numero_cot);
        StorageService.clearEntityMutation('cotizacion', cotizacion.id);
        toast.success(`Cotización ${cotizacion.numero_cot} guardada y sincronizada.`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }

    // Reconciliación Transaccional con Órdenes de Trabajo (OT) del Taller si la cotización ya tiene OTs
    const currentOrders = StorageService.getOrdenes();
    const otsAsociadas = currentOrders.filter(o =>
      o.cotizacion_id === cotizacion.id || o.cotizacion_numero === cotizacion.numero_cot
    );

    if (otsAsociadas.length > 0) {
      let maxConsecutive = StorageService.getNextOTConsecutive(currentOrders);
      const items = cotizacion.items || [];
      const itemNombresSet = new Set(items.map(it => it.nombre_item?.trim().toLowerCase()).filter(Boolean));

      // Eliminar OTs de piezas removidas de la cotización
      const otsAEliminar = otsAsociadas.filter(o =>
        o.item_nombre && !itemNombresSet.has(o.item_nombre.trim().toLowerCase())
      );
      let otsActualizadas = currentOrders.filter(o => !otsAEliminar.some(del => del.id === o.id));
      otsAEliminar.forEach(del => CloudSyncService.deleteOrdenTrabajo(del.id, del.numero_ot));

      const totalAbonoCot = Number(cotizacion.abono) || 0;
      let abonoRestanteOT = totalAbonoCot;

      items.forEach((item, idx) => {
        const indexExistente = otsActualizadas.findIndex(o =>
          (o.cotizacion_id === cotizacion.id || o.cotizacion_numero === cotizacion.numero_cot) &&
          o.item_nombre?.trim().toLowerCase() === item.nombre_item?.trim().toLowerCase()
        );

        const itemPrecio = item.precio_total || (items.length === 1 ? cotizacion.total : 0);
        let itemAbono = 0;
        if (items.length <= 1) {
          itemAbono = Math.min(itemPrecio, totalAbonoCot);
        } else if (cotizacion.total > 0) {
          if (idx === items.length - 1) {
            itemAbono = Math.min(itemPrecio, Math.max(0, abonoRestanteOT));
          } else {
            itemAbono = Math.min(itemPrecio, Math.round(totalAbonoCot * (itemPrecio / cotizacion.total)));
            abonoRestanteOT = Math.max(0, abonoRestanteOT - itemAbono);
          }
        }
        const itemSaldo = Math.max(0, itemPrecio - itemAbono);
        const itemEstadoPago: EstadoPago = itemSaldo <= 0 && itemPrecio > 0
          ? 'Pagado Total'
          : (isEstadoPagoFiado(cotizacion.estado_pago) ? 'Fiado / Crédito' : (itemAbono > 0 ? 'Abono Parcial' : 'Pendiente'));

        if (indexExistente !== -1) {
          // Actualizar OT existente con nuevos parámetros y montos recalculados
          const otActual = otsActualizadas[indexExistente];
          const otModificada: OrdenTrabajo = {
            ...otActual,
            cliente_nombre: cotizacion.cliente.nombre,
            cliente_telefono: cotizacion.cliente.telefono,
            cantidad: item.cantidad || 1,
            tiempo_impresion_min: item.tiempo_impresion_min || otActual.tiempo_impresion_min,
            tiempo_armado_min: item.tiempo_armado_min || otActual.tiempo_armado_min,
            tiempo_pintura_min: item.tiempo_pintura_min || otActual.tiempo_pintura_min,
            peso_estimado_g: item.peso_estimado_g || otActual.peso_estimado_g,
            detalles_tecnicos: item.descripcion_tecnica || otActual.detalles_tecnicos,
            lista_accesorios: item.lista_accesorios || otActual.lista_accesorios,
            lista_pinturas: item.lista_pinturas || otActual.lista_pinturas,
            lista_empaques: item.lista_empaques || otActual.lista_empaques,
            precio_cobrado: itemPrecio,
            abono: itemAbono,
            saldo_pendiente: itemSaldo,
            estado_pago: itemEstadoPago,
            metodo_pago: cotizacion.metodo_pago || otActual.metodo_pago,
            comprobante_pago: cotizacion.comprobante_pago || otActual.comprobante_pago,
            imagen_url: item.imagen_url || otActual.imagen_url,
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: vendedorCanonico || otActual.vendedor_responsable,
            vendedor_responsable_id: creadorId || otActual.vendedor_responsable_id,
            ultima_actividad_at: nowIso
          };
          otsActualizadas[indexExistente] = otModificada;
          CloudSyncService.saveOrdenTrabajo(otModificada);
        } else {
          // Nueva pieza agregada a la cotización: crear su OT
          maxConsecutive++;
          const numOT = `OT-${maxConsecutive.toString().padStart(4, '0')}`;
          const nuevaOT: OrdenTrabajo = {
            id: `ot-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
            numero_ot: numOT,
            cotizacion_id: cotizacion.id,
            cotizacion_numero: cotizacion.numero_cot,
            cliente_nombre: cotizacion.cliente.nombre,
            cliente_telefono: cotizacion.cliente.telefono,
            item_nombre: item.nombre_item,
            cantidad: item.cantidad || 1,
            estado: 'En Cola',
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: vendedorCanonico || undefined,
            vendedor_responsable_id: creadorId || undefined,
            ultima_actividad_at: nowIso,
            fecha_creacion: nowIso,
            tiempo_impresion_min: item.tiempo_impresion_min || 0,
            tiempo_armado_min: item.tiempo_armado_min || 0,
            tiempo_pintura_min: item.tiempo_pintura_min || 0,
            peso_estimado_g: item.peso_estimado_g || 0,
            resina_id: item.resina_id,
            inventario_descontado: false,
            resina_nombre: item.resina_nombre,
            maquina_nombre: item.maquina_nombre,
            lista_accesorios: item.lista_accesorios,
            lista_pinturas: item.lista_pinturas,
            lista_empaques: item.lista_empaques,
            detalles_tecnicos: item.descripcion_tecnica,
            imagen_url: item.imagen_url,
            precio_cobrado: itemPrecio,
            abono: itemAbono,
            saldo_pendiente: itemSaldo,
            estado_pago: itemEstadoPago,
            metodo_pago: cotizacion.metodo_pago,
            comprobante_pago: cotizacion.comprobante_pago
          };
          otsActualizadas = [nuevaOT, ...otsActualizadas];
          CloudSyncService.saveOrdenTrabajo(nuevaOT);
        }
      });

      setOrdenes(otsActualizadas);
      StorageService.saveOrdenes(otsActualizadas);
      toast.info(`Se sincronizaron las órdenes de trabajo asociadas en el taller`);
    }

    // Actualizar siempre la Cuenta de Cobro existente o crear una nueva si hay abono/pago registrado
    const ccExistente = cuentas.find(c =>
      c.cotizacion_id === cotizacion.id || c.cotizacion_numero === cotizacion.numero_cot
    );
    if (ccExistente) {
      const abonoCC = cotizacion.abono || 0;
      const saldoCC = cotizacion.saldo_pendiente ?? Math.max(0, cotizacion.total - abonoCC);
      const estadoPagoCC: EstadoPago = cotizacion.estado_pago || (saldoCC <= 0 && cotizacion.total > 0 ? 'Pagado Total' : abonoCC > 0 ? 'Abono Parcial' : 'Pendiente');
      const updatedCCs = cuentas.map(c =>
        c.id === ccExistente.id ? {
          ...c,
          cliente: cotizacion.cliente,
          items_resumen: cotizacion.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || c.items_resumen,
          total: cotizacion.total,
          abono: abonoCC,
          saldo_pendiente: saldoCC,
          estado_pago: estadoPagoCC,
          metodo_pago: cotizacion.metodo_pago || c.metodo_pago,
          comprobante_url: cotizacion.comprobante_pago || c.comprobante_url
        } : c
      );
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      const ccActualizada = updatedCCs.find(c => c.id === ccExistente.id);
      if (ccActualizada) CloudSyncService.saveCuentaCobro(ccActualizada);
    } else if (cotizacion.estado_pago && cotizacion.estado_pago !== 'Pendiente') {
      const nuevaCC: CuentaCobro = {
        id: `cc-${Date.now()}`,
        numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
        cotizacion_id: cotizacion.id,
        cotizacion_numero: cotizacion.numero_cot,
        cliente: cotizacion.cliente,
        fecha_emision: cotizacion.fecha || new Date().toISOString().slice(0, 10),
        items_resumen: cotizacion.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || 'Piezas 3D',
        total: cotizacion.total,
        abono: cotizacion.abono || 0,
        saldo_pendiente: cotizacion.saldo_pendiente ?? Math.max(0, cotizacion.total - (cotizacion.abono || 0)),
        estado_pago: cotizacion.estado_pago,
        metodo_pago: cotizacion.metodo_pago,
        comprobante_url: cotizacion.comprobante_pago
      };
      const updatedCCs = [nuevaCC, ...cuentas];
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      CloudSyncService.saveCuentaCobro(nuevaCC);
    }
    requestScrollToPageTop('smooth');
  };

  // Aprobar Cotización -> Dispara automáticamente Órdenes de Trabajo (OT) y registra pagos / cuentas de cobro
  const handleAprobarCotizacion = async (
    cot: Cotizacion,
    datosPago?: DatosPagoRegistro,
    redirigirTaller: boolean = true
  ) => {
    markLocalMutation();
    // 1. Obtener datos de pago (si no se pasan, tomar los de la cotización o 'Pendiente')
    const abonoFinal: number = datosPago?.abono !== undefined ? datosPago.abono : (cot.abono ?? 0);
    const saldoFinal: number = datosPago?.saldo_pendiente !== undefined ? datosPago.saldo_pendiente : (cot.saldo_pendiente ?? Math.max(0, cot.total - abonoFinal));
    let estadoPagoFinal: EstadoPago = datosPago?.estado_pago || cot.estado_pago || 'Pendiente';
    if (
      redirigirTaller &&
      saldoFinal > 0 &&
      requiresFiadoConversionBy50Rule({ total: cot.total, abono: abonoFinal, estadoPago: estadoPagoFinal })
    ) {
      estadoPagoFinal = 'Fiado / Crédito';
    }
    const metodoPagoFinal: string | undefined = datosPago?.metodo_pago || cot.metodo_pago;
    const referenciaFinal: string | undefined =
      datosPago?.referencia_pago !== undefined ? datosPago.referencia_pago : cot.referencia_pago;
    const comprobanteUrlFinal: string | undefined =
      datosPago?.comprobante_url === null
        ? undefined
        : (datosPago?.comprobante_url ?? cot.comprobante_url);
    const comprobanteFinal: string | undefined =
      referenciaFinal || datosPago?.comprobante_pago || comprobanteUrlFinal || cot.comprobante_pago;
    const estadoComercialFinal: EstadoCotizacion = resolveCotizacionEstadoTrasPago(
      cot.estado,
      cot.total,
      saldoFinal,
      true
    );

    // 2. Actualizar estado y pagos de la cotización
    const nowIso = new Date().toISOString();
    const vendedorCanonico = normalizeOwnerName(cot.vendedor) || normalizeOwnerName(activeOperator) || '';
    const vendedorId = cot.creado_por_id || resolveOwnerId(vendedorCanonico, usuariosTaller) || currentUser?.id;
    const cotActualizada: Cotizacion = {
      ...cot,
      vendedor: vendedorCanonico,
      creado_por_id: vendedorId,
      ultima_actividad_at: nowIso,
      estado: estadoComercialFinal,
      estado_pago: estadoPagoFinal,
      abono: abonoFinal,
      saldo_pendiente: saldoFinal,
      metodo_pago: metodoPagoFinal,
      referencia_pago: referenciaFinal,
      comprobante_url: comprobanteUrlFinal,
      comprobante_pago: comprobanteFinal
    };

    const updatedCots = cotizaciones.map(c =>
      c.id === cot.id ? cotActualizada : c
    );
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);

    // 3. Traer órdenes actuales frescas para calcular el consecutivo sin colisiones
    const currentOrders = StorageService.getOrdenes();
    let maxConsecutive = StorageService.getNextOTConsecutive(currentOrders);

    // 4. Generar OTs para piezas que no tengan OT aún en el taller
    const nuevasOTs: OrdenTrabajo[] = [];
    const items = cot.items || [];
    const totalItems = items.length;
    let abonoRestante = abonoFinal;

    items.forEach((item, index) => {
      // Verificar si ya existe una OT para esta pieza en esta cotización
      const yaExiste = currentOrders.some(o =>
        (o.cotizacion_id === cot.id || o.cotizacion_numero === cot.numero_cot) &&
        o.item_nombre?.trim().toLowerCase() === item.nombre_item?.trim().toLowerCase()
      );

      const itemPrecio = item.precio_total || (totalItems === 1 ? cot.total : 0);
      let itemAbono = 0;
      if (totalItems <= 1) {
        itemAbono = abonoFinal;
      } else if (cot.total > 0) {
        if (index === totalItems - 1) {
          itemAbono = Math.max(0, abonoRestante);
        } else {
          itemAbono = Math.min(itemPrecio, Math.round(abonoFinal * (itemPrecio / cot.total)));
          abonoRestante = Math.max(0, abonoRestante - itemAbono);
        }
      }
      const itemSaldo = Math.max(0, itemPrecio - itemAbono);
      const itemEstadoPago: EstadoPago = itemSaldo <= 0 && itemPrecio > 0
        ? 'Pagado Total'
        : (isEstadoPagoFiado(estadoPagoFinal) ? 'Fiado / Crédito' : (itemAbono > 0 ? 'Abono Parcial' : 'Pendiente'));

      if (!yaExiste) {
        maxConsecutive++;
        const numOT = `OT-${maxConsecutive.toString().padStart(4, '0')}`;

        nuevasOTs.push({
          id: `ot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          numero_ot: numOT,
          cotizacion_id: cot.id,
          cotizacion_numero: cot.numero_cot,
          cliente_nombre: cot.cliente.nombre,
          cliente_telefono: cot.cliente.telefono,
          item_nombre: item.nombre_item,
          cantidad: item.cantidad || 1,
          estado: 'En Cola',
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          vendedor_responsable: vendedorCanonico || undefined,
          vendedor_responsable_id: vendedorId || undefined,
          ultima_actividad_at: nowIso,
          fecha_creacion: nowIso,
          tiempo_impresion_min: item.tiempo_impresion_min || 0,
          tiempo_armado_min: item.tiempo_armado_min || 0,
          tiempo_pintura_min: item.tiempo_pintura_min || 0,
          peso_estimado_g: item.peso_estimado_g || (item.tecnologia === 'FDM_FILAMENTO' ? item.peso_filamento_g : 0) || 0,
          tecnologia: item.tecnologia || 'SLA_RESINA',
          resina_id: item.resina_id,
          filamento_id: item.filamento_id,
          filamento_nombre: item.filamento_nombre,
          inventario_descontado: false,
          resina_nombre: item.resina_nombre || (item.filamento_nombre ? item.filamento_nombre : ''),
          maquina_nombre: item.maquina_nombre,
          maquinas_involucradas: item.maquinas_involucradas,
          enlaces_compra: item.enlaces_compra,
          va_pintado: item.va_pintado,
          tiene_empaque: item.tiene_empaque,
          lista_accesorios: item.lista_accesorios,
          lista_pinturas: item.lista_pinturas,
          lista_empaques: item.lista_empaques,
          detalles_tecnicos: item.descripcion_tecnica,
          imagen_url: item.imagen_url,
          precio_cobrado: itemPrecio,
          estado_pago: itemEstadoPago,
          abono: itemAbono,
          saldo_pendiente: itemSaldo,
          metodo_pago: metodoPagoFinal,
          referencia_pago: referenciaFinal,
          comprobante_url: comprobanteUrlFinal,
          comprobante_pago: comprobanteFinal
        });
      }
    });

    // También actualizar OTs existentes asociadas con los datos de pago actualizados (sin saltar etapas de Taller)
    const existingMatching = currentOrders.filter(o => o.cotizacion_id === cot.id || o.cotizacion_numero === cot.numero_cot);
    const distributedApproveMap = distributeParentPaymentToOTs({
      parentTotal: cot.total,
      parentAbono: abonoFinal,
      parentSaldo: saldoFinal,
      parentEstadoPago: estadoPagoFinal,
      esFiado: isEstadoPagoFiado(estadoPagoFinal),
      metodoPago: metodoPagoFinal,
      referenciaPago: referenciaFinal,
      comprobanteUrl: datosPago?.comprobante_url === null ? null : comprobanteUrlFinal,
      comprobantePago: comprobanteFinal,
      linkedOTs: existingMatching,
      nowIso
    });

    let updatedOTs = currentOrders.map(o => {
      const dist = distributedApproveMap.get(o.id);
      if (dist) {
        return {
          ...dist,
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          vendedor_responsable: vendedorCanonico || o.vendedor_responsable,
          vendedor_responsable_id: vendedorId || o.vendedor_responsable_id,
          ultima_actividad_at: nowIso
        };
      }
      return o;
    });

    if (nuevasOTs.length > 0) {
      updatedOTs = [...nuevasOTs, ...updatedOTs];
    }
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
    updatedOTs
      .filter(o => o.cotizacion_id === cot.id || o.cotizacion_numero === cot.numero_cot)
      .forEach(ot => {
        StorageService.markEntityMutated('orden', ot.numero_ot, ot);
        CloudSyncService.saveOrdenTrabajo(ot);
      });

    // 5. Crear o Actualizar automáticamente la Cuenta de Cobro (CuentaCobro)
    const ccExistente = cuentas.find(c =>
      c.cotizacion_id === cot.id || c.cotizacion_numero === cot.numero_cot
    );

    let updatedCuentas = [...cuentas];
    if (ccExistente) {
      updatedCuentas = cuentas.map(c =>
        c.id === ccExistente.id ? {
          ...c,
          total: cot.total,
          abono: abonoFinal,
          saldo_pendiente: saldoFinal,
          estado_pago: estadoPagoFinal,
          metodo_pago: metodoPagoFinal || c.metodo_pago,
          referencia_pago: referenciaFinal !== undefined ? referenciaFinal : c.referencia_pago,
          comprobante_url: datosPago?.comprobante_url === null ? undefined : (comprobanteUrlFinal || c.comprobante_url)
        } : c
      );
      const ccActualizada = updatedCuentas.find(c => c.id === ccExistente.id);
      if (ccActualizada) {
        StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
        CloudSyncService.saveCuentaCobro(ccActualizada);
      }
    } else {
      const nuevaCC: CuentaCobro = {
        id: `cc-${Date.now()}`,
        numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
        cotizacion_id: cot.id,
        cotizacion_numero: cot.numero_cot,
        cliente: cot.cliente,
        fecha_emision: new Date().toISOString().slice(0, 10),
        items_resumen: cot.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || 'Piezas 3D',
        total: cot.total,
        abono: abonoFinal,
        saldo_pendiente: saldoFinal,
        estado_pago: estadoPagoFinal,
        metodo_pago: metodoPagoFinal,
        referencia_pago: referenciaFinal,
        comprobante_url: comprobanteUrlFinal
      };
      updatedCuentas = [nuevaCC, ...cuentas];
      StorageService.markEntityMutated('cuenta', nuevaCC.id, nuevaCC);
      CloudSyncService.saveCuentaCobro(nuevaCC);
    }
    setCuentas(updatedCuentas);
    StorageService.saveCuentas(updatedCuentas);

    // 6. Reconciliar pago en Ledger y sincronizar cotización aceptada en Supabase
    setSavingCloudLabel(`Aprobando ${cot.numero_cot}...`);
    try {
      let ledgerOk = true;
      if (abonoFinal !== (cot.abono || 0) || abonoFinal > 0 || Boolean(datosPago?.soporte_modificado)) {
        const ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: cot.id,
          numero_cot: cot.numero_cot,
          nuevoAbonoTotal: abonoFinal,
          metodo_pago: metodoPagoFinal || 'Bre-B',
          referencia_pago: referenciaFinal,
          comprobante_url: datosPago?.comprobante_url === null ? null : (comprobanteUrlFinal ?? null),
          actualizar_soporte: Boolean(datosPago?.soporte_modificado),
          cliente_id: cot.cliente?.id,
          cliente_nombre: cot.cliente?.nombre,
          origen_modulo: 'cotizacion',
          nota: `Pago en aprobación Cotización ${cot.numero_cot}: $${abonoFinal.toLocaleString('es-CO')} COP`
        });
        ledgerOk = ledgerRes.success;
      }
      const cotOk = await CloudSyncService.saveCotizacion(cotActualizada);
      markLocalMutation();
      if (!ledgerOk || !cotOk) {
        toast.warning(`Aprobación de ${cot.numero_cot} guardada localmente; pendiente de sincronizar (usa "Reintentar").`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }

    runAlertAutoCloseReconciliation({
      cotizaciones: updatedCots,
      ordenes: updatedOTs,
      cuentas: updatedCuentas
    });

    // 7. Redirigir a vista de taller si corresponde
    if (redirigirTaller) {
      setActiveTab('workflow');
    }
    requestScrollToPageTop('smooth');
  };

  const handleActualizarRevisionCotizacion = async (
    cotId: string,
    patch: { estado_revision: EstadoRevisionDocumento; revisado_por?: string; revisado_at?: string }
  ) => {
    markLocalMutation();
    let cotActualizada: Cotizacion | undefined;
    const updatedCots = cotizaciones.map(c => {
      if (c.id === cotId) {
        cotActualizada = { ...c, ...patch };
        return cotActualizada;
      }
      return c;
    });
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);
    if (cotActualizada) {
      StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
      await CloudSyncService.saveCotizacion(cotActualizada);
      markLocalMutation();
    }
  };

  // Actualizar solo el pago de una Cotización (reflejo inmediato en Facturada, Cobranzas y Libro)
  const handleActualizarPagoCotizacion = async (cotId: string, datosPago: DatosPagoRegistro) => {
    markLocalMutation();
    const targetCot = cotizaciones.find(c => c.id === cotId);
    if (!targetCot) return;

    const nowIso = new Date().toISOString();
    const referenciaFinal =
      datosPago.referencia_pago !== undefined ? datosPago.referencia_pago : targetCot.referencia_pago;
    const comprobanteUrlFinal =
      datosPago.comprobante_url === null
        ? undefined
        : (datosPago.comprobante_url ?? targetCot.comprobante_url);
    const comprobanteFinal =
      referenciaFinal || datosPago.comprobante_pago || comprobanteUrlFinal || targetCot.comprobante_pago;
    const nuevoEstadoComercial = resolveCotizacionEstadoTrasPago(
      targetCot.estado,
      targetCot.total,
      datosPago.saldo_pendiente,
      false
    );

    const cotActualizada: Cotizacion = {
      ...targetCot,
      ultima_actividad_at: nowIso,
      estado: nuevoEstadoComercial,
      estado_pago: datosPago.estado_pago,
      abono: datosPago.abono,
      saldo_pendiente: datosPago.saldo_pendiente,
      metodo_pago: datosPago.metodo_pago,
      referencia_pago: referenciaFinal,
      comprobante_url: comprobanteUrlFinal,
      comprobante_pago: comprobanteFinal
    };

    const updatedCots = cotizaciones.map(c => c.id === cotId ? cotActualizada : c);
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);

    // Actualizar OTs asociadas de forma armónica (sin saltar etapas de Taller) y sincronizar en nube
    const matchingCotOTs = ordenes.filter(
      o => !o.pos_venta_id && (o.cotizacion_id === targetCot.id || o.cotizacion_numero === targetCot.numero_cot)
    );
    const distributedCotMap = distributeParentPaymentToOTs({
      parentTotal: targetCot.total,
      parentAbono: datosPago.abono,
      parentSaldo: datosPago.saldo_pendiente,
      parentEstadoPago: datosPago.estado_pago,
      esFiado: isEstadoPagoFiado(datosPago.estado_pago),
      metodoPago: datosPago.metodo_pago,
      referenciaPago: referenciaFinal,
      comprobanteUrl: datosPago.comprobante_url === null ? null : comprobanteUrlFinal,
      comprobantePago: comprobanteFinal,
      linkedOTs: matchingCotOTs,
      nowIso
    });
    const otsModificadas: OrdenTrabajo[] = [];
    const updatedOTs = ordenes.map(o => {
      const otUpd = distributedCotMap.get(o.id);
      if (otUpd) {
        otsModificadas.push(otUpd);
        return otUpd;
      }
      return o;
    });
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    otsModificadas.forEach(ot => StorageService.markEntityMutated('orden', ot.numero_ot, ot));

    // Actualizar o crear Cuenta de Cobro
    const ccExistente = cuentas.find(c =>
      c.cotizacion_id === targetCot.id || c.cotizacion_numero === targetCot.numero_cot
    );
    if (ccExistente) {
      const updatedCCs = cuentas.map(c =>
        c.id === ccExistente.id ? {
          ...c,
          total: targetCot.total,
          abono: datosPago.abono,
          saldo_pendiente: datosPago.saldo_pendiente,
          estado_pago: datosPago.estado_pago,
          metodo_pago: datosPago.metodo_pago || c.metodo_pago,
          referencia_pago: referenciaFinal !== undefined ? referenciaFinal : c.referencia_pago,
          comprobante_url: datosPago.comprobante_url === null ? undefined : (comprobanteUrlFinal || c.comprobante_url)
        } : c
      );
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      const ccActualizada = updatedCCs.find(c => c.id === ccExistente.id);
      if (ccActualizada) {
        StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
        CloudSyncService.saveCuentaCobro(ccActualizada);
      }
    } else if (datosPago.estado_pago !== 'Pendiente') {
      const nuevaCC: CuentaCobro = {
        id: `cc-${Date.now()}`,
        numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
        cotizacion_id: targetCot.id,
        cotizacion_numero: targetCot.numero_cot,
        cliente: targetCot.cliente,
        fecha_emision: new Date().toISOString().slice(0, 10),
        items_resumen: targetCot.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || 'Piezas 3D',
        total: targetCot.total,
        abono: datosPago.abono,
        saldo_pendiente: datosPago.saldo_pendiente,
        estado_pago: datosPago.estado_pago,
        metodo_pago: datosPago.metodo_pago,
        referencia_pago: referenciaFinal,
        comprobante_url: comprobanteUrlFinal
      };
      const updatedCCs = [nuevaCC, ...cuentas];
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      StorageService.markEntityMutated('cuenta', nuevaCC.id, nuevaCC);
      CloudSyncService.saveCuentaCobro(nuevaCC);
    }

    const debeReconciliarLedger =
      Math.round(Number(datosPago.abono) || 0) !== Math.round(Number(targetCot.abono) || 0) ||
      Boolean(datosPago.soporte_modificado);

    setSavingCloudLabel(`Guardando pago ${targetCot.numero_cot}...`);
    try {
      const ledgerRes = debeReconciliarLedger
        ? await CloudSyncService.reconciliarPagoEnLedger({
            cotizacion_id: targetCot.id,
            numero_cot: targetCot.numero_cot,
            orden_trabajo_id: otsModificadas[0]?.id,
            numero_ot: otsModificadas[0]?.numero_ot,
            nuevoAbonoTotal: Number(datosPago.abono) || 0,
            metodo_pago: datosPago.metodo_pago || 'Bre-B',
            referencia_pago: referenciaFinal,
            comprobante_url: datosPago.comprobante_url === null ? null : (comprobanteUrlFinal ?? null),
            actualizar_soporte: Boolean(datosPago.soporte_modificado),
            cliente_id: targetCot.cliente?.id,
            cliente_nombre: targetCot.cliente?.nombre,
            origen_modulo: 'cotizacion',
            nota: `Actualización de pago en Cotización ${targetCot.numero_cot}: $${(Number(datosPago.abono) || 0).toLocaleString('es-CO')} COP`
          })
        : { success: true };
      const cotOk = await CloudSyncService.saveCotizacion(cotActualizada);
      const otResults = await Promise.all(otsModificadas.map(ot => CloudSyncService.saveOrdenTrabajoDetailed(ot)));
      const otFailed = otResults.some(r => !r.success);
      markLocalMutation();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation({ cotizaciones: updatedCots, ordenes: updatedOTs });
      if (!ledgerRes.success || !cotOk || otFailed) {
        toast.warning(`Pago de ${targetCot.numero_cot} guardado localmente. Sincronización pendiente (usa "Reintentar").`);
      } else {
        toast.success(
          nuevoEstadoComercial === 'Facturada'
            ? `Pago en ${targetCot.numero_cot} liquidado 100% y marcado como Facturada.`
            : `Pago en ${targetCot.numero_cot} actualizado y sincronizado.`
        );
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  // Detección automática de Stock Bajo ➔ Creación de Solicitud de Insumo S.O.S (sin duplicados)
  const dispararAlertasStockBajo = (afectados: {
    resinasAfectadas?: Resina[];
    filamentosAfectados?: Filamento[];
    insumosAfectados?: Insumo[];
    origenNota?: string;
  }) => {
    const actuales = StorageService.getSolicitudesInsumos();
    const nuevas = detectarYCrearSolicitudesStockBajo({
      ...afectados,
      solicitudesExistentes: actuales
    });
    if (nuevas.length > 0) {
      const merged = [...nuevas, ...actuales];
      setSolicitudesInsumos(merged);
      StorageService.saveSolicitudesInsumos(merged);
      nuevas.forEach(s => CloudSyncService.saveSolicitudInsumo(s));
      MessagingHubService.notifyLowStockBatch(nuevas, {
        config,
        usuarios: usuariosTaller
      }).catch(() => {});
      toast.warning(
        `🚨 Stock bajo detectado: se generó ${nuevas.length} orden(es) S.O.S automática(s) (${nuevas.map(n => n.insumo_nombre).join(', ')})`
      );
    }
  };

  // Actualizar Estado de OT con Descuento Automático de Inventario y Rollback ante rechazo DB
  const handleUpdateEstadoOT = (
    otId: string,
    nuevoEstado: EstadoOT,
    extraUpdates?: Partial<OrdenTrabajo>,
    options?: { fechaPrometidaFiado?: string }
  ) => {
    markLocalMutation('orden');
    const prevOrdenes = ordenes;
    const targetOT = ordenes.find(o => o.id === otId);
    if (!targetOT) return;

    const etapasDescuento: EstadoOT[] = ['Curado', 'Pintura y Armado', 'Control de Calidad', 'Listo para Entrega', 'Entregado'];
    const shouldDeductStock = etapasDescuento.includes(nuevoEstado) && !targetOT.inventario_descontado;

    const aplicarDescuentoInventarioOT = (otRef: OrdenTrabajo) => {
      const resinasAfectadasList: Resina[] = [];
      const filamentosAfectadosList: Filamento[] = [];
      const insumosAfectadosList: Insumo[] = [];
      const cant = otRef.cantidad || 1;
      const gramosARestar = (otRef.peso_estimado_g || 40) * cant;

      const esFDM = otRef.tecnologia === 'FDM_FILAMENTO' || !!otRef.filamento_id ||
        (otRef.maquina_nombre && otRef.maquina_nombre.toLowerCase().includes('bambu'));

      const baseFilamentos = StorageService.getFilamentos().length > 0 ? StorageService.getFilamentos() : filamentos;
      const baseResinas = StorageService.getResinas().length > 0 ? StorageService.getResinas() : resinas;
      const baseInsumos = StorageService.getInsumos().length > 0 ? StorageService.getInsumos() : insumos;

      if (esFDM) {
        const updatedFilamentos = baseFilamentos.map(f => {
          const match = f.id === otRef.filamento_id ||
            otRef.filamento_nombre?.toLowerCase().includes(f.color.toLowerCase()) ||
            `${f.marca} ${f.tipo} ${f.color}`.toLowerCase().includes((otRef.filamento_nombre || otRef.resina_nombre || '').toLowerCase());
          if (match) {
            const nuevoStock = Math.max(0, Math.round(((f.stock_actual_g || 1000) - gramosARestar) * 10) / 10);
            const upd = { ...f, stock_actual_g: nuevoStock };
            filamentosAfectadosList.push(upd);
            return upd;
          }
          return f;
        });
        setFilamentos(updatedFilamentos);
        StorageService.saveFilamentos(updatedFilamentos);
        filamentosAfectadosList.forEach(f => CloudSyncService.saveFilamento(f));
      } else {
        const updatedResinas = baseResinas.map(r => {
          const match = r.id === otRef.resina_id ||
            r.resumen === otRef.resina_nombre ||
            `${r.marca} ${r.tipo} ${r.color}`.toLowerCase().includes((otRef.resina_nombre || '').toLowerCase());
          if (match) {
            const nuevoPeso = Math.max(0, Math.round((r.peso_g - gramosARestar) * 10) / 10);
            const upd = { ...r, peso_g: nuevoPeso };
            resinasAfectadasList.push(upd);
            return upd;
          }
          return r;
        });
        setResinas(updatedResinas);
        StorageService.saveResinas(updatedResinas);
        resinasAfectadasList.forEach(r => CloudSyncService.saveResina(r));
      }

      const mlAlcohol = esFDM ? 0 : 30 * cant;
      const insumosAfectadosIds = new Set<string>();

      const updatedInsumos = baseInsumos.map(ins => {
        const nom = ins.nombre.toLowerCase();
        let nuevoIns = { ...ins };
        let modificado = false;

        if (!esFDM && (nom.includes('alcohol') || nom.includes('isoprop'))) {
          const stockBaseAlc = nuevoIns.stock_actual !== undefined ? nuevoIns.stock_actual : nuevoIns.presentacion;
          const nuevoAlc = Math.max(0, Math.round((stockBaseAlc - mlAlcohol) * 100) / 100);
          nuevoIns.presentacion = nuevoAlc;
          nuevoIns.stock_actual = nuevoAlc;
          modificado = true;
        }

        const accMatches = (otRef.lista_accesorios || []).filter(
          a => (a.insumo_id && a.insumo_id === ins.id) || a.nombre.trim().toLowerCase() === nom.trim()
        );
        if (accMatches.length > 0) {
          const totalFraccion = accMatches.reduce((acc, a) => acc + (Number(a.cantidad) || 0), 0) * cant;
          const stockBase = nuevoIns.stock_actual !== undefined ? nuevoIns.stock_actual : nuevoIns.presentacion;
          const nuevoStock = Math.max(0, Math.round((stockBase - totalFraccion) * 100) / 100);
          nuevoIns.stock_actual = nuevoStock;
          nuevoIns.presentacion = nuevoStock;
          modificado = true;
        }

        const empMatches = (otRef.lista_empaques || []).filter(
          e => (e.insumo_id && e.insumo_id === ins.id) || e.nombre.trim().toLowerCase() === nom.trim()
        );
        if (empMatches.length > 0) {
          const totalEmp = empMatches.reduce((acc, e) => acc + (Number(e.cantidad) || 0), 0) * cant;
          const stockBase = nuevoIns.stock_actual !== undefined ? nuevoIns.stock_actual : nuevoIns.presentacion;
          const nuevoStock = Math.max(0, Math.round((stockBase - totalEmp) * 100) / 100);
          nuevoIns.stock_actual = nuevoStock;
          nuevoIns.presentacion = nuevoStock;
          modificado = true;
        }

        const pintMatches = (otRef.lista_pinturas || []).filter(
          p => (p.insumo_id && p.insumo_id === ins.id) || p.nombre.trim().toLowerCase() === nom.trim()
        );
        if (pintMatches.length > 0) {
          const totalMl = pintMatches.reduce((acc, p) => acc + (Number(p.cantidad_ml) || 0), 0) * cant;
          const stockBase = nuevoIns.stock_actual !== undefined ? nuevoIns.stock_actual : nuevoIns.presentacion;
          const nuevoStock = Math.max(0, Math.round((stockBase - totalMl) * 100) / 100);
          nuevoIns.stock_actual = nuevoStock;
          nuevoIns.presentacion = nuevoStock;
          modificado = true;
        }

        if (modificado) {
          insumosAfectadosIds.add(nuevoIns.id);
          insumosAfectadosList.push(nuevoIns);
        }
        return nuevoIns;
      });

      if (insumosAfectadosIds.size > 0) {
        setInsumos(updatedInsumos);
        StorageService.saveInsumos(updatedInsumos);
        insumosAfectadosList.forEach(i => CloudSyncService.saveInsumo(i));
      }

      dispararAlertasStockBajo({
        resinasAfectadas: resinasAfectadasList,
        filamentosAfectados: filamentosAfectadosList,
        insumosAfectados: insumosAfectadosList,
        origenNota: otRef.numero_ot
      });
    };

    const pasaAFiado = isEstadoPagoFiado(extraUpdates?.estado_pago);
    const updated = ordenes.map(o => {
      if (o.id === otId) {
        return {
          ...o,
          ...(extraUpdates || {}),
          estado: nuevoEstado,
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          ultima_actividad_at: new Date().toISOString(),
          inventario_descontado: o.inventario_descontado || shouldDeductStock
        };
      }
      if (pasaAFiado) {
        const esHermana =
          (targetOT.pos_venta_id && o.pos_venta_id === targetOT.pos_venta_id) ||
          (targetOT.grupo_vinculado_id && o.grupo_vinculado_id === targetOT.grupo_vinculado_id) ||
          (targetOT.cotizacion_id && o.cotizacion_id === targetOT.cotizacion_id) ||
          (targetOT.cotizacion_numero && !targetOT.cotizacion_numero.startsWith('RAPIDA-') && o.cotizacion_numero === targetOT.cotizacion_numero);
        const saldoHermana = o.saldo_pendiente ?? Math.max(0, (o.precio_cobrado || 0) - (o.abono || 0));
        if (esHermana && o.estado_pago !== 'Pagado Total' && saldoHermana > 0 && !isEstadoPagoFiado(o.estado_pago)) {
          return {
            ...o,
            estado_pago: 'Fiado / Crédito' as EstadoPago,
            ultima_actividad_at: new Date().toISOString()
          };
        }
      }
      return o;
    });

    setOrdenes(updated);
    StorageService.saveOrdenes(updated);

    const updatedTargetOT = updated.find(o => o.id === otId);
    if (updatedTargetOT) {
      StorageService.markEntityMutated('orden', updatedTargetOT.numero_ot, updatedTargetOT);

      // Si se autorizó paso a Fiado / Crédito desde Taller, propagarlo a todas las OTs hermanas, cotización, cuenta y venta POS vinculadas
      if (pasaAFiado) {
        const otsHermanasPropagadas = updated.filter(o => {
          if (o.id === otId) return false;
          const esHermana =
            (updatedTargetOT.pos_venta_id && o.pos_venta_id === updatedTargetOT.pos_venta_id) ||
            (updatedTargetOT.grupo_vinculado_id && o.grupo_vinculado_id === updatedTargetOT.grupo_vinculado_id) ||
            (updatedTargetOT.cotizacion_id && o.cotizacion_id === updatedTargetOT.cotizacion_id) ||
            (updatedTargetOT.cotizacion_numero && !updatedTargetOT.cotizacion_numero.startsWith('RAPIDA-') && o.cotizacion_numero === updatedTargetOT.cotizacion_numero);
          return esHermana && isEstadoPagoFiado(o.estado_pago);
        });
        otsHermanasPropagadas.forEach(h => {
          StorageService.markEntityMutated('orden', h.numero_ot, h);
          CloudSyncService.saveOrdenTrabajo(h);
        });

        if (updatedTargetOT.cotizacion_id || updatedTargetOT.cotizacion_numero) {
          const cotMatch = cotizaciones.find(
            c =>
              (updatedTargetOT.cotizacion_id && c.id === updatedTargetOT.cotizacion_id) ||
              (updatedTargetOT.cotizacion_numero && c.numero_cot === updatedTargetOT.cotizacion_numero)
          );
          if (cotMatch && cotMatch.estado_pago !== 'Pagado Total' && !isEstadoPagoFiado(cotMatch.estado_pago)) {
            const cotUpd: Cotizacion = {
              ...cotMatch,
              estado_pago: 'Fiado / Crédito',
              ultima_actividad_at: new Date().toISOString()
            };
            const nextCots = cotizaciones.map(c => (c.id === cotMatch.id ? cotUpd : c));
            setCotizaciones(nextCots);
            StorageService.saveCotizaciones(nextCots);
            StorageService.markEntityMutated('cotizacion', cotUpd.numero_cot, cotUpd);
            CloudSyncService.saveCotizacion(cotUpd);
          }
        }

        const ccMatch = cuentas.find(
          cc =>
            cc.id === updatedTargetOT.id ||
            (updatedTargetOT.cotizacion_id && cc.cotizacion_id === updatedTargetOT.cotizacion_id) ||
            (updatedTargetOT.cotizacion_numero && cc.cotizacion_numero === updatedTargetOT.cotizacion_numero)
        );
        if (ccMatch && ccMatch.estado_pago !== 'Pagado Total' && !isEstadoPagoFiado(ccMatch.estado_pago)) {
          const ccUpd: CuentaCobro = { ...ccMatch, estado_pago: 'Fiado / Crédito' };
          const nextCCs = cuentas.map(c => (c.id === ccMatch.id ? ccUpd : c));
          setCuentas(nextCCs);
          StorageService.saveCuentas(nextCCs);
          StorageService.markEntityMutated('cuenta', ccUpd.id, ccUpd);
          CloudSyncService.saveCuentaCobro(ccUpd);
        }

        const posMatch = ventasExpress.find(v => otMatchesVenta(updatedTargetOT, v));
        if (posMatch && posMatch.estado_pago !== 'Pagado Total' && (!isEstadoPagoFiado(posMatch.estado_pago, posMatch.es_fiado) || !posMatch.fecha_prometida_pago)) {
          const fechaFiado = resolveFiadoFechaPrometida(
            options?.fechaPrometidaFiado || posMatch.fecha_prometida_pago
          );
          const posUpd: VentaExpress = {
            ...posMatch,
            es_fiado: true,
            estado_pago: 'Fiado / Crédito',
            fecha_prometida_pago: posMatch.saldo_pendiente > 0 ? fechaFiado : posMatch.fecha_prometida_pago,
            ultima_actividad_at: new Date().toISOString()
          };
          const nextVentas = ventasExpress.map(v => (v.id === posMatch.id ? posUpd : v));
          setVentasExpress(nextVentas);
          StorageService.saveVentasExpress(nextVentas);
          StorageService.markEntityMutated('venta', posUpd.id, posUpd);
          CloudSyncService.saveVentaExpress(posUpd);
        }
      }

      setSavingCloudLabel(`Guardando ${updatedTargetOT.numero_ot}...`);
      CloudSyncService.saveOrdenTrabajoDetailed(updatedTargetOT)
        .then(res => {
          if (res.success) {
            // Descontar inventario físico SOLO cuando Supabase confirma la transición de etapa
            if (shouldDeductStock) {
              aplicarDescuentoInventarioOT(updatedTargetOT);
            }
            StorageService.clearEntityMutation('orden', updatedTargetOT.numero_ot);
            StorageService.clearEntityMutation('orden', updatedTargetOT.id);
            markLocalMutation('orden');
            if (nuevoEstado === 'Entregado') {
              toast.success(`🎉 Orden ${updatedTargetOT.numero_ot} entregada y archivada en el historial.`);
              runAlertAutoCloseReconciliation({ ordenes: updated });

              // Sincronizar entrega en Venta POS Express vinculada (si existe)
              const posMatch = ventasExpress.find(v => otMatchesVenta(updatedTargetOT, v));
              if (posMatch) {
                const { updatedVenta, changed } = syncVentaDeliveryFromDeliveredOTs(posMatch, updated);
                if (changed) {
                  const ajustesStockSync = calcularAjusteStockEdicionPOS(posMatch, updatedVenta);
                  if (ajustesStockSync.length > 0) {
                    const ajMap = new Map<string, number>();
                    ajustesStockSync.forEach(a => ajMap.set(a.productoId, (ajMap.get(a.productoId) || 0) + a.deltaStock));
                    const nowIsoSync = new Date().toISOString();
                    const nextStock = productosStock.map(p => {
                      const d = ajMap.get(p.id);
                      return d ? { ...p, stock_actual: Math.max(0, (p.stock_actual || 0) + d), fecha_actualizacion: nowIsoSync } : p;
                    });
                    setProductosStock(nextStock);
                    StorageService.saveProductosStock(nextStock);
                    ajMap.forEach((_, pid) => {
                      const prodUpd = nextStock.find(p => p.id === pid);
                      if (prodUpd) CloudSyncService.saveProductoStock(prodUpd);
                    });
                  }

                  const nextVentas = ventasExpress.map(v => (v.id === updatedVenta.id ? updatedVenta : v));
                  setVentasExpress(nextVentas);
                  StorageService.saveVentasExpress(nextVentas);
                  StorageService.markEntityMutated('venta', updatedVenta.id, updatedVenta);
                  CloudSyncService.saveVentaExpress(updatedVenta).then(saveRes => {
                    if (saveRes?.success) {
                      StorageService.clearEntityMutation('venta', updatedVenta.id);
                      StorageService.clearEntityMutation('venta', updatedVenta.numero_venta);
                    }
                  });

                  if (isVentaExpressClosed(updatedVenta, updated)) {
                    toast.success(`📦 Venta ${updatedVenta.numero_venta} pagada y entregada al 100% — movida a Entregados y Cancelados.`);
                  } else if ((updatedVenta.saldo_pendiente || 0) > 0) {
                    toast.info(`📦 Entrega actualizada en ${updatedVenta.numero_venta} (permanece en POS por saldo pendiente de $${Number(updatedVenta.saldo_pendiente).toLocaleString('es-CO')} COP).`);
                  } else {
                    const otsPend = updated
                      .filter(o => otMatchesVenta(o, updatedVenta) && o.estado !== 'Entregado')
                      .map(o => `${o.numero_ot} (${o.estado})`);
                    toast.info(
                      otsPend.length > 0
                        ? `📦 Entrega actualizada en ${updatedVenta.numero_venta} (pagada 100%, permanece activa mientras finalizan en Taller: ${otsPend.join(', ')}).`
                        : `📦 Entrega actualizada en ${updatedVenta.numero_venta}.`
                    );
                  }
                }
              }

              // Notificar si una Cotización vinculada quedó 100% entregada y pagada
              if (updatedTargetOT.cotizacion_id || updatedTargetOT.cotizacion_numero) {
                const cotMatch = cotizaciones.find(
                  c =>
                    (updatedTargetOT.cotizacion_id && c.id === updatedTargetOT.cotizacion_id) ||
                    (updatedTargetOT.cotizacion_numero && c.numero_cot === updatedTargetOT.cotizacion_numero)
                );
                if (cotMatch && isCotizacionClosed(cotMatch, updated)) {
                  toast.success(`📦 Cotización ${cotMatch.numero_cot} completada 100% — movida a Entregados y Cancelados.`);
                }
              }
            }
          } else if (res.isBusinessError) {
            setOrdenes(prevOrdenes);
            StorageService.saveOrdenes(prevOrdenes);
            StorageService.clearEntityMutation('orden', updatedTargetOT.numero_ot);
            StorageService.clearEntityMutation('orden', updatedTargetOT.id);
            toast.error(`⛔ No se pudo avanzar ${updatedTargetOT.numero_ot}: ${res.error || 'Bloqueado por regla de pago'}`);
          } else {
            markLocalMutation('orden');
            toast.warning(`⚠️ ${updatedTargetOT.numero_ot} guardada localmente; usa "Reintentar" al recuperar señal.`);
          }
        })
        .finally(() => {
          setSavingCloudLabel(null);
          setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
        });
    }
  };

  // Guardar / Actualizar Consumo Real de Taller o Pintor (con ajuste opcional de bodega y costo real acumulado en OT)
  const handleSaveConsumoReal = async (consumo: ConsumoRealProduccion, descontarInventario: boolean) => {
    markLocalMutation();
    let consumoFinal = { ...consumo };
    const otVinculada = ordenes.find(o => o.id === consumo.orden_trabajo_id);

    if (descontarInventario && !consumo.descontado_de_inventario) {
      const resAfectadas: Resina[] = [];
      const filAfectados: Filamento[] = [];
      const insAfectados: Insumo[] = [];

      // 1. Ajustar material principal aplicando delta si la OT ya había descontado en etapa Curado
      const gramosAjuste = calcularGramosADescontarConsumoReal({
        materialRealG: consumo.material_real_g || 0,
        materialEstimadoG: consumo.material_estimado_g ?? otVinculada?.peso_estimado_g ?? 0,
        yaDescontadoEnOT: Boolean(otVinculada?.inventario_descontado),
      });

      if (gramosAjuste !== 0 && consumo.material_id) {
        const esFDM = consumo.tecnologia === 'FDM_FILAMENTO';
        if (esFDM) {
          const updFil = filamentos.map(f => {
            if (f.id === consumo.material_id) {
              const upd = { ...f, stock_actual_g: Math.max(0, Math.round(((f.stock_actual_g || 1000) - gramosAjuste) * 10) / 10) };
              filAfectados.push(upd);
              return upd;
            }
            return f;
          });
          setFilamentos(updFil);
          StorageService.saveFilamentos(updFil);
          filAfectados.forEach(f => CloudSyncService.saveFilamento(f));
        } else {
          const updRes = resinas.map(r => {
            if (r.id === consumo.material_id) {
              const upd = { ...r, peso_g: Math.max(0, Math.round((r.peso_g - gramosAjuste) * 10) / 10) };
              resAfectadas.push(upd);
              return upd;
            }
            return r;
          });
          setResinas(updRes);
          StorageService.saveResinas(updRes);
          resAfectadas.forEach(r => CloudSyncService.saveResina(r));
        }
      }

      // 2. Descontar insumos reales reportados (guantes, IPA, pinturas, filtros, etc.)
      if (consumo.insumos_consumidos.length > 0) {
        const idsAfectados = new Set<string>();
        const updIns = insumos.map(ins => {
          const matches = consumo.insumos_consumidos.filter(
            ic => (ic.insumo_id && ic.insumo_id === ins.id) || ic.nombre.trim().toLowerCase() === ins.nombre.trim().toLowerCase()
          );
          if (matches.length === 0) return ins;
          const totalUsado = matches.reduce((s, m) => s + (Number(m.cantidad) || 0), 0);
          const stockBase = ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion;
          const nuevoStock = Math.max(0, Math.round((stockBase - totalUsado) * 100) / 100);
          idsAfectados.add(ins.id);
          const upd = { ...ins, stock_actual: nuevoStock, presentacion: nuevoStock };
          insAfectados.push(upd);
          return upd;
        });
        if (idsAfectados.size > 0) {
          setInsumos(updIns);
          StorageService.saveInsumos(updIns);
          insAfectados.forEach(i => CloudSyncService.saveInsumo(i));
        }
      }

      consumoFinal.descontado_de_inventario = true;
      dispararAlertasStockBajo({
        resinasAfectadas: resAfectadas,
        filamentosAfectados: filAfectados,
        insumosAfectados: insAfectados,
        origenNota: `Consumo Real ${consumo.numero_referencia}`
      });
    }

    const updatedConsumos = [
      consumoFinal,
      ...consumosReales.filter(c => c.id !== consumoFinal.id)
    ];
    setConsumosReales(updatedConsumos);
    StorageService.saveConsumosReales(updatedConsumos);

    // Recalcular costo_real_acumulado y marcar inventario_descontado en la OT vinculada para evitar doble descuento
    const totalRealOT = updatedConsumos
      .filter(c => c.orden_trabajo_id === consumoFinal.orden_trabajo_id)
      .reduce((sum, c) => sum + (Number(c.costo_total_real) || 0), 0);

    const updatedOTs = ordenes.map(o => {
      if (o.id === consumoFinal.orden_trabajo_id) {
        return {
          ...o,
          costo_real_acumulado: Math.round(totalRealOT),
          inventario_descontado: Boolean(o.inventario_descontado || consumoFinal.descontado_de_inventario),
        };
      }
      return o;
    });
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    const otActualizada = updatedOTs.find(o => o.id === consumoFinal.orden_trabajo_id);
    if (otActualizada) {
      StorageService.markEntityMutated('orden', otActualizada.numero_ot, otActualizada);
      CloudSyncService.saveOrdenTrabajo(otActualizada);
    }

    const ok = await CloudSyncService.saveConsumoReal(consumoFinal);
    markLocalMutation();
    if (ok) {
      toast.success(`📋 Consumo real registrado en ${consumoFinal.numero_referencia} y sincronizado.`);
    } else {
      toast.warning(`📋 Consumo real guardado localmente (${consumoFinal.numero_referencia}). Sincronización pendiente.`);
    }
  };

  const handleDeleteConsumoReal = async (consumoId: string) => {
    markLocalMutation();
    const target = consumosReales.find(c => c.id === consumoId);
    const updatedConsumos = consumosReales.filter(c => c.id !== consumoId);
    setConsumosReales(updatedConsumos);
    StorageService.saveConsumosReales(updatedConsumos);

    if (target) {
      const otVinculada = ordenes.find(o => o.id === target.orden_trabajo_id);
      const etapasDescuento = ['Curado', 'Pintura y Armado', 'Control de Calidad', 'Listo para Entrega', 'Entregado'];
      const otYaEnEtapaCurado = Boolean(otVinculada && etapasDescuento.includes(otVinculada.estado));

      // Revertir stock consumido si el registro había descontado de bodega
      if (target.descontado_de_inventario) {
        const gramosARevertir = calcularGramosADescontarConsumoReal({
          materialRealG: target.material_real_g || 0,
          materialEstimadoG: target.material_estimado_g ?? otVinculada?.peso_estimado_g ?? 0,
          yaDescontadoEnOT: otYaEnEtapaCurado,
        });

        if (gramosARevertir !== 0 && target.material_id) {
          if (target.tecnologia === 'FDM_FILAMENTO') {
            const filAfectados: Filamento[] = [];
            const updFil = filamentos.map(f => {
              if (f.id === target.material_id) {
                const upd = { ...f, stock_actual_g: Math.max(0, Math.round(((f.stock_actual_g || 0) + gramosARevertir) * 10) / 10) };
                filAfectados.push(upd);
                return upd;
              }
              return f;
            });
            setFilamentos(updFil);
            StorageService.saveFilamentos(updFil);
            filAfectados.forEach(f => CloudSyncService.saveFilamento(f));
          } else {
            const resAfectadas: Resina[] = [];
            const updRes = resinas.map(r => {
              if (r.id === target.material_id) {
                const upd = { ...r, peso_g: Math.max(0, Math.round((r.peso_g + gramosARevertir) * 10) / 10) };
                resAfectadas.push(upd);
                return upd;
              }
              return r;
            });
            setResinas(updRes);
            StorageService.saveResinas(updRes);
            resAfectadas.forEach(r => CloudSyncService.saveResina(r));
          }
        }

        if (target.insumos_consumidos && target.insumos_consumidos.length > 0) {
          const insAfectados: Insumo[] = [];
          const updIns = insumos.map(ins => {
            const matches = target.insumos_consumidos.filter(
              ic => (ic.insumo_id && ic.insumo_id === ins.id) || ic.nombre.trim().toLowerCase() === ins.nombre.trim().toLowerCase()
            );
            if (matches.length === 0) return ins;
            const totalUsado = matches.reduce((s, m) => s + (Number(m.cantidad) || 0), 0);
            const stockBase = ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion;
            const nuevoStock = Math.max(0, Math.round((stockBase + totalUsado) * 100) / 100);
            const upd = { ...ins, stock_actual: nuevoStock, presentacion: nuevoStock };
            insAfectados.push(upd);
            return upd;
          });
          if (insAfectados.length > 0) {
            setInsumos(updIns);
            StorageService.saveInsumos(updIns);
            insAfectados.forEach(i => CloudSyncService.saveInsumo(i));
          }
        }
      }

      const quedanOtrosDescontados = updatedConsumos.some(
        c => c.orden_trabajo_id === target.orden_trabajo_id && c.descontado_de_inventario
      );
      const totalRealOT = updatedConsumos
        .filter(c => c.orden_trabajo_id === target.orden_trabajo_id)
        .reduce((sum, c) => sum + (Number(c.costo_total_real) || 0), 0);

      const updatedOTs = ordenes.map(o =>
        o.id === target.orden_trabajo_id
          ? {
              ...o,
              costo_real_acumulado: Math.round(totalRealOT),
              inventario_descontado: otYaEnEtapaCurado ? o.inventario_descontado : quedanOtrosDescontados,
            }
          : o
      );
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);
      const otActualizada = updatedOTs.find(o => o.id === target.orden_trabajo_id);
      if (otActualizada) CloudSyncService.saveOrdenTrabajo(otActualizada);
    }

    await CloudSyncService.deleteConsumoReal(consumoId);
    toast.info('Registro de consumo real eliminado y stock revertido.');
  };

  // Generar Cuenta de Cobro a partir de una OT terminada (sin duplicaciones ni abonos inventados)
  const handleGenerarCuentaCobro = (ot: OrdenTrabajo) => {
    // 1. Verificar si ya existe una Cuenta de Cobro para esta OT o Cotización
    const existingCC = cuentas.find(c =>
      (ot.cotizacion_id && c.cotizacion_id === ot.cotizacion_id) ||
      (ot.cotizacion_numero && c.cotizacion_numero === ot.cotizacion_numero) ||
      c.id === ot.id ||
      c.numero_cc === ot.numero_ot ||
      (c.items_resumen && c.items_resumen.includes(ot.numero_ot))
    );

    const cotOriginal = cotizaciones.find(c => c.id === ot.cotizacion_id);
    const totalMonto = ot.precio_cobrado && ot.precio_cobrado > 0
      ? ot.precio_cobrado
      : (cotOriginal ? cotOriginal.total : ((ot.abono || 0) + (ot.saldo_pendiente || 0) || 50000));
    const abonoMonto = ot.abono || 0; // Usar el abono real registrado en taller, nunca inventar 50%
    const saldo = Math.max(0, totalMonto - abonoMonto);

    if (existingCC) {
      // Actualizar la existente sin duplicar
      const updated = cuentas.map(c => {
        if (c.id === existingCC.id) {
          return {
            ...c,
            total: totalMonto,
            abono: abonoMonto,
            saldo_pendiente: saldo,
            estado_pago: saldo <= 0 && totalMonto > 0
              ? ('Pagado Total' as const)
              : (isEstadoPagoFiado(ot.estado_pago) ? ('Fiado / Crédito' as const) : (abonoMonto > 0 ? ('Abono Parcial' as const) : ('Pendiente' as const))),
            items_resumen: c.items_resumen || `${ot.numero_ot}: ${ot.item_nombre} (x${ot.cantidad})`
          };
        }
        return c;
      });
      setCuentas(updated);
      StorageService.saveCuentas(updated);
      const target = updated.find(c => c.id === existingCC.id);
      if (target) CloudSyncService.saveCuentaCobro(target);
      toast.info(`Cuenta ${existingCC.numero_cc} sincronizada con orden ${ot.numero_ot}.`);
      setActiveTab('cuentas');
      return;
    }

    const nuevaCC: CuentaCobro = {
      id: `cc-${Date.now()}`,
      numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
      cotizacion_id: ot.cotizacion_id,
      cotizacion_numero: ot.cotizacion_numero,
      cliente: cotOriginal ? cotOriginal.cliente : {
        id: 'cli-temp',
        codigo: 99,
        nombre: ot.cliente_nombre,
        telefono: ot.cliente_telefono,
        nit_cc: '',
        correo: ''
      },
      fecha_emision: new Date().toISOString().slice(0, 10),
      items_resumen: `${ot.numero_ot}: ${ot.item_nombre} (x${ot.cantidad})`,
      total: totalMonto,
      abono: abonoMonto,
      saldo_pendiente: saldo,
      estado_pago: saldo <= 0 && totalMonto > 0
        ? 'Pagado Total'
        : (isEstadoPagoFiado(ot.estado_pago) ? 'Fiado / Crédito' : (abonoMonto > 0 ? 'Abono Parcial' : 'Pendiente'))
    };

    const updated = [nuevaCC, ...cuentas];
    setCuentas(updated);
    StorageService.saveCuentas(updated);
    setActiveTab('cuentas');

    // Sincronizar cuenta de cobro en Supabase
    CloudSyncService.saveCuentaCobro(nuevaCC);
    toast.success(`Cuenta de cobro ${nuevaCC.numero_cc} generada para ${ot.item_nombre}.`);
  };

  // Actualizar Pago en Cuenta de Cobro y sincronizar multi-módulo
  const handleUpdatePago = (cuentaId: string, nuevoAbono: number) => {
    markLocalMutation();
    const cuentaPrevia = cuentas.find(c => c.id === cuentaId);
    if (!cuentaPrevia) return;

    const saldo = Math.max(0, cuentaPrevia.total - nuevoAbono);
    const eraFiadoCC = isEstadoPagoFiado(cuentaPrevia.estado_pago);
    const estadoPago = saldo <= 0 && cuentaPrevia.total > 0
      ? ('Pagado Total' as const)
      : (eraFiadoCC ? ('Fiado / Crédito' as const) : (nuevoAbono > 0 ? ('Abono Parcial' as const) : ('Pendiente' as const)));

    const updated = cuentas.map(c => {
      if (c.id === cuentaId) {
        return {
          ...c,
          abono: nuevoAbono,
          saldo_pendiente: saldo,
          estado_pago: estadoPago
        };
      }
      return c;
    });
    setCuentas(updated);
    StorageService.saveCuentas(updated);

    const targetCC = updated.find(c => c.id === cuentaId);
    if (targetCC) {
      StorageService.markEntityMutated('cuenta', targetCC.id, targetCC);
      // Sincronizar Cotización vinculada
      if (targetCC.cotizacion_id || targetCC.cotizacion_numero) {
        const updatedCots = cotizaciones.map(cot => {
          if ((targetCC.cotizacion_id && cot.id === targetCC.cotizacion_id) ||
            (targetCC.cotizacion_numero && cot.numero_cot === targetCC.cotizacion_numero)) {
            return {
              ...cot,
              abono: targetCC.abono,
              saldo_pendiente: targetCC.saldo_pendiente,
              estado_pago: targetCC.estado_pago,
              metodo_pago: targetCC.metodo_pago || cot.metodo_pago
            };
          }
          return cot;
        });
        setCotizaciones(updatedCots);
        StorageService.saveCotizaciones(updatedCots);
        const cotAfectada = updatedCots.find(c =>
          (targetCC.cotizacion_id && c.id === targetCC.cotizacion_id) ||
          (targetCC.cotizacion_numero && c.numero_cot === targetCC.cotizacion_numero)
        );
        if (cotAfectada) {
          StorageService.markEntityMutated('cotizacion', cotAfectada.numero_cot, cotAfectada);
          CloudSyncService.saveCotizacion(cotAfectada);
        }
      }

      // Sincronizar Venta Express POS vinculada (si existe)
      const matchingVentaCC = ventasExpress.find(v => ventaMatchesCuenta(v, targetCC));
      const matchingOTs = ordenes.filter(o =>
        otMatchesCuenta(o, targetCC) || (matchingVentaCC ? otMatchesVenta(o, matchingVentaCC) : false)
      );

      let updatedVentaFromCC: VentaExpress | undefined;
      if (matchingVentaCC) {
        const esPagoPadrePOS = matchingOTs.length <= 1 || targetCC.total >= matchingVentaCC.total;
        if (esPagoPadrePOS) {
          const esFiadoVentaCC = saldo > 0 && Boolean(matchingVentaCC.es_fiado || eraFiadoCC);
          updatedVentaFromCC = {
            ...matchingVentaCC,
            abono: nuevoAbono,
            saldo_pendiente: saldo,
            es_fiado: esFiadoVentaCC,
            estado_pago: resolveEstadoPagoPOS({ total: matchingVentaCC.total, abono: nuevoAbono, esFiado: esFiadoVentaCC }),
            metodo_pago: targetCC.metodo_pago || matchingVentaCC.metodo_pago
          };
        } else {
          const otBaseCC = ordenes.find(o => o.id === targetCC.id);
          if (otBaseCC) {
            const otUpdCC: OrdenTrabajo = {
              ...otBaseCC,
              abono: nuevoAbono,
              saldo_pendiente: Math.max(0, (otBaseCC.precio_cobrado || targetCC.total) - nuevoAbono),
              estado_pago: estadoPago
            };
            const recVenta = reconcileParentPaymentFromOT({
              updatedOT: otUpdCC,
              prevOT: otBaseCC,
              siblingOTs: matchingOTs,
              parentTotal: matchingVentaCC.total,
              parentPrevAbono: matchingVentaCC.abono || 0,
              parentEsFiado: matchingVentaCC.es_fiado,
              parentEstadoPago: matchingVentaCC.estado_pago
            });
            updatedVentaFromCC = {
              ...matchingVentaCC,
              abono: recVenta.abono,
              saldo_pendiente: recVenta.saldo_pendiente,
              es_fiado: recVenta.es_fiado,
              estado_pago: recVenta.estado_pago,
              metodo_pago: targetCC.metodo_pago || matchingVentaCC.metodo_pago
            };
          }
        }
        if (updatedVentaFromCC) {
          const nextVentasCC = ventasExpress.map(v => v.id === updatedVentaFromCC!.id ? updatedVentaFromCC! : v);
          setVentasExpress(nextVentasCC);
          StorageService.saveVentasExpress(nextVentasCC);
          StorageService.markEntityMutated('venta', updatedVentaFromCC.id, updatedVentaFromCC);
          CloudSyncService.saveVentaExpress(updatedVentaFromCC);
        }
      }

      if (matchingOTs.length > 0) {
        const esPagoNivelPadreCC = matchingOTs.length === 1 || !matchingVentaCC || targetCC.total >= matchingVentaCC.total;
        let updatedOTs: OrdenTrabajo[];
        const otsToPersist: OrdenTrabajo[] = [];
        if (esPagoNivelPadreCC) {
          const distMapCC = distributeParentPaymentToOTs({
            parentTotal: updatedVentaFromCC?.total ?? targetCC.total,
            parentAbono: updatedVentaFromCC?.abono ?? nuevoAbono,
            parentSaldo: updatedVentaFromCC?.saldo_pendiente ?? saldo,
            parentEstadoPago: updatedVentaFromCC?.estado_pago ?? estadoPago,
            esFiado: eraFiadoCC || Boolean(updatedVentaFromCC?.es_fiado),
            metodoPago: targetCC.metodo_pago,
            linkedOTs: matchingOTs
          });
          updatedOTs = ordenes.map(o => {
            const u = distMapCC.get(o.id);
            if (u) {
              otsToPersist.push(u);
              return u;
            }
            return o;
          });
        } else {
          updatedOTs = ordenes.map(o => {
            if (o.id !== targetCC.id) return o;
            const otSaldo = Math.max(0, (o.precio_cobrado || targetCC.total) - nuevoAbono);
            const u: OrdenTrabajo = {
              ...o,
              abono: nuevoAbono,
              saldo_pendiente: otSaldo,
              estado_pago: otSaldo <= 0 ? 'Pagado Total' : (eraFiadoCC || isEstadoPagoFiado(o.estado_pago) ? 'Fiado / Crédito' : (nuevoAbono > 0 ? 'Abono Parcial' : 'Pendiente')),
              metodo_pago: targetCC.metodo_pago || o.metodo_pago
            };
            otsToPersist.push(u);
            return u;
          });
        }
        setOrdenes(updatedOTs);
        StorageService.saveOrdenes(updatedOTs);
        otsToPersist.forEach(u => {
          StorageService.markEntityMutated('orden', u.numero_ot, u);
          CloudSyncService.saveOrdenTrabajo(u);
        });
      }

      // Reconciliar en Ledger Central tanto si el abono subió como si bajó o pasó a 0
      const abonoLedgerCC = updatedVentaFromCC ? updatedVentaFromCC.abono : nuevoAbono;
      setSavingCloudLabel(`Guardando pago ${targetCC.numero_cc}...`);
      if (Math.round(nuevoAbono) !== Math.round(cuentaPrevia.abono || 0)) {
        CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: targetCC.cotizacion_id,
          numero_cot: targetCC.cotizacion_numero,
          cuenta_cobro_id: targetCC.id,
          orden_trabajo_id: matchingOTs[0]?.id,
          numero_ot: matchingOTs[0]?.numero_ot,
          pos_venta_id: updatedVentaFromCC?.id,
          numero_venta: updatedVentaFromCC?.numero_venta,
          nuevoAbonoTotal: abonoLedgerCC,
          metodo_pago: targetCC.metodo_pago || 'Bre-B',
          comprobante_url: targetCC.comprobante_url,
          nota: `Pago actualizado a $${abonoLedgerCC.toLocaleString('es-CO')} en Cuenta de Cobro ${targetCC.numero_cc}`
        })
          .then(async ledgerRes => {
            const ccOk = await CloudSyncService.saveCuentaCobro(targetCC);
            markLocalMutation();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
            }
            if (!ledgerRes.success || !ccOk) {
              toast.warning(`Pago en ${targetCC.numero_cc} guardado localmente. Sincronización pendiente (usa "Reintentar").`);
            }
          })
          .finally(() => {
            setSavingCloudLabel(null);
            setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
          });
      } else {
        CloudSyncService.saveCuentaCobro(targetCC)
          .then(ccOk => {
            markLocalMutation();
            if (!ccOk) {
              toast.warning(`Cuenta ${targetCC.numero_cc} guardada localmente; pendiente en nube.`);
            }
          })
          .finally(() => {
            setSavingCloudLabel(null);
            setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
          });
      }
      runAlertAutoCloseReconciliation({ cuentas: updated });
      requestScrollToPageTop('smooth');
    }
  };

  // Handler para crear una nueva Cuenta de Cobro / Deuda Manual
  const handleCrearCuentaCobro = (nuevaCC: CuentaCobro) => {
    const updated = [nuevaCC, ...cuentas];
    setCuentas(updated);
    StorageService.saveCuentas(updated);
    CloudSyncService.saveCuentaCobro(nuevaCC);

    // Si el cliente no existe en el catálogo de clientes, registrarlo automáticamente
    if (nuevaCC.cliente?.nombre) {
      const existeCliente = clientes.some(c =>
        c.nombre.toLowerCase().trim() === nuevaCC.cliente.nombre.toLowerCase().trim() ||
        (nuevaCC.cliente.telefono && c.telefono && c.telefono === nuevaCC.cliente.telefono)
      );
      if (!existeCliente) {
        handleAddCliente(nuevaCC.cliente);
      }
    }
    requestScrollToPageTop('smooth');
  };

  // Crear o Actualizar Cliente Inteligente (Anti-Duplicados por ID, NIT/CC, Teléfono 10d o Correo)
  const handleAddCliente = (nuevo: Cliente, opciones?: { allowShorterName?: boolean }): Cliente => {
    markLocalMutation();
    const { exactMatch } = buscarCoincidenciasCliente(nuevo, clientes);

    if (exactMatch) {
      const { clienteActualizado, huboCambios } = enriquecerClienteExistente(exactMatch, nuevo, opciones);
      if (huboCambios) {
        const updatedList = clientes.map(c => c.id === exactMatch.id ? clienteActualizado : c);
        setClientes(updatedList);
        StorageService.saveClientes(updatedList);

        // Propagar datos actualizados del cliente en cotizaciones en memoria
        setCotizaciones(prev => {
          const updatedCots = prev.map(cot =>
            cot.cliente?.id === exactMatch.id ? { ...cot, cliente: clienteActualizado } : cot
          );
          StorageService.saveCotizaciones(updatedCots);
          return updatedCots;
        });

        CloudSyncService.saveCliente(clienteActualizado, opciones).then(() => markLocalMutation());
      }
      return clienteActualizado;
    }

    const clienteLimpio: Cliente = {
      ...nuevo,
      nombre: (nuevo.nombre || 'Cliente General').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(),
      telefono: (nuevo.telefono || '').trim(),
      nit_cc: normalizarNitCc(nuevo.nit_cc),
      correo: normalizarCorreo(nuevo.correo)
    };

    const tempId = clienteLimpio.id;
    const updated = [clienteLimpio, ...clientes];
    setClientes(updated);
    StorageService.saveClientes(updated);

    CloudSyncService.saveCliente(clienteLimpio, opciones).then((realId) => {
      markLocalMutation();
      if (realId && realId !== tempId) {
        setClientes(prev => {
          const sinDuplicado = prev.filter(c => c.id !== tempId && c.id !== realId);
          const merged = [{ ...clienteLimpio, id: realId }, ...sinDuplicado];
          StorageService.saveClientes(merged);
          return merged;
        });
        setVentasExpress(prev => {
          const upd = prev.map(v => v.cliente_id === tempId ? { ...v, cliente_id: realId } : v);
          StorageService.saveVentasExpress(upd);
          return upd;
        });
        setCotizaciones(prev => {
          const upd = prev.map(c => c.cliente?.id === tempId ? { ...c, cliente: { ...c.cliente, id: realId } } : c);
          StorageService.saveCotizaciones(upd);
          return upd;
        });
      }
    });

    return clienteLimpio;
  };

  // Handlers para Producción Interna / Pruebas / Exhibición
  const handleGuardarProduccionInterna = (nuevoRegistro: RegistroProduccionInterna, descontarStock: boolean) => {
    const updated = [nuevoRegistro, ...produccionesInternas];
    setProduccionesInternas(updated);
    StorageService.saveProduccionesInternas(updated);
    CloudSyncService.saveProduccionInterna(nuevoRegistro);

    if (descontarStock && nuevoRegistro.material_id && nuevoRegistro.peso_consumido_g > 0) {
      if (nuevoRegistro.tecnologia === 'FDM_FILAMENTO') {
        const updatedFilamentos = filamentos.map(f => {
          if (f.id === nuevoRegistro.material_id) {
            const nuevoStock = Math.max(0, Math.round(((f.stock_actual_g || 1000) - nuevoRegistro.peso_consumido_g) * 10) / 10);
            return { ...f, stock_actual_g: nuevoStock };
          }
          return f;
        });
        setFilamentos(updatedFilamentos);
        StorageService.saveFilamentos(updatedFilamentos);
        const filAfectado = updatedFilamentos.find(f => f.id === nuevoRegistro.material_id);
        if (filAfectado) {
          CloudSyncService.saveFilamento(filAfectado);
          dispararAlertasStockBajo({
            filamentosAfectados: [filAfectado],
            origenNota: `Prod. Interna: ${nuevoRegistro.nombre_pieza}`
          });
        }
      } else {
        const updatedResinas = resinas.map(r => {
          if (r.id === nuevoRegistro.material_id) {
            const nuevoPeso = Math.max(0, Math.round(((r.peso_g || 1000) - nuevoRegistro.peso_consumido_g) * 10) / 10);
            return { ...r, peso_g: nuevoPeso };
          }
          return r;
        });
        setResinas(updatedResinas);
        StorageService.saveResinas(updatedResinas);
        const resAfectada = updatedResinas.find(r => r.id === nuevoRegistro.material_id);
        if (resAfectada) {
          CloudSyncService.saveResina(resAfectada);
          dispararAlertasStockBajo({
            resinasAfectadas: [resAfectada],
            origenNota: `Prod. Interna: ${nuevoRegistro.nombre_pieza}`
          });
        }
      }
    }
    toast.success(`Pieza "${nuevoRegistro.nombre_pieza}" registrada en producción interna.`);
    requestScrollToPageTop('smooth');
  };

  const handleEliminarProduccionInterna = (id: string) => {
    const updated = produccionesInternas.filter(p => p.id !== id);
    setProduccionesInternas(updated);
    StorageService.saveProduccionesInternas(updated);
    CloudSyncService.deleteProduccionInterna(id);
    toast.info('Registro de producción interna eliminado.');
  };

  const handleUpdateProductosStock = (items: ProductoStock[]) => {
    markLocalMutation('stock');
    const prevById = new Map(productosStock.map(p => [p.id, p]));
    const nextIds = new Set(items.map(p => p.id));
    const changedItems = items.filter(prod => {
      const prev = prevById.get(prod.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(prod);
    });
    const removedItems = productosStock.filter(p => !nextIds.has(p.id));

    setProductosStock(items);
    StorageService.saveProductosStock(items);
    runAlertAutoCloseReconciliation({ productosStock: items });

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changedItems.map(prod => CloudSyncService.saveProductoStock(prod)),
        ...removedItems.map(rem => CloudSyncService.deleteProductoStock(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('stock'));
      }
    }
    requestScrollToPageTop('smooth');
  };

  const handleDeleteProductoStock = async (id: string, _nombre?: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('stock');
    const prevStock = productosStock;
    const updated = productosStock.filter(p => p.id !== id);
    setProductosStock(updated);
    StorageService.saveProductosStock(updated);
    runAlertAutoCloseReconciliation({ productosStock: updated });

    if (!CloudSyncService.isAvailable()) {
      return { success: true };
    }

    const res = await CloudSyncService.deleteProductoStock(id);
    markLocalMutation('stock');
    if (!res.success) {
      // Rollback local si Supabase rechazó la eliminación
      setProductosStock(prevStock);
      StorageService.saveProductosStock(prevStock);
      runAlertAutoCloseReconciliation({ productosStock: prevStock });
      return { success: false, error: res.error || 'No se pudo eliminar el producto en Supabase.' };
    }

    return { success: true };
  };

  const handleUpdateResinas = (nextResinas: Resina[]) => {
    markLocalMutation('catalogo');
    const prevById = new Map(resinas.map(r => [r.id, r]));
    const nextIds = new Set(nextResinas.map(r => r.id));
    const changed = nextResinas.filter(r => {
      const prev = prevById.get(r.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(r);
    });
    const removed = resinas.filter(r => !nextIds.has(r.id));

    setResinas(nextResinas);
    StorageService.saveResinas(nextResinas);
    recalcularCotizacionesNoAceptadas(nextResinas, filamentos, insumos, maquinas, personal, config);

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changed.map(r => CloudSyncService.saveResina(r)),
        ...removed.map(rem => CloudSyncService.deleteResina(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('catalogo'));
      }
    }
  };

  const handleDeleteResina = async (id: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('catalogo');
    const prev = resinas;
    const updated = resinas.filter(r => r.id !== id);
    setResinas(updated);
    StorageService.saveResinas(updated);
    recalcularCotizacionesNoAceptadas(updated, filamentos, insumos, maquinas, personal, config);

    if (!CloudSyncService.isAvailable()) return { success: true };

    const ok = await CloudSyncService.deleteResina(id);
    markLocalMutation('catalogo');
    if (!ok) {
      setResinas(prev);
      StorageService.saveResinas(prev);
      recalcularCotizacionesNoAceptadas(prev, filamentos, insumos, maquinas, personal, config);
      return { success: false, error: 'No se pudo eliminar la resina en Supabase.' };
    }
    return { success: true };
  };

  const handleUpdateFilamentos = (nextFilamentos: Filamento[]) => {
    markLocalMutation('catalogo');
    const prevById = new Map(filamentos.map(f => [f.id, f]));
    const nextIds = new Set(nextFilamentos.map(f => f.id));
    const changed = nextFilamentos.filter(f => {
      const prev = prevById.get(f.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(f);
    });
    const removed = filamentos.filter(f => !nextIds.has(f.id));

    setFilamentos(nextFilamentos);
    StorageService.saveFilamentos(nextFilamentos);
    recalcularCotizacionesNoAceptadas(resinas, nextFilamentos, insumos, maquinas, personal, config);

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changed.map(f => CloudSyncService.saveFilamento(f)),
        ...removed.map(rem => CloudSyncService.deleteFilamento(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('catalogo'));
      }
    }
  };

  const handleDeleteFilamento = async (id: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('catalogo');
    const prev = filamentos;
    const updated = filamentos.filter(f => f.id !== id);
    setFilamentos(updated);
    StorageService.saveFilamentos(updated);
    recalcularCotizacionesNoAceptadas(resinas, updated, insumos, maquinas, personal, config);

    if (!CloudSyncService.isAvailable()) return { success: true };

    const ok = await CloudSyncService.deleteFilamento(id);
    markLocalMutation('catalogo');
    if (!ok) {
      setFilamentos(prev);
      StorageService.saveFilamentos(prev);
      recalcularCotizacionesNoAceptadas(resinas, prev, insumos, maquinas, personal, config);
      return { success: false, error: 'No se pudo eliminar el filamento en Supabase.' };
    }
    return { success: true };
  };

  const handleUpdateInsumos = (nextInsumos: Insumo[]) => {
    markLocalMutation('catalogo');
    const prevById = new Map(insumos.map(i => [i.id, i]));
    const nextIds = new Set(nextInsumos.map(i => i.id));
    const changed = nextInsumos.filter(i => {
      const prev = prevById.get(i.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(i);
    });
    const removed = insumos.filter(i => !nextIds.has(i.id));

    setInsumos(nextInsumos);
    StorageService.saveInsumos(nextInsumos);
    recalcularCotizacionesNoAceptadas(resinas, filamentos, nextInsumos, maquinas, personal, config);

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changed.map(i => CloudSyncService.saveInsumo(i)),
        ...removed.map(rem => CloudSyncService.deleteInsumo(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('catalogo'));
      }
    }
  };

  const handleDeleteInsumo = async (id: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('catalogo');
    const prev = insumos;
    const updated = insumos.filter(i => i.id !== id);
    setInsumos(updated);
    StorageService.saveInsumos(updated);
    recalcularCotizacionesNoAceptadas(resinas, filamentos, updated, maquinas, personal, config);

    if (!CloudSyncService.isAvailable()) return { success: true };

    const ok = await CloudSyncService.deleteInsumo(id);
    markLocalMutation('catalogo');
    if (!ok) {
      setInsumos(prev);
      StorageService.saveInsumos(prev);
      recalcularCotizacionesNoAceptadas(resinas, filamentos, prev, maquinas, personal, config);
      return { success: false, error: 'No se pudo eliminar el insumo en Supabase.' };
    }
    return { success: true };
  };

  const handleGuardarVentaExpress = async (nuevaVenta: VentaExpress) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const creadorCanonico = normalizeOwnerName(nuevaVenta.creado_por) || normalizeOwnerName(activeOperator) || '';
    const creadorId = nuevaVenta.creado_por_id || resolveOwnerId(creadorCanonico, usuariosTaller) || currentUser?.id;
    const itemsNorm = normalizeVentaItems(nuevaVenta);
    const summary = summarizeVentaItems(itemsNorm);
    const totalNum = Math.max(0, Number(nuevaVenta.total) || summary.totalBruto);
    const abonoNum = Math.max(0, Number(nuevaVenta.abono) || 0);
    const saldoCalc = Math.max(0, totalNum - abonoNum);
    const esFiadoFinal = Boolean(nuevaVenta.es_fiado || nuevaVenta.estado_pago === 'Fiado / Crédito') && saldoCalc > 0;
    const estadoPagoFinal = resolveEstadoPagoPOS({ total: totalNum, abono: abonoNum, esFiado: esFiadoFinal });

    const modoStock = resolveModoDescuentoStockPOS(nuevaVenta);
    const debeDescontarAhora = debeDescontarStockDefinitivo({
      ...nuevaVenta,
      total: totalNum,
      abono: abonoNum,
      saldo_pendiente: saldoCalc,
      estado_pago: estadoPagoFinal,
      modo_descuento_stock: modoStock
    });
    const primerItemOT = itemsNorm.find(it => it.requiere_ot);

    let ventaFinal: VentaExpress = {
      ...nuevaVenta,
      foto_url: summary.primeraFoto || nuevaVenta.foto_url,
      nombre_producto: summary.nombreResumen || nuevaVenta.nombre_producto,
      items: itemsNorm,
      estado_entrega: summary.estadoEntregaGlobal,
      cantidad_entregada_total: summary.cantidadEntregadaTotal,
      cantidad_pendiente_total: summary.cantidadPendienteTotal,
      cantidad_vendida: summary.cantidadTotal,
      total: totalNum,
      abono: abonoNum,
      saldo_pendiente: saldoCalc,
      estado_pago: estadoPagoFinal,
      es_fiado: esFiadoFinal,
      requiere_ot: summary.requiereOT,
      estado_diseno: primerItemOT?.estado_diseno || nuevaVenta.estado_diseno,
      enlace_diseno: primerItemOT?.enlace_diseno || nuevaVenta.enlace_diseno,
      notas_diseno: primerItemOT?.notas_diseno || nuevaVenta.notas_diseno,
      creado_por: creadorCanonico,
      creado_por_id: creadorId,
      ultima_actividad_at: nowIso,
      modo_descuento_stock: modoStock,
      descontar_stock: modoStock !== 'ninguno' || itemsNorm.some(it => Boolean(it.producto_stock_id)),
      stock_descontado_definitivo: debeDescontarAhora || itemsNorm.some(it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0),
      estado_revision: nuevaVenta.estado_revision || 'pendiente'
    };

    // Conciliación y descuento definitivo de stock físico exacto (soporta entrega parcial y multi-producto)
    const ajustesStock = modoStock === 'parcial_al_liquidar' && saldoCalc > 0
      ? []
      : calcularAjustesStockMultiItemPOS(undefined, ventaFinal);
    if (ajustesStock.length > 0) {
      const ajustesMap = new Map<string, number>();
      ajustesStock.forEach(aj => {
        ajustesMap.set(aj.productoId, (ajustesMap.get(aj.productoId) || 0) + aj.deltaStock);
      });
      const updatedStock = productosStock.map(p => {
        const delta = ajustesMap.get(p.id);
        if (!delta) return p;
        return { ...p, stock_actual: Math.max(0, (p.stock_actual || 0) + delta), fecha_actualizacion: nowIso };
      });
      setProductosStock(updatedStock);
      StorageService.saveProductosStock(updatedStock);
      ajustesMap.forEach((_, prodId) => {
        const prodAfectado = updatedStock.find(p => p.id === prodId);
        if (prodAfectado) CloudSyncService.saveProductoStock(prodAfectado);
      });
    }

    // Asegurar cliente vinculado sin duplicados antes de generar OTs o guardar venta
    if (ventaFinal.cliente_nombre?.trim()) {
      const cliCanonic = handleAddCliente({
        id: ventaFinal.cliente_id || `cli-${Date.now()}`,
        codigo: clientes.length + 1,
        nombre: ventaFinal.cliente_nombre.trim(),
        telefono: ventaFinal.cliente_telefono?.trim() || '',
        nit_cc: ventaFinal.cliente_nit_cc || '',
        correo: ventaFinal.cliente_correo || ''
      });
      ventaFinal.cliente_id = cliCanonic.id;
      ventaFinal.cliente_nombre = cliCanonic.nombre;
      if (cliCanonic.telefono) ventaFinal.cliente_telefono = cliCanonic.telefono;
      if (cliCanonic.nit_cc) ventaFinal.cliente_nit_cc = cliCanonic.nit_cc;
      if (cliCanonic.correo) ventaFinal.cliente_correo = cliCanonic.correo;
    }

    // Generar 1 OT separada y enlazada por cada producto pendiente de producción
    const itemsPendientesOT = itemsNorm.filter(it => it.requiere_ot && Math.max(0, it.cantidad - it.cantidad_entregada) > 0);
    const nuevasOTsGeneradas: OrdenTrabajo[] = [];
    if (itemsPendientesOT.length > 0) {
      const runningOrders = [...StorageService.getOrdenes()];
      const grupoId = ventaFinal.id;
      const pagoAllocations = distribuirPagoEntreItemsOT(itemsPendientesOT, ventaFinal.total, ventaFinal.abono);

      itemsPendientesOT.forEach((itemPend, idx) => {
        const numOT = StorageService.getNextOTNumber(runningOrders);
        const otId = `ot-pos-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
        const cantFaltante = Math.max(1, itemPend.cantidad - itemPend.cantidad_entregada);
        const pagoAlloc = pagoAllocations[idx] || {
          precioOT: itemPend.subtotal,
          abonoOT: 0,
          saldoOT: itemPend.subtotal,
          estadoPagoOT: 'Pendiente' as const
        };
        const estadoPagoOT: EstadoPago = esFiadoFinal && pagoAlloc.saldoOT > 0
          ? 'Fiado / Crédito'
          : pagoAlloc.estadoPagoOT;

        const nuevaOT: OrdenTrabajo = {
          id: otId,
          numero_ot: numOT,
          cotizacion_id: '',
          cotizacion_numero: ventaFinal.numero_venta,
          pos_venta_id: ventaFinal.id,
          pos_item_id: itemPend.id,
          grupo_vinculado_id: grupoId,
          grupo_vinculado_indice: idx + 1,
          grupo_vinculado_total: itemsPendientesOT.length,
          cliente_id: ventaFinal.cliente_id,
          cliente_nombre: ventaFinal.cliente_nombre,
          cliente_telefono: ventaFinal.cliente_telefono,
          item_nombre: itemPend.nombre_producto,
          cantidad: cantFaltante,
          estado: 'En Cola',
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          vendedor_responsable: creadorCanonico || undefined,
          vendedor_responsable_id: creadorId || undefined,
          ultima_actividad_at: nowIso,
          fecha_creacion: nowIso,
          tiempo_impresion_min: 120,
          tiempo_armado_min: 15,
          tiempo_pintura_min: 30,
          resina_nombre: 'Anycubic Standard Grey',
          maquina_nombre: 'Anycubic MONO 4',
          va_pintado: true,
          tiene_empaque: true,
          detalles_tecnicos: `Venta POS Express ${ventaFinal.numero_venta} (Lote ${idx + 1}/${itemsPendientesOT.length} • Entregado mostrador: ${itemPend.cantidad_entregada}/${itemPend.cantidad})${ventaFinal.notas ? ` | Notas: ${ventaFinal.notas}` : ''}${itemPend.notas_diseno ? ` | Req. Diseño: ${itemPend.notas_diseno}` : ''}`,
          imagen_url: itemPend.foto_url || ventaFinal.foto_url || undefined,
          precio_cobrado: pagoAlloc.precioOT,
          es_proyecto_rapido: true,
          stl_estado: itemPend.estado_diseno === 'requiere_nuevo' ? 'Modelado Pendiente' : 'Diseñado por Germán',
          stl_modelador: 'Germán',
          stl_operador: 'Juan',
          stl_url: itemPend.enlace_diseno || ventaFinal.enlace_diseno || undefined,
          stl_notas: itemPend.notas_diseno || ventaFinal.notas_diseno || undefined,
          estado_pago: estadoPagoOT,
          abono: pagoAlloc.abonoOT,
          saldo_pendiente: pagoAlloc.saldoOT,
          metodo_pago: ventaFinal.metodo_pago,
          referencia_pago: ventaFinal.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url,
          comprobante_pago: ventaFinal.referencia_pago || ventaFinal.comprobante_url
        };

        runningOrders.unshift(nuevaOT);
        nuevasOTsGeneradas.push(nuevaOT);
      });

      ventaFinal = {
        ...ventaFinal,
        ot_ids: nuevasOTsGeneradas.map(o => o.id),
        ot_numeros: nuevasOTsGeneradas.map(o => o.numero_ot),
        ot_id: nuevasOTsGeneradas[0]?.id,
        ot_numero: nuevasOTsGeneradas[0]?.numero_ot,
        items: itemsNorm.map(it => {
          const matchOT = nuevasOTsGeneradas.find(o => o.pos_item_id === it.id);
          return matchOT ? { ...it, ot_id: matchOT.id, ot_numero: matchOT.numero_ot } : it;
        })
      };

      const updatedOTs = [...nuevasOTsGeneradas, ...ordenes];
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);
      nuevasOTsGeneradas.forEach(otGen => StorageService.markEntityMutated('orden', otGen.numero_ot, otGen));
    }

    const updated = [ventaFinal, ...ventasExpress];
    setVentasExpress(updated);
    StorageService.saveVentasExpress(updated);
    StorageService.markEntityMutated('venta', ventaFinal.id, ventaFinal);

    // Secuencia síncrona estricta en nube: OTs -> Ledger -> Venta Express (evita race condition Realtime)
    setSavingCloudLabel(`Guardando ${ventaFinal.numero_venta}...`);
    try {
      let otFailed = false;
      for (const otGen of nuevasOTsGeneradas) {
        const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otGen);
        if (!otRes.success) otFailed = true;
      }

      let ledgerRes: { success: boolean; error?: string; isBusinessError?: boolean } = { success: true };
      if (Number(ventaFinal.abono) > 0) {
        ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          pos_venta_id: ventaFinal.id,
          numero_venta: ventaFinal.numero_venta,
          orden_trabajo_id: ventaFinal.ot_id || ventaFinal.ot_numero || undefined,
          numero_ot: ventaFinal.ot_numero,
          nuevoAbonoTotal: Number(ventaFinal.abono),
          metodo_pago: ventaFinal.metodo_pago || 'Bre-B',
          referencia_pago: ventaFinal.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url || null,
          cliente_id: ventaFinal.cliente_id,
          cliente_nombre: ventaFinal.cliente_nombre,
          origen_modulo: 'pos',
          nota: `Abono inicial de $${Number(ventaFinal.abono).toLocaleString('es-CO')} en Venta ${ventaFinal.numero_venta} (${ventaFinal.nombre_producto})`
        });
      }

      const res = await CloudSyncService.saveVentaExpress(ventaFinal);
      markLocalMutation('venta_express');
      if (ledgerRes.isBusinessError) {
        toast.error(`⛔ Regla contable en ${ventaFinal.numero_venta}: ${ledgerRes.error}`);
      } else if (!res?.success || !ledgerRes.success || otFailed) {
        const detalleErr = (!res?.success && res?.error) || ledgerRes.error || 'Cola pendiente en este dispositivo';
        toast.warning(`Venta ${ventaFinal.numero_venta} guardada localmente. Pendiente en nube (usa "Reintentar"): ${detalleErr}`);
      } else {
        StorageService.clearEntityMutation('venta', ventaFinal.id);
        StorageService.clearEntityMutation('venta', ventaFinal.numero_venta);
        toast.success(`Venta ${ventaFinal.numero_venta} registrada y sincronizada en la nube.`);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  const handleActualizarVentaExpress = async (
    ventaActualizada: VentaExpress,
    opciones?: { origen?: 'edicion' | 'abono' | 'revision' }
  ) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const origen = opciones?.origen || 'edicion';
    const prevVenta = ventasExpress.find(v => v.id === ventaActualizada.id);
    let ventaFinal: VentaExpress = { ...ventaActualizada };
    const otsParaGuardarEnNube: OrdenTrabajo[] = [];

    // Caso 1: Solo actualización de estado de revisión interna (sin tocar valores financieros ni stock)
    if (origen === 'revision' && prevVenta) {
      ventaFinal = {
        ...prevVenta,
        estado_revision: ventaActualizada.estado_revision || prevVenta.estado_revision || 'pendiente',
        revisado_por: ventaActualizada.revisado_por ?? prevVenta.revisado_por,
        revisado_at: ventaActualizada.revisado_at ?? prevVenta.revisado_at
      };
      const updatedRev = ventasExpress.map(v => (v.id === ventaFinal.id ? ventaFinal : v));
      setVentasExpress(updatedRev);
      StorageService.saveVentasExpress(updatedRev);
      StorageService.markEntityMutated('venta', ventaFinal.id, ventaFinal);
      setSavingCloudLabel(`Guardando revisión ${ventaFinal.numero_venta}...`);
      try {
        const revRes = await CloudSyncService.saveVentaExpress(ventaFinal);
        markLocalMutation('venta_express');
        if (!revRes?.success) {
          toast.warning(`Revisión de ${ventaFinal.numero_venta} guardada localmente; pendiente en nube (usa "Reintentar").`);
        }
      } finally {
        setSavingCloudLabel(null);
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
      }
      return;
    }

    // Caso 2: Abono / corrección de pago -> NO recalcula total, IVA, producto, tarifa ni cantidad
    if (origen === 'abono' && prevVenta) {
      const nuevoAbonoVal = Math.max(0, Number(ventaActualizada.abono) || 0);
      const totalFijo = Number(prevVenta.total) || 0;
      const saldoNuevo = Math.max(0, totalFijo - nuevoAbonoVal);
      const esFiadoFinal = saldoNuevo > 0 && Boolean(ventaActualizada.es_fiado ?? (ventaActualizada.estado_pago === 'Fiado / Crédito' || prevVenta.es_fiado));
      const estadoPagoNuevo = resolveEstadoPagoPOS({
        total: totalFijo,
        abono: nuevoAbonoVal,
        esFiado: esFiadoFinal
      });

      ventaFinal = {
        ...prevVenta,
        abono: nuevoAbonoVal,
        saldo_pendiente: saldoNuevo,
        estado_pago: estadoPagoNuevo,
        es_fiado: esFiadoFinal,
        ultima_actividad_at: nowIso,
        metodo_pago: ventaActualizada.metodo_pago || prevVenta.metodo_pago,
        referencia_pago:
          ventaActualizada.referencia_pago !== undefined
            ? ventaActualizada.referencia_pago
            : prevVenta.referencia_pago,
        comprobante_url:
          ventaActualizada.comprobante_url !== undefined
            ? ventaActualizada.comprobante_url
            : prevVenta.comprobante_url,
        fecha_prometida_pago: saldoNuevo > 0 ? (ventaActualizada.fecha_prometida_pago ?? prevVenta.fecha_prometida_pago) : undefined
      };
    } else {
      // Caso 3: Edición completa -> recalcula ítems, subtotal, IVA, saldo y estado de pago
      const itemsNorm = normalizeVentaItems(ventaFinal);
      const summary = summarizeVentaItems(itemsNorm);
      const totalNum = Math.max(0, Number(ventaFinal.total) || summary.totalBruto);
      const abonoNum = Math.max(0, Number(ventaFinal.abono) || 0);
      const ivaPct = Math.max(0, Number(ventaFinal.iva_porcentaje) || 0);
      const subtotalCalc = ivaPct > 0 ? Math.round(totalNum / (1 + ivaPct / 100)) : totalNum;
      const ivaMontoCalc = totalNum - subtotalCalc;
      const saldoCalc = Math.max(0, totalNum - abonoNum);
      const esFiadoFinal = saldoCalc > 0 && Boolean(ventaFinal.es_fiado || ventaFinal.estado_pago === 'Fiado / Crédito');
      const estadoCalc = resolveEstadoPagoPOS({
        total: totalNum,
        abono: abonoNum,
        esFiado: esFiadoFinal
      });
      const primerItemOT = itemsNorm.find(it => it.requiere_ot);

      ventaFinal = {
        ...ventaFinal,
        foto_url: summary.primeraFoto || ventaFinal.foto_url,
        nombre_producto: summary.nombreResumen || ventaFinal.nombre_producto,
        items: itemsNorm,
        estado_entrega: summary.estadoEntregaGlobal,
        cantidad_entregada_total: summary.cantidadEntregadaTotal,
        cantidad_pendiente_total: summary.cantidadPendienteTotal,
        cantidad_vendida: summary.cantidadTotal,
        requiere_ot: summary.requiereOT,
        estado_diseno: primerItemOT?.estado_diseno || ventaFinal.estado_diseno,
        enlace_diseno: primerItemOT?.enlace_diseno || ventaFinal.enlace_diseno,
        notas_diseno: primerItemOT?.notas_diseno || ventaFinal.notas_diseno,
        creado_por: normalizeOwnerName(ventaFinal.creado_por) ?? (normalizeOwnerName(prevVenta?.creado_por) || ''),
        creado_por_id: ventaFinal.creado_por_id ?? resolveOwnerId(ventaFinal.creado_por, usuariosTaller) ?? prevVenta?.creado_por_id,
        ultima_actividad_at: nowIso,
        total: totalNum,
        abono: abonoNum,
        subtotal: subtotalCalc,
        iva_porcentaje: ivaPct,
        iva_monto: ivaMontoCalc,
        saldo_pendiente: saldoCalc,
        estado_pago: estadoCalc,
        es_fiado: esFiadoFinal
      };
    }

    const modoStock = resolveModoDescuentoStockPOS(ventaFinal);
    const stockDescontadoAhora = debeDescontarStockDefinitivo({ ...ventaFinal, modo_descuento_stock: modoStock });
    ventaFinal = {
      ...ventaFinal,
      modo_descuento_stock: modoStock,
      descontar_stock: modoStock !== 'ninguno' || (ventaFinal.items || []).some(it => Boolean(it.producto_stock_id)),
      stock_descontado_definitivo: stockDescontadoAhora || (ventaFinal.items || []).some(it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0)
    };

    // Conciliación estricta de productos_stock (soporta inmediato, parcial_al_liquidar, multi-item y edición)
    const ajustesStock = calcularAjusteStockEdicionPOS(prevVenta, ventaFinal);
    if (ajustesStock.length > 0) {
      const ajustesMap = new Map<string, number>();
      ajustesStock.forEach(aj => {
        ajustesMap.set(aj.productoId, (ajustesMap.get(aj.productoId) || 0) + aj.deltaStock);
      });
      const updatedStock = productosStock.map(p => {
        const delta = ajustesMap.get(p.id);
        if (!delta) return p;
        return {
          ...p,
          stock_actual: Math.max(0, (p.stock_actual || 0) + delta),
          fecha_actualizacion: nowIso,
        };
      });
      setProductosStock(updatedStock);
      StorageService.saveProductosStock(updatedStock);
      ajustesMap.forEach((_, prodId) => {
        const prodAfectado = updatedStock.find(p => p.id === prodId);
        if (prodAfectado) CloudSyncService.saveProductoStock(prodAfectado);
      });
    }

    // Sincronizar / generar OTs enlazadas por cada ítem pendiente del POS (incluye armonía de pagos con OTs ya entregadas)
    const itemsFinalNorm = normalizeVentaItems(ventaFinal);
    const itemsPendientes = itemsFinalNorm.filter(it => it.requiere_ot && Math.max(0, it.cantidad - it.cantidad_entregada) > 0);
    const existingSiblingOTs = ordenes.filter(o => otMatchesVenta(o, ventaFinal));

    if (itemsPendientes.length > 0 || existingSiblingOTs.length > 0) {
      const runningOrders = [...StorageService.getOrdenes()];
      const newlyCreatedOTs: OrdenTrabajo[] = [];
      const pagoAllocs = distribuirPagoEntreItemsOT(itemsPendientes, ventaFinal.total, ventaFinal.abono);
      const grupoTotal = Math.max(itemsPendientes.length, existingSiblingOTs.length);
      const itemsUpdated = [...itemsFinalNorm];

      itemsPendientes.forEach((itemPend, idx) => {
        const matchExisting = existingSiblingOTs.find(o =>
          (itemPend.ot_id && o.id === itemPend.ot_id) ||
          (o.pos_item_id && o.pos_item_id === itemPend.id) ||
          (existingSiblingOTs.length === 1 && !o.pos_item_id && itemsPendientes.length === 1)
        );
        if (!matchExisting) {
          const numOT = StorageService.getNextOTNumber(runningOrders);
          const otId = `ot-pos-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
          const cantFaltante = Math.max(1, itemPend.cantidad - itemPend.cantidad_entregada);
          const alloc = pagoAllocs[idx] || { precioOT: itemPend.subtotal, abonoOT: 0, saldoOT: itemPend.subtotal, estadoPagoOT: 'Pendiente' as const };
          const estadoPagoOT: EstadoPago = ventaFinal.es_fiado && alloc.saldoOT > 0 ? 'Fiado / Crédito' : alloc.estadoPagoOT;

          const nuevaOT: OrdenTrabajo = {
            id: otId,
            numero_ot: numOT,
            cotizacion_id: '',
            cotizacion_numero: ventaFinal.numero_venta,
            pos_venta_id: ventaFinal.id,
            pos_item_id: itemPend.id,
            grupo_vinculado_id: ventaFinal.id,
            grupo_vinculado_indice: idx + 1,
            grupo_vinculado_total: grupoTotal,
            cliente_id: ventaFinal.cliente_id,
            cliente_nombre: ventaFinal.cliente_nombre,
            cliente_telefono: ventaFinal.cliente_telefono,
            item_nombre: itemPend.nombre_producto,
            cantidad: cantFaltante,
            estado: 'En Cola',
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: normalizeOwnerName(ventaFinal.creado_por) || undefined,
            vendedor_responsable_id: ventaFinal.creado_por_id || resolveOwnerId(ventaFinal.creado_por, usuariosTaller),
            ultima_actividad_at: nowIso,
            fecha_creacion: nowIso,
            tiempo_impresion_min: 120,
            tiempo_armado_min: 15,
            tiempo_pintura_min: 30,
            resina_nombre: 'Anycubic Standard Grey',
            maquina_nombre: 'Anycubic MONO 4',
            va_pintado: true,
            tiene_empaque: true,
            detalles_tecnicos: `Venta POS Express ${ventaFinal.numero_venta} (Lote ${idx + 1}/${grupoTotal})${ventaFinal.notas ? ` | Notas: ${ventaFinal.notas}` : ''}${itemPend.notas_diseno ? ` | Req. Diseño: ${itemPend.notas_diseno}` : ''}`,
            imagen_url: itemPend.foto_url || ventaFinal.foto_url || undefined,
            precio_cobrado: alloc.precioOT,
            es_proyecto_rapido: true,
            stl_estado: itemPend.estado_diseno === 'requiere_nuevo' ? 'Modelado Pendiente' : 'Diseñado por Germán',
            stl_modelador: 'Germán',
            stl_operador: 'Juan',
            stl_url: itemPend.enlace_diseno || ventaFinal.enlace_diseno || undefined,
            stl_notas: itemPend.notas_diseno || ventaFinal.notas_diseno || undefined,
            estado_pago: estadoPagoOT,
            abono: alloc.abonoOT,
            saldo_pendiente: alloc.saldoOT,
            metodo_pago: ventaFinal.metodo_pago,
            referencia_pago: ventaFinal.referencia_pago,
            comprobante_url: ventaFinal.comprobante_url,
            comprobante_pago: ventaFinal.referencia_pago || ventaFinal.comprobante_url
          };
          runningOrders.unshift(nuevaOT);
          newlyCreatedOTs.push(nuevaOT);
          otsParaGuardarEnNube.push(nuevaOT);
          const itemIdx = itemsUpdated.findIndex(x => x.id === itemPend.id);
          if (itemIdx !== -1) {
            itemsUpdated[itemIdx] = { ...itemsUpdated[itemIdx], ot_id: otId, ot_numero: numOT };
          }
        }
      });

      // Preparar TODAS las OTs del pedido (existentes + nuevas) y distribuir el pago de forma armónica
      const allPosSiblingsBase: OrdenTrabajo[] = [
        ...existingSiblingOTs.map(o => {
          const itemIdx = itemsPendientes.findIndex(it =>
            (it.ot_id && it.ot_id === o.id) ||
            (o.pos_item_id && o.pos_item_id === it.id) ||
            (existingSiblingOTs.length === 1 && itemsPendientes.length === 1)
          );
          const itemMatch = itemIdx !== -1 ? itemsPendientes[itemIdx] : undefined;
          const alloc = itemIdx !== -1 ? pagoAllocs[itemIdx] : undefined;
          return {
            ...o,
            precio_cobrado: alloc ? alloc.precioOT : (existingSiblingOTs.length === 1 ? ventaFinal.total : o.precio_cobrado),
            pos_venta_id: ventaFinal.id,
            pos_item_id: o.pos_item_id || itemMatch?.id,
            grupo_vinculado_id: o.grupo_vinculado_id || ventaFinal.id,
            grupo_vinculado_indice: itemIdx !== -1 ? itemIdx + 1 : o.grupo_vinculado_indice,
            grupo_vinculado_total: grupoTotal,
            cliente_nombre: ventaFinal.cliente_nombre,
            cliente_telefono: ventaFinal.cliente_telefono,
            item_nombre: itemMatch ? itemMatch.nombre_producto : (existingSiblingOTs.length === 1 ? ventaFinal.nombre_producto : o.item_nombre),
            cantidad: itemMatch ? Math.max(1, itemMatch.cantidad - itemMatch.cantidad_entregada) : o.cantidad,
            imagen_url: itemMatch?.foto_url || ventaFinal.foto_url || o.imagen_url,
            stl_estado: (itemMatch?.estado_diseno || ventaFinal.estado_diseno) === 'requiere_nuevo' ? 'Modelado Pendiente' : 'Diseñado por Germán',
            stl_url: itemMatch?.enlace_diseno || ventaFinal.enlace_diseno || o.stl_url,
            stl_notas: itemMatch?.notas_diseno || ventaFinal.notas_diseno || o.stl_notas,
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: normalizeOwnerName(ventaFinal.creado_por) || o.vendedor_responsable,
            vendedor_responsable_id: ventaFinal.creado_por_id || o.vendedor_responsable_id,
            ultima_actividad_at: nowIso
          } as OrdenTrabajo;
        }),
        ...newlyCreatedOTs
      ];

      const distributedPosMap = distributeParentPaymentToOTs({
        parentTotal: ventaFinal.total,
        parentAbono: ventaFinal.abono,
        parentSaldo: ventaFinal.saldo_pendiente,
        parentEstadoPago: ventaFinal.estado_pago,
        esFiado: ventaFinal.es_fiado,
        metodoPago: ventaFinal.metodo_pago,
        referenciaPago: ventaFinal.referencia_pago,
        comprobanteUrl: ventaFinal.comprobante_url,
        comprobantePago: ventaFinal.referencia_pago || ventaFinal.comprobante_url,
        linkedOTs: allPosSiblingsBase,
        nowIso
      });

      const updatedNewOTs = newlyCreatedOTs.map(ot => distributedPosMap.get(ot.id) || ot);
      otsParaGuardarEnNube.length = 0;
      updatedNewOTs.forEach(ot => otsParaGuardarEnNube.push(ot));

      const updatedExistingOTs = ordenes.map(o => {
        const modif = distributedPosMap.get(o.id);
        if (!modif) return o;
        otsParaGuardarEnNube.push(modif);
        return modif;
      });

      const allFinalOTs = [...updatedNewOTs, ...updatedExistingOTs];
      const allSiblingIds = allFinalOTs
        .filter(o => o.pos_venta_id === ventaFinal.id)
        .map(o => ({ id: o.id, numero: o.numero_ot }));
      if (allSiblingIds.length > 0) {
        ventaFinal = {
          ...ventaFinal,
          items: itemsUpdated,
          ot_ids: allSiblingIds.map(x => x.id),
          ot_numeros: allSiblingIds.map(x => x.numero),
          ot_id: allSiblingIds[0].id,
          ot_numero: allSiblingIds[0].numero
        };
      }

      setOrdenes(allFinalOTs);
      StorageService.saveOrdenes(allFinalOTs);
      otsParaGuardarEnNube.forEach(otItem => StorageService.markEntityMutated('orden', otItem.numero_ot, otItem));
    }

    // Sincronizar también TODAS las Cuentas de Cobro vinculadas a la venta o a sus OTs
    const otsDelPedidoActual = otsParaGuardarEnNube.length > 0 ? otsParaGuardarEnNube : existingSiblingOTs;
    const matchingCCs = cuentas.filter(
      c => ventaMatchesCuenta(ventaFinal, c) || otsDelPedidoActual.some(o => otMatchesCuenta(o, c))
    );
    const matchingCC = matchingCCs[0];
    if (matchingCCs.length > 0) {
      const updatedCCs = cuentas.map(c => {
        if (!matchingCCs.some(m => m.id === c.id)) return c;
        const matchedOt = otsDelPedidoActual.find(o => o.id === c.id || otMatchesCuenta(o, c));
        const totalCC = matchedOt && otsDelPedidoActual.length > 1 ? (matchedOt.precio_cobrado || c.total) : ventaFinal.total;
        const abonoCC = matchedOt && otsDelPedidoActual.length > 1 ? (matchedOt.abono ?? 0) : ventaFinal.abono;
        const saldoCC = matchedOt && otsDelPedidoActual.length > 1 ? (matchedOt.saldo_pendiente ?? Math.max(0, totalCC - abonoCC)) : ventaFinal.saldo_pendiente;
        const estadoCC: EstadoPago = matchedOt && otsDelPedidoActual.length > 1
          ? (matchedOt.estado_pago || (saldoCC <= 0 && totalCC > 0 ? 'Pagado Total' : abonoCC > 0 ? 'Abono Parcial' : 'Pendiente'))
          : (ventaFinal.estado_pago as EstadoPago);
        const ccActualizada: CuentaCobro = {
          ...c,
          total: totalCC,
          abono: abonoCC,
          saldo_pendiente: saldoCC,
          estado_pago: estadoCC,
          metodo_pago: ventaFinal.metodo_pago || c.metodo_pago,
          referencia_pago: ventaFinal.referencia_pago !== undefined ? ventaFinal.referencia_pago : c.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url !== undefined ? ventaFinal.comprobante_url : c.comprobante_url
        };
        StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
        return ccActualizada;
      });
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
    }

    const updated = ventasExpress.map(v => v.id === ventaFinal.id ? ventaFinal : v);
    setVentasExpress(updated);
    StorageService.saveVentasExpress(updated);
    StorageService.markEntityMutated('venta', ventaFinal.id, ventaFinal);

    setSavingCloudLabel(`Guardando cambios ${ventaFinal.numero_venta}...`);
    try {
      // 1. Reconciliar Ledger Central (abonos_pagos) tanto si el abono sube, baja, pasa a $0 o cambia soporte/referencia
      const nuevoAbono = Number(ventaFinal.abono) || 0;
      const prevAbono = Number(prevVenta?.abono) || 0;
      const soporteCambioPOS =
        (ventaFinal.referencia_pago || '') !== (prevVenta?.referencia_pago || '') ||
        (ventaFinal.comprobante_url || '') !== (prevVenta?.comprobante_url || '');
      let ledgerRes: { success: boolean; error?: string; isBusinessError?: boolean } = { success: true };
      if (Math.round(nuevoAbono) !== Math.round(prevAbono) || soporteCambioPOS) {
        ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          pos_venta_id: ventaFinal.id,
          numero_venta: ventaFinal.numero_venta,
          orden_trabajo_id: ventaFinal.ot_id || ventaFinal.ot_numero,
          numero_ot: ventaFinal.ot_numero,
          cuenta_cobro_id: matchingCC?.id,
          nuevoAbonoTotal: nuevoAbono,
          metodo_pago: ventaFinal.metodo_pago || 'Bre-B',
          referencia_pago: ventaFinal.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url ?? null,
          actualizar_soporte: soporteCambioPOS,
          es_fiado: ventaFinal.es_fiado,
          cliente_id: ventaFinal.cliente_id,
          cliente_nombre: ventaFinal.cliente_nombre,
          origen_modulo: 'pos',
          nota: `Pago actualizado a $${nuevoAbono.toLocaleString('es-CO')} en POS Express ${ventaFinal.numero_venta} (${ventaFinal.nombre_producto})`
        });
      }

      // 2. Persistir Venta Express y todas las OTs vinculadas después de reconciliar el ledger
      let otFailed = false;
      for (const otMod of otsParaGuardarEnNube) {
        const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otMod);
        if (!otRes.success) otFailed = true;
      }
      const res = await CloudSyncService.saveVentaExpress(ventaFinal);
      markLocalMutation('venta_express');
      if (ledgerRes.isBusinessError) {
        toast.error(`⛔ Regla contable en ${ventaFinal.numero_venta}: ${ledgerRes.error}`);
      } else if (!res?.success || !ledgerRes.success || otFailed) {
        const detalleErr = (!res?.success && res?.error) || ledgerRes.error || 'Sincronización pendiente';
        toast.warning(`Cambios en ${ventaFinal.numero_venta} guardados localmente. Pendiente (usa "Reintentar"): ${detalleErr}`);
      } else {
        StorageService.clearEntityMutation('venta', ventaFinal.id);
        StorageService.clearEntityMutation('venta', ventaFinal.numero_venta);
        toast.success(`Venta ${ventaFinal.numero_venta} actualizada y sincronizada.`);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation({ ventasExpress: updated });
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  const revertirMaterialesDeOTs = (otsTarget: OrdenTrabajo[]) => {
    if (!otsTarget || otsTarget.length === 0) return;
    const resinasDelta = new Map<string, number>();
    const filamentosDelta = new Map<string, number>();
    const insumosDelta = new Map<string, number>();

    const nextConsumos = consumosReales.map(c => {
      if (!c.descontado_de_inventario) return c;
      const otMatch = otsTarget.find(o => o.id === c.orden_trabajo_id);
      if (!otMatch) return c;

      const gramos = Math.max(0, Number(c.material_real_g) || 0);
      if (gramos > 0 && c.material_id) {
        if (c.tecnologia === 'FDM_FILAMENTO') {
          filamentosDelta.set(c.material_id, (filamentosDelta.get(c.material_id) || 0) + gramos);
        } else {
          resinasDelta.set(c.material_id, (resinasDelta.get(c.material_id) || 0) + gramos);
        }
      }
      (c.insumos_consumidos || []).forEach(ic => {
        const key = ic.insumo_id || ic.nombre.trim().toLowerCase();
        const qty = Math.max(0, Number(ic.cantidad) || 0);
        if (key && qty > 0) {
          insumosDelta.set(key, (insumosDelta.get(key) || 0) + qty);
        }
      });
      return { ...c, descontado_de_inventario: false };
    });

    otsTarget.forEach(ot => {
      const tieneConsumoRealDesc = consumosReales.some(
        c => c.orden_trabajo_id === ot.id && c.descontado_de_inventario
      );
      if (!ot.inventario_descontado || tieneConsumoRealDesc) return;

      const cant = ot.cantidad || 1;
      const gramos = (ot.peso_estimado_g || 40) * cant;
      const esFDM =
        ot.tecnologia === 'FDM_FILAMENTO' ||
        Boolean(ot.filamento_id) ||
        Boolean(ot.maquina_nombre && ot.maquina_nombre.toLowerCase().includes('bambu'));

      if (esFDM) {
        const matchFil = filamentos.find(
          f =>
            f.id === ot.filamento_id ||
            ot.filamento_nombre?.toLowerCase().includes(f.color.toLowerCase()) ||
            `${f.marca} ${f.tipo} ${f.color}`.toLowerCase().includes((ot.filamento_nombre || ot.resina_nombre || '').toLowerCase())
        );
        if (matchFil) {
          filamentosDelta.set(matchFil.id, (filamentosDelta.get(matchFil.id) || 0) + gramos);
        }
      } else {
        const matchRes = resinas.find(
          r =>
            r.id === ot.resina_id ||
            r.resumen === ot.resina_nombre ||
            `${r.marca} ${r.tipo} ${r.color}`.toLowerCase().includes((ot.resina_nombre || '').toLowerCase())
        );
        if (matchRes) {
          resinasDelta.set(matchRes.id, (resinasDelta.get(matchRes.id) || 0) + gramos);
        }
      }

      insumos.forEach(ins => {
        const nom = ins.nombre.toLowerCase();
        if (!esFDM && (nom.includes('alcohol') || nom.includes('isoprop'))) {
          insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + 30 * cant);
        }
        (ot.lista_accesorios || []).forEach(a => {
          if ((a.insumo_id && a.insumo_id === ins.id) || a.nombre.trim().toLowerCase() === nom.trim()) {
            insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + (Number(a.cantidad) || 0) * cant);
          }
        });
        (ot.lista_empaques || []).forEach(e => {
          if ((e.insumo_id && e.insumo_id === ins.id) || e.nombre.trim().toLowerCase() === nom.trim()) {
            insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + (Number(e.cantidad) || 0) * cant);
          }
        });
        (ot.lista_pinturas || []).forEach(p => {
          if ((p.insumo_id && p.insumo_id === ins.id) || p.nombre.trim().toLowerCase() === nom.trim()) {
            insumosDelta.set(ins.id, (insumosDelta.get(ins.id) || 0) + (Number(p.cantidad_ml) || 0) * cant);
          }
        });
      });
    });

    if (resinasDelta.size > 0) {
      const updRes = resinas.map(r => {
        const d = resinasDelta.get(r.id);
        return d ? { ...r, peso_g: Math.round((r.peso_g + d) * 10) / 10 } : r;
      });
      setResinas(updRes);
      StorageService.saveResinas(updRes);
      updRes.filter(r => resinasDelta.has(r.id)).forEach(r => CloudSyncService.saveResina(r));
    }
    if (filamentosDelta.size > 0) {
      const updFil = filamentos.map(f => {
        const d = filamentosDelta.get(f.id);
        return d ? { ...f, stock_actual_g: Math.round(((f.stock_actual_g || 0) + d) * 10) / 10 } : f;
      });
      setFilamentos(updFil);
      StorageService.saveFilamentos(updFil);
      updFil.filter(f => filamentosDelta.has(f.id)).forEach(f => CloudSyncService.saveFilamento(f));
    }
    if (insumosDelta.size > 0) {
      const updIns = insumos.map(ins => {
        const d = insumosDelta.get(ins.id) ?? insumosDelta.get(ins.nombre.trim().toLowerCase());
        if (!d) return ins;
        const base = ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion;
        const nextVal = Math.round((base + d) * 100) / 100;
        return { ...ins, stock_actual: nextVal, presentacion: nextVal };
      });
      setInsumos(updIns);
      StorageService.saveInsumos(updIns);
      updIns.forEach(ins => {
        if (insumosDelta.has(ins.id) || insumosDelta.has(ins.nombre.trim().toLowerCase())) {
          CloudSyncService.saveInsumo(ins);
        }
      });
    }
    if (nextConsumos.some((c, i) => c !== consumosReales[i])) {
      setConsumosReales(nextConsumos);
      StorageService.saveConsumosReales(nextConsumos);
    }
  };

  const handleMarcarPOSEntregada = async (venta: VentaExpress) => {
    markLocalMutation('venta_express');
    const nowIso = new Date().toISOString();
    const modoStock = resolveModoDescuentoStockPOS(venta);
    let ventaEntregada: VentaExpress = {
      ...markVentaFullyDelivered(venta),
      modo_descuento_stock: modoStock,
      descontar_stock: modoStock !== 'ninguno' || (venta.items || []).some(it => Boolean(it.producto_stock_id)),
    };
    const stockDescontadoAhora = debeDescontarStockDefinitivo({ ...ventaEntregada, modo_descuento_stock: modoStock });
    ventaEntregada = {
      ...ventaEntregada,
      stock_descontado_definitivo:
        Boolean(venta.stock_descontado_definitivo) ||
        stockDescontadoAhora ||
        (ventaEntregada.items || []).some(it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0),
    };

    // Ajustar inventario físico (sin doble descuento)
    const ajustesStock = calcularAjusteStockEdicionPOS(venta, ventaEntregada);
    if (ajustesStock.length > 0) {
      const ajMap = new Map<string, number>();
      ajustesStock.forEach(a => ajMap.set(a.productoId, (ajMap.get(a.productoId) || 0) + a.deltaStock));
      const nextStock = productosStock.map(p => {
        const d = ajMap.get(p.id);
        return d ? { ...p, stock_actual: Math.max(0, (p.stock_actual || 0) + d), fecha_actualizacion: nowIso } : p;
      });
      setProductosStock(nextStock);
      StorageService.saveProductosStock(nextStock);
      ajMap.forEach((_, pid) => {
        const prodUpd = nextStock.find(p => p.id === pid);
        if (prodUpd) CloudSyncService.saveProductoStock(prodUpd);
      });
    }

    // Sincronizar OTs vinculadas si están saldadas o fiadas
    let nextOrdenes = ordenes;
    const otsLinked = ordenes.filter(
      o =>
        (o.pos_venta_id && o.pos_venta_id === venta.id) ||
        (Array.isArray(venta.ot_ids) && venta.ot_ids.includes(o.id)) ||
        (venta.ot_id && o.id === venta.ot_id) ||
        (venta.ot_numero && o.numero_ot === venta.ot_numero)
    );
    const puedeCerrarOTs =
      ventaEntregada.saldo_pendiente <= 0 ||
      Boolean(ventaEntregada.es_fiado) ||
      ventaEntregada.estado_pago === 'Fiado / Crédito';

    if (otsLinked.length > 0 && puedeCerrarOTs) {
      const otsToSync: OrdenTrabajo[] = [];
      nextOrdenes = ordenes.map(o => {
        if (otsLinked.some(l => l.id === o.id) && o.estado !== 'Entregado') {
          const updOt: OrdenTrabajo = {
            ...o,
            estado: 'Entregado',
            fecha_finalizacion: nowIso,
            ultima_actividad_at: nowIso,
          };
          otsToSync.push(updOt);
          return updOt;
        }
        return o;
      });
      if (otsToSync.length > 0) {
        setOrdenes(nextOrdenes);
        StorageService.saveOrdenes(nextOrdenes);
        otsToSync.forEach(otItem => {
          StorageService.markEntityMutated('orden', otItem.numero_ot, otItem);
          void CloudSyncService.saveOrdenTrabajoDetailed(otItem);
        });
      }
    }

    const updatedVentas = ventasExpress.map(v => (v.id === ventaEntregada.id ? ventaEntregada : v));
    setVentasExpress(updatedVentas);
    StorageService.saveVentasExpress(updatedVentas);
    StorageService.markEntityMutated('venta', ventaEntregada.id, ventaEntregada);

    setSavingCloudLabel(`Marcando ${ventaEntregada.numero_venta} como entregada...`);
    try {
      const res = await CloudSyncService.saveVentaExpress(ventaEntregada);
      markLocalMutation('venta_express');
      if (res?.success) {
        StorageService.clearEntityMutation('venta', ventaEntregada.id);
        StorageService.clearEntityMutation('venta', ventaEntregada.numero_venta);
      }
      if (isVentaExpressClosed(ventaEntregada, nextOrdenes)) {
        toast.success(`📦 ${ventaEntregada.numero_venta} entregada y pagada al 100% — movida a Entregados y Cancelados.`);
      } else if ((ventaEntregada.saldo_pendiente || 0) > 0) {
        toast.info(`📦 ${ventaEntregada.numero_venta} marcada como entregada (permanece activa en POS por saldo pendiente de $${Number(ventaEntregada.saldo_pendiente).toLocaleString('es-CO')} COP).`);
      } else {
        const otsAbiertas = nextOrdenes
          .filter(o => otMatchesVenta(o, ventaEntregada) && o.estado !== 'Entregado')
          .map(o => `${o.numero_ot} (${o.estado})`);
        toast.info(
          otsAbiertas.length > 0
            ? `📦 ${ventaEntregada.numero_venta} ya está pagada al 100%, pero permanece activa por OT(s) pendiente(s) en Taller: ${otsAbiertas.join(', ')}.`
            : `📦 ${ventaEntregada.numero_venta} marcada como entregada.`
        );
      }
      runAlertAutoCloseReconciliation({ ventasExpress: updatedVentas, ordenes: nextOrdenes });
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
  };

  const handleEliminarVentaExpress = (ventaId: string, opciones?: CancelacionPOSOptions) => {
    markLocalMutation();
    const ventaAEliminar = ventasExpress.find(v => v.id === ventaId);
    const opts: CancelacionPOSOptions = opciones || {
      modo: 'eliminar',
      devolverStock: true,
      cancelarOTs: true,
      devolverMaterialesOT: false,
      tratamientoAbono: (ventaAEliminar?.abono || 0) > 0 ? 'retener_abono' : 'purgar_prueba',
      motivo: 'Cancelación / eliminación desde POS'
    };
    const modoCancel = opts.modo || 'eliminar';

    // 1. Reponer stock físico entregado si aplica (soporta multi-producto y entrega parcial)
    if (opts.devolverStock && ventaAEliminar) {
      const restitucionMap = calcularStockEsperadoPorProductoPOS(ventaAEliminar);
      if (restitucionMap.size === 0 && ventaTieneStockDescontado(ventaAEliminar) && ventaAEliminar.producto_stock_id) {
        restitucionMap.set(ventaAEliminar.producto_stock_id, ventaAEliminar.cantidad_vendida || 1);
      }
      if (restitucionMap.size > 0) {
        const nowIso = new Date().toISOString();
        const updatedStock = productosStock.map(p => {
          const cantDevuelta = restitucionMap.get(p.id);
          if (!cantDevuelta) return p;
          return { ...p, stock_actual: (p.stock_actual || 0) + cantDevuelta, fecha_actualizacion: nowIso };
        });
        setProductosStock(updatedStock);
        StorageService.saveProductosStock(updatedStock);
        restitucionMap.forEach((_, prodId) => {
          const prodAfectado = updatedStock.find(p => p.id === prodId);
          if (prodAfectado) CloudSyncService.saveProductoStock(prodAfectado);
        });
      }
    }

    // 2. Identificar y cancelar todas las OTs hermanas vinculadas a este POS
    const otsVinculadas = ordenes.filter(o =>
      o.pos_venta_id === ventaId ||
      (ventaAEliminar?.ot_ids && ventaAEliminar.ot_ids.includes(o.id)) ||
      (ventaAEliminar?.ot_id && o.id === ventaAEliminar.ot_id) ||
      (ventaAEliminar?.ot_numero && o.numero_ot === ventaAEliminar.ot_numero)
    );
    const otIds = otsVinculadas.map(o => o.id);
    const otNumeros = otsVinculadas.map(o => o.numero_ot);

    if (opts.cancelarOTs && otsVinculadas.length > 0) {
      if (opts.devolverMaterialesOT) {
        revertirMaterialesDeOTs(otsVinculadas);
      }
      const otIdSet = new Set(otIds);
      const updatedOTs = ordenes.filter(o => !otIdSet.has(o.id));
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);

      const updatedCCs = cuentas.filter(c =>
        !otIdSet.has(c.id) &&
        !otNumeros.some(num => c.numero_cc === `CC-${num.replace(/^OT-/, '')}`)
      );
      if (updatedCCs.length !== cuentas.length) {
        setCuentas(updatedCCs);
        StorageService.saveCuentas(updatedCCs);
      }
    }

    // 3. Registrar devolución en egresos si el usuario eligió devolver abono al cliente
    const montoAbonado = Number(ventaAEliminar?.abono || 0);
    if (opts.tratamientoAbono === 'devolver_abono' && montoAbonado > 0 && ventaAEliminar) {
      void CloudSyncService.saveEgreso({
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `egr_dev_pos_${Date.now()}`,
        fecha: new Date().toISOString().slice(0, 10),
        categoria: 'DEVOLUCION_CLIENTE',
        concepto: `Devolución abono por cancelación ${ventaAEliminar.numero_venta} (${ventaAEliminar.cliente_nombre})`,
        monto: Math.round(montoAbonado),
        metodo_pago: ventaAEliminar.metodo_pago || 'Efectivo',
        proveedor_o_beneficiario: ventaAEliminar.cliente_nombre,
        registrado_por: activeOperator,
        notas: opts.motivo || `Cancelación POS ${ventaAEliminar.numero_venta}`
      });
    }

    if (modoCancel === 'archivar' && ventaAEliminar) {
      const nowIso = new Date().toISOString();
      const abonoArchivado = opts.tratamientoAbono === 'retener_abono' ? montoAbonado : 0;
      const ventaCancelada: VentaExpress = {
        ...ventaAEliminar,
        estado_pago: 'Cancelada',
        abono: abonoArchivado,
        saldo_pendiente: 0,
        es_fiado: false,
        fecha_prometida_pago: undefined,
        requiere_ot: false,
        cancelada_motivo: opts.motivo,
        cancelada_at: nowIso,
        cancelada_por: activeOperator,
        tratamiento_abono_cancelacion: opts.tratamientoAbono,
        ultima_actividad_at: nowIso
      };

      const updated = ventasExpress.map(v => (v.id === ventaId ? ventaCancelada : v));
      setVentasExpress(updated);
      StorageService.saveVentasExpress(updated);
      StorageService.markEntityMutated('venta', ventaCancelada.id, ventaCancelada);
      runAlertAutoCloseReconciliation({ ventasExpress: updated });

      void (async () => {
        await CloudSyncService.reconciliarCancelacionVentaPOS({
          id: ventaId,
          numero_venta: ventaCancelada.numero_venta,
          ot_id: ventaCancelada.ot_id,
          ot_numero: ventaCancelada.ot_numero,
          cancelarOTs: opts.cancelarOTs,
          tratamientoAbono: opts.tratamientoAbono,
          otIds,
          otNumeros
        });
        const saveRes = await CloudSyncService.saveVentaExpress(ventaCancelada);
        if (saveRes?.success) {
          StorageService.clearEntityMutation('venta', ventaCancelada.id);
          StorageService.clearEntityMutation('venta', ventaCancelada.numero_venta);
          toast.success(`🚫 Venta ${ventaCancelada.numero_venta} cancelada y archivada en Entregados y Cancelados.`);
        } else {
          toast.warning(`Venta ${ventaCancelada.numero_venta} archivada localmente. Pendiente en nube.`);
        }
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      })();
      return;
    }

    // 4. Modo Eliminar Definitivamente: remover de lista local y purgar en Supabase
    const updated = ventasExpress.filter(v => v.id !== ventaId);
    setVentasExpress(updated);
    StorageService.saveVentasExpress(updated);

    CloudSyncService.deleteVentaExpress(
      ventaId,
      ventaAEliminar?.numero_venta,
      ventaAEliminar?.ot_id,
      ventaAEliminar?.ot_numero,
      {
        cancelarOTs: opts.cancelarOTs,
        tratamientoAbono: opts.tratamientoAbono,
        otIds,
        otNumeros
      }
    ).then(res => {
      if (res && !res.success && res.error) {
        toast.warning(`Venta eliminada localmente. Pendiente en nube: ${res.error}`);
      } else {
        toast.success(`Venta ${ventaAEliminar?.numero_venta || ''} eliminada definitivamente.`);
      }
      window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
    });
  };

  const handleCancelarCotizacion = async (cotId: string, opciones: CancelacionCotizacionOptions) => {
    markLocalMutation('cotizacion');
    const targetCot = cotizaciones.find(c => c.id === cotId);
    if (!targetCot) return;

    const nowIso = new Date().toISOString();
    const otsVinculadas = ordenes.filter(
      o =>
        o.cotizacion_id === cotId ||
        (targetCot.numero_cot && o.cotizacion_numero === targetCot.numero_cot)
    );

    if (opciones.cancelarOTs && otsVinculadas.length > 0) {
      if (opciones.devolverMaterialesOT) {
        revertirMaterialesDeOTs(otsVinculadas);
      }
      const otIdSet = new Set(otsVinculadas.map(o => o.id));
      const updatedOTs = ordenes.filter(o => !otIdSet.has(o.id));
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);

      const updatedCCs = cuentas.filter(
        c =>
          c.cotizacion_id !== cotId &&
          (!targetCot.numero_cot || c.cotizacion_numero !== targetCot.numero_cot) &&
          !otIdSet.has(c.id)
      );
      if (updatedCCs.length !== cuentas.length) {
        setCuentas(updatedCCs);
        StorageService.saveCuentas(updatedCCs);
      }
    }

    const montoAbonado = Number(targetCot.abono || 0);
    if (opciones.tratamientoAbono === 'devolver_abono' && montoAbonado > 0) {
      void CloudSyncService.saveEgreso({
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `egr_dev_cot_${Date.now()}`,
        fecha: new Date().toISOString().slice(0, 10),
        categoria: 'DEVOLUCION_CLIENTE',
        concepto: `Devolución abono por cancelación Cot. ${targetCot.numero_cot} (${targetCot.cliente?.nombre || 'Cliente'})`,
        monto: Math.round(montoAbonado),
        metodo_pago: targetCot.metodo_pago || 'Efectivo',
        proveedor_o_beneficiario: targetCot.cliente?.nombre,
        registrado_por: activeOperator,
        notas: opciones.motivo
      });
    }

    const abonoArchivado = opciones.tratamientoAbono === 'retener_abono' ? montoAbonado : 0;
    const cotArchivada: Cotizacion = {
      ...targetCot,
      estado: opciones.estadoDestino,
      abono: abonoArchivado,
      saldo_pendiente: 0,
      estado_pago: abonoArchivado > 0 ? targetCot.estado_pago : 'Pendiente',
      cancelada_motivo: opciones.motivo,
      cancelada_at: nowIso,
      cancelada_por: activeOperator,
      ultima_actividad_at: nowIso
    };

    const updatedCots = cotizaciones.map(c => (c.id === cotId ? cotArchivada : c));
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);
    StorageService.markEntityMutated('cotizacion', cotArchivada.numero_cot, cotArchivada);
    runAlertAutoCloseReconciliation({ cotizaciones: updatedCots });

    setSavingCloudLabel(`Archivando ${cotArchivada.numero_cot}...`);
    try {
      await CloudSyncService.reconciliarCancelacionCotizacion({
        id: cotArchivada.id,
        numero_cot: cotArchivada.numero_cot,
        cancelarOTs: opciones.cancelarOTs,
        tratamientoAbono: opciones.tratamientoAbono
      });
      const ok = await CloudSyncService.saveCotizacion(cotArchivada);
      markLocalMutation('cotizacion');
      if (ok) {
        StorageService.clearEntityMutation('cotizacion', cotArchivada.numero_cot);
        toast.success(
          opciones.estadoDestino === 'Rechazada'
            ? `❌ Cotización ${cotArchivada.numero_cot} marcada como No Aceptada y movida a Entregados y Cancelados.`
            : `🚫 Cotización ${cotArchivada.numero_cot} cancelada y movida a Entregados y Cancelados.`
        );
      } else {
        toast.warning(`Cotización ${cotArchivada.numero_cot} archivada localmente; pendiente en nube.`);
      }
      window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
  };

  const handleEliminarCotizacion = (cotId: string, numeroCot?: string) => {
    markLocalMutation();
    const cotAEliminar = cotizaciones.find(c => c.id === cotId || (numeroCot && c.numero_cot === numeroCot));

    // GUARDIA: Una cotización aprobada o facturada no puede eliminarse por trazabilidad contable
    if (cotAEliminar) {
      const esAprobada = (cotAEliminar.estado || '').toLowerCase().includes('aprob') || (cotAEliminar.estado || '').toLowerCase().includes('factur');
      if (esAprobada) {
        toast.error(`La cotización ${cotAEliminar.numero_cot} está aprobada/facturada. No puede eliminarse para proteger la trazabilidad contable.`);
        return;
      }
    }

    // 1. Remover de cotizaciones
    const updatedCots = cotizaciones.filter(c => c.id !== cotId && (!numeroCot || c.numero_cot !== numeroCot));
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);

    // 2. Si tenía OTs generadas en taller, removerlas para no dejar órdenes huérfanas
    const numCotRef = numeroCot || cotAEliminar?.numero_cot;
    const updatedOTs = ordenes.filter(o =>
      o.cotizacion_id !== cotId &&
      (!numCotRef || o.cotizacion_numero !== numCotRef)
    );
    if (updatedOTs.length !== ordenes.length) {
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);
    }

    const updatedCCs = cuentas.filter(c =>
      c.cotizacion_id !== cotId &&
      (!numCotRef || c.cotizacion_numero !== numCotRef)
    );
    if (updatedCCs.length !== cuentas.length) {
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
    }

    // 3. Purgar en Supabase (cotización, ítems, abonos contables en abonos_pagos y OTs)
    CloudSyncService.deleteCotizacion(cotId, numCotRef).then(res => {
      if (res && !res.success && res.error) {
        toast.warning(`Cotización eliminada localmente. Pendiente en nube: ${res.error}`);
      } else {
        toast.success(`Cotización ${numCotRef || ''} y registros contables eliminados correctamente.`);
      }
    });
  };

  const handleEliminarCuentaCobro = (cuentaId: string) => {
    const cuentaAEliminar = cuentas.find(c => c.id === cuentaId);
    const updated = cuentas.filter(c => c.id !== cuentaId);
    setCuentas(updated);
    StorageService.saveCuentas(updated);
    CloudSyncService.deleteCuentaCobro(cuentaId, cuentaAEliminar?.numero_cc);
  };

  // Handlers para Tareas de Equipo
  const handleGuardarTarea = (nueva: TareaEquipo) => {
    const updated = [nueva, ...tareas];
    setTareas(updated);
    StorageService.saveTareas(updated);
    CloudSyncService.saveTareaEquipo(nueva);
  };

  const handleActualizarTarea = (tarea: TareaEquipo) => {
    const updated = tareas.map(t => t.id === tarea.id ? tarea : t);
    setTareas(updated);
    StorageService.saveTareas(updated);
    CloudSyncService.saveTareaEquipo(tarea);
  };

  const handleEliminarTarea = (id: string) => {
    const updated = tareas.filter(t => t.id !== id);
    setTareas(updated);
    StorageService.saveTareas(updated);
    CloudSyncService.deleteTareaEquipo(id);
  };

  // Handlers para Solicitudes S.O.S de Insumos (con Reabastecimiento Automático de Bodega y Eliminación CRUD)
  const handleCrearSolicitudInsumo = (solicitud: SolicitudInsumo) => {
    const updated = [solicitud, ...solicitudesInsumos];
    setSolicitudesInsumos(updated);
    StorageService.saveSolicitudesInsumos(updated);
    CloudSyncService.saveSolicitudInsumo(solicitud);
  };

  const handleActualizarSolicitudInsumo = (
    solicitud: SolicitudInsumo,
    opciones?: { sumarAlInventario?: boolean }
  ) => {
    let solicitudFinal: SolicitudInsumo = { ...solicitud };

    if (
      solicitudFinal.estado === 'recibido' &&
      opciones?.sumarAlInventario &&
      !solicitudFinal.stock_reabastecido
    ) {
      const reab = calcularReabastecimientoAlRecibir(solicitudFinal, {
        resinas,
        filamentos,
        insumos
      });

      if (reab.aplicado) {
        if (reab.resinaActualizada) {
          const updRes = resinas.map(r => (r.id === reab.resinaActualizada!.id ? reab.resinaActualizada! : r));
          setResinas(updRes);
          StorageService.saveResinas(updRes);
          CloudSyncService.saveResina(reab.resinaActualizada);
        } else if (reab.filamentoActualizado) {
          const updFil = filamentos.map(f => (f.id === reab.filamentoActualizado!.id ? reab.filamentoActualizado! : f));
          setFilamentos(updFil);
          StorageService.saveFilamentos(updFil);
          CloudSyncService.saveFilamento(reab.filamentoActualizado);
        } else if (reab.insumoActualizado) {
          const updIns = insumos.map(i => (i.id === reab.insumoActualizado!.id ? reab.insumoActualizado! : i));
          setInsumos(updIns);
          StorageService.saveInsumos(updIns);
          CloudSyncService.saveInsumo(reab.insumoActualizado);
        }
        solicitudFinal.stock_reabastecido = true;
        toast.success(`📦 Bodega reabastecida: ${reab.mensaje}`);
      } else {
        toast.info(`Orden marcada como recibida (${reab.mensaje}).`);
      }
    }

    const updated = solicitudesInsumos.map(s => (s.id === solicitudFinal.id ? solicitudFinal : s));
    setSolicitudesInsumos(updated);
    StorageService.saveSolicitudesInsumos(updated);
    CloudSyncService.saveSolicitudInsumo(solicitudFinal);
  };

  const handleEliminarSolicitudInsumo = (id: string) => {
    const updated = solicitudesInsumos.filter(s => s.id !== id);
    setSolicitudesInsumos(updated);
    StorageService.saveSolicitudesInsumos(updated);
    CloudSyncService.deleteSolicitudInsumo(id);
    toast.info('Orden de insumo eliminada.');
  };

  const pendingCotSyncCount = React.useMemo(() => {
    const outboxNums = new Set(
      CloudSyncService.getOutboxQueue()
        .filter(t => t.type === 'cotizacion')
        .map(t => t.payload?.numero_cot)
        .filter(Boolean)
    );
    return cotizaciones.filter(c => !isUuidStrict(c.id) || outboxNums.has(c.numero_cot)).length;
  }, [cotizaciones]);

  const handleForceSyncLocalCotizaciones = async () => {
    if (!CloudSyncService.isAvailable()) {
      toast.warning('Sin conexión a Supabase.');
      return;
    }
    const flushRes = await CloudSyncService.flushOutboxQueue();
    const localesPendientes = cotizaciones.filter(c => !isUuidStrict(c.id));
    let rescatadas = 0;
    for (const cot of localesPendientes) {
      const ok = await CloudSyncService.saveCotizacion(cot, true);
      if (ok) rescatadas++;
    }
    if (syncCloudDataRef.current) {
      await syncCloudDataRef.current();
    }
    const totalSubidas = flushRes.synced + rescatadas;
    if (totalSubidas > 0) {
      toast.success(`☁️ ${totalSubidas} cotización(es) sincronizada(s) con Supabase.`);
    } else {
      toast.info('Sincronización completada.');
    }
  };

  // Handler para Crear Orden Rápida desde Tarifario Express (vinculación bidireccional inmediata sin contaminar cotizacion_id)
  const handleCrearOrdenRapida = (nuevaOT: OrdenTrabajo, crearCobroPOS?: boolean) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const ownerCanonico = normalizeOwnerName(nuevaOT.vendedor_responsable) || normalizeOwnerName(activeOperator) || '';
    const ownerId = nuevaOT.vendedor_responsable_id || resolveOwnerId(ownerCanonico, usuariosTaller) || currentUser?.id;
    let otFinal: OrdenTrabajo = {
      ...nuevaOT,
      operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
      vendedor_responsable: ownerCanonico || undefined,
      vendedor_responsable_id: ownerId,
      ultima_actividad_at: nowIso
    };
    let nuevaVenta: VentaExpress | null = null;

    if (crearCobroPOS) {
      const precioEstimado = otFinal.altura_cm_tarifario ? (otFinal.altura_cm_tarifario * 10000) : (otFinal.precio_cobrado || 80000);
      const ventaId = `pos-${Date.now()}`;
      const numVenta = generarConsecutivoPOS(ventasExpress, ordenes);

      nuevaVenta = {
        id: ventaId,
        numero_venta: numVenta,
        ot_id: otFinal.id,
        ot_numero: otFinal.numero_ot,
        nombre_producto: otFinal.item_nombre,
        cliente_nombre: otFinal.cliente_nombre,
        cliente_telefono: otFinal.cliente_telefono,
        total: precioEstimado,
        abono: otFinal.abono || 0,
        saldo_pendiente: Math.max(0, precioEstimado - (otFinal.abono || 0)),
        estado_pago: otFinal.estado_pago || 'Pendiente',
        fecha_venta: new Date().toISOString().slice(0, 10),
        foto_url: otFinal.imagen_url || '',
        notas: `Proyecto Rápido ${otFinal.numero_ot}`,
        creado_por: ownerCanonico,
        creado_por_id: ownerId,
        ultima_actividad_at: nowIso
      };

      otFinal.pos_venta_id = ventaId;
      otFinal.cotizacion_numero = numVenta;
    }

    const updatedOTs = [otFinal, ...ordenes];
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    StorageService.markEntityMutated('orden', otFinal.numero_ot, otFinal);
    CloudSyncService.saveOrdenTrabajo(otFinal).then(() => markLocalMutation());

    if (nuevaVenta) {
      const updatedVentas = [nuevaVenta, ...ventasExpress];
      setVentasExpress(updatedVentas);
      StorageService.saveVentasExpress(updatedVentas);
      StorageService.markEntityMutated('venta', nuevaVenta.id, nuevaVenta);
      CloudSyncService.saveVentaExpress(nuevaVenta).then(() => markLocalMutation());
    }
  };

  // Handler Central Unificado de Pagos desde Cobranzas (Ledger Único Inmutable en abonos_pagos)
  const handleRegistrarPagoConsolidado = async (
    item: ItemDeudaConsolidado,
    datos: DatosPagoRegistro
  ) => {
    markLocalMutation();
    // 0. Encontrar y vincular bidireccionalmente todas las entidades relacionadas
    const targetVenta = item.rawVenta || ventasExpress.find(v =>
      (item.rawOT && otMatchesVenta(item.rawOT, v)) ||
      (item.rawCuenta && ventaMatchesCuenta(v, item.rawCuenta)) ||
      (v.id === item.id.replace(/^pos-/, '') || v.numero_venta === item.codigo)
    );

    const targetOT = item.rawOT || ordenes.find(o =>
      (targetVenta && otMatchesVenta(o, targetVenta)) ||
      (item.rawCuenta && otMatchesCuenta(o, item.rawCuenta)) ||
      (o.id === item.id.replace(/^ot-/, '') || o.numero_ot === item.codigo)
    );

    const targetCuenta = item.rawCuenta || cuentas.find(c =>
      (targetOT && otMatchesCuenta(targetOT, c)) ||
      (targetVenta && ventaMatchesCuenta(targetVenta, c)) ||
      (c.id === item.id.replace(/^cc-/, '') || c.numero_cc === item.codigo)
    );

    // Si el usuario liquidó completamente o el saldo es 0, asegurar 100% pagado sin remanente
    const isTotalmentePagado = datos.saldo_pendiente <= 0 || datos.estado_pago === 'Pagado Total';
    const abonoFinal = isTotalmentePagado ? item.total : datos.abono;
    const saldoPendienteFinal = isTotalmentePagado ? 0 : Math.max(0, item.total - abonoFinal);
    const esFiadoConsolidado = saldoPendienteFinal > 0 && Boolean(targetVenta?.es_fiado || datos.estado_pago === 'Fiado / Crédito' || targetVenta?.estado_pago === 'Fiado / Crédito' || targetOT?.estado_pago === 'Fiado / Crédito');
    const estadoPagoFinal: EstadoPago = isTotalmentePagado
      ? 'Pagado Total'
      : esFiadoConsolidado
        ? 'Fiado / Crédito'
        : (abonoFinal > 0 ? 'Abono Parcial' : 'Pendiente');

    const prevAbonoItem = item.abono || targetOT?.abono || targetVenta?.abono || targetCuenta?.abono || 0;
    const deltaAbono = Math.max(0, abonoFinal - prevAbonoItem);
    const refFinalCons =
      datos.referencia_pago !== undefined
        ? datos.referencia_pago
        : (targetOT?.referencia_pago || targetVenta?.referencia_pago || targetCuenta?.referencia_pago);
    const compUrlFinalCons =
      datos.comprobante_url === null
        ? undefined
        : (datos.comprobante_url ?? targetOT?.comprobante_url ?? targetVenta?.comprobante_url ?? targetCuenta?.comprobante_url);
    const compLegacyCons = refFinalCons || datos.comprobante_pago || compUrlFinalCons;
    const debeReconciliarCons =
      Math.round(abonoFinal) !== Math.round(prevAbonoItem) || Boolean(datos.soporte_modificado);

    // Determinar si el pago se registró a nivel padre (POS / Cotización / única OT)
    // o sobre una OT individual dentro de un lote multi-OT.
    const siblingPosOTs = targetVenta
      ? ordenes.filter(o => otMatchesVenta(o, targetVenta))
      : [];
    const targetCotId = (!targetVenta && targetOT && !targetOT.pos_venta_id ? targetOT.cotizacion_id : undefined) || targetCuenta?.cotizacion_id;
    const targetCotNum = (!targetVenta && targetOT && !targetOT.pos_venta_id ? targetOT.cotizacion_numero : undefined) || targetCuenta?.cotizacion_numero;
    const targetCot = (targetCotId || targetCotNum)
      ? cotizaciones.find(c => (targetCotId && c.id === targetCotId) || (targetCotNum && c.numero_cot === targetCotNum))
      : undefined;
    const siblingCotOTs = targetCot
      ? ordenes.filter(o => !o.pos_venta_id && (o.cotizacion_id === targetCot.id || (targetCot.numero_cot && o.cotizacion_numero === targetCot.numero_cot)))
      : [];
    const siblingOTs = targetVenta ? siblingPosOTs : siblingCotOTs;
    const parentTotalRef = targetVenta?.total ?? targetCot?.total ?? item.total;
    const esPagoNivelPadre =
      item.tipo === 'pos' ||
      siblingOTs.length <= 1 ||
      (item.tipo === 'cuenta' && item.total >= parentTotalRef) ||
      item.total >= parentTotalRef;

    let abonoPadreFinal = abonoFinal;
    let saldoPadreFinal = saldoPendienteFinal;
    let estadoPagoPadreFinal: EstadoPago = estadoPagoFinal;
    let esFiadoPadreFinal = esFiadoConsolidado;

    setSavingCloudLabel(`Guardando pago ${item.codigo}...`);
    try {
      let cloudSyncWarning: string | null = null;
      let ledgerRes: { success: boolean; error?: string; isBusinessError?: boolean } = { success: true };

      // 1. Sincronizar en las Órdenes de Trabajo de taller (SIN saltar etapas de Taller)
      let otsSyncGuardar: OrdenTrabajo[] = [];
      let nextOrdenesState = ordenes;

      if (esPagoNivelPadre && siblingOTs.length > 0) {
        const distMap = distributeParentPaymentToOTs({
          parentTotal: parentTotalRef,
          parentAbono: abonoFinal,
          parentSaldo: saldoPendienteFinal,
          parentEstadoPago: estadoPagoFinal,
          esFiado: esFiadoConsolidado,
          metodoPago: datos.metodo_pago || targetVenta?.metodo_pago || targetCot?.metodo_pago,
          referenciaPago: refFinalCons,
          comprobanteUrl: datos.comprobante_url === null ? null : compUrlFinalCons,
          comprobantePago: compLegacyCons,
          linkedOTs: siblingOTs
        });
        nextOrdenesState = ordenes.map(o => {
          const upd = distMap.get(o.id);
          if (upd) {
            otsSyncGuardar.push(upd);
            return upd;
          }
          return o;
        });
      } else if (targetOT) {
        const updatedOT: OrdenTrabajo = {
          ...targetOT,
          estado_pago: estadoPagoFinal,
          abono: abonoFinal,
          saldo_pendiente: saldoPendienteFinal,
          metodo_pago: datos.metodo_pago || targetOT.metodo_pago,
          referencia_pago: refFinalCons !== undefined ? refFinalCons : targetOT.referencia_pago,
          comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || targetOT.comprobante_url),
          comprobante_pago: compLegacyCons || targetOT.comprobante_pago,
          // Preservar siempre la etapa actual en Taller
          estado: targetOT.estado
        };
        otsSyncGuardar = [updatedOT];
        nextOrdenesState = ordenes.map(o => (o.id === updatedOT.id ? updatedOT : o));

        if (targetVenta) {
          const rec = reconcileParentPaymentFromOT({
            updatedOT,
            prevOT: targetOT,
            siblingOTs,
            parentTotal: targetVenta.total,
            parentPrevAbono: targetVenta.abono || 0,
            parentEsFiado: targetVenta.es_fiado,
            parentEstadoPago: targetVenta.estado_pago
          });
          abonoPadreFinal = rec.abono;
          saldoPadreFinal = rec.saldo_pendiente;
          estadoPagoPadreFinal = rec.estado_pago;
          esFiadoPadreFinal = rec.es_fiado;
        } else if (targetCot) {
          const rec = reconcileParentPaymentFromOT({
            updatedOT,
            prevOT: targetOT,
            siblingOTs,
            parentTotal: targetCot.total,
            parentPrevAbono: targetCot.abono || 0,
            parentEsFiado: isEstadoPagoFiado(targetCot.estado_pago),
            parentEstadoPago: targetCot.estado_pago
          });
          abonoPadreFinal = rec.abono;
          saldoPadreFinal = rec.saldo_pendiente;
          estadoPagoPadreFinal = rec.estado_pago;
          esFiadoPadreFinal = rec.es_fiado;
        }
      }

      // 2. Reconciliar Ledger Central (abonos_pagos) con el total consolidado del padre
      if (debeReconciliarCons) {
        ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: targetCot?.id || targetCuenta?.cotizacion_id,
          numero_cot: targetCot?.numero_cot || targetCuenta?.cotizacion_numero,
          cuenta_cobro_id: targetCuenta?.id,
          orden_trabajo_id: targetOT?.id || targetOT?.numero_ot,
          numero_ot: targetOT?.numero_ot,
          pos_venta_id: targetVenta?.id,
          numero_venta: targetVenta?.numero_venta,
          nuevoAbonoTotal: abonoPadreFinal,
          metodo_pago: datos.metodo_pago || 'Bre-B',
          referencia_pago: refFinalCons,
          comprobante_url: datos.comprobante_url === null ? null : (compUrlFinalCons ?? null),
          actualizar_soporte: Boolean(datos.soporte_modificado),
          es_fiado: esFiadoPadreFinal,
          cliente_id: targetVenta?.cliente_id || targetOT?.cliente_id || targetCuenta?.cliente?.id,
          cliente_nombre: item.cliente_nombre,
          origen_modulo: targetVenta ? 'pos' : targetCuenta ? 'cuenta_cobro' : (targetCot ? 'cotizacion' : 'taller'),
          nota: `Pago actualizado a $${abonoPadreFinal.toLocaleString('es-CO')} en Cobranzas para ${item.codigo} (${datos.metodo_pago || 'Bre-B'})`
        });
        if (!ledgerRes.success) {
          cloudSyncWarning = ledgerRes.error || 'No se pudo confirmar abono en Supabase';
        }
      }

      if (otsSyncGuardar.length > 0) {
        setOrdenes(nextOrdenesState);
        StorageService.saveOrdenes(nextOrdenesState);
        for (const otUpd of otsSyncGuardar) {
          StorageService.markEntityMutated('orden', otUpd.numero_ot, otUpd);
          const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otUpd);
          if (!otRes.success) cloudSyncWarning = cloudSyncWarning || otRes.error || `Pendiente OT ${otUpd.numero_ot}`;
        }
      }

      // 3. Sincronizar en las Cuentas de Cobro vinculadas
      if (targetCuenta) {
        const updatedCC: CuentaCobro = {
          ...targetCuenta,
          estado_pago: esPagoNivelPadre ? estadoPagoPadreFinal : estadoPagoFinal,
          abono: esPagoNivelPadre ? abonoPadreFinal : abonoFinal,
          saldo_pendiente: esPagoNivelPadre ? saldoPadreFinal : saldoPendienteFinal,
          metodo_pago: datos.metodo_pago || targetCuenta.metodo_pago,
          referencia_pago: refFinalCons !== undefined ? refFinalCons : targetCuenta.referencia_pago,
          comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || targetCuenta.comprobante_url)
        };
        const updatedCCs = cuentas.map(c => c.id === updatedCC.id ? updatedCC : c);
        setCuentas(updatedCCs);
        StorageService.saveCuentas(updatedCCs);
        StorageService.markEntityMutated('cuenta', updatedCC.id, updatedCC);
        const ccOk = await CloudSyncService.saveCuentaCobro(updatedCC);
        if (!ccOk) cloudSyncWarning = cloudSyncWarning || 'Cuenta de cobro pendiente en nube';
      }

      // 4. Sincronizar en la Venta Express de POS (si existe o coincide)
      if (targetVenta) {
        const updatedVenta: VentaExpress = {
          ...targetVenta,
          estado_pago: estadoPagoPadreFinal as any,
          es_fiado: esFiadoPadreFinal,
          fecha_prometida_pago: esFiadoPadreFinal
            ? resolveFiadoFechaPrometida(datos.fecha_prometida_pago || targetVenta.fecha_prometida_pago)
            : (saldoPadreFinal > 0 ? (datos.fecha_prometida_pago || targetVenta.fecha_prometida_pago) : undefined),
          abono: abonoPadreFinal,
          saldo_pendiente: saldoPadreFinal,
          metodo_pago: datos.metodo_pago || targetVenta.metodo_pago,
          referencia_pago: refFinalCons !== undefined ? refFinalCons : targetVenta.referencia_pago,
          comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || targetVenta.comprobante_url)
        };
        const updatedVentas = ventasExpress.map(v => v.id === updatedVenta.id ? updatedVenta : v);
        setVentasExpress(updatedVentas);
        StorageService.saveVentasExpress(updatedVentas);
        StorageService.markEntityMutated('venta', updatedVenta.id, updatedVenta);
        const vRes = await CloudSyncService.saveVentaExpress(updatedVenta);
        if (!vRes?.success) cloudSyncWarning = cloudSyncWarning || vRes?.error || 'Venta POS pendiente en nube';
      }

      // 5. Sincronizar en Cotización vinculada si existe
      if (targetCot) {
        const updatedCots = cotizaciones.map(c => {
          if (c.id === targetCot.id) {
            return {
              ...c,
              estado: resolveCotizacionEstadoTrasPago(c.estado, c.total, saldoPadreFinal, false),
              abono: abonoPadreFinal,
              saldo_pendiente: saldoPadreFinal,
              estado_pago: estadoPagoPadreFinal,
              metodo_pago: datos.metodo_pago || c.metodo_pago,
              referencia_pago: refFinalCons !== undefined ? refFinalCons : c.referencia_pago,
              comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || c.comprobante_url),
              comprobante_pago: compLegacyCons || c.comprobante_pago
            };
          }
          return c;
        });
        setCotizaciones(updatedCots);
        StorageService.saveCotizaciones(updatedCots);
        const cotAfectada = updatedCots.find(c => c.id === targetCot.id);
        if (cotAfectada) {
          StorageService.markEntityMutated('cotizacion', cotAfectada.numero_cot, cotAfectada);
          const cotOk = await CloudSyncService.saveCotizacion(cotAfectada);
          if (!cotOk) cloudSyncWarning = cloudSyncWarning || 'Cotización pendiente en nube';
        }
      }

      markLocalMutation();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation();
      if (ledgerRes.isBusinessError) {
        toast.error(`⛔ Pago rechazado por regla de negocio: ${ledgerRes.error}`);
      } else if (cloudSyncWarning) {
        toast.warning(`⚠️ Pago guardado localmente. Pendiente sincronizar en la nube (usa "Reintentar"): ${cloudSyncWarning}`);
      } else {
        toast.success(`Pago actualizado ($${abonoFinal.toLocaleString('es-CO')} COP abonados${deltaAbono > 0 ? ` • +$${deltaAbono.toLocaleString('es-CO')}` : ''}) y confirmado en la nube.`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  // Reasignar responsable comercial en Cotización y propagar a OTs/Cuentas vinculadas
  const handleReasignarResponsableCotizacion = async (cotId: string, nuevoResponsable: string | null) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const ownerCanonico = normalizeOwnerName(nuevoResponsable) || '';
    const ownerId = resolveOwnerId(ownerCanonico, usuariosTaller);
    let cotActualizada: Cotizacion | undefined;

    const updatedCots = cotizaciones.map(c => {
      if (c.id === cotId) {
        cotActualizada = {
          ...c,
          vendedor: ownerCanonico,
          creado_por_id: ownerId,
          ultima_actividad_at: nowIso
        };
        return cotActualizada;
      }
      return c;
    });
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);

    if (cotActualizada) {
      StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
      const otsAfectadas: OrdenTrabajo[] = [];
      const updatedOTs = ordenes.map(o => {
        if (o.cotizacion_id === cotActualizada!.id || o.cotizacion_numero === cotActualizada!.numero_cot) {
          const otUpd: OrdenTrabajo = {
            ...o,
            vendedor_responsable: ownerCanonico || undefined,
            vendedor_responsable_id: ownerId,
            ultima_actividad_at: nowIso
          };
          otsAfectadas.push(otUpd);
          return otUpd;
        }
        return o;
      });
      if (otsAfectadas.length > 0) {
        setOrdenes(updatedOTs);
        StorageService.saveOrdenes(updatedOTs);
        otsAfectadas.forEach(ot => {
          StorageService.markEntityMutated('orden', ot.numero_ot, ot);
          CloudSyncService.saveOrdenTrabajo(ot);
        });
      }

      const updatedCCs = cuentas.map(cc => {
        if (cc.cotizacion_id === cotActualizada!.id || cc.cotizacion_numero === cotActualizada!.numero_cot) {
          return { ...cc, vendedor_responsable: ownerCanonico || undefined, ultima_actividad_at: nowIso };
        }
        return cc;
      });
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);

      await CloudSyncService.saveCotizacion(cotActualizada);
      markLocalMutation();
      toast.success(
        ownerCanonico
          ? `Cotización ${cotActualizada.numero_cot} asignada a ${ownerCanonico}.`
          : `Cotización ${cotActualizada.numero_cot} marcada como Sin asignar.`
      );
    }
  };

  // Reasignar responsable comercial en Venta POS y propagar a OT vinculada
  const handleReasignarResponsablePOS = async (ventaId: string, nuevoResponsable: string | null) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const ownerCanonico = normalizeOwnerName(nuevoResponsable) || '';
    const ownerId = resolveOwnerId(ownerCanonico, usuariosTaller);
    let ventaActualizada: VentaExpress | undefined;

    const updatedVentas = ventasExpress.map(v => {
      if (v.id === ventaId) {
        ventaActualizada = {
          ...v,
          creado_por: ownerCanonico,
          creado_por_id: ownerId,
          ultima_actividad_at: nowIso
        };
        return ventaActualizada;
      }
      return v;
    });
    setVentasExpress(updatedVentas);
    StorageService.saveVentasExpress(updatedVentas);

    if (ventaActualizada) {
      StorageService.markEntityMutated('venta', ventaActualizada.id, ventaActualizada);
      const otsAfectadas: OrdenTrabajo[] = [];
      const updatedOTs = ordenes.map(o => {
        if (
          o.pos_venta_id === ventaActualizada!.id ||
          (ventaActualizada!.ot_id && o.id === ventaActualizada!.ot_id) ||
          (ventaActualizada!.ot_numero && o.numero_ot === ventaActualizada!.ot_numero)
        ) {
          const otUpd: OrdenTrabajo = {
            ...o,
            vendedor_responsable: ownerCanonico || undefined,
            vendedor_responsable_id: ownerId,
            ultima_actividad_at: nowIso
          };
          otsAfectadas.push(otUpd);
          return otUpd;
        }
        return o;
      });
      if (otsAfectadas.length > 0) {
        setOrdenes(updatedOTs);
        StorageService.saveOrdenes(updatedOTs);
        otsAfectadas.forEach(ot => {
          StorageService.markEntityMutated('orden', ot.numero_ot, ot);
          CloudSyncService.saveOrdenTrabajo(ot);
        });
      }

      await CloudSyncService.saveVentaExpress(ventaActualizada);
      markLocalMutation();
      toast.success(
        ownerCanonico
          ? `Venta ${ventaActualizada.numero_venta} asignada a ${ownerCanonico}.`
          : `Venta ${ventaActualizada.numero_venta} marcada como Sin asignar.`
      );
    }
  };

  // Handler para Actualizar Trazabilidad STL, detalles de OT y Pagos
  const handleActualizarOT = async (otActualizadaInput: OrdenTrabajo) => {
    markLocalMutation();
    const prevOT = ordenes.find(o => o.id === otActualizadaInput.id);
    const otActualizada: OrdenTrabajo = {
      ...otActualizadaInput,
      operador_asignado: !otActualizadaInput.operador_asignado || ['Operador 3D', 'Juan (Taller)'].includes(otActualizadaInput.operador_asignado)
        ? DEFAULT_WORKSHOP_OPERATOR
        : otActualizadaInput.operador_asignado,
      ultima_actividad_at: new Date().toISOString()
    };

    // 1. Actualizar únicamente esta OT (en lotes multi-OT cada OT conserva su propio abono;
    //    el consolidado total se propaga automáticamente a su Cotización o POS padre).
    const updated = ordenes.map(o => (o.id === otActualizada.id ? otActualizada : o));
    setOrdenes(updated);
    StorageService.saveOrdenes(updated);
    StorageService.markEntityMutated('orden', otActualizada.numero_ot, otActualizada);

    // 2. Sincronizar en la cotización padre (SOLO si la OT NO pertenece a un POS Express)
    let cotMatchActualizada: Cotizacion | null = null;
    if (!otActualizada.pos_venta_id && (otActualizada.cotizacion_numero || otActualizada.cotizacion_id)) {
      const cotMatch = cotizaciones.find(
        c =>
          (otActualizada.cotizacion_id && c.id === otActualizada.cotizacion_id) ||
          (otActualizada.cotizacion_numero && c.numero_cot === otActualizada.cotizacion_numero)
      );
      if (cotMatch) {
        const siblingCotOTs = updated.filter(
          o => !o.pos_venta_id && (o.cotizacion_id === cotMatch.id || (cotMatch.numero_cot && o.cotizacion_numero === cotMatch.numero_cot))
        );
        const recCot = otActualizada.estado_pago
          ? reconcileParentPaymentFromOT({
              updatedOT: otActualizada,
              prevOT,
              siblingOTs: siblingCotOTs,
              parentTotal: cotMatch.total,
              parentPrevAbono: cotMatch.abono || 0,
              parentEsFiado: isEstadoPagoFiado(cotMatch.estado_pago),
              parentEstadoPago: cotMatch.estado_pago
            })
          : null;

        let updatedItems = cotMatch.items;
        if (otActualizada.enlaces_compra) {
          updatedItems = cotMatch.items.map(it => {
            if (it.nombre_item?.toLowerCase().trim() === otActualizada.item_nombre?.toLowerCase().trim()) {
              return { ...it, enlaces_compra: otActualizada.enlaces_compra };
            }
            return it;
          });
        }

        const cotUpd: Cotizacion = {
          ...cotMatch,
          items: updatedItems,
          estado: recCot
            ? resolveCotizacionEstadoTrasPago(cotMatch.estado, cotMatch.total, recCot.saldo_pendiente, false)
            : cotMatch.estado,
          estado_pago: recCot ? recCot.estado_pago : cotMatch.estado_pago,
          abono: recCot ? recCot.abono : cotMatch.abono,
          saldo_pendiente: recCot ? recCot.saldo_pendiente : cotMatch.saldo_pendiente,
          metodo_pago: otActualizada.metodo_pago || cotMatch.metodo_pago,
          referencia_pago: otActualizada.referencia_pago !== undefined ? otActualizada.referencia_pago : cotMatch.referencia_pago,
          comprobante_url: otActualizada.comprobante_url !== undefined ? otActualizada.comprobante_url : cotMatch.comprobante_url,
          comprobante_pago: otActualizada.comprobante_pago || cotMatch.comprobante_pago
        };
        cotMatchActualizada = cotUpd;
        const updatedCots = cotizaciones.map(c => (c.id === cotMatch.id ? cotUpd : c));
        setCotizaciones(updatedCots);
        StorageService.saveCotizaciones(updatedCots);
        StorageService.markEntityMutated('cotizacion', cotUpd.numero_cot, cotUpd);
        CloudSyncService.saveCotizacion(cotUpd);

        // 3. Sincronizar Cuenta de Cobro de la cotización
        if (recCot) {
          const ccMatch = cuentas.find(
            cc =>
              cc.id === otActualizada.id ||
              (cotMatch.id && cc.cotizacion_id === cotMatch.id) ||
              (cotMatch.numero_cot && cc.cotizacion_numero === cotMatch.numero_cot)
          );
          if (ccMatch) {
            const esCCIndividual = ccMatch.id === otActualizada.id && siblingCotOTs.length > 1;
            const ccActualizada: CuentaCobro = {
              ...ccMatch,
              abono: esCCIndividual ? (otActualizada.abono ?? ccMatch.abono) : recCot.abono,
              saldo_pendiente: esCCIndividual ? (otActualizada.saldo_pendiente ?? ccMatch.saldo_pendiente) : recCot.saldo_pendiente,
              estado_pago: esCCIndividual ? (otActualizada.estado_pago || ccMatch.estado_pago) : recCot.estado_pago,
              metodo_pago: otActualizada.metodo_pago || ccMatch.metodo_pago,
              referencia_pago: otActualizada.referencia_pago !== undefined ? otActualizada.referencia_pago : ccMatch.referencia_pago,
              comprobante_url: otActualizada.comprobante_url !== undefined ? otActualizada.comprobante_url : ccMatch.comprobante_url
            };
            const updatedCCs = cuentas.map(cc => (cc.id === ccMatch.id ? ccActualizada : cc));
            setCuentas(updatedCCs);
            StorageService.saveCuentas(updatedCCs);
            StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
            CloudSyncService.saveCuentaCobro(ccActualizada);
          }
        }
      }
    }

    // 4. Sincronizar en la Venta Express de POS vinculada (si la OT proviene de POS)
    let ventaMatchActualizada: VentaExpress | null = null;
    if (otActualizada.pos_venta_id || otActualizada.numero_ot) {
      const ventaMatch = ventasExpress.find(v => otMatchesVenta(otActualizada, v));

      if (ventaMatch && otActualizada.estado_pago) {
        const siblingPosOTs = updated.filter(o => otMatchesVenta(o, ventaMatch));
        const recPos = reconcileParentPaymentFromOT({
          updatedOT: otActualizada,
          prevOT,
          siblingOTs: siblingPosOTs,
          parentTotal: ventaMatch.total,
          parentPrevAbono: ventaMatch.abono || 0,
          parentEsFiado: ventaMatch.es_fiado,
          parentEstadoPago: ventaMatch.estado_pago
        });
        const vUpd: VentaExpress = {
          ...ventaMatch,
          abono: recPos.abono,
          saldo_pendiente: recPos.saldo_pendiente,
          es_fiado: recPos.es_fiado,
          estado_pago: recPos.estado_pago,
          fecha_prometida_pago: recPos.es_fiado
            ? resolveFiadoFechaPrometida(ventaMatch.fecha_prometida_pago)
            : (recPos.saldo_pendiente > 0 ? ventaMatch.fecha_prometida_pago : undefined),
          metodo_pago: otActualizada.metodo_pago || ventaMatch.metodo_pago,
          referencia_pago: otActualizada.referencia_pago !== undefined ? otActualizada.referencia_pago : ventaMatch.referencia_pago,
          comprobante_url: otActualizada.comprobante_url !== undefined ? otActualizada.comprobante_url : ventaMatch.comprobante_url
        };
        ventaMatchActualizada = vUpd;
        const updatedVentas = ventasExpress.map(v => (v.id === ventaMatch.id ? vUpd : v));
        setVentasExpress(updatedVentas);
        StorageService.saveVentasExpress(updatedVentas);
        StorageService.markEntityMutated('venta', vUpd.id, vUpd);
      }
    }

    setSavingCloudLabel(`Guardando ${otActualizada.numero_ot}...`);
    try {
      // 5. Reconciliar Ledger Central (abonos_pagos) si el abono cambió o cambió el soporte/referencia
      const nuevoAbonoOT = Number(otActualizada.abono) || 0;
      const prevAbonoOT = Number(prevOT?.abono) || 0;
      const soporteCambioOT =
        (otActualizada.referencia_pago || '') !== (prevOT?.referencia_pago || '') ||
        (otActualizada.comprobante_url || '') !== (prevOT?.comprobante_url || '');
      let ledgerOk = true;
      if (Math.round(nuevoAbonoOT) !== Math.round(prevAbonoOT) || soporteCambioOT) {
        const nuevoAbonoLedger = ventaMatchActualizada
          ? (Number(ventaMatchActualizada.abono) || 0)
          : cotMatchActualizada
            ? (Number(cotMatchActualizada.abono) || 0)
            : nuevoAbonoOT;
        const ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: cotMatchActualizada?.id || otActualizada.cotizacion_id,
          numero_cot: cotMatchActualizada?.numero_cot || otActualizada.cotizacion_numero,
          orden_trabajo_id: otActualizada.id,
          numero_ot: otActualizada.numero_ot,
          pos_venta_id: ventaMatchActualizada?.id || otActualizada.pos_venta_id,
          numero_venta: ventaMatchActualizada?.numero_venta,
          nuevoAbonoTotal: nuevoAbonoLedger,
          metodo_pago: otActualizada.metodo_pago || 'Bre-B',
          referencia_pago: otActualizada.referencia_pago,
          comprobante_url: otActualizada.comprobante_url ?? null,
          actualizar_soporte: soporteCambioOT,
          cliente_id: otActualizada.cliente_id,
          cliente_nombre: otActualizada.cliente_nombre,
          origen_modulo: ventaMatchActualizada ? 'pos' : (cotMatchActualizada ? 'cotizacion' : 'taller'),
          nota: ventaMatchActualizada
            ? `Pago actualizado a $${nuevoAbonoLedger.toLocaleString('es-CO')} desde Taller OT ${otActualizada.numero_ot} (${ventaMatchActualizada.numero_venta})`
            : cotMatchActualizada
              ? `Pago actualizado a $${nuevoAbonoLedger.toLocaleString('es-CO')} desde Taller OT ${otActualizada.numero_ot} (Cot. ${cotMatchActualizada.numero_cot})`
              : `Pago actualizado a $${nuevoAbonoOT.toLocaleString('es-CO')} desde Taller OT ${otActualizada.numero_ot}`
        });
        ledgerOk = ledgerRes.success;
      }

      const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otActualizada);
      let ventaOk = true;
      if (ventaMatchActualizada) {
        const vRes = await CloudSyncService.saveVentaExpress(ventaMatchActualizada);
        ventaOk = Boolean(vRes?.success);
      }
      markLocalMutation('orden');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation({
        ordenes: updated,
        ...(ventaMatchActualizada ? { ventasExpress: ventasExpress.map(v => (v.id === ventaMatchActualizada!.id ? ventaMatchActualizada! : v)) } : {}),
        ...(cotMatchActualizada ? { cotizaciones: cotizaciones.map(c => (c.id === cotMatchActualizada!.id ? cotMatchActualizada! : c)) } : {})
      });
      if (!ledgerOk || !otRes.success || !ventaOk) {
        toast.warning(`Cambios en ${otActualizada.numero_ot} guardados localmente. Pendiente en nube (usa "Reintentar").`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  // Handler para Eliminar o Cancelar una Orden de Trabajo (OT)
  const handleEliminarOT = (
    otId: string,
    motivo: string,
    revertirCotizacion?: boolean,
    nuevoEstadoCot?: EstadoCotizacion,
    tratamientoAbono?: TratamientoAbonoOT
  ) => {
    const otAEliminar = ordenes.find(o => o.id === otId);
    if (!otAEliminar) return;

    const tratamiento: TratamientoAbonoOT =
      tratamientoAbono ||
      (motivo.includes('Registro de prueba')
        ? 'purgar_prueba'
        : (otAEliminar.abono || 0) > 0
        ? 'retener_abono'
        : 'purgar_prueba');

    const montoAbonado =
      Number(
        otAEliminar.abono ||
          (otAEliminar.estado_pago === 'Pagado Total' ? otAEliminar.precio_cobrado || 0 : 0)
      ) || 0;

    // 1. Filtrar lista de órdenes de trabajo
    const updatedOTs = ordenes.filter(o => o.id !== otId);
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);

    // 2. Si es purga de prueba/duplicado, limpiar cuentas locales vinculadas
    if (tratamiento === 'purgar_prueba') {
      const updatedCuentas = cuentas.filter(cc => {
        const matchCotId = Boolean(otAEliminar.cotizacion_id && cc.cotizacion_id === otAEliminar.cotizacion_id);
        const matchCotNum = Boolean(otAEliminar.cotizacion_numero && cc.cotizacion_numero === otAEliminar.cotizacion_numero);
        const matchOtText = Boolean(otAEliminar.numero_ot && cc.items_resumen?.includes(otAEliminar.numero_ot));
        return !(matchCotId || matchCotNum || matchOtText);
      });
      if (updatedCuentas.length !== cuentas.length) {
        setCuentas(updatedCuentas);
        StorageService.saveCuentas(updatedCuentas);
      }
    }

    // 3. Ejecutar política contable de 3 vías en Supabase antes de eliminar la OT
    void (async () => {
      try {
        if (tratamiento === 'retener_abono') {
          const abonosOT = await CloudSyncService.fetchPayments({
            orden_trabajo_id: otAEliminar.id,
          });
          for (const ab of abonosOT) {
            await CloudSyncService.updateAbono(ab.id, {
              tipo_movimiento: 'RETENIDO_CANCELACION',
              nota: `[RETENIDO POR CANCELACIÓN ${otAEliminar.numero_ot}] ${motivo}`,
            });
          }
          if (abonosOT.length > 0) {
            toast.warning(`Abono retenido en caja para ${otAEliminar.numero_ot} y documentado en Libro de Recaudos.`);
          }
        } else if (tratamiento === 'devolver_abono' && montoAbonado > 0) {
          await CloudSyncService.saveEgreso({
            id:
              typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `egr_dev_${Date.now()}`,
            fecha: new Date().toISOString().slice(0, 10),
            categoria: 'DEVOLUCION_CLIENTE',
            concepto: `Devolución abono por cancelación ${otAEliminar.numero_ot} (${otAEliminar.cliente_nombre})`,
            monto: Math.round(montoAbonado),
            metodo_pago: otAEliminar.metodo_pago || 'Efectivo',
            proveedor_o_beneficiario: otAEliminar.cliente_nombre,
            registrado_por: activeOperator,
            notas: motivo,
          });
          toast.info(`Devolución de $${montoAbonado.toLocaleString('es-CO')} registrada en Egresos.`);
        } else if (tratamiento === 'purgar_prueba') {
          const purgeRes = await CloudSyncService.reconciliarPagoEnLedger({
            orden_trabajo_id: otAEliminar.id,
            numero_ot: otAEliminar.numero_ot,
            cotizacion_id: otAEliminar.cotizacion_id,
            numero_cot: otAEliminar.cotizacion_numero,
            pos_venta_id: otAEliminar.pos_venta_id,
            nuevoAbonoTotal: 0,
            nota: `Purga por eliminación de OT (${motivo})`,
          });
          if (purgeRes.success) {
            toast.info(`Registros contables asociados a ${otAEliminar.numero_ot} depurados.`);
          } else {
            toast.warning(`Purga contable de ${otAEliminar.numero_ot} en cola local (usa "Reintentar").`);
          }
        }

        await CloudSyncService.deleteOrdenTrabajo(otAEliminar.id, otAEliminar.numero_ot);
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      } catch (err) {
        console.warn('Error ejecutando política contable al eliminar OT:', err);
      }
    })();

    // 4. Si se solicitó actualizar la cotización vinculada (ej: rechazada por cliente)
    if (revertirCotizacion && (otAEliminar.cotizacion_id || otAEliminar.cotizacion_numero)) {
      const estadoDestino = nuevoEstadoCot || 'Rechazada';
      const updatedCots = cotizaciones.map(c => {
        const matches = (otAEliminar.cotizacion_id && c.id === otAEliminar.cotizacion_id) ||
          (otAEliminar.cotizacion_numero && c.numero_cot === otAEliminar.cotizacion_numero);
        if (!matches) return c;

        const timestamp = new Date().toISOString().slice(0, 10);
        const notaCancelacion = `[${timestamp}] OT ${otAEliminar.numero_ot} cancelada (${motivo})`;
        const notasFinales = c.notas ? `${c.notas}\n${notaCancelacion}` : notaCancelacion;

        return {
          ...c,
          estado: estadoDestino,
          notas: notasFinales
        };
      });
      setCotizaciones(updatedCots);
      StorageService.saveCotizaciones(updatedCots);

      const cotAfectada = updatedCots.find(c =>
        (otAEliminar.cotizacion_id && c.id === otAEliminar.cotizacion_id) ||
        (otAEliminar.cotizacion_numero && c.numero_cot === otAEliminar.cotizacion_numero)
      );
      if (cotAfectada) {
        CloudSyncService.saveCotizacion(cotAfectada);
      }
    }
  };

  const handleSaveHerramienta = async (tool: HerramientaLink) => {
    markLocalMutation();
    setHerramientas(prev => {
      const exists = prev.some(t => t.id === tool.id);
      const updated = exists ? prev.map(t => (t.id === tool.id ? tool : t)) : [tool, ...prev];
      StorageService.saveHerramientas(updated);
      return updated;
    });
    await CloudSyncService.saveHerramienta(tool);
  };

  const handleDeleteHerramienta = async (id: string) => {
    markLocalMutation();
    setHerramientas(prev => {
      const updated = prev.filter(t => t.id !== id);
      StorageService.saveHerramientas(updated);
      return updated;
    });
    await CloudSyncService.deleteHerramienta(id);
  };

  const handleRestoreDefaultHerramientas = async () => {
    markLocalMutation();
    const merged = StorageService.mergeMissingDefaultHerramientas(herramientas);
    setHerramientas(merged);
    StorageService.saveHerramientas(merged);
    const ok = await CloudSyncService.saveHerramientasBatch(merged);
    toast.success(
      ok
        ? `Catálogo restaurado (${merged.length} herramientas sincronizadas con Supabase).`
        : `Catálogo restaurado localmente (${merged.length} herramientas).`
    );
  };

  // Integración Google Calendar OAuth Return (?code=...&state=wjg_gcal_oauth)
  const refreshGoogleCalendarStatus = async () => {
    const st = await GoogleCalendarService.getStatus();
    if (st) setGoogleCalendarStatus(st);
  };

  const handleSyncGoogleCalendar = async () => {
    const res = await GoogleCalendarService.pullEvents();
    if (!res.success) {
      toast.error(res.error || 'No se pudo sincronizar con Google Calendar.');
      return;
    }
    const freshEvents = await CloudSyncService.fetchCalendarEvents();
    if (freshEvents !== null) {
      setCalendarEvents(freshEvents);
      StorageService.saveCalendarEvents(freshEvents);
    }
    await refreshGoogleCalendarStatus();
    toast.success(`Google Calendar sincronizado (${res.synced_count ?? 0} eventos actualizados).`);
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !isStaffAuthenticated) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (!code || state !== 'wjg_gcal_oauth') return;

    const redirectUri = `${window.location.origin}/`;
    const teamEmails = usuariosTaller
      .filter(u => u.activo !== false && u.email)
      .map(u => u.email!);

    params.delete('code');
    params.delete('state');
    params.delete('scope');
    const nextQ = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${nextQ ? `?${nextQ}` : ''}${window.location.hash || ''}`);

    GoogleCalendarService.exchangeCode(code, redirectUri, activeOperator, teamEmails)
      .then(async res => {
        if (res.success) {
          toast.success(`Google Calendar conectado (${res.google_email}). Calendario compartido listo para el equipo.`);
          setActiveHub('taller');
          setActiveTab('calendario');
          await refreshGoogleCalendarStatus();
          await handleSyncGoogleCalendar();
        } else {
          toast.error(res.error || 'No se pudo completar la vinculación con Google Calendar.');
        }
      })
      .catch(() => {
        toast.error('Error conectando con Google Calendar.');
      });
  }, [isStaffAuthenticated]);

  const handleSaveCalendarEvent = async (
    event: CalendarEvent,
    options: { notifyTeam: boolean; syncGoogle: boolean }
  ) => {
    markLocalMutation();
    const exists = calendarEvents.some(e => e.id === event.id);
    let savedEvent: CalendarEvent = {
      ...event,
      sync_status: options.syncGoogle && googleCalendarStatus?.connected ? 'pending' : event.sync_status || 'local',
    };

    // 1. Optimista local + Supabase
    setCalendarEvents(prev => {
      const next = exists ? prev.map(e => (e.id === savedEvent.id ? savedEvent : e)) : [savedEvent, ...prev];
      StorageService.saveCalendarEvents(next);
      return next;
    });
    await CloudSyncService.saveCalendarEvent(savedEvent);

    // 2. Sincronización con Google Calendar + Google Meet
    if (options.syncGoogle && googleCalendarStatus?.connected) {
      const gRes = savedEvent.google_event_id
        ? await GoogleCalendarService.updateEvent(savedEvent.google_event_id, savedEvent, { localEventId: savedEvent.id })
        : await GoogleCalendarService.createEvent(savedEvent, savedEvent.id);

      if (gRes.success) {
        savedEvent = {
          ...savedEvent,
          google_event_id: gRes.google_event_id || savedEvent.google_event_id,
          google_calendar_id: gRes.google_calendar_id || savedEvent.google_calendar_id,
          google_html_link: gRes.google_html_link || savedEvent.google_html_link,
          meet_link: gRes.meet_link || savedEvent.meet_link,
          sync_status: 'synced',
          sync_error: undefined,
          last_synced_at: gRes.last_synced_at || new Date().toISOString(),
          es_evento_google: true,
        };
        setCalendarEvents(prev => {
          const next = prev.map(e => (e.id === savedEvent.id ? savedEvent : e));
          StorageService.saveCalendarEvents(next);
          return next;
        });
        await CloudSyncService.saveCalendarEvent(savedEvent);
      } else {
        toast.warning(`Evento guardado en la app, pero Google Calendar reportó: ${gRes.error}`);
      }
    }

    // 3. Notificación multicanal WhatsApp + Correo si aplica
    if (options.notifyTeam) {
      const req = buildMeetingNotificationPayload(
        savedEvent,
        exists ? 'updated' : 'created',
        usuariosTaller,
        config
      );
      MessagingHubService.dispatch(req).then(summary => {
        if (summary.success) {
          toast.success(`Evento guardado y notificado (${summary.summaryText})`);
        } else {
          toast.info(`Evento guardado. ${savedEvent.meet_link ? 'Meet listo.' : ''}`);
        }
      });
    } else {
      toast.success(exists ? 'Evento actualizado correctamente.' : 'Evento creado en la agenda.');
    }
  };

  const handleDeleteCalendarEvent = async (event: CalendarEvent) => {
    if (!canUserCancelOrDeleteEvent(event, currentUser)) {
      toast.error('Solo el creador o un Administrador puede cancelar o eliminar esta reunión.');
      return;
    }
    markLocalMutation();

    // 1. Eliminar estado local + StorageService + Supabase
    setCalendarEvents(prev => {
      const next = prev.filter(e => e.id !== event.id);
      StorageService.saveCalendarEvents(next);
      return next;
    });
    await CloudSyncService.deleteCalendarEvent(event.id);

    // 2. Cancelar en espejo en Google Calendar
    if (event.google_event_id && googleCalendarStatus?.connected) {
      const delRes = await GoogleCalendarService.deleteEvent(event.google_event_id, event.google_calendar_id);
      if (!delRes.success) {
        toast.warning(`Eliminado localmente, pero Google Calendar reportó: ${delRes.error}`);
      }
    }

    // 3. Notificar cancelación si tenía invitados / Meet
    if ((event.invitados && event.invitados.length > 0) || event.meet_link) {
      const req = buildMeetingNotificationPayload(event, 'cancelled', usuariosTaller, config);
      MessagingHubService.dispatch(req).catch(() => {});
    }

    toast.success(`Evento "${event.titulo}" cancelado y eliminado.`);
  };

  // Gestión Centralizada de Plantillas de Mensajería (WhatsApp + Correo HTML)
  const handleSavePlantilla = async (plantilla: PlantillaMensaje) => {
    markLocalMutation();
    const stamped: PlantillaMensaje = {
      ...plantilla,
      updated_by: activeOperator || 'Sistema',
      updated_at: new Date().toISOString()
    };

    setPlantillasMensajes(prev => {
      const exists = prev.some(p => p.clave === stamped.clave);
      const next = exists
        ? prev.map(p => (p.clave === stamped.clave ? stamped : p))
        : [stamped, ...prev];
      StorageService.savePlantillasMensajes(next);
      return next;
    });

    const saved = await CloudSyncService.savePlantillaMensaje(stamped);
    if (saved) {
      setPlantillasMensajes(prev => {
        const next = mergeTemplatesWithDefaults(
          prev.map(p => (p.clave === saved.clave ? saved : p))
        );
        StorageService.savePlantillasMensajes(next);
        return next;
      });
      toast.success(`Plantilla "${stamped.nombre}" guardada y sincronizada en Supabase.`);
    } else {
      toast.warning(`Plantilla "${stamped.nombre}" guardada localmente (pendiente de sincronización).`);
    }
  };

  const handleDeletePlantilla = async (plantilla: PlantillaMensaje) => {
    if (plantilla.es_sistema) {
      toast.warning('Las plantillas base del sistema no se eliminan; usa "Restaurar" o desactívala.');
      return;
    }
    markLocalMutation();

    setPlantillasMensajes(prev => {
      const next = prev.filter(p => p.clave !== plantilla.clave);
      StorageService.savePlantillasMensajes(next);
      return next;
    });

    const ok = await CloudSyncService.deletePlantillaMensaje(plantilla.id || plantilla.clave);
    toast.success(
      ok
        ? `Plantilla personalizada "${plantilla.nombre}" eliminada de la base de datos.`
        : `Plantilla personalizada "${plantilla.nombre}" eliminada localmente.`
    );
  };

  const handleRestoreDefaultPlantilla = async (clave: string) => {
    const base = getDefaultTemplateByKey(clave);
    if (!base) {
      toast.error(`No existe plantilla base oficial para la clave "${clave}".`);
      return;
    }
    const existing = plantillasMensajes.find(p => p.clave === clave);
    const restored: PlantillaMensaje = {
      ...base,
      id: existing?.id || base.id,
      updated_by: activeOperator || 'Sistema',
      updated_at: new Date().toISOString()
    };
    markLocalMutation();

    setPlantillasMensajes(prev => {
      const exists = prev.some(p => p.clave === clave);
      const next = exists
        ? prev.map(p => (p.clave === clave ? restored : p))
        : [...prev, restored];
      StorageService.savePlantillasMensajes(next);
      return next;
    });

    const saved = await CloudSyncService.savePlantillaMensaje(restored);
    toast.success(
      saved
        ? `Plantilla "${restored.nombre}" restaurada a su versión oficial y sincronizada.`
        : `Plantilla "${restored.nombre}" restaurada localmente.`
    );
  };

  const runAlertAutoCloseReconciliation = React.useCallback(
    async (overrides?: {
      cotizaciones?: Cotizacion[];
      ventasExpress?: VentaExpress[];
      cuentas?: CuentaCobro[];
      ordenes?: OrdenTrabajo[];
      productosStock?: ProductoStock[];
    }) => {
      try {
        const updated = await reconcileResolvedOperationalAlerts({
          existingEvents: StorageService.getCalendarEvents(),
          cotizaciones: overrides?.cotizaciones ?? cotizaciones,
          ventasExpress: overrides?.ventasExpress ?? ventasExpress,
          cuentas: overrides?.cuentas ?? cuentas,
          ordenes: overrides?.ordenes ?? ordenes,
          productosStock: overrides?.productosStock ?? productosStock,
          resinas,
          filamentos,
          insumos,
          solicitudesInsumos,
          googleConnected: Boolean(googleCalendarStatus?.connected),
        });
        setCalendarEvents(updated);
      } catch {
        // Silencioso para no interrumpir flujos principales
      }
    },
    [cotizaciones, ventasExpress, cuentas, ordenes, productosStock, resinas, filamentos, insumos, solicitudesInsumos, googleCalendarStatus?.connected]
  );

  const handleSaveTarifarioCategoria = (categoria: TarifarioCategoria, isEdit: boolean) => {
    markLocalMutation();
    setTarifarioCategorias(prev => {
      const next = isEdit
        ? prev.map(c => (c.id === categoria.id ? categoria : c))
        : [...prev, categoria];
      const sorted = [...next].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
      StorageService.saveTarifarioCategorias(sorted);
      return sorted;
    });
    CloudSyncService.saveTarifarioCategoria(categoria);
  };

  const handleDeleteTarifarioCategoria = (categoriaId: string) => {
    markLocalMutation();
    setTarifarioCategorias(prev => {
      const next = prev.filter(c => c.id !== categoriaId);
      StorageService.saveTarifarioCategorias(next);
      return next;
    });
    CloudSyncService.deleteTarifarioCategoria(categoriaId);
  };

  const handleSaveTarifaTamano = (tarifa: TarifaTamano, isEdit: boolean) => {
    markLocalMutation();
    setTarifasTamanos(prev => {
      const next = isEdit
        ? prev.map(t => (t.id === tarifa.id ? tarifa : t))
        : [...prev, tarifa];
      const sorted = [...next].sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999) || (a.altura_cm ?? 999) - (b.altura_cm ?? 999));
      StorageService.saveTarifasTamanos(sorted);
      return sorted;
    });
    CloudSyncService.saveTarifaTamano(tarifa);
  };

  const handleDeleteTarifaTamano = (tarifaId: string) => {
    markLocalMutation();
    setTarifasTamanos(prev => {
      const next = prev.filter(t => t.id !== tarifaId);
      StorageService.saveTarifasTamanos(next);
      return next;
    });
    CloudSyncService.deleteTarifaTamano(tarifaId);
  };

  const handleSaveCupon = async (cupon: CuponDescuento) => {
    markLocalMutation();
    setCupones(prev => {
      const exists = prev.some(c => c.id === cupon.id);
      const next = exists ? prev.map(c => (c.id === cupon.id ? cupon : c)) : [cupon, ...prev];
      StorageService.saveCupones(next);
      return next;
    });
    await CloudSyncService.saveCupon(cupon);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteCupon = async (id: string) => {
    markLocalMutation();
    setCupones(prev => {
      const next = prev.filter(c => c.id !== id);
      StorageService.saveCupones(next);
      return next;
    });
    await CloudSyncService.deleteCupon(id);
  };

  const handleRegistrarUsoCupon = (codigo: string) => {
    const clean = codigo.trim().toUpperCase();
    if (!clean) return;
    setCupones(prev => {
      const next = prev.map(c =>
        c.codigo.trim().toUpperCase() === clean
          ? { ...c, usos_actuales: (c.usos_actuales || 0) + 1 }
          : c
      );
      StorageService.saveCupones(next);
      return next;
    });
    CloudSyncService.incrementarUsoCupon(clean);
  };

  const handleActualizarPrecioVitrina = (producto: ProductoStock) => {
    markLocalMutation();
    setProductosStock(prev => {
      const next = prev.map(p => (p.id === producto.id ? producto : p));
      StorageService.saveProductosStock(next);
      return next;
    });
    CloudSyncService.saveProductoStock(producto);
  };

  const pendingOTs = ordenes.filter(
    o => o.estado !== 'Listo para Entrega' && !isOrdenTrabajoClosed(o, cotizaciones, ventasExpress)
  ).length;

  // Si estamos en Modo Portal de Cliente Aislado, NO mostrar barra de navegación ni exponer datos internos
  if (isClientPortalMode) {
    return (
      <div className="app-container" style={{ minHeight: '100vh', background: 'var(--bg-main)' }}>
        <main className="main-content" style={{ padding: '24px 16px', maxWidth: '850px', margin: '0 auto' }}>
          <ErrorBoundary fallbackTitle="Error al cargar el portal de seguimiento">
            <React.Suspense fallback={<TabLoadingSkeleton />}>
              <CustomerTrackingView
                ordenes={[]}
                cotizaciones={[]}
                config={config}
                isIsolatedMode={true}
              />
            </React.Suspense>
          </ErrorBoundary>
        </main>
      </div>
    );
  }

  // Verificación inicial de sesión JWT antes de renderizar el guardián o la app
  if (isCheckingAuth) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#070a10', color: '#94a3b8', fontFamily: 'var(--font-body)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: '3px solid rgba(56,189,248,0.2)', borderTopColor: '#38bdf8', margin: '0 auto 12px auto', animation: 'spin 0.8s linear infinite' }} />
          <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Verificando sesión segura...</div>
        </div>
      </div>
    );
  }

  // Guardián Global de Autenticación (Auth Guard): Bloqueo estricto de rutas para usuarios anónimos
  if (!isStaffAuthenticated) {
    return (
      <StaffAuthGuard
        onLoginSuccess={handleStaffLoginSuccess}
      />
    );
  }

  return (
    <div className="app-container">
      {/* Header Minimalista Mobile-First */}
      <HeaderMinimal
        cloudStatus={cloudSyncStatus}
        savingLabel={savingCloudLabel}
        realtimeStatus={realtimeStatus}
        pendingOutboxCount={pendingOutboxCount}
        onClearFailedOutbox={() => {
          CloudSyncService.clearOutboxQueue();
          setPendingOutboxCount(0);
          toast.info('Cola local pendiente limpiada. Sincronizando datos oficiales desde Supabase...');
          handleManualSyncNow();
        }}
        activeOperator={activeOperator}
        lastSyncAt={lastSyncAt}
        onManualSync={handleManualSyncNow}
        onOpenDailyBriefing={() => setShowDailyBriefingModal(true)}
        onOpenBackup={() => setShowBackupModal(true)}
        onOpenWhatsAppConnect={() => setShowWhatsAppModal(true)}
        onOpenGoogleCalendar={() => setShowGoogleCalendarModal(true)}
        googleCalendarConnected={Boolean(googleCalendarStatus?.connected)}
        onOpenChangePin={() => setShowChangePinModal(true)}
        onLogout={handleStaffLogout}
        dailyAlertsCount={pendingOTs}
      />

      {/* Subpestañas contextuales al Hub activo */}
      <HubNavigationController
        activeHub={activeHub}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      {/* Contenido Principal según Pestaña con Suspense y Lazy Loading */}
      <main className="main-content">
        {!canAccessTab(activeTab) ? (
          <AccessDeniedView
            requiredArea={activeHub}
            operatorName={activeOperator}
            onGoBack={() => {
              setActiveHub('taller');
              setActiveTab('workflow');
            }}
          />
        ) : (
          <ErrorBoundary fallbackTitle="Error al cargar la sección activa">
            <React.Suspense fallback={<TabLoadingSkeleton />}>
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
            </React.Suspense>
          </ErrorBoundary>
        )}
      </main>

      {/* Botón flotante global de subida instantánea */}
      <WjgScrollToTopButton />

      {/* Barra de Navegación Inferior Fija de 5 Hubs con Filtrado RBAC */}
      <BottomNavBar
        activeHub={activeHub}
        allowedHubs={permisos}
        onSelectHub={(hub) => {
          if (!canAccessHub(hub)) {
            toast.warning(`Acceso restringido: ${activeOperator} no tiene privilegios para el área de ${hub.toUpperCase()}`);
            return;
          }
          setActiveHub(hub);
          const defaultTabs: Record<HubType, TabType> = {
            ventas: 'cotizador',
            taller: 'workflow',
            finanzas: 'analitica',
            gestion: 'tareas',
            herramientas: 'herramientas',
          };
          setActiveTab(defaultTabs[hub]);
        }}
        pendingQuotesCount={cotizaciones.filter(c => c.estado === 'Borrador' || c.estado === 'Enviada').length}
        activeOTsCount={pendingOTs}
        pendingDebtsCount={cuentas.filter(c => c.saldo_pendiente > 0).length}
      />

      {/* Modal de Respaldos y Google Drive */}
      <React.Suspense fallback={null}>
        <BackupDriveModal
          isOpen={showBackupModal}
          onClose={() => setShowBackupModal(false)}
          cloudStatus={cloudSyncStatus}
        />
      </React.Suspense>

      {/* Modal de Autenticación de Personal Staff */}
      <StaffLoginModal
        isOpen={showStaffModal}
        onClose={() => setShowStaffModal(false)}
        onLoginSuccess={handleStaffLoginSuccess}
        onLogout={handleStaffLogout}
        isAuthenticated={isStaffAuthenticated}
        currentUser={staffUser}
      />

      {/* Modal de Daily Briefing y Monitor de WhatsApp */}
      <React.Suspense fallback={null}>
        <DailyBriefingModal
          isOpen={showDailyBriefingModal}
          onClose={() => setShowDailyBriefingModal(false)}
          config={config}
          usuarios={usuariosTaller}
          cotizaciones={cotizaciones}
          ventasExpress={ventasExpress}
          ordenes={ordenes}
          onSuccessDispatch={() => {
            toast.success('Daily Briefing despachado al equipo por WhatsApp y Correo');
          }}
        />
      </React.Suspense>

      {/* Modal de Conexión de WhatsApp y Correo Oficial */}
      <React.Suspense fallback={null}>
        <WhatsAppConnectModal
          isOpen={showWhatsAppModal}
          onClose={() => setShowWhatsAppModal(false)}
          config={config}
          usuarios={usuariosTaller}
          onUpdateConfig={cfg => {
            setConfig(cfg);
            StorageService.saveConfig(cfg);
            CloudSyncService.saveConfiguracion(cfg);
          }}
        />
      </React.Suspense>
      {/* Modal de Producción Interna, Pruebas & Exhibición */}
      <ModalProduccionInterna
        isOpen={showModalProduccionInterna}
        onClose={() => setShowModalProduccionInterna(false)}
        filamentos={filamentos}
        resinas={resinas}
        maquinas={maquinas}
        config={config}
        producciones={produccionesInternas}
        onGuardarProduccion={handleGuardarProduccionInterna}
        onEliminarProduccion={handleEliminarProduccionInterna}
      />

      {/* Modal de Conexión Google Calendar & Meet */}
      <React.Suspense fallback={null}>
        <GoogleCalendarConnectModal
          isOpen={showGoogleCalendarModal}
          onClose={() => setShowGoogleCalendarModal(false)}
          status={googleCalendarStatus}
          usuarios={usuariosTaller}
          onRefreshStatus={refreshGoogleCalendarStatus}
          onPullGoogleEvents={handleSyncGoogleCalendar}
        />
      </React.Suspense>

      {/* Modal de Cambio de PIN de Operador */}
      <CambiarPinModal
        isOpen={showChangePinModal}
        onClose={() => setShowChangePinModal(false)}
        mode="internal"
        usuarioId={currentUser.id}
        usuarioNombre={currentUser.nombre}
        onCambiarPinInterno={cambiarPin}
        onRecuperarPin={recuperarPin}
      />
    </div>
  );
};
