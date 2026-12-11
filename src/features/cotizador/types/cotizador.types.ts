import { 
  Resina, 
  Filamento,
  Maquina, 
  Insumo, 
  Personal, 
  ConfiguracionTaller, 
  PiezaCotizada,
  TarifaTamano,
  TarifarioCategoria,
  EstadoCotizacion,
  ConsumoRealProduccion,
  ModoMargen,
  CuponDescuento
} from '../../../types';
import type { UsuarioTaller } from '../../../types/usuarios.types';

export interface ItemPinturaForm {
  tempId: string;
  insumoId: string;
  cantidadMl: number;
}

export interface ItemAccesorioForm {
  tempId: string;
  insumoId: string;
  cantidad: number; // Fracción decimal o unidades (ej. 0.2, 1, 0.05)
  modoConsumo?: 'unidad' | 'porcentaje'; // 'unidad' (ej. 0.2 o 1 und) o 'porcentaje' (ej. 5% del total)
  valorEntrada?: number; // Valor ingresado en el input (ej. 5 cuando es 5%, o 0.2 cuando es fracción)
}

export interface ItemMaquinaExtraForm {
  tempId: string;
  maquinaId: string;
  proceso: string;
  tiempoMin: number;
  mostrarEnCliente?: boolean;
}

export interface ItemEmpaqueForm {
  tempId: string;
  insumoId: string;
  cantidad: number;
}

export interface ItemEnlaceCompraForm {
  tempId: string;
  titulo: string;
  url: string;
  costoEstimado?: number;
}

export interface CotizadorFormProps {
  resinas: Resina[];
  filamentos?: Filamento[];
  maquinas: Maquina[];
  insumos: Insumo[];
  personal: Personal[];
  config: ConfiguracionTaller;
  tarifasTamanos?: TarifaTamano[];
  tarifarioCategorias?: TarifarioCategoria[];
  onAgregarPieza: (pieza: PiezaCotizada) => void;
  onOpenSTLViewer?: () => void;
  onNavigateToCatalogos?: () => void;
  initialPieceData?: {
    altoMm?: number;
    anchoMm?: number;
    profundidadMm?: number;
    pesoResinaG?: number;
    pesoFilamentoG?: number;
    tiempoImpresionMin?: number;
    tecnologia?: import('../../../types').TecnologiaFabricacion;
    resinaId?: string;
    filamentoId?: string;
    nombrePieza?: string;
    imagenUrl?: string;
    tipoEstructura?: 'solido' | 'ahuecado';
    porcentajeRelleno?: number;
    amsActivo?: boolean;
    amsColores?: number;
    amsPurgaGramos?: number;
    enlacesCompra?: { titulo: string; url: string; costo_estimado?: number }[];
  } | null;
  piezaEnEdicion?: PiezaCotizada | null;
  onCancelarEdicionPieza?: () => void;
  consumosReales?: ConsumoRealProduccion[];
}

export interface CotizacionBuilderProps {
  items: PiezaCotizada[];
  clientes: import('../../../types').Cliente[];
  config: ConfiguracionTaller;
  cotizaciones?: import('../../../types').Cotizacion[];
  cotizacionEnEdicion?: import('../../../types').Cotizacion | null;
  resinas?: Resina[];
  filamentos?: Filamento[];
  maquinas?: Maquina[];
  insumos?: Insumo[];
  personal?: import('../../../types').Personal[];
  onCancelarEdicion?: () => void;
  onLimpiarBorrador?: () => void;
  onRemoveItem: (id: string) => void;
  onUpdatePiece?: (item: PiezaCotizada) => void;
  onUpdatePieceQuantity?: (id: string, newCantidad: number) => void;
  onUpdatePieceImage?: (id: string, imagenUrl: string) => void;
  onSaveCotizacion: (cotizacion: import('../../../types').Cotizacion) => void;
  onAddCliente: (cliente: import('../../../types').Cliente, opciones?: { allowShorterName?: boolean }) => import('../../../types').Cliente | void;
  onLoadPieceToCalculator?: (item: PiezaCotizada) => void;
  activeOperator?: string;
  activeOperatorId?: string;
  usuarios?: UsuarioTaller[];
  cupones?: CuponDescuento[];
  onAplicarCupon?: (codigo: string) => void;
}

export interface CotizadorItemListProps {
  items: PiezaCotizada[];
  onRemoveItem: (id: string) => void;
  onUpdatePieceQuantity?: (id: string, newCantidad: number) => void;
  onUpdatePieceImage?: (id: string, imagenUrl: string) => void;
  onOpenEditPiece: (item: PiezaCotizada) => void;
  onPreviewImage: (preview: { url: string; title: string }) => void;
  onItemImageUpload: (itemId: string, file: File) => void;
}

export interface CotizadorPaymentWarningProps {
  total: number;
  estadoPagoInicial: import('../../../types').EstadoPago;
  setEstadoPagoInicial: (estado: import('../../../types').EstadoPago) => void;
  abonoInicial: number;
  setAbonoInicial: (abono: number) => void;
  metodoPagoInicial: string;
  setMetodoPagoInicial: (metodo: string) => void;
  abonoEfectivo: number;
  saldoPendiente: number;
}

export interface CotizadorTotalsSummaryProps {
  subtotal: number;
  descuentoPorcentaje: number;
  setDescuentoPorcentaje: (desc: number) => void;
  descuentoMonto: number;
  cupones?: CuponDescuento[];
  cuponCodigo?: string;
  cuponDescuentoMonto?: number;
  onApplyCoupon?: (codigo: string, descuentoCOP: number) => void;
  onClearCoupon?: () => void;
  subtotalConDescuento: number;
  ivaPorcentaje: number;
  setIvaPorcentaje: (iva: number) => void;
  ivaMonto: number;
  ahorroVolumenTotal: number;
  total: number;
  // Switch global de modo de cobro y rentabilidad interna (SOLO EMPLEADOS)
  modoMargenCotizacion?: ModoMargen;
  onCambiarModoMargenCotizacion?: (nuevoModo: ModoMargen) => void;
  costoTotalTaller?: number;
  utilidadNetaEstimada?: number;
  margenRealCotizacionPct?: number;
  pisoMargenAlertaPct?: number;
  totalAlternoMargenBruto?: number;
  totalAlternoMarkup?: number;
  tipoEstado: EstadoCotizacion;
  setTipoEstado: (tipo: EstadoCotizacion) => void;
  vendedorNombre: string;
  setVendedorNombre: (nombre: string) => void;
  usuarios?: UsuarioTaller[];
  notas: string;
  setNotas: (notas: string) => void;
  diasEntrega?: number;
  fechaEntrega?: string;
  handleCambiarDiasEntrega?: (dias: number) => void;
  handleCambiarFechaEntrega?: (fecha: string) => void;
  tiempoEntregaTexto?: string;
  tieneItemsPendientes: boolean;
  esEdicion: boolean;
  numeroCotFinal: string;
  onSave: () => void;
  onSendWhatsApp: () => void;
  onSharePDFWhatsApp: () => void;
  onDownloadPDF: () => void;
  onVisualizarDocumento?: () => void;
  onCancelarEdicion?: () => void;
}
