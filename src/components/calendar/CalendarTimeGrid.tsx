import React, { useMemo } from 'react';
import { Clock, ExternalLink, Plus, Video } from 'lucide-react';
import { CalendarEvent, TipoEventoCalendario } from '../../types';
import { DayInfo } from './useDateNavigation';

interface CalendarTimeGridProps {
  mode: 'semana' | 'dia';
  days: DayInfo[];
  selectedDateStr: string;
  hoyStr: string;
  eventos: CalendarEvent[];
  colorMap: Record<TipoEventoCalendario, { bg: string; border: string; text: string; icon: string; label: string }>;
  onSelectEvent: (ev: CalendarEvent) => void;
  onCreateAtSlot: (dateStr: string, hourStr: string) => void;
}

const START_HOUR = 7;
const END_HOUR = 20;
const HOUR_HEIGHT = 56;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

function parseHourMinutes(ev: CalendarEvent): { startMin: number; durationMin: number; isTimed: boolean } {
  const raw = String(ev.fecha_inicio || '');
  const timeMatch = raw.match(/T(\d{2}):(\d{2})/) || String(ev.hora || '').match(/^(\d{2}):(\d{2})/);
  if (ev.todo_el_dia || !timeMatch) {
    return { startMin: 0, durationMin: 60, isTimed: false };
  }
  const h = Number(timeMatch[1]);
  const m = Number(timeMatch[2]);
  const startMin = h * 60 + m;

  let durationMin = 60;
  if (ev.fecha_fin && ev.fecha_fin.includes('T')) {
    const endMatch = ev.fecha_fin.match(/T(\d{2}):(\d{2})/);
    if (endMatch) {
      const endMin = Number(endMatch[1]) * 60 + Number(endMatch[2]);
      if (endMin > startMin) durationMin = Math.max(30, endMin - startMin);
    }
  }
  return { startMin, durationMin, isTimed: true };
}

export const CalendarTimeGrid: React.FC<CalendarTimeGridProps> = ({
  mode,
  days,
  selectedDateStr,
  hoyStr,
  eventos,
  colorMap,
  onSelectEvent,
  onCreateAtSlot,
}) => {
  const visibleDays = useMemo(() => {
    if (mode === 'dia') {
      const found = days.find(d => d.dateStr === selectedDateStr);
      if (found) return [found];
      return [
        {
          dateStr: selectedDateStr,
          dayNumber: Number(selectedDateStr.slice(8, 10)),
          dayOfWeekShort: '',
          dayOfWeekFull: selectedDateStr,
          isToday: selectedDateStr === hoyStr,
          isSelected: true,
          isCurrentMonth: true,
        },
      ];
    }
    return days;
  }, [mode, days, selectedDateStr, hoyStr]);

  const nowIndicatorTop = useMemo(() => {
    const now = new Date();
    const min = now.getHours() * 60 + now.getMinutes();
    if (min < START_HOUR * 60 || min > (END_HOUR + 1) * 60) return null;
    return ((min - START_HOUR * 60) / 60) * HOUR_HEIGHT;
  }, []);

  const gridCols = `64px repeat(${visibleDays.length}, minmax(${mode === 'semana' ? '135px' : '280px'}, 1fr))`;

  return (
    <div
      className="glass-card"
      style={{
        padding: '14px',
        borderRadius: '16px',
        overflowX: 'auto',
        border: '1px solid var(--border-subtle)',
      }}
    >
      {/* Cabecera de días */}
      <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '6px', marginBottom: '8px', alignItems: 'center' }}>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', fontWeight: 700, textAlign: 'center' }}>
          <Clock size={13} style={{ display: 'inline', marginRight: '3px' }} />
          AM/PM
        </div>
        {visibleDays.map(d => {
          const isHoy = d.dateStr === hoyStr;
          return (
            <div
              key={d.dateStr}
              style={{
                textAlign: 'center',
                padding: '6px 8px',
                borderRadius: '10px',
                background: isHoy ? 'rgba(56, 189, 248, 0.12)' : 'rgba(255,255,255,0.02)',
                border: isHoy ? '1px solid rgba(56, 189, 248, 0.45)' : '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: isHoy ? '#38bdf8' : 'var(--text-muted)', textTransform: 'uppercase' }}>
                {d.dayOfWeekFull || d.dateStr}
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 900, color: isHoy ? 'var(--brand-cyan)' : 'var(--text-main)' }}>
                {d.dayNumber}
              </div>
            </div>
          );
        })}
      </div>

      {/* Franja superior Todo el día / Entregas sin hora */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: gridCols,
          gap: '6px',
          paddingBottom: '10px',
          marginBottom: '10px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, paddingTop: '6px', textAlign: 'right', paddingRight: '6px' }}>
          Todo el día
        </div>
        {visibleDays.map(d => {
          const allDayEvs = eventos.filter(ev => {
            if (!ev.fecha_inicio.startsWith(d.dateStr)) return false;
            return !parseHourMinutes(ev).isTimed;
          });
          return (
            <div key={`all-${d.dateStr}`} style={{ display: 'flex', flexDirection: 'column', gap: '4px', minHeight: '28px' }}>
              {allDayEvs.map(ev => {
                const cfg = colorMap[ev.tipo_evento] || colorMap.evento_manual;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    style={{
                      textAlign: 'left',
                      background: cfg.bg,
                      border: `1px solid ${cfg.border}`,
                      color: cfg.text,
                      borderRadius: '6px',
                      padding: '4px 7px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      opacity: ev.estado === 'completado' ? 0.65 : 1,
                    }}
                  >
                    {cfg.icon} {ev.titulo}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Rejilla Horaria 07:00 - 20:00 */}
      <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '6px', position: 'relative' }}>
        {/* Columna de horas */}
        <div>
          {HOURS.map(h => (
            <div
              key={h}
              style={{
                height: `${HOUR_HEIGHT}px`,
                fontSize: '0.72rem',
                fontWeight: 700,
                color: 'var(--text-muted)',
                textAlign: 'right',
                paddingRight: '8px',
                transform: 'translateY(-6px)',
              }}
            >
              {String(h).padStart(2, '0')}:00
            </div>
          ))}
        </div>

        {/* Columnas por día */}
        {visibleDays.map(d => {
          const isHoy = d.dateStr === hoyStr;
          const timedEvs = eventos
            .filter(ev => ev.fecha_inicio.startsWith(d.dateStr))
            .map(ev => ({ ev, timing: parseHourMinutes(ev) }))
            .filter(x => x.timing.isTimed);

          return (
            <div
              key={`grid-${d.dateStr}`}
              style={{
                position: 'relative',
                height: `${HOURS.length * HOUR_HEIGHT}px`,
                background: isHoy ? 'rgba(56, 189, 248, 0.03)' : 'rgba(255,255,255,0.015)',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.06)',
                overflow: 'hidden',
              }}
            >
              {/* Celdas clicables por hora */}
              {HOURS.map(h => {
                const hourStr = `${String(h).padStart(2, '0')}:00`;
                return (
                  <div
                    key={h}
                    onClick={() => onCreateAtSlot(d.dateStr, hourStr)}
                    title={`Agendar el ${d.dateStr} a las ${hourStr}`}
                    style={{
                      height: `${HOUR_HEIGHT}px`,
                      borderBottom: '1px dashed rgba(255,255,255,0.06)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'flex-end',
                      alignItems: 'flex-start',
                      padding: '4px 6px',
                      transition: 'background 0.12s ease',
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = 'rgba(56, 189, 248, 0.06)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <Plus size={12} color="rgba(148, 163, 184, 0.45)" />
                  </div>
                );
              })}

              {/* Línea de hora actual */}
              {isHoy && nowIndicatorTop !== null && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: `${nowIndicatorTop}px`,
                    height: '2px',
                    background: '#38bdf8',
                    boxShadow: '0 0 8px rgba(56,189,248,0.8)',
                    zIndex: 4,
                    pointerEvents: 'none',
                  }}
                />
              )}

              {/* Bloques de eventos posicionados por hora */}
              {timedEvs.map(({ ev, timing }, idx) => {
                const clampedStart = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, timing.startMin));
                const topPx = ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT + 2;
                const heightPx = Math.max(32, (timing.durationMin / 60) * HOUR_HEIGHT - 4);
                const cfg = colorMap[ev.tipo_evento] || colorMap.evento_manual;

                return (
                  <div
                    key={ev.id}
                    onClick={e => {
                      e.stopPropagation();
                      onSelectEvent(ev);
                    }}
                    style={{
                      position: 'absolute',
                      top: `${topPx}px`,
                      left: `${4 + (idx % 2) * 4}px`,
                      right: '4px',
                      height: `${heightPx}px`,
                      background: cfg.bg,
                      border: `1px solid ${cfg.border}`,
                      borderLeft: `4px solid ${cfg.text}`,
                      borderRadius: '8px',
                      padding: '4px 8px',
                      cursor: 'pointer',
                      zIndex: 3,
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      backdropFilter: 'blur(6px)',
                      opacity: ev.estado === 'completado' ? 0.65 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          color: 'var(--text-main)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {cfg.icon} {ev.titulo}
                      </span>
                      {ev.meet_link && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            window.open(ev.meet_link!, '_blank', 'noopener,noreferrer');
                          }}
                          title="Unirse a Google Meet"
                          style={{
                            background: 'var(--wjg-tone-cyan-bg)',
                            border: '1px solid var(--wjg-tone-cyan-border)',
                            color: 'var(--wjg-tone-cyan-text)',
                            borderRadius: '6px',
                            padding: '2px 6px',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Video size={11} /> Meet
                        </button>
                      )}
                    </div>
                    {heightPx >= 46 && (
                      <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                        <span>{ev.hora}</span>
                        <span>{ev.responsable}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
