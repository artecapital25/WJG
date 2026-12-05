import {
  CalendarEvent,
  ConfiguracionTaller,
  GoogleCalendarAlertSettings,
  GoogleCalendarListItem,
  GoogleCalendarStatus,
} from '../types';
import { UsuarioTaller } from '../types/usuarios.types';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import {
  DispatchRequest,
  getTeamContacts,
  normalizeTextKey,
  resolveGroupDestination,
} from './messaging';
import {
  buildContextFromCalendarEvent,
  getTemplateByKey,
  renderPlantilla,
} from '../features/messagingTemplates';

const EDGE_FUNCTION_NAME = 'google-calendar-sync';

export interface GoogleCalendarActionResult {
  success: boolean;
  error?: string;
  needsSecrets?: boolean;
  missingSecrets?: string[];
  [key: string]: any;
}

/**
 * Regla RBAC estricta para cancelar o eliminar reuniones:
 * Solo permitido para cualquier Administrador (rol ADMIN*) o el creador del evento.
 */
export function canUserCancelOrDeleteEvent(
  event: Pick<CalendarEvent, 'creado_por_id' | 'creado_por_nombre' | 'entidad_origen_tipo'>,
  currentUser?: Pick<UsuarioTaller, 'id' | 'nombre' | 'rol'> | null
): boolean {
  if (!currentUser) return false;

  const rolUpper = String(currentUser.rol || '').toUpperCase();
  if (rolUpper.includes('ADMIN')) {
    return true;
  }

  if (event.creado_por_id && currentUser.id && event.creado_por_id === currentUser.id) {
    return true;
  }

  const creatorNorm = normalizeTextKey(event.creado_por_nombre);
  const userNorm = normalizeTextKey(currentUser.nombre);
  if (creatorNorm && userNorm) {
    if (creatorNorm === userNorm) return true;
    const creatorFirst = creatorNorm.split(' ')[0];
    const userFirst = userNorm.split(' ')[0];
    if (creatorFirst && userFirst && creatorFirst === userFirst) {
      return true;
    }
  }

  return false;
}

async function invokeSync(body: Record<string, any>): Promise<GoogleCalendarActionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      success: false,
      error: 'Supabase no está configurado en este entorno.',
    };
  }
  try {
    const { data, error } = await supabase.functions.invoke(EDGE_FUNCTION_NAME, {
      body,
    });
    if (error) {
      return {
        success: false,
        error: error.message || 'Error invocando google-calendar-sync.',
      };
    }
    return (data || { success: false, error: 'Respuesta vacía de google-calendar-sync.' }) as GoogleCalendarActionResult;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Error de red comunicando con Google Calendar.',
    };
  }
}

export function buildMeetingNotificationPayload(
  event: CalendarEvent,
  action: 'created' | 'updated' | 'cancelled',
  usuarios?: UsuarioTaller[],
  config?: ConfiguracionTaller | null
): DispatchRequest {
  const contacts = getTeamContacts(usuarios);
  const actionLabel =
    action === 'created'
      ? '📅 Nueva Reunión / Evento Agendado'
      : action === 'updated'
        ? '✏️ Reunión / Evento Actualizado'
        : '🚫 Reunión / Evento Cancelado';

  const fechaTexto = event.todo_el_dia
    ? `${event.fecha_inicio.slice(0, 10)} (Todo el día)`
    : `${event.fecha_inicio.slice(0, 10)} ${event.fecha_inicio.includes('T') ? event.fecha_inicio.slice(11, 16) : event.hora || ''}`;

  const invitadosEmails = new Map<string, { correo: string; nombre: string }>();
  for (const inv of event.invitados || []) {
    if (inv.email && inv.email.includes('@')) {
      invitadosEmails.set(inv.email.toLowerCase(), {
        correo: inv.email,
        nombre: inv.nombre || inv.email,
      });
    }
  }
  if (invitadosEmails.size === 0) {
    for (const c of contacts) {
      if (c.correo) {
        invitadosEmails.set(c.correo.toLowerCase(), {
          correo: c.correo,
          nombre: c.nombreCorto,
        });
      }
    }
  }

  const groupTarget = resolveGroupDestination('general', config);
  const whatsappTargets = groupTarget?.jid
    ? [{
        type: 'group' as const,
        label: groupTarget.nombre || groupTarget.etiqueta || 'Grupo WJGEEKS',
        whatsappTarget: groupTarget.jid,
        groupChannel: 'general' as const,
      }]
    : contacts.map(c => ({
        type: 'individual' as const,
        label: c.nombreCorto,
        whatsappTarget: c.telefonoE164,
        correo: c.correo,
      }));

  const lines = [
    `*${actionLabel}*`,
    `📌 *Título:* ${event.titulo}`,
    `🗓️ *Fecha y Hora:* ${fechaTexto}`,
    `👤 *Responsable:* ${event.responsable || 'Todos'}`,
  ];
  if (event.ubicacion) lines.push(`📍 *Lugar:* ${event.ubicacion}`);
  if (event.meet_link && action !== 'cancelled') lines.push(`🎥 *Google Meet:* ${event.meet_link}`);
  if (event.descripcion) lines.push(`📝 *Detalle:* ${event.descripcion}`);
  lines.push(`\n_Enviado desde WJGEEKS 3D PRO_`);

  const tplReunion = getTemplateByKey('reunion_calendario');
  const ctxCal = buildContextFromCalendarEvent(
    action === 'cancelled' ? { ...event, meet_link: '' } : event,
    actionLabel
  );
  const rendered = tplReunion ? renderPlantilla(tplReunion, ctxCal) : null;

  return {
    context: 'general',
    entidadTipo: 'calendar_event',
    entidadId: event.id,
    whatsappEnabled: true,
    emailEnabled: true,
    whatsappTargets,
    emailTargets: Array.from(invitadosEmails.values()),
    whatsappText: rendered?.whatsappText || lines.join('\n'),
    emailSubject: rendered?.emailSubject || `${actionLabel}: ${event.titulo}`,
    emailType: rendered?.emailType || 'alerta_equipo',
    emailBadge: rendered?.emailBadge,
    emailTitle: rendered?.emailTitle,
    emailBody: rendered?.emailBody,
    emailCtaLabel: rendered?.emailCtaLabel,
    accentTone: rendered?.accentTone,
    templateKey: 'reunion_calendario',
    emailData: {
      ...(rendered?.emailData || {}),
      titulo: event.titulo,
      asignado_a: event.responsable || 'Todos',
      fecha: fechaTexto,
      descripcion: [
        event.descripcion || '',
        event.ubicacion ? `Lugar: ${event.ubicacion}` : '',
        event.meet_link && action !== 'cancelled' ? `Enlace Google Meet: ${event.meet_link}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    },
    trackingUrl: (action !== 'cancelled' ? event.meet_link : undefined) || event.google_html_link || undefined,
    tallerConfig: config,
    usuarios,
    allowWakeUpRetry: true,
  };
}

export const GoogleCalendarService = {
  async getStatus(): Promise<GoogleCalendarStatus | null> {
    const res = await invokeSync({ action: 'status' });
    if (!res.success && !('connected' in res)) return null;
    return {
      provider_mode: res.provider_mode || 'apps_script',
      apps_script_url: res.apps_script_url || null,
      advanced_calendar_enabled: Boolean(res.advanced_calendar_enabled),
      hasGoogleSecrets: Boolean(res.hasGoogleSecrets),
      missingSecrets: Array.isArray(res.missingSecrets) ? res.missingSecrets : [],
      connected: Boolean(res.connected),
      google_email: res.google_email || null,
      calendar_id: res.calendar_id || 'primary',
      calendar_summary: res.calendar_summary || null,
      is_shared_team_calendar: Boolean(res.is_shared_team_calendar),
      connected_by: res.connected_by || null,
      connected_at: res.connected_at || null,
      last_sync_at: res.last_sync_at || null,
      auto_accept_acl_emails: Array.isArray(res.auto_accept_acl_emails) ? res.auto_accept_acl_emails : [],
      alert_settings: res.alert_settings || {
        enabled: true,
        cotizacion_dias_sin_produccion: 2,
        hora_alerta_am: '09:00',
        recordatorio_dia_antes_min: 1440,
        recordatorio_mismo_dia_min: 30,
        dispatch_whatsapp: true,
        dispatch_email: true,
        auto_close_resolved: true,
      },
    };
  },

  async connectAppsScript(
    appsScriptUrl: string,
    connectedBy?: string,
    teamEmails?: string[]
  ): Promise<GoogleCalendarActionResult> {
    return invokeSync({
      action: 'connect_apps_script',
      apps_script_url: appsScriptUrl,
      connected_by: connectedBy,
      team_emails: teamEmails,
    });
  },

  async getAuthUrl(redirectUri: string): Promise<GoogleCalendarActionResult> {
    return invokeSync({ action: 'get_auth_url', redirect_uri: redirectUri });
  },

  async exchangeCode(
    code: string,
    redirectUri: string,
    connectedBy?: string,
    teamEmails?: string[]
  ): Promise<GoogleCalendarActionResult> {
    return invokeSync({
      action: 'exchange_code',
      code,
      redirect_uri: redirectUri,
      connected_by: connectedBy,
      team_emails: teamEmails,
    });
  },

  async listCalendars(): Promise<{ success: boolean; calendars: GoogleCalendarListItem[]; active_calendar_id?: string; error?: string }> {
    const res = await invokeSync({ action: 'list_calendars' });
    return {
      success: Boolean(res.success),
      calendars: Array.isArray(res.calendars) ? res.calendars : [],
      active_calendar_id: res.active_calendar_id,
      error: res.error,
    };
  },

  async selectCalendar(params: {
    calendar_id?: string;
    calendar_summary?: string;
    is_shared_team_calendar?: boolean;
    create_shared_team_calendar?: boolean;
    team_emails?: string[];
  }): Promise<GoogleCalendarActionResult> {
    return invokeSync({ action: 'select_calendar', ...params });
  },

  async syncTeamAcl(teamEmails: string[]): Promise<GoogleCalendarActionResult> {
    return invokeSync({ action: 'sync_team_acl', team_emails: teamEmails });
  },

  async saveSettings(alertSettings: GoogleCalendarAlertSettings): Promise<GoogleCalendarActionResult> {
    return invokeSync({ action: 'save_settings', alert_settings: alertSettings });
  },

  async disconnect(): Promise<GoogleCalendarActionResult> {
    return invokeSync({ action: 'disconnect' });
  },

  async createEvent(event: CalendarEvent, localEventId?: string): Promise<GoogleCalendarActionResult> {
    return invokeSync({
      action: 'create_event',
      event,
      local_event_id: localEventId || event.id,
      calendar_id: event.google_calendar_id,
    });
  },

  async updateEvent(
    googleEventId: string,
    event: CalendarEvent,
    opts?: { localEventId?: string; resolve?: boolean }
  ): Promise<GoogleCalendarActionResult> {
    return invokeSync({
      action: 'update_event',
      google_event_id: googleEventId,
      event,
      local_event_id: opts?.localEventId || event.id,
      resolve: Boolean(opts?.resolve),
      calendar_id: event.google_calendar_id,
    });
  },

  async resolveEvent(googleEventId: string, event: CalendarEvent): Promise<GoogleCalendarActionResult> {
    return this.updateEvent(googleEventId, event, { localEventId: event.id, resolve: true });
  },

  async deleteEvent(googleEventId: string, calendarId?: string): Promise<GoogleCalendarActionResult> {
    return invokeSync({
      action: 'delete_event',
      google_event_id: googleEventId,
      calendar_id: calendarId,
    });
  },

  async pullEvents(timeMin?: string, timeMax?: string): Promise<GoogleCalendarActionResult> {
    return invokeSync({
      action: 'pull_events',
      time_min: timeMin,
      time_max: timeMax,
    });
  },
};
