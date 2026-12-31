import React, { useState, useEffect } from 'react';
import { HeaderMinimal } from './components/ui/HeaderMinimal';
import { BottomNavBar, HubType } from './components/ui/BottomNavBar';
import { HubNavigationController } from './components/ui/HubNavigationController';
const CotizadorForm = React.lazy(() => import('./components/cotizador/CotizadorForm').then(m => ({ default: m.CotizadorForm })));
const CotizacionBuilder = React.lazy(() => import('./components/cotizador/CotizacionBuilder').then(m => ({ default: m.CotizacionBuilder })));
import { TabLoadingSkeleton } from './components/ui/TabLoadingSkeleton';
import { StaffAuthGuard } from './components/auth/StaffAuthGuard';
import { toast } from './components/ui/ToastProvider';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { setErrorMonitoringContext } from './services/errorMonitoringService';
import { AppGlobalModals } from './components/app/AppGlobalModals';
import { useAppCloudSync } from './hooks/app/useAppCloudSync';
import { useCatalogosAndWorkspaceHandlers } from './hooks/app/useCatalogosAndWorkspaceHandlers';
import { useFinanzasHandlers } from './hooks/app/useFinanzasHandlers';
import { AppTabContent } from './components/app/AppTabContent';
import { useCotizacionesHandlers } from './hooks/app/useCotizacionesHandlers';
import { useCotizacionApprovalAndPayments } from './hooks/app/useCotizacionApprovalAndPayments';
import { useTallerHandlers } from './hooks/app/useTallerHandlers';
import { useConsumosRealesHandlers } from './hooks/app/useConsumosRealesHandlers';
import { usePosHandlers } from './hooks/app/usePosHandlers';
import { usePosUpdateHandler } from './hooks/app/usePosUpdateHandler';
import { descontarMaterialesDeOTsHelper, revertirMaterialesDeOTsHelper } from './hooks/app/revertirMaterialesDeOTs';

const WorkOrdersPipeline = React.lazy(() => import('./components/workflow/WorkOrdersPipeline').then(m => ({ default: m.WorkOrdersPipeline })));
const CotizacionesList = React.lazy(() => import('./components/cotizaciones/CotizacionesList').then(m => ({ default: m.CotizacionesList })));
const CuentasCobroList = React.lazy(() => import('./components/cuentasCobro/CuentasCobroList').then(m => ({ default: m.CuentasCobroList })));
const CatalogosManager = React.lazy(() => import('./components/catalogos/CatalogosManager').then(m => ({ default: m.CatalogosManager })));
const ProjectPlanView = React.lazy(() => import('./components/plan/ProjectPlanView').then(m => ({ default: m.ProjectPlanView })));
const STLAnalyzer = React.lazy(() => import('./components/stl/STLAnalyzer').then(m => ({ default: m.STLAnalyzer })));
const ProductosStockView = React.lazy(() => import('./components/stock/ProductosStockView').then(m => ({ default: m.ProductosStockView })));
const CustomerTrackingView = React.lazy(() => import('./components/tracking/CustomerTrackingView').then(m => ({ default: m.CustomerTrackingView })));
const WhatsAppPublicCatalogPortal = React.lazy(() => import('./features/whatsappCommerce/components/WhatsAppPublicCatalogPortal').then(m => ({ default: m.WhatsAppPublicCatalogPortal })));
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
const ManagerialManualView = React.lazy(() => import('./features/manual/ManagerialManualView').then(m => ({ default: m.ManagerialManualView })));
import { AuthSecurityService } from './services/authSecurityService';
import { isQaPreviewEnabled, getQaPreviewSeed } from './dev/qaPreviewFixtures';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';
import { WhatsAppNotificationService } from './services/whatsappNotificationService';
import { useUsuariosTaller } from './hooks/useUsuariosTaller';
import { useAuthorization } from './hooks/useAuthorization';
import { AccessDeniedView } from './components/ui/AccessDeniedView';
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
import { DEFAULT_MESSAGE_TEMPLATES } from './features/messagingTemplates/data/defaultTemplates';
import {
  mergeTemplatesWithDefaults,
  getDefaultTemplateByKey
} from './features/messagingTemplates/utils/templateEngine';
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
        'inicio', 'cotizador', 'pos', 'radar_comercial', 'whatsapp_comercial', 'envios', 'workflow', 'cotizaciones', 'cuentas', 'catalogos', 'materiales', 'directorio',
        'plan', 'stl', 'stock', 'seguimiento', 'finanzas', 'analitica', 'tareas', 'marketing', 'herramientas', 'calendario', 'usuarios', 'plantillas', 'manual'
      ];
      if (tabParam && validTabs.includes(tabParam)) {
        return tabParam;
      }
      if (params.get('ot') || params.get('cot')) {
        return 'seguimiento';
      }
    }
    return 'inicio';
  });

  const [activeHub, setActiveHub] = useState<HubType>(() => {
    if (activeTab === 'inicio') return 'inicio';
    if (['cotizador', 'cotizaciones', 'pos', 'radar_comercial', 'whatsapp_comercial', 'envios'].includes(activeTab)) return 'ventas';
    if (['workflow', 'stock', 'materiales', 'calendario', 'seguimiento'].includes(activeTab)) return 'taller';
    if (['cuentas', 'finanzas', 'analitica', 'plan'].includes(activeTab)) return 'finanzas';
    if (['herramientas', 'stl'].includes(activeTab)) return 'herramientas';
    return 'gestion';
  });

  const qaPreviewSeed = React.useMemo(
    () => (isQaPreviewEnabled() ? getQaPreviewSeed() : null),
    []
  );
  const isQaPreview = Boolean(qaPreviewSeed);

  const [activeOperator, setActiveOperator] = useState<string>(() => {
    if (isQaPreviewEnabled()) {
      return getQaPreviewSeed().operatorName;
    }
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
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(() =>
    isQaPreviewEnabled() ? false : isSupabaseConfigured
  );
  const [hasSupabaseJwt, setHasSupabaseJwt] = useState<boolean>(false);
  const [isClientPortalMode, setIsClientPortalMode] = useState<boolean>(() => {
    if (isQaPreviewEnabled()) return false;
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
    if (isQaPreviewEnabled()) return getQaPreviewSeed().operatorName;
    if (typeof window !== 'undefined') {
      const trusted = AuthSecurityService.checkTrustedDevice();
      if (trusted.isTrusted && trusted.staffUser) return trusted.staffUser;
      return localStorage.getItem('wjg_staff_user');
    }
    return null;
  });

  const [isStaffAuthenticated, setIsStaffAuthenticated] = useState<boolean>(() => {
    if (isQaPreviewEnabled()) return true;
    if (!isSupabaseConfigured && typeof window !== 'undefined') {
      const trusted = AuthSecurityService.checkTrustedDevice();
      if (trusted.isTrusted) return true;
      return sessionStorage.getItem('wjg_admin_unlocked') === 'true';
    }
    return false;
  });

  useEffect(() => {
    if (isQaPreview) {
      setIsCheckingAuth(false);
      return;
    }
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

  const canLoadStaffData =
    !isQaPreview && isStaffAuthenticated && !isClientPortalMode && (!isSupabaseConfigured || hasSupabaseJwt);

  // Hook de Usuarios de Taller y RBAC (solo consulta cuando el operador está autenticado con JWT)
  const { usuarios: usuariosTallerRaw, fetchUsuarios, cambiarPin, recuperarPin } = useUsuariosTaller(canLoadStaffData);
  const usuariosTaller = qaPreviewSeed ? qaPreviewSeed.usuarios : usuariosTallerRaw;
  const { currentUser, permisos, canAccessHub, canAccessTab, canManagePayments, canReversePayments } = useAuthorization(activeOperator, usuariosTaller);

  useEffect(() => {
    if (activeTab === 'inicio') {
      setActiveHub('inicio');
      return;
    }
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
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const hasDeepLink = Boolean(
        params.get('tab') || params.get('draft_review') || params.get('ot') || params.get('cot')
      );
      if (!hasDeepLink) {
        setActiveHub('inicio');
        setActiveTab('inicio');
      }
    }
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
  const [resinas, setResinas] = useState<Resina[]>(() => qaPreviewSeed?.resinas ?? StorageService.getResinas());
  const [filamentos, setFilamentos] = useState<Filamento[]>(() => qaPreviewSeed?.filamentos ?? StorageService.getFilamentos());
  const [produccionesInternas, setProduccionesInternas] = useState<RegistroProduccionInterna[]>(() => StorageService.getProduccionesInternas());
  const [insumos, setInsumos] = useState<Insumo[]>(() => qaPreviewSeed?.insumos ?? StorageService.getInsumos());
  const [maquinas, setMaquinas] = useState<Maquina[]>(() => StorageService.getMaquinas());
  const [personal, setPersonal] = useState<Personal[]>(() => StorageService.getPersonal());
  const [clientes, setClientes] = useState<Cliente[]>(() => qaPreviewSeed?.clientes ?? StorageService.getClientes());
  const [proveedores, setProveedores] = useState<Proveedor[]>(() => qaPreviewSeed?.proveedores ?? StorageService.getProveedores());
  const [config, setConfig] = useState<ConfiguracionTaller>(() => StorageService.getConfig());
  const [tarifarioCategorias, setTarifarioCategorias] = useState<TarifarioCategoria[]>(() => StorageService.getTarifarioCategorias());
  const [tarifasTamanos, setTarifasTamanos] = useState<TarifaTamano[]>(() => StorageService.getTarifasTamanos());
  const [cupones, setCupones] = useState<CuponDescuento[]>(() => StorageService.getCupones());
  const [productosStock, setProductosStock] = useState<ProductoStock[]>(() => qaPreviewSeed?.productosStock ?? StorageService.getProductosStock());

  // Estado Transaccional: Restaura automáticamente la cotización o borrador activo ante recargas en celular
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>(() => qaPreviewSeed?.cotizaciones ?? StorageService.getCotizaciones());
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
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>(() => qaPreviewSeed?.ordenes ?? StorageService.getOrdenes());
  const [cuentas, setCuentas] = useState<CuentaCobro[]>(() => qaPreviewSeed?.cuentas ?? StorageService.getCuentas());
  const [ventasExpress, setVentasExpress] = useState<VentaExpress[]>(() => qaPreviewSeed?.ventasExpress ?? StorageService.getVentasExpress());
  const [tareas, setTareas] = useState<TareaEquipo[]>(() => qaPreviewSeed?.tareas ?? StorageService.getTareas());
  const [solicitudesInsumos, setSolicitudesInsumos] = useState<SolicitudInsumo[]>(() => qaPreviewSeed?.solicitudesInsumos ?? StorageService.getSolicitudesInsumos());
  const [consumosReales, setConsumosReales] = useState<ConsumoRealProduccion[]>(() => StorageService.getConsumosReales());
  const [herramientas, setHerramientas] = useState<HerramientaLink[]>(() => StorageService.getHerramientas());
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => qaPreviewSeed?.calendarEvents ?? StorageService.getCalendarEvents());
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
    setErrorMonitoringContext({
      module: activeTab,
      role: currentUser?.rol || 'staff'
    });
  }, [activeTab, currentUser?.rol]);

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

  // Sincronización bidireccional delegada a useAppCloudSync (ver montaje más abajo tras recalcularCotizacionesNoAceptadas)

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


  const revertirMaterialesDeOTs = (otsTarget: OrdenTrabajo[]) => {
    revertirMaterialesDeOTsHelper(otsTarget, {
      consumosReales,
      resinas,
      filamentos,
      insumos,
      setResinas,
      setFilamentos,
      setInsumos,
      setConsumosReales
    });
  };

  const descontarMaterialesDeOTs = (otsTarget: OrdenTrabajo[]) => {
    descontarMaterialesDeOTsHelper(otsTarget, {
      consumosReales,
      resinas,
      filamentos,
      insumos,
      setResinas,
      setFilamentos,
      setInsumos,
      dispararAlertasStockBajo
    });
  };

  const {
    sincronizarPiezasEnCotizacionActiva,
    recalcularCotizacionesNoAceptadas,
    handleToggleModoMargenCotizacion,
    handleAgregarPieza,
    handleLoadPieceToCalculator,
    handleRemoveDraftPiece,
    handleUpdateDraftPiece,
    handleUpdateDraftPieceQuantity,
    handleUpdateDraftPieceImage,
    handleEditarCotizacion,
    handleCancelarEdicion,
    handleNuevaCotizacion,
    handleSaveCotizacion,
    handleActualizarRevisionCotizacion,
    handleCancelarCotizacion,
    handleEliminarCotizacion,
    pendingCotSyncCount,
    handleForceSyncLocalCotizaciones,
    handleReasignarResponsableCotizacion
  } = useCotizacionesHandlers({
    activeOperator,
    currentUser,
    usuariosTaller,
    cotizaciones,
    ordenes,
    cuentas,
    resinas,
    filamentos,
    insumos,
    maquinas,
    personal,
    config,
    draftPieces,
    editingCotizacion,
    pieceToEditInCalculator,
    setCotizaciones,
    setOrdenes,
    setCuentas,
    setDraftPieces,
    setEditingCotizacion,
    setPieceToEditInCalculator,
    setStlAppliedData,
    syncCloudDataRef,
    revertirMaterialesDeOTs,
    setActiveTab,
    setSavingCloudLabel,
    setPendingOutboxCount,
    markLocalMutation,
    isUuidStrict,
    runAlertAutoCloseReconciliation
  });

  // Alternar modo de cobro (Margen Bruto ⇄ Markup) en una cotización desde la lista

  const recalcularCotizacionesNoAceptadasRef = React.useRef(recalcularCotizacionesNoAceptadas);
  recalcularCotizacionesNoAceptadasRef.current = recalcularCotizacionesNoAceptadas;

  useAppCloudSync({
    canLoadStaffData,
    isUuidStrict,
    resinas,
    filamentos,
    insumos,
    maquinas,
    config,
    syncCloudDataRef,
    isSyncingCloudRef,
    lastFullSyncAtRef,
    lastLocalMutationRef,
    lastEntityMutationRef,
    lastActivityToastRef,
    realtimeStatusRef,
    rescuedLocalCotsRef,
    recalcularCotizacionesNoAceptadasRef,
    setResinas,
    setFilamentos,
    setProduccionesInternas,
    setInsumos,
    setMaquinas,
    setPersonal,
    setClientes,
    setProveedores,
    setConfig,
    setTarifarioCategorias,
    setTarifasTamanos,
    setProductosStock,
    setCotizaciones,
    setOrdenes,
    setCuentas,
    setVentasExpress,
    setTareas,
    setSolicitudesInsumos,
    setConsumosReales,
    setHerramientas,
    setCalendarEvents,
    setPlantillasMensajes,
    setCupones,
    setGoogleCalendarStatus,
    setCloudSyncStatus,
    setRealtimeStatus,
    setPendingOutboxCount,
    setLastSyncAt
  });

  const {
    handleAddCliente,
    handleGuardarProduccionInterna,
    handleEliminarProduccionInterna,
    handleUpdateProductosStock,
    handleDeleteProductoStock,
    handleUpdateResinas,
    handleDeleteResina,
    handleUpdateFilamentos,
    handleDeleteFilamento,
    handleUpdateInsumos,
    handleDeleteInsumo,
    handleGuardarTarea,
    handleActualizarTarea,
    handleEliminarTarea,
    handleCrearSolicitudInsumo,
    handleActualizarSolicitudInsumo,
    handleEliminarSolicitudInsumo,
    handleSaveHerramienta,
    handleDeleteHerramienta,
    handleRestoreDefaultHerramientas,
    refreshGoogleCalendarStatus,
    handleSyncGoogleCalendar,
    handleSaveCalendarEvent,
    handleDeleteCalendarEvent,
    handleSavePlantilla,
    handleDeletePlantilla,
    handleRestoreDefaultPlantilla,
    handleSaveTarifarioCategoria,
    handleDeleteTarifarioCategoria,
    handleSaveTarifaTamano,
    handleDeleteTarifaTamano,
    handleSaveCupon,
    handleDeleteCupon,
    handleRegistrarUsoCupon,
    handleActualizarPrecioVitrina
  } = useCatalogosAndWorkspaceHandlers({
    isStaffAuthenticated,
    activeOperator,
    currentUser,
    usuariosTaller,
    clientes,
    cotizaciones,
    ventasExpress,
    ordenes,
    resinas,
    filamentos,
    insumos,
    maquinas,
    personal,
    config,
    produccionesInternas,
    productosStock,
    tareas,
    solicitudesInsumos,
    herramientas,
    calendarEvents,
    plantillasMensajes,
    googleCalendarStatus,
    setClientes,
    setCotizaciones,
    setVentasExpress,
    setOrdenes,
    setProduccionesInternas,
    setFilamentos,
    setResinas,
    setInsumos,
    setProductosStock,
    setTareas,
    setSolicitudesInsumos,
    setHerramientas,
    setCalendarEvents,
    setGoogleCalendarStatus,
    setPlantillasMensajes,
    setTarifarioCategorias,
    setTarifasTamanos,
    setCupones,
    markLocalMutation,
    setActiveHub,
    setActiveTab,
    dispararAlertasStockBajo,
    recalcularCotizacionesNoAceptadas,
    runAlertAutoCloseReconciliation
  });

  const {
    handleGenerarCuentaCobro,
    handleUpdatePago,
    handleCrearCuentaCobro,
    handleEliminarCuentaCobro,
    handleRegistrarPagoConsolidado
  } = useFinanzasHandlers({
    activeOperator,
    config,
    cuentas,
    cotizaciones,
    ordenes,
    ventasExpress,
    clientes,
    setCuentas,
    setCotizaciones,
    setOrdenes,
    setVentasExpress,
    setActiveTab,
    setSavingCloudLabel,
    setPendingOutboxCount,
    markLocalMutation,
    handleAddCliente,
    runAlertAutoCloseReconciliation
  });

  const { handleAprobarCotizacion, handleActualizarPagoCotizacion } = useCotizacionApprovalAndPayments({
    activeOperator,
    currentUser,
    config,
    usuariosTaller,
    cotizaciones,
    ordenes,
    cuentas,
    setCotizaciones,
    setOrdenes,
    setCuentas,
    setActiveTab,
    setSavingCloudLabel,
    setPendingOutboxCount,
    markLocalMutation,
    runAlertAutoCloseReconciliation
  });

  const {
    handleUpdateEstadoOT,
    handleCrearOrdenRapida,
    handleActualizarOT,
    handleEliminarOT
  } = useTallerHandlers({
    activeOperator,
    currentUser,
    usuariosTaller,
    ordenes,
    cotizaciones,
    cuentas,
    ventasExpress,
    productosStock,
    resinas,
    filamentos,
    insumos,
    maquinas,
    config,
    setOrdenes,
    setCotizaciones,
    setCuentas,
    setVentasExpress,
    setProductosStock,
    setResinas,
    setFilamentos,
    setInsumos,
    setMaquinas,
    setSavingCloudLabel,
    setPendingOutboxCount,
    markLocalMutation,
    dispararAlertasStockBajo,
    runAlertAutoCloseReconciliation
  });

  const { handleSaveConsumoReal, handleDeleteConsumoReal } = useConsumosRealesHandlers({
    consumosReales,
    ordenes,
    resinas,
    filamentos,
    insumos,
    setConsumosReales,
    setOrdenes,
    setResinas,
    setFilamentos,
    setInsumos,
    markLocalMutation,
    dispararAlertasStockBajo
  });

  const {
    handleGuardarVentaExpress,
    handleMarcarPOSEntregada,
    handleEliminarVentaExpress,
    handleReasignarResponsablePOS
  } = usePosHandlers({
    activeOperator,
    currentUser,
    usuariosTaller,
    clientes,
    ventasExpress,
    ordenes,
    cuentas,
    productosStock,
    config,
    setVentasExpress,
    setOrdenes,
    setCuentas,
    setProductosStock,
    setSavingCloudLabel,
    setPendingOutboxCount,
    markLocalMutation,
    handleAddCliente,
    revertirMaterialesDeOTs,
    descontarMaterialesDeOTs,
    runAlertAutoCloseReconciliation
  });

  const { handleActualizarVentaExpress } = usePosUpdateHandler({
    activeOperator,
    currentUser,
    usuariosTaller,
    ventasExpress,
    ordenes,
    cuentas,
    productosStock,
    config,
    setVentasExpress,
    setOrdenes,
    setCuentas,
    setProductosStock,
    setSavingCloudLabel,
    setPendingOutboxCount,
    markLocalMutation,
    runAlertAutoCloseReconciliation
  });

  const handleRegistrarContactoComercial = async (tipo: 'cotizacion' | 'pos', id: string) => {
    markLocalMutation(tipo === 'cotizacion' ? 'cotizacion' : 'venta_express');
    const nowIso = new Date().toISOString();
    if (tipo === 'cotizacion') {
      const target = cotizaciones.find(c => c.id === id);
      if (!target) return;
      const upd: Cotizacion = { ...target, ultima_actividad_at: nowIso };
      const nextList = cotizaciones.map(c => (c.id === id ? upd : c));
      setCotizaciones(nextList);
      StorageService.saveCotizaciones(nextList);
      StorageService.markEntityMutated('cotizacion', upd.numero_cot, upd);
      await CloudSyncService.saveCotizacion(upd);
      toast.success(`Contacto registrado hoy en ${upd.numero_cot}.`);
    } else {
      const target = ventasExpress.find(v => v.id === id);
      if (!target) return;
      const upd: VentaExpress = { ...target, ultima_actividad_at: nowIso };
      const nextList = ventasExpress.map(v => (v.id === id ? upd : v));
      setVentasExpress(nextList);
      StorageService.saveVentasExpress(nextList);
      StorageService.markEntityMutated('venta', upd.id, upd);
      await CloudSyncService.saveVentaExpress(upd);
      toast.success(`Contacto registrado hoy en ${upd.numero_venta}.`);
    }
  };



  // Aprobar Cotización -> Dispara automáticamente Órdenes de Trabajo (OT) y registra pagos / cuentas de cobro








  // Guardar / Actualizar Consumo Real de Taller o Pintor (con ajuste opcional de bodega y costo real acumulado en OT)















  // Reasignar responsable comercial en Venta POS y propagar a OT vinculada


  // Handler para Actualizar Trazabilidad STL, detalles de OT y Pagos



  const pendingOTs = ordenes.filter(
    o => o.estado !== 'Listo para Entrega' && !isOrdenTrabajoClosed(o, cotizaciones, ventasExpress)
  ).length;

  // Portal público aislado de Catálogo / Cotizador Rápido WhatsApp (`?portal=catalogo-wa` o `?portal=cotizar-wa`)
  const isWaCatalogPortal =
    typeof window !== 'undefined' &&
    ['catalogo-wa', 'cotizar-wa'].includes(new URLSearchParams(window.location.search).get('portal') || '');

  if (isWaCatalogPortal) {
    return (
      <div className="app-container" style={{ minHeight: '100vh', background: 'var(--bg-main)' }}>
        <main className="main-content" style={{ padding: '20px 14px 48px', maxWidth: '960px', margin: '0 auto' }}>
          <ErrorBoundary fallbackTitle="Error al cargar el catálogo rápido" moduleName="whatsapp_public_portal" userRole="public">
            <React.Suspense fallback={<TabLoadingSkeleton />}>
              <WhatsAppPublicCatalogPortal />
            </React.Suspense>
          </ErrorBoundary>
        </main>
      </div>
    );
  }

  // Si estamos en Modo Portal de Cliente Aislado, NO mostrar barra de navegación ni exponer datos internos
  if (isClientPortalMode) {
    return (
      <div className="app-container" style={{ minHeight: '100vh', background: 'var(--bg-main)' }}>
        <main className="main-content" style={{ padding: '24px 16px', maxWidth: '850px', margin: '0 auto' }}>
          <ErrorBoundary fallbackTitle="Error al cargar el portal de seguimiento" moduleName="tracking" userRole="public">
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
        onGoHome={() => {
          setActiveHub('inicio');
          setActiveTab('inicio');
        }}
        isHomeActive={activeTab === 'inicio'}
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
              setActiveHub('inicio');
              setActiveTab('inicio');
            }}
          />
        ) : (
          <ErrorBoundary fallbackTitle="Error al cargar la sección activa" moduleName={activeTab} userRole={currentUser?.rol || 'staff'}>
            <AppTabContent
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              setActiveHub={setActiveHub}
              activeOperator={activeOperator}
              currentUser={currentUser}
              permisos={permisos}
              canAccessHub={canAccessHub}
              canAccessTab={canAccessTab}
              canManagePayments={canManagePayments}
              canReversePayments={canReversePayments}
              whatsappHealthStatus={whatsappHealthStatus}
              cloudSyncStatus={cloudSyncStatus}
              usuariosTaller={usuariosTaller}
              resinas={resinas}
              filamentos={filamentos}
              insumos={insumos}
              maquinas={maquinas}
              personal={personal}
              clientes={clientes}
              proveedores={proveedores}
              config={config}
              tarifarioCategorias={tarifarioCategorias}
              tarifasTamanos={tarifasTamanos}
              cupones={cupones}
              productosStock={productosStock}
              cotizaciones={cotizaciones}
              ordenes={ordenes}
              cuentas={cuentas}
              ventasExpress={ventasExpress}
              tareas={tareas}
              solicitudesInsumos={solicitudesInsumos}
              consumosReales={consumosReales}
              herramientas={herramientas}
              calendarEvents={calendarEvents}
              plantillasMensajes={plantillasMensajes}
              googleCalendarStatus={googleCalendarStatus}
              draftPieces={draftPieces}
              editingCotizacion={editingCotizacion}
              stlAppliedData={stlAppliedData}
              setStlAppliedData={setStlAppliedData}
              pieceToEditInCalculator={pieceToEditInCalculator}
              setPieceToEditInCalculator={setPieceToEditInCalculator}
              financeInitialSubTab={financeInitialSubTab}
              setFinanceInitialSubTab={setFinanceInitialSubTab}
              pendingCotSyncCount={pendingCotSyncCount}
              setDraftPieces={setDraftPieces}
              setCotizaciones={setCotizaciones}
              setTarifarioCategorias={setTarifarioCategorias}
              setProductosStock={setProductosStock}
              setResinas={setResinas}
              setFilamentos={setFilamentos}
              setInsumos={setInsumos}
              setMaquinas={setMaquinas}
              setPersonal={setPersonal}
              setClientes={setClientes}
              setProveedores={setProveedores}
              setConfig={setConfig}
              setTarifasTamanos={setTarifasTamanos}
              setCalendarEvents={setCalendarEvents}
              setShowDailyBriefingModal={setShowDailyBriefingModal}
              setShowBackupModal={setShowBackupModal}
              setShowWhatsAppModal={setShowWhatsAppModal}
              setShowGoogleCalendarModal={setShowGoogleCalendarModal}
              setShowModalProduccionInterna={setShowModalProduccionInterna}
              onOpenClosedOrdersArchive={handleOpenClosedOrdersArchive}
              markLocalMutation={markLocalMutation}
              handleManualSyncNow={handleManualSyncNow}
              recalcularCotizacionesNoAceptadas={recalcularCotizacionesNoAceptadas}
              handleAgregarPieza={handleAgregarPieza}
              handleLoadPieceToCalculator={handleLoadPieceToCalculator}
              handleRemoveDraftPiece={handleRemoveDraftPiece}
              handleUpdateDraftPiece={handleUpdateDraftPiece}
              handleUpdateDraftPieceQuantity={handleUpdateDraftPieceQuantity}
              handleUpdateDraftPieceImage={handleUpdateDraftPieceImage}
              handleEditarCotizacion={handleEditarCotizacion}
              handleCancelarEdicion={handleCancelarEdicion}
              handleNuevaCotizacion={handleNuevaCotizacion}
              handleSaveCotizacion={handleSaveCotizacion}
              handleAprobarCotizacion={handleAprobarCotizacion}
              handleActualizarRevisionCotizacion={handleActualizarRevisionCotizacion}
              handleActualizarPagoCotizacion={handleActualizarPagoCotizacion}
              handleToggleModoMargenCotizacion={handleToggleModoMargenCotizacion}
              handleCancelarCotizacion={handleCancelarCotizacion}
              handleEliminarCotizacion={handleEliminarCotizacion}
              handleForceSyncLocalCotizaciones={handleForceSyncLocalCotizaciones}
              handleReasignarResponsableCotizacion={handleReasignarResponsableCotizacion}
              handleUpdateEstadoOT={handleUpdateEstadoOT}
              handleCrearOrdenRapida={handleCrearOrdenRapida}
              handleActualizarOT={handleActualizarOT}
              handleEliminarOT={handleEliminarOT}
              handleSaveConsumoReal={handleSaveConsumoReal}
              handleDeleteConsumoReal={handleDeleteConsumoReal}
              handleGenerarCuentaCobro={handleGenerarCuentaCobro}
              handleUpdatePago={handleUpdatePago}
              handleCrearCuentaCobro={handleCrearCuentaCobro}
              handleEliminarCuentaCobro={handleEliminarCuentaCobro}
              handleRegistrarPagoConsolidado={handleRegistrarPagoConsolidado}
              handleGuardarVentaExpress={handleGuardarVentaExpress}
              handleActualizarVentaExpress={handleActualizarVentaExpress}
              handleMarcarPOSEntregada={handleMarcarPOSEntregada}
              handleEliminarVentaExpress={handleEliminarVentaExpress}
              handleReasignarResponsablePOS={handleReasignarResponsablePOS}
              handleRegistrarContactoComercial={handleRegistrarContactoComercial}
              handleAddCliente={handleAddCliente}
              handleUpdateResinas={handleUpdateResinas}
              handleDeleteResina={handleDeleteResina}
              handleUpdateFilamentos={handleUpdateFilamentos}
              handleDeleteFilamento={handleDeleteFilamento}
              handleUpdateInsumos={handleUpdateInsumos}
              handleDeleteInsumo={handleDeleteInsumo}
              handleUpdateProductosStock={handleUpdateProductosStock}
              handleDeleteProductoStock={handleDeleteProductoStock}
              handleGuardarTarea={handleGuardarTarea}
              handleActualizarTarea={handleActualizarTarea}
              handleEliminarTarea={handleEliminarTarea}
              handleCrearSolicitudInsumo={handleCrearSolicitudInsumo}
              handleActualizarSolicitudInsumo={handleActualizarSolicitudInsumo}
              handleEliminarSolicitudInsumo={handleEliminarSolicitudInsumo}
              handleSaveHerramienta={handleSaveHerramienta}
              handleDeleteHerramienta={handleDeleteHerramienta}
              handleRestoreDefaultHerramientas={handleRestoreDefaultHerramientas}
              refreshGoogleCalendarStatus={refreshGoogleCalendarStatus}
              handleSyncGoogleCalendar={handleSyncGoogleCalendar}
              handleSaveCalendarEvent={handleSaveCalendarEvent}
              handleDeleteCalendarEvent={handleDeleteCalendarEvent}
              handleSavePlantilla={handleSavePlantilla}
              handleDeletePlantilla={handleDeletePlantilla}
              handleRestoreDefaultPlantilla={handleRestoreDefaultPlantilla}
              handleSaveTarifarioCategoria={handleSaveTarifarioCategoria}
              handleDeleteTarifarioCategoria={handleDeleteTarifarioCategoria}
              handleSaveTarifaTamano={handleSaveTarifaTamano}
              handleDeleteTarifaTamano={handleDeleteTarifaTamano}
              handleSaveCupon={handleSaveCupon}
              handleDeleteCupon={handleDeleteCupon}
              handleRegistrarUsoCupon={handleRegistrarUsoCupon}
              handleActualizarPrecioVitrina={handleActualizarPrecioVitrina}
              onRefreshUsuarios={fetchUsuarios}
            />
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
          if (hub === 'inicio') {
            setActiveHub('inicio');
            setActiveTab('inicio');
            return;
          }
          if (!canAccessHub(hub)) {
            toast.warning(`Acceso restringido: ${activeOperator} no tiene privilegios para el área de ${hub.toUpperCase()}`);
            return;
          }
          setActiveHub(hub);
          const defaultTabs: Record<Exclude<HubType, 'inicio'>, TabType> = {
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

      <AppGlobalModals
        showBackupModal={showBackupModal}
        setShowBackupModal={setShowBackupModal}
        cloudSyncStatus={cloudSyncStatus}
        showStaffModal={showStaffModal}
        setShowStaffModal={setShowStaffModal}
        onStaffLoginSuccess={handleStaffLoginSuccess}
        onStaffLogout={handleStaffLogout}
        isStaffAuthenticated={isStaffAuthenticated}
        staffUser={staffUser}
        showDailyBriefingModal={showDailyBriefingModal}
        setShowDailyBriefingModal={setShowDailyBriefingModal}
        config={config}
        setConfig={setConfig}
        usuariosTaller={usuariosTaller}
        cotizaciones={cotizaciones}
        ventasExpress={ventasExpress}
        ordenes={ordenes}
        showWhatsAppModal={showWhatsAppModal}
        setShowWhatsAppModal={setShowWhatsAppModal}
        showModalProduccionInterna={showModalProduccionInterna}
        setShowModalProduccionInterna={setShowModalProduccionInterna}
        filamentos={filamentos}
        resinas={resinas}
        maquinas={maquinas}
        produccionesInternas={produccionesInternas}
        onGuardarProduccionInterna={handleGuardarProduccionInterna}
        onEliminarProduccionInterna={handleEliminarProduccionInterna}
        showGoogleCalendarModal={showGoogleCalendarModal}
        setShowGoogleCalendarModal={setShowGoogleCalendarModal}
        googleCalendarStatus={googleCalendarStatus}
        onRefreshGoogleStatus={refreshGoogleCalendarStatus}
        onPullGoogleEvents={handleSyncGoogleCalendar}
        showChangePinModal={showChangePinModal}
        setShowChangePinModal={setShowChangePinModal}
        currentUserId={currentUser.id}
        currentUserNombre={currentUser.nombre}
        onCambiarPinInterno={cambiarPin}
        onRecuperarPin={recuperarPin}
      />
    </div>
  );
};
