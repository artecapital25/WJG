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
          background: 'var(--bg-surface)',
          borderRadius: '16px',
          border: '1px solid var(--wjg-tone-cyan-border)',
          boxShadow: 'var(--shadow-lg)',
          width: '100%',
          maxWidth: '850px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: 'var(--text-main)'
        }}
      >
        {/* Encabezado */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--bg-elevated)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'var(--wjg-tone-warning-bg)',
              border: '1px solid var(--wjg-tone-cyan-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--brand-cyan)'
            }}>
              <Sun size={24} color="var(--wjg-tone-warning-text)" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-main)' }}>
                  Daily Briefing & Monitor de WhatsApp
                </h3>
                <span style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  background: 'var(--wjg-tone-success-bg)',
                  color: 'var(--wjg-tone-success-text)',
                  border: '1px solid var(--wjg-tone-success-border)'
                }}>
                  ⏰ Cron 7:00 AM Colombia (Automático)
                </span>
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Línea Oficial: <strong style={{ color: 'var(--brand-cyan)' }}>+57 320 2796115</strong> | Destinatarios: Germán, Wendy & Juan
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <WjgButton
              onClick={cargarDatos}
              disabled={loading}
              variant="secondary"
              size="sm"
              title="Recargar datos en vivo"
              style={{ padding: '8px 12px' }}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </WjgButton>
            <button 
              onClick={onClose}
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                width: '36px',
                height: '36px',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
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
                <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Estado del Motor de WhatsApp:
                </span>
                <span style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  background: isOperativo ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-danger-bg)',
                  color: isOperativo ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-danger-text)',
                  border: `1px solid ${isOperativo ? 'var(--wjg-tone-success-border)' : 'var(--wjg-tone-danger-border)'}`
                }}>
                  {isOperativo ? '✅ OPERATIVO' : '🚨 ALERTA DE ENVÍOS'}
                </span>
              </div>

              {/* Botón de Ping activo */}
              <WjgButton
                onClick={handlePing}
                disabled={pingLoading}
                variant="secondary"
                size="sm"
                leftIcon={<Zap size={14} color="var(--brand-cyan)" />}
                style={{ borderColor: 'var(--wjg-tone-cyan-border)' }}
              >
                {pingLoading ? 'Probando Conexión...' : 'Ping Meta Graph API'}
              </WjgButton>
            </div>

            {/* Resultado del Ping si se ejecutó */}
            {pingResult && (
              <div style={{
                marginBottom: '12px',
                padding: '10px 14px',
                borderRadius: '8px',
                background: pingResult.valido ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-danger-bg)',
                border: `1px solid ${pingResult.valido ? 'var(--wjg-tone-success-border)' : 'var(--wjg-tone-danger-border)'}`,
                fontSize: '0.8rem',
                color: pingResult.valido ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-danger-text)'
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
              <div style={{ background: 'var(--bg-elevated)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>Tasa de Fallo</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: (health?.tasa_fallo_pct || 0) > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-success-text)' }}>
                  {health?.tasa_fallo_pct ?? 0}%
                </span>
              </div>
              <div style={{ background: 'var(--bg-elevated)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>Enviados (24h)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>
                  {health?.enviados_24h ?? 0}
                </span>
              </div>
              <div style={{ background: 'var(--bg-elevated)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>Fallidos (24h)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: (health?.fallidos_24h || 0) > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--text-muted)' }}>
                  {health?.fallidos_24h ?? 0}
                </span>
              </div>
              <div style={{ background: 'var(--bg-elevated)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>En Cola</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--wjg-tone-warning-text)' }}>
                  {health?.pendientes_cola ?? 0}
                </span>
              </div>
              <div style={{ background: 'var(--bg-elevated)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>Estancados (&gt;15m)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: (health?.estancados_mas_15m || 0) > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-success-text)' }}>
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
                  <DollarSign size={18} color="var(--wjg-tone-success-text)" />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>Cobros del Día</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.3rem', fontWeight: 900, color: (briefing.finanzas_cobranzas?.total_cobros_hoy || 0) > 0 ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-success-text)', marginBottom: '4px' }}>
                  ${(briefing.finanzas_cobranzas?.total_cobros_hoy || 0).toLocaleString('es-CO')} COP
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  Medio activo: <strong style={{ color: 'var(--brand-cyan)' }}>Bre-B ({briefing.finanzas_cobranzas?.llave_bre_b || '0090778625'})</strong>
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
                  <Clock size={18} color="var(--brand-cyan)" />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>Entregas Hoy (OTs)</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--brand-cyan)', marginBottom: '4px' }}>
                  {briefing.taller_operaciones?.conteo_ots_entrega_hoy || 0} órdenes
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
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
                  <Package size={18} color={(briefing.insumos_logistica?.conteo_insumos_urgentes || 0) > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-success-text)'} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>Insumos Críticos</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.3rem', fontWeight: 900, color: (briefing.insumos_logistica?.conteo_insumos_urgentes || 0) > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--wjg-tone-success-text)', marginBottom: '4px' }}>
                  {(briefing.insumos_logistica?.conteo_insumos_urgentes || 0)} pendientes
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {(briefing.insumos_logistica?.conteo_insumos_urgentes || 0) > 0 ? 'Compras urgentes requeridas' : 'Sin alertas de stock'}
                </div>
              </div>
            </div>
          )}

          {/* 2.5 RADAR DE INACTIVIDAD >3 DÍAS Y COLA DE IMPRESIÓN */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--wjg-tone-cyan-bg)', border: '1px solid var(--wjg-tone-cyan-border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--brand-cyan)', fontWeight: 800 }}>🖨️ Cola Impresión Juan</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-main)' }}>{radarSnapshot.colaImpresion.length}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--wjg-tone-warning-bg)', border: '1px solid var(--wjg-tone-warning-border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--wjg-tone-warning-text)', fontWeight: 800 }}>🎨 Modelados Germán</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-main)' }}>{radarSnapshot.modeladoPendiente.length}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--wjg-tone-danger-bg)', border: '1px solid var(--wjg-tone-danger-border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--wjg-tone-danger-text)', fontWeight: 800 }}>🔴 Cotiz./POS &gt;{STALE_DAYS_THRESHOLD}d</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-main)' }}>
                {radarSnapshot.cotizacionesEstancadas.length + radarSnapshot.posEstancadas.length}
              </div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--wjg-tone-danger-bg)', border: '1px solid var(--wjg-tone-danger-border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--wjg-tone-danger-text)', fontWeight: 800 }}>🔴 OTs Detenidas &gt;{STALE_DAYS_THRESHOLD}d</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-main)' }}>{radarSnapshot.ordenesEstancadas.length}</div>
            </div>
          </div>

          {/* 3. PREVISUALIZACIÓN MULTICANAL DE LOS MENSAJES 7:00 AM */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Previsualización por Destinatario (7:00 AM):
              </span>
              <button
                onClick={handleCopiar}
                style={{
                  background: 'none',
                  border: 'none',
                  color: copied ? 'var(--wjg-tone-success-text)' : 'var(--brand-cyan)',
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
                <WjgButton
                  key={tab.key}
                  type="button"
                  size="sm"
                  variant={previewCanal === tab.key ? 'cyan' : 'secondary'}
                  onClick={() => setPreviewCanal(tab.key)}
                  style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                >
                  {tab.label}
                </WjgButton>
              ))}
            </div>

            <pre style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '10px',
              padding: '16px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.8rem',
              lineHeight: 1.5,
              color: 'var(--text-main)',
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
          borderTop: '1px solid var(--border-subtle)',
          background: 'var(--bg-elevated)',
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
