import { useState, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  OrdenTrabajo, 
  EstadoOT, 
  EstadoSTL, 
  Cotizacion, 
  EstadoCotizacion, 
  DatosPagoRegistro,
  TratamientoAbonoOT,
  FotoAvanceOT
} from '../../../types';
import { toast } from '../../../components/ui/ToastProvider';
import { openWhatsApp } from '../../../services/whatsappService';
import { processAndOptimizeImage } from '../../../services/imageService';
import { StorageService } from '../../../services/storageService';
import { detect3DPlatform, formatExternalUrl } from '../../../services/platformUtils';
import { EmailNotificationService } from '../../../services/emailNotificationService';
import { EmailTipo, MessagingHubService } from '../../../services/messaging';
import {
  buildContextFromOT,
  formatCop,
  getTemplateByKey,
  renderPlantilla,
  resolveOTClientTemplateKey,
  resolvePaymentReceiptTemplateKey
} from '../../messagingTemplates';
import { WorkOrdersPipelineProps, ModalLinkItem } from '../types/workshop.types';
import { OTHandoffOverrides } from '../components/OTStatusTransitionModal';
import { 
  getSiguienteEstado,
  getHandoffConfig, 
  buildClienteNotificationMessage, 
  resolveLinksDeOT 
} from '../utils/workshopUtils';
import {
  DEFAULT_WORKSHOP_OPERATOR,
  matchesOwnerFilter,
  normalizeOwnerName,
  resolveOwnerId,
  resolveSaleOwnerForOT
} from '../../../utils/salesOwnership';
import { STALE_DAYS_THRESHOLD, calcularDiasSinActividad } from '../../../utils/processRadarHelper';
import { isOrdenTrabajoClosed } from '../../../utils/orderClosureHelper';
import {
  evaluateOtAdvance50Rule,
  isEstadoPagoFiado,
  resolveFiadoFechaPrometida
} from '../../../services/operationalRulesService';

export function useTallerOrders({
  ordenes,
  config,
  cotizaciones = [],
  ventasExpress = [],
  tarifasTamanos = [],
  clientes = [],
  usuarios = [],
  activeOperator,
  activeOperatorId,
  onUpdateEstado,
  onCrearOrdenRapida,
  onActualizarOT,
  onEliminarOT
}: WorkOrdersPipelineProps) {
  // Filtros
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroResponsable, setFiltroResponsable] = useState<string>('todos');
  const [vistaModo, setVistaModo] = useState<'lista' | 'kanban' | 'radar'>('lista');
  const [copiedOtId, setCopiedOtId] = useState<string | null>(null);
  const [notifEliminacion, setNotifEliminacion] = useState<string | null>(null);

  // Modal Transición de Estado y Pase de Turno
  const [otParaTransicion, setOtParaTransicion] = useState<OrdenTrabajo | null>(null);
  const [configHandoffTransicion, setConfigHandoffTransicion] = useState<any>(null);
  const [siguienteEstadoTransicion, setSiguienteEstadoTransicion] = useState<EstadoOT | null>(null);

  // Modal de Autorización a Fiado cuando falta pago / anticipo
  const [otPendienteAutorizacionFiado, setOtPendienteAutorizacionFiado] = useState<{
    ot: OrdenTrabajo;
    nuevoEstado: EstadoOT;
    extraUpdates?: Partial<OrdenTrabajo>;
    motivo: string;
    fechaPrometida: string;
    tieneFechaPreestablecida: boolean;
  } | null>(null);
  const [notaAuthFiado, setNotaAuthFiado] = useState<string>('');
  const [fechaPrometidaFiado, setFechaPrometidaFiado] = useState<string>('');

  const findVentaVinculadaOT = (ot: OrdenTrabajo) =>
    ventasExpress.find(
      v =>
        (ot.pos_venta_id && v.id === ot.pos_venta_id) ||
        (Array.isArray(v.ot_ids) && v.ot_ids.includes(ot.id)) ||
        (v.ot_id && v.ot_id === ot.id) ||
        (ot.cotizacion_numero && v.numero_venta === ot.cotizacion_numero)
    ) || null;

  // Modal Proyecto Rápido (Tarifario Express)
  const [showModalRapido, setShowModalRapido] = useState(false);
  const [fotoUrlRapida, setFotoUrlRapida] = useState('');
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [nombreItemRapido, setNombreItemRapido] = useState('');
  const [clienteNombreRapido, setClienteNombreRapido] = useState('');
  const [clienteTelefonoRapido, setClienteTelefonoRapido] = useState('');
  const [alturaSeleccionada, setAlturaSeleccionada] = useState<number>(8);
  const [crearCobroPOS, setCrearCobroPOS] = useState<boolean>(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Modal Edición / Trazabilidad STL
  const [otParaSTL, setOtParaSTL] = useState<OrdenTrabajo | null>(null);
  const [inputStlUrl, setInputStlUrl] = useState('');
  const [inputStlVersion, setInputStlVersion] = useState('v1.0');
  const [inputStlEstado, setInputStlEstado] = useState<EstadoSTL>('Diseñado por Germán');

  // Modal Detalle de Cotización Vinculada
  const [selectedCotizacionForModal, setSelectedCotizacionForModal] = useState<Cotizacion | null>(null);

  // Modal Enlaces Web / Compra del Modelo 3D
  const [otParaEditarLinks, setOtParaEditarLinks] = useState<OrdenTrabajo | null>(null);
  const [modalLinksList, setModalLinksList] = useState<ModalLinkItem[]>([]);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Modal Pago
  const [otParaPago, setOtParaPago] = useState<OrdenTrabajo | null>(null);

  // Modal Eliminación
  const [otParaEliminar, setOtParaEliminar] = useState<OrdenTrabajo | null>(null);

  // Acciones y Handlers
  const handleConfirmarEliminarOT = (
    otId: string, 
    motivo: string, 
    revertirCotizacion?: boolean, 
    nuevoEstadoCot?: EstadoCotizacion,
    tratamientoAbono?: TratamientoAbonoOT
  ) => {
    if (onEliminarOT) {
      const otBorrada = ordenes.find(o => o.id === otId);
      onEliminarOT(otId, motivo, revertirCotizacion, nuevoEstadoCot, tratamientoAbono);
      setNotifEliminacion(`✅ Orden ${otBorrada?.numero_ot || ''} eliminada correctamente.`);
      setTimeout(() => setNotifEliminacion(null), 4500);
    }
    setOtParaEliminar(null);
  };

  const handleConfirmarPagoOT = (datos: DatosPagoRegistro) => {
    if (!otParaPago || !onActualizarOT) return;
    const isTotalmentePagado = datos.saldo_pendiente <= 0;
    const nuevoEstado = (isTotalmentePagado && (otParaPago.estado === 'Control de Calidad' || otParaPago.estado === 'Pintura y Armado' || otParaPago.estado === 'Listo para Entrega'))
      ? 'Listo para Entrega'
      : otParaPago.estado;

    const updatedOT: OrdenTrabajo = {
      ...otParaPago,
      estado_pago: datos.estado_pago,
      abono: datos.abono,
      saldo_pendiente: datos.saldo_pendiente,
      metodo_pago: datos.metodo_pago,
      referencia_pago: datos.referencia_pago !== undefined ? datos.referencia_pago : otParaPago.referencia_pago,
      comprobante_url: datos.comprobante_url === null ? undefined : (datos.comprobante_url ?? otParaPago.comprobante_url),
      comprobante_pago: datos.referencia_pago || datos.comprobante_pago || (datos.comprobante_url === null ? undefined : datos.comprobante_url) || otParaPago.comprobante_pago,
      estado: nuevoEstado
    };
    onActualizarOT(updatedOT);

    // Notificar por correo si hubo un incremento de pago (la reconciliación del Ledger se ejecuta en App.tsx -> handleActualizarOT)
    const delta = Math.max(0, datos.abono - (otParaPago.abono || 0));
    if (delta > 0) {
      const clienteMatch = clientes.find(c => c.nombre.toLowerCase().trim() === otParaPago.cliente_nombre.toLowerCase().trim());
      if (clienteMatch?.correo) {
        const pagoKey = resolvePaymentReceiptTemplateKey(datos.saldo_pendiente);
        const tplPago = getTemplateByKey(pagoKey);
        const totalDoc = Number(otParaPago.precio_cobrado || (otParaPago.abono || 0) + (otParaPago.saldo_pendiente || 0));
        const baseCtx = buildContextFromOT(updatedOT, config);
        const ctxPago = {
          ...baseCtx,
          abono: formatCop(delta),
          abono_num: delta,
          saldo_pendiente: formatCop(datos.saldo_pendiente),
          saldo_num: datos.saldo_pendiente,
          total: formatCop(totalDoc),
          total_num: totalDoc,
          metodo_pago: datos.metodo_pago || 'Bre-B'
        };
        const renderedPago = tplPago ? renderPlantilla(tplPago, ctxPago) : null;
        if (renderedPago) {
          EmailNotificationService.enviarCorreoTransaccional({
            tipo: renderedPago.emailType,
            destinatario_correo: clienteMatch.correo,
            destinatario_nombre: updatedOT.cliente_nombre,
            asunto: renderedPago.emailSubject,
            tracking_url: renderedPago.trackingUrl,
            texto_plano: renderedPago.whatsappText,
            email_badge: renderedPago.emailBadge,
            email_title: renderedPago.emailTitle,
            email_body: renderedPago.emailBody,
            email_cta_label: renderedPago.emailCtaLabel,
            accent_tone: renderedPago.accentTone,
            template_key: pagoKey,
            datos: renderedPago.emailData
          });
        } else {
          EmailNotificationService.enviarCorreoAbono(
            clienteMatch,
            otParaPago.numero_ot,
            delta,
            datos.saldo_pendiente,
            totalDoc,
            datos.metodo_pago
          );
        }
      }
    }

    // Si la orden quedó 100% liquidada y en Listo para Entrega sin incremento nuevo, notificar lista para entrega
    if (delta === 0 && isTotalmentePagado && nuevoEstado === 'Listo para Entrega') {
      const clienteMatch = clientes.find(c => c.nombre.toLowerCase().trim() === otParaPago.cliente_nombre.toLowerCase().trim());
      if (clienteMatch?.correo) {
        const listaKey = resolveOTClientTemplateKey('Listo para Entrega', updatedOT.abono || 0, updatedOT.saldo_pendiente || 0);
        const tplLista = getTemplateByKey(listaKey);
        const renderedLista = tplLista ? renderPlantilla(tplLista, buildContextFromOT(updatedOT, config)) : null;
        if (renderedLista) {
          EmailNotificationService.enviarCorreoTransaccional({
            tipo: renderedLista.emailType,
            destinatario_correo: clienteMatch.correo,
            destinatario_nombre: updatedOT.cliente_nombre,
            asunto: renderedLista.emailSubject,
            tracking_url: renderedLista.trackingUrl,
            texto_plano: renderedLista.whatsappText,
            email_badge: renderedLista.emailBadge,
            email_title: renderedLista.emailTitle,
            email_body: renderedLista.emailBody,
            email_cta_label: renderedLista.emailCtaLabel,
            accent_tone: renderedLista.accentTone,
            template_key: listaKey,
            datos: renderedLista.emailData
          });
        } else {
          EmailNotificationService.enviarCorreoPiezaTerminada(updatedOT, clienteMatch.correo);
        }
      }
    }

    setOtParaPago(null);
  };

  const handleCopyTrackingLink = (ot: OrdenTrabajo) => {
    const queryParam = ot.tracking_token
      ? `token=${encodeURIComponent(ot.tracking_token)}`
      : `ot=${encodeURIComponent(ot.numero_ot)}`;
    const trackingUrl = `${window.location.origin}/?portal=cliente&${queryParam}`;
    navigator.clipboard.writeText(trackingUrl).then(() => {
      setCopiedOtId(ot.id);
      setTimeout(() => setCopiedOtId(null), 2500);
    });
  };

  const handleNotificarCliente = (ot: OrdenTrabajo) => {
    const queryParam = ot.tracking_token
      ? `token=${encodeURIComponent(ot.tracking_token)}`
      : `ot=${encodeURIComponent(ot.numero_ot)}`;
    const trackingUrl = `${window.location.origin}/?portal=cliente&${queryParam}`;
    const tplKey = resolveOTClientTemplateKey(ot.estado, ot.abono || 0, ot.saldo_pendiente || 0);
    const tpl = getTemplateByKey(tplKey);
    const ctx = buildContextFromOT(ot, config, trackingUrl);
    const rendered = tpl ? renderPlantilla(tpl, ctx) : null;
    const mensaje = rendered?.whatsappText || buildClienteNotificationMessage(ot, trackingUrl, config);
    const clienteMatch = clientes.find(
      c => c.nombre.toLowerCase().trim() === ot.cliente_nombre.toLowerCase().trim()
    );

    MessagingHubService.notifyExternalClient({
      context: 'ot',
      entidadTipo: 'orden_trabajo',
      entidadId: ot.id,
      clienteNombre: ot.cliente_nombre,
      clienteTelefono: ot.cliente_telefono,
      clienteCorreo: clienteMatch?.correo,
      whatsappText: mensaje,
      emailSubject: rendered?.emailSubject || `🛠️ Actualización OT ${ot.numero_ot} (${ot.estado}) — WJGEEKS 3D`,
      emailType: rendered?.emailType || 'avance_ot',
      emailBadge: rendered?.emailBadge,
      emailTitle: rendered?.emailTitle,
      emailBody: rendered?.emailBody,
      emailCtaLabel: rendered?.emailCtaLabel,
      accentTone: rendered?.accentTone,
      templateKey: tplKey,
      emailData: {
        ...(rendered?.emailData || {}),
        numero_doc: ot.numero_ot,
        item_nombre: ot.item_nombre,
        estado_ot: ot.estado,
        abono: ot.abono || 0,
        saldo_pendiente: ot.saldo_pendiente || 0,
        mensaje_personalizado: mensaje
      },
      trackingUrl,
      config
    })
      .then(summary => {
        if (summary.success) {
          toast.success(`Cliente notificado (${ot.numero_ot}): ${summary.summaryText}`);
        } else {
          toast.warning(summary.summaryText || 'No se pudo enviar automáticamente.');
          if (summary.fallbackUrls[0]?.url) {
            openWhatsApp(summary.fallbackUrls[0].url);
          }
        }
      })
      .catch(() => toast.error('Error al despachar notificación al cliente.'));
  };

  const handleHandoffPorRol = (ot: OrdenTrabajo) => {
    const configHandoff = getHandoffConfig(ot, config, usuarios);
    if (!configHandoff.isGrupoEquipo && !configHandoff.telefono && !configHandoff.correo) {
      toast.warning('No hay un teléfono o correo registrado para este destinatario.');
      return;
    }

    const clienteMatch = configHandoff.isCliente
      ? clientes.find(c => c.nombre.toLowerCase().trim() === ot.cliente_nombre.toLowerCase().trim())
      : undefined;

    MessagingHubService.notifyWorkshopHandoff({
      ot,
      destinatarioNombre: configHandoff.nombre,
      destinatarioTelefono: configHandoff.telefono,
      destinatarioCorreo: configHandoff.isCliente ? clienteMatch?.correo : configHandoff.correo,
      isGrupoEquipo: configHandoff.isGrupoEquipo,
      isCliente: configHandoff.isCliente,
      whatsappText: configHandoff.mensaje,
      emailSubject: configHandoff.emailSubject,
      emailType: configHandoff.emailType as EmailTipo | undefined,
      emailBadge: configHandoff.emailBadge,
      emailTitle: configHandoff.emailTitle,
      emailBody: configHandoff.emailBody,
      emailCtaLabel: configHandoff.emailCtaLabel,
      accentTone: configHandoff.accentTone,
      templateKey: configHandoff.templateKey,
      config,
      usuarios
    })
      .then(summary => {
        if (summary.success) {
          toast.success(`Aviso enviado a ${configHandoff.nombre}: ${summary.summaryText}`);
        } else {
          toast.warning(summary.summaryText || `No se pudo enviar aviso a ${configHandoff.nombre}.`);
        }
      })
      .catch(() => toast.error(`Error preparando aviso para ${configHandoff.nombre}.`));
  };

  const handleAbrirTransicionModal = (ot: OrdenTrabajo) => {
    const sig = getSiguienteEstado(ot.estado);
    const cfg = getHandoffConfig(ot, config, usuarios);
    const clienteMatch = cfg.isCliente
      ? clientes.find(c => c.nombre.toLowerCase().trim() === ot.cliente_nombre.toLowerCase().trim())
      : undefined;
    setOtParaTransicion(ot);
    setSiguienteEstadoTransicion(sig);
    setConfigHandoffTransicion({
      ...cfg,
      correo: cfg.isCliente ? (clienteMatch?.correo || cfg.correo) : cfg.correo
    });
  };

  const handleCerrarTransicionModal = () => {
    setOtParaTransicion(null);
    setSiguienteEstadoTransicion(null);
    setConfigHandoffTransicion(null);
  };

  const handleConfirmarTransicionModal = (
    enviarWhatsApp: boolean,
    enviarCorreo: boolean = true,
    overrides?: OTHandoffOverrides
  ) => {
    if (!otParaTransicion || !siguienteEstadoTransicion) return;

    const otRef = otParaTransicion;
    const nextStage = siguienteEstadoTransicion;
    const handoff = configHandoffTransicion;

    const nextFotos = overrides?.fotoAvance
      ? [...(Array.isArray(otRef.fotos_avance) ? otRef.fotos_avance : []), overrides.fotoAvance].slice(-6)
      : undefined;

    const extraTransicion: Partial<OrdenTrabajo> = {};
    if (nextFotos) extraTransicion.fotos_avance = nextFotos;
    if (overrides?.autorizarFiado) {
      const fechaAuth = new Date().toLocaleDateString('es-CO');
      const authMark = `[🤝 Autorizado a Fiado (${fechaAuth}) por ${activeOperator || 'Taller'}: ${overrides.notaAutorizacionFiado || 'Sin nota'}]`;
      extraTransicion.estado_pago = 'Fiado / Crédito';
      extraTransicion.detalles_tecnicos = [otRef.detalles_tecnicos, authMark].filter(Boolean).join('\n');
    }

    onUpdateEstado(
      otRef.id,
      nextStage,
      Object.keys(extraTransicion).length > 0 ? extraTransicion : undefined,
      overrides?.autorizarFiado ? { fechaPrometidaFiado: overrides.fechaPrometidaFiado } : undefined
    );
    if (overrides?.autorizarFiado) {
      toast.warning(`🤝 OT #${otRef.numero_ot} autorizada como Fiado / Crédito y avanzada a "${nextStage}".`);
    } else {
      toast.success(`OT #${otRef.numero_ot} avanzada a "${nextStage}".`);
    }

    if ((enviarWhatsApp || enviarCorreo) && handoff) {
      const clienteMatch = handoff.isCliente
        ? clientes.find(c => c.nombre.toLowerCase().trim() === otRef.cliente_nombre.toLowerCase().trim())
        : undefined;

      MessagingHubService.notifyWorkshopHandoff({
        ot: otRef,
        destinatarioNombre: handoff.nombre,
        destinatarioTelefono: handoff.telefono,
        destinatarioCorreo: handoff.isCliente ? clienteMatch?.correo : handoff.correo,
        isGrupoEquipo: handoff.isGrupoEquipo,
        isCliente: handoff.isCliente,
        whatsappText: overrides?.whatsappText ?? handoff.mensaje,
        emailSubject: overrides?.emailSubject ?? handoff.emailSubject,
        emailType: (overrides?.emailType ?? handoff.emailType) as EmailTipo | undefined,
        emailBadge: overrides?.emailBadge ?? handoff.emailBadge,
        emailTitle: overrides?.emailTitle ?? handoff.emailTitle,
        emailBody: overrides?.emailBody ?? handoff.emailBody,
        emailCtaLabel: overrides?.emailCtaLabel ?? handoff.emailCtaLabel,
        accentTone: overrides?.accentTone ?? handoff.accentTone,
        templateKey: overrides?.templateKey ?? handoff.templateKey,
        whatsappEnabled: enviarWhatsApp,
        emailEnabled: enviarCorreo,
        config,
        usuarios
      })
        .then(summary => {
          if (summary.success) {
            toast.info(`Notificación de transición: ${summary.summaryText}`);
          } else if (summary.results.length > 0) {
            toast.warning(summary.summaryText);
          }
        })
        .catch(() => {});
    }

    handleCerrarTransicionModal();
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsProcessingImg(true);
      const opt = await processAndOptimizeImage(file, 800, 800, 0.82);
      setFotoUrlRapida(opt);
    } catch (err) {
      console.error('Error optimizando foto proyecto rápido:', err);
      toast.error('Error al procesar la foto.');
    } finally {
      setIsProcessingImg(false);
    }
  };

  const handleGuardarProyectoRapido = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreItemRapido.trim()) {
      toast.warning('Ingresa el nombre de la figura o proyecto.');
      return;
    }
    if (!clienteNombreRapido.trim()) {
      toast.warning('Ingresa el nombre del cliente.');
      return;
    }

    const tarifaEncontrada = tarifasTamanos.find(t => t.altura_cm === alturaSeleccionada);
    const precioCalculado = tarifaEncontrada 
      ? tarifaEncontrada.precio_sugerido 
      : (alturaSeleccionada * 10000);

    const siguienteNum = StorageService.getNextOTNumber(ordenes);
    const ownerCanonico = normalizeOwnerName(activeOperator) || '';
    const ownerId = resolveOwnerId(ownerCanonico, usuarios) || activeOperatorId;

    const nuevaOT: OrdenTrabajo = {
      id: `ot-${Date.now()}`,
      numero_ot: siguienteNum,
      cotizacion_id: `COT-RAPIDA-${Date.now()}`,
      cotizacion_numero: `RAPIDA-${alturaSeleccionada}CM`,
      cliente_nombre: clienteNombreRapido.trim(),
      cliente_telefono: clienteTelefonoRapido.trim() || '3202796115',
      item_nombre: nombreItemRapido.trim(),
      cantidad: 1,
      estado: 'En Cola',
      operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
      vendedor_responsable: ownerCanonico || undefined,
      vendedor_responsable_id: ownerId,
      ultima_actividad_at: new Date().toISOString(),
      fecha_creacion: new Date().toISOString(),
      tiempo_impresion_min: Math.round(alturaSeleccionada * 18),
      tiempo_armado_min: 15,
      tiempo_pintura_min: 30,
      resina_nombre: 'Anycubic Standard Grey',
      maquina_nombre: 'Anycubic MONO 4',
      va_pintado: true,
      tiene_empaque: true,
      detalles_tecnicos: `Proyecto Rápido desde Tarifario (${alturaSeleccionada} cm). Precio base fijado: $${Number(precioCalculado || 0).toLocaleString('es-CO')} COP.`,
      imagen_url: fotoUrlRapida || undefined,
      altura_cm_tarifario: alturaSeleccionada,
      precio_cobrado: Number(precioCalculado) || 0,
      es_proyecto_rapido: true,
      stl_estado: 'Modelado Pendiente',
      stl_modelador: 'Germán',
      stl_operador: 'Juan'
    };

    if (onCrearOrdenRapida) {
      onCrearOrdenRapida(nuevaOT, crearCobroPOS);
    }

    confetti({ particleCount: 70, spread: 60 });
    setShowModalRapido(false);

    // Reset Form
    setFotoUrlRapida('');
    setNombreItemRapido('');
    setClienteNombreRapido('');
    setClienteTelefonoRapido('');
    setAlturaSeleccionada(8);
  };

  const handleOpenModalSTL = (ot: OrdenTrabajo) => {
    setOtParaSTL(ot);
    setInputStlUrl(ot.stl_url || '');
    setInputStlVersion(ot.stl_version || 'v1.0');
    setInputStlEstado(ot.stl_estado || 'Diseñado por Germán');
  };

  const handleGuardarSTL = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otParaSTL || !onActualizarOT) return;

    const updated: OrdenTrabajo = {
      ...otParaSTL,
      stl_url: inputStlUrl.trim() || undefined,
      stl_version: inputStlVersion.trim(),
      stl_estado: inputStlEstado
    };

    onActualizarOT(updated);
    setOtParaSTL(null);
  };

  const handleCopyLink = (url: string, id: string) => {
    navigator.clipboard.writeText(formatExternalUrl(url)).then(() => {
      setCopiedLinkId(id);
      setTimeout(() => setCopiedLinkId(null), 2500);
    });
  };

  const handleOpenCotizacionModal = (ot: OrdenTrabajo) => {
    const parentCot = cotizaciones.find(c => 
      (ot.cotizacion_id && c.id === ot.cotizacion_id) || 
      (ot.cotizacion_numero && c.numero_cot === ot.cotizacion_numero)
    );
    if (parentCot) {
      setSelectedCotizacionForModal(parentCot);
    } else {
      setSelectedCotizacionForModal({
        id: ot.cotizacion_id || 'cot-ot',
        numero_cot: ot.cotizacion_numero || 'Sin número',
        cliente: {
          id: 'cli',
          codigo: 0,
          nombre: ot.cliente_nombre,
          telefono: ot.cliente_telefono,
          nit_cc: '',
          correo: ''
        },
        vendedor: 'Taller',
        fecha: ot.fecha_creacion?.slice(0, 10) || '',
        estado: 'Aceptada',
        items: [{
          id: 'it-1',
          nombre_item: ot.item_nombre,
          cantidad: ot.cantidad,
          alto_mm: 0,
          ancho_mm: 0,
          profundidad_mm: 0,
          volumen_cm3: 0,
          peso_estimado_g: ot.peso_estimado_g || 0,
          resina_id: ot.resina_id || '',
          resina_nombre: ot.resina_nombre,
          maquina_id: 'maq-1',
          maquina_nombre: ot.maquina_nombre,
          tiempo_impresion_min: ot.tiempo_impresion_min || 0,
          tiempo_desarrollo_min: 0,
          tiempo_armado_min: ot.tiempo_armado_min || 0,
          tiempo_pintura_min: ot.tiempo_pintura_min || 0,
          costo_energia: 0,
          costo_resina: 0,
          costo_curado: 0,
          costo_insumos: 0,
          costo_mano_obra: 0,
          costo_modelo_comprado: 0,
          costo_base_produccion: 0,
          margen_ganancia: 0.4,
          precio_unitario: ot.precio_cobrado || 0,
          precio_total: (ot.precio_cobrado || 0) * (ot.cantidad || 1),
          tiempo_entrega: '',
          descripcion_tecnica: ot.detalles_tecnicos || '',
          enlaces_compra: ot.enlaces_compra,
          imagen_url: ot.imagen_url,
          va_pintado: ot.va_pintado,
          tiene_empaque: ot.tiene_empaque
        }],
        subtotal: (ot.precio_cobrado || 0) * (ot.cantidad || 1),
        iva_porcentaje: 0,
        descuento_porcentaje: 0,
        total: (ot.precio_cobrado || 0) * (ot.cantidad || 1),
        tiempo_entrega_estimado: 'N/A',
        notas: ot.observaciones || ot.detalles_tecnicos || ''
      });
    }
  };

  const handleOpenLinksModal = (ot: OrdenTrabajo) => {
    setOtParaEditarLinks(ot);
    const existing = resolveLinksDeOT(ot, cotizaciones);
    setModalLinksList(existing.length > 0 ? existing.map(e => ({ ...e })) : [
      { id: `link-${Date.now()}`, titulo: '', url: '', costo_estimado: 0 }
    ]);
  };

  const handleAddModalLink = () => {
    setModalLinksList(prev => [
      ...prev,
      { id: `link-${Date.now()}`, titulo: '', url: '', costo_estimado: 0 }
    ]);
  };

  const handleUpdateModalLink = (index: number, field: string, value: any) => {
    setModalLinksList(prev => prev.map((l, i) => {
      if (i !== index) return l;
      const updated = { ...l, [field]: value };
      if (field === 'url' && value && (!updated.titulo || updated.titulo.trim() === '')) {
        const plat = detect3DPlatform(value);
        if (plat.name !== 'Web 3D') {
          updated.titulo = `${plat.name} - ${otParaEditarLinks?.item_nombre || 'Modelo'}`;
        }
      }
      return updated;
    }));
  };

  const handleRemoveModalLink = (index: number) => {
    setModalLinksList(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveLinksModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otParaEditarLinks || !onActualizarOT) return;

    const cleanLinks = modalLinksList
      .filter(l => l.url.trim() || l.titulo.trim())
      .map(l => ({
        id: l.id || `enl-${Date.now()}`,
        titulo: l.titulo.trim() || detect3DPlatform(l.url).name,
        url: formatExternalUrl(l.url),
        costo_estimado: Number(l.costo_estimado) || undefined
      }));

    const updatedOT: OrdenTrabajo = {
      ...otParaEditarLinks,
      enlaces_compra: cleanLinks
    };

    onActualizarOT(updatedOT);
    setOtParaEditarLinks(null);
  };

  // OTs operativas activas (excluye OTs en 'Entregado' que ya están pagadas al 100%, las cuales quedan en Finanzas)
  const ordenesOperativas = useMemo(
    () => ordenes.filter(o => !isOrdenTrabajoClosed(o, cotizaciones, ventasExpress)),
    [ordenes, cotizaciones, ventasExpress]
  );

  // Computaciones reactivas memorizadas
  const conSaldoCount = useMemo(() => {
    return ordenesOperativas.filter(o => 
      o.estado !== 'Entregado' &&
      o.estado_pago !== 'Pagado Total' && 
      ((o.saldo_pendiente ?? Math.max(0, (o.precio_cobrado || 0) - (o.abono || 0))) > 0)
    ).length;
  }, [ordenesOperativas]);

  const entregadasCount = useMemo(() => {
    return ordenesOperativas.filter(o => o.estado === 'Entregado').length;
  }, [ordenesOperativas]);

  const activasCount = useMemo(() => {
    return ordenesOperativas.filter(o => o.estado !== 'Entregado').length;
  }, [ordenesOperativas]);

  const estancadasCount = useMemo(() => {
    return ordenesOperativas.filter(
      o => o.estado !== 'Entregado' && String(o.estado) !== 'Cancelado' && calcularDiasSinActividad(o.ultima_actividad_at, o.fecha_creacion) > STALE_DAYS_THRESHOLD
    ).length;
  }, [ordenesOperativas]);

  const ordenesFiltradas = useMemo(() => {
    let base = ordenesOperativas;
    if (filtroEstado === 'todos') {
      base = ordenesOperativas.filter(o => o.estado !== 'Entregado');
    } else if (filtroEstado === 'entregadas') {
      base = ordenesOperativas.filter(o => o.estado === 'Entregado');
    } else if (filtroEstado === 'estancadas') {
      base = ordenesOperativas.filter(
        o => o.estado !== 'Entregado' && String(o.estado) !== 'Cancelado' && calcularDiasSinActividad(o.ultima_actividad_at, o.fecha_creacion) > STALE_DAYS_THRESHOLD
      );
    } else if (filtroEstado === 'con_saldo') {
      base = ordenesOperativas.filter(o => 
        o.estado !== 'Entregado' &&
        o.estado_pago !== 'Pagado Total' && 
        ((o.saldo_pendiente ?? Math.max(0, (o.precio_cobrado || 0) - (o.abono || 0))) > 0)
      );
    } else {
      base = ordenesOperativas.filter(o => o.estado === filtroEstado);
    }

    if (filtroResponsable && filtroResponsable !== 'todos') {
      return base.filter(o =>
        matchesOwnerFilter(
          resolveSaleOwnerForOT(o, cotizaciones, ventasExpress),
          filtroResponsable,
          activeOperator
        )
      );
    }
    return base;
  }, [ordenesOperativas, filtroEstado, filtroResponsable, cotizaciones, ventasExpress, activeOperator]);

  const proyectosRapidosCount = useMemo(() => {
    return ordenesOperativas.filter(o => o.es_proyecto_rapido).length;
  }, [ordenesOperativas]);

  const handleSolicitarAvanceOT = (
    otId: string,
    nuevoEstado: EstadoOT,
    extraUpdates?: Partial<OrdenTrabajo>
  ) => {
    const ot = ordenes.find(o => o.id === otId);
    if (!ot) return;
    if (extraUpdates?.estado_pago === 'Fiado / Crédito') {
      onUpdateEstado(otId, nuevoEstado, extraUpdates);
      return;
    }
    const ventaVinculada = findVentaVinculadaOT(ot);
    const rule = evaluateOtAdvance50Rule(ot, nuevoEstado, config, { ventaVinculada });
    if (
      ventaVinculada &&
      isEstadoPagoFiado(ventaVinculada.estado_pago, ventaVinculada.es_fiado) &&
      !isEstadoPagoFiado(ot.estado_pago)
    ) {
      onUpdateEstado(otId, nuevoEstado, {
        ...(extraUpdates || {}),
        estado_pago: 'Fiado / Crédito'
      });
      return;
    }
    if (rule.bloquea) {
      const fechaPre = ventaVinculada?.fecha_prometida_pago;
      const fechaResuelta = resolveFiadoFechaPrometida(fechaPre);
      setNotaAuthFiado(`Autorizado por ${activeOperator || 'Taller'}`);
      setFechaPrometidaFiado(fechaResuelta);
      setOtPendienteAutorizacionFiado({
        ot,
        nuevoEstado,
        extraUpdates,
        fechaPrometida: fechaResuelta,
        tieneFechaPreestablecida: Boolean(fechaPre && /^\d{4}-\d{2}-\d{2}/.test(fechaPre.trim())),
        motivo:
          rule.motivoBloqueo ||
          `No se puede pasar a "${nuevoEstado}" porque la orden no tiene pago suficiente.`
      });
      return;
    }
    onUpdateEstado(otId, nuevoEstado, extraUpdates);
  };

  const handleConfirmarAutorizacionFiado = () => {
    if (!otPendienteAutorizacionFiado) return;
    const { ot, nuevoEstado, extraUpdates, fechaPrometida } = otPendienteAutorizacionFiado;
    const ventaVinculada = findVentaVinculadaOT(ot);
    const fechaFinal = resolveFiadoFechaPrometida(
      fechaPrometidaFiado || fechaPrometida || ventaVinculada?.fecha_prometida_pago
    );
    const fechaAuth = new Date().toLocaleDateString('es-CO');
    const authMark = `[🤝 Autorizado a Fiado (${fechaAuth}) por ${activeOperator || 'Taller'} | Compromiso: ${fechaFinal}: ${notaAuthFiado.trim() || 'Sin nota'}]`;
    const detallesConAuth = [ot.detalles_tecnicos, authMark].filter(Boolean).join('\n');

    onUpdateEstado(
      ot.id,
      nuevoEstado,
      {
        ...(extraUpdates || {}),
        estado_pago: 'Fiado / Crédito',
        detalles_tecnicos: detallesConAuth
      },
      { fechaPrometidaFiado: fechaFinal }
    );
    toast.warning(`🤝 ${ot.numero_ot} marcada como Fiado / Crédito (fecha pago: ${fechaFinal}) y avanzada a "${nuevoEstado}". No volverá a pedir confirmación.`);
    setOtPendienteAutorizacionFiado(null);
  };

  const handleCerrarAutorizacionFiado = () => {
    setOtPendienteAutorizacionFiado(null);
  };

  return {
    filtroEstado,
    setFiltroEstado,
    filtroResponsable,
    setFiltroResponsable,
    entregadasCount,
    activasCount,
    estancadasCount,
    conSaldoCount,
    vistaModo,
    setVistaModo,
    copiedOtId,
    notifEliminacion,
    otParaTransicion,
    configHandoffTransicion,
    siguienteEstadoTransicion,
    handleAbrirTransicionModal,
    handleConfirmarTransicionModal,
    handleCerrarTransicionModal,
    otPendienteAutorizacionFiado,
    notaAuthFiado,
    setNotaAuthFiado,
    fechaPrometidaFiado,
    setFechaPrometidaFiado,
    handleSolicitarAvanceOT,
    handleConfirmarAutorizacionFiado,
    handleCerrarAutorizacionFiado,
    showModalRapido,
    setShowModalRapido,
    fotoUrlRapida,
    setFotoUrlRapida,
    isProcessingImg,
    nombreItemRapido,
    setNombreItemRapido,
    clienteNombreRapido,
    setClienteNombreRapido,
    clienteTelefonoRapido,
    setClienteTelefonoRapido,
    alturaSeleccionada,
    setAlturaSeleccionada,
    crearCobroPOS,
    setCrearCobroPOS,
    fileInputRef,
    otParaSTL,
    setOtParaSTL,
    inputStlUrl,
    setInputStlUrl,
    inputStlVersion,
    setInputStlVersion,
    inputStlEstado,
    setInputStlEstado,
    selectedCotizacionForModal,
    setSelectedCotizacionForModal,
    otParaEditarLinks,
    setOtParaEditarLinks,
    modalLinksList,
    copiedLinkId,
    otParaPago,
    setOtParaPago,
    otParaEliminar,
    setOtParaEliminar,
    ordenesFiltradas,
    proyectosRapidosCount,
    handleConfirmarEliminarOT,
    handleConfirmarPagoOT,
    handleCopyTrackingLink,
    handleNotificarCliente,
    handleHandoffPorRol,
    handleImageUpload,
    handleGuardarProyectoRapido,
    handleOpenModalSTL,
    handleGuardarSTL,
    handleCopyLink,
    handleOpenCotizacionModal,
    handleOpenLinksModal,
    handleAddModalLink,
    handleUpdateModalLink,
    handleRemoveModalLink,
    handleSaveLinksModal
  };
}
