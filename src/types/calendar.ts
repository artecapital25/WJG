export type TipoEventoCalendario =
  | 'reunion_equipo'
  | 'reunion_cliente'
  | 'evento_manual'
  | 'tarea_individual'
  | 'tarea_grupal'
  | 'rutina_diaria'
  | 'vencimiento_cobro'
  | 'alerta_pos'
  | 'alerta_stock'
  | 'entrega_pedido'
  | 'llegada_insumo'
  | 'vencimiento_cotizacion';

export type EstadoEventoCalendario = 'pendiente' | 'en_progreso' | 'completado' | 'cancelado';

export type ModuloOrigenCalendario = 'calendario' | 'ventas' | 'finanzas' | 'taller' | 'bodega';

export interface InvitadoCalendario {
  email: string;
  nombre?: string;
  userId?: string;
  responseStatus?: 'accepted' | 'needsAction' | 'declined' | 'tentative';
}

export interface GoogleCalendarAlertSettings {
  enabled: boolean;
  cotizacion_dias_sin_produccion: number;
  hora_alerta_am: string; // '09:00'
  recordatorio_dia_antes_min: number; // 1440
  recordatorio_mismo_dia_min: number; // 30
  dispatch_whatsapp: boolean;
  dispatch_email: boolean;
  auto_close_resolved: boolean;
}

export interface GoogleCalendarStatus {
  provider_mode?: 'apps_script' | 'oauth';
  apps_script_url?: string | null;
  advanced_calendar_enabled?: boolean;
  hasGoogleSecrets: boolean;
  missingSecrets: string[];
  connected: boolean;
  google_email: string | null;
  calendar_id: string;
  calendar_summary: string | null;
  is_shared_team_calendar: boolean;
  connected_by: string | null;
  connected_at: string | null;
  last_sync_at: string | null;
  auto_accept_acl_emails: string[];
  alert_settings: GoogleCalendarAlertSettings;
}

export interface GoogleCalendarListItem {
  id: string;
  summary: string;
  primary?: boolean;
  accessRole?: string;
  backgroundColor?: string;
}

export interface CalendarEvent {
  id: string;
  titulo: string;
  descripcion?: string;
  fecha_inicio: string; // ISO string (YYYY-MM-DDTHH:mm:ss-05:00) o YYYY-MM-DD
  fecha_fin?: string;
  hora?: string;
  todo_el_dia?: boolean;
  tipo_evento: TipoEventoCalendario;
  color: string;
  monto?: number;
  cliente_nombre?: string;
  responsable: string; // 'Germán' | 'Wendy' | 'Juan' | 'Todos'
  responsable_avatar_url?: string;
  es_recurrente?: boolean;
  regla_recurrencia?: 'diaria' | 'semanal' | 'quincenal' | 'mensual';
  estado: EstadoEventoCalendario;
  entidad_origen_tipo?:
    | 'orden_trabajo'
    | 'cuenta_cobro'
    | 'cotizacion'
    | 'venta_express'
    | 'producto_stock'
    | 'tarea_equipo'
    | 'solicitud_insumo'
    | 'evento_manual';
  entidad_origen_id?: string;
  modulo_origen?: ModuloOrigenCalendario;
  ubicacion?: string;
  meet_link?: string;
  generar_meet?: boolean;
  google_event_id?: string;
  google_calendar_id?: string;
  google_html_link?: string;
  invitados?: InvitadoCalendario[];
  recordatorios_min?: number[];
  creado_por_id?: string;
  creado_por_nombre?: string;
  sync_status?: 'local' | 'synced' | 'pending' | 'error';
  sync_error?: string;
  last_synced_at?: string;
  alert_key?: string;
  notificado_whatsapp_at?: string;
  notificado_email_at?: string;
  resuelto_at?: string;
  es_evento_google?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FiltrosCalendario {
  responsable: string; // 'todos' | nombre operador
  tipoEvento: string;  // 'todos' | TipoEventoCalendario
  estado: string;      // 'todos' | EstadoEventoCalendario
  modulo: 'todos' | ModuloOrigenCalendario;
  soloConMeet?: boolean;
  busqueda: string;
}

export interface OperationalAlertCandidate {
  alertKey: string;
  modulo: Exclude<ModuloOrigenCalendario, 'calendario'>;
  tipoEvento: TipoEventoCalendario;
  entidadTipo: NonNullable<CalendarEvent['entidad_origen_tipo']>;
  entidadId: string;
  titulo: string;
  descripcion: string;
  fechaReferencia: string; // YYYY-MM-DD
  horaAm: string; // HH:mm
  responsable: string;
  monto?: number;
  clienteNombre?: string;
  severidad: 'danger' | 'warning' | 'info';
  etiquetaEstado: string;
  recordatoriosMin: number[];
}
