import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  Eye,
  Handshake,
  History,
  Lock,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { DatosPagoRegistro, EstadoPago, PaymentRecord } from '../../types';
import { isEstadoPagoFiado } from '../../services/operationalRulesService';
import { CloudSyncService } from '../../services/cloudSyncService';
import {
  deleteUnusedDraftProof,
  isImageProofRef,
} from '../../services/paymentProofStorageService';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgModal,
  WjgNumberInput,
  toast,
} from '../ui';
import { ComprobantePagoUploader } from '../payments/ComprobantePagoUploader';
import { ComprobanteLightboxModal } from '../payments/ComprobanteLightboxModal';
import {
  buildInitialPaymentModalState,
  computeEffectivePaymentValues,
  shouldInitializePaymentModal,
} from '../payments/paymentModalState';

export interface ContextoEntidadPago {
  tipo: 'cotizacion' | 'pos' | 'ot' | 'cuenta';
  cotizacion_id?: string;
  pos_venta_id?: string;
  orden_trabajo_id?: string;
  cuenta_cobro_id?: string;
  numero_doc?: string;
}

interface ModalRegistrarPagoProps {
  isOpen: boolean;
  onClose: () => void;
  entityKey?: string;
  contextoEntidad?: ContextoEntidadPago;
  titulo?: string;
  subtitulo?: string;
  referenciaDoc: string; // ej: "Cot: 26-074", "POS-015" o "OT-0012"
  clienteNombre: string;
  clienteTelefono?: string;
  montoTotal: number;
  pagoActual?: {
    estado_pago?: EstadoPago;
    abono?: number;
    saldo_pendiente?: number;
    metodo_pago?: string;
    comprobante_pago?: string;
    referencia_pago?: string;
    comprobante_url?: string;
    fecha_prometida_pago?: string;
  };
  esAprobacionCotizacion?: boolean;
  mostrarFechaPrometida?: boolean;
  canManagePayments?: boolean;
  canReversePayments?: boolean;
  onConfirmarPago: (
    datos: DatosPagoRegistro,
    accion: 'aprobar_y_taller' | 'solo_guardar'
  ) => void;
}

const METODOS_DISPONIBLES = [
  { id: 'Bre-B', label: 'Bre-B (Llave Única)', color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.18)' },
  { id: 'Nequi', label: 'Nequi', color: '#c026d3', bg: 'rgba(192, 38, 211, 0.15)' },
  { id: 'Efectivo', label: 'Efectivo', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' },
  { id: 'Transferencia', label: 'Transferencia', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)' },
  { id: 'Tarjeta / Datáfono', label: 'Tarjeta / Datáfono', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.15)' },
];

export const ModalRegistrarPago: React.FC<ModalRegistrarPagoProps> = ({
  isOpen,
  onClose,
  entityKey,
  contextoEntidad,
  titulo = 'Registrar Estado de Pago',
  subtitulo,
  referenciaDoc,
  clienteNombre,
  montoTotal,
  pagoActual,
  esAprobacionCotizacion = false,
  mostrarFechaPrometida,
  canManagePayments = true,
  canReversePayments = true,
  onConfirmarPago,
}) => {
  const effectiveEntityKey = entityKey || `${contextoEntidad?.tipo || 'doc'}-${referenciaDoc}`;
  const lastInitKeyRef = useRef<string | null>(null);
  const initialSnapshotRef = useRef<{ referencia: string; comprobanteUrl: string | null }>({
    referencia: '',
    comprobanteUrl: null,
  });

  const initialComputed = useMemo(
    () =>
      buildInitialPaymentModalState({
        montoTotal,
        pagoActual,
        esAprobacionCotizacion,
      }),
    // Solo como estado inicial de montaje; las reinicializaciones están gobernadas por lastInitKeyRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [tipoPago, setTipoPago] = useState<EstadoPago>(initialComputed.tipoPago);
  const [modoIngreso, setModoIngreso] = useState<'incremental' | 'acumulado'>(initialComputed.modoIngreso);
  const [montoIncremental, setMontoIncremental] = useState<number>(initialComputed.montoIncremental);
  const [montoAbono, setMontoAbono] = useState<number>(initialComputed.montoAbono);
  const [metodoPago, setMetodoPago] = useState<string>(initialComputed.metodoPago);
  const [referenciaPago, setReferenciaPago] = useState<string>(initialComputed.referencia);
  const [comprobanteUrl, setComprobanteUrl] = useState<string | null>(initialComputed.comprobanteUrl);
  const [fechaPrometida, setFechaPrometida] = useState<string>(initialComputed.fechaPrometida);
  const [copiadoLlave, setCopiadoLlave] = useState<boolean>(false);

  // Historial de abonos y soportes previos
  const [abonosPrevios, setAbonosPrevios] = useState<PaymentRecord[]>([]);
  const [loadingHistorial, setLoadingHistorial] = useState<boolean>(false);
  const [historialAbierto, setHistorialAbierto] = useState<boolean>(false);
  const [soporteLightbox, setSoporteLightbox] = useState<PaymentRecord | null>(null);

  // FIX DEFINITIVO BUG "PAGO TOTAL": solo inicializar al abrir o cambiar de entidad, jamás en re-renders por Realtime o props nuevas
  useEffect(() => {
    if (!isOpen) {
      lastInitKeyRef.current = null;
      return;
    }

    if (
      !shouldInitializePaymentModal({
        isOpen,
        entityKey: effectiveEntityKey,
        lastInitKey: lastInitKeyRef.current,
      })
    ) {
      return;
    }

    lastInitKeyRef.current = effectiveEntityKey;
    const init = buildInitialPaymentModalState({
      montoTotal,
      pagoActual,
      esAprobacionCotizacion,
    });

    setTipoPago(init.tipoPago);
    setModoIngreso(init.modoIngreso);
    setMontoIncremental(init.montoIncremental);
    setMontoAbono(init.montoAbono);
    setMetodoPago(init.metodoPago);
    setReferenciaPago(init.referencia);
    setComprobanteUrl(init.comprobanteUrl);
    setFechaPrometida(init.fechaPrometida);
    setCopiadoLlave(false);
    setHistorialAbierto(false);
    initialSnapshotRef.current = {
      referencia: init.initialReferencia,
      comprobanteUrl: init.initialComprobanteUrl,
    };
  }, [isOpen, effectiveEntityKey, montoTotal, pagoActual, esAprobacionCotizacion]);

  // Consultar abonos/comprobantes previos del pedido cuando se abre el modal
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const hasFilter = Boolean(
      contextoEntidad?.cotizacion_id ||
        contextoEntidad?.pos_venta_id ||
        contextoEntidad?.orden_trabajo_id ||
        contextoEntidad?.cuenta_cobro_id ||
        contextoEntidad?.numero_doc ||
        referenciaDoc
    );
    if (!hasFilter) return;

    setLoadingHistorial(true);
    CloudSyncService.fetchPayments({
      cotizacion_id: contextoEntidad?.cotizacion_id,
      pos_venta_id: contextoEntidad?.pos_venta_id,
      orden_trabajo_id: contextoEntidad?.orden_trabajo_id,
      cuenta_cobro_id: contextoEntidad?.cuenta_cobro_id,
      numero_doc: contextoEntidad?.numero_doc || referenciaDoc,
    })
      .then(list => {
        if (!cancelled) setAbonosPrevios(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setAbonosPrevios([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistorial(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    effectiveEntityKey,
    contextoEntidad?.cotizacion_id,
    contextoEntidad?.pos_venta_id,
    contextoEntidad?.orden_trabajo_id,
    contextoEntidad?.cuenta_cobro_id,
    contextoEntidad?.numero_doc,
    referenciaDoc,
  ]);

  const abonoPrevioExistente = Math.max(0, Number(pagoActual?.abono) || 0);
  const tieneAbonoPrevio = abonoPrevioExistente > 0 && abonoPrevioExistente < montoTotal;
  const saldoRestantePrevio = Math.max(0, montoTotal - abonoPrevioExistente);
  const eraFiadoPrevio = isEstadoPagoFiado(pagoActual?.estado_pago);

  const { abonoEfectivo, saldoPendiente, estadoPagoFinal } = computeEffectivePaymentValues({
    tipoPago,
    montoTotal,
    abonoPrevioExistente,
    tieneAbonoPrevio,
    modoIngreso,
    montoIncremental,
    montoAbono,
    eraFiadoPrevio,
  });

  const esReversion = abonoEfectivo < abonoPrevioExistente;
  const bloqueoPorPermiso = !canManagePayments || (esReversion && !canReversePayments);

  const falta50AlAprobar =
    esAprobacionCotizacion &&
    montoTotal > 0 &&
    saldoPendiente > 0 &&
    abonoEfectivo < Math.round(montoTotal * 0.5);

  const requiereFechaPrometida =
    saldoPendiente > 0 &&
    (tipoPago === 'Fiado / Crédito' ||
      estadoPagoFinal === 'Fiado / Crédito' ||
      Boolean(mostrarFechaPrometida) ||
      contextoEntidad?.tipo === 'pos');

  const handleCopiarLlaveBreB = () => {
    navigator.clipboard.writeText('0090778625');
    setCopiadoLlave(true);
    toast.success('Llave Bre-B (0090778625) copiada al portapapeles');
    setTimeout(() => setCopiadoLlave(false), 2500);
  };

  const handleSetPorcentaje = (pct: number) => {
    const calc = Math.round((montoTotal * pct) / 100);
    setMontoAbono(calc);
    setTipoPago(eraFiadoPrevio || tipoPago === 'Fiado / Crédito' ? 'Fiado / Crédito' : 'Abono Parcial');
  };

  const handleSelectTipo = (tipo: EstadoPago) => {
    setTipoPago(tipo);
    if (tipo === 'Pagado Total') {
      setMontoAbono(montoTotal);
      setMontoIncremental(saldoRestantePrevio);
    } else if (tipo === 'Pendiente') {
      setMontoAbono(0);
      setMontoIncremental(0);
    } else if (tipo === 'Fiado / Crédito') {
      if (abonoPrevioExistente > 0) {
        setMontoAbono(abonoPrevioExistente);
        setMontoIncremental(0);
      } else {
        setMontoAbono(0);
        setMontoIncremental(0);
      }
    } else if (montoAbono === 0 || montoAbono >= montoTotal) {
      setMontoAbono(Math.round(montoTotal * 0.5));
      setMontoIncremental(Math.round(saldoRestantePrevio * 0.5));
    }
  };

  const handleCerrarSinGuardar = () => {
    const initialUrl = initialSnapshotRef.current.comprobanteUrl;
    if (comprobanteUrl && comprobanteUrl !== initialUrl) {
      void deleteUnusedDraftProof(comprobanteUrl);
    }
    onClose();
  };

  const handleConfirmar = (accion: 'aprobar_y_taller' | 'solo_guardar') => {
    if (bloqueoPorPermiso) {
      toast.error('Tu usuario actual no tiene permisos administrativos para esta operación de pago.');
      return;
    }

    const estadoAlConfirmar: EstadoPago =
      accion === 'aprobar_y_taller' && falta50AlAprobar
        ? 'Fiado / Crédito'
        : estadoPagoFinal;

    const refClean = referenciaPago.trim();
    const initialRef = initialSnapshotRef.current.referencia.trim();
    const initialComp = initialSnapshotRef.current.comprobanteUrl;
    const soporteModificado =
      refClean !== initialRef || (comprobanteUrl || null) !== (initialComp || null);

    const payload: DatosPagoRegistro = {
      estado_pago: estadoAlConfirmar,
      abono: abonoEfectivo,
      saldo_pendiente: saldoPendiente,
      metodo_pago: abonoEfectivo <= 0 && estadoAlConfirmar !== 'Pagado Total' ? undefined : metodoPago,
      referencia_pago: refClean || undefined,
      comprobante_url: comprobanteUrl,
      comprobante_pago: refClean || comprobanteUrl || undefined,
      fecha_prometida_pago: saldoPendiente > 0 && fechaPrometida ? fechaPrometida : undefined,
      soporte_modificado: soporteModificado,
    };

    onConfirmarPago(payload, accion);
    onClose();
  };

  const footerContent = (
    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', width: '100%' }}>
      {esAprobacionCotizacion ? (
        <>
          <WjgButton
            type="button"
            variant="primary"
            disabled={bloqueoPorPermiso}
            leftIcon={<Sparkles size={16} />}
            rightIcon={<ArrowRight size={15} />}
            onClick={() => handleConfirmar('aprobar_y_taller')}
            style={{
              flex: 1,
              background: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
              borderColor: 'var(--brand-cyan)',
              fontWeight: 800,
            }}
          >
            Aprobar y Enviar a Taller
          </WjgButton>

          <WjgButton
            type="button"
            variant="secondary"
            disabled={bloqueoPorPermiso}
            onClick={() => handleConfirmar('solo_guardar')}
            title="Guarda el pago y marca como Aceptada/Facturada sin redirigir al taller"
          >
            Solo Guardar Pago
          </WjgButton>
        </>
      ) : (
        <>
          <WjgButton
            type="button"
            variant="secondary"
            onClick={handleCerrarSinGuardar}
          >
            Cancelar
          </WjgButton>

          <WjgButton
            type="button"
            variant={esReversion ? 'warning' : 'save'}
            disabled={bloqueoPorPermiso}
            leftIcon={<CheckCircle2 size={16} />}
            onClick={() => handleConfirmar('solo_guardar')}
            style={{ flex: 1 }}
          >
            {esReversion ? 'Aplicar Corrección de Pago' : 'Guardar Estado de Pago'}
          </WjgButton>
        </>
      )}
    </div>
  );

  return (
    <>
      <WjgModal
        isOpen={isOpen}
        onClose={handleCerrarSinGuardar}
        title={titulo}
        subtitle={subtitulo || `${referenciaDoc} • Cliente: ${clienteNombre}`}
        icon={<CreditCard size={20} color="#38bdf8" />}
        maxWidth="590px"
        footer={footerContent}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Resumen del Monto Total */}
          <div
            style={{
              background: 'rgba(0, 0, 0, 0.35)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Valor Total del Pedido
              </span>
              <div className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>
                ${montoTotal.toLocaleString('es-CO')} <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>COP</span>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Documento</span>
              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff' }}>{referenciaDoc}</div>
            </div>
          </div>

          {/* Banner Informativo si ya cuenta con abono previo */}
          {tieneAbonoPrevio && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.12) 0%, rgba(16, 185, 129, 0.12) 100%)',
                border: '1px solid rgba(6, 182, 212, 0.35)',
                borderRadius: '12px',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Abono previo registrado:
                  </span>
                  <div className="tabular-nums" style={{ fontSize: '1rem', fontWeight: 800, color: '#38bdf8' }}>
                    ${abonoPrevioExistente.toLocaleString('es-CO')} COP
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Saldo pendiente actual:
                  </span>
                  <div className="tabular-nums" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fbbf24' }}>
                    ${saldoRestantePrevio.toLocaleString('es-CO')} COP
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSelectTipo('Pagado Total')}
                style={{
                  background: tipoPago === 'Pagado Total' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.18)',
                  border: '1.5px solid #10b981',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: '#6ee7b7',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease',
                }}
              >
                <CheckCircle2 size={16} />
                <span>✨ Liquidar Saldo Completo de ${saldoRestantePrevio.toLocaleString('es-CO')} COP (100% Pagado)</span>
              </button>
            </div>
          )}

          {/* Selector de los 4 Estados de Pago */}
          <div>
            <label style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)', display: 'block', marginBottom: '8px' }}>
              ¿En qué estado de pago se encuentra este pedido?
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '8px' }}>
              <button
                type="button"
                onClick={() => handleSelectTipo('Pendiente')}
                style={{
                  background: tipoPago === 'Pendiente' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(255, 255, 255, 0.03)',
                  border: `1.5px solid ${tipoPago === 'Pendiente' ? '#ef4444' : 'var(--border-subtle)'}`,
                  borderRadius: '10px',
                  padding: '10px 8px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <div
                  style={{
                    background: tipoPago === 'Pendiente' ? '#ef4444' : 'rgba(239, 68, 68, 0.2)',
                    color: '#fff',
                    borderRadius: '50%',
                    width: '26px',
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Clock size={14} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: tipoPago === 'Pendiente' ? '#fca5a5' : 'var(--text-muted)' }}>
                  Sin Pago
                </span>
                <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>Pendiente 100%</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTipo('Abono Parcial')}
                style={{
                  background: tipoPago === 'Abono Parcial' ? 'rgba(245, 158, 11, 0.18)' : 'rgba(255, 255, 255, 0.03)',
                  border: `1.5px solid ${tipoPago === 'Abono Parcial' ? '#f59e0b' : 'var(--border-subtle)'}`,
                  borderRadius: '10px',
                  padding: '10px 8px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <div
                  style={{
                    background: tipoPago === 'Abono Parcial' ? '#f59e0b' : 'rgba(245, 158, 11, 0.2)',
                    color: '#fff',
                    borderRadius: '50%',
                    width: '26px',
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DollarSign size={14} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: tipoPago === 'Abono Parcial' ? '#fcd34d' : 'var(--text-muted)' }}>
                  Abono Parcial
                </span>
                <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                  {tieneAbonoPrevio ? 'Nuevo abono / ajuste' : 'Anticipo parcial'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTipo('Fiado / Crédito')}
                style={{
                  background: tipoPago === 'Fiado / Crédito' ? 'rgba(168, 85, 247, 0.22)' : 'rgba(255, 255, 255, 0.03)',
                  border: `1.5px solid ${tipoPago === 'Fiado / Crédito' ? '#a855f7' : 'var(--border-subtle)'}`,
                  borderRadius: '10px',
                  padding: '10px 8px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <div
                  style={{
                    background: tipoPago === 'Fiado / Crédito' ? '#a855f7' : 'rgba(168, 85, 247, 0.22)',
                    color: '#fff',
                    borderRadius: '50%',
                    width: '26px',
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Handshake size={14} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: tipoPago === 'Fiado / Crédito' ? '#e9d5ff' : 'var(--text-muted)' }}>
                  Fiado / Crédito
                </span>
                <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>Con fecha pactada</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTipo('Pagado Total')}
                style={{
                  background: tipoPago === 'Pagado Total' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255, 255, 255, 0.03)',
                  border: `1.5px solid ${tipoPago === 'Pagado Total' ? '#10b981' : 'var(--border-subtle)'}`,
                  borderRadius: '10px',
                  padding: '10px 8px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <div
                  style={{
                    background: tipoPago === 'Pagado Total' ? '#10b981' : 'rgba(16, 185, 129, 0.2)',
                    color: '#fff',
                    borderRadius: '50%',
                    width: '26px',
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CheckCircle2 size={14} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: tipoPago === 'Pagado Total' ? '#6ee7b7' : 'var(--text-muted)' }}>
                  Pago Total
                </span>
                <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>100% Pagado ($0)</span>
              </button>
            </div>
          </div>

          {/* Resumen destacado cuando está en Pago Total */}
          {tipoPago === 'Pagado Total' && (
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                borderRadius: '12px',
                padding: '12px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#6ee7b7' }}>
                  LIQUIDACIÓN TOTAL 100%
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-main)' }}>
                  {tieneAbonoPrevio
                    ? `Ingresa hoy $${saldoRestantePrevio.toLocaleString('es-CO')} COP para completar $${montoTotal.toLocaleString('es-CO')} COP.`
                    : `Se registrará el pago completo de $${montoTotal.toLocaleString('es-CO')} COP.`}
                </div>
              </div>
              <WjgBadge variant="success">Saldo: $0 COP</WjgBadge>
            </div>
          )}

          {/* Detalle si es Abono Parcial o Fiado / Crédito */}
          {(tipoPago === 'Abono Parcial' || tipoPago === 'Fiado / Crédito') && (
            <div
              style={{
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: '12px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {tieneAbonoPrevio ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fbbf24' }}>
                      ¿Cómo deseas ingresar este pago?
                    </span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setModoIngreso('incremental')}
                        style={{
                          background: modoIngreso === 'incremental' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                          border: `1px solid ${modoIngreso === 'incremental' ? '#f59e0b' : 'var(--border-subtle)'}`,
                          borderRadius: '6px',
                          padding: '3px 8px',
                          fontSize: '0.72rem',
                          fontWeight: modoIngreso === 'incremental' ? 700 : 500,
                          color: modoIngreso === 'incremental' ? '#fbbf24' : 'var(--text-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        💵 Dinero recibido hoy
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoIngreso('acumulado')}
                        style={{
                          background: modoIngreso === 'acumulado' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                          border: `1px solid ${modoIngreso === 'acumulado' ? '#f59e0b' : 'var(--border-subtle)'}`,
                          borderRadius: '6px',
                          padding: '3px 8px',
                          fontSize: '0.72rem',
                          fontWeight: modoIngreso === 'acumulado' ? 700 : 500,
                          color: modoIngreso === 'acumulado' ? '#fbbf24' : 'var(--text-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        📊 Abono total acumulado
                      </button>
                    </div>
                  </div>

                  {modoIngreso === 'incremental' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          Monto que el cliente está pagando <strong>HOY</strong>:
                        </span>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleSelectTipo('Pagado Total')}
                            style={{ fontSize: '0.72rem', padding: '3px 8px', color: '#6ee7b7' }}
                          >
                            Pagar saldo completo (${saldoRestantePrevio.toLocaleString('es-CO')})
                          </button>
                          {saldoRestantePrevio > 10000 && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setMontoIncremental(Math.round(saldoRestantePrevio / 2))}
                              style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                            >
                              50% (${Math.round(saldoRestantePrevio / 2).toLocaleString('es-CO')})
                            </button>
                          )}
                        </div>
                      </div>

                      <WjgNumberInput
                        value={montoIncremental}
                        onChange={setMontoIncremental}
                        baseValue={0}
                        min={0}
                        max={saldoRestantePrevio}
                        prefix="+$"
                        prefixStyle={{ color: '#fbbf24', fontWeight: 800 }}
                        inputMode="numeric"
                        placeholder={`Ej: ${saldoRestantePrevio}`}
                        inputStyle={{
                          paddingLeft: '32px',
                          fontSize: '1.1rem',
                          fontWeight: 800,
                          color: '#fbbf24',
                          borderColor: 'rgba(245, 158, 11, 0.6)',
                        }}
                      />

                      <div
                        style={{
                          background: 'rgba(0,0,0,0.25)',
                          borderRadius: '8px',
                          padding: '8px 10px',
                          fontSize: '0.78rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Abonado antes + recibido hoy:</span>
                          <span className="tabular-nums" style={{ fontWeight: 700, color: '#38bdf8' }}>
                            ${abonoPrevioExistente.toLocaleString('es-CO')} + ${Math.max(0, montoIncremental).toLocaleString('es-CO')} = ${abonoEfectivo.toLocaleString('es-CO')} COP
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Saldo final restante:</span>
                          <span className="tabular-nums" style={{ fontWeight: 800, color: saldoPendiente <= 0 ? '#34d399' : '#f87171' }}>
                            ${saldoPendiente.toLocaleString('es-CO')} COP {saldoPendiente <= 0 && '✨ (¡Liquidado 100%!)'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Monto total acumulado que habrá abonado:
                      </label>
                      <WjgNumberInput
                        value={montoAbono}
                        onChange={setMontoAbono}
                        baseValue={0}
                        min={0}
                        max={montoTotal}
                        prefix="$"
                        prefixStyle={{ color: '#fbbf24', fontWeight: 800 }}
                        inputMode="numeric"
                        inputStyle={{
                          paddingLeft: '28px',
                          fontSize: '1.05rem',
                          fontWeight: 700,
                          color: '#fbbf24',
                          borderColor: 'rgba(245, 158, 11, 0.5)',
                        }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fbbf24' }}>
                      Monto del Abono / Anticipo
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Selección rápida:</span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {[50, 30, 70].map(pct => {
                      const valPct = Math.round((montoTotal * pct) / 100);
                      const isPctActive = montoAbono === valPct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleSetPorcentaje(pct)}
                          style={{
                            background: isPctActive ? 'rgba(245, 158, 11, 0.25)' : undefined,
                            borderColor: isPctActive ? '#f59e0b' : undefined,
                            color: isPctActive ? '#fbbf24' : undefined,
                            fontWeight: pct === 50 ? 700 : 600,
                            fontSize: '0.76rem',
                          }}
                        >
                          {pct === 50 ? '⭐ ' : ''}
                          {pct}% (${valPct.toLocaleString('es-CO')})
                        </button>
                      );
                    })}
                  </div>

                  <WjgNumberInput
                    value={montoAbono}
                    onChange={setMontoAbono}
                    baseValue={0}
                    min={0}
                    max={montoTotal}
                    prefix="$"
                    prefixStyle={{ color: '#fbbf24', fontWeight: 800 }}
                    inputMode="numeric"
                    placeholder="Ingresa el valor recibido"
                    inputStyle={{
                      paddingLeft: '28px',
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      color: '#fbbf24',
                      borderColor: 'rgba(245, 158, 11, 0.5)',
                    }}
                  />
                </>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '8px',
                  borderTop: '1px dashed rgba(245, 158, 11, 0.3)',
                  fontSize: '0.85rem',
                }}
              >
                <span style={{ color: 'var(--text-muted)' }}>Saldo restante por cobrar:</span>
                <span className="tabular-nums" style={{ fontWeight: 800, color: saldoPendiente <= 0 ? '#34d399' : '#f87171', fontSize: '0.98rem' }}>
                  ${saldoPendiente.toLocaleString('es-CO')} COP {saldoPendiente <= 0 && '✨'}
                </span>
              </div>
            </div>
          )}

          {/* Fecha pactada de pago cuando hay saldo pendiente en Fiado o POS */}
          {requiereFechaPrometida && (
            <div
              style={{
                background: 'rgba(168, 85, 247, 0.08)',
                border: '1px solid rgba(168, 85, 247, 0.3)',
                borderRadius: '10px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <label style={{ fontSize: '0.76rem', fontWeight: 700, color: '#d8b4fe', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Calendar size={14} />
                <span>Fecha pactada de pago del saldo (${saldoPendiente.toLocaleString('es-CO')} COP)</span>
              </label>
              <input
                type="date"
                className="form-input"
                value={fechaPrometida}
                onChange={e => setFechaPrometida(e.target.value)}
                style={{ fontSize: '0.84rem' }}
              />
            </div>
          )}

          {/* Medio de Pago y Comprobante (Referencia + Imagen Privada) */}
          {(tipoPago === 'Pagado Total' || abonoEfectivo > 0) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)', display: 'block', marginBottom: '8px' }}>
                  Medio de Pago Utilizado
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: '8px' }}>
                  {METODOS_DISPONIBLES.map(m => {
                    const isSelected = metodoPago === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMetodoPago(m.id)}
                        style={{
                          background: isSelected ? m.bg : 'rgba(255, 255, 255, 0.03)',
                          border: `1.5px solid ${isSelected ? m.color : 'var(--border-subtle)'}`,
                          borderRadius: '8px',
                          padding: '8px 10px',
                          color: isSelected ? '#fff' : 'var(--text-muted)',
                          fontWeight: isSelected ? 700 : 500,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          justifyContent: 'center',
                        }}
                      >
                        <Smartphone size={13} color={m.color} />
                        <span>{m.id}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Llave Bre-B */}
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.12) 0%, rgba(14, 165, 233, 0.05) 100%)',
                  border: '1px solid rgba(6, 182, 212, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      background: '#06b6d4',
                      color: '#000',
                      fontWeight: 900,
                      fontSize: '0.7rem',
                      padding: '3px 7px',
                      borderRadius: '6px',
                    }}
                  >
                    BRE-B
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Llave de transferencia / Identificador único:</div>
                    <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.8px' }}>
                      0090778625
                    </div>
                  </div>
                </div>

                <WjgButton
                  type="button"
                  size="sm"
                  variant={copiadoLlave ? 'save' : 'cyan'}
                  leftIcon={copiadoLlave ? <CheckCircle2 size={13} /> : <Copy size={13} />}
                  onClick={handleCopiarLlaveBreB}
                  style={{ minHeight: '32px' }}
                >
                  {copiadoLlave ? '¡Copiada!' : 'Copiar llave'}
                </WjgButton>
              </div>

              {/* N° de Referencia + Imagen Privada */}
              <ComprobantePagoUploader
                referencia={referenciaPago}
                onReferenciaChange={setReferenciaPago}
                comprobanteUrl={comprobanteUrl}
                onComprobanteUrlChange={setComprobanteUrl}
                metodoPago={metodoPago}
                contextTag={contextoEntidad?.numero_doc || referenciaDoc}
                enablePaste={isOpen}
                disabled={!canManagePayments}
              />
            </div>
          )}

          {/* Alerta de Reversión */}
          {esReversion && (
            <WjgAlertBanner tone="warning" icon={<AlertTriangle size={16} />} title="Reversión / Ajuste a la baja detectado">
              El abono bajará de ${abonoPrevioExistente.toLocaleString('es-CO')} a ${abonoEfectivo.toLocaleString('es-CO')} COP.
              El registro anterior (con su referencia e imagen) quedará archivado automáticamente en el historial contable.
              {!canReversePayments && ' Tu rol actual no tiene permisos para aplicar reversiones.'}
            </WjgAlertBanner>
          )}

          {!canManagePayments && (
            <WjgAlertBanner tone="danger" icon={<Lock size={16} />} title="Acceso restringido">
              Solo los administradores de área autorizados pueden registrar o modificar pagos.
            </WjgAlertBanner>
          )}

          {falta50AlAprobar && (
            <WjgAlertBanner tone="info" icon={<Handshake size={16} />}>
              <strong>Sin anticipo del 50%:</strong> al aprobar y enviar a Taller pasará automáticamente a{' '}
              <strong>Fiado / Crédito</strong> y no volverá a pedir autorización al avanzar de fase.
            </WjgAlertBanner>
          )}

          {/* Historial de Abonos y Soportes Previos del Pedido */}
          {(loadingHistorial || abonosPrevios.length > 0) && (
            <div
              style={{
                borderRadius: '10px',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(15, 23, 42, 0.45)',
                padding: '10px 12px',
              }}
            >
              <button
                type="button"
                onClick={() => setHistorialAbierto(v => !v)}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  color: 'var(--brand-cyan)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <History size={14} />
                  {loadingHistorial
                    ? 'Cargando soportes previos...'
                    : `Abonos y soportes previos (${abonosPrevios.length})`}
                </span>
                {historialAbierto ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {historialAbierto && abonosPrevios.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                  {abonosPrevios.map(ab => (
                    <div
                      key={ab.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                        padding: '7px 9px',
                        borderRadius: '8px',
                        background: 'rgba(2, 6, 23, 0.55)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        fontSize: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong className="tabular-nums" style={{ color: '#34d399' }}>
                            +${Number(ab.monto || 0).toLocaleString('es-CO')} COP
                          </strong>
                          <WjgBadge variant="purple">{ab.metodo_pago}</WjgBadge>
                          {ab.referencia_pago && <WjgBadge variant="cyan">Ref: {ab.referencia_pago}</WjgBadge>}
                        </div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                          {(ab.fecha_pago || ab.created_at || '').slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>

                      {isImageProofRef(ab.comprobante_url) && (
                        <WjgButton
                          type="button"
                          size="sm"
                          variant="cyan"
                          leftIcon={<Eye size={12} />}
                          onClick={() => setSoporteLightbox(ab)}
                          style={{ minHeight: '28px', fontSize: '0.7rem' }}
                        >
                          Ver soporte
                        </WjgButton>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Resumen Final de la Transacción */}
          <div
            style={{
              background: 'rgba(0, 0, 0, 0.45)',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.84rem',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>ESTADO QUE SE GUARDARÁ:</div>
              <div
                style={{
                  fontWeight: 800,
                  color:
                    estadoPagoFinal === 'Pagado Total'
                      ? '#34d399'
                      : estadoPagoFinal === 'Fiado / Crédito'
                      ? '#d8b4fe'
                      : estadoPagoFinal === 'Abono Parcial'
                      ? '#fbbf24'
                      : '#f87171',
                }}
              >
                {estadoPagoFinal === 'Pagado Total' && '🟢 PAGADO TOTAL (100%)'}
                {estadoPagoFinal === 'Fiado / Crédito' && `🤝 FIADO / CRÉDITO (Abono: $${abonoEfectivo.toLocaleString('es-CO')})`}
                {estadoPagoFinal === 'Abono Parcial' && `🟡 ABONO PARCIAL: $${abonoEfectivo.toLocaleString('es-CO')}`}
                {estadoPagoFinal === 'Pendiente' && '🔴 SIN PAGO / PENDIENTE'}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>DEUDA PENDIENTE:</div>
              <div className="tabular-nums" style={{ fontWeight: 800, color: saldoPendiente > 0 ? '#f87171' : '#34d399', fontSize: '0.94rem' }}>
                ${saldoPendiente.toLocaleString('es-CO')}
              </div>
            </div>
          </div>
        </div>
      </WjgModal>

      <ComprobanteLightboxModal
        isOpen={Boolean(soporteLightbox)}
        onClose={() => setSoporteLightbox(null)}
        comprobanteRef={soporteLightbox?.comprobante_url}
        referencia={soporteLightbox?.referencia_pago}
        monto={soporteLightbox?.monto}
        metodo={soporteLightbox?.metodo_pago}
        fecha={soporteLightbox?.fecha_pago || soporteLightbox?.created_at}
        titulo={`Comprobante • ${referenciaDoc}`}
      />
    </>
  );
};
