import React from 'react';
import {
  Clock,
  Calendar,
  ArrowUpRight,
  Video,
  Edit3,
  Users,
} from 'lucide-react';
import { CalendarEvent, TipoEventoCalendario } from '../../types';
import { WjgButton, getAlertSurfaceClassName, resolveCalendarEventAlert } from '../ui';

interface MobileEventCardProps {
  event: CalendarEvent;
  onDeepLink: (event: CalendarEvent) => void;
  onReschedule?: (event: CalendarEvent) => void;
  onEdit?: (event: CalendarEvent) => void;
}

const COLORES_TIPO: Record<TipoEventoCalendario, { bg: string; border: string; text: string; icon: string; label: string }> = {
  reunion_equipo: { bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.45)', text: '#38bdf8', icon: '🎥', label: 'Reunión Equipo' },
  reunion_cliente: { bg: 'rgba(168, 85, 247, 0.14)', border: 'rgba(168, 85, 247, 0.45)', text: '#c084fc', icon: '🤝', label: 'Reunión Cliente' },
  evento_manual: { bg: 'rgba(96, 165, 250, 0.14)', border: 'rgba(96, 165, 250, 0.4)', text: '#60a5fa', icon: '📅', label: 'Evento' },
  vencimiento_cobro: { bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.4)', text: '#f87171', icon: '💰', label: 'Cobro Pendiente' },
  alerta_pos: { bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.4)', text: '#f87171', icon: '🧾', label: 'POS Sin Pagar' },
  alerta_stock: { bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.4)', text: '#fbbf24', icon: '📦', label: 'Stock Crítico' },
  entrega_pedido: { bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.4)', text: '#38bdf8', icon: '🛠️', label: 'Entrega de Pedido' },
  tarea_individual: { bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.4)', text: '#fbbf24', icon: '👤', label: 'Tarea Individual' },
  tarea_grupal: { bg: 'rgba(168, 85, 247, 0.12)', border: 'rgba(168, 85, 247, 0.4)', text: '#c084fc', icon: '👥', label: 'Tarea Grupal' },
  rutina_diaria: { bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.4)', text: '#34d399', icon: '🔄', label: 'Rutina Diaria' },
  llegada_insumo: { bg: 'rgba(236, 72, 153, 0.12)', border: 'rgba(236, 72, 153, 0.4)', text: '#f472b6', icon: '🛒', label: 'Insumo Taller' },
  vencimiento_cotizacion: { bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.4)', text: '#fbbf24', icon: '📄', label: 'Cotización' },
};

const AVATARES_RESPONSABLE: Record<string, { color: string; badge: string }> = {
  'Germán': { color: '#0ea5e9', badge: 'G' },
  'Wendy': { color: '#ec4899', badge: 'W' },
  'Juan': { color: '#f59e0b', badge: 'J' },
  'Todos': { color: '#10b981', badge: '★' },
};

export const MobileEventCard: React.FC<MobileEventCardProps> = ({
  event,
  onDeepLink,
  onReschedule,
  onEdit,
}) => {
  const cfg = COLORES_TIPO[event.tipo_evento] || COLORES_TIPO.evento_manual;
  const resp = AVATARES_RESPONSABLE[event.responsable] || { color: '#94a3b8', badge: event.responsable?.charAt(0) || '?' };
  const esCobro = event.tipo_evento === 'vencimiento_cobro' || event.tipo_evento === 'alerta_pos';

  const eventAlert = resolveCalendarEventAlert({
    tipo_evento: event.tipo_evento,
    estado: event.estado,
    fecha_inicio: event.fecha_inicio,
  });

  const handlePrimaryClick = () => {
    if (onEdit && (!event.entidad_origen_tipo || event.entidad_origen_tipo === 'evento_manual')) {
      onEdit(event);
    } else {
      onDeepLink(event);
    }
  };

  return (
    <div
      onClick={handlePrimaryClick}
      className={getAlertSurfaceClassName(eventAlert.tone, 'mobile-event-card')}
      style={{
        borderRadius: '14px',
        padding: '14px 16px',
        minHeight: '52px',
        touchAction: 'manipulation',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        transition: 'transform 0.15s ease, border-color 0.15s ease',
        userSelect: 'none',
      }}
    >
      {/* 1. Fila Superior */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '1rem' }}>{cfg.icon}</span>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              color: cfg.text,
              background: cfg.bg,
              border: `1px solid ${cfg.border}`,
              padding: '2px 8px',
              borderRadius: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.02em',
            }}
          >
            {cfg.label}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
            <Clock size={11} />
            {event.hora || (event.todo_el_dia ? 'Todo el día' : 'Programado')}
          </span>
          <span
            title={`Responsable: ${event.responsable}`}
            style={{
              width: '22px',
              height: '22px',
              borderRadius: '50%',
              backgroundColor: resp.color,
              color: '#ffffff',
              fontSize: '0.7rem',
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `0 0 6px ${resp.color}66`,
            }}
          >
            {resp.badge}
          </span>
        </div>
      </div>

      {/* 2. Título y Descripción */}
      <div>
        <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.3, letterSpacing: '-0.01em' }}>
          {event.titulo}
        </h4>
        {event.descripcion && (
          <p
            style={{
              margin: '3px 0 0',
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
              lineHeight: 1.4,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {event.descripcion}
          </p>
        )}
      </div>

      {/* Botón Google Meet Táctil (>=44px) si existe */}
      {event.meet_link && (
        <WjgButton
          variant="cyan"
          size="sm"
          fullWidth
          style={{ minHeight: '44px' }}
          leftIcon={<Video size={16} />}
          onClick={e => {
            e.stopPropagation();
            window.open(event.meet_link!, '_blank', 'noopener,noreferrer');
          }}
        >
          Unirse a Google Meet
        </WjgButton>
      )}

      {/* 3. Fila Inferior */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: '6px',
          borderTop: '1px solid var(--border-subtle)',
          marginTop: '2px',
          flexWrap: 'wrap',
          gap: '6px',
        }}
      >
        {event.monto !== undefined && event.monto > 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '0.92rem', fontWeight: 900, color: esCobro ? '#f87171' : '#34d399', fontFamily: 'var(--font-display, inherit)' }}>
              ${event.monto.toLocaleString('es-CO')} COP
            </span>
          </div>
        ) : (
          <div style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Calendar size={11} />
              {event.fecha_inicio.slice(0, 10)}
            </span>
            {Array.isArray(event.invitados) && event.invitados.length > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#38bdf8' }}>
                <Users size={11} /> {event.invitados.length}
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {onEdit && (
            <WjgButton
              variant="secondary"
              size="sm"
              style={{ minHeight: '34px', padding: '4px 10px', fontSize: '0.72rem' }}
              leftIcon={<Edit3 size={12} />}
              onClick={e => {
                e.stopPropagation();
                onEdit(event);
              }}
            >
              Editar
            </WjgButton>
          )}
          {onReschedule && !onEdit && (
            <WjgButton
              variant="secondary"
              size="sm"
              style={{ minHeight: '34px', padding: '4px 10px', fontSize: '0.72rem' }}
              onClick={e => {
                e.stopPropagation();
                onReschedule(event);
              }}
            >
              Mover
            </WjgButton>
          )}

          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.75rem', fontWeight: 700, color: '#38bdf8' }}>
            <span>Abrir</span>
            <ArrowUpRight size={13} />
          </span>
        </div>
      </div>
    </div>
  );
};
