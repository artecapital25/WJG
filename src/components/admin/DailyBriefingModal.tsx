import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Send, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  DollarSign, 
  Package, 
  Copy, 
  RefreshCw,
  Sun,
  Zap,
  Users
} from 'lucide-react';
import {
  ConfiguracionTaller,
  Cotizacion,
  OrdenTrabajo,
  WhatsAppHealthStatus,
  WhatsAppPingResult,
  DailyBriefingData
} from '../../types';
import type { VentaExpress } from '../../types/pos';
import { UsuarioTaller } from '../../types/usuarios.types';
import { supabase, isSupabaseConfigured } from '../../services/supabaseClient';
import { WhatsAppNotificationService } from '../../services/whatsappNotificationService';
import {
  MessagingHubService,
  getTeamContacts,
  resolveGroupDestination
} from '../../services/messaging';
import {
  STALE_DAYS_THRESHOLD,
  buildGroupGeneralBriefingMessage,
  buildGroupTallerBriefingMessage,
  buildPersonalBriefingMessage,
  buildProcessRadarSnapshot
} from '../../utils/processRadarHelper';
import { WjgAlertBanner, WjgButton, getAlertSurfaceClassName, toast } from '../ui';

interface DailyBriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  config?: ConfiguracionTaller | null;
  usuarios?: UsuarioTaller[];
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  onSuccessDispatch?: () => void;
}

type PreviewCanalBriefing = 'general' | 'taller' | 'Germán' | 'Wendy' | 'Juan';

export const DailyBriefingModal: React.FC<DailyBriefingModalProps> = ({
  isOpen,
  onClose,
  config,
  usuarios,
  cotizaciones = [],
  ventasExpress = [],
  ordenes = [],
  onSuccessDispatch
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [briefing, setBriefing] = useState<DailyBriefingData | null>(null);
  const [health, setHealth] = useState<WhatsAppHealthStatus | null>(null);
  const [pingResult, setPingResult] = useState<WhatsAppPingResult | null>(null);
  const [pingLoading, setPingLoading] = useState<boolean>(false);
  const [dispatchLoading, setDispatchLoading] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [previewCanal, setPreviewCanal] = useState<PreviewCanalBriefing>('general');
  const [feedbackMsg, setFeedbackMsg] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null);

  const radarSnapshot = useMemo(
    () => buildProcessRadarSnapshot({ cotizaciones, ventasExpress, ordenes }),
    [cotizaciones, ventasExpress, ordenes]
  );

  const mensajesPersonalizados = useMemo<Record<PreviewCanalBriefing, string>>(() => ({
    general: buildGroupGeneralBriefingMessage(radarSnapshot, config),
    taller: buildGroupTallerBriefingMessage(radarSnapshot),
    Germán: buildPersonalBriefingMessage('Germán', radarSnapshot, config),
    Wendy: buildPersonalBriefingMessage('Wendy', radarSnapshot, config),
    Juan: buildPersonalBriefingMessage('Juan', radarSnapshot, config)
  }), [radarSnapshot, config]);

  const mensajeActivo = mensajesPersonalizados[previewCanal] || briefing?.mensaje_whatsapp || '';

  const cargarDatos = async () => {
    setLoading(true);
    setFeedbackMsg(null);
    try {
      const [briefingRes, healthRes] = await Promise.all([
        WhatsAppNotificationService.obtenerDailyBriefing(),
        WhatsAppNotificationService.obtenerSaludWhatsApp()
      ]);
      setBriefing(briefingRes);
      setHealth(healthRes);
    } catch (err) {
      console.error('Error cargando datos del Daily Briefing:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      cargarDatos();
      setPingResult(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePing = async () => {
    setPingLoading(true);
    try {
      const res = await WhatsAppNotificationService.ejecutarPingWhatsApp();
      setPingResult(res);
      // Actualizar también estado de salud
      const healthRes = await WhatsAppNotificationService.obtenerSaludWhatsApp();
      setHealth(healthRes);
    } catch (err: any) {
      setPingResult({
        valido: false,
        proveedor: 'whatsapp_cloud_api',
        linea_oficial: '+57 320 2796115',
        modo: 'error',
        mensaje: 'Error de conexión con el proveedor de WhatsApp',
        error: err.message
      });
    } finally {
      setPingLoading(false);
    }
  };

  const handleCopiar = () => {
    if (!mensajeActivo) return;
    navigator.clipboard.writeText(mensajeActivo);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const teamContacts = getTeamContacts(usuarios);
  const resolvedGroup = resolveGroupDestination('general', config);
  const resolvedTallerGroup = resolveGroupDestination('taller', config);

  const handleDespacho = async () => {
    if (!mensajeActivo) return;
    setDispatchLoading(true);
    setFeedbackMsg(null);
    try {
      let edgeDispatched = false;
      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase.functions.invoke('daily-briefing-dispatch', {
            body: { force: true, source: 'daily_briefing_modal' }
          });
          if (!error && data?.success) {
            edgeDispatched = true;
            setFeedbackMsg({
              tipo: 'success',
              texto: `¡Jornada 7:00 AM despachada vía nube (${data.sentCount || 5} envíos: Germán, Wendy, Juan + Grupos General y Taller)!`
            });
            toast.success(`Briefing completo enviado (${data.sentCount || 5} destinatarios)`);
          }
        } catch {
          // Fallback local multi-canal
        }
      }

      if (!edgeDispatched) {
        const dispatches: Promise<any>[] = [
          MessagingHubService.notifyDailyBriefing({
            mensajeWhatsApp: mensajesPersonalizados.Germán,
            mode: 'individual',
            targetMemberName: 'Germán',
            config,
            usuarios
          }),
          MessagingHubService.notifyDailyBriefing({
            mensajeWhatsApp: mensajesPersonalizados.Wendy,
            mode: 'individual',
            targetMemberName: 'Wendy',
            config,
            usuarios
          }),
          MessagingHubService.notifyDailyBriefing({
            mensajeWhatsApp: mensajesPersonalizados.Juan,
            mode: 'individual',
            targetMemberName: 'Juan',
            config,
            usuarios
          }),
          MessagingHubService.notifyDailyBriefing({
            mensajeWhatsApp: mensajesPersonalizados.general,
            mode: 'grupo',
            targetGroupChannel: 'general',
            config,
            usuarios
          })
        ];
        if (resolvedTallerGroup) {
          dispatches.push(
            MessagingHubService.notifyDailyBriefing({
              mensajeWhatsApp: mensajesPersonalizados.taller,
              mode: 'grupo',
              targetGroupChannel: 'taller',
              config,
              usuarios
            })
          );
        }
        const results = await Promise.all(dispatches);
        const okCount = results.filter(r => r?.success).length;
        if (okCount > 0) {
          setFeedbackMsg({
            tipo: 'success',
            texto: `¡Reporte diario personalizado despachado (${okCount}/${dispatches.length} canales enviados)!`
          });
          toast.success(`Daily Briefing enviado a ${okCount} canales`);
        } else {
          setFeedbackMsg({
            tipo: 'error',
            texto: results[0]?.summaryText || 'No se pudo completar el despacho automático.'
          });
        }
      }

      if (onSuccessDispatch) onSuccessDispatch();
      await cargarDatos();
    } catch (err: any) {
      setFeedbackMsg({
        tipo: 'error',
        texto: `Error despachando reporte: ${err.message || 'Fallo desconocido'}`
      });
    } finally {
      setDispatchLoading(false);
    }
  };

  const handleEnviarMiembro = async (nombreCorto: string) => {
    const memberKey: 'Germán' | 'Wendy' | 'Juan' =
      nombreCorto.startsWith('Wendy') ? 'Wendy' : nombreCorto.startsWith('Juan') ? 'Juan' : 'Germán';
    const textoIndividual = mensajesPersonalizados[memberKey] || mensajeActivo;
    if (!textoIndividual) return;
    setDispatchLoading(true);
    try {
      const summary = await MessagingHubService.notifyDailyBriefing({
        mensajeWhatsApp: textoIndividual,
        mode: 'individual',
        targetMemberName: nombreCorto,
        config,
        usuarios
      });
      if (summary.success) {
        toast.success(`Briefing enviado a ${nombreCorto}: ${summary.summaryText}`);
      } else {
        toast.warning(summary.summaryText || `No se pudo enviar automáticamente a ${nombreCorto}.`);
        if (summary.fallbackUrls[0]?.url) {
          window.open(summary.fallbackUrls[0].url, '_blank', 'noopener,noreferrer');
        }
      }
    } catch {
      toast.error(`Error enviando briefing a ${nombreCorto}.`);
    } finally {
      setDispatchLoading(false);
    }
  };

  const isOperativo = health?.status === 'operativo' || health?.motor_activo;

  return (
    <div className="modal-overlay" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(5, 7, 15, 0.85)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99999,
      padding: '16px'
    }}>
      <div 
        className="modal-container"
        style={{
          background: 'linear-gradient(145deg, #0d131f 0%, #080d16 100%)',
          borderRadius: '16px',
          border: '1px solid rgba(0, 240, 255, 0.25)',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7), 0 0 35px rgba(0, 240, 255, 0.1)',
          width: '100%',
          maxWidth: '850px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: '#f8fafc'
        }}
      >
        {/* Encabezado */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(0, 240, 255, 0.03)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(0, 240, 255, 0.2))',
              border: '1px solid rgba(0, 240, 255, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#38bdf8'
            }}>
              <Sun size={24} color="#f59e0b" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
                  Daily Briefing & Monitor de WhatsApp
                </h3>
                <span style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  background: 'rgba(16, 185, 129, 0.16)',
                  color: '#34d399',
                  border: '1px solid rgba(16, 185, 129, 0.35)'
                }}>
                  ⏰ Cron 7:00 AM Colombia (Automático)
                </span>
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                Línea Oficial: <strong style={{ color: '#38bdf8' }}>+57 320 2796115</strong> | Destinatarios: Germán, Wendy & Juan
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={cargarDatos}
              disabled={loading}
              className="btn btn-sm btn-secondary"
              title="Recargar datos en vivo"
              style={{ padding: '8px 12px' }}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button 
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: 'none',
                borderRadius: '8px',
                width: '36px',
                height: '36px',
                color: '#94a3b8',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'; }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedbackMsg && (
          <WjgAlertBanner
            tone={feedbackMsg.tipo === 'success' ? 'success' : 'danger'}
            icon={feedbackMsg.tipo === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            compact
            style={{ borderRadius: 0 }}
          >
            {feedbackMsg.texto}
          </WjgAlertBanner>
        )}

        {/* Cuerpo del Modal con Scroll */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* 1. SECCIÓN MONITOR DE SALUD DE WHATSAPP (HEARTBEAT) */}
          <div
            className={getAlertSurfaceClassName(isOperativo ? 'success' : 'danger')}
            style={{
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: isOperativo ? '#10b981' : '#ef4444',
                  boxShadow: isOperativo ? '0 0 10px #10b981' : '0 0 12px #ef4444'
                }} />
                <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#fff' }}>
                  Estado del Motor de WhatsApp:
                </span>
                <span style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  background: isOperativo ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.2)',
                  color: isOperativo ? '#34d399' : '#f87171',
                  border: `1px solid ${isOperativo ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`
                }}>
                  {isOperativo ? '✅ OPERATIVO' : '🚨 ALERTA DE ENVÍOS'}
                </span>
              </div>

              {/* Botón de Ping activo */}
              <button
                onClick={handlePing}
                disabled={pingLoading}
                className="btn btn-sm btn-secondary"
                style={{
                  fontSize: '0.78rem',
                  padding: '5px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  border: '1px solid rgba(0, 240, 255, 0.3)'
                }}
              >
                <Zap size={14} color="#38bdf8" />
                <span>{pingLoading ? 'Probando Conexión...' : 'Ping Meta Graph API'}</span>
              </button>
            </div>

            {/* Resultado del Ping si se ejecutó */}
            {pingResult && (
              <div style={{
                marginBottom: '12px',
                padding: '10px 14px',
                borderRadius: '8px',
                background: pingResult.valido ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${pingResult.valido ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                fontSize: '0.8rem',
                color: pingResult.valido ? '#a7f3d0' : '#fca5a5'
              }}>
                <strong>Respuesta Ping:</strong> {pingResult.mensaje} 
                {pingResult.quality_rating && ` | Calidad Meta: ${pingResult.quality_rating}`}
                {pingResult.error && ` (Detalle: ${pingResult.error})`}
              </div>
            )}

            {/* Grid de métricas de la tabla whatsapp_notification_logs */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '10px'
            }}>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>Tasa de Fallo</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: (health?.tasa_fallo_pct || 0) > 0 ? '#ef4444' : '#10b981' }}>
                  {health?.tasa_fallo_pct ?? 0}%
                </span>
              </div>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>Enviados (24h)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#38bdf8' }}>
                  {health?.enviados_24h ?? 0}
                </span>
              </div>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>Fallidos (24h)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: (health?.fallidos_24h || 0) > 0 ? '#ef4444' : '#94a3b8' }}>
                  {health?.fallidos_24h ?? 0}
                </span>
              </div>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>En Cola</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f59e0b' }}>
                  {health?.pendientes_cola ?? 0}
                </span>
              </div>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>Estancados (&gt;15m)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: (health?.estancados_mas_15m || 0) > 0 ? '#ef4444' : '#10b981' }}>
                  {health?.estancados_mas_15m ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* 2. TARJETAS DE SÍNTESIS OPERATIVA DEL DÍA */}
          {briefing && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px'
            }}>
              {/* Cobranzas */}
              <div
                className={getAlertSurfaceClassName((briefing.finanzas_cobranzas?.total_cobros_hoy || 0) > 0 ? 'warning' : 'success')}
                style={{
                  borderRadius: '12px',
                  padding: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <DollarSign size={18} color="#10b981" />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#e2e8f0' }}>Cobros del Día</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.3rem', fontWeight: 900, color: (briefing.finanzas_cobranzas?.total_cobros_hoy || 0) > 0 ? '#fcd34d' : '#10b981', marginBottom: '4px' }}>
                  ${(briefing.finanzas_cobranzas?.total_cobros_hoy || 0).toLocaleString('es-CO')} COP
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  Medio activo: <strong style={{ color: '#38bdf8' }}>Bre-B ({briefing.finanzas_cobranzas?.llave_bre_b || '0090778625'})</strong>
                </div>
              </div>

              {/* Taller / Entregas */}
              <div
                className={getAlertSurfaceClassName((briefing.taller_operaciones?.conteo_ots_entrega_hoy || 0) > 0 ? 'info' : 'neutral')}
                style={{
                  borderRadius: '12px',
                  padding: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Clock size={18} color="#38bdf8" />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#e2e8f0' }}>Entregas Hoy (OTs)</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.3rem', fontWeight: 900, color: '#38bdf8', marginBottom: '4px' }}>
                  {briefing.taller_operaciones?.conteo_ots_entrega_hoy || 0} órdenes
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  En taller: {briefing.taller_operaciones?.ots_en_proceso_taller || 0} | Calidad: {briefing.taller_operaciones?.ots_control_calidad || 0}
                </div>
              </div>

              {/* Insumos */}
              <div
                className={getAlertSurfaceClassName((briefing.insumos_logistica?.conteo_insumos_urgentes || 0) > 0 ? 'danger' : 'success')}
                style={{
                  borderRadius: '12px',
                  padding: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Package size={18} color={(briefing.insumos_logistica?.conteo_insumos_urgentes || 0) > 0 ? '#ef4444' : '#10b981'} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#e2e8f0' }}>Insumos Críticos</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.3rem', fontWeight: 900, color: (briefing.insumos_logistica?.conteo_insumos_urgentes || 0) > 0 ? '#fca5a5' : '#10b981', marginBottom: '4px' }}>
                  {(briefing.insumos_logistica?.conteo_insumos_urgentes || 0)} pendientes
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  {(briefing.insumos_logistica?.conteo_insumos_urgentes || 0) > 0 ? 'Compras urgentes requeridas' : 'Sin alertas de stock'}
                </div>
              </div>
            </div>
          )}

          {/* 2.5 RADAR DE INACTIVIDAD >3 DÍAS Y COLA DE IMPRESIÓN */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
              <div style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: 800 }}>🖨️ Cola Impresión Juan</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#fff' }}>{radarSnapshot.colaImpresion.length}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
              <div style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: 800 }}>🎨 Modelados Germán</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#fff' }}>{radarSnapshot.modeladoPendiente.length}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
              <div style={{ fontSize: '0.7rem', color: '#f87171', fontWeight: 800 }}>🔴 Cotiz./POS &gt;{STALE_DAYS_THRESHOLD}d</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#fff' }}>
                {radarSnapshot.cotizacionesEstancadas.length + radarSnapshot.posEstancadas.length}
              </div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
              <div style={{ fontSize: '0.7rem', color: '#f87171', fontWeight: 800 }}>🔴 OTs Detenidas &gt;{STALE_DAYS_THRESHOLD}d</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#fff' }}>{radarSnapshot.ordenesEstancadas.length}</div>
            </div>
          </div>

          {/* 3. PREVISUALIZACIÓN MULTICANAL DE LOS MENSAJES 7:00 AM */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#cbd5e1' }}>
                Previsualización por Destinatario (7:00 AM):
              </span>
              <button
                onClick={handleCopiar}
                style={{
                  background: 'none',
                  border: 'none',
                  color: copied ? '#34d399' : '#38bdf8',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Copy size={13} />
                <span>{copied ? '¡Texto Copiado!' : 'Copiar Texto'}</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
              {([
                { key: 'general', label: '🏠 Grupo General' },
                { key: 'taller', label: '🖨️ Grupo Taller' },
                { key: 'Germán', label: '👤 Germán' },
                { key: 'Wendy', label: '👤 Wendy' },
                { key: 'Juan', label: '👤 Juan' }
              ] as Array<{ key: PreviewCanalBriefing; label: string }>).map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setPreviewCanal(tab.key)}
                  className={`btn btn-sm ${previewCanal === tab.key ? 'btn-cyan' : 'btn-secondary'}`}
                  style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <pre style={{
              background: '#04070d',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '10px',
              padding: '16px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.8rem',
              lineHeight: 1.5,
              color: '#93c5fd',
              whiteSpace: 'pre-wrap',
              maxHeight: '260px',
              overflowY: 'auto',
              margin: 0
            }}>
              {mensajeActivo || 'Cargando plantilla...'}
            </pre>
          </div>
        </div>

        {/* Pie del Modal con Acciones de Despacho */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(15, 23, 42, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {teamContacts.map(member => (
              <WjgButton
                key={member.id}
                variant="secondary"
                size="sm"
                disabled={dispatchLoading || !briefing?.mensaje_whatsapp}
                leftIcon={<Send size={13} />}
                onClick={() => handleEnviarMiembro(member.nombreCorto)}
              >
                {member.nombreCorto} (WA + Correo)
              </WjgButton>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <WjgButton
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={dispatchLoading}
            >
              Cerrar
            </WjgButton>

            <WjgButton
              variant="whatsapp"
              size="md"
              loading={dispatchLoading}
              disabled={!mensajeActivo}
              leftIcon={resolvedGroup ? <Users size={15} /> : <Send size={15} />}
              onClick={handleDespacho}
            >
              {dispatchLoading
                ? 'Despachando...'
                : 'Enviar Jornada Completa (3 Individuales + Grupos)'}
            </WjgButton>
          </div>
        </div>
      </div>
    </div>
  );
};
