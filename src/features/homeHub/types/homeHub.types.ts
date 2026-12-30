import type {
  CalendarEvent,
  Cliente,
  Cotizacion,
  CuentaCobro,
  Filamento,
  HerramientaLink,
  Insumo,
  OrdenTrabajo,
  PlantillaMensaje,
  ProductoStock,
  Proveedor,
  Resina,
  SolicitudInsumo,
  TabType,
  TareaEquipo,
  VentaExpress,
} from '../../../types';
import type { UsuarioTaller } from '../../../types/usuarios.types';
import type { WjgAlertTone } from '../../../components/ui/alertSystem';

export type HomeHubId = 'ventas' | 'taller' | 'finanzas' | 'gestion' | 'herramientas';

export type HomeModuleIconName =
  | 'calculator'
  | 'file-text'
  | 'zap'
  | 'radar'
  | 'truck'
  | 'kanban'
  | 'check-square'
  | 'package'
  | 'layers'
  | 'box'
  | 'calendar'
  | 'search-check'
  | 'bar-chart'
  | 'credit-card'
  | 'wallet'
  | 'clipboard-list'
  | 'users'
  | 'book-user'
  | 'message-square'
  | 'megaphone'
  | 'book-open'
  | 'settings'
  | 'wrench';

export interface HomeModuleTile {
  id: string;
  tab: Exclude<TabType, 'inicio'>;
  hub: HomeHubId;
  title: string;
  description: string;
  iconName: HomeModuleIconName;
  metricValue: string;
  metricLabel: string;
  alertTone: WjgAlertTone;
  alertBadge?: string;
  keywords: string[];
  isQuickAccess?: boolean;
}

export interface HomeHubGroup {
  id: HomeHubId;
  title: string;
  subtitle: string;
  accentColor: string;
  tiles: HomeModuleTile[];
  alertCount: number;
}

export interface HomeHubSummaryStats {
  activeOTsCount: number;
  readyToDeliverCount: number;
  pendingQuotesCount: number;
  pendingDebtsCount: number;
  pendingDebtsTotalCOP: number;
  stockAlertsCount: number;
  stockOutCount: number;
  pendingTasksCount: number;
  pendingSuppliesCount: number;
}

export interface HomeHubLiveData {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  productosStock: ProductoStock[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  tareas: TareaEquipo[];
  solicitudesInsumos: SolicitudInsumo[];
  calendarEvents: CalendarEvent[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  plantillasMensajes: PlantillaMensaje[];
  herramientas: HerramientaLink[];
  usuariosTaller: UsuarioTaller[];
  draftPiecesCount?: number;
}

export interface HomeHubModel {
  summary: HomeHubSummaryStats;
  quickAccess: HomeModuleTile[];
  groups: HomeHubGroup[];
}
