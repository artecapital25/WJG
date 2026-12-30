import React, { useState, useMemo } from 'react';
import { 
  Receipt, 
  Send, 
  FileDown, 
  DollarSign, 
  CheckCircle, 
  Plus,
  Users,
  Clock,
  Search,
  Phone,
  Camera,
  Edit3,
  Trash2,
  Wrench,
  TrendingUp,
  History
} from 'lucide-react';
import { 
  CalendarEvent,
  Cotizacion,
  CuentaCobro, 
  ConfiguracionTaller, 
  VentaExpress, 
  OrdenTrabajo, 
  Cliente, 
  DatosPagoRegistro,
  ProductoStock
} from '../../types';
import type { CancelacionPOSOptions } from '../../types/pos';
import { UsuarioTaller } from '../../types/usuarios.types';
import { ModuleAlertBar } from '../alerts/ModuleAlertBar';
import { evaluateFinanzasCuentasAlerts } from '../../services/operationalAlertsService';
import { generarPDFCuentaCobro, obtenerBlobURLCuentaCobro, generarPDFReciboPOS } from '../../services/pdfService';
import { generateCuentaCobroWhatsAppText, openWhatsApp, formatWhatsAppPhone } from '../../services/whatsappService';
import { calcularAlertaCobro, generarTextoRecordatorioCobro } from '../../services/posService';
import { WjgMessageDispatcherModal } from '../messaging/WjgMessageDispatcherModal';
import { ModalRegistrarDeudaManual } from '../common/ModalRegistrarDeudaManual';
import { ModalRegistrarPago } from '../common/ModalRegistrarPago';
import { ModalEditarVentaExpress } from '../pos/ModalEditarVentaExpress';
import { ModalCancelarVentaPOS } from '../pos/ModalCancelarVentaPOS';
import { ModalConfirmarEliminarCobro, InfoCobroAEliminar } from '../common/ModalConfirmarEliminarCobro';
import { ModalVisualizadorDocumento } from '../common/ModalVisualizadorDocumento';
import { ModalHistorialAbonos } from '../common/ModalHistorialAbonos';
import { ComprobanteLightboxModal } from '../payments/ComprobanteLightboxModal';
import { isImageProofRef } from '../../services/paymentProofStorageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { isVentaExpressCanceled } from '../../utils/orderClosureHelper';
import { WjgAlertBanner, WjgBadge, WjgButton, WjgProgressBar, WjgSearchInput, WjgSelect, WjgStatCard, WjgTabs, getAlertSurfaceClassName, resolvePaymentAlert, toast } from '../ui';
import { OwnerBadgeSelector } from '../common/OwnerBadgeSelector';
import {
  getOwnerFilterOptions,
  matchesOwnerFilter,
  normalizeOwnerName,
  resolveSaleOwnerForCuenta,
  resolveSaleOwnerForOT
} from '../../utils/salesOwnership';
import { EmailTipo } from '../../services/messaging';
import {
  buildContextFromCuentaCobro,
  buildContextFromDeudor,
  buildContextFromOT,
  buildContextFromVentaPOS,
  getTemplateByKey,
  renderPlantilla,
  TemplateRenderContext
} from '../../features/messagingTemplates';

export * from './cuentasCobroUtils';
import { 
  ItemDeudaConsolidado, 
  DeudorConsolidado, 
  otMatchesCuenta, 
  otMatchesVenta, 
  ventaMatchesCuenta 
} from './cuentasCobroUtils';

// Helper para generar texto y enlace de cobro por WhatsApp de una Orden de Trabajo
const generarTextoCobroOT = (ot: OrdenTrabajo, config: ConfiguracionTaller): string => {
  const saldoOT = ot.saldo_pendiente ?? Math.max(0, (ot.precio_cobrado || 0) - (ot.abono || 0));
  const totalOT = ot.precio_cobrado || ((ot.abono || 0) + saldoOT);

  return `👋 Hola *${ot.cliente_nombre || 'Cliente'}*, un saludo desde *WJGEEKS 3D* 🚀

Te escribimos referente a tu orden de trabajo:
🛠️ *Orden:* *${ot.numero_ot}*
🧩 *Pieza / Proyecto:* *${ot.item_nombre}* ${ot.cantidad > 1 ? `(x${ot.cantidad})` : ''}
📍 *Estado en Taller:* ${ot.estado}

━━━━━━━━━━━━━━━━━━━━
💰 *Precio Total:* $${totalOT.toLocaleString('es-CO')} COP
💵 *Abono registrado:* $${(ot.abono || 0).toLocaleString('es-CO')} COP
🔴 *SALDO PENDIENTE:* *$${saldoOT.toLocaleString('es-CO')} COP*
━━━━━━━━━━━━━━━━━━━━

📲 *Medios de Pago Disponibles:*
• *Bre-B (Llave única):* ${config.bre_b || '0090778625'}
• *Nequi:* ${config.nequi} (${config.titular_cuenta})

Por favor envíanos el soporte una vez realices tu abono para actualizar tu orden en taller. ¡Muchas gracias por tu confianza! ✨🎨`;
};

interface CuentasCobroListProps {
  cuentas: CuentaCobro[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  cotizaciones?: Cotizacion[];
  clientes?: Cliente[];
  productosStock?: ProductoStock[];
  config: ConfiguracionTaller;
  onUpdatePago: (cuentaId: string, nuevoAbono: number) => void;
  onUpdateVentaExpress?: (venta: VentaExpress) => void;
  onEliminarVentaExpress?: (ventaId: string, opciones?: CancelacionPOSOptions) => void;
  onEliminarCuentaCobro?: (cuentaId: string) => void;
  onActualizarOT?: (ot: OrdenTrabajo) => void;
  onCrearCuentaCobro?: (nuevaCC: CuentaCobro) => void;
  onRegistrarPagoConsolidado?: (item: ItemDeudaConsolidado, datos: DatosPagoRegistro) => void;
  onNavigateTab?: (tab: any) => void;
  usuarios?: UsuarioTaller[];
  calendarEvents?: CalendarEvent[];
  googleCalendarConnected?: boolean;
  activeOperator?: string;
  activeOperatorId?: string;
  onAlertEventSaved?: (event: CalendarEvent) => void;
  canManagePayments?: boolean;
  canReversePayments?: boolean;
}

export const CuentasCobroList: React.FC<CuentasCobroListProps> = ({
  cuentas,
  ventasExpress = [],
  ordenes = [],
  cotizaciones = [],
  clientes = [],
  productosStock = [],
  config,
  onUpdatePago,
  onUpdateVentaExpress,
  onEliminarVentaExpress,
  onEliminarCuentaCobro,
  onActualizarOT,
  onCrearCuentaCobro,
  onRegistrarPagoConsolidado,
  onNavigateTab,
  usuarios = [],
  calendarEvents = [],
  googleCalendarConnected = false,
  activeOperator,
  activeOperatorId,
  onAlertEventSaved,
  canManagePayments = true,
  canReversePayments = true
}) => {
  const cuentasPendientesAlerts = useMemo(() => evaluateFinanzasCuentasAlerts(cuentas), [cuentas]);
  const [subTab, setSubTab] = useState<'deudores' | 'ordenes' | 'pos' | 'cuentas' | 'saldadas'>('deudores');
  const [searchDeudor, setSearchDeudor] = useState<string>('');
  const [filtroResponsable, setFiltroResponsable] = useState<string>('todos');
  const [filtroSaldadasTipo, setFiltroSaldadasTipo] = useState<'todos' | 'cuenta' | 'pos'>('todos');
  const [searchSaldadas, setSearchSaldadas] = useState<string>('');
  const [showModalNuevaDeuda, setShowModalNuevaDeuda] = useState(false);
  const [showHistorialAbonos, setShowHistorialAbonos] = useState(false);
  const [notifCartera, setNotifCartera] = useState<string | null>(null);

  // Modal Centralizado Unificado de Pagos (Bre-B & Nequi)
  const [itemParaAbono, setItemParaAbono] = useState<ItemDeudaConsolidado | null>(null);
  const [soporteLightbox, setSoporteLightbox] = useState<{
    url?: string | null;
    ref?: string;
    monto?: number;
    metodo?: string;
    fecha?: string;
    titulo: string;
    subtitulo?: string;
  } | null>(null);
  const [cuentaParaEliminar, setCuentaParaEliminar] = useState<CuentaCobro | null>(null);
  const [ventaParaEditar, setVentaParaEditar] = useState<VentaExpress | null>(null);
  const [ventaParaEliminar, setVentaParaEliminar] = useState<VentaExpress | null>(null);
  const [cobroParaEliminar, setCobroParaEliminar] = useState<InfoCobroAEliminar | null>(null);
  const [cobroParaNotificar, setCobroParaNotificar] = useState<{
    titulo: string;
    subtitulo: string;
    clienteNombre: string;
    clienteTelefono: string;
    clienteCorreo?: string;
    whatsappText: string;
    emailSubject: string;
    emailData: Record<string, any>;
    resumenDetalle: Array<{ etiqueta: string; valor: string; destacado?: boolean }>;
    entidadTipo: string;
    entidadId?: string;
    templateKey?: string;
    templateContext?: TemplateRenderContext;
    emailType?: EmailTipo;
    emailBadge?: string;
    emailTitle?: string;
    emailBody?: string;
    emailCtaLabel?: string;
    accentTone?: string;
    trackingUrl?: string;
    saldoPendienteAlerta?: number;
  } | null>(null);

  const resolveCorreoCliente = (nombre?: string, telefono?: string, directo?: string): string => {
    if (directo && directo.includes('@')) return directo.trim();
    const nomNorm = (nombre || '').trim().toLowerCase();
    const telClean = formatWhatsAppPhone(telefono || '');
    const match = clientes.find(
      c =>
        (nomNorm && c.nombre.trim().toLowerCase() === nomNorm) ||
        (telClean && formatWhatsAppPhone(c.telefono || '') === telClean)
    );
    return match?.correo || '';
  };

  // Modal Visualizador Universal de Documentos PDF y Texto
  const [documentoVisualizar, setDocumentoVisualizar] = useState<{
    titulo: string;
    subtitulo: string;
    blobUrl: string | null;
    nombreArchivo: string;
    textoDescriptivo: string;
    telefono?: string;
  } | null>(null);

  const handleAbrirVisorCuenta = async (cuenta: CuentaCobro) => {
    try {
      const blobUrl = await obtenerBlobURLCuentaCobro(cuenta, config);
      const texto = generateCuentaCobroWhatsAppText(cuenta, config);
      setDocumentoVisualizar({
        titulo: `Cuenta de Cobro ${cuenta.numero_cc}`,
        subtitulo: `${cuenta.cliente.nombre} • Saldo: $${cuenta.saldo_pendiente.toLocaleString('es-CO')} COP`,
        blobUrl,
        nombreArchivo: `Cuenta_Cobro_${cuenta.numero_cc}_${cuenta.cliente.nombre.replace(/[^a-zA-Z0-9]/g, '_')}`,
        textoDescriptivo: texto,
        telefono: cuenta.cliente.telefono
      });
    } catch (e) {
      console.error('Error generando vista previa de cuenta de cobro:', e);
      toast.error('No se pudo generar la vista previa del documento.');
    }
  };

  const handleAbrirModalEliminarCobro = (item: ItemDeudaConsolidado) => {
    let cobroId = item.id.replace(/^(ot-|cc-|pos-)/, '');
    let fecha = new Date().toISOString().slice(0, 10);
    let referencia = 'Registro Sistema / Bre-B';
    const otId = item.rawOT?.id || (item.tipo === 'ot' ? item.id.replace(/^ot-/, '') : undefined);

    // Apertura inmediata del modal sin bloqueo de red
    setCobroParaEliminar({
      id: cobroId,
      monto: item.abono,
      referencia,
      fecha,
      concepto: `${item.codigo} • ${item.descripcion}`,
      clienteNombre: item.cliente_nombre,
      otId,
      cuentaId: item.rawCuenta?.id
    });

    if (otId) {
      CloudSyncService.fetchAbonos({ orden_trabajo_id: otId }).then(abonos => {
        if (abonos && abonos.length > 0) {
          const ultimo = abonos[0];
          setCobroParaEliminar(prev => prev ? ({
            ...prev,
            id: ultimo.id || prev.id,
            fecha: (ultimo.fecha_pago || ultimo.created_at || prev.fecha).slice(0, 10),
            referencia: ultimo.referencia_transaccion || prev.referencia
          }) : null);
        }
      }).catch(() => {});
    }
  };

  const handleAbrirModalEliminarCobroOT = (ot: OrdenTrabajo) => {
    let cobroId = ot.id;
    let fecha = ot.fecha_creacion ? ot.fecha_creacion.slice(0, 10) : new Date().toISOString().slice(0, 10);
    let referencia = ot.metodo_pago || 'Bre-B';

    setCobroParaEliminar({
      id: cobroId,
      monto: ot.abono || 0,
      referencia,
      fecha,
      concepto: `${ot.numero_ot} • ${ot.item_nombre}`,
      clienteNombre: ot.cliente_nombre,
      otId: ot.id
    });

    CloudSyncService.fetchAbonos({ orden_trabajo_id: ot.id }).then(abonos => {
      if (abonos && abonos.length > 0) {
        const ultimo = abonos[0];
        setCobroParaEliminar(prev => prev ? ({
          ...prev,
          id: ultimo.id || prev.id,
          fecha: (ultimo.fecha_pago || ultimo.created_at || prev.fecha).slice(0, 10),
          referencia: ultimo.referencia_transaccion || prev.referencia
        }) : null);
      }
    }).catch(() => {});
  };

  const handleAbrirModalEliminarCobroCuenta = (cuenta: CuentaCobro) => {
    const matchingOT = ordenes.find(o => otMatchesCuenta(o, cuenta));
    let cobroId = cuenta.id;
    let fecha = cuenta.fecha_emision || new Date().toISOString().slice(0, 10);
    let referencia = 'Bre-B 0090778625';

    setCobroParaEliminar({
      id: cobroId,
      monto: cuenta.abono,
      referencia,
      fecha,
      concepto: `${cuenta.numero_cc} • ${cuenta.items_resumen}`,
      clienteNombre: cuenta.cliente.nombre,
      otId: matchingOT?.id,
      cuentaId: cuenta.id
    });

    if (matchingOT) {
      CloudSyncService.fetchAbonos({ orden_trabajo_id: matchingOT.id }).then(abonos => {
        if (abonos && abonos.length > 0) {
          const ultimo = abonos[0];
          setCobroParaEliminar(prev => prev ? ({
            ...prev,
            id: ultimo.id || prev.id,
            fecha: (ultimo.fecha_pago || ultimo.created_at || prev.fecha).slice(0, 10),
            referencia: ultimo.referencia_transaccion || prev.referencia
          }) : null);
        }
      }).catch(() => {});
    }
  };

  const handleConfirmarEliminarCobro = async (cobroId: string, otId?: string, monto?: number) => {
    const res = await CloudSyncService.eliminarCobroDuplicado(cobroId, otId, monto);
    if (!res.success) {
      toast.error(res.message || 'Error al eliminar cobro duplicado');
      return;
    }

    // Actualizar estado reactivo en ordenes de trabajo
    if (otId && onActualizarOT && monto) {
      const otActual = ordenes.find(o => o.id === otId || o.numero_ot === otId);
      if (otActual) {
        const nuevoAbono = Math.max(0, (otActual.abono || 0) - monto);
        const totalOT = otActual.precio_cobrado || 0;
        const nuevoSaldo = Math.max(0, totalOT - nuevoAbono);
        onActualizarOT({
          ...otActual,
          abono: nuevoAbono,
          saldo_pendiente: nuevoSaldo,
          estado_pago: nuevoSaldo <= 0
            ? 'Pagado Total'
            : (/fiado|cr[eé]dito/i.test(otActual.estado_pago || '') ? 'Fiado / Crédito' : (nuevoAbono > 0 ? 'Abono Parcial' : 'Pendiente'))
        });
      }
    }

    // Actualizar cuenta si aplica
    if (cobroParaEliminar?.cuentaId && monto) {
      const cActual = cuentas.find(c => c.id === cobroParaEliminar.cuentaId);
      if (cActual) {
        const nuevoAbono = Math.max(0, cActual.abono - monto);
        onUpdatePago(cActual.id, nuevoAbono);
      }
    }

    toast.success('Cobro duplicado eliminado y saldos de la orden recalculados exitosamente.');
    setCobroParaEliminar(null);
  };

  const handleGuardarDeudaManual = (nuevaCC: CuentaCobro) => {
    if (onCrearCuentaCobro) {
      onCrearCuentaCobro(nuevaCC);
    }
    setNotifCartera(`✅ Deuda de ${nuevaCC.cliente.nombre} ($${nuevaCC.saldo_pendiente.toLocaleString('es-CO')}) registrada en cartera.`);
    setTimeout(() => setNotifCartera(null), 5000);
  };

  // Confirmar Abono o Liquidación 100% desde Cobranzas (Punto Central Unificado)
  const handleConfirmarPagoItem = (item: ItemDeudaConsolidado, datos: DatosPagoRegistro) => {
    const deltaAbono = Math.max(0, datos.abono - (item.abono || 0));

    if (onRegistrarPagoConsolidado) {
      onRegistrarPagoConsolidado(item, datos);
    } else {
      // Fallback seguro: registrar en la entidad primaria para evitar inserciones duplicadas
      if (item.rawOT && onActualizarOT) {
        onActualizarOT({
          ...item.rawOT,
          estado_pago: datos.estado_pago,
          abono: datos.abono,
          saldo_pendiente: datos.saldo_pendiente,
          metodo_pago: datos.metodo_pago,
          comprobante_pago: (datos.comprobante_url || datos.comprobante_pago) || undefined,
          referencia_pago: datos.referencia_pago,
          comprobante_url: datos.comprobante_url || undefined,
          estado: item.rawOT.estado
        });
      } else if (item.rawCuenta) {
        onUpdatePago(item.rawCuenta.id, datos.abono);
      } else if (item.rawVenta && onUpdateVentaExpress) {
        onUpdateVentaExpress({
          ...item.rawVenta,
          abono: datos.abono,
          saldo_pendiente: datos.saldo_pendiente,
          estado_pago: datos.estado_pago as any,
          metodo_pago: datos.metodo_pago,
          referencia_pago: datos.referencia_pago,
          comprobante_url: datos.comprobante_url || undefined,
          fecha_prometida_pago: datos.fecha_prometida_pago || item.rawVenta.fecha_prometida_pago
        });
      }
    }

    setItemParaAbono(null);
    setNotifCartera(`✅ Pago de $${deltaAbono > 0 ? deltaAbono.toLocaleString('es-CO') : datos.abono.toLocaleString('es-CO')} COP registrado para ${item.codigo}.`);
    setTimeout(() => setNotifCartera(null), 5000);
  };

  const handleAbrirAbonoCuenta = (cuenta: CuentaCobro) => {
    const matchingOT = ordenes.find(o => otMatchesCuenta(o, cuenta));
    const matchingVenta = ventasExpress.find(v => ventaMatchesCuenta(v, cuenta));
    setItemParaAbono({
      id: `cc-${cuenta.id}`,
      tipo: 'cuenta',
      codigo: matchingOT ? `${cuenta.numero_cc} • ${matchingOT.numero_ot}` : cuenta.numero_cc,
      descripcion: cuenta.items_resumen || (matchingOT ? matchingOT.item_nombre : 'Cuenta de Cobro'),
      total: cuenta.total,
      abono: cuenta.abono,
      saldo: cuenta.saldo_pendiente,
      estado_taller: matchingOT?.estado,
      cliente_nombre: cuenta.cliente?.nombre || 'Cliente',
      cliente_telefono: cuenta.cliente?.telefono,
      rawCuenta: cuenta,
      rawOT: matchingOT,
      rawVenta: matchingVenta
    });
  };

  const handleAbrirAbonoOT = (ot: OrdenTrabajo) => {
    const saldoOT = ot.saldo_pendiente ?? Math.max(0, (ot.precio_cobrado || 0) - (ot.abono || 0));
    const totalOT = ot.precio_cobrado || ((ot.abono || 0) + saldoOT);
    const matchingCC = cuentas.find(c => otMatchesCuenta(ot, c));
    const matchingVenta = ventasExpress.find(v => otMatchesVenta(ot, v));

    setItemParaAbono({
      id: `ot-${ot.id}`,
      tipo: 'ot',
      codigo: ot.numero_ot,
      descripcion: ot.item_nombre,
      total: totalOT,
      abono: ot.abono || 0,
      saldo: saldoOT,
      estado_taller: ot.estado,
      cliente_nombre: ot.cliente_nombre,
      cliente_telefono: ot.cliente_telefono,
      rawOT: ot,
      rawCuenta: matchingCC,
      rawVenta: matchingVenta
    });
  };

  const handleAbrirAbonoVenta = (venta: VentaExpress) => {
    const matchingOT = ordenes.find(o => otMatchesVenta(o, venta));
    const matchingCC = cuentas.find(c => ventaMatchesCuenta(venta, c));
    setItemParaAbono({
      id: `pos-${venta.id}`,
      tipo: 'pos',
      codigo: matchingOT ? `${venta.numero_venta} • ${matchingOT.numero_ot}` : venta.numero_venta,
      descripcion: venta.nombre_producto,
      total: venta.total,
      abono: venta.abono,
      saldo: venta.saldo_pendiente,
      cliente_nombre: venta.cliente_nombre,
      cliente_telefono: venta.cliente_telefono,
      rawVenta: venta,
      rawOT: matchingOT,
      rawCuenta: matchingCC
    });
  };

  // Base de Deudores Consolidada y DEDUPLICADA (Cuentas Formales + Ventas Express + Órdenes de Trabajo)
  const deudoresConsolidados = useMemo((): DeudorConsolidado[] => {
    const map: Record<string, DeudorConsolidado> = {};

    const getOrCreateDeudor = (nombre: string, telefono?: string): DeudorConsolidado => {
      const key = (nombre || 'Cliente').trim().toLowerCase();
      if (!map[key]) {
        map[key] = {
          cliente_nombre: nombre || 'Cliente',
          cliente_telefono: telefono || '',
          total_deuda: 0,
          total_abonos: 0,
          saldo_pendiente: 0,
          items: []
        };
      }
      if (telefono && !map[key].cliente_telefono) {
        map[key].cliente_telefono = telefono;
      }
      return map[key];
    };

    // Rastrear qué IDs ya han sido agrupados en un ítem consolidado para evitar cualquier duplicación
    const matchedCuentaIds = new Set<string>();
    const matchedOTIds = new Set<string>();
    const matchedVentaIds = new Set<string>();

    // 1. Procesar Cuentas de Cobro Formales con saldo pendiente
    cuentas.forEach(c => {
      if (c.saldo_pendiente <= 0) return;
      matchedCuentaIds.add(c.id);

      const d = getOrCreateDeudor(c.cliente?.nombre || 'Cliente', c.cliente?.telefono);
      // Encontrar TODAS las OTs coincidentes para agruparlas y que una segunda OT no sume deuda
      const matchingOTs = ordenes.filter(o => !matchedOTIds.has(o.id) && otMatchesCuenta(o, c));
      matchingOTs.forEach(o => matchedOTIds.add(o.id));
      const primaryOT = matchingOTs[0];

      const matchingVentas = ventasExpress.filter(v => !matchedVentaIds.has(v.id) && ventaMatchesCuenta(v, c));
      matchingVentas.forEach(v => matchedVentaIds.add(v.id));
      const primaryVenta = matchingVentas[0];

      const otCodigos = matchingOTs.map(o => o.numero_ot).join(' / ');
      const codigoConsolidado = otCodigos ? `${c.numero_cc} • ${otCodigos}` : c.numero_cc;

      d.items.push({
        id: `cc-${c.id}`,
        tipo: 'cuenta',
        codigo: codigoConsolidado,
        descripcion: c.items_resumen || (primaryOT ? primaryOT.item_nombre : 'Figura / Pedido 3D'),
        total: c.total,
        abono: c.abono,
        saldo: c.saldo_pendiente,
        estado_taller: primaryOT?.estado,
        rawCuenta: c,
        rawOT: primaryOT,
        rawVenta: primaryVenta,
        cliente_nombre: d.cliente_nombre,
        cliente_telefono: d.cliente_telefono,
        vendedor_responsable: resolveSaleOwnerForCuenta(c, cotizaciones, ordenes, ventasExpress) || undefined
      });
    });

    // 2. Procesar Ventas Express con saldo pendiente (que no estén ya incluidas en una Cuenta)
    ventasExpress.forEach(v => {
      if (isVentaExpressCanceled(v)) return;
      if (v.saldo_pendiente <= 0) return;
      if (matchedVentaIds.has(v.id)) return; // Ya representada en Cuenta de Cobro

      matchedVentaIds.add(v.id);
      const d = getOrCreateDeudor(v.cliente_nombre, v.cliente_telefono);
      const alerta = calcularAlertaCobro(v.fecha_prometida_pago, v.saldo_pendiente);

      // Encontrar TODAS las OTs coincidentes para agruparlas (si se generó una segunda OT, no suma doble)
      const matchingOTs = ordenes.filter(o => !matchedOTIds.has(o.id) && otMatchesVenta(o, v));
      matchingOTs.forEach(o => matchedOTIds.add(o.id));
      const primaryOT = matchingOTs[0];

      const otCodigos = matchingOTs.map(o => o.numero_ot).join(' / ');
      const codigoConsolidado = otCodigos ? `${v.numero_venta} • ${otCodigos}` : v.numero_venta;

      d.items.push({
        id: `pos-${v.id}`,
        tipo: 'pos',
        codigo: codigoConsolidado,
        descripcion: v.nombre_producto,
        total: v.total,
        abono: v.abono,
        saldo: v.saldo_pendiente,
        fecha_limite: v.fecha_prometida_pago,
        alerta_texto: alerta.texto,
        alerta_color: alerta.color,
        alerta_bg: alerta.badgeBg,
        estado_taller: primaryOT?.estado,
        rawVenta: v,
        rawOT: primaryOT,
        cliente_nombre: d.cliente_nombre,
        cliente_telefono: d.cliente_telefono,
        vendedor_responsable: normalizeOwnerName(v.creado_por) || (primaryOT ? resolveSaleOwnerForOT(primaryOT, cotizaciones, ventasExpress) || undefined : undefined)
      });

      if (!d.peor_alerta_texto || alerta.nivel === 'vencido' || alerta.nivel === 'hoy') {
        d.peor_alerta_texto = alerta.texto;
        d.peor_alerta_color = alerta.color;
        d.peor_alerta_bg = alerta.badgeBg;
      }
    });

    // 3. Procesar Órdenes de Trabajo pendientes (SOLO si no fueron ya representadas en Cuenta o Venta)
    ordenes.forEach(o => {
      if (o.estado_pago === 'Pagado Total') return;
      if (matchedOTIds.has(o.id)) return; // Ya representada en Cuenta o Venta POS

      const saldoOT = o.saldo_pendiente !== undefined 
        ? o.saldo_pendiente 
        : Math.max(0, (o.precio_cobrado || 0) - (o.abono || 0));

      if (saldoOT <= 0) return;

      matchedOTIds.add(o.id);
      const d = getOrCreateDeudor(o.cliente_nombre, o.cliente_telefono);
      const totalOT = o.precio_cobrado || ((o.abono || 0) + saldoOT);

      d.items.push({
        id: `ot-${o.id}`,
        tipo: 'ot',
        codigo: o.numero_ot,
        descripcion: o.item_nombre,
        total: totalOT,
        abono: o.abono || 0,
        saldo: saldoOT,
        estado_taller: o.estado,
        rawOT: o,
        cliente_nombre: d.cliente_nombre,
        cliente_telefono: d.cliente_telefono,
        vendedor_responsable: resolveSaleOwnerForOT(o, cotizaciones, ventasExpress) || undefined
      });
    });

    // 4. Filtrar ítems por responsable si aplica y calcular totales acumulados exactos por deudor
    Object.values(map).forEach(d => {
      if (filtroResponsable && filtroResponsable !== 'todos') {
        d.items = d.items.filter(it =>
          matchesOwnerFilter(it.vendedor_responsable, filtroResponsable, activeOperator)
        );
      }
      d.total_deuda = d.items.reduce((sum, it) => sum + it.total, 0);
      d.total_abonos = d.items.reduce((sum, it) => sum + it.abono, 0);
      d.saldo_pendiente = d.items.reduce((sum, it) => sum + it.saldo, 0);
    });

    return Object.values(map)
      .filter(d => d.saldo_pendiente > 0)
      .filter(d => {
        if (!searchDeudor.trim()) return true;
        const q = searchDeudor.toLowerCase();
        return (
          d.cliente_nombre.toLowerCase().includes(q) ||
          d.cliente_telefono.includes(q) ||
          d.items.some(it => 
            it.codigo.toLowerCase().includes(q) || 
            it.descripcion.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => b.saldo_pendiente - a.saldo_pendiente);
  }, [cuentas, ventasExpress, ordenes, cotizaciones, searchDeudor, filtroResponsable, activeOperator]);

  // Lista de Órdenes de Trabajo con saldo pendiente
  const ordenesPendientes = useMemo(() => {
    return ordenes.filter(o => {
      if (o.estado_pago === 'Pagado Total') return false;
      const saldo = o.saldo_pendiente !== undefined 
        ? o.saldo_pendiente 
        : Math.max(0, (o.precio_cobrado || 0) - (o.abono || 0));
      return saldo > 0;
    }).sort((a, b) => {
      const saldoA = a.saldo_pendiente ?? Math.max(0, (a.precio_cobrado || 0) - (a.abono || 0));
      const saldoB = b.saldo_pendiente ?? Math.max(0, (b.precio_cobrado || 0) - (b.abono || 0));
      return saldoB - saldoA;
    });
  }, [ordenes]);

  // Métricas Totales (Separando estrictamente Pendientes vs Ya Saldadas al 100%)
  const totalCarteraGlobal = deudoresConsolidados.reduce((sum, d) => sum + d.saldo_pendiente, 0);
  const totalDeudoresCount = deudoresConsolidados.length;
  const ventasExpressPendientes = ventasExpress.filter(v => !isVentaExpressCanceled(v) && (Number(v.saldo_pendiente) || 0) > 0);
  const cuentasFormalesPendientes = cuentas.filter(
    c => (Number(c.saldo_pendiente) || 0) > 0 && c.estado_pago !== 'Pagado Total'
  );
  const cuentasFormalesSaldadas = useMemo(
    () =>
      cuentas
        .filter(c => (Number(c.saldo_pendiente) || 0) <= 0 || c.estado_pago === 'Pagado Total')
        .sort((a, b) => (b.fecha_emision || '').localeCompare(a.fecha_emision || '')),
    [cuentas]
  );
  const ventasExpressSaldadas = useMemo(
    () =>
      ventasExpress
        .filter(
          v =>
            !isVentaExpressCanceled(v) &&
            (Number(v.total) || 0) > 0 &&
            ((Number(v.saldo_pendiente) || 0) <= 0 || v.estado_pago === 'Pagado Total')
        )
        .sort((a, b) => (b.fecha_venta || '').localeCompare(a.fecha_venta || '')),
    [ventasExpress]
  );
  const totalSaldadasCount = cuentasFormalesSaldadas.length + ventasExpressSaldadas.length;

  // Enviar estado de cuenta consolidado por WhatsApp y Correo a un deudor
  const handleEnviarEstadoCuenta = (deudor: DeudorConsolidado) => {
    const conceptos: string[] = [];

    deudor.items.forEach(it => {
      conceptos.push(`• ${it.codigo}: ${it.descripcion} — Saldo: $${it.saldo.toLocaleString('es-CO')} COP ${it.estado_taller ? `[${it.estado_taller}]` : ''}`);
    });

    const mensajeFallback = 
`👋 Hola *${deudor.cliente_nombre}*, un saludo desde *WJGEEKS 3D* 🚀

Te compartimos el resumen oficial de tu saldo pendiente con nuestro taller:

📋 *Detalle de Pedidos / Figuras:*
${conceptos.join('\n')}

━━━━━━━━━━━━━━━━━━━━
💵 *TOTAL PENDIENTE:* *$${deudor.saldo_pendiente.toLocaleString('es-CO')} COP*
━━━━━━━━━━━━━━━━━━━━

📲 *Medios Oficiales de Pago:*
• *Bre-B (Llave única):* ${config.bre_b || '0090778625'}
• *Nequi Taller:* ${config.nequi || '3217273025'} (${config.titular_cuenta || 'Juan / Germán'})

Agradecemos nos compartas el soporte una vez realizado el abono para actualizar tu saldo de inmediato. ¡Muchas gracias por tu apoyo a nuestro arte! ✨🎨`;

    const ctxDeudor = buildContextFromDeudor(deudor, config);
    const tplCobro = getTemplateByKey('recordatorio_cobro');
    const rendered = tplCobro ? renderPlantilla(tplCobro, ctxDeudor) : null;
    const whatsappText = rendered?.whatsappText || mensajeFallback;

    setCobroParaNotificar({
      titulo: `Estado de Cuenta • ${deudor.cliente_nombre}`,
      subtitulo: `Cobranza consolidada (${deudor.items.length} ítem(s) pendientes)`,
      clienteNombre: deudor.cliente_nombre,
      clienteTelefono: deudor.cliente_telefono,
      clienteCorreo: resolveCorreoCliente(deudor.cliente_nombre, deudor.cliente_telefono),
      whatsappText,
      emailSubject: rendered?.emailSubject || `💳 Estado de Cuenta Consolidado — WJGEEKS 3D ($${deudor.saldo_pendiente.toLocaleString('es-CO')} COP)`,
      emailType: rendered?.emailType || 'cuenta_cobro',
      emailBadge: rendered?.emailBadge,
      emailTitle: rendered?.emailTitle,
      emailBody: rendered?.emailBody,
      emailCtaLabel: rendered?.emailCtaLabel,
      accentTone: rendered?.accentTone,
      trackingUrl: rendered?.trackingUrl,
      templateKey: 'recordatorio_cobro',
      templateContext: ctxDeudor,
      saldoPendienteAlerta: deudor.saldo_pendiente,
      emailData: {
        ...(rendered?.emailData || {}),
        numero_doc: `CARTERA-${deudor.items.length}`,
        total: deudor.total_deuda,
        abono: deudor.total_abonos,
        saldo_pendiente: deudor.saldo_pendiente,
        mensaje_personalizado: whatsappText
      },
      resumenDetalle: [
        { etiqueta: 'Cliente', valor: deudor.cliente_nombre },
        { etiqueta: 'Total Facturado', valor: `$${deudor.total_deuda.toLocaleString('es-CO')} COP` },
        { etiqueta: 'Total Abonado', valor: `$${deudor.total_abonos.toLocaleString('es-CO')} COP` },
        { etiqueta: 'Saldo Pendiente', valor: `$${deudor.saldo_pendiente.toLocaleString('es-CO')} COP`, destacado: true }
      ],
      entidadTipo: 'deudor_consolidado',
      entidadId: deudor.cliente_telefono || deudor.cliente_nombre
    });
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '70px' }}>
      {/* Encabezado */}
      <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 className="section-title">
            <Users size={22} color="var(--brand-cyan)" />
            Central de Cartera & Base de Deudores
          </h2>
          <p className="section-subtitle">
            Monitoreo en vivo de quién nos debe dinero, historial de abonos y recordatorios de cobro por WhatsApp.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Botón para Ver Histórico de Modificaciones de Pagos */}
          <WjgButton
            variant="secondary"
            leftIcon={<History size={16} />}
            onClick={() => setShowHistorialAbonos(true)}
            style={{ fontSize: '0.86rem', padding: '8px 14px' }}
          >
            Histórico de Cambios
          </WjgButton>

          {/* Botón para Registrar Deuda Manual */}
          <WjgButton
            id="btn-abrir-deuda-manual"
            variant="save"
            leftIcon={<Plus size={18} />}
            onClick={() => setShowModalNuevaDeuda(true)}
            style={{ fontSize: '0.88rem', padding: '8px 16px' }}
          >
            Registrar Deuda Manual
          </WjgButton>

          {/* Métricas destacadas */}
          <div className="metrics-header-grid" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ 
              background: 'rgba(245, 158, 11, 0.12)', 
              border: '1px solid var(--wjg-tone-warning-border)', 
              color: 'var(--wjg-tone-warning-text)', 
              padding: '6px 14px', 
              borderRadius: '9999px',
              fontSize: '0.85rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <TrendingUp size={16} />
              <span>Total en la Calle: ${totalCarteraGlobal.toLocaleString('es-CO')} COP</span>
            </div>

            <div style={{ 
              background: 'rgba(56, 189, 248, 0.12)', 
              border: '1px solid rgba(56, 189, 248, 0.35)', 
              color: 'var(--brand-cyan)', 
              padding: '6px 14px', 
              borderRadius: '9999px',
              fontSize: '0.85rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Users size={16} />
              <span>{totalDeudoresCount} Deudores Activos</span>
            </div>
          </div>
        </div>
      </div>

      {/* Notificación flotante de cartera */}
      {notifCartera && (
        <WjgAlertBanner tone="success" icon={<CheckCircle size={18} />} style={{ marginBottom: '20px' }}>
          {notifCartera}
        </WjgAlertBanner>
      )}

      <ModuleAlertBar
        moduloLabel="Cuentas de Cobro pendientes / vencidas"
        candidates={cuentasPendientesAlerts}
        existingEvents={calendarEvents}
        usuarios={usuarios}
        config={config}
        googleConnected={googleCalendarConnected}
        activeOperator={activeOperator}
        activeOperatorId={activeOperatorId}
        onAlertEventSaved={onAlertEventSaved}
      />

      {/* Selector de Pestañas Internas en Cuadrícula Ordenada */}
      <div className="subtabs-grid-mobile" style={{ marginBottom: '20px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
        <WjgButton
          type="button"
          variant={subTab === 'deudores' ? 'primary' : 'secondary'}
          leftIcon={<Users size={16} />}
          onClick={() => setSubTab('deudores')}
          style={{ fontWeight: 800 }}
        >
          👥 Base de Deudores ({totalDeudoresCount})
        </WjgButton>

        <WjgButton
          type="button"
          variant={subTab === 'ordenes' ? 'primary' : 'secondary'}
          leftIcon={<Wrench size={16} />}
          onClick={() => setSubTab('ordenes')}
          style={{ fontWeight: 700 }}
        >
          🛠️ Órdenes de Trabajo ({ordenesPendientes.length} pendientes)
        </WjgButton>

        <WjgButton
          type="button"
          variant={subTab === 'pos' ? 'primary' : 'secondary'}
          leftIcon={<Camera size={16} />}
          onClick={() => setSubTab('pos')}
          style={{ fontWeight: 700 }}
        >
          ⚡ Ventas POS Express ({ventasExpressPendientes.length} pendientes)
        </WjgButton>

        <WjgButton
          type="button"
          variant={subTab === 'cuentas' ? 'primary' : 'secondary'}
          leftIcon={<Receipt size={16} />}
          onClick={() => setSubTab('cuentas')}
          style={{ fontWeight: 700 }}
        >
          📄 Cuentas Pendientes ({cuentasFormalesPendientes.length})
        </WjgButton>

        <WjgButton
          type="button"
          variant={subTab === 'saldadas' ? 'primary' : 'secondary'}
          leftIcon={<CheckCircle size={16} />}
          onClick={() => setSubTab('saldadas')}
          style={{
            fontWeight: 700,
            borderColor: subTab === 'saldadas' ? undefined : 'var(--wjg-tone-success-border)',
            color: subTab === 'saldadas' ? undefined : 'var(--wjg-tone-success-text)',
          }}
        >
          ✅ Ya Saldadas ({totalSaldadasCount})
        </WjgButton>
      </div>

      {/* PESTAÑA 1: BASE DE DEUDORES CONSOLIDADA */}
      {subTab === 'deudores' && (
        <div>
          {/* Buscador de Deudores y Filtro por Responsable */}
          <div className="glass-card" style={{ margin: '0 0 16px 0', padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', alignItems: 'center' }}>
            <WjgSearchInput
              placeholder="Buscar deudor por nombre o número de WhatsApp..."
              value={searchDeudor}
              onChange={setSearchDeudor}
              compact
            />
            <WjgSelect
              compact
              value={filtroResponsable}
              onChange={setFiltroResponsable}
              options={getOwnerFilterOptions(usuarios, activeOperator)}
            />
          </div>

          {deudoresConsolidados.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text-muted)' }}>
              <CheckCircle size={48} color="var(--wjg-tone-success-text)" style={{ marginBottom: '12px', opacity: 0.85 }} />
              <h3 style={{ color: 'var(--text-main)', fontSize: '1.2rem', fontWeight: 800, margin: '0 0 6px 0' }}>
                ¡Excelente! No hay deudores pendientes
              </h3>
              <p style={{ fontSize: '0.85rem', maxWidth: '400px', margin: '0 auto' }}>
                Todas las figuras y cuentas registradas se encuentran pagadas al 100% o no coinciden con la búsqueda.
              </p>
            </div>
          ) : (
            <div className="cards-grid-mobile">
              {deudoresConsolidados.map((deudor, idx) => {
                const abonadoDeudor = Math.max(0, deudor.total_deuda - deudor.saldo_pendiente);
                const payAlert = resolvePaymentAlert({
                  total: deudor.total_deuda,
                  abono: abonadoDeudor,
                  saldoPendiente: deudor.saldo_pendiente,
                  vencido: /vencid|hoy/i.test(deudor.peor_alerta_texto || ''),
                });
                return (
                <div key={idx} className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')} style={{ margin: 0, padding: '20px', position: 'relative' }}>
                  {/* Encabezado del Deudor */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
                        {deudor.cliente_nombre}
                      </h4>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Phone size={13} />
                        <span>{deudor.cliente_telefono || 'Sin teléfono'}</span>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--wjg-tone-warning-text)' }}>
                        ${deudor.saldo_pendiente.toLocaleString('es-CO')}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Total Pedidos: ${deudor.total_deuda.toLocaleString('es-CO')}
                      </div>
                    </div>
                  </div>

                  {/* Badge de alerta de cobro */}
                  {deudor.peor_alerta_texto && (
                    <div style={{ marginBottom: '10px' }}>
                      <span style={{ 
                        fontSize: '0.74rem', 
                        fontWeight: 800, 
                        background: deudor.peor_alerta_bg || 'var(--wjg-tone-danger-bg)', 
                        color: deudor.peor_alerta_color || 'var(--wjg-tone-danger-text)',
                        padding: '3px 10px',
                        borderRadius: '6px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <Clock size={12} />
                        <span>{deudor.peor_alerta_texto}</span>
                      </span>
                    </div>
                  )}

                  <div style={{ marginBottom: '12px' }}>
                    <WjgProgressBar percent={payAlert.percent ?? 0} label="Recaudado" size="sm" />
                  </div>

                  {/* Lista de Conceptos Pendientes Consolidados (Sin Duplicados) */}
                  <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '10px', padding: '10px 12px', marginBottom: '14px', fontSize: '0.78rem' }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                      <span>PEDIDOS / FIGURAS PENDIENTES ({deudor.items.length}):</span>
                      <span>TOTAL: ${deudor.saldo_pendiente.toLocaleString('es-CO')} COP</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {deudor.items.map(item => (
                        <div 
                          key={item.id} 
                          style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            alignItems: 'center', 
                            padding: '6px 0', 
                            borderBottom: '1px solid var(--border-subtle)',
                            gap: '10px',
                            flexWrap: 'wrap'
                          }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: '180px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontSize: '0.85rem' }}>
                                {item.tipo === 'pos' ? '⚡' : item.tipo === 'cuenta' ? '📄' : '🛠️'}
                              </span>
                              <span style={{ color: 'var(--text-main)', fontWeight: 700 }}>
                                {item.codigo}: {item.descripcion}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px', flexWrap: 'wrap' }}>
                              {(item.rawVenta?.es_fiado || item.rawVenta?.estado_pago === 'Fiado / Crédito' || item.rawOT?.estado_pago === 'Fiado / Crédito') && item.saldo > 0 && (
                                <span style={{ padding: '1px 6px', borderRadius: '5px', background: 'rgba(168, 85, 247, 0.2)', color: '#d8b4fe', border: '1px solid rgba(168, 85, 247, 0.4)', fontWeight: 800 }}>
                                  🤝 Fiado / Crédito{item.rawVenta?.fecha_prometida_pago ? ` • Paga: ${item.rawVenta.fecha_prometida_pago}` : ''}
                                </span>
                              )}
                              {item.rawVenta?.estado_entrega === 'parcial' && (
                                <span style={{ color: 'var(--wjg-tone-warning-text)', fontWeight: 700 }}>
                                  📦 Entrega parcial ({item.rawVenta.cantidad_entregada_total || 0}/{(item.rawVenta.cantidad_entregada_total || 0) + (item.rawVenta.cantidad_pendiente_total || 0)})
                                </span>
                              )}
                              {item.estado_taller && (
                                <span style={{ color: 'var(--brand-cyan)' }}>
                                  Taller: <strong>{item.estado_taller}</strong>
                                </span>
                              )}
                              <span>Total: ${item.total.toLocaleString('es-CO')}</span>
                              <span style={{ color: 'var(--wjg-tone-success-text)' }}>Abonado: ${item.abono.toLocaleString('es-CO')}</span>
                              {(() => {
                                const refItem = item.rawOT?.referencia_pago || item.rawCuenta?.referencia_pago || item.rawVenta?.referencia_pago;
                                const proofItem = item.rawOT?.comprobante_url || item.rawOT?.comprobante_pago || item.rawCuenta?.comprobante_url || item.rawVenta?.comprobante_url;
                                return (
                                  <>
                                    {refItem && (
                                      <span style={{ color: '#7dd3fc', fontWeight: 700 }}>Ref: {refItem}</span>
                                    )}
                                    {isImageProofRef(proofItem) && (
                                      <button
                                        type="button"
                                        onClick={() => setSoporteLightbox({
                                          url: proofItem,
                                          ref: refItem,
                                          monto: item.abono,
                                          metodo: item.rawOT?.metodo_pago || item.rawCuenta?.metodo_pago || item.rawVenta?.metodo_pago,
                                          titulo: `Soporte de Pago • ${item.codigo}`,
                                          subtitulo: item.cliente_nombre,
                                        })}
                                        style={{
                                          background: 'rgba(14, 165, 233, 0.14)',
                                          border: '1px solid rgba(56, 189, 248, 0.35)',
                                          borderRadius: '6px',
                                          color: 'var(--brand-cyan)',
                                          padding: '1px 7px',
                                          fontSize: '0.68rem',
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        📎 Ver soporte
                                      </button>
                                    )}
                                  </>
                                );
                              })()}
                              <OwnerBadgeSelector
                                owner={item.vendedor_responsable}
                                prefix="Resp"
                                readOnly
                                compact
                              />
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 800, color: 'var(--wjg-tone-warning-text)', fontSize: '0.92rem' }}>
                              ${item.saldo.toLocaleString('es-CO')}
                            </span>
                            {canManagePayments && (
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setItemParaAbono(item)}
                                style={{
                                  padding: '3px 10px',
                                  fontSize: '0.72rem',
                                  background: 'var(--wjg-tone-cyan-bg)',
                                  borderColor: 'var(--wjg-tone-cyan-border)',
                                  color: 'var(--wjg-tone-cyan-text)',
                                  fontWeight: 800
                                }}
                                title={`Registrar pago o abono para ${item.codigo}`}
                              >
                                + Abono
                              </WjgButton>
                            )}
                            {item.abono > 0 && (
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                leftIcon={<Trash2 size={11} />}
                                onClick={() => handleAbrirModalEliminarCobro(item)}
                                style={{
                                  padding: '3px 8px',
                                  fontSize: '0.70rem',
                                  background: 'var(--wjg-tone-danger-bg)',
                                  borderColor: 'var(--wjg-tone-danger-border)',
                                  color: 'var(--wjg-tone-danger-text)',
                                  fontWeight: 700
                                }}
                                title="Eliminar cobro o abono duplicado"
                              >
                                Eliminar duplicado
                              </WjgButton>
                            )}
                            {item.rawVenta && onEliminarVentaExpress && (
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                leftIcon={<Trash2 size={11} />}
                                onClick={() => setVentaParaEliminar(item.rawVenta!)}
                                style={{ padding: '3px 6px', fontSize: '0.68rem', color: 'var(--wjg-tone-danger-text)' }}
                                title="Eliminar venta POS"
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Acciones Rápidas */}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <WjgButton
                      type="button"
                      variant="whatsapp"
                      size="sm"
                      fullWidth
                      leftIcon={<Send size={14} />}
                      onClick={() => handleEnviarEstadoCuenta(deudor)}
                      style={{ fontWeight: 700 }}
                    >
                      Cobrar por WhatsApp
                    </WjgButton>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA: ÓRDENES DE TRABAJO (OT) PENDIENTES DE PAGO */}
      {subTab === 'ordenes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Métricas y resumen de OTs pendientes */}
          <div className="glass-card" style={{ margin: 0, padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wrench size={18} color="var(--brand-cyan)" />
                <span>Órdenes de Trabajo con Saldo Pendiente</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                Órdenes de fabricación generadas desde cotizaciones aprobadas, pedidos de taller o ventas express pendientes de pago.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <div style={{ 
                background: 'var(--wjg-tone-danger-bg)', 
                border: '1px solid var(--wjg-tone-danger-border)', 
                color: 'var(--wjg-tone-danger-text)', 
                padding: '6px 14px', 
                borderRadius: '8px', 
                fontSize: '0.88rem', 
                fontWeight: 800 
              }}>
                Total en OTs: ${ordenesPendientes.reduce((sum, o) => sum + (o.saldo_pendiente ?? Math.max(0, (o.precio_cobrado || 0) - (o.abono || 0))), 0).toLocaleString('es-CO')} COP
              </div>
            </div>
          </div>

          {ordenesPendientes.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              <CheckCircle size={36} color="var(--wjg-tone-success-text)" style={{ marginBottom: '10px', opacity: 0.8 }} />
              <h4 style={{ color: 'var(--text-main)', fontSize: '1.1rem', margin: '0 0 6px 0' }}>
                ¡Excelente! No hay órdenes de trabajo pendientes de pago
              </h4>
              <p style={{ fontSize: '0.82rem' }}>
                Todas las órdenes de trabajo tienen su pago cancelado al 100%.
              </p>
            </div>
          ) : (
            ordenesPendientes.map(ot => {
              const saldoOT = ot.saldo_pendiente ?? Math.max(0, (ot.precio_cobrado || 0) - (ot.abono || 0));
              const totalOT = ot.precio_cobrado || ((ot.abono || 0) + saldoOT);
              const payAlert = resolvePaymentAlert({
                total: totalOT,
                abono: ot.abono || 0,
                saldoPendiente: saldoOT,
                estadoPago: ot.estado_pago,
              });

              return (
                <div key={ot.id} className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')} style={{ margin: 0, padding: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--brand-cyan)' }}>
                          {ot.numero_ot}
                        </span>
                        <span className={`status-pill status-${(ot.estado || 'encola').toLowerCase().replace(/\s+/g, '')}`}>
                          {ot.estado}
                        </span>
                        <span style={{ 
                          fontSize: '0.72rem', 
                          fontWeight: 800, 
                          padding: '2px 8px', 
                          borderRadius: '6px', 
                          background: ot.estado_pago === 'Abono Parcial' ? 'var(--wjg-tone-warning-bg)' : 'var(--wjg-tone-danger-bg)', 
                          color: ot.estado_pago === 'Abono Parcial' ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-danger-text)',
                          border: `1px solid ${ot.estado_pago === 'Abono Parcial' ? 'var(--wjg-tone-warning-border)' : 'var(--wjg-tone-danger-border)'}`
                        }}>
                          {ot.estado_pago || 'Pendiente'}
                        </span>
                        {ot.cotizacion_numero && (
                          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                            • Cot: {ot.cotizacion_numero}
                          </span>
                        )}
                        {ot.pos_venta_id && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.12)', color: 'var(--brand-cyan)', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                            ⚡ POS
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '6px' }}>
                        🧩 {ot.item_nombre} {ot.cantidad > 1 ? `(x${ot.cantidad})` : ''}
                      </div>

                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span>👤 {ot.cliente_nombre}</span>
                        {ot.cliente_telefono && (
                          <>
                            <span>•</span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Phone size={12} />
                              {ot.cliente_telefono}
                            </span>
                          </>
                        )}
                        {ot.operador_asignado && (
                          <>
                            <span>•</span>
                            <span>Op: {ot.operador_asignado}</span>
                          </>
                        )}
                        {ot.referencia_pago && (
                          <>
                            <span>•</span>
                            <span style={{ color: '#7dd3fc', fontWeight: 700 }}>Ref: {ot.referencia_pago}</span>
                          </>
                        )}
                        {isImageProofRef(ot.comprobante_url || ot.comprobante_pago) && (
                          <button
                            type="button"
                            onClick={() => setSoporteLightbox({
                              url: ot.comprobante_url || ot.comprobante_pago,
                              ref: ot.referencia_pago,
                              monto: ot.abono,
                              metodo: ot.metodo_pago,
                              titulo: `Soporte • ${ot.numero_ot}`,
                              subtitulo: ot.cliente_nombre,
                            })}
                            style={{
                              background: 'rgba(14, 165, 233, 0.14)',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              borderRadius: '6px',
                              color: 'var(--brand-cyan)',
                              padding: '1px 7px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            📎 Ver soporte
                          </button>
                        )}
                        <OwnerBadgeSelector
                          owner={resolveSaleOwnerForOT(ot, cotizaciones, ventasExpress)}
                          prefix="Resp"
                          readOnly
                          compact
                        />
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--wjg-tone-danger-text)' }}>
                        Pendiente: ${saldoOT.toLocaleString('es-CO')}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        Total: ${totalOT.toLocaleString('es-CO')} | Abono: ${(ot.abono || 0).toLocaleString('es-CO')}
                      </div>
                    </div>
                  </div>

                  {/* Barra de Pago 0% -> 100% */}
                  <div style={{ marginBottom: '12px' }}>
                    <WjgProgressBar percent={payAlert.percent ?? 0} label="Avance de Pago" size="sm" />
                  </div>

                  {/* Acciones Rápidas */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
                    <WjgButton
                      type="button"
                      variant="whatsapp"
                      size="sm"
                      leftIcon={<Send size={14} />}
                      onClick={() => {
                        const ctxOt = buildContextFromOT(ot, config);
                        const tplRec = getTemplateByKey('recordatorio_cobro');
                        const rendered = tplRec ? renderPlantilla(tplRec, ctxOt) : null;
                        setCobroParaNotificar({
                          titulo: `Cobro OT ${ot.numero_ot}`,
                          subtitulo: `${ot.item_nombre} • ${ot.cliente_nombre}`,
                          clienteNombre: ot.cliente_nombre,
                          clienteTelefono: ot.cliente_telefono || '',
                          clienteCorreo: resolveCorreoCliente(ot.cliente_nombre, ot.cliente_telefono),
                          whatsappText: rendered?.whatsappText || generarTextoCobroOT(ot, config),
                          emailSubject: rendered?.emailSubject || `💳 Saldo Pendiente ${ot.numero_ot} — WJGEEKS 3D`,
                          emailType: rendered?.emailType || 'cuenta_cobro',
                          emailBadge: rendered?.emailBadge,
                          emailTitle: rendered?.emailTitle,
                          emailBody: rendered?.emailBody,
                          emailCtaLabel: rendered?.emailCtaLabel,
                          accentTone: rendered?.accentTone,
                          trackingUrl: rendered?.trackingUrl,
                          templateKey: 'recordatorio_cobro',
                          templateContext: ctxOt,
                          saldoPendienteAlerta: saldoOT,
                          emailData: {
                            ...(rendered?.emailData || {}),
                            numero_doc: ot.numero_ot,
                            item_nombre: ot.item_nombre,
                            total: totalOT,
                            abono: ot.abono || 0,
                            saldo_pendiente: saldoOT
                          },
                          resumenDetalle: [
                            { etiqueta: 'Orden', valor: ot.numero_ot },
                            { etiqueta: 'Total', valor: `$${totalOT.toLocaleString('es-CO')} COP` },
                            { etiqueta: 'Abonado', valor: `$${(ot.abono || 0).toLocaleString('es-CO')} COP` },
                            { etiqueta: 'Saldo Pendiente', valor: `$${saldoOT.toLocaleString('es-CO')} COP`, destacado: true }
                          ],
                          entidadTipo: 'orden_trabajo',
                          entidadId: ot.id
                        });
                      }}
                      style={{ fontWeight: 700 }}
                    >
                      Cobrar / Notificar
                    </WjgButton>

                    {canManagePayments && onActualizarOT && (
                      <WjgButton
                        type="button"
                        variant="primary"
                        size="sm"
                        leftIcon={<DollarSign size={14} />}
                        style={{ marginLeft: 'auto', fontWeight: 800 }}
                        onClick={() => handleAbrirAbonoOT(ot)}
                      >
                        Registrar Abono
                      </WjgButton>
                    )}

                    {(ot.abono && ot.abono > 0) && (
                      <WjgButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        leftIcon={<Trash2 size={13} />}
                        style={{
                          color: 'var(--wjg-tone-danger-text)',
                          borderColor: 'var(--wjg-tone-danger-border)',
                          fontWeight: 700
                        }}
                        onClick={() => handleAbrirModalEliminarCobroOT(ot)}
                        title="Eliminar cobro o abono duplicado"
                      >
                        Eliminar duplicado
                      </WjgButton>
                    )}

                    {onNavigateTab && (
                      <WjgButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        leftIcon={<Wrench size={14} />}
                        onClick={() => onNavigateTab('workflow')}
                        title="Ver esta orden en el taller de producción"
                      >
                        Ver en Taller
                      </WjgButton>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* PESTAÑA 2: VENTAS EXPRESS (POS) */}
      {subTab === 'pos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {ventasExpress.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              <Camera size={36} style={{ marginBottom: '10px', opacity: 0.5 }} />
              <p>No hay ventas express registradas todavía.</p>
              <p style={{ fontSize: '0.8rem' }}>Usa la pestaña POS Express para registrar ventas con foto al instante.</p>
            </div>
          ) : (
            ventasExpress.map(v => {
              const alerta = calcularAlertaCobro(v.fecha_prometida_pago, v.saldo_pendiente);
              const esPagado = v.saldo_pendiente <= 0;
              const payAlert = resolvePaymentAlert({
                total: v.total,
                abono: v.abono,
                saldoPendiente: v.saldo_pendiente,
                estadoPago: v.estado_pago,
                vencido: alerta.nivel === 'vencido' || alerta.nivel === 'hoy',
                porVencer: alerta.nivel === 'proximo',
              });

              return (
                <div key={v.id} className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')} style={{ margin: 0, padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {v.foto_url && (
                      <img src={v.foto_url} alt={v.nombre_producto} style={{ width: '50px', height: '50px', borderRadius: '8px', objectFit: 'cover' }} />
                    )}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, color: 'var(--brand-cyan)' }}>{v.numero_venta}</span>
                        {(v.es_fiado || v.estado_pago === 'Fiado / Crédito') && !esPagado && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '1px 6px', borderRadius: '4px', background: 'rgba(168, 85, 247, 0.2)', color: '#d8b4fe', border: '1px solid rgba(168, 85, 247, 0.4)' }}>
                            🤝 FIADO / CRÉDITO{v.fecha_prometida_pago ? ` • Paga: ${v.fecha_prometida_pago}` : ''}
                          </span>
                        )}
                        {v.estado_entrega === 'parcial' && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '1px 6px', borderRadius: '4px', background: 'var(--wjg-tone-warning-bg)', color: 'var(--wjg-tone-warning-text)', border: '1px solid var(--wjg-tone-warning-border)' }}>
                            📦 Entrega Parcial ({v.cantidad_entregada_total || 0}/{(v.cantidad_entregada_total || 0) + (v.cantidad_pendiente_total || 0)})
                          </span>
                        )}
                        {(v.ot_numeros?.length || v.ot_numero) && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '1px 6px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--brand-cyan)', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                            🛠️ {v.ot_numeros?.length ? v.ot_numeros.join(' · ') : v.ot_numero}
                          </span>
                        )}
                        {v.estado_diseno && (
                          <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: v.estado_diseno === 'requiere_nuevo' ? 'var(--wjg-tone-warning-bg)' : 'var(--wjg-tone-success-bg)', color: v.estado_diseno === 'requiere_nuevo' ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-success-text)' }}>
                            {v.estado_diseno === 'requiere_nuevo' ? '🎨 Req. Diseño' : '🟢 Diseño Listo'}
                          </span>
                        )}
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '2px 8px', borderRadius: '6px', background: alerta.badgeBg, color: alerta.color }}>
                          {alerta.texto}
                        </span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)', marginTop: '2px' }}>
                        {v.nombre_producto} • 👤 {v.cliente_nombre}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span>Fecha: {v.fecha_venta} | WhatsApp: {v.cliente_telefono}</span>
                        {v.referencia_pago && (
                          <span style={{ color: '#7dd3fc', fontWeight: 700 }}>Ref: {v.referencia_pago}</span>
                        )}
                        {isImageProofRef(v.comprobante_url) && (
                          <button
                            type="button"
                            onClick={() => setSoporteLightbox({
                              url: v.comprobante_url,
                              ref: v.referencia_pago,
                              monto: v.abono,
                              metodo: v.metodo_pago,
                              fecha: v.fecha_venta,
                              titulo: `Soporte POS • ${v.numero_venta}`,
                              subtitulo: v.cliente_nombre,
                            })}
                            style={{
                              background: 'rgba(14, 165, 233, 0.14)',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              borderRadius: '6px',
                              color: 'var(--brand-cyan)',
                              padding: '1px 7px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            📎 Ver soporte
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{ textAlign: 'right', minWidth: '140px' }}>
                      <div style={{ fontSize: '1.1rem', fontWeight: 800, color: esPagado ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-warning-text)' }}>
                        {esPagado ? 'PAGADO ✓' : `Debe: $${v.saldo_pendiente.toLocaleString('es-CO')}`}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                        Total: ${v.total.toLocaleString('es-CO')} | Abono: ${v.abono.toLocaleString('es-CO')}
                      </div>
                      <WjgProgressBar percent={payAlert.percent ?? 0} size="sm" showPercent={true} />
                    </div>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <WjgButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        leftIcon={<Edit3 size={14} color="var(--brand-cyan)" />}
                        onClick={() => setVentaParaEditar(v)}
                        title="Editar venta POS"
                        style={{ padding: '4px 8px' }}
                      />

                      {canManagePayments && (onUpdateVentaExpress || onRegistrarPagoConsolidado) && (
                        <WjgButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          leftIcon={<DollarSign size={14} color="var(--wjg-tone-success-text)" />}
                          onClick={() => handleAbrirAbonoVenta(v)}
                        >
                          {esPagado ? 'Pago / Soporte' : 'Abonar'}
                        </WjgButton>
                      )}

                      <WjgButton
                        type="button"
                        variant="whatsapp"
                        size="sm"
                        leftIcon={<Send size={14} />}
                        onClick={() => {
                          const ctxPos = buildContextFromVentaPOS(v, config);
                          const tplRec = getTemplateByKey('recordatorio_cobro');
                          const rendered = tplRec ? renderPlantilla(tplRec, ctxPos) : null;
                          setCobroParaNotificar({
                            titulo: `Cobro POS ${v.numero_venta}`,
                            subtitulo: `${v.nombre_producto} • ${v.cliente_nombre}`,
                            clienteNombre: v.cliente_nombre,
                            clienteTelefono: v.cliente_telefono,
                            clienteCorreo: resolveCorreoCliente(v.cliente_nombre, v.cliente_telefono, v.cliente_correo),
                            whatsappText: rendered?.whatsappText || generarTextoRecordatorioCobro(v, config),
                            emailSubject: rendered?.emailSubject || `💳 Recordatorio de Pago ${v.numero_venta} — WJGEEKS 3D`,
                            emailType: rendered?.emailType || 'cuenta_cobro',
                            emailBadge: rendered?.emailBadge,
                            emailTitle: rendered?.emailTitle,
                            emailBody: rendered?.emailBody,
                            emailCtaLabel: rendered?.emailCtaLabel,
                            accentTone: rendered?.accentTone,
                            trackingUrl: rendered?.trackingUrl,
                            templateKey: 'recordatorio_cobro',
                            templateContext: ctxPos,
                            saldoPendienteAlerta: v.saldo_pendiente,
                            emailData: {
                              ...(rendered?.emailData || {}),
                              numero_doc: v.numero_venta,
                              item_nombre: v.nombre_producto,
                              total: v.total,
                              abono: v.abono,
                              saldo_pendiente: v.saldo_pendiente
                            },
                            resumenDetalle: [
                              { etiqueta: 'Recibo', valor: v.numero_venta },
                              { etiqueta: 'Total', valor: `$${v.total.toLocaleString('es-CO')} COP` },
                              { etiqueta: 'Abono', valor: `$${v.abono.toLocaleString('es-CO')} COP` },
                              { etiqueta: 'Saldo Pendiente', valor: `$${v.saldo_pendiente.toLocaleString('es-CO')} COP`, destacado: true }
                            ],
                            entidadTipo: 'venta_express',
                            entidadId: v.id
                          });
                        }}
                        title="Notificar cobro por WhatsApp y Correo"
                      />

                      {onEliminarVentaExpress && (
                        <WjgButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          leftIcon={<Trash2 size={14} />}
                          onClick={() => setVentaParaEliminar(v)}
                          title="Eliminar venta POS"
                          style={{ padding: '4px 8px', color: 'var(--wjg-tone-danger-text)' }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* PESTAÑA 3: CUENTAS DE COBRO FORMALES PENDIENTES */}
      {subTab === 'cuentas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {cuentasFormalesPendientes.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              <CheckCircle size={36} color="var(--wjg-tone-success-text)" style={{ marginBottom: '12px', opacity: 0.8 }} />
              <p style={{ fontWeight: 700, color: 'var(--text-main)' }}>¡Todas las cuentas formales están saldadas!</p>
              <p style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                Las cuentas pagadas al 100% ahora aparecen separadas en la pestaña ✅ Ya Saldadas ({totalSaldadasCount}).
              </p>
            </div>
          ) : (
            cuentasFormalesPendientes.map(cuenta => {
              const payAlert = resolvePaymentAlert({
                total: cuenta.total,
                abono: cuenta.abono,
                saldoPendiente: cuenta.saldo_pendiente,
                estadoPago: cuenta.estado_pago,
              });
              return (
              <div key={cuenta.id} className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')} style={{ margin: 0, padding: '18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', color: 'var(--brand-cyan)' }}>
                        {cuenta.numero_cc}
                      </span>
                      <span className={`status-pill ${cuenta.saldo_pendiente === 0 ? 'status-terminado' : 'status-curado'}`}>
                        {cuenta.estado_pago}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 600, marginTop: '4px' }}>
                      👤 {cuenta.cliente.nombre}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span>📅 {cuenta.fecha_emision} | Ref. Cot: {cuenta.cotizacion_numero} | 📱 {cuenta.cliente.telefono}</span>
                      {cuenta.referencia_pago && (
                        <span style={{ color: '#7dd3fc', fontWeight: 700 }}>Ref: {cuenta.referencia_pago}</span>
                      )}
                      {isImageProofRef(cuenta.comprobante_url) && (
                        <button
                          type="button"
                          onClick={() => setSoporteLightbox({
                            url: cuenta.comprobante_url,
                            ref: cuenta.referencia_pago,
                            monto: cuenta.abono,
                            metodo: cuenta.metodo_pago,
                            fecha: cuenta.fecha_emision,
                            titulo: `Soporte • ${cuenta.numero_cc}`,
                            subtitulo: cuenta.cliente.nombre,
                          })}
                          style={{
                            background: 'rgba(14, 165, 233, 0.14)',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            borderRadius: '6px',
                            color: 'var(--brand-cyan)',
                            padding: '1px 7px',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          📎 Ver soporte
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.25rem', color: cuenta.saldo_pendiente > 0 ? 'var(--accent-danger)' : 'var(--accent-success)' }}>
                      {cuenta.saldo_pendiente > 0 
                        ? `Pendiente: $${cuenta.saldo_pendiente.toLocaleString('es-CO')}` 
                        : 'PAGADO COMPLETO ✓'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Total: ${cuenta.total.toLocaleString('es-CO')} | Abono: ${cuenta.abono.toLocaleString('es-CO')}
                    </div>
                  </div>
                </div>

                <div style={{ marginBottom: '12px' }}>
                  <WjgProgressBar percent={payAlert.percent ?? 0} label="Avance de Pago" size="sm" />
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
                  <WjgButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Receipt size={14} />}
                    onClick={() => handleAbrirVisorCuenta(cuenta)}
                    style={{ borderColor: 'var(--wjg-tone-cyan-border)', color: 'var(--wjg-tone-cyan-text)' }}
                    title="Ver PDF en vivo y copiar plantilla de texto para WhatsApp"
                  >
                    Ver Documento
                  </WjgButton>

                  <WjgButton
                    type="button"
                    variant="whatsapp"
                    size="sm"
                    leftIcon={<Send size={14} />}
                    onClick={() => {
                      const ctxCc = buildContextFromCuentaCobro(cuenta, config);
                      const tplCc = getTemplateByKey('cuenta_cobro');
                      const rendered = tplCc ? renderPlantilla(tplCc, ctxCc) : null;
                      setCobroParaNotificar({
                        titulo: `Cuenta de Cobro ${cuenta.numero_cc}`,
                        subtitulo: `${cuenta.cliente.nombre} • Ref: ${cuenta.cotizacion_numero}`,
                        clienteNombre: cuenta.cliente.nombre,
                        clienteTelefono: cuenta.cliente.telefono,
                        clienteCorreo: resolveCorreoCliente(cuenta.cliente.nombre, cuenta.cliente.telefono, cuenta.cliente.correo),
                        whatsappText: rendered?.whatsappText || generateCuentaCobroWhatsAppText(cuenta, config),
                        emailSubject: rendered?.emailSubject || `🧾 Cuenta de Cobro ${cuenta.numero_cc} — WJGEEKS 3D`,
                        emailType: rendered?.emailType || 'cuenta_cobro',
                        emailBadge: rendered?.emailBadge,
                        emailTitle: rendered?.emailTitle,
                        emailBody: rendered?.emailBody,
                        emailCtaLabel: rendered?.emailCtaLabel,
                        accentTone: rendered?.accentTone,
                        trackingUrl: rendered?.trackingUrl,
                        templateKey: 'cuenta_cobro',
                        templateContext: ctxCc,
                        saldoPendienteAlerta: cuenta.saldo_pendiente,
                        emailData: {
                          ...(rendered?.emailData || {}),
                          numero_doc: cuenta.numero_cc,
                          total: cuenta.total,
                          abono: cuenta.abono,
                          saldo_pendiente: cuenta.saldo_pendiente
                        },
                        resumenDetalle: [
                          { etiqueta: 'Cuenta de Cobro', valor: cuenta.numero_cc },
                          { etiqueta: 'Total', valor: `$${cuenta.total.toLocaleString('es-CO')} COP` },
                          { etiqueta: 'Abono', valor: `$${cuenta.abono.toLocaleString('es-CO')} COP` },
                          { etiqueta: 'Saldo Pendiente', valor: `$${cuenta.saldo_pendiente.toLocaleString('es-CO')} COP`, destacado: true }
                        ],
                        entidadTipo: 'cuenta_cobro',
                        entidadId: cuenta.id
                      });
                    }}
                  >
                    Cobrar / Notificar
                  </WjgButton>

                  <WjgButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<FileDown size={14} />}
                    onClick={() => generarPDFCuentaCobro(cuenta, config)}
                  >
                    Descargar PDF
                  </WjgButton>

                  {canManagePayments && (
                    <WjgButton
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<DollarSign size={14} />}
                      style={{ marginLeft: 'auto' }}
                      onClick={() => handleAbrirAbonoCuenta(cuenta)}
                    >
                      {cuenta.saldo_pendiente > 0 ? 'Registrar Abono' : 'Pago / Soporte'}
                    </WjgButton>
                  )}

                  {cuenta.abono > 0 && (
                    <WjgButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Trash2 size={13} />}
                      style={{
                        color: 'var(--wjg-tone-danger-text)',
                        borderColor: 'var(--wjg-tone-danger-border)',
                        fontWeight: 700,
                        marginLeft: cuenta.saldo_pendiente <= 0 ? 'auto' : undefined
                      }}
                      onClick={() => handleAbrirModalEliminarCobroCuenta(cuenta)}
                      title="Eliminar cobro o abono duplicado"
                    >
                      Eliminar duplicado
                    </WjgButton>
                  )}

                  {onEliminarCuentaCobro && (
                    <WjgButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Trash2 size={14} />}
                      onClick={() => setCuentaParaEliminar(cuenta)}
                      style={{ color: 'var(--wjg-tone-danger-text)', borderColor: 'var(--wjg-tone-danger-border)' }}
                      title="Eliminar esta cuenta de cobro"
                    >
                      Eliminar
                    </WjgButton>
                  )}
                </div>
              </div>
              );
            })
          )}
        </div>
      )}

      {/* PESTAÑA 4: CUENTAS Y POS YA SALDADAS (100% COBRADO) */}
      {subTab === 'saldadas' && (() => {
        const q = searchSaldadas.trim().toLowerCase();
        const itemsSaldados = [
          ...(filtroSaldadasTipo === 'pos'
            ? []
            : cuentasFormalesSaldadas.map(c => ({
                kind: 'cuenta' as const,
                id: `cc-sal-${c.id}`,
                numero: c.numero_cc,
                cliente: c.cliente?.nombre || 'Cliente',
                telefono: c.cliente?.telefono || '',
                fecha: c.fecha_emision || '',
                detalle: c.items_resumen || `Ref. ${c.cotizacion_numero}`,
                total: Number(c.total) || 0,
                metodo: c.metodo_pago || 'Bre-B',
                referencia_pago: c.referencia_pago,
                comprobante_url: c.comprobante_url,
                rawCuenta: c,
              }))),
          ...(filtroSaldadasTipo === 'cuenta'
            ? []
            : ventasExpressSaldadas.map(v => ({
                kind: 'pos' as const,
                id: `pos-sal-${v.id}`,
                numero: v.numero_venta,
                cliente: v.cliente_nombre || 'Cliente Mostrador',
                telefono: v.cliente_telefono || '',
                fecha: v.fecha_venta || '',
                detalle: v.nombre_producto || 'Venta POS Express',
                total: Number(v.total) || 0,
                metodo: v.metodo_pago || 'Bre-B',
                referencia_pago: v.referencia_pago,
                comprobante_url: v.comprobante_url,
                rawVenta: v,
              }))),
        ]
          .filter(it => {
            if (!q) return true;
            return (
              it.numero.toLowerCase().includes(q) ||
              it.cliente.toLowerCase().includes(q) ||
              it.detalle.toLowerCase().includes(q)
            );
          })
          .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

        const sumaCobrada100 = itemsSaldados.reduce((s, it) => s + it.total, 0);

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
              <WjgStatCard
                label="Total Cobrado 100%"
                value={`$${sumaCobrada100.toLocaleString('es-CO')}`}
                subtitle={`${itemsSaldados.length} registro(s) saldados`}
                accentColor="var(--wjg-tone-success-text)"
                icon={<CheckCircle size={15} />}
              />
              <WjgStatCard
                label="Cuentas Formales Saldadas"
                value={cuentasFormalesSaldadas.length}
                accentColor="var(--brand-cyan)"
              />
              <WjgStatCard
                label="POS Express Saldadas"
                value={ventasExpressSaldadas.length}
                accentColor="var(--wjg-tone-info-text)"
              />
            </div>

            <div className="glass-card" style={{ margin: 0, padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <WjgTabs
                variant="pills"
                activeId={filtroSaldadasTipo}
                onChange={v => setFiltroSaldadasTipo(v as 'todos' | 'cuenta' | 'pos')}
                tabs={[
                  { id: 'todos', label: 'Todas', badge: totalSaldadasCount },
                  { id: 'cuenta', label: 'Cuentas Formales', badge: cuentasFormalesSaldadas.length },
                  { id: 'pos', label: 'POS Express', badge: ventasExpressSaldadas.length },
                ]}
              />
              <WjgSearchInput
                compact
                placeholder="Buscar cuenta, cliente o POS saldado..."
                value={searchSaldadas}
                onChange={setSearchSaldadas}
                style={{ width: '260px' }}
              />
            </div>

            {itemsSaldados.length === 0 ? (
              <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                <CheckCircle size={34} style={{ marginBottom: '10px', opacity: 0.5 }} />
                <p>No hay cobros saldados al 100% que coincidan con el filtro actual.</p>
              </div>
            ) : (
              itemsSaldados.map(it => (
                <div
                  key={it.id}
                  className="glass-card"
                  style={{
                    margin: 0,
                    padding: '16px',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div style={{ minWidth: '220px', flex: '1 1 280px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <WjgBadge variant={it.kind === 'cuenta' ? 'info' : 'cyan'}>
                        {it.kind === 'cuenta' ? 'Cuenta Formal' : 'POS Express'}
                      </WjgBadge>
                      <strong style={{ fontSize: '0.96rem', color: 'var(--text-main)' }}>{it.numero}</strong>
                      <WjgBadge variant="success">PAGADO 100%</WjgBadge>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>{it.cliente}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span>{it.fecha || '—'} · {it.metodo} · {it.detalle}</span>
                      {it.referencia_pago && (
                        <span style={{ color: '#7dd3fc', fontWeight: 700 }}>Ref: {it.referencia_pago}</span>
                      )}
                      {isImageProofRef(it.comprobante_url) && (
                        <button
                          type="button"
                          onClick={() => setSoporteLightbox({
                            url: it.comprobante_url,
                            ref: it.referencia_pago,
                            monto: it.total,
                            metodo: it.metodo,
                            fecha: it.fecha,
                            titulo: `Soporte • ${it.numero}`,
                            subtitulo: it.cliente,
                          })}
                          style={{
                            background: 'rgba(14, 165, 233, 0.14)',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            borderRadius: '6px',
                            color: 'var(--brand-cyan)',
                            padding: '1px 7px',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          📎 Ver soporte
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div className="tabular-nums" style={{ fontWeight: 900, fontSize: '1.1rem', color: 'var(--wjg-tone-success-text)' }}>
                      ${it.total.toLocaleString('es-CO')}
                    </div>
                    {canManagePayments && (
                      <WjgButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          if (it.kind === 'cuenta' && it.rawCuenta) {
                            handleAbrirAbonoCuenta(it.rawCuenta);
                          } else if (it.kind === 'pos' && it.rawVenta) {
                            handleAbrirAbonoVenta(it.rawVenta);
                          }
                        }}
                      >
                        Pago / Soporte
                      </WjgButton>
                    )}
                    {it.kind === 'cuenta' && it.rawCuenta && (
                      <>
                        <WjgButton size="sm" variant="secondary" onClick={() => handleAbrirVisorCuenta(it.rawCuenta)}>
                          Ver Doc
                        </WjgButton>
                        <WjgButton size="sm" variant="cyan" onClick={() => generarPDFCuentaCobro(it.rawCuenta, config)}>
                          PDF
                        </WjgButton>
                      </>
                    )}
                    {it.kind === 'pos' && it.rawVenta && (
                      <WjgButton size="sm" variant="cyan" onClick={() => generarPDFReciboPOS(it.rawVenta, config, 'reciboCarta')}>
                        Recibo PDF
                      </WjgButton>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        );
      })()}

      {/* MODAL REGISTRAR DEUDA MANUAL */}
      {showModalNuevaDeuda && (
        <ModalRegistrarDeudaManual
          isOpen={showModalNuevaDeuda}
          clientes={clientes}
          consecutivoSugerido={cuentas.length + 1}
          onClose={() => setShowModalNuevaDeuda(false)}
          onGuardarDeuda={handleGuardarDeudaManual}
        />
      )}

      {/* MODAL UNIFICADO DE REGISTRO DE PAGO / ABONO (Bre-B & Nequi) */}
      {itemParaAbono && (
        <ModalRegistrarPago
          isOpen={!!itemParaAbono}
          onClose={() => setItemParaAbono(null)}
          entityKey={itemParaAbono.id}
          contextoEntidad={{
            tipo: itemParaAbono.tipo === 'ot' ? 'ot' : itemParaAbono.tipo === 'pos' ? 'pos' : 'cuenta',
            orden_trabajo_id: itemParaAbono.rawOT?.id,
            pos_venta_id: itemParaAbono.rawVenta?.id,
            cuenta_cobro_id: itemParaAbono.rawCuenta?.id,
            numero_doc: itemParaAbono.codigo,
          }}
          titulo={`Registrar Abono • ${itemParaAbono.codigo}`}
          subtitulo={`${itemParaAbono.cliente_nombre} — ${itemParaAbono.descripcion}`}
          referenciaDoc={itemParaAbono.codigo}
          clienteNombre={itemParaAbono.cliente_nombre}
          clienteTelefono={itemParaAbono.cliente_telefono}
          montoTotal={itemParaAbono.total}
          pagoActual={{
            estado_pago: itemParaAbono.rawOT?.estado_pago || itemParaAbono.rawCuenta?.estado_pago || (itemParaAbono.rawVenta?.estado_pago as any),
            abono: itemParaAbono.abono,
            saldo_pendiente: itemParaAbono.saldo,
            metodo_pago: itemParaAbono.rawOT?.metodo_pago || itemParaAbono.rawCuenta?.metodo_pago || itemParaAbono.rawVenta?.metodo_pago || 'Bre-B',
            comprobante_pago: itemParaAbono.rawOT?.comprobante_url || itemParaAbono.rawOT?.comprobante_pago || itemParaAbono.rawCuenta?.comprobante_url || itemParaAbono.rawVenta?.comprobante_url,
            comprobante_url: itemParaAbono.rawOT?.comprobante_url || itemParaAbono.rawOT?.comprobante_pago || itemParaAbono.rawCuenta?.comprobante_url || itemParaAbono.rawVenta?.comprobante_url,
            referencia_pago: itemParaAbono.rawOT?.referencia_pago || itemParaAbono.rawCuenta?.referencia_pago || itemParaAbono.rawVenta?.referencia_pago,
            fecha_prometida_pago: itemParaAbono.rawVenta?.fecha_prometida_pago,
          }}
          esAprobacionCotizacion={false}
          mostrarFechaPrometida={itemParaAbono.tipo === 'pos'}
          canManagePayments={canManagePayments}
          canReversePayments={canReversePayments}
          onConfirmarPago={(datos) => handleConfirmarPagoItem(itemParaAbono, datos)}
        />
      )}

      {soporteLightbox && (
        <ComprobanteLightboxModal
          isOpen={!!soporteLightbox}
          onClose={() => setSoporteLightbox(null)}
          comprobanteRef={soporteLightbox.url}
          referencia={soporteLightbox.ref}
          monto={soporteLightbox.monto}
          metodo={soporteLightbox.metodo}
          fecha={soporteLightbox.fecha}
          titulo={soporteLightbox.titulo}
          subtitulo={soporteLightbox.subtitulo}
        />
      )}

      {/* MODAL EDITAR VENTA EXPRESS */}
      {ventaParaEditar && (
        <ModalEditarVentaExpress
          isOpen={!!ventaParaEditar}
          venta={ventaParaEditar}
          clientes={clientes}
          onClose={() => setVentaParaEditar(null)}
          onGuardarCambios={(v) => {
            if (onUpdateVentaExpress) onUpdateVentaExpress(v);
            setVentaParaEditar(null);
            setNotifCartera(`✅ Venta ${v.numero_venta} (${v.nombre_producto}) actualizada.`);
            setTimeout(() => setNotifCartera(null), 5000);
          }}
          onEliminarVenta={(id) => {
            if (onEliminarVentaExpress) {
              onEliminarVentaExpress(id);
              setVentaParaEditar(null);
              setNotifCartera(`🗑️ Venta eliminada correctamente.`);
              setTimeout(() => setNotifCartera(null), 5000);
            }
          }}
        />
      )}

      {/* MODAL CANCELACIÓN / ROLLBACK DE VENTA POS 2.0 */}
      <ModalCancelarVentaPOS
        isOpen={Boolean(ventaParaEliminar)}
        venta={ventaParaEliminar}
        ordenes={ordenes}
        productosStock={productosStock}
        onClose={() => setVentaParaEliminar(null)}
        onConfirmarCancelacion={(id, opts) => {
          if (onEliminarVentaExpress) {
            onEliminarVentaExpress(id, opts);
            setNotifCartera(`🗑️ Venta ${ventaParaEliminar?.numero_venta || ''} cancelada con rollback.`);
            setTimeout(() => setNotifCartera(null), 5000);
          }
          setVentaParaEliminar(null);
        }}
      />

      {/* DIÁLOGO CONFIRMAR ELIMINACIÓN DE CUENTA DE COBRO */}
      {cuentaParaEliminar && (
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
          onClick={() => setCuentaParaEliminar(null)}
        >
          <div 
            className="glass-card" 
            style={{ 
              maxWidth: '420px', 
              width: '100%', 
              margin: 0, 
              padding: '24px', 
              textAlign: 'center', 
              border: '1px solid rgba(239, 68, 68, 0.4)',
              boxShadow: '0 12px 35px rgba(239, 68, 68, 0.25)'
            }} 
            onClick={e => e.stopPropagation()}
          >
            <div style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              borderRadius: '50%',
              width: '54px',
              height: '54px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 14px auto'
            }}>
              <Trash2 size={26} color="#ef4444" />
            </div>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '8px', color: 'var(--text-main)', fontWeight: 800 }}>
              ¿Eliminar Cuenta {cuentaParaEliminar.numero_cc}?
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px', lineHeight: 1.5 }}>
              Se removerá la cuenta de cobro de <strong style={{ color: 'var(--text-main)' }}>{cuentaParaEliminar.cliente.nombre}</strong> (${cuentaParaEliminar.total.toLocaleString('es-CO')} COP).<br/>
              Esta acción no se puede deshacer.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <WjgButton
                type="button"
                variant="secondary"
                onClick={() => setCuentaParaEliminar(null)}
                style={{ padding: '8px 18px' }}
              >
                Cancelar
              </WjgButton>
              <WjgButton
                type="button"
                variant="danger"
                style={{ fontWeight: 800, padding: '8px 20px' }}
                onClick={() => {
                  if (onEliminarCuentaCobro) {
                    onEliminarCuentaCobro(cuentaParaEliminar.id);
                    setNotifCartera(`🗑️ Cuenta ${cuentaParaEliminar.numero_cc} eliminada.`);
                    setTimeout(() => setNotifCartera(null), 5000);
                  }
                  setCuentaParaEliminar(null);
                }}
              >
                Sí, eliminar
              </WjgButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAR ELIMINAR COBRO DUPLICADO */}
      <ModalConfirmarEliminarCobro
        isOpen={Boolean(cobroParaEliminar)}
        cobro={cobroParaEliminar}
        onClose={() => setCobroParaEliminar(null)}
        onConfirmar={handleConfirmarEliminarCobro}
      />

      {/* MODAL HISTÓRICO DE MODIFICACIONES / REVERSOS DE PAGOS */}
      <ModalHistorialAbonos
        isOpen={showHistorialAbonos}
        onClose={() => setShowHistorialAbonos(false)}
      />

      {/* MODAL VISUALIZADOR UNIVERSAL DE DOCUMENTOS PDF Y TEXTO */}
      {documentoVisualizar && (
        <ModalVisualizadorDocumento
          isOpen={Boolean(documentoVisualizar)}
          onClose={() => setDocumentoVisualizar(null)}
          titulo={documentoVisualizar.titulo}
          subtitulo={documentoVisualizar.subtitulo}
          pdfBlobUrl={documentoVisualizar.blobUrl}
          nombreArchivoPDF={documentoVisualizar.nombreArchivo}
          textoDescriptivo={documentoVisualizar.textoDescriptivo}
          clienteTelefono={documentoVisualizar.telefono}
          onEnviarWhatsApp={() => {
            if (documentoVisualizar.telefono) {
              const phone = formatWhatsAppPhone(documentoVisualizar.telefono);
              const url = `https://wa.me/${phone}?text=${encodeURIComponent(documentoVisualizar.textoDescriptivo)}`;
              openWhatsApp(url);
            }
          }}
        />
      )}

      {/* DESPACHADOR CENTRALIZADO WHATSAPP + CORREO PARA COBROS */}
      {cobroParaNotificar && (
        <WjgMessageDispatcherModal
          isOpen={Boolean(cobroParaNotificar)}
          onClose={() => setCobroParaNotificar(null)}
          title={cobroParaNotificar.titulo}
          subtitle={cobroParaNotificar.subtitulo}
          context="cobro"
          moduloActividad="cobranzas"
          templateAudiencia="cliente"
          templateContext={cobroParaNotificar.templateContext}
          initialTemplateKey={cobroParaNotificar.templateKey}
          defaultTargetMode="cliente"
          hideModeSelector={true}
          externalRecipient={{
            nombre: cobroParaNotificar.clienteNombre,
            telefono: cobroParaNotificar.clienteTelefono,
            correo: cobroParaNotificar.clienteCorreo
          }}
          initialWhatsAppText={cobroParaNotificar.whatsappText}
          initialEmailSubject={cobroParaNotificar.emailSubject}
          emailType={cobroParaNotificar.emailType || 'cuenta_cobro'}
          initialEmailBadge={cobroParaNotificar.emailBadge}
          initialEmailTitle={cobroParaNotificar.emailTitle}
          initialEmailBody={cobroParaNotificar.emailBody}
          initialEmailCtaLabel={cobroParaNotificar.emailCtaLabel}
          accentTone={cobroParaNotificar.accentTone}
          trackingUrl={cobroParaNotificar.trackingUrl}
          saldoPendienteAlerta={cobroParaNotificar.saldoPendienteAlerta}
          emailData={cobroParaNotificar.emailData}
          resumenDetalle={cobroParaNotificar.resumenDetalle}
          entidadTipo={cobroParaNotificar.entidadTipo}
          entidadId={cobroParaNotificar.entidadId}
          config={config}
        />
      )}
    </div>
  );
};
