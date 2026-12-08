import React, { useState, useMemo } from 'react';
import { 
  Camera, 
  DollarSign, 
  UserPlus,
  UserCheck,
  Users,
  AlertTriangle, 
  Send, 
  Sparkles, 
  Trash2, 
  Plus, 
  Search, 
  Receipt,
  RotateCcw,
  Edit3,
  Wrench,
  CheckCircle2,
  Boxes,
  Copy,
  FileText,
  Link2,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WjgBadge, WjgButton, WjgProgressBar, WjgSearchInput, WjgSelect, getAlertSurfaceClassName, resolvePaymentAlert, toast } from '../ui';
import {
  VentaExpress,
  EstadoPagoExpress,
  ModoDescuentoStockPOS,
  VentaExpressItem,
  CancelacionPOSOptions
} from '../../types/pos';
import {
  CalendarEvent,
  Cliente,
  ConfiguracionTaller,
  Insumo,
  OrdenTrabajo,
  TabType,
  ProductoStock,
  Cotizacion,
  TarifaTamano,
  TarifarioCategoria
} from '../../types';
import {
  TEMATICAS_SUGERIDAS,
  TarifaSelectionPayload,
  TarifarioPickerModal
} from '../../features/tarifario';
import { resolveModoDescuentoStockPOS, ventaTieneStockDescontado } from '../../services/inventoryDeductionHelper';
import {
  createEmptyPosItem,
  normalizeVentaItems,
  resolveEstadoPagoPOS,
  summarizeVentaItems
} from '../../utils/posItemsHelper';
import { POSItemsCartEditor } from './POSItemsCartEditor';
import { ModalCancelarVentaPOS } from './ModalCancelarVentaPOS';
import { UsuarioTaller } from '../../types/usuarios.types';
import { ModuleAlertBar } from '../alerts/ModuleAlertBar';
import { evaluateVentasPosAlerts } from '../../services/operationalAlertsService';
import {
  calcularAlertaCobro,
  generarConsecutivoPOS,
  generarTextoComprobantePOS,
  generarWhatsAppComprobantePOS,
  generarTextoRecordatorioCobro
} from '../../services/posService';
import { openWhatsApp } from '../../services/whatsappService';
import { ModalEditarVentaExpress } from './ModalEditarVentaExpress';
import { ModalConfirmacionWhatsApp } from '../common/ModalConfirmacionWhatsApp';
import { ModalVisualizadorDocumento } from '../common/ModalVisualizadorDocumento';
import { WjgMessageDispatcherModal } from '../messaging/WjgMessageDispatcherModal';
import { DocumentDispatchActions } from '../messaging/DocumentDispatchActions';
import { generarPDFReciboPOSBase64, obtenerBlobURLReciboPOS } from '../../services/pdfService';
import { LEYENDA_IVA_CERO } from '../../features/cotizador/utils/pricingCalculator';
import { StorageService } from '../../services/storageService';
import {
  buildContextFromVentaPOS,
  getTemplateByKey,
  renderPlantilla,
  resolvePosReceiptTemplateKey
} from '../../features/messagingTemplates';
import {
  CatalogoClientesStats,
  FiltroTipoCliente,
  coincideBusquedaCliente,
  buscarCoincidenciasCliente,
  normalizarNitCc,
  normalizarCorreo
} from '../../utils/customerClassification';
import { OwnerBadgeSelector } from '../common/OwnerBadgeSelector';
import {
  getOwnerFilterOptions,
  matchesOwnerFilter,
  normalizeOwnerName,
  resolveOwnerId
} from '../../utils/salesOwnership';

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
  onGuardarVenta: (nuevaVenta: VentaExpress) => void;
  onActualizarVenta: (ventaActualizada: VentaExpress, opciones?: { origen?: 'edicion' | 'abono' | 'revision' }) => void;
  onReasignarResponsable?: (ventaId: string, nuevoResponsable: string | null) => void;
  onEliminarVenta?: (ventaId: string, opciones?: CancelacionPOSOptions) => void;
  onCrearCliente?: (cliente: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente | void;
  onNavigateTab?: (tab: TabType) => void;
  usuarios?: UsuarioTaller[];
  calendarEvents?: CalendarEvent[];
  googleCalendarConnected?: boolean;
  activeOperator?: string;
  activeOperatorId?: string;
  onAlertEventSaved?: (event: CalendarEvent) => void;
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
  onGuardarVenta,
  onActualizarVenta,
  onReasignarResponsable,
  onEliminarVenta,
  onCrearCliente,
  onNavigateTab,
  usuarios = [],
  calendarEvents = [],
  googleCalendarConnected = false,
  activeOperator,
  activeOperatorId,
  onAlertEventSaved
}) => {
  const posSinPagarAlerts = useMemo(() => evaluateVentasPosAlerts(ventas), [ventas]);
  // Form State (POS 2.0 multi-producto)
  const [itemsForm, setItemsForm] = useState<VentaExpressItem[]>(() => [
    createEmptyPosItem({ precio_unitario: 80000, estado_entrega: 'no_entregado', estado_diseno: 'ya_realizado' })
  ]);
  const [tematicaOcasion, setTematicaOcasion] = useState<string>('');
  const [showTarifarioPicker, setShowTarifarioPicker] = useState<boolean>(false);
  const [tarifarioTargetIndex, setTarifarioTargetIndex] = useState<number>(0);
  const [esFiado, setEsFiado] = useState<boolean>(false);
  const [clienteIdSeleccionado, setClienteIdSeleccionado] = useState<string>('');
  const [clienteNombre, setClienteNombre] = useState<string>('');
  const [clienteTelefono, setClienteTelefono] = useState<string>('');
  const [clienteNitCc, setClienteNitCc] = useState<string>('');
  const [clienteCorreo, setClienteCorreo] = useState<string>('');
  const [mostrarSugerenciasCliente, setMostrarSugerenciasCliente] = useState<boolean>(false);
  const [homonimoIgnorado, setHomonimoIgnorado] = useState<boolean>(false);
  const [total, setTotal] = useState<number | ''>(80000);
  const [abono, setAbono] = useState<number | ''>(40000);
  const [fechaPrometida, setFechaPrometida] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().slice(0, 10);
  });
  const [metodoPago, setMetodoPago] = useState<string>('Bre-B');
  const [copiadoLlavePOS, setCopiadoLlavePOS] = useState<boolean>(false);

  const handleCopiarLlaveBreB = () => {
    navigator.clipboard.writeText('0090778625');
    setCopiadoLlavePOS(true);
    toast.success('Llave Bre-B (0090778625) copiada al portapapeles');
    setTimeout(() => setCopiadoLlavePOS(false), 2500);
  };

  const [notas, setNotas] = useState<string>('');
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

  // Conteos para los chips segmentadores por tipo de cliente
  const conteosTipoCliente = useMemo(() => {
    let nuevos = 0;
    let recurrentes = 0;
    ventas.forEach(v => {
      if (clientesStats.esClienteNuevo({ nombre: v.cliente_nombre, telefono: v.cliente_telefono })) {
        nuevos++;
      } else {
        recurrentes++;
      }
    });
    return { todos: ventas.length, nuevos, recurrentes };
  }, [ventas, clientesStats]);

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
  const [estadoPagoModal, setEstadoPagoModal] = useState<EstadoPagoExpress>('Abono Parcial');
  const [abonoTotalModal, setAbonoTotalModal] = useState<number>(0);
  const [metodoPagoModal, setMetodoPagoModal] = useState<string>('Bre-B');
  const [modalFechaPrometida, setModalFechaPrometida] = useState<string>('');
  const [ventaParaConfirmarWhatsApp, setVentaParaConfirmarWhatsApp] = useState<VentaExpress | null>(null);
  const [ivaPorcentajePOS, setIvaPorcentajePOS] = useState<number>(0);

  const itemsSummary = useMemo(() => summarizeVentaItems(itemsForm), [itemsForm]);

  const handleItemsChange = (nextItems: VentaExpressItem[]) => {
    setItemsForm(nextItems);
    const sum = summarizeVentaItems(nextItems);
    setTotal(sum.totalBruto);
  };

  // Modal Visualizador de Documentos PDF y Texto Estructurado
  const [documentoVisualizar, setDocumentoVisualizar] = useState<{
    venta: VentaExpress;
    formato: 'ticket80mm' | 'reciboCarta';
    blobUrl: string | null;
    textoDescriptivo: string;
  } | null>(null);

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

  // Cálculos dinámicos del formulario
  const totalNum = Number(total) || 0;
  const abonoNum = Number(abono) || 0;
  const saldoPendiente = Math.max(0, totalNum - abonoNum);

  const estadoPagoCalculado: EstadoPagoExpress = resolveEstadoPagoPOS({
    total: totalNum,
    abono: abonoNum,
    esFiado
  });

  const alertaCobro = calcularAlertaCobro(fechaPrometida, saldoPendiente);

  // Coincidencias en tiempo real con todo el directorio de clientes (Cédula, Teléfono, Correo, Nombre)
  const coincidenciaCliente = useMemo(() => {
    return buscarCoincidenciasCliente(
      {
        id: clienteIdSeleccionado || undefined,
        nombre: clienteNombre,
        telefono: clienteTelefono,
        nit_cc: clienteNitCc,
        correo: clienteCorreo
      },
      clientes
    );
  }, [clienteIdSeleccionado, clienteNombre, clienteTelefono, clienteNitCc, clienteCorreo, clientes]);

  const sugerenciasAutocompletar = useMemo(() => {
    const q = (clienteNombre || clienteTelefono || clienteNitCc || clienteCorreo).trim();
    if (!q) return clientes.slice(0, 8);
    return clientes.filter(c => coincideBusquedaCliente(c, q)).slice(0, 8);
  }, [clientes, clienteNombre, clienteTelefono, clienteNitCc, clienteCorreo]);

  // Autocompletar datos si selecciona cliente existente o cotejo del directorio
  const handleSelectCliente = (cli: Cliente) => {
    setClienteIdSeleccionado(cli.id);
    setClienteNombre(cli.nombre);
    setClienteTelefono(cli.telefono || '');
    setClienteNitCc(cli.nit_cc || '');
    setClienteCorreo(cli.correo || '');
    setMostrarSugerenciasCliente(false);
    setHomonimoIgnorado(false);
  };

  const handleLimpiarClienteSeleccionado = () => {
    setClienteIdSeleccionado('');
    setClienteNombre('');
    setClienteTelefono('');
    setClienteNitCc('');
    setClienteCorreo('');
    setHomonimoIgnorado(false);
  };

  // Aplicar ítem o kit desde el Tarifario Oficial al casillero seleccionado del POS
  const handleAplicarTarifaPOS = (tarifa: TarifaTamano, extras?: TarifaSelectionPayload) => {
    const nombreFinal =
      extras?.nombreFinal?.trim() ||
      tarifa.nombre ||
      (tarifa.altura_cm ? `Figura Personalizada ${tarifa.altura_cm} cm` : 'Producto WJGEEKS 3D');
    const precioUnit = Math.max(0, Number(tarifa.precio_sugerido) || 0);
    const next = [...itemsForm];
    const target = next[tarifarioTargetIndex] || createEmptyPosItem();
    const cant = Math.max(1, target.cantidad || 1);
    const unitFinal = precioUnit > 0 ? precioUnit : target.precio_unitario;
    next[tarifarioTargetIndex] = {
      ...target,
      nombre_producto: nombreFinal,
      tarifa_id: tarifa.id,
      foto_url: target.foto_url || tarifa.imagen_url || undefined,
      precio_unitario: unitFinal,
      subtotal: unitFinal * cant
    };
    handleItemsChange(next);
    if (extras?.tematicaOcasion || tarifa.tematica_sugerida) {
      setTematicaOcasion(extras?.tematicaOcasion ?? tarifa.tematica_sugerida ?? '');
    }
    toast.success(`Tarifa aplicada al Producto #${tarifarioTargetIndex + 1}: ${nombreFinal}`);
  };

  // Atajos para fecha prometida
  const setDiasFechaPrometida = (dias: number) => {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    setFechaPrometida(d.toISOString().slice(0, 10));
  };

  // Guardar Venta (POS 2.0 multi-producto)
  const handleSubmitVenta = (e: React.FormEvent) => {
    e.preventDefault();
    if (itemsForm.length === 0) {
      toast.warning('Agrega al menos un producto al carrito POS.');
      return;
    }
    const idxSinNombre = itemsForm.findIndex(it => !it.nombre_producto.trim());
    if (idxSinNombre !== -1) {
      toast.warning(`Ingresa el nombre del Producto #${idxSinNombre + 1}.`);
      return;
    }
    if (!clienteNombre.trim()) {
      toast.warning('Ingresa el nombre de la persona que compra/debe.');
      return;
    }
    if (totalNum <= 0) {
      toast.warning('Ingresa un valor total válido mayor a $0.');
      return;
    }
    if (esFiado && saldoPendiente > 0 && !fechaPrometida) {
      toast.warning('En modalidad Fiado / Crédito debes indicar la fecha pactada de pago.');
      return;
    }

    const itemsNormalizados = normalizeVentaItems({ items: itemsForm });
    const summary = summarizeVentaItems(itemsNormalizados);
    const primerItemOT = itemsNormalizados.find(it => it.requiere_ot);
    if (primerItemOT && !primerItemOT.estado_diseno) {
      toast.warning('Valida el estado del diseño 3D para los productos que pasan a producción.');
      return;
    }

    const subtotalCalc = ivaPorcentajePOS > 0 
      ? Math.round(totalNum / (1 + (ivaPorcentajePOS / 100)))
      : totalNum;
    const ivaMontoCalc = totalNum - subtotalCalc;

    const clienteVinculadoId = clienteIdSeleccionado || coincidenciaCliente.exactMatch?.id || undefined;
    const itemsConStock = itemsNormalizados.filter(it => Boolean(it.producto_stock_id));
    const singleStockItem = itemsNormalizados.length === 1 ? itemsConStock[0] : undefined;
    const modoStockFinal: ModoDescuentoStockPOS = singleStockItem ? 'inmediato' : 'ninguno';
    const stockDescontadoInicial = itemsNormalizados.some(
      it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0
    );

    const nuevaVenta: VentaExpress = {
      id: `pos-${Date.now()}`,
      numero_venta: generarConsecutivoPOS(ventas),
      foto_url: summary.primeraFoto,
      nombre_producto: summary.nombreResumen,
      tematica_ocasion: tematicaOcasion.trim() || undefined,
      tarifa_id: itemsNormalizados.length === 1 ? itemsNormalizados[0].tarifa_id : undefined,
      items: itemsNormalizados,
      estado_entrega: summary.estadoEntregaGlobal,
      cantidad_entregada_total: summary.cantidadEntregadaTotal,
      cantidad_pendiente_total: summary.cantidadPendienteTotal,
      es_fiado: esFiado && saldoPendiente > 0,
      cliente_id: clienteVinculadoId,
      cliente_nombre: clienteNombre.trim(),
      cliente_telefono: clienteTelefono.trim() || coincidenciaCliente.exactMatch?.telefono || '3000000000',
      cliente_nit_cc: normalizarNitCc(clienteNitCc) || coincidenciaCliente.exactMatch?.nit_cc || undefined,
      cliente_correo: normalizarCorreo(clienteCorreo) || coincidenciaCliente.exactMatch?.correo || undefined,
      subtotal: subtotalCalc,
      iva_porcentaje: ivaPorcentajePOS,
      iva_monto: ivaMontoCalc,
      iva_regimen_nota: ivaPorcentajePOS === 0 ? LEYENDA_IVA_CERO : undefined,
      total: totalNum,
      abono: abonoNum,
      saldo_pendiente: saldoPendiente,
      estado_pago: estadoPagoCalculado,
      fecha_venta: new Date().toISOString().slice(0, 10),
      fecha_prometida_pago: saldoPendiente > 0 ? fechaPrometida : undefined,
      notas: notas.trim(),
      metodo_pago: metodoPago,
      creado_por: normalizeOwnerName(activeOperator) || '',
      creado_por_id: resolveOwnerId(activeOperator, usuarios) || activeOperatorId,
      ultima_actividad_at: new Date().toISOString(),
      requiere_ot: summary.requiereOT,
      estado_diseno: primerItemOT?.estado_diseno,
      enlace_diseno: primerItemOT?.enlace_diseno,
      notas_diseno: primerItemOT?.notas_diseno,
      producto_stock_id: singleStockItem?.producto_stock_id || itemsConStock[0]?.producto_stock_id || undefined,
      descontar_stock: itemsConStock.length > 0,
      modo_descuento_stock: modoStockFinal,
      stock_descontado_definitivo: stockDescontadoInicial,
      estado_revision: 'pendiente',
      cantidad_vendida: summary.cantidadTotal
    };

    // Detener reseteo automático y abrir modal de confirmación con vista previa
    setVentaParaConfirmarWhatsApp(nuevaVenta);
  };

  // Ejecución del guardado final y limpieza de estado solo tras validación
  const ejecutarGuardadoFinalVenta = (ventaAGuardar: VentaExpress) => {
    let ventaFinal: VentaExpress = { ...ventaAGuardar };

    // Crear o actualizar SIEMPRE al cliente en el directorio único (actualiza campos nuevos en cada compra)
    let clienteCanonic: Cliente | undefined;
    if (onCrearCliente && ventaFinal.cliente_nombre.trim()) {
      const resCli = onCrearCliente({
        id: ventaFinal.cliente_id || `cli-${Date.now()}`,
        codigo: clientes.length + 1,
        nombre: ventaFinal.cliente_nombre.trim(),
        telefono: ventaFinal.cliente_telefono.trim(),
        nit_cc: normalizarNitCc(ventaFinal.cliente_nit_cc),
        correo: normalizarCorreo(ventaFinal.cliente_correo)
      });
      if (resCli && typeof resCli === 'object') {
        clienteCanonic = resCli;
        ventaFinal = {
          ...ventaFinal,
          cliente_id: resCli.id,
          cliente_nombre: resCli.nombre,
          cliente_telefono: resCli.telefono || ventaFinal.cliente_telefono,
          cliente_nit_cc: resCli.nit_cc || ventaFinal.cliente_nit_cc,
          cliente_correo: resCli.correo || ventaFinal.cliente_correo
        };
      }
    }

    onGuardarVenta(ventaFinal);

    // Efecto visual de éxito
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.7 }
    });

    const otsPendientes = (ventaFinal.items || []).filter(
      it => Math.max(0, it.cantidad - it.cantidad_entregada) > 0
    ).length;
    const detalleOT = otsPendientes > 0
      ? ` • ${otsPendientes} OT(s) enlazada(s) enviadas a Taller (${ventaFinal.cantidad_entregada_total || 0} und. entregadas)`
      : (ventaFinal.requiere_ot ? ' • OT programada en Taller' : '');

    toast.success(`Venta ${ventaFinal.numero_venta} registrada exitosamente`, detalleOT || undefined);

    // NOTA DE ARQUITECTURA: El correo transaccional al cliente NO se dispara en silencio al guardar.
    // Solo se envía cuando el usuario confirma explícitamente en ModalConfirmacionWhatsApp ("Enviar y Guardar").

    // Reset Form SOLO tras confirmación explícita
    setItemsForm([
      createEmptyPosItem({ precio_unitario: 80000, estado_entrega: 'no_entregado', estado_diseno: 'ya_realizado' })
    ]);
    setTematicaOcasion('');
    setEsFiado(false);
    setClienteIdSeleccionado('');
    setClienteNombre('');
    setClienteTelefono('');
    setClienteNitCc('');
    setClienteCorreo('');
    setHomonimoIgnorado(false);
    setMostrarSugerenciasCliente(false);
    setTotal(80000);
    setAbono(40000);
    setNotas('');
    setVentaParaConfirmarWhatsApp(null);
  };

  // Abrir modal de gestión / corrección de pago (permite incrementar, corregir a la baja, fiado o reversar a $0)
  const abrirModalGestionPagoPOS = (venta: VentaExpress) => {
    setVentaParaAbono(venta);
    const esPagadoTotal = venta.saldo_pendiente <= 0 && venta.total > 0;
    const esFiadoActual = Boolean(venta.es_fiado || venta.estado_pago === 'Fiado / Crédito') && !esPagadoTotal;
    const estadoInicial: EstadoPagoExpress = esPagadoTotal
      ? 'Pagado Total'
      : esFiadoActual
        ? 'Fiado / Crédito'
        : (venta.abono > 0 ? 'Abono Parcial' : 'Pendiente');
    setEstadoPagoModal(estadoInicial);
    setAbonoTotalModal(venta.abono || 0);
    setMetodoPagoModal(venta.metodo_pago || 'Bre-B');
    setModalFechaPrometida(venta.fecha_prometida_pago || fechaPrometida);
  };

  // Guardar abono o corrección de pago en modal
  const handleGuardarAbonoModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ventaParaAbono) return;

    let nuevoAbonoTotal = 0;
    if (estadoPagoModal === 'Pagado Total') {
      nuevoAbonoTotal = ventaParaAbono.total;
    } else if (estadoPagoModal === 'Pendiente') {
      nuevoAbonoTotal = 0;
    } else {
      nuevoAbonoTotal = Math.min(ventaParaAbono.total, Math.max(0, Number(abonoTotalModal) || 0));
    }

    const nuevoSaldo = Math.max(0, ventaParaAbono.total - nuevoAbonoTotal);
    const esFiadoFinal = estadoPagoModal === 'Fiado / Crédito' && nuevoSaldo > 0;
    const nuevoEstadoPago = resolveEstadoPagoPOS({
      total: ventaParaAbono.total,
      abono: nuevoAbonoTotal,
      esFiado: esFiadoFinal
    });

    const updated: VentaExpress = {
      ...ventaParaAbono,
      abono: nuevoAbonoTotal,
      saldo_pendiente: nuevoSaldo,
      estado_pago: nuevoEstadoPago,
      es_fiado: esFiadoFinal,
      fecha_prometida_pago: nuevoSaldo > 0 ? (modalFechaPrometida || ventaParaAbono.fecha_prometida_pago) : undefined,
      metodo_pago: metodoPagoModal || ventaParaAbono.metodo_pago || 'Bre-B'
    };

    onActualizarVenta(updated, { origen: 'abono' });
    setVentaParaAbono(null);

    if (nuevoSaldo <= 0 && ventaParaAbono.total > 0) {
      confetti({ particleCount: 50, spread: 50 });
    }
  };

  // Filtrado de ventas recientes con búsqueda y segmentación por tipo de cliente
  const ventasFiltradas = ventas.filter(v => {
    const q = busqueda.toLowerCase();
    const matchItems = (v.items || []).some(it => it.nombre_producto.toLowerCase().includes(q));
    const matchBusqueda = coincideBusquedaCliente({ nombre: v.cliente_nombre, telefono: v.cliente_telefono }, busqueda) ||
      v.nombre_producto.toLowerCase().includes(q) ||
      v.numero_venta.toLowerCase().includes(q) ||
      matchItems;

    if (!matchBusqueda) return false;

    // Filtro por tipo de cliente (Nuevo vs Recurrente)
    if (filtroTipoCliente === 'nuevos' && !clientesStats.esClienteNuevo({ nombre: v.cliente_nombre, telefono: v.cliente_telefono })) {
      return false;
    }
    if (filtroTipoCliente === 'recurrentes' && !clientesStats.esClienteRecurrente({ nombre: v.cliente_nombre, telefono: v.cliente_telefono })) {
      return false;
    }

    // Filtro por responsable comercial
    if (!matchesOwnerFilter(v.creado_por, filtroResponsable, activeOperator)) {
      return false;
    }

    if (filtroEstado === 'todos') return true;
    if (filtroEstado === 'pendientes') return v.saldo_pendiente > 0;
    if (filtroEstado === 'fiados') return (Boolean(v.es_fiado) || v.estado_pago === 'Fiado / Crédito') && v.saldo_pendiente > 0;
    if (filtroEstado === 'pagados') return v.saldo_pendiente <= 0;
    if (filtroEstado === 'urgentes') {
      const alerta = calcularAlertaCobro(v.fecha_prometida_pago, v.saldo_pendiente);
      return alerta.nivel === 'vencido' || alerta.nivel === 'hoy' || alerta.nivel === 'proximo';
    }

    return true;
  });

  // Métricas rápidas del POS
  const totalPorCobrar = ventas.reduce((sum, v) => sum + v.saldo_pendiente, 0);
  const totalAlertasUrgentes = ventas.filter(v => {
    const a = calcularAlertaCobro(v.fecha_prometida_pago, v.saldo_pendiente);
    return a.nivel === 'vencido' || a.nivel === 'hoy';
  }).length;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '70px' }}>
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

      <div className="pos-layout-grid">
        {/* COLUMNA IZQUIERDA: FORMULARIO DE REGISTRO RÁPIDO */}
        <div className="glass-card" style={{ margin: 0, padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Plus size={18} color="var(--brand-cyan)" />
              Nueva Venta Express
            </h3>
            <OwnerBadgeSelector
              owner={activeOperator}
              usuarios={usuarios}
              prefix="Responsable"
              readOnly
              compact
            />
          </div>

          <form onSubmit={handleSubmitVenta}>
            {/* Carrito Multi-Producto POS 2.0 (Fotos, precios y entregas por separado) */}
            <POSItemsCartEditor
              items={itemsForm}
              onChange={handleItemsChange}
              productosStock={productosStock}
              tarifasTamanos={tarifasTamanos}
              config={config}
              onOpenTarifarioForIndex={(idx) => {
                setTarifarioTargetIndex(idx);
                setShowTarifarioPicker(true);
              }}
            />

            {/* Temática / Ocasión opcional */}
            <div style={{ marginBottom: '14px' }}>
              <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.45)', border: '1px solid rgba(255, 255, 255, 0.07)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    TEMÁTICA / OCASIÓN <span style={{ fontWeight: 400 }}>(opcional: Navidad, Halloween, Aniversario...)</span>
                  </label>
                  {tematicaOcasion && (
                    <button
                      type="button"
                      onClick={() => setTematicaOcasion('')}
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.68rem', cursor: 'pointer' }}
                    >
                      Limpiar
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej: Navidad, Halloween, Cumpleaños..."
                  value={tematicaOcasion}
                  onChange={e => setTematicaOcasion(e.target.value)}
                  style={{ marginBottom: '6px' }}
                />
                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                  {TEMATICAS_SUGERIDAS.slice(0, 6).map(tema => {
                    const active = tematicaOcasion.trim().toLowerCase() === tema.toLowerCase();
                    return (
                      <button
                        key={tema}
                        type="button"
                        onClick={() => setTematicaOcasion(active ? '' : tema)}
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          fontSize: '0.68rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: active ? '1px solid rgba(56, 189, 248, 0.6)' : '1px solid rgba(255, 255, 255, 0.1)',
                          background: active ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                          color: active ? '#38bdf8' : 'var(--text-muted)'
                        }}
                      >
                        {tema}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Identificación Inteligente de Cliente en Base de Datos */}
            <div style={{ background: 'rgba(56, 189, 248, 0.04)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '10px', padding: '12px', marginBottom: '14px', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Users size={14} />
                  <span>CLIENTE / COMPRADOR (Directorio Único: {clientes.length})</span>
                </span>
                {(clienteIdSeleccionado || clienteNombre || clienteTelefono || clienteNitCc || clienteCorreo) && (
                  <button
                    type="button"
                    onClick={handleLimpiarClienteSeleccionado}
                    style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.7rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                  >
                    <X size={12} />
                    <span>Limpiar cliente</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div style={{ position: 'relative' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    NOMBRE COMPLETO / BUSCAR *:
                  </label>
                  <input 
                    type="text" 
                    className="form-input"
                    placeholder="Buscar o escribir nombre..."
                    value={clienteNombre}
                    onFocus={() => setMostrarSugerenciasCliente(true)}
                    onBlur={() => setTimeout(() => setMostrarSugerenciasCliente(false), 200)}
                    onChange={e => {
                      setClienteNombre(e.target.value);
                      setMostrarSugerenciasCliente(true);
                      setHomonimoIgnorado(false);
                    }}
                    required
                  />
                  {mostrarSugerenciasCliente && sugerenciasAutocompletar.length > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      zIndex: 60,
                      marginTop: '4px',
                      background: '#0b1329',
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      borderRadius: '8px',
                      boxShadow: '0 12px 28px rgba(0, 0, 0, 0.65)',
                      maxHeight: '210px',
                      overflowY: 'auto'
                    }}>
                      {sugerenciasAutocompletar.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={e => {
                            e.preventDefault();
                            handleSelectCliente(c);
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '8px 10px',
                            background: clienteIdSeleccionado === c.id ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
                            border: 'none',
                            borderBottom: '1px solid rgba(255,255,255,0.06)',
                            color: '#f8fafc',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '2px'
                          }}
                        >
                          <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{c.nombre}</span>
                          <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                            📱 {c.telefono || 'Sin tel'} {c.nit_cc ? `• 🆔 ${c.nit_cc}` : ''} {c.correo ? `• ✉️ ${c.correo}` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    TELÉFONO (WHATSAPP):
                  </label>
                  <input 
                    type="tel" 
                    className="form-input"
                    placeholder="Ej: 3202796115"
                    value={clienteTelefono}
                    onChange={e => setClienteTelefono(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    CÉDULA / NIT (OPCIONAL):
                  </label>
                  <input 
                    type="text" 
                    className="form-input"
                    placeholder="Ej: 1018480904"
                    value={clienteNitCc}
                    onChange={e => setClienteNitCc(e.target.value)}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    CORREO ELECTRÓNICO (OPCIONAL):
                  </label>
                  <input 
                    type="email" 
                    className="form-input"
                    placeholder="cliente@correo.com"
                    value={clienteCorreo}
                    onChange={e => setClienteCorreo(e.target.value)}
                  />
                </div>
              </div>

              {/* Aviso de Cliente Existente Vinculado Automáticamente */}
              {coincidenciaCliente.exactMatch && (
                <div style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  borderRadius: '8px',
                  padding: '8px 10px',
                  marginBottom: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}>
                  <div style={{ fontSize: '0.74rem', color: '#86efac', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Link2 size={14} color="#34d399" />
                    <span>
                      <strong>Vinculado a {coincidenciaCliente.exactMatch.nombre}</strong>
                      {' '}({coincidenciaCliente.matchReason === 'nit_cc' ? 'por Cédula/NIT' : coincidenciaCliente.matchReason === 'telefono' ? 'por Teléfono' : coincidenciaCliente.matchReason === 'correo' ? 'por Correo' : 'del Directorio'}). Los cambios actualizarán su ficha.
                    </span>
                  </div>
                  {(
                    (!clienteTelefono.trim() && coincidenciaCliente.exactMatch.telefono) ||
                    (!clienteNitCc.trim() && coincidenciaCliente.exactMatch.nit_cc) ||
                    (!clienteCorreo.trim() && coincidenciaCliente.exactMatch.correo) ||
                    clienteIdSeleccionado !== coincidenciaCliente.exactMatch.id
                  ) && (
                    <button
                      type="button"
                      onClick={() => handleSelectCliente(coincidenciaCliente.exactMatch!)}
                      style={{
                        background: 'rgba(16, 185, 129, 0.25)',
                        border: '1px solid rgba(16, 185, 129, 0.5)',
                        color: '#ecfdf5',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Cargar datos completos
                    </button>
                  )}
                </div>
              )}

              {/* Tarjeta de Cotejo cuando solo coincide por Nombre (previene duplicados al dar solo nombre) */}
              {!coincidenciaCliente.exactMatch && coincidenciaCliente.nameMatches.length > 0 && !homonimoIgnorado && (
                <div style={{
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  borderRadius: '8px',
                  padding: '10px',
                  marginBottom: '8px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#fbbf24' }}>
                      ⚠️ Encontramos {coincidenciaCliente.nameMatches.length} cliente(s) similar(es) en la base de datos:
                    </span>
                    <button
                      type="button"
                      onClick={() => setHomonimoIgnorado(true)}
                      style={{
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        color: '#cbd5e1',
                        borderRadius: '6px',
                        padding: '2px 8px',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Es otra persona (Crear nuevo)
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {coincidenciaCliente.nameMatches.slice(0, 3).map(cand => (
                      <div key={cand.id} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'rgba(0,0,0,0.3)',
                        padding: '6px 8px',
                        borderRadius: '6px',
                        gap: '8px',
                        flexWrap: 'wrap'
                      }}>
                        <div style={{ fontSize: '0.73rem', color: '#f8fafc' }}>
                          <strong>{cand.nombre}</strong>
                          <span style={{ color: '#94a3b8', marginLeft: '6px' }}>
                            📱 {cand.telefono || 'Sin tel'} {cand.nit_cc ? `• 🆔 ${cand.nit_cc}` : ''} {cand.correo ? `• ✉️ ${cand.correo}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectCliente(cand)}
                          style={{
                            background: 'rgba(56, 189, 248, 0.2)',
                            border: '1px solid rgba(56, 189, 248, 0.45)',
                            color: '#7dd3fc',
                            borderRadius: '6px',
                            padding: '3px 8px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Vincular este cliente
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Clientes Recientes Chips */}
              {clientes.length > 0 && (
                <div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)', display: 'block', marginBottom: '4px' }}>
                    Acceso rápido directorio:
                  </span>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    {clientes.slice(0, 5).map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectCliente(c)}
                        style={{
                          background: clienteIdSeleccionado === c.id ? 'rgba(56, 189, 248, 0.25)' : 'rgba(56, 189, 248, 0.08)',
                          border: '1px solid rgba(56, 189, 248, 0.25)',
                          borderRadius: '6px',
                          padding: '2px 7px',
                          fontSize: '0.69rem',
                          color: 'var(--brand-cyan)',
                          cursor: 'pointer'
                        }}
                      >
                        {c.nombre.split(' ').slice(0, 2).join(' ')}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Valores Financieros y Modalidad de Pago */}
            <div style={{ marginBottom: '10px' }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                MODALIDAD DE PAGO:
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px' }}>
                {[
                  {
                    id: 'pagado',
                    label: '✅ 100%',
                    active: saldoPendiente <= 0 && totalNum > 0,
                    color: '#34d399',
                    bg: 'rgba(16, 185, 129, 0.18)',
                    onClick: () => {
                      setEsFiado(false);
                      setAbono(totalNum);
                    }
                  },
                  {
                    id: 'parcial',
                    label: '💵 Abono',
                    active: !esFiado && saldoPendiente > 0 && abonoNum > 0,
                    color: '#fbbf24',
                    bg: 'rgba(245, 158, 11, 0.18)',
                    onClick: () => {
                      setEsFiado(false);
                      setAbono(Math.round(totalNum * 0.5));
                    }
                  },
                  {
                    id: 'fiado',
                    label: '🤝 Fiado / Crédito',
                    active: esFiado && saldoPendiente > 0,
                    color: '#c084fc',
                    bg: 'rgba(168, 85, 247, 0.2)',
                    onClick: () => {
                      setEsFiado(true);
                      if (abonoNum >= totalNum) setAbono(0);
                    }
                  },
                  {
                    id: 'pendiente',
                    label: '⏳ $0 Pend.',
                    active: !esFiado && saldoPendiente > 0 && abonoNum === 0,
                    color: '#f87171',
                    bg: 'rgba(239, 68, 68, 0.18)',
                    onClick: () => {
                      setEsFiado(false);
                      setAbono(0);
                    }
                  }
                ].map(mod => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={mod.onClick}
                    style={{
                      padding: '6px 4px',
                      borderRadius: '8px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      background: mod.active ? mod.bg : 'rgba(255,255,255,0.03)',
                      border: `1px solid ${mod.active ? mod.color : 'var(--border-subtle)'}`,
                      color: mod.active ? mod.color : 'var(--text-muted)',
                      textAlign: 'center'
                    }}
                  >
                    {mod.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  PRECIO TOTAL (COP):
                </label>
                <input 
                  type="number" 
                  inputMode="numeric"
                  className="form-input"
                  value={total}
                  onChange={e => setTotal(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                  min="0"
                  step="any"
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  ABONO ACTUAL (COP):
                </label>
                <input 
                  type="number" 
                  inputMode="numeric"
                  className="form-input"
                  value={abono}
                  onChange={e => setAbono(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                  min="0"
                  step="any"
                />
              </div>
            </div>

            {/* Tratamiento Tributario e IVA Obligatorio */}
            <div style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '10px',
              padding: '10px 12px',
              marginBottom: '14px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  IMPUESTO (IVA):
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: ivaPorcentajePOS > 0 ? 'var(--brand-cyan)' : 'var(--text-muted)' }}>
                  {ivaPorcentajePOS === 0 ? `0% (${LEYENDA_IVA_CERO})` : `${ivaPorcentajePOS}%`}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${ivaPorcentajePOS === 0 ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem' }}
                  onClick={() => setIvaPorcentajePOS(0)}
                >
                  0% (Sin IVA)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${ivaPorcentajePOS === 19 ? 'btn-cyan' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem' }}
                  onClick={() => setIvaPorcentajePOS(19)}
                >
                  19% (General)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${ivaPorcentajePOS === 5 ? 'btn-cyan' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem' }}
                  onClick={() => setIvaPorcentajePOS(5)}
                >
                  5%
                </button>
              </div>
            </div>

            {/* Precios Rápidos del Tarifario en Cuadrícula Simétrica */}
            <div className="mobile-grid-4" style={{ marginBottom: '14px' }}>
              {PRECIOS_RAPIDOS.map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setTotal(p);
                    setAbono(Math.round(p / 2));
                  }}
                  style={{
                    background: total === p ? 'var(--brand-cyan)' : 'rgba(255, 255, 255, 0.05)',
                    color: total === p ? '#000' : 'var(--text-muted)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '6px 8px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'center'
                  }}
                >
                  ${(p / 1000)}k (50%)
                </button>
              ))}
            </div>

            {/* Saldo y Estado Calculado */}
            <div style={{
              background: saldoPendiente > 0 ? 'rgba(245, 158, 11, 0.08)' : 'rgba(16, 185, 129, 0.1)',
              border: `1px solid ${saldoPendiente > 0 ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
              borderRadius: '10px',
              padding: '12px 14px',
              marginBottom: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SALDO PENDIENTE</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: saldoPendiente > 0 ? '#fbbf24' : '#34d399' }}>
                  ${saldoPendiente.toLocaleString('es-CO')} COP
                </div>
              </div>

              <div style={{
                background: saldoPendiente > 0 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                color: saldoPendiente > 0 ? '#fbbf24' : '#34d399',
                padding: '4px 10px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: 800
              }}>
                {estadoPagoCalculado}
              </div>
            </div>

            {/* Fecha Prometida / Pactada de Pago (Obligatoria si es Fiado / Crédito o hay saldo) */}
            {saldoPendiente > 0 && (
              <div style={{
                marginBottom: '16px',
                background: esFiado ? 'rgba(168, 85, 247, 0.1)' : 'rgba(0,0,0,0.2)',
                padding: '12px',
                borderRadius: '10px',
                border: esFiado ? '1px solid rgba(168, 85, 247, 0.45)' : '1px solid var(--border-subtle)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: esFiado ? '#d8b4fe' : 'var(--text-muted)' }}>
                    {esFiado ? '🤝 FECHA PACTADA DE PAGO (FIADO / CRÉDITO):' : 'FECHA PROMESA DE PAGO:'}
                  </label>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: alertaCobro.color, background: alertaCobro.badgeBg, padding: '2px 8px', borderRadius: '6px' }}>
                    {alertaCobro.texto}
                  </span>
                </div>

                <input 
                  type="date" 
                  className="form-input"
                  value={fechaPrometida}
                  onChange={e => setFechaPrometida(e.target.value)}
                  required={esFiado}
                  style={{ marginBottom: '8px' }}
                />

                <div className="mobile-grid-3" style={{ gap: '6px' }}>
                  <button type="button" onClick={() => setDiasFechaPrometida(0)} className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem', padding: '5px 4px' }}>Hoy</button>
                  <button type="button" onClick={() => setDiasFechaPrometida(1)} className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem', padding: '5px 4px' }}>Mañana</button>
                  <button type="button" onClick={() => setDiasFechaPrometida(3)} className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem', padding: '5px 4px' }}>En 3 días</button>
                  <button type="button" onClick={() => setDiasFechaPrometida(7)} className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem', padding: '5px 4px' }}>En 7 días</button>
                  <button type="button" onClick={() => setDiasFechaPrometida(15)} className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem', padding: '5px 4px' }}>En 15 días</button>
                </div>
              </div>
            )}

            {/* Medio de pago & Notas */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '16px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  MÉTODO DE PAGO:
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <WjgSelect
                      value={metodoPago}
                      onChange={setMetodoPago}
                      options={[
                        { value: 'Bre-B', label: 'Bre-B', subtitle: 'Llave: 0090778625' },
                        { value: 'Nequi', label: 'Nequi' },
                        { value: 'Efectivo', label: 'Efectivo' },
                        { value: 'Transferencia', label: 'Transferencia Bancaria' },
                        { value: 'Tarjeta', label: 'Tarjeta / Datáfono' },
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCopiarLlaveBreB}
                    title="Copiar llave Bre-B (0090778625)"
                    className="btn btn-secondary btn-sm"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: copiadoLlavePOS ? 'rgba(16, 185, 129, 0.2)' : 'rgba(6, 182, 212, 0.15)',
                      borderColor: copiadoLlavePOS ? '#10b981' : '#06b6d4',
                      color: copiadoLlavePOS ? '#34d399' : '#38bdf8',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {copiadoLlavePOS ? <CheckCircle2 size={13} /> : <Copy size={13} />}
                    {copiadoLlavePOS ? '¡Copiada!' : 'Copiar llave Bre-B'}
                  </button>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  NOTAS / OBSERVACIÓN:
                </label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="Detalles de entrega, etc."
                  value={notas}
                  onChange={e => setNotas(e.target.value)}
                />
              </div>
            </div>

            {/* RESUMEN AUTOMÁTICO DE ENTREGAS Y ÓRDENES DE TRABAJO (OT) */}
            <div style={{
              background: itemsSummary.requiereOT ? 'rgba(56, 189, 248, 0.06)' : 'rgba(16, 185, 129, 0.06)',
              border: `1px solid ${itemsSummary.requiereOT ? 'rgba(56, 189, 248, 0.35)' : 'rgba(16, 185, 129, 0.3)'}`,
              borderRadius: '12px',
              padding: '12px 14px',
              marginBottom: '16px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Wrench size={16} color={itemsSummary.requiereOT ? 'var(--brand-cyan)' : '#34d399'} />
                  <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#fff' }}>
                    {itemsSummary.requiereOT
                      ? 'PRODUCCIÓN EN TALLER (OTs ENLAZADAS)'
                      : 'ENTREGA INMEDIATA (SIN OT)'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <WjgBadge variant="success">📦 Entregadas: {itemsSummary.cantidadEntregadaTotal}</WjgBadge>
                  <WjgBadge variant={itemsSummary.cantidadPendienteTotal > 0 ? 'cyan' : 'neutral'}>
                    🛠️ A Taller: {itemsSummary.cantidadPendienteTotal}
                  </WjgBadge>
                </div>
              </div>

              {itemsSummary.requiereOT ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>
                    Se generará <strong>1 OT separada por cada producto pendiente</strong>, enlazadas entre sí al mismo pedido POS y asignadas a <strong>Juan</strong>:
                  </div>
                  {itemsForm
                    .map((it, idx) => ({ it, idx, faltante: Math.max(0, it.cantidad - it.cantidad_entregada) }))
                    .filter(row => row.faltante > 0)
                    .map(({ it, idx, faltante }) => (
                      <div
                        key={it.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          background: 'rgba(15, 23, 42, 0.55)',
                          border: '1px solid rgba(56, 189, 248, 0.2)',
                          fontSize: '0.74rem'
                        }}
                      >
                        <span style={{ color: '#fff', fontWeight: 700 }}>
                          OT #{idx + 1}: {it.nombre_producto || `Producto #${idx + 1}`} ({faltante} und.)
                        </span>
                        <span style={{ color: it.estado_diseno === 'requiere_nuevo' ? '#fbbf24' : '#34d399', fontWeight: 700 }}>
                          {it.estado_diseno === 'requiere_nuevo' ? '🎨 Diseño Germán' : '🟢 Diseño Listo'}
                        </span>
                      </div>
                    ))}
                </div>
              ) : (
                <div style={{ fontSize: '0.74rem', color: '#6ee7b7' }}>
                  Todas las unidades se entregan hoy en mostrador: se descuenta stock físico si está vinculado y no se genera cola en taller.
                </div>
              )}
            </div>

            {/* Botón Guardar Venta */}
            <WjgButton
              type="submit"
              variant="quote"
              fullWidth
              leftIcon={<Sparkles size={18} />}
              style={{ padding: '12px', fontSize: '0.95rem' }}
            >
              Registrar Venta Express
            </WjgButton>
          </form>
        </div>

        {/* COLUMNA DERECHA: HISTORIAL DE VENTAS EXPRESS & ALERTAS DE COBRO */}
        <div>
          {/* Barra de Filtros y Búsqueda */}
          <div className="glass-card" style={{ margin: '0 0 16px 0', padding: '14px' }}>
            <div className="pos-filter-container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <WjgSearchInput
                value={busqueda}
                onChange={setBusqueda}
                placeholder="Buscar por cliente, figura o código..."
                compact
                style={{ flex: 1, minWidth: '200px' }}
              />

              <div className="pos-filters-grid">
                <button
                  type="button"
                  className={`btn btn-sm ${filtroEstado === 'todos' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFiltroEstado('todos')}
                >
                  Todas ({ventas.length})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${filtroEstado === 'urgentes' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFiltroEstado('urgentes')}
                  style={{ color: filtroEstado === 'urgentes' ? '#fff' : '#f87171' }}
                >
                  ⚠️ Alertas
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${filtroEstado === 'pendientes' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFiltroEstado('pendientes')}
                >
                  Por Cobrar
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${filtroEstado === 'fiados' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFiltroEstado('fiados')}
                  style={{ color: filtroEstado === 'fiados' ? '#fff' : '#d8b4fc' }}
                >
                  🤝 Fiado
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${filtroEstado === 'pagados' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFiltroEstado('pagados')}
                >
                  Pagadas
                </button>
              </div>
            </div>

            {/* Segmentador Rápido por Tipo de Cliente y Responsable */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Users size={13} color="var(--brand-cyan)" />
                  CLIENTE:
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

              <div style={{ minWidth: '205px' }}>
                <WjgSelect
                  compact
                  value={filtroResponsable}
                  onChange={setFiltroResponsable}
                  options={getOwnerFilterOptions(usuarios, activeOperator)}
                />
              </div>
            </div>
          </div>

          {/* Listado de Ventas Express */}
          {ventasFiltradas.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              <Receipt size={40} style={{ opacity: 0.4, marginBottom: '10px' }} />
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>No hay ventas express registradas con este filtro</div>
              <p style={{ fontSize: '0.82rem', marginTop: '4px' }}>
                Registra una venta rápida en el panel izquierdo para comenzar.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {ventasFiltradas.map(venta => {
                const alerta = calcularAlertaCobro(venta.fecha_prometida_pago, venta.saldo_pendiente);
                const esPagado = venta.saldo_pendiente <= 0;
                const payAlert = resolvePaymentAlert({
                  total: venta.total,
                  abono: venta.abono,
                  saldoPendiente: venta.saldo_pendiente,
                  estadoPago: venta.estado_pago,
                  vencido: alerta.nivel === 'vencido' || alerta.nivel === 'hoy',
                  porVencer: alerta.nivel === 'proximo',
                });

                return (
                  <div key={venta.id} className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')} style={{ margin: 0, padding: '16px' }}>
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                      {/* Miniatura Foto */}
                      {venta.foto_url ? (
                        <img 
                          src={venta.foto_url} 
                          alt={venta.nombre_producto} 
                          style={{ width: '70px', height: '70px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border-subtle)' }} 
                        />
                      ) : (
                        <div style={{ width: '70px', height: '70px', borderRadius: '10px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-subtle)' }}>
                          <Camera size={24} color="var(--text-muted)" />
                        </div>
                      )}

                      {/* Información Principal */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--brand-cyan)' }}>
                                {venta.numero_venta}
                              </span>
                              <span style={{ 
                                fontSize: '0.72rem', 
                                fontWeight: 800, 
                                padding: '2px 8px', 
                                borderRadius: '6px',
                                background: alerta.badgeBg,
                                color: alerta.color
                              }}>
                                {alerta.texto}
                              </span>
                            </div>

                            <h4 style={{ margin: '3px 0 2px 0', fontSize: '1rem', fontWeight: 800, color: '#fff' }}>
                              {venta.nombre_producto}
                            </h4>
                            {(() => {
                              const itemsNorm = normalizeVentaItems(venta);
                              const itemSummary = summarizeVentaItems(itemsNorm);
                              const otsVinculadas = ordenes.filter(o => o.pos_venta_id === venta.id);
                              const esFiadoVenta = (Boolean(venta.es_fiado) || venta.estado_pago === 'Fiado / Crédito') && venta.saldo_pendiente > 0;
                              return (
                                <>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '4px 0' }}>
                                    <WjgBadge variant={
                                      itemSummary.estadoEntregaGlobal === 'entregado'
                                        ? 'success'
                                        : itemSummary.estadoEntregaGlobal === 'parcial'
                                          ? 'warning'
                                          : 'info'
                                    }>
                                      {itemSummary.estadoEntregaGlobal === 'entregado'
                                        ? `✅ Entregado (${itemSummary.cantidadEntregadaTotal}/${itemSummary.cantidadTotal})`
                                        : itemSummary.estadoEntregaGlobal === 'parcial'
                                          ? `📦 Entrega Parcial (${itemSummary.cantidadEntregadaTotal}/${itemSummary.cantidadTotal})`
                                          : `🛠️ En Producción (${itemSummary.cantidadPendienteTotal} pend.)`}
                                    </WjgBadge>
                                    {esFiadoVenta && (
                                      <WjgBadge variant="purple">
                                        🤝 Fiado / Crédito{venta.fecha_prometida_pago ? ` • Paga: ${venta.fecha_prometida_pago}` : ''}
                                      </WjgBadge>
                                    )}
                                    {venta.tematica_ocasion && (
                                      <WjgBadge variant="purple">🎨 {venta.tematica_ocasion}</WjgBadge>
                                    )}
                                    {resolveModoDescuentoStockPOS(venta) === 'parcial_al_liquidar' && venta.producto_stock_id && !ventaTieneStockDescontado(venta) && (
                                      <WjgBadge variant="warning">📦 En crédito (descuenta al liquidar)</WjgBadge>
                                    )}
                                  </div>
                                  {itemsNorm.length > 1 && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', margin: '6px 0', padding: '6px 8px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.45)', border: '1px solid rgba(255,255,255,0.06)' }}>
                                      {itemsNorm.map(it => {
                                        const pend = Math.max(0, it.cantidad - it.cantidad_entregada);
                                        return (
                                          <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontSize: '0.72rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                              {it.foto_url && (
                                                <img src={it.foto_url} alt={it.nombre_producto} style={{ width: '22px', height: '22px', borderRadius: '4px', objectFit: 'cover' }} />
                                              )}
                                              <span style={{ color: '#e2e8f0', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {it.cantidad}x {it.nombre_producto}
                                              </span>
                                            </div>
                                            <span style={{ color: pend > 0 ? '#fbbf24' : '#34d399', whiteSpace: 'nowrap', fontWeight: 700 }}>
                                              ${it.subtotal.toLocaleString('es-CO')} • {pend > 0 ? `Entr ${it.cantidad_entregada}/${it.cantidad}` : 'Entregado'}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                  {otsVinculadas.length > 0 && (
                                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '4px' }}>
                                      {otsVinculadas.map(ot => (
                                        <span key={ot.id} style={{ fontSize: '0.68rem', fontWeight: 700, padding: '1px 6px', borderRadius: '5px', background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                                          {ot.numero_ot} ({ot.estado})
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              );
                            })()}

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '3px', marginBottom: '4px' }}>
                              <span style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 700 }}>
                                👤 {venta.cliente_nombre}
                              </span>
                              {clientesStats.esClienteNuevo({ nombre: venta.cliente_nombre, telefono: venta.cliente_telefono }) ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '1px 7px',
                                    borderRadius: '9999px',
                                    background: 'rgba(16, 185, 129, 0.15)',
                                    color: '#34d399',
                                    border: '1px solid rgba(16, 185, 129, 0.35)'
                                  }}
                                  title="Primera cotización o compra registrada"
                                >
                                  <UserPlus size={10} />
                                  Nuevo
                                </span>
                              ) : (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '1px 7px',
                                    borderRadius: '9999px',
                                    background: 'rgba(59, 130, 246, 0.15)',
                                    color: '#60a5fa',
                                    border: '1px solid rgba(59, 130, 246, 0.35)'
                                  }}
                                  title={`Cliente frecuente (${clientesStats.getTransaccionesCount({ nombre: venta.cliente_nombre, telefono: venta.cliente_telefono })} transacciones)`}
                                >
                                  <UserCheck size={10} />
                                  Frecuente
                                </span>
                              )}
                              {venta.cliente_telefono && (
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                  • 📱 {venta.cliente_telefono}
                                </span>
                              )}
                              <OwnerBadgeSelector
                                owner={venta.creado_por}
                                usuarios={usuarios}
                                prefix="Venta"
                                compact
                                onReassign={onReasignarResponsable ? (val) => onReasignarResponsable(venta.id, val) : undefined}
                              />
                            </div>

                            {/* Badge de OT y Estado del Diseño */}
                            {venta.requiere_ot ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                                <span style={{ 
                                  fontSize: '0.72rem', 
                                  fontWeight: 800, 
                                  padding: '2px 8px', 
                                  borderRadius: '6px',
                                  background: 'rgba(56, 189, 248, 0.15)',
                                  color: 'var(--brand-cyan)',
                                  border: '1px solid rgba(56, 189, 248, 0.35)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}>
                                  <Wrench size={11} />
                                  <span>{venta.ot_numeros?.length ? venta.ot_numeros.join(' · ') : (venta.ot_numero || 'OT en Taller')}</span>
                                </span>

                                <span style={{ 
                                  fontSize: '0.7rem', 
                                  fontWeight: 800, 
                                  padding: '2px 8px', 
                                  borderRadius: '6px',
                                  background: venta.estado_diseno === 'requiere_nuevo' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                  color: venta.estado_diseno === 'requiere_nuevo' ? '#fbbf24' : '#34d399',
                                  border: `1px solid ${venta.estado_diseno === 'requiere_nuevo' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}>
                                  {venta.estado_diseno === 'requiere_nuevo' ? '🎨 Req. Diseño Nuevo' : '🟢 Diseño Listo'}
                                </span>

                                {onNavigateTab && (
                                  <button
                                    type="button"
                                    onClick={() => onNavigateTab('workflow')}
                                    style={{
                                      background: 'transparent',
                                      border: 'none',
                                      color: 'var(--brand-cyan)',
                                      fontSize: '0.7rem',
                                      cursor: 'pointer',
                                      textDecoration: 'underline',
                                      fontWeight: 700,
                                      padding: '0 2px'
                                    }}
                                    title="Ir al Pipeline de Taller para ver esta OT"
                                  >
                                    Ver en Taller →
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div style={{ marginTop: '4px' }}>
                                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                  📦 Mostrador (Sin OT)
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Valores */}
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: esPagado ? '#34d399' : '#fbbf24' }}>
                              {esPagado ? 'PAGADO COMPLETO' : `Debe: $${venta.saldo_pendiente.toLocaleString('es-CO')}`}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              Total: ${venta.total.toLocaleString('es-CO')} • Abono: ${venta.abono.toLocaleString('es-CO')}
                            </div>
                          </div>
                        </div>

                        {/* Pie de la tarjeta con acciones */}
                        <div style={{ marginTop: '10px' }}>
                          <WjgProgressBar
                            percent={payAlert.percent ?? 0}
                            label="Pago"
                            rightText={`${payAlert.percent ?? 0}% ($${venta.abono.toLocaleString('es-CO')} / $${venta.total.toLocaleString('es-CO')})`}
                            size="sm"
                            showPercent={false}
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            📅 Venta: {venta.fecha_venta} {venta.metodo_pago && `• 💳 ${venta.metodo_pago}`}
                          </div>

                          <div className="btn-group-mobile">
                            {/* Botón Editar Venta */}
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setVentaParaEditar(venta)}
                              style={{ fontSize: '0.75rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title="Editar datos de esta venta"
                            >
                              <Edit3 size={13} color="var(--brand-cyan)" />
                              <span>Editar</span>
                            </button>

                            {/* Botón Ver / Descargar Recibo PDF y Texto */}
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleAbrirVisorDocumento(venta, 'ticket80mm')}
                              style={{ fontSize: '0.75rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '4px', borderColor: 'rgba(56, 189, 248, 0.4)', color: 'var(--brand-cyan)' }}
                              title="Ver recibo formal en PDF y copiar texto para WhatsApp"
                            >
                              <FileText size={13} />
                              <span>Recibo PDF</span>
                            </button>

                            {/* Botón Siempre Visible: Abonar o Cambiar / Corregir Pago */}
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => abrirModalGestionPagoPOS(venta)}
                              style={{
                                fontSize: '0.75rem',
                                padding: '4px 10px',
                                borderColor: esPagado ? 'rgba(245, 158, 11, 0.45)' : 'rgba(74, 222, 128, 0.4)',
                                color: esPagado ? '#fbbf24' : '#4ade80'
                              }}
                              title={esPagado ? 'Corregir o cambiar abono / estado de pago' : 'Registrar abono o liquidar saldo'}
                            >
                              {esPagado ? <RotateCcw size={13} color="#fbbf24" /> : <DollarSign size={13} color="#4ade80" />}
                              <span>{esPagado ? 'Cambiar Pago' : 'Abonar'}</span>
                            </button>

                            {/* Botones Separados: Revisión (Grupo), Aprobación y Envío al Cliente */}
                            <DocumentDispatchActions
                              documentType="pos"
                              documentNumber={venta.numero_venta}
                              estadoRevision={venta.estado_revision}
                              revisadoPor={venta.revisado_por}
                              revisadoAt={venta.revisado_at}
                              clientActionLabel={esPagado ? 'Enviar Comprobante' : 'Cobrar / Enviar al Cliente'}
                              onSendToReview={() => setVentaParaNotificar({ venta, modo: 'revision' })}
                              onApproveReview={() => {
                                onActualizarVenta(
                                  {
                                    ...venta,
                                    estado_revision: 'aprobada',
                                    revisado_por: activeOperator || 'Equipo WJGEEKS',
                                    revisado_at: new Date().toISOString()
                                  },
                                  { origen: 'revision' }
                                );
                                toast.success(`Venta ${venta.numero_venta} aprobada para envío al cliente.`);
                              }}
                              onSendToClient={() =>
                                setVentaParaNotificar({
                                  venta,
                                  modo: esPagado ? 'comprobante' : 'cobro'
                                })
                              }
                            />

                            {/* Botón Eliminar Venta */}
                            {onEliminarVenta && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setVentaParaEliminar(venta)}
                                style={{ fontSize: '0.75rem', padding: '4px 8px', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)' }}
                                title="Eliminar venta express"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODAL DE GESTIÓN Y CORRECCIÓN DE PAGO POS */}
      {ventaParaAbono && (() => {
        const abonoObjetivoPreview = estadoPagoModal === 'Pagado Total'
          ? ventaParaAbono.total
          : estadoPagoModal === 'Pendiente'
            ? 0
            : Math.min(ventaParaAbono.total, Math.max(0, Number(abonoTotalModal) || 0));
        const nuevoSaldoPreview = Math.max(0, ventaParaAbono.total - abonoObjetivoPreview);
        const esReversion = abonoObjetivoPreview < (ventaParaAbono.abono || 0);
        return (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.85)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 99999,
              padding: '16px'
            }}
            onClick={() => setVentaParaAbono(null)}
          >
            <div
              className="glass-card"
              style={{ maxWidth: '460px', width: '100%', margin: 0, padding: '24px', maxHeight: '92vh', overflowY: 'auto' }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#fff' }}>
                  💳 Gestionar / Corregir Pago • {ventaParaAbono.numero_venta}
                </h3>
                <button
                  type="button"
                  onClick={() => setVentaParaAbono(null)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '1.2rem', cursor: 'pointer', minWidth: '32px', minHeight: '32px' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '14px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div>Cliente: <strong style={{ color: '#fff' }}>{ventaParaAbono.cliente_nombre}</strong></div>
                <div>Producto: <strong style={{ color: '#e2e8f0' }}>{ventaParaAbono.nombre_producto}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <span>Total Venta: <strong style={{ color: '#fff' }}>${ventaParaAbono.total.toLocaleString('es-CO')}</strong></span>
                  <span>Abonado Actual: <strong style={{ color: '#38bdf8' }}>${(ventaParaAbono.abono || 0).toLocaleString('es-CO')}</strong></span>
                </div>
              </div>

              <form onSubmit={handleGuardarAbonoModal}>
                {/* Selector de 4 estados para corregir libremente */}
                <div style={{ marginBottom: '14px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                    ESTADO DE PAGO REAL:
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setEstadoPagoModal('Pendiente');
                        setAbonoTotalModal(0);
                      }}
                      className="btn btn-sm"
                      style={{
                        minHeight: '40px',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        background: estadoPagoModal === 'Pendiente' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${estadoPagoModal === 'Pendiente' ? '#ef4444' : 'rgba(255,255,255,0.12)'}`,
                        color: estadoPagoModal === 'Pendiente' ? '#fca5a5' : 'var(--text-muted)'
                      }}
                    >
                      Sin Pago ($0)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEstadoPagoModal('Fiado / Crédito');
                        if (abonoTotalModal >= ventaParaAbono.total) {
                          setAbonoTotalModal(0);
                        }
                      }}
                      className="btn btn-sm"
                      style={{
                        minHeight: '40px',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        background: estadoPagoModal === 'Fiado / Crédito' ? 'rgba(168, 85, 247, 0.22)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${estadoPagoModal === 'Fiado / Crédito' ? '#a855f7' : 'rgba(255,255,255,0.12)'}`,
                        color: estadoPagoModal === 'Fiado / Crédito' ? '#d8b4fe' : 'var(--text-muted)'
                      }}
                    >
                      🤝 Fiado / Crédito
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEstadoPagoModal('Abono Parcial');
                        if (abonoTotalModal <= 0 || abonoTotalModal >= ventaParaAbono.total) {
                          setAbonoTotalModal(Math.round(ventaParaAbono.total / 2));
                        }
                      }}
                      className="btn btn-sm"
                      style={{
                        minHeight: '40px',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        background: estadoPagoModal === 'Abono Parcial' ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${estadoPagoModal === 'Abono Parcial' ? '#f59e0b' : 'rgba(255,255,255,0.12)'}`,
                        color: estadoPagoModal === 'Abono Parcial' ? '#fcd34d' : 'var(--text-muted)'
                      }}
                    >
                      Abono Parcial
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEstadoPagoModal('Pagado Total');
                        setAbonoTotalModal(ventaParaAbono.total);
                      }}
                      className="btn btn-sm"
                      style={{
                        minHeight: '40px',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        background: estadoPagoModal === 'Pagado Total' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${estadoPagoModal === 'Pagado Total' ? '#10b981' : 'rgba(255,255,255,0.12)'}`,
                        color: estadoPagoModal === 'Pagado Total' ? '#6ee7b7' : 'var(--text-muted)'
                      }}
                    >
                      Pagado 100%
                    </button>
                  </div>
                </div>

                {/* Monto total abonado acumulado (sin step restrictivo) */}
                {(estadoPagoModal === 'Abono Parcial' || estadoPagoModal === 'Fiado / Crédito') && (
                  <div style={{ marginBottom: '14px' }}>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                      ABONO TOTAL RECIBIDO ACUMULADO (COP):
                    </label>
                    <input
                      type="number"
                      className="form-input"
                      value={abonoTotalModal === 0 ? '' : abonoTotalModal}
                      onChange={e => setAbonoTotalModal(e.target.value === '' ? 0 : Number(e.target.value))}
                      min="0"
                      step="any"
                      max={ventaParaAbono.total}
                      autoFocus
                      required={estadoPagoModal === 'Abono Parcial'}
                      style={{ fontSize: '1.15rem', fontWeight: 800, padding: '10px 12px' }}
                    />
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setAbonoTotalModal(Math.round(ventaParaAbono.total * 0.5))}
                      >
                        50% (${Math.round(ventaParaAbono.total * 0.5).toLocaleString('es-CO')})
                      </button>
                      {ventaParaAbono.saldo_pendiente > 0 && ventaParaAbono.abono > 0 && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setAbonoTotalModal(ventaParaAbono.total)}
                        >
                          Completar Saldo (+${ventaParaAbono.saldo_pendiente.toLocaleString('es-CO')})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {nuevoSaldoPreview > 0 && (
                  <div style={{ marginBottom: '14px' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: estadoPagoModal === 'Fiado / Crédito' ? '#d8b4fe' : 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                      FECHA PACTADA DE PAGO:
                    </label>
                    <input
                      type="date"
                      className="form-input"
                      value={modalFechaPrometida}
                      onChange={e => setModalFechaPrometida(e.target.value)}
                      required={estadoPagoModal === 'Fiado / Crédito'}
                    />
                  </div>
                )}

                {/* Método de pago */}
                <div style={{ marginBottom: '14px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                    MÉTODO DE PAGO:
                  </label>
                  <WjgSelect
                    value={metodoPagoModal}
                    onChange={setMetodoPagoModal}
                    options={[
                      { value: 'Bre-B', label: 'Bre-B / Llave' },
                      { value: 'Nequi', label: 'Nequi' },
                      { value: 'Efectivo', label: 'Efectivo' },
                      { value: 'Transferencia', label: 'Transferencia Bancaria' },
                      { value: 'Tarjeta', label: 'Tarjeta / Datáfono' },
                    ]}
                  />
                </div>

                {/* Resumen de impacto y alerta si es reversión */}
                <div style={{
                  marginBottom: '14px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: esReversion ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                  border: `1px solid ${esReversion ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                  fontSize: '0.78rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Nuevo Abono Total:</span>
                    <strong style={{ color: '#fff' }}>${abonoObjetivoPreview.toLocaleString('es-CO')} COP</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Nuevo Saldo Pendiente:</span>
                    <strong style={{ color: nuevoSaldoPreview > 0 ? '#fbbf24' : '#34d399' }}>
                      ${nuevoSaldoPreview.toLocaleString('es-CO')} COP
                    </strong>
                  </div>
                  {esReversion && (
                    <div style={{ marginTop: '6px', color: '#fcd34d', fontSize: '0.72rem' }}>
                      ⚠️ Reversión detectada: el libro contable (<code>abonos_pagos</code>) y cuentas asociadas se ajustarán al instante.
                    </div>
                  )}
                </div>

                {/* Llave Bre-B en Modal de Abono */}
                <div style={{
                  marginBottom: '16px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(6, 182, 212, 0.1)',
                  border: '1px solid rgba(6, 182, 212, 0.3)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                    Llave <strong style={{ color: '#06b6d4' }}>Bre-B</strong>: <span style={{ color: '#38bdf8', fontWeight: 800 }}>0090778625</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopiarLlaveBreB}
                    className="btn btn-sm"
                    style={{
                      background: copiadoLlavePOS ? 'rgba(16, 185, 129, 0.25)' : 'rgba(6, 182, 212, 0.2)',
                      border: `1px solid ${copiadoLlavePOS ? '#10b981' : '#06b6d4'}`,
                      color: copiadoLlavePOS ? '#34d399' : '#38bdf8',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '3px 8px'
                    }}
                  >
                    {copiadoLlavePOS ? '¡Copiada!' : 'Copiar'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setVentaParaAbono(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ fontWeight: 800 }}
                  >
                    {esReversion ? 'Aplicar Corrección' : 'Guardar Pago'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL EDITAR VENTA EXPRESS */}
      {ventaParaEditar && (
        <ModalEditarVentaExpress
          isOpen={!!ventaParaEditar}
          venta={ventaParaEditar}
          clientes={clientes}
          productosStock={productosStock}
          tarifasTamanos={tarifasTamanos}
          tarifarioCategorias={tarifarioCategorias}
          insumos={insumos}
          config={config}
          onClose={() => setVentaParaEditar(null)}
          onGuardarCambios={(v) => {
            let ventaConCli = v;
            if (onCrearCliente && v.cliente_nombre.trim()) {
              const cliRes = onCrearCliente({
                id: v.cliente_id || `cli-${Date.now()}`,
                codigo: clientes.length + 1,
                nombre: v.cliente_nombre.trim(),
                telefono: v.cliente_telefono?.trim() || '',
                nit_cc: v.cliente_nit_cc || '',
                correo: v.cliente_correo || ''
              });
              if (cliRes && typeof cliRes === 'object') {
                ventaConCli = {
                  ...v,
                  cliente_id: cliRes.id,
                  cliente_nombre: cliRes.nombre,
                  cliente_telefono: cliRes.telefono || v.cliente_telefono,
                  cliente_nit_cc: cliRes.nit_cc || v.cliente_nit_cc,
                  cliente_correo: cliRes.correo || v.cliente_correo
                };
              }
            }
            onActualizarVenta(ventaConCli, { origen: 'edicion' });
            setVentaParaEditar(null);
          }}
          onEliminarVenta={(id) => {
            if (onEliminarVenta) {
              onEliminarVenta(id);
              setVentaParaEditar(null);
            }
          }}
        />
      )}

      {/* MODAL DE CANCELACIÓN / ROLLBACK POS 2.0 */}
      <ModalCancelarVentaPOS
        isOpen={Boolean(ventaParaEliminar)}
        venta={ventaParaEliminar}
        ordenes={ordenes}
        productosStock={productosStock}
        onClose={() => setVentaParaEliminar(null)}
        onConfirmarCancelacion={(id, opts) => {
          if (onEliminarVenta) onEliminarVenta(id, opts);
          setVentaParaEliminar(null);
        }}
      />

      {/* Modal de Confirmación y Despacho WhatsApp + Correo Corporativo */}
      {ventaParaConfirmarWhatsApp && (() => {
        const ctxPos = buildContextFromVentaPOS(ventaParaConfirmarWhatsApp, config);
        const tplKey = resolvePosReceiptTemplateKey(
          ventaParaConfirmarWhatsApp.abono || 0,
          ventaParaConfirmarWhatsApp.saldo_pendiente || 0
        );
        const tplObj = getTemplateByKey(tplKey);
        const rendered = tplObj ? renderPlantilla(tplObj, ctxPos) : null;

        return (
          <ModalConfirmacionWhatsApp
            isOpen={Boolean(ventaParaConfirmarWhatsApp)}
            onClose={() => setVentaParaConfirmarWhatsApp(null)}
            titulo={`Confirmar Recibo ${ventaParaConfirmarWhatsApp.numero_venta}`}
            subtitulo="Valida los datos, saldo y plantilla antes de despachar por WhatsApp y Correo."
            clienteNombre={ventaParaConfirmarWhatsApp.cliente_nombre}
            clienteTelefono={ventaParaConfirmarWhatsApp.cliente_telefono}
            clienteCorreo={resolveClienteCorreoPOS(ventaParaConfirmarWhatsApp)}
            mensajeWhatsApp={rendered?.whatsappText || generarTextoComprobantePOS(ventaParaConfirmarWhatsApp, config)}
            context="pos"
            moduloActividad="pos"
            templateAudiencia="cliente"
            templateContext={ctxPos}
            initialTemplateKey={tplKey}
            emailType={rendered?.emailType || (ventaParaConfirmarWhatsApp.saldo_pendiente <= 0 ? 'pago_total' : 'abono_parcial')}
            emailSubject={rendered?.emailSubject || `Resumen de Venta ${ventaParaConfirmarWhatsApp.numero_venta} — WJGEEKS 3D`}
            initialEmailBadge={rendered?.emailBadge}
            initialEmailTitle={rendered?.emailTitle}
            initialEmailBody={rendered?.emailBody}
            initialEmailCtaLabel={rendered?.emailCtaLabel}
            accentTone={rendered?.accentTone}
            trackingUrl={rendered?.trackingUrl}
            saldoPendienteAlerta={ventaParaConfirmarWhatsApp.saldo_pendiente}
            emailData={{
              ...(rendered?.emailData || {}),
              numero_doc: ventaParaConfirmarWhatsApp.numero_venta,
              item_nombre: ventaParaConfirmarWhatsApp.nombre_producto,
              total: ventaParaConfirmarWhatsApp.total,
              abono: ventaParaConfirmarWhatsApp.abono,
              saldo_pendiente: ventaParaConfirmarWhatsApp.saldo_pendiente,
              metodo_pago: ventaParaConfirmarWhatsApp.metodo_pago || 'Bre-B',
              fecha: ventaParaConfirmarWhatsApp.fecha_venta
            }}
            entidadTipo="venta_express"
            entidadId={ventaParaConfirmarWhatsApp.id}
            config={config}
            pdfAttachmentBuilder={() =>
              generarPDFReciboPOSBase64(ventaParaConfirmarWhatsApp, config, 'reciboCarta')
            }
            defaultAttachPdf={true}
            imageAttachment={
              ventaParaConfirmarWhatsApp.foto_url
                ? {
                    imageBase64: ventaParaConfirmarWhatsApp.foto_url,
                    caption: `${ventaParaConfirmarWhatsApp.numero_venta} — ${ventaParaConfirmarWhatsApp.nombre_producto}`
                  }
                : null
            }
            defaultAttachImage={Boolean(ventaParaConfirmarWhatsApp.foto_url)}
            resumenDetalle={[
              { etiqueta: 'Figura / Producto', valor: ventaParaConfirmarWhatsApp.nombre_producto },
              { etiqueta: 'Valor Total', valor: `$${ventaParaConfirmarWhatsApp.total.toLocaleString('es-CO')} COP`, destacado: true },
              { etiqueta: 'Abono Recibido', valor: `$${ventaParaConfirmarWhatsApp.abono.toLocaleString('es-CO')} COP` },
              { etiqueta: 'Saldo Pendiente', valor: `$${ventaParaConfirmarWhatsApp.saldo_pendiente.toLocaleString('es-CO')} COP` },
              { etiqueta: 'Medio de Pago', valor: ventaParaConfirmarWhatsApp.metodo_pago || 'Bre-B' }
            ]}
            onConfirmadoExitoso={() => ejecutarGuardadoFinalVenta(ventaParaConfirmarWhatsApp)}
            onConfirmarSinEnvio={() => ejecutarGuardadoFinalVenta(ventaParaConfirmarWhatsApp)}
          />
        );
      })()}

      {/* Despacho Centralizado desde Historial POS (Revisión Grupo vs Cliente) */}
      {ventaParaNotificar && (() => {
        const vObj = ventaParaNotificar.venta;
        const esRevision = ventaParaNotificar.modo === 'revision';
        const esComprobante = ventaParaNotificar.modo === 'comprobante';
        const ctxPos = buildContextFromVentaPOS(vObj, config);
        const tplKey = esRevision
          ? 'revision_interna_doc'
          : esComprobante
            ? resolvePosReceiptTemplateKey(vObj.abono || 0, vObj.saldo_pendiente || 0)
            : 'recordatorio_cobro';
        const tplObj = getTemplateByKey(tplKey);
        const rendered = tplObj ? renderPlantilla(tplObj, ctxPos) : null;
        const textoFallback = esComprobante || esRevision
          ? generarTextoComprobantePOS(vObj, config)
          : generarTextoRecordatorioCobro(vObj, config);

        return (
          <WjgMessageDispatcherModal
            isOpen={Boolean(ventaParaNotificar)}
            onClose={() => setVentaParaNotificar(null)}
            title={
              esRevision
                ? `🔎 Enviar Venta ${vObj.numero_venta} a Revisión`
                : esComprobante
                  ? `Enviar Comprobante ${vObj.numero_venta} al Cliente`
                  : `Cobrar Saldo • ${vObj.numero_venta}`
            }
            subtitle={
              esRevision
                ? 'Envía al Grupo Revisión Cotizaciones y POS con recibo PDF y foto de la pieza'
                : 'Despacho directo por WhatsApp (+57 320 2796115) y Correo Verificado'
            }
            context="pos"
            moduloActividad="pos"
            templateAudiencia={esRevision ? 'equipo' : 'cliente'}
            templateContext={ctxPos}
            initialTemplateKey={tplKey}
            defaultTargetMode={esRevision ? 'grupo' : 'cliente'}
            defaultGroupChannel={esRevision ? 'cotizaciones' : 'general'}
            hideModeSelector={!esRevision}
            externalRecipient={{
              nombre: vObj.cliente_nombre,
              telefono: vObj.cliente_telefono,
              correo: resolveClienteCorreoPOS(vObj)
            }}
            initialWhatsAppText={rendered?.whatsappText || textoFallback}
            initialEmailSubject={rendered?.emailSubject || `Resumen Venta ${vObj.numero_venta} — WJGEEKS 3D`}
            emailType={rendered?.emailType || (esComprobante ? resolvePosReceiptTemplateKey(vObj.abono || 0, vObj.saldo_pendiente || 0) === 'pos_recibo_pagado' ? 'pago_total' : 'abono_parcial' : 'cuenta_cobro')}
            initialEmailBadge={rendered?.emailBadge}
            initialEmailTitle={rendered?.emailTitle}
            initialEmailBody={rendered?.emailBody}
            initialEmailCtaLabel={rendered?.emailCtaLabel}
            accentTone={rendered?.accentTone}
            trackingUrl={rendered?.trackingUrl}
            saldoPendienteAlerta={!esRevision ? vObj.saldo_pendiente : undefined}
            emailData={{
              ...(rendered?.emailData || {}),
              numero_doc: vObj.numero_venta,
              item_nombre: vObj.nombre_producto,
              total: vObj.total,
              abono: vObj.abono,
              saldo_pendiente: vObj.saldo_pendiente,
              metodo_pago: vObj.metodo_pago || 'Bre-B',
              fecha: vObj.fecha_venta
            }}
            resumenDetalle={[
              { etiqueta: 'Producto', valor: vObj.nombre_producto },
              { etiqueta: 'Total', valor: `$${vObj.total.toLocaleString('es-CO')} COP`, destacado: true },
              { etiqueta: 'Abonado', valor: `$${vObj.abono.toLocaleString('es-CO')} COP` },
              { etiqueta: 'Saldo Pendiente', valor: `$${vObj.saldo_pendiente.toLocaleString('es-CO')} COP` }
            ]}
            entidadTipo="venta_express"
            entidadId={vObj.id}
            usuarios={usuarios}
            config={config}
            pdfAttachmentBuilder={() => generarPDFReciboPOSBase64(vObj, config, 'reciboCarta')}
            defaultAttachPdf={true}
            imageAttachment={
              vObj.foto_url
                ? {
                    imageBase64: vObj.foto_url,
                    caption: `${vObj.numero_venta} — ${vObj.nombre_producto}`
                  }
                : null
            }
            defaultAttachImage={Boolean(vObj.foto_url)}
            onDispatched={summary => {
              if (esRevision && summary.success) {
                onActualizarVenta(
                  { ...vObj, estado_revision: 'en_revision' },
                  { origen: 'revision' }
                );
              }
            }}
          />
        );
      })()}

      {/* Modal Visualizador Universal de Documentos PDF y Texto Estructurado */}
      {documentoVisualizar && (
        <ModalVisualizadorDocumento
          isOpen={Boolean(documentoVisualizar)}
          onClose={() => setDocumentoVisualizar(null)}
          titulo={`Recibo de Venta ${documentoVisualizar.venta.numero_venta}`}
          subtitulo={`${documentoVisualizar.venta.cliente_nombre} • Total: $${documentoVisualizar.venta.total.toLocaleString('es-CO')} COP`}
          pdfBlobUrl={documentoVisualizar.blobUrl}
          nombreArchivoPDF={`Recibo_${documentoVisualizar.venta.numero_venta}_${documentoVisualizar.venta.cliente_nombre.replace(/[^a-zA-Z0-9]/g, '_')}`}
          textoDescriptivo={documentoVisualizar.textoDescriptivo}
          clienteTelefono={documentoVisualizar.venta.cliente_telefono}
          selectorFormatoPOS={{
            formatoActual: documentoVisualizar.formato,
            onChangeFormato: handleCambiarFormatoVisor
          }}
          onEnviarWhatsApp={() => {
            const url = generarWhatsAppComprobantePOS(documentoVisualizar.venta, config);
            openWhatsApp(url);
          }}
        />
      )}

      {/* SELECTOR MODULAR DE TARIFARIO Y KITS PARA POS */}
      <TarifarioPickerModal
        isOpen={showTarifarioPicker}
        onClose={() => setShowTarifarioPicker(false)}
        tarifas={tarifasTamanos}
        categorias={tarifarioCategorias}
        insumos={insumos}
        config={config}
        initialTematica={tematicaOcasion}
        onSelectTarifa={handleAplicarTarifaPOS}
      />
    </div>
  );
};

export default POSExpressView;
