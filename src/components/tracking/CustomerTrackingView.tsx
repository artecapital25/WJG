import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Clock, 
  Printer, 
  Sun, 
  Palette, 
  CheckCircle2, 
  PackageCheck, 
  Send, 
  Copy, 
  Check, 
  ShieldCheck, 
  Sparkles,
  Camera,
  X
} from 'lucide-react';
import { OrdenTrabajo, Cotizacion, ConfiguracionTaller, FotoAvanceOT } from '../../types';
import { WjgButton, WjgSearchInput } from '../ui';
import { supabase, isSupabaseConfigured } from '../../services/supabaseClient';
import {
  LegalDocumentsModal,
  LegalDocTab,
  LegalEmpresaInfo,
  formatIdentidadLegalLine,
  resolveLegalEmpresaInfo
} from '../../features/legal';

interface PublicTrackingPayload {
  encontrado: boolean;
  mensaje?: string;
  numero_ot?: string;
  cotizacion_numero?: string;
  pieza_nombre?: string;
  cantidad?: number;
  tecnologia?: string;
  material?: string;
  estado_actual?: string;
  porcentaje_progreso?: number;
  mensaje_etapa?: string;
  pagado_total?: boolean;
  cliente_primer_nombre?: string;
  tiempo_entrega_estimado?: string;
  fecha_entrega_prometida?: string | null;
  fecha_finalizacion?: string | null;
  taller_whatsapp?: string;
  taller_correo?: string;
  taller_instagram?: string;
  fotos_avance?: FotoAvanceOT[];
  empresa_legal?: Partial<LegalEmpresaInfo>;
}

interface CustomerTrackingViewProps {
  ordenes: OrdenTrabajo[];
  cotizaciones: Cotizacion[];
  config: ConfiguracionTaller;
  initialQuery?: string;
  isIsolatedMode?: boolean;
}

export interface EtapaProduccion {
  codigo: string;
  aliases: string[];
  label: string;
  icon: any;
  desc: string;
  porcentaje: number;
}

export const ETAPAS: EtapaProduccion[] = [
  { 
    codigo: 'EN_COLA_OT',
    aliases: ['en cola', 'en_cola_ot', 'aprobada / en cola ot', 'en cola de taller'],
    label: 'En Cola de Taller', 
    icon: Clock, 
    desc: 'Tu archivo 3D ha sido verificado y está programado en la fila de producción.',
    porcentaje: 15
  },
  { 
    codigo: 'IMPRESION',
    aliases: ['imprimiendo', 'impresion', 'impresión 3d', 'imprimiendo en 3d'],
    label: 'Imprimiendo en 3D', 
    icon: Printer, 
    desc: 'La figura se encuentra en la impresora Anycubic MONO 4 fotopolimerizando resina líquida capa por capa.',
    porcentaje: 35
  },
  { 
    codigo: 'CURADO',
    aliases: ['curado', 'lavado y curado uv', 'lavado & curado uv', 'lavado y curado'],
    label: 'Lavado & Curado UV', 
    icon: Sun, 
    desc: 'Lavado químico para remover residuos y curado en cámara ultravioleta para máxima dureza mecánica.',
    porcentaje: 55
  },
  { 
    codigo: 'PINTADO_ARMADO',
    aliases: ['pintura y armado', 'pintado_armado', 'acabados y detallado', 'pintado', 'armado'],
    label: 'Pintura & Acabados', 
    icon: Palette, 
    desc: 'Retiro de soportes, lijado fino, imprimación bicapa y mesa de pintura/armado artesanal.',
    porcentaje: 75
  },
  { 
    codigo: 'CONTROL_CALIDAD',
    aliases: ['control de calidad', 'control_calidad', 'inspección'],
    label: 'Control de Calidad', 
    icon: ShieldCheck, 
    desc: 'Inspección minuciosa de tolerancias dimensionales, empaque protector y preparación de despacho.',
    porcentaje: 90
  },
  { 
    codigo: 'ENTREGADO',
    aliases: ['listo para entrega', 'entregado', 'enviado / entregado', 'completado', 'finalizado'],
    label: '¡Listo para Entrega!', 
    icon: PackageCheck, 
    desc: '¡Tu pedido está completamente terminado, inspeccionado y disponible para entrega inmediata o envío!',
    porcentaje: 100
  }
];

export function normalizeEstadoOT(estado: string): string {
  const s = (estado || '').trim().toLowerCase();
  if (s.includes('entrega') || s === 'entregado' || s === 'listo para entrega' || s === 'completado' || s === 'finalizado') {
    return 'ENTREGADO';
  }
  if (s.includes('calidad') || s.includes('control')) {
    return 'CONTROL_CALIDAD';
  }
  if (s.includes('pint') || s.includes('armad') || s.includes('acabado')) {
    return 'PINTADO_ARMADO';
  }
  if (s.includes('curad') || s.includes('lavad')) {
    return 'CURADO';
  }
  if (s.includes('imp') || s.includes('slic')) {
    return 'IMPRESION';
  }
  return 'EN_COLA_OT';
}

export const CustomerTrackingView: React.FC<CustomerTrackingViewProps> = ({
  ordenes,
  cotizaciones,
  config,
  initialQuery = '',
  isIsolatedMode = false
}) => {
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [copiedLink, setCopiedLink] = useState(false);
  const [publicLoading, setPublicLoading] = useState<boolean>(false);
  const [publicError, setPublicError] = useState<string | null>(null);
  const [publicTracking, setPublicTracking] = useState<PublicTrackingPayload | null>(null);

  // Leer parámetros de URL al montar (?token=uuid o en modo interno ?ot=OT-0001 o ?cot=25-074)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get('token');
    const otParam = isIsolatedMode
      ? tokenParam
      : (tokenParam || params.get('ot') || params.get('cot') || params.get('search'));
    if (otParam) {
      setSearchTerm(otParam);
    }
  }, [isIsolatedMode]);

  // En modo portal aislado, consultar ÚNICAMENTE la RPC pública get_public_tracking_info(p_token)
  useEffect(() => {
    if (!isIsolatedMode) return;
    const rawToken = searchTerm.trim();
    const cleanHex = rawToken.replace(/-/g, '');
    if (cleanHex.length < 16) {
      setPublicTracking(null);
      setPublicError(null);
      setPublicLoading(false);
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setPublicError('El servicio de seguimiento en línea no está disponible en este momento.');
      setPublicLoading(false);
      return;
    }

    let cancelled = false;
    setPublicLoading(true);
    setPublicError(null);

    (async () => {
      try {
        const { data, error } = await supabase.rpc('get_public_tracking_info', { p_token: rawToken });
        if (cancelled) return;
        if (error) {
          setPublicError('No fue posible consultar tu pedido en este momento. Intenta de nuevo en unos segundos.');
          setPublicTracking(null);
        } else {
          setPublicTracking((data as PublicTrackingPayload) || { encontrado: false });
        }
      } catch {
        if (!cancelled) {
          setPublicError('No fue posible consultar tu pedido en este momento. Intenta de nuevo en unos segundos.');
          setPublicTracking(null);
        }
      } finally {
        if (!cancelled) setPublicLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isIsolatedMode, searchTerm]);

  // Modo interno (personal autenticado): busca sobre las órdenes en memoria
  const cleanTerm = searchTerm.trim().toLowerCase();
  const matchedOT = isIsolatedMode || !cleanTerm
    ? undefined
    : ordenes.find(o =>
        (o.tracking_token || '').toLowerCase() === cleanTerm ||
        (o.numero_ot || '').toLowerCase() === cleanTerm ||
        (o.cotizacion_numero || '').toLowerCase() === cleanTerm ||
        (cleanTerm.length >= 4 && (o.cliente_nombre || '').toLowerCase().includes(cleanTerm))
      );

  const matchedCot = isIsolatedMode || (!cleanTerm && !matchedOT)
    ? undefined
    : cotizaciones.find(c =>
        (Boolean(cleanTerm) && (c.tracking_token || '').toLowerCase() === cleanTerm) ||
        (Boolean(cleanTerm) && (c.numero_cot || '').toLowerCase() === cleanTerm) ||
        (matchedOT && c.id === matchedOT.cotizacion_id)
      );

  const hasResult = isIsolatedMode ? Boolean(publicTracking?.encontrado) : Boolean(matchedOT);
  const estadoRaw = isIsolatedMode
    ? (publicTracking?.estado_actual || 'EN_COLA_OT')
    : (matchedOT?.estado || 'EN_COLA_OT');
  const normCode = hasResult ? normalizeEstadoOT(estadoRaw) : '';
  const isFinished = normCode === 'ENTREGADO' || estadoRaw === 'Listo para Entrega' || estadoRaw === 'Entregado';
  const isFullyPaid = isIsolatedMode
    ? Boolean(publicTracking?.pagado_total)
    : (matchedOT ? ((matchedOT.saldo_pendiente ?? 0) <= 0 && (matchedOT.abono || 0) > 0) || matchedOT.estado_pago === 'Pagado Total' : false);

  let activeEtapaIndex = -1;
  if (hasResult) {
    if (isFinished || (isFullyPaid && (normCode === 'CONTROL_CALIDAD' || normCode === 'ENTREGADO'))) {
      activeEtapaIndex = 5;
    } else {
      const foundIdx = ETAPAS.findIndex(e =>
        e.codigo === normCode ||
        e.aliases.includes((estadoRaw || '').toLowerCase().trim())
      );
      activeEtapaIndex = foundIdx >= 0 ? foundIdx : 0;
    }
  }

  const currentEtapa = activeEtapaIndex >= 0 ? ETAPAS[activeEtapaIndex] : ETAPAS[0];
  const displayNumeroOT = isIsolatedMode ? (publicTracking?.numero_ot || '') : (matchedOT?.numero_ot || '');
  const displayCotNumero = isIsolatedMode ? (publicTracking?.cotizacion_numero || '') : (matchedOT?.cotizacion_numero || '');
  const displayPieza = isIsolatedMode ? (publicTracking?.pieza_nombre || 'Pieza 3D') : (matchedOT?.item_nombre || '');
  const displayCantidad = isIsolatedMode ? (publicTracking?.cantidad || 1) : (matchedOT?.cantidad || 1);
  const displayCliente = isIsolatedMode ? (publicTracking?.cliente_primer_nombre || 'Cliente') : (matchedOT?.cliente_nombre || '');
  const displayTiempoEntrega = isIsolatedMode
    ? (publicTracking?.tiempo_entrega_estimado || '3 a 5 días hábiles')
    : (matchedCot?.tiempo_entrega_estimado || '(3) Días hábiles');
  const displayTecnologia = isIsolatedMode
    ? (publicTracking?.tecnologia || 'SLA').toUpperCase()
    : (matchedOT?.tecnologia || 'SLA').toUpperCase();
  const displayPorcentaje = isIsolatedMode && typeof publicTracking?.porcentaje_progreso === 'number'
    ? publicTracking.porcentaje_progreso
    : currentEtapa.porcentaje;
  const displayFotos: FotoAvanceOT[] = isIsolatedMode
    ? (Array.isArray(publicTracking?.fotos_avance) ? publicTracking!.fotos_avance! : [])
    : (Array.isArray(matchedOT?.fotos_avance) ? matchedOT!.fotos_avance! : []);
  const legalEmpresa = resolveLegalEmpresaInfo(
    isIsolatedMode ? (publicTracking?.empresa_legal || config) : config
  );
  const [legalModalTab, setLegalModalTab] = useState<LegalDocTab | null>(null);
  const [lightboxFoto, setLightboxFoto] = useState<FotoAvanceOT | null>(null);

  const handleCopyShareLink = () => {
    if (!matchedOT) return;
    const tokenParam = matchedOT.tracking_token ? `token=${encodeURIComponent(matchedOT.tracking_token)}` : `ot=${encodeURIComponent(matchedOT.numero_ot)}`;
    const url = `${window.location.origin}/?portal=cliente&${tokenParam}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  const handleWhatsAppContact = () => {
    if (!hasResult) return;
    const rawWa = (isIsolatedMode ? publicTracking?.taller_whatsapp : config.telefono_contacto) || '3202796115';
    const cleanWa = rawWa.replace(/\D/g, '');
    const waNumber = cleanWa.startsWith('57') ? cleanWa : `57${cleanWa}`;
    const msg = `Hola WJGEEKS 3D, estoy haciendo seguimiento a mi pedido *${displayNumeroOT}* (${displayPieza})${displayCotNumero ? ` cotización *${displayCotNumero}*` : ''}. ¿Podrían darme información adicional?`;
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div style={{ maxWidth: '850px', margin: '0 auto', paddingBottom: '50px' }}>
      {/* Banner Encabezado */}
      <div style={{ 
        textAlign: 'center', 
        padding: '24px 16px',
        background: 'linear-gradient(180deg, var(--wjg-tone-cyan-bg) 0%, transparent 100%)',
        borderRadius: '16px',
        marginBottom: '20px',
        border: '1px solid var(--wjg-tone-cyan-border)'
      }}>
        {isIsolatedMode && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <img 
              src="/wjg_logo_vector.svg" 
              alt="WJGEEKS 3D" 
              style={{ width: '40px', height: '40px' }} 
            />
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '0.5px' }}>
                WJGEEKS <span style={{ color: 'var(--brand-cyan)' }}>3D</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Taller de Impresión 3D & Acabados de Colección
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'var(--wjg-tone-cyan-bg)', borderRadius: '20px', border: '1px solid var(--wjg-tone-cyan-border)', marginBottom: '12px' }}>
          <Sparkles size={14} color="var(--brand-cyan)" />
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-cyan)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Portal Seguro de Seguimiento de Piezas
          </span>
        </div>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: '0 0 6px 0', fontFamily: 'var(--font-display)' }}>
          Seguimiento de Producción 3D
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: '520px', margin: '0 auto' }}>
          Consulta en tiempo real en qué estación técnica de manufactura se encuentra tu figura o modelo en nuestro taller.
        </p>
      </div>

      {/* Buscador */}
      <div style={{ background: 'var(--bg-card)', padding: '16px', borderRadius: '14px', border: '1px solid var(--border-subtle)', marginBottom: '24px' }}>
        <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>
          {isIsolatedMode
            ? 'CÓDIGO ÚNICO DE SEGUIMIENTO (ENVIADO POR WHATSAPP):'
            : 'INGRESA NÚMERO DE ORDEN (OT-0001) O COTIZACIÓN (25-074):'}
        </label>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <WjgSearchInput
            placeholder={isIsolatedMode ? 'Pega aquí tu código seguro de seguimiento' : 'Ej: OT-0001, 25-074 o nombre del cliente'}
            value={searchTerm}
            onChange={setSearchTerm}
            style={{ flex: 1, minWidth: '220px' }}
          />
          {!isIsolatedMode && matchedOT && (
            <WjgButton
              variant="secondary"
              leftIcon={copiedLink ? <Check size={16} color="var(--wjg-tone-success-text)" /> : <Copy size={16} />}
              onClick={handleCopyShareLink}
              title="Copiar link directo para compartir con el cliente por WhatsApp"
              style={{ whiteSpace: 'nowrap' }}
            >
              {copiedLink ? '¡Link Copiado!' : 'Copiar Link'}
            </WjgButton>
          )}
        </div>
      </div>

      {/* Resultado de Seguimiento */}
      {isIsolatedMode && publicLoading ? (
        <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-subtle)', padding: '32px 24px', textAlign: 'center' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', border: '3px solid rgba(56,189,248,0.2)', borderTopColor: 'var(--brand-cyan)', margin: '0 auto 14px auto', animation: 'spin 0.9s linear infinite' }} />
          <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
            Consultando estado de tu pedido...
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Verificando avance en tiempo real desde nuestro taller.
          </div>
        </div>
      ) : hasResult ? (
        <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-subtle)', padding: '24px', boxShadow: 'var(--shadow-md)' }}>
          {/* Header de la Orden */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px', marginBottom: '20px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
                  {displayNumeroOT}
                </h3>
                {displayCotNumero && (
                  <span style={{ fontSize: '0.8rem', background: 'var(--wjg-tone-cyan-bg)', color: 'var(--brand-cyan)', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    Cotización Ref: {displayCotNumero}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                Pieza: <strong style={{ color: 'var(--text-main)' }}>{displayPieza}</strong> (x{displayCantidad} unidad/es)
              </div>
            </div>

            {/* Badge Estado Actual */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '8px', 
                padding: '8px 16px', 
                borderRadius: '9999px',
                background: displayPorcentaje === 100 ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-cyan-bg)',
                border: displayPorcentaje === 100 ? '1px solid var(--wjg-tone-success-border)' : '1px solid var(--wjg-tone-cyan-border)',
                color: displayPorcentaje === 100 ? 'var(--wjg-tone-success-text)' : 'var(--brand-cyan)',
                fontWeight: 800,
                fontSize: '0.95rem'
              }}>
                <currentEtapa.icon size={18} />
                <span>{currentEtapa.label}</span>
              </div>
              {isFullyPaid && (
                <div style={{ 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: '4px', 
                  padding: '6px 12px', 
                  borderRadius: '9999px',
                  background: 'var(--wjg-tone-success-bg)',
                  border: '1px solid var(--wjg-tone-success-border)',
                  color: 'var(--wjg-tone-success-text)',
                  fontWeight: 700,
                  fontSize: '0.82rem'
                }}>
                  <CheckCircle2 size={14} />
                  <span>100% Pagado</span>
                </div>
              )}
            </div>
          </div>

          {/* Barra de Progreso Visual */}
          <div style={{ marginBottom: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
              <span>Avance de Manufactura:</span>
              <span style={{ fontWeight: 800, color: displayPorcentaje === 100 ? 'var(--wjg-tone-success-text)' : 'var(--brand-cyan)' }}>
                {displayPorcentaje}%
              </span>
            </div>
            <div style={{ width: '100%', height: '8px', background: 'var(--bg-elevated)', borderRadius: '9999px', overflow: 'hidden' }}>
              <div style={{ 
                width: `${displayPorcentaje}%`, 
                height: '100%', 
                background: displayPorcentaje === 100 ? 'linear-gradient(90deg, #10b981, #34d399)' : 'linear-gradient(90deg, #1b62b1, #38bdf8)',
                transition: 'width 0.6s ease'
              }} />
            </div>
          </div>

          {/* Timeline de Etapas */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
            {ETAPAS.map((etapa, idx) => {
              const isPast = idx < activeEtapaIndex;
              const isCurrent = idx === activeEtapaIndex;
              const isFuture = idx > activeEtapaIndex;
              const IconComponent = etapa.icon;
              const stageDesc =
                etapa.codigo === 'IMPRESION' && displayTecnologia === 'FDM'
                  ? 'Tu pieza se encuentra en fabricación por deposición de filamento técnico (FDM) capa por capa.'
                  : etapa.codigo === 'CURADO' && displayTecnologia === 'FDM'
                    ? 'Retiro de soportes y limpieza técnica inicial para preparar el acabado de tu pieza.'
                    : etapa.desc;

              return (
                <div 
                  key={etapa.codigo}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '14px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: isCurrent ? 'var(--wjg-tone-cyan-bg)' : 'var(--bg-elevated)',
                    border: isCurrent ? '1px solid var(--wjg-tone-cyan-border)' : '1px solid transparent',
                    opacity: isFuture ? 0.55 : 1
                  }}
                >
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    background: isPast ? '#10b981' : isCurrent ? 'var(--brand-blue)' : 'var(--bg-surface)',
                    color: isPast || isCurrent ? '#fff' : 'var(--text-muted)',
                    border: isPast || isCurrent ? 'none' : '1px solid var(--border-subtle)',
                    marginTop: '2px'
                  }}>
                    {isPast ? <CheckCircle2 size={16} /> : <IconComponent size={16} />}
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: isCurrent ? 800 : 600, fontSize: '0.9rem', color: isCurrent ? 'var(--brand-cyan)' : isPast ? 'var(--text-main)' : 'var(--text-muted)' }}>
                        {etapa.label}
                      </span>
                      {isCurrent && (
                        <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: '4px', background: 'var(--brand-cyan)', color: '#ffffff', fontWeight: 800 }}>
                          ACTUAL
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                      {stageDesc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Información Adicional y Contacto */}
          <div style={{ 
            background: 'var(--bg-elevated)', 
            padding: '16px', 
            borderRadius: '12px',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px'
          }}>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Cliente: <strong style={{ color: 'var(--text-main)' }}>{displayCliente}</strong>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                Tiempo estimado de entrega: <strong>{displayTiempoEntrega}</strong>
              </div>
            </div>

            <WjgButton
              variant="whatsapp"
              leftIcon={<Send size={15} />}
              onClick={handleWhatsAppContact}
            >
              Contactar al Taller por WhatsApp
            </WjgButton>
          </div>

          {/* Galería de Avance Real en Taller */}
          {displayFotos.length > 0 && (
            <div style={{ marginTop: '20px', paddingTop: '18px', borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Camera size={16} color="var(--brand-cyan)" />
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Evidencia Fotográfica del Taller ({displayFotos.length})
                </h4>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
                {displayFotos.map((foto, idx) => (
                  <button
                    key={foto.id || idx}
                    type="button"
                    onClick={() => setLightboxFoto(foto)}
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--wjg-tone-cyan-border)',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      padding: 0,
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <img
                      src={foto.url}
                      alt={foto.nota || `Avance ${idx + 1}`}
                      style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }}
                    />
                    <div style={{ padding: '8px' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--brand-cyan)' }}>
                        {foto.fase || 'Avance en Taller'}
                      </div>
                      {foto.nota && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.35 }}>
                          {foto.nota}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Estado vacío / Guía de búsqueda */
        <div style={{ textAlign: 'center', padding: '40px 20px', background: 'var(--bg-surface)', borderRadius: '16px', border: '1px dashed var(--border-specular)' }}>
          <Clock size={40} style={{ color: 'var(--brand-cyan)', opacity: 0.7, marginBottom: '12px' }} />
          <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 6px 0' }}>
            {publicError
              ? 'No pudimos consultar el enlace'
              : searchTerm
                ? (isIsolatedMode ? 'Enlace no encontrado o inválido' : `No encontramos la orden "${searchTerm}"`)
                : (isIsolatedMode ? 'Ingresa tu enlace o código seguro' : 'Busca tu orden de trabajo o cotización')}
          </h4>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', maxWidth: '420px', margin: '0 auto 16px auto' }}>
            {publicError || (isIsolatedMode
              ? 'Abre el enlace completo que te compartimos por WhatsApp o pega aquí tu código único de seguimiento.'
              : 'Ingresa el código que te compartimos en tu comprobante de cotización (por ejemplo OT-0001 o 25-001) para ver el progreso en tiempo real.')}
          </p>

          {!isIsolatedMode && ordenes.length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', display: 'block', marginBottom: '8px' }}>
                Órdenes recientes en taller (Vista Admin):
              </span>
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                {ordenes.slice(0, 5).map(o => (
                  <WjgButton
                    key={o.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                    onClick={() => setSearchTerm(o.numero_ot)}
                  >
                    {o.numero_ot} ({o.item_nombre})
                  </WjgButton>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pie de página seguro y cumplimiento legal (Ley 1581 / Ley 1480) */}
      <div style={{ 
        marginTop: '36px', 
        paddingTop: '20px', 
        borderTop: '1px solid var(--border-subtle)', 
        textAlign: 'center',
        color: 'var(--text-muted)',
        fontSize: '0.75rem',
        lineHeight: 1.6
      }}>
        {isIsolatedMode && (
          <p style={{ margin: '0 0 8px 0' }}>
            🔒 <strong>Enlace confidencial:</strong> Este portal muestra exclusivamente el progreso técnico de tu pieza sin exponer datos de otros clientes ni costos internos.
          </p>
        )}
        <p style={{ margin: '0 0 6px 0', color: 'var(--text-main)', fontWeight: 600 }}>
          {formatIdentidadLegalLine(legalEmpresa)}
        </p>
        <p style={{ margin: '0 0 12px 0' }}>
          WhatsApp Soporte: +57 {legalEmpresa.telefono_contacto.replace(/\D/g, '')} • Correo Habeas Data: {legalEmpresa.correo_habeas_data} • Instagram: {legalEmpresa.instagram}
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            style={{ fontSize: '0.74rem', padding: '5px 10px' }}
            onClick={() => setLegalModalTab('privacidad')}
          >
            Aviso de Privacidad (Ley 1581)
          </WjgButton>
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            style={{ fontSize: '0.74rem', padding: '5px 10px' }}
            onClick={() => setLegalModalTab('terminos')}
          >
            Términos y Garantías (Ley 1480)
          </WjgButton>
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            style={{ fontSize: '0.74rem', padding: '5px 10px' }}
            onClick={() => setLegalModalTab('cookies')}
          >
            Cookies y Almacenamiento Local
          </WjgButton>
        </div>
      </div>

      {lightboxFoto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxFoto(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(8px)',
            zIndex: 10300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '720px',
              width: '100%',
              background: 'var(--bg-surface)',
              borderRadius: '14px',
              border: '1px solid var(--wjg-tone-cyan-border)',
              padding: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontWeight: 700, color: 'var(--brand-cyan)', fontSize: '0.9rem' }}>
                {lightboxFoto.fase || 'Avance en Taller'}
              </span>
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setLightboxFoto(null)}
                aria-label="Cerrar foto"
              >
                <X size={16} />
              </WjgButton>
            </div>
            <img
              src={lightboxFoto.url}
              alt={lightboxFoto.nota || 'Evidencia de taller'}
              style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: '10px', background: 'var(--bg-elevated)' }}
            />
            {lightboxFoto.nota && (
              <p style={{ margin: '10px 0 0 0', fontSize: '0.84rem', color: 'var(--text-main)' }}>
                {lightboxFoto.nota}
              </p>
            )}
          </div>
        </div>
      )}

      <LegalDocumentsModal
        isOpen={Boolean(legalModalTab)}
        onClose={() => setLegalModalTab(null)}
        initialTab={legalModalTab || 'privacidad'}
        config={isIsolatedMode ? (publicTracking?.empresa_legal || config) : config}
      />
    </div>
  );
};
