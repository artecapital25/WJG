import React, { useState, useMemo } from 'react';
import { Sparkles, Plus, RotateCcw, Wrench, CheckCircle2, Copy, ChevronDown, ChevronUp } from 'lucide-react';
import confetti from 'canvas-confetti';
import { WjgBadge, WjgButton, WjgNumberInput, WjgSelect, toast } from '../ui';
import { hasPosDraftContent, requestScrollToPageTop } from '../../utils/scrollHelper';
import { CouponInputBar } from '../../features/coupons/components/CouponInputBar';
import type { VentaExpress, EstadoPagoExpress, ModoDescuentoStockPOS, VentaExpressItem } from '../../types/pos';
import type {
  Cliente,
  ConfiguracionTaller,
  ConsumoRealProduccion,
  CuponDescuento,
  Insumo,
  OrdenTrabajo,
  ProductoStock,
  TarifaTamano,
  TarifarioCategoria
} from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';
import { TEMATICAS_SUGERIDAS, TarifaSelectionPayload, TarifarioPickerModal } from '../../features/tarifario';
import { requiresFiadoConversionBy50Rule, resolveDefaultPosStockMode, resolveFiadoFechaPrometida } from '../../services/operationalRulesService';
import { createEmptyPosItem, normalizeVentaItems, resolveEstadoPagoPOS, summarizeVentaItems } from '../../utils/posItemsHelper';
import { POSItemsCartEditor } from './POSItemsCartEditor';
import { POSCustomerPickerSection } from './POSCustomerPickerSection';
import { calcularAlertaCobro, generarConsecutivoPOS, generarTextoComprobantePOS } from '../../services/posService';
import { ModalConfirmacionWhatsApp } from '../common/ModalConfirmacionWhatsApp';
import { ComprobantePagoUploader } from '../payments/ComprobantePagoUploader';
import { generarPDFReciboPOSBase64 } from '../../services/pdfService';
import { LEYENDA_IVA_CERO } from '../../features/cotizador/utils/pricingCalculator';
import {
  buildContextFromVentaPOS,
  getTemplateByKey,
  renderPlantilla,
  resolvePosReceiptTemplateKey
} from '../../features/messagingTemplates';
import {
  coincideBusquedaCliente,
  buscarCoincidenciasCliente,
  normalizarNitCc,
  normalizarCorreo
} from '../../utils/customerClassification';
import { OwnerBadgeSelector } from '../common/OwnerBadgeSelector';
import { normalizeOwnerName, resolveOwnerId } from '../../utils/salesOwnership';

const PRECIOS_RAPIDOS = [50000, 60000, 70000, 80000, 100000, 120000];

interface POSNewSaleFormProps {
  formNuevaVentaOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  ventas: VentaExpress[];
  clientes: Cliente[];
  config: ConfiguracionTaller;
  ordenes: OrdenTrabajo[];
  productosStock: ProductoStock[];
  tarifasTamanos: TarifaTamano[];
  tarifarioCategorias: TarifarioCategoria[];
  insumos: Insumo[];
  consumosReales: ConsumoRealProduccion[];
  usuarios: UsuarioTaller[];
  activeOperator?: string;
  activeOperatorId?: string;
  canManagePayments: boolean;
  cupones: CuponDescuento[];
  onGuardarVenta: (nuevaVenta: VentaExpress) => void;
  onCrearCliente?: (cliente: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente | void;
  onAplicarCupon?: (codigo: string) => void;
  resolveClienteCorreoPOS: (v: VentaExpress) => string;
}

export const POSNewSaleForm: React.FC<POSNewSaleFormProps> = ({
  formNuevaVentaOpen,
  onToggleOpen,
  ventas,
  clientes,
  config,
  ordenes,
  productosStock,
  tarifasTamanos,
  tarifarioCategorias,
  insumos,
  consumosReales,
  usuarios,
  activeOperator,
  activeOperatorId,
  canManagePayments,
  cupones,
  onGuardarVenta,
  onCrearCliente,
  onAplicarCupon,
  resolveClienteCorreoPOS
}) => {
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
  const [fechaPrometida, setFechaPrometida] = useState<string>(() => resolveFiadoFechaPrometida());
  const [metodoPago, setMetodoPago] = useState<string>('Bre-B');
  const [referenciaPagoPOS, setReferenciaPagoPOS] = useState<string>('');
  const [comprobanteUrlPOS, setComprobanteUrlPOS] = useState<string | null>(null);
  const [copiadoLlavePOS, setCopiadoLlavePOS] = useState<boolean>(false);

  const handleCopiarLlaveBreB = () => {
    navigator.clipboard.writeText('0090778625');
    setCopiadoLlavePOS(true);
    toast.success('Llave Bre-B (0090778625) copiada al portapapeles');
    setTimeout(() => setCopiadoLlavePOS(false), 2500);
  };

  const [notas, setNotas] = useState<string>('');

  const [ventaParaConfirmarWhatsApp, setVentaParaConfirmarWhatsApp] = useState<VentaExpress | null>(null);
  const [ivaPorcentajePOS, setIvaPorcentajePOS] = useState<number>(0);
  const [cuponCodigoPOS, setCuponCodigoPOS] = useState<string>('');
  const [cuponDescuentoPOS, setCuponDescuentoPOS] = useState<number>(0);

  const itemsSummary = useMemo(() => summarizeVentaItems(itemsForm), [itemsForm]);

  const hasUnsavedDraft = useMemo(
    () =>
      hasPosDraftContent({
        items: itemsForm,
        clienteNombre,
        clienteTelefono,
        clienteNitCc,
        clienteCorreo,
        tematicaOcasion,
        notas,
        referenciaPago: referenciaPagoPOS,
        comprobanteUrl: comprobanteUrlPOS,
        cuponCodigo: cuponCodigoPOS,
      }),
    [
      itemsForm,
      clienteNombre,
      clienteTelefono,
      clienteNitCc,
      clienteCorreo,
      tematicaOcasion,
      notas,
      referenciaPagoPOS,
      comprobanteUrlPOS,
      cuponCodigoPOS,
    ]
  );

  const resetNuevaVentaForm = () => {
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
    setReferenciaPagoPOS('');
    setComprobanteUrlPOS(null);
    setCuponCodigoPOS('');
    setCuponDescuentoPOS(0);
  };

  const handleItemsChange = (nextItems: VentaExpressItem[]) => {
    setItemsForm(nextItems);
    const sum = summarizeVentaItems(nextItems);
    setTotal(Math.max(0, sum.totalBruto - cuponDescuentoPOS));
  };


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

    const itemsNormalizados = normalizeVentaItems({ items: itemsForm });
    const summary = summarizeVentaItems(itemsNormalizados);
    const primerItemOT = itemsNormalizados.find(it => it.requiere_ot);
    if (primerItemOT && !primerItemOT.estado_diseno) {
      toast.warning('Valida el estado del diseño 3D para los productos que pasan a producción.');
      return;
    }

    const iniciaTrabajoEnPOS = summary.cantidadEntregadaTotal > 0;
    const autoConvierteFiadoPorRegla50 =
      iniciaTrabajoEnPOS &&
      saldoPendiente > 0 &&
      requiresFiadoConversionBy50Rule({
        total: totalNum,
        abono: abonoNum,
        estadoPago: estadoPagoCalculado,
        esFiado
      });
    const esFiadoFinal = (esFiado || autoConvierteFiadoPorRegla50) && saldoPendiente > 0;
    const fechaPrometidaFinal = esFiadoFinal
      ? resolveFiadoFechaPrometida(fechaPrometida)
      : (saldoPendiente > 0 ? fechaPrometida : undefined);
    const estadoPagoFinal: EstadoPagoExpress = esFiadoFinal
      ? 'Fiado / Crédito'
      : estadoPagoCalculado;

    if (autoConvierteFiadoPorRegla50) {
      setEsFiado(true);
      setFechaPrometida(fechaPrometidaFinal || resolveFiadoFechaPrometida());
      toast.info(
        `🤝 Sin anticipo del 50%: al iniciar entrega pasa automáticamente a Fiado / Crédito (fecha pago: ${fechaPrometidaFinal}). No volverá a alertar en Taller.`
      );
    }

    const subtotalCalc = ivaPorcentajePOS > 0 
      ? Math.round(totalNum / (1 + (ivaPorcentajePOS / 100)))
      : totalNum;
    const ivaMontoCalc = totalNum - subtotalCalc;

    const clienteVinculadoId = clienteIdSeleccionado || coincidenciaCliente.exactMatch?.id || undefined;
    const defaultPosStockMode = resolveDefaultPosStockMode(config);
    const itemsConStockAjustados = itemsNormalizados.map(it => {
      if (!it.producto_stock_id) return it;
      const modoItem =
        it.modo_descuento_stock && it.modo_descuento_stock !== 'ninguno'
          ? it.modo_descuento_stock
          : defaultPosStockMode;
      return { ...it, modo_descuento_stock: modoItem };
    });
    const itemsConStock = itemsConStockAjustados.filter(it => Boolean(it.producto_stock_id));
    const modoStockFinal: ModoDescuentoStockPOS =
      itemsConStock.length > 0
        ? (itemsConStock.find(it => it.modo_descuento_stock && it.modo_descuento_stock !== 'ninguno')?.modo_descuento_stock || defaultPosStockMode)
        : 'ninguno';
    const stockDescontadoInicial = itemsConStockAjustados.some(
      it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0 && it.modo_descuento_stock !== 'ninguno' && it.modo_descuento_stock !== 'parcial_al_liquidar'
    );

    const nuevaVenta: VentaExpress = {
      id: `pos-${Date.now()}`,
      numero_venta: generarConsecutivoPOS(ventas, ordenes),
      foto_url: summary.primeraFoto,
      nombre_producto: summary.nombreResumen,
      tematica_ocasion: tematicaOcasion.trim() || undefined,
      tarifa_id: itemsConStockAjustados.length === 1 ? itemsConStockAjustados[0].tarifa_id : undefined,
      items: itemsConStockAjustados,
      estado_entrega: summary.estadoEntregaGlobal,
      cantidad_entregada_total: summary.cantidadEntregadaTotal,
      cantidad_pendiente_total: summary.cantidadPendienteTotal,
      es_fiado: esFiadoFinal,
      cliente_id: clienteVinculadoId,
      cliente_nombre: clienteNombre.trim(),
      cliente_telefono: clienteTelefono.trim() || coincidenciaCliente.exactMatch?.telefono || '3000000000',
      cliente_nit_cc: normalizarNitCc(clienteNitCc) || coincidenciaCliente.exactMatch?.nit_cc || undefined,
      cliente_correo: normalizarCorreo(clienteCorreo) || coincidenciaCliente.exactMatch?.correo || undefined,
      subtotal: subtotalCalc,
      descuento_monto: cuponDescuentoPOS > 0 ? cuponDescuentoPOS : undefined,
      cupon_codigo: cuponCodigoPOS || undefined,
      cupon_descuento_monto: cuponDescuentoPOS > 0 ? cuponDescuentoPOS : undefined,
      iva_porcentaje: ivaPorcentajePOS,
      iva_monto: ivaMontoCalc,
      iva_regimen_nota: ivaPorcentajePOS === 0 ? LEYENDA_IVA_CERO : undefined,
      total: totalNum,
      abono: abonoNum,
      saldo_pendiente: saldoPendiente,
      estado_pago: estadoPagoFinal,
      fecha_venta: new Date().toISOString().slice(0, 10),
      fecha_prometida_pago: fechaPrometidaFinal,
      notas: notas.trim(),
      metodo_pago: metodoPago,
      referencia_pago: referenciaPagoPOS.trim() || undefined,
      comprobante_url: comprobanteUrlPOS || undefined,
      creado_por: normalizeOwnerName(activeOperator) || '',
      creado_por_id: resolveOwnerId(activeOperator, usuarios) || activeOperatorId,
      ultima_actividad_at: new Date().toISOString(),
      requiere_ot: summary.requiereOT,
      estado_diseno: primerItemOT?.estado_diseno,
      enlace_diseno: primerItemOT?.enlace_diseno,
      notas_diseno: primerItemOT?.notas_diseno,
      producto_stock_id:
        itemsConStockAjustados.length === 1
          ? itemsConStockAjustados[0].producto_stock_id
          : itemsConStock[0]?.producto_stock_id || undefined,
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
    if (ventaFinal.cupon_codigo && onAplicarCupon) {
      onAplicarCupon(ventaFinal.cupon_codigo);
    }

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
    resetNuevaVentaForm();
    setVentaParaConfirmarWhatsApp(null);
    onToggleOpen(false);
    requestScrollToPageTop('smooth');
  };

  return (
    <>
        {/* FORMULARIO DESPLEGABLE DE REGISTRO RÁPIDO (CONTRAÍDO POR DEFECTO CON PROTECCIÓN DE BORRADOR) */}
        {!formNuevaVentaOpen ? (
          <div
            className="glass-card"
            onClick={() => onToggleOpen(true)}
            role="button"
            tabIndex={0}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleOpen(true);
              }
            }}
            style={{
              margin: 0,
              padding: '14px 18px',
              minWidth: 0,
              width: '100%',
              maxWidth: '100%',
              boxSizing: 'border-box',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
              borderColor: hasUnsavedDraft ? 'var(--wjg-tone-warning-border)' : 'var(--wjg-tone-info-border)',
              background: hasUnsavedDraft
                ? 'var(--wjg-tone-warning-bg)'
                : 'var(--wjg-tone-info-bg)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', minWidth: 0, flex: '1 1 280px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '11px',
                  background: hasUnsavedDraft ? 'rgba(245, 158, 11, 0.2)' : 'rgba(56, 189, 248, 0.16)',
                  border: `1px solid ${hasUnsavedDraft ? 'rgba(245, 158, 11, 0.45)' : 'rgba(56, 189, 248, 0.35)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: hasUnsavedDraft ? '#fbbf24' : 'var(--brand-cyan)',
                  flexShrink: 0,
                }}
              >
                <Plus size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '1.04rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                    Nueva Venta Express
                  </h3>
                  {hasUnsavedDraft && (
                    <WjgBadge variant="warning">Borrador sin guardar</WjgBadge>
                  )}
                  <OwnerBadgeSelector
                    owner={activeOperator}
                    usuarios={usuarios}
                    prefix="Responsable"
                    readOnly
                    compact
                  />
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {hasUnsavedDraft
                    ? `${clienteNombre.trim() ? `Cliente: ${clienteNombre.trim()} · ` : ''}${itemsForm.length} ítem(s) en progreso — haz clic para continuar.`
                    : 'Despliega el formulario rápido para registrar cliente, fotos, productos y abono.'}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
              <WjgButton
                type="button"
                variant={hasUnsavedDraft ? 'warning' : 'cyan'}
                size="sm"
                rightIcon={<ChevronDown size={15} />}
                onClick={() => onToggleOpen(true)}
              >
                {hasUnsavedDraft ? 'Continuar borrador' : 'Nueva Venta'}
              </WjgButton>
            </div>
          </div>
        ) : (
        <div className="glass-card" style={{ margin: 0, padding: '20px', minWidth: 0, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {hasUnsavedDraft && (
                <WjgButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  leftIcon={<RotateCcw size={13} />}
                  onClick={resetNuevaVentaForm}
                  title="Limpiar datos actuales del borrador"
                >
                  Limpiar
                </WjgButton>
              )}
              <WjgButton
                type="button"
                size="sm"
                variant="secondary"
                leftIcon={<ChevronUp size={15} />}
                onClick={() => onToggleOpen(false)}
                title="Contraer formulario (mantiene el borrador actual)"
              >
                Contraer
              </WjgButton>
            </div>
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

            <POSCustomerPickerSection
              clientes={clientes}
              clienteIdSeleccionado={clienteIdSeleccionado}
              clienteNombre={clienteNombre}
              clienteTelefono={clienteTelefono}
              clienteNitCc={clienteNitCc}
              clienteCorreo={clienteCorreo}
              mostrarSugerenciasCliente={mostrarSugerenciasCliente}
              homonimoIgnorado={homonimoIgnorado}
              coincidenciaCliente={coincidenciaCliente}
              sugerenciasAutocompletar={sugerenciasAutocompletar}
              onNombreChange={setClienteNombre}
              onTelefonoChange={setClienteTelefono}
              onNitCcChange={setClienteNitCc}
              onCorreoChange={setClienteCorreo}
              onMostrarSugerenciasChange={setMostrarSugerenciasCliente}
              onIgnorarHomonimo={setHomonimoIgnorado}
              onSelectCliente={handleSelectCliente}
              onLimpiarCliente={handleLimpiarClienteSeleccionado}
            />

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
                <WjgNumberInput
                  value={total === '' ? 0 : total}
                  onChange={v => setTotal(v === 0 ? '' : v)}
                  baseValue={0}
                  min={0}
                  inputMode="numeric"
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  ABONO ACTUAL (COP):
                </label>
                <WjgNumberInput
                  value={abono === '' ? 0 : abono}
                  onChange={v => setAbono(v === 0 ? '' : v)}
                  baseValue={0}
                  min={0}
                  inputMode="numeric"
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
                <WjgButton
                  type="button"
                  variant={ivaPorcentajePOS === 0 ? 'primary' : 'secondary'}
                  size="sm"
                  style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem' }}
                  onClick={() => setIvaPorcentajePOS(0)}
                >
                  0% (Sin IVA)
                </WjgButton>
                <WjgButton
                  type="button"
                  variant={ivaPorcentajePOS === 19 ? 'cyan' : 'secondary'}
                  size="sm"
                  style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem' }}
                  onClick={() => setIvaPorcentajePOS(19)}
                >
                  19% (General)
                </WjgButton>
                <WjgButton
                  type="button"
                  variant={ivaPorcentajePOS === 5 ? 'cyan' : 'secondary'}
                  size="sm"
                  style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem' }}
                  onClick={() => setIvaPorcentajePOS(5)}
                >
                  5%
                </WjgButton>
              </div>
            </div>

            {/* Cupón de Descuento (POS Express) */}
            <div style={{ marginBottom: '14px' }}>
              <CouponInputBar
                cupones={cupones}
                subtotalBrutoCOP={totalNum + cuponDescuentoPOS}
                appliedCode={cuponCodigoPOS}
                appliedDiscountCOP={cuponDescuentoPOS}
                onApplyCoupon={(code, descuentoCOP) => {
                  const baseBruto = totalNum + cuponDescuentoPOS;
                  const nextTotal = Math.max(0, baseBruto - descuentoCOP);
                  setCuponCodigoPOS(code);
                  setCuponDescuentoPOS(descuentoCOP);
                  setTotal(nextTotal);
                }}
                onClearCoupon={() => {
                  const restored = totalNum + cuponDescuentoPOS;
                  setCuponCodigoPOS('');
                  setCuponDescuentoPOS(0);
                  setTotal(restored);
                }}
              />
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
                  <WjgButton variant="secondary" size="sm" onClick={() => setDiasFechaPrometida(0)} style={{ fontSize: '0.72rem', padding: '5px 4px' }}>Hoy</WjgButton>
                  <WjgButton variant="secondary" size="sm" onClick={() => setDiasFechaPrometida(1)} style={{ fontSize: '0.72rem', padding: '5px 4px' }}>Mañana</WjgButton>
                  <WjgButton variant="secondary" size="sm" onClick={() => setDiasFechaPrometida(3)} style={{ fontSize: '0.72rem', padding: '5px 4px' }}>En 3 días</WjgButton>
                  <WjgButton variant="secondary" size="sm" onClick={() => setDiasFechaPrometida(7)} style={{ fontSize: '0.72rem', padding: '5px 4px' }}>En 7 días</WjgButton>
                  <WjgButton variant="secondary" size="sm" onClick={() => setDiasFechaPrometida(15)} style={{ fontSize: '0.72rem', padding: '5px 4px' }}>En 15 días</WjgButton>
                </div>
              </div>
            )}

            {/* Medio de pago & Notas */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '16px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  MÉTODO DE PAGO:
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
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
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    onClick={handleCopiarLlaveBreB}
                    title="Copiar llave Bre-B (0090778625)"
                    leftIcon={copiadoLlavePOS ? <CheckCircle2 size={13} /> : <Copy size={13} />}
                    style={{
                      background: copiadoLlavePOS ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-info-bg)',
                      borderColor: copiadoLlavePOS ? 'var(--wjg-tone-success-border)' : 'var(--wjg-tone-info-border)',
                      color: copiadoLlavePOS ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-cyan-text)',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {copiadoLlavePOS ? '¡Copiada!' : 'Copiar llave Bre-B'}
                  </WjgButton>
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

            {abonoNum > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <ComprobantePagoUploader
                  compact
                  referencia={referenciaPagoPOS}
                  onReferenciaChange={setReferenciaPagoPOS}
                  comprobanteUrl={comprobanteUrlPOS}
                  onComprobanteUrlChange={setComprobanteUrlPOS}
                  metodoPago={metodoPago}
                  contextTag="pos-nueva"
                  disabled={!canManagePayments}
                />
              </div>
            )}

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
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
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
        )}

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
              ...(ventaParaConfirmarWhatsApp.es_fiado
                ? [{ etiqueta: 'Modalidad', valor: `🤝 Fiado / Crédito • Pago pactado: ${ventaParaConfirmarWhatsApp.fecha_prometida_pago || resolveFiadoFechaPrometida()}` }]
                : []),
              { etiqueta: 'Medio de Pago', valor: ventaParaConfirmarWhatsApp.metodo_pago || 'Bre-B' }
            ]}
            onConfirmadoExitoso={() => ejecutarGuardadoFinalVenta(ventaParaConfirmarWhatsApp)}
            onConfirmarSinEnvio={() => ejecutarGuardadoFinalVenta(ventaParaConfirmarWhatsApp)}
          />
        );
      })()}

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
    </>
  );
};
