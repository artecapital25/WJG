import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  Plus,
  Repeat,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  CalendarEvent,
  Cliente,
  InvitadoCalendario,
  TipoEventoCalendario,
} from '../../types';
import { UsuarioTaller } from '../../types/usuarios.types';
import { canUserCancelOrDeleteEvent } from '../../services/googleCalendarService';
import {
  WjgBadge,
  WjgButton,
  WjgConfirmModal,
  WjgModal,
  WjgSelect,
  WjgSwitch,
  WjgTextArea,
  WjgTextInput,
  toast,
} from '../ui';

export interface CalendarEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEvent?: CalendarEvent | null;
  defaultDateStr?: string;
  defaultHour?: string; // 'HH:mm'
  usuarios?: UsuarioTaller[];
  clientes?: Cliente[];
  currentUser?: UsuarioTaller | null;
  activeOperator?: string;
  googleConnected?: boolean;
  onSave: (
    event: CalendarEvent,
    options: { notifyTeam: boolean; syncGoogle: boolean }
  ) => Promise<void> | void;
  onDelete?: (event: CalendarEvent) => Promise<void> | void;
}

const REMINDER_PRESETS = [
  { label: '1 día antes', minutes: 1440 },
  { label: '1 hora antes', minutes: 60 },
  { label: '30 min antes', minutes: 30 },
  { label: '15 min antes', minutes: 15 },
];

export const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  isOpen,
  onClose,
  initialEvent,
  defaultDateStr,
  defaultHour,
  usuarios = [],
  clientes = [],
  currentUser,
  activeOperator = 'Equipo',
  googleConnected = false,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(initialEvent?.id);

  const [titulo, setTitulo] = useState('');
  const [tipoEvento, setTipoEvento] = useState<TipoEventoCalendario>('reunion_equipo');
  const [fechaInicio, setFechaInicio] = useState('');
  const [horaInicio, setHoraInicio] = useState('09:00');
  const [horaFin, setHoraFin] = useState('10:00');
  const [todoElDia, setTodoElDia] = useState(false);
  const [ubicacion, setUbicacion] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [responsable, setResponsable] = useState('Todos');
  const [generarMeet, setGenerarMeet] = useState(true);
  const [esRecurrente, setEsRecurrente] = useState(false);
  const [reglaRecurrencia, setReglaRecurrencia] = useState<'diaria' | 'semanal' | 'quincenal' | 'mensual'>('semanal');
  const [recordatoriosMin, setRecordatoriosMin] = useState<number[]>([1440, 30]);
  const [invitados, setInvitados] = useState<InvitadoCalendario[]>([]);
  const [externalEmail, setExternalEmail] = useState('');
  const [clientePickId, setClientePickId] = useState('');
  const [notifyTeam, setNotifyTeam] = useState(true);
  const [syncGoogle, setSyncGoogle] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const teamUsers = useMemo(() => {
    const active = usuarios.filter(u => u.activo !== false);
    if (active.length > 0) return active;
    return [
      { id: '08c6c49a-0422-414b-813e-8f58fa651bd5', nombre: 'Germán', email: 'german.951026@gmail.com', rol: 'ADMIN_COBRANZAS' },
      { id: 'a48df7ca-8b06-4bab-bfa4-3b058912b06f', nombre: 'Juan', email: 'davidguz0812@gmail.com', rol: 'ADMIN_COBRANZAS' },
      { id: '4485aa21-3896-4510-b693-fc68e947372d', nombre: 'Wendy', email: 'wendysami97@gmail.com', rol: 'ADMIN_COBRANZAS' },
    ] as UsuarioTaller[];
  }, [usuarios]);

  useEffect(() => {
    if (!isOpen) return;

    if (initialEvent) {
      setTitulo(initialEvent.titulo || '');
      setTipoEvento(initialEvent.tipo_evento || 'reunion_equipo');
      const startYmd = (initialEvent.fecha_inicio || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
      setFechaInicio(startYmd);
      const startH = initialEvent.fecha_inicio?.includes('T')
        ? initialEvent.fecha_inicio.slice(11, 16)
        : initialEvent.hora && /^\d{2}:\d{2}/.test(initialEvent.hora)
          ? initialEvent.hora.slice(0, 5)
          : '09:00';
      const endH = initialEvent.fecha_fin?.includes('T')
        ? initialEvent.fecha_fin.slice(11, 16)
        : (() => {
            const [h, m] = startH.split(':').map(Number);
            const nextH = ((h || 9) + 1) % 24;
            return `${String(nextH).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
          })();
      setHoraInicio(startH);
      setHoraFin(endH);
      setTodoElDia(Boolean(initialEvent.todo_el_dia));
      setUbicacion(initialEvent.ubicacion || '');
      setDescripcion(initialEvent.descripcion || '');
      setResponsable(initialEvent.responsable || 'Todos');
      setGenerarMeet(Boolean(initialEvent.meet_link || initialEvent.generar_meet));
      setEsRecurrente(Boolean(initialEvent.es_recurrente));
      setReglaRecurrencia(initialEvent.regla_recurrencia || 'semanal');
      setRecordatoriosMin(
        Array.isArray(initialEvent.recordatorios_min) && initialEvent.recordatorios_min.length > 0
          ? initialEvent.recordatorios_min
          : [1440, 30]
      );
      setInvitados(Array.isArray(initialEvent.invitados) ? initialEvent.invitados : []);
      setNotifyTeam(true);
      setSyncGoogle(googleConnected);
    } else {
      const today = defaultDateStr || new Date().toISOString().slice(0, 10);
      const startH = defaultHour && /^\d{2}:\d{2}$/.test(defaultHour) ? defaultHour : '09:00';
      const [h, m] = startH.split(':').map(Number);
      const endH = `${String(((h || 9) + 1) % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
      setTitulo('');
      setTipoEvento('reunion_equipo');
      setFechaInicio(today);
      setHoraInicio(startH);
      setHoraFin(endH);
      setTodoElDia(false);
      setUbicacion('');
      setDescripcion('');
      setResponsable('Todos');
      setGenerarMeet(true);
      setEsRecurrente(false);
      setReglaRecurrencia('semanal');
      setRecordatoriosMin([1440, 30]);
      setInvitados(
        teamUsers
          .filter(u => u.email && u.email.includes('@'))
          .map(u => ({
            email: u.email!,
            nombre: u.nombre,
            userId: u.id,
            responseStatus: 'accepted',
          }))
      );
      setNotifyTeam(true);
      setSyncGoogle(googleConnected);
    }
    setExternalEmail('');
    setClientePickId('');
  }, [isOpen, initialEvent, defaultDateStr, defaultHour, googleConnected, teamUsers]);

  const canDelete = useMemo(() => {
    if (!initialEvent || !onDelete) return false;
    return canUserCancelOrDeleteEvent(initialEvent, currentUser);
  }, [initialEvent, onDelete, currentUser]);

  const toggleTeamMember = (u: UsuarioTaller) => {
    if (!u.email) {
      toast.warning(`${u.nombre} no tiene correo configurado en Usuarios.`);
      return;
    }
    const emailLower = u.email.toLowerCase();
    const exists = invitados.some(i => i.email.toLowerCase() === emailLower);
    if (exists) {
      setInvitados(prev => prev.filter(i => i.email.toLowerCase() !== emailLower));
    } else {
      setInvitados(prev => [
        ...prev,
        { email: u.email!, nombre: u.nombre, userId: u.id, responseStatus: 'accepted' },
      ]);
    }
  };

  const inviteAllTeam = () => {
    const merged = new Map<string, InvitadoCalendario>();
    for (const inv of invitados) merged.set(inv.email.toLowerCase(), inv);
    for (const u of teamUsers) {
      if (u.email && u.email.includes('@')) {
        merged.set(u.email.toLowerCase(), {
          email: u.email,
          nombre: u.nombre,
          userId: u.id,
          responseStatus: 'accepted',
        });
      }
    }
    setInvitados(Array.from(merged.values()));
  };

  const addExternalAttendee = () => {
    const clean = externalEmail.trim();
    if (!clean || !clean.includes('@')) {
      toast.warning('Ingresa un correo válido.');
      return;
    }
    if (!invitados.some(i => i.email.toLowerCase() === clean.toLowerCase())) {
      setInvitados(prev => [...prev, { email: clean, nombre: clean.split('@')[0], responseStatus: 'needsAction' }]);
    }
    setExternalEmail('');
  };

  const handleSelectCliente = (cliId: string) => {
    setClientePickId(cliId);
    const cli = clientes.find(c => c.id === cliId);
    if (!cli?.correo || !cli.correo.includes('@')) {
      toast.warning('Este cliente no tiene correo registrado.');
      return;
    }
    if (!invitados.some(i => i.email.toLowerCase() === cli.correo.toLowerCase())) {
      setInvitados(prev => [
        ...prev,
        { email: cli.correo, nombre: cli.nombre, responseStatus: 'needsAction' },
      ]);
    }
  };

  const toggleReminder = (minutes: number) => {
    setRecordatoriosMin(prev =>
      prev.includes(minutes) ? prev.filter(m => m !== minutes) : [...prev, minutes].sort((a, b) => b - a)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) {
      toast.warning('Escribe un título para el evento o reunión.');
      return;
    }
    if (!fechaInicio) {
      toast.warning('Selecciona la fecha del evento.');
      return;
    }

    setSaving(true);
    try {
      const startIso = todoElDia ? fechaInicio : `${fechaInicio}T${horaInicio}:00-05:00`;
      let safeHoraFin = horaFin;
      if (!todoElDia && horaFin <= horaInicio) {
        const [h, m] = horaInicio.split(':').map(Number);
        safeHoraFin = `${String(((h || 9) + 1) % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
      }
      const endIso = todoElDia ? fechaInicio : `${fechaInicio}T${safeHoraFin}:00-05:00`;

      const eventId =
        initialEvent?.id ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `ev-${Date.now()}`);

      const colorByType: Record<string, string> = {
        reunion_equipo: '#38bdf8',
        reunion_cliente: '#a855f7',
        evento_manual: '#60a5fa',
        rutina_diaria: '#34d399',
        tarea_grupal: '#c084fc',
        tarea_individual: '#fbbf24',
      };

      const eventPayload: CalendarEvent = {
        ...(initialEvent || {}),
        id: eventId,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || undefined,
        fecha_inicio: startIso,
        fecha_fin: endIso,
        hora: todoElDia ? 'Todo el día' : `${horaInicio} - ${safeHoraFin}`,
        todo_el_dia: todoElDia,
        tipo_evento: tipoEvento,
        color: colorByType[tipoEvento] || '#38bdf8',
        responsable,
        es_recurrente: esRecurrente,
        regla_recurrencia: esRecurrente ? reglaRecurrencia : undefined,
        estado: initialEvent?.estado || 'pendiente',
        entidad_origen_tipo: initialEvent?.entidad_origen_tipo || 'evento_manual',
        modulo_origen: initialEvent?.modulo_origen || 'calendario',
        ubicacion: ubicacion.trim() || undefined,
        generar_meet: generarMeet,
        meet_link: generarMeet ? initialEvent?.meet_link : undefined,
        invitados,
        recordatorios_min: recordatoriosMin.length > 0 ? recordatoriosMin : [30],
        creado_por_id: initialEvent?.creado_por_id || currentUser?.id,
        creado_por_nombre: initialEvent?.creado_por_nombre || currentUser?.nombre || activeOperator,
        updated_at: new Date().toISOString(),
        created_at: initialEvent?.created_at || new Date().toISOString(),
      };

      await onSave(eventPayload, {
        notifyTeam,
        syncGoogle: googleConnected && syncGoogle,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!initialEvent || !onDelete) return;
    setDeleting(true);
    try {
      await onDelete(initialEvent);
      setConfirmDeleteOpen(false);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <WjgModal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="660px"
        title={isEditing ? 'Editar Reunión / Compromiso' : 'Nueva Reunión / Evento'}
        subtitle="Agenda con Google Meet automático, aceptación del equipo y recordatorios"
        icon={<Video size={20} color="#38bdf8" />}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              {isEditing && onDelete && (
                canDelete ? (
                  <WjgButton
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 size={15} />}
                    onClick={() => setConfirmDeleteOpen(true)}
                  >
                    Cancelar Reunión
                  </WjgButton>
                ) : (
                  <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    Solo el creador o un Admin puede cancelar este evento
                  </span>
                )
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
              <WjgButton variant="secondary" size="sm" onClick={onClose} disabled={saving}>
                Cerrar
              </WjgButton>
              <WjgButton variant="save" size="sm" loading={saving} onClick={handleSubmit}>
                {isEditing ? 'Guardar Cambios' : 'Crear y Agendar'}
              </WjgButton>
            </div>
          </div>
        }
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <WjgTextInput
            label="Título del Evento o Reunión *"
            placeholder="Ej. Revisión semanal de producción SLA / Llamada cliente Diorama"
            value={titulo}
            onChange={setTitulo}
            required
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
            <div>
              <label className="form-label">Tipo de Evento</label>
              <WjgSelect
                value={tipoEvento}
                onChange={v => setTipoEvento(v as TipoEventoCalendario)}
                options={[
                  { value: 'reunion_equipo', label: '🎥 Reunión de Equipo' },
                  { value: 'reunion_cliente', label: '🤝 Reunión con Cliente' },
                  { value: 'evento_manual', label: '📅 Evento / Recordatorio' },
                  { value: 'rutina_diaria', label: '🔄 Rutina Periódica' },
                ]}
              />
            </div>

            <div>
              <label className="form-label">Responsable</label>
              <WjgSelect
                value={responsable}
                onChange={setResponsable}
                options={[
                  { value: 'Todos', label: '★ Todo el Equipo' },
                  ...teamUsers.map(u => ({ value: u.nombre, label: u.nombre })),
                ]}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
            <div>
              <label className="form-label">Fecha</label>
              <input
                type="date"
                className="form-input"
                value={fechaInicio}
                onChange={e => setFechaInicio(e.target.value)}
                required
              />
            </div>

            {!todoElDia && (
              <>
                <div>
                  <label className="form-label">Hora Inicio</label>
                  <input
                    type="time"
                    className="form-input"
                    value={horaInicio}
                    onChange={e => setHoraInicio(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label">Hora Fin</label>
                  <input
                    type="time"
                    className="form-input"
                    value={horaFin}
                    onChange={e => setHoraFin(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <WjgSwitch
              checked={todoElDia}
              onChange={setTodoElDia}
              label="Evento de todo el día"
              description="Oculta horas específicas"
            />
            <WjgSwitch
              checked={generarMeet}
              onChange={setGenerarMeet}
              label="Generar enlace Google Meet"
              description={googleConnected ? 'Crea sala de videollamada real al sincronizar' : 'Se generará al conectar Google Calendar'}
              accentColor="#38bdf8"
            />
          </div>

          {initialEvent?.meet_link && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 14px',
                borderRadius: '12px',
                background: 'rgba(56, 189, 248, 0.1)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <Video size={17} color="#38bdf8" />
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#e0f2fe', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {initialEvent.meet_link}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <WjgButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<Copy size={13} />}
                  onClick={() => {
                    navigator.clipboard?.writeText(initialEvent.meet_link!);
                    toast.success('Enlace Meet copiado');
                  }}
                >
                  Copiar
                </WjgButton>
                <WjgButton
                  variant="cyan"
                  size="sm"
                  leftIcon={<ExternalLink size={13} />}
                  onClick={() => window.open(initialEvent.meet_link!, '_blank', 'noopener,noreferrer')}
                >
                  Unirse
                </WjgButton>
              </div>
            </div>
          )}

          {/* Invitados y Aceptación Automática */}
          <div
            style={{
              padding: '12px',
              borderRadius: '12px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Users size={15} color="#38bdf8" />
                Participantes ({invitados.length})
              </span>
              <WjgButton variant="secondary" size="sm" onClick={inviteAllTeam}>
                Invitar a todo el equipo
              </WjgButton>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {teamUsers.map(u => {
                const selected = Boolean(u.email && invitados.some(i => i.email.toLowerCase() === u.email!.toLowerCase()));
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleTeamMember(u)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '9999px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: selected ? '1px solid var(--brand-cyan)' : '1px solid var(--border-subtle)',
                      background: selected ? 'var(--wjg-tone-cyan-bg)' : 'var(--bg-surface)',
                      color: selected ? 'var(--wjg-tone-cyan-text)' : 'var(--text-muted)',
                    }}
                  >
                    {selected ? '✓ ' : '+ '}
                    {u.nombre.split(' ')[0]} {u.email ? `(${u.email})` : '(sin correo)'}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="email"
                  className="form-input"
                  placeholder="Agregar correo externo..."
                  value={externalEmail}
                  onChange={e => setExternalEmail(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addExternalAttendee();
                    }
                  }}
                />
                <WjgButton variant="secondary" size="sm" onClick={addExternalAttendee} leftIcon={<Plus size={14} />}>
                  Añadir
                </WjgButton>
              </div>

              {clientes.some(c => c.correo && c.correo.includes('@')) && (
                <WjgSelect
                  compact
                  value={clientePickId}
                  onChange={handleSelectCliente}
                  placeholder="Invitar cliente por correo..."
                  options={clientes
                    .filter(c => c.correo && c.correo.includes('@'))
                    .map(c => ({ value: c.id, label: c.nombre, subtitle: c.correo }))}
                />
              )}
            </div>

            {invitados.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {invitados.map(inv => (
                  <WjgBadge key={inv.email} variant="cyan">
                    <span>{inv.nombre || inv.email}</span>
                    <button
                      type="button"
                      onClick={() => setInvitados(prev => prev.filter(i => i.email !== inv.email))}
                      style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                      aria-label={`Quitar a ${inv.email}`}
                    >
                      <X size={12} />
                    </button>
                  </WjgBadge>
                ))}
              </div>
            )}
          </div>

          {/* Recordatorios Google + Recurrencia */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={14} color="#fbbf24" />
                Alertas Google Calendar
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {REMINDER_PRESETS.map(p => {
                  const active = recordatoriosMin.includes(p.minutes);
                  return (
                    <button
                      key={p.minutes}
                      type="button"
                      onClick={() => toggleReminder(p.minutes)}
                      style={{
                        padding: '5px 9px',
                        borderRadius: '8px',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: active ? '1px solid var(--wjg-tone-warning-border)' : '1px solid var(--border-subtle)',
                        background: active ? 'var(--wjg-tone-warning-bg)' : 'var(--bg-surface)',
                        color: active ? 'var(--wjg-tone-warning-text)' : 'var(--text-muted)',
                      }}
                    >
                      {active ? '🔔 ' : ''}
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: esRecurrente ? '8px' : 0 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Repeat size={14} color="#34d399" />
                  Repetir evento
                </span>
                <input
                  type="checkbox"
                  checked={esRecurrente}
                  onChange={e => setEsRecurrente(e.target.checked)}
                />
              </div>
              {esRecurrente && (
                <WjgSelect
                  compact
                  value={reglaRecurrencia}
                  onChange={v => setReglaRecurrencia(v as any)}
                  options={[
                    { value: 'diaria', label: 'Todos los días' },
                    { value: 'semanal', label: 'Cada semana' },
                    { value: 'quincenal', label: 'Cada 15 días' },
                    { value: 'mensual', label: 'Cada mes' },
                  ]}
                />
              )}
            </div>
          </div>

          <WjgTextInput
            label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <MapPin size={13} /> Ubicación / Sala (opcional)
              </span>
            }
            placeholder="Ej. Taller Principal WJGEEKS / Enlace virtual Meet"
            value={ubicacion}
            onChange={setUbicacion}
          />

          <WjgTextArea
            label="Agenda / Notas de la Reunión"
            placeholder="Puntos a tratar, enlaces de referencia o acuerdos esperados..."
            value={descripcion}
            onChange={setDescripcion}
            rows={3}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <WjgSwitch
              checked={notifyTeam}
              onChange={setNotifyTeam}
              label="Notificar por WhatsApp y Correo"
              description="Envía la invitación y enlace Meet al guardar"
              accentColor="#10b981"
            />
            {googleConnected && (
              <WjgSwitch
                checked={syncGoogle}
                onChange={setSyncGoogle}
                label="Sincronizar con Google Calendar"
                description="Actualiza el calendario compartido maestro"
                accentColor="#38bdf8"
              />
            )}
          </div>
        </form>
      </WjgModal>

      <WjgConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="¿Cancelar y eliminar este evento?"
        confirmText="Sí, cancelar evento"
        message={
          <span>
            Se eliminará <strong>{initialEvent?.titulo}</strong> de WJGEEKS 3D PRO
            {initialEvent?.google_event_id ? ' y también se cancelará en Google Calendar notificando a los invitados.' : '.'}
          </span>
        }
      />
    </>
  );
};
