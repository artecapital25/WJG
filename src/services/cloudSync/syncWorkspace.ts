import { supabase } from '../supabaseClient';
import type {
  ItemBacklogEmpresa,
  HerramientaLink,
  CalendarEvent,
  PlantillaMensaje,
  BiSavedChart
} from '../../types';
import { DEFAULT_MESSAGE_TEMPLATES } from '../../features/messagingTemplates/data/defaultTemplates';
import { mergeTemplatesWithDefaults } from '../../features/messagingTemplates/utils/templateEngine';
import {
  type CloudSyncContext,
  UUID_REGEX,
  ensureValidUuid
} from './syncShared';

export const syncWorkspaceMethods = {
  async fetchBiSavedCharts(this: CloudSyncContext): Promise<BiSavedChart[]> {
    if (!this.isAvailable()) return [];
    try {
      const { data, error } = await supabase!
        .from('bi_saved_charts')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.warn('Info fetching bi_saved_charts:', error.message);
        return [];
      }
      return (data || []).map((row: any): BiSavedChart => ({
        id: row.id,
        nombre: row.nombre || 'Gráfica sin título',
        descripcion: row.descripcion || undefined,
        chart_type: row.chart_type || 'bar',
        x_axis: row.x_axis || 'producto',
        y_metric: row.y_metric || 'facturado_cop',
        period_filter: row.period_filter || 'todos',
        canal_filter: row.canal_filter || 'todos',
        responsable_filter: row.responsable_filter || 'todos',
        creado_por: row.creado_por || undefined,
        created_at: row.created_at,
        updated_at: row.updated_at
      }));
    } catch {
      return [];
    }
  },

  async saveBiSavedChart(this: CloudSyncContext, chart: BiSavedChart): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(chart.id);
      chart.id = validId;
      const payload = {
        id: validId,
        nombre: chart.nombre,
        descripcion: chart.descripcion || null,
        chart_type: chart.chart_type,
        x_axis: chart.x_axis,
        y_metric: chart.y_metric,
        period_filter: chart.period_filter || 'todos',
        canal_filter: chart.canal_filter || 'todos',
        responsable_filter: chart.responsable_filter || 'todos',
        creado_por: chart.creado_por || null,
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase!.from('bi_saved_charts').upsert(payload, { onConflict: 'id' });
      if (error) {
        console.warn('Error saving bi_saved_chart:', error.message);
        return false;
      }
      this.broadcastChange('bi_chart', 'upsert');
      return true;
    } catch {
      return false;
    }
  },

  async deleteBiSavedChart(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable() || !id) return false;
    try {
      const { error } = await supabase!.from('bi_saved_charts').delete().eq('id', id);
      if (!error) this.broadcastChange('bi_chart', 'delete');
      return !error;
    } catch {
      return false;
    }
  },

  // 25. Bitácora / Futuras Validaciones de la Empresa (Backlog en Supabase)
  async fetchBacklogMejoras(this: CloudSyncContext): Promise<ItemBacklogEmpresa[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('backlog_mejoras_empresa')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Error fetching backlog_mejoras_empresa:', error.message);
        return null;
      }
      return (data || []).map((row: any): ItemBacklogEmpresa => ({
        id: row.id,
        titulo: row.titulo,
        modulo: row.modulo || 'General',
        prioridad: (row.prioridad as any) || 'media',
        estado: (row.estado as any) || 'pendiente',
        descripcion: row.descripcion || '',
        autor: row.autor || 'Equipo WJGEEKS',
        fecha_creacion: row.fecha_creacion || (row.created_at ? String(row.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10))
      }));
    } catch (e) {
      console.warn('Exception in fetchBacklogMejoras:', e);
      return null;
    }
  },

  async saveBacklogMejora(this: CloudSyncContext, item: ItemBacklogEmpresa): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!
        .from('backlog_mejoras_empresa')
        .upsert({
          id: item.id,
          titulo: item.titulo,
          modulo: item.modulo || 'General',
          prioridad: item.prioridad || 'media',
          estado: item.estado || 'pendiente',
          descripcion: item.descripcion || '',
          autor: item.autor || 'Equipo WJGEEKS',
          fecha_creacion: item.fecha_creacion || new Date().toISOString().slice(0, 10),
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      return !error;
    } catch (e) {
      console.warn('Exception in saveBacklogMejora:', e);
      return false;
    }
  },

  async deleteBacklogMejora(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!.from('backlog_mejoras_empresa').delete().eq('id', id);
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 27. Enlaces y Herramientas 3D (Sincronización bidireccional Supabase)
  async fetchHerramientas(this: CloudSyncContext): Promise<HerramientaLink[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('herramientas_links')
        .select('*')
        .order('es_frecuente', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Error fetching herramientas_links:', error.message);
        return null;
      }
      return (data || []).map((row: any): HerramientaLink => ({
        id: row.id,
        nombre: row.nombre,
        url: row.url,
        categoria: (row.categoria as any) || 'utilidades',
        descripcion: row.descripcion || undefined,
        etiqueta: row.etiqueta || undefined,
        icono: row.icono || undefined,
        esFrecuente: Boolean(row.es_frecuente),
        creado_el: row.creado_el || (row.created_at ? String(row.created_at).slice(0, 10) : undefined)
      }));
    } catch (e) {
      console.warn('Exception in fetchHerramientas:', e);
      return null;
    }
  },

  async saveHerramienta(this: CloudSyncContext, tool: HerramientaLink): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!
        .from('herramientas_links')
        .upsert(
          {
            id: tool.id,
            nombre: tool.nombre,
            url: tool.url,
            categoria: tool.categoria || 'utilidades',
            descripcion: tool.descripcion || null,
            etiqueta: tool.etiqueta || null,
            icono: tool.icono || null,
            es_frecuente: Boolean(tool.esFrecuente),
            creado_el: tool.creado_el || new Date().toISOString().slice(0, 10),
            updated_at: new Date().toISOString()
          },
          { onConflict: 'id' }
        );
      if (error) {
        console.warn('Error saving herramienta in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('herramienta', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveHerramienta:', e);
      return false;
    }
  },

  async saveHerramientasBatch(this: CloudSyncContext, tools: HerramientaLink[]): Promise<boolean> {
    if (!this.isAvailable() || tools.length === 0) return false;
    try {
      const rows = tools.map(tool => ({
        id: tool.id,
        nombre: tool.nombre,
        url: tool.url,
        categoria: tool.categoria || 'utilidades',
        descripcion: tool.descripcion || null,
        etiqueta: tool.etiqueta || null,
        icono: tool.icono || null,
        es_frecuente: Boolean(tool.esFrecuente),
        creado_el: tool.creado_el || new Date().toISOString().slice(0, 10),
        updated_at: new Date().toISOString()
      }));
      const { error } = await supabase!
        .from('herramientas_links')
        .upsert(rows, { onConflict: 'id' });
      if (error) {
        console.warn('Error saving herramientas batch in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('herramienta', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveHerramientasBatch:', e);
      return false;
    }
  },

  async deleteHerramienta(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!
        .from('herramientas_links')
        .delete()
        .eq('id', id);
      if (!error) this.broadcastChange('herramienta', 'delete');
      return !error;
    } catch (e) {
      console.warn('Exception in deleteHerramienta:', e);
      return false;
    }
  },

  // 28. Eventos de Calendario y Google Calendar (Sincronización bidireccional Supabase)
  async fetchCalendarEvents(this: CloudSyncContext): Promise<CalendarEvent[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('calendar_events')
        .select('*')
        .order('fecha_inicio', { ascending: true });

      if (error) {
        console.warn('Error fetching calendar_events:', error.message);
        return null;
      }

      return (data || []).map((row: any): CalendarEvent => {
        const startStr = row.fecha_inicio ? String(row.fecha_inicio) : new Date().toISOString();
        const isAllDay = Boolean(row.todo_el_dia);
        const horaExtracted = !isAllDay && startStr.includes('T') ? startStr.slice(11, 16) : undefined;
        return {
          id: row.id,
          titulo: row.titulo,
          descripcion: row.descripcion || undefined,
          fecha_inicio: startStr,
          fecha_fin: row.fecha_fin || undefined,
          hora: horaExtracted || (isAllDay ? 'Todo el día' : undefined),
          todo_el_dia: isAllDay,
          tipo_evento: (row.tipo_evento as any) || 'evento_manual',
          color: row.color || '#38bdf8',
          responsable: row.responsable || 'Todos',
          responsable_avatar_url: row.responsable_avatar_url || undefined,
          es_recurrente: Boolean(row.es_recurrente),
          regla_recurrencia: (row.regla_recurrencia as any) || undefined,
          estado: (row.estado as any) || 'pendiente',
          entidad_origen_tipo: (row.entidad_origen_tipo as any) || 'evento_manual',
          entidad_origen_id: row.entidad_origen_id || undefined,
          modulo_origen: (row.modulo_origen as any) || 'calendario',
          ubicacion: row.ubicacion || undefined,
          meet_link: row.meet_link || undefined,
          generar_meet: Boolean(row.meet_link),
          google_event_id: row.google_event_id || undefined,
          google_calendar_id: row.google_calendar_id || undefined,
          google_html_link: row.google_html_link || undefined,
          invitados: Array.isArray(row.invitados) ? row.invitados : [],
          recordatorios_min: Array.isArray(row.recordatorios_min) ? row.recordatorios_min : [1440, 30],
          creado_por_id: row.creado_por_id || (row.creado_por ? String(row.creado_por) : undefined),
          creado_por_nombre: row.creado_por_nombre || undefined,
          sync_status: (row.sync_status as any) || 'local',
          sync_error: row.sync_error || undefined,
          last_synced_at: row.last_synced_at || undefined,
          alert_key: row.alert_key || undefined,
          notificado_whatsapp_at: row.notificado_whatsapp_at || undefined,
          notificado_email_at: row.notificado_email_at || undefined,
          resuelto_at: row.resuelto_at || undefined,
          es_evento_google: Boolean(row.google_event_id),
          created_at: row.created_at || undefined,
          updated_at: row.updated_at || undefined,
        };
      });
    } catch (e) {
      console.warn('Exception in fetchCalendarEvents:', e);
      return null;
    }
  },

  async saveCalendarEvent(this: CloudSyncContext, ev: CalendarEvent): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ev.id || '');
      const eventId = isUuid
        ? ev.id
        : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : ev.id);

      const basePayload: Record<string, any> = {
        id: eventId,
        titulo: ev.titulo,
        descripcion: ev.descripcion || null,
        fecha_inicio: ev.fecha_inicio,
        fecha_fin: ev.fecha_fin || null,
        todo_el_dia: Boolean(ev.todo_el_dia),
        tipo_evento: ev.tipo_evento || 'evento_manual',
        color: ev.color || '#38bdf8',
        responsable: ev.responsable || 'Todos',
        responsable_avatar_url: ev.responsable_avatar_url || null,
        es_recurrente: Boolean(ev.es_recurrente),
        regla_recurrencia: ev.regla_recurrencia || null,
        estado: ev.estado || 'pendiente',
        entidad_origen_tipo: ev.entidad_origen_tipo || 'evento_manual',
        entidad_origen_id: ev.entidad_origen_id || null,
        updated_at: new Date().toISOString(),
      };

      const extendedPayload: Record<string, any> = {
        ...basePayload,
        modulo_origen: ev.modulo_origen || 'calendario',
        ubicacion: ev.ubicacion || null,
        meet_link: ev.meet_link || null,
        google_event_id: ev.google_event_id || null,
        google_calendar_id: ev.google_calendar_id || null,
        google_html_link: ev.google_html_link || null,
        invitados: Array.isArray(ev.invitados) ? ev.invitados : [],
        recordatorios_min: Array.isArray(ev.recordatorios_min) ? ev.recordatorios_min : [1440, 30],
        creado_por_id: ev.creado_por_id || null,
        creado_por_nombre: ev.creado_por_nombre || null,
        sync_status: ev.sync_status || 'local',
        sync_error: ev.sync_error || null,
        last_synced_at: ev.last_synced_at || null,
        alert_key: ev.alert_key || null,
        notificado_whatsapp_at: ev.notificado_whatsapp_at || null,
        notificado_email_at: ev.notificado_email_at || null,
        resuelto_at: ev.resuelto_at || null,
      };

      const onConflictCol = ev.alert_key && !isUuid ? 'alert_key' : 'id';
      let { error } = await supabase!
        .from('calendar_events')
        .upsert(extendedPayload, { onConflict: onConflictCol });

      if (error && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message || ''))) {
        const retry = await supabase!
          .from('calendar_events')
          .upsert(basePayload, { onConflict: 'id' });
        error = retry.error;
      }

      if (error) {
        console.warn('Error saving calendar_event in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('calendar_event', 'upsert');
      return true;
    } catch (e) {
      console.warn('Exception in saveCalendarEvent:', e);
      return false;
    }
  },

  async deleteCalendarEvent(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable() || !id) return false;
    try {
      const { error } = await supabase!
        .from('calendar_events')
        .delete()
        .eq('id', id);
      if (error) {
        console.warn('Error deleting calendar_event in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('calendar_event', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception in deleteCalendarEvent:', e);
      return false;
    }
  },

  // =========================================================================
  // 25. PLANTILLAS CENTRALIZADAS DE MENSAJERÍA (WHATSAPP + EMAIL) & AUDITORÍA
  // =========================================================================
  async fetchPlantillasMensajes(this: CloudSyncContext): Promise<PlantillaMensaje[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('plantillas_mensajes')
        .select('*')
        .order('modulo_actividad', { ascending: true })
        .order('nombre', { ascending: true });
      if (error) {
        console.warn('Error fetching plantillas_mensajes:', error.message);
        return null;
      }
      return (data || []) as PlantillaMensaje[];
    } catch (e) {
      console.warn('Exception in fetchPlantillasMensajes:', e);
      return null;
    }
  },

  async savePlantillaMensaje(this: CloudSyncContext, plantilla: PlantillaMensaje): Promise<PlantillaMensaje | null> {
    if (!this.isAvailable()) return null;
    try {
      const cleanId = ensureValidUuid(plantilla.id);
      const nowIso = new Date().toISOString();
      const payload = {
        id: cleanId,
        clave: plantilla.clave,
        nombre: plantilla.nombre,
        descripcion: plantilla.descripcion || '',
        audiencia: plantilla.audiencia || 'cliente',
        modulo_actividad: plantilla.modulo_actividad || 'general',
        modulos_adicionales: Array.isArray(plantilla.modulos_adicionales) ? plantilla.modulos_adicionales : [],
        condicion_pago: plantilla.condicion_pago || 'cualquiera',
        email_tipo: plantilla.email_tipo || 'alerta_equipo',
        accent_tone: plantilla.accent_tone || 'cyan',
        whatsapp_body: plantilla.whatsapp_body || '',
        email_subject: plantilla.email_subject || '',
        email_badge: plantilla.email_badge || 'WJGEEKS 3D PRO',
        email_title: plantilla.email_title || '',
        email_body: plantilla.email_body || '',
        email_cta_label: plantilla.email_cta_label || '🔍 Ver Detalle en WJGEEKS 3D',
        variables_sugeridas: Array.isArray(plantilla.variables_sugeridas) ? plantilla.variables_sugeridas : [],
        variables_criticas: Array.isArray(plantilla.variables_criticas) ? plantilla.variables_criticas : [],
        es_sistema: Boolean(plantilla.es_sistema),
        activo: plantilla.activo ?? true,
        orden: plantilla.orden ?? 100,
        updated_by: plantilla.updated_by || 'Sistema',
        updated_at: nowIso,
      };
      const { data, error } = await supabase!
        .from('plantillas_mensajes')
        .upsert(payload, { onConflict: 'clave' })
        .select('*')
        .single();
      if (error) {
        console.warn('Error saving plantilla_mensaje in Supabase:', error.message);
        return null;
      }
      this.broadcastChange('plantilla_mensaje', 'upsert');
      return data as PlantillaMensaje;
    } catch (e) {
      console.warn('Exception in savePlantillaMensaje:', e);
      return null;
    }
  },

  async savePlantillasMensajesBatch(this: CloudSyncContext, plantillas: PlantillaMensaje[] = DEFAULT_MESSAGE_TEMPLATES): Promise<PlantillaMensaje[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const merged = mergeTemplatesWithDefaults(plantillas);
      const nowIso = new Date().toISOString();
      const rows = merged.map(p => ({
        id: ensureValidUuid(p.id),
        clave: p.clave,
        nombre: p.nombre,
        descripcion: p.descripcion || '',
        audiencia: p.audiencia || 'cliente',
        modulo_actividad: p.modulo_actividad || 'general',
        modulos_adicionales: Array.isArray(p.modulos_adicionales) ? p.modulos_adicionales : [],
        condicion_pago: p.condicion_pago || 'cualquiera',
        email_tipo: p.email_tipo || 'alerta_equipo',
        accent_tone: p.accent_tone || 'cyan',
        whatsapp_body: p.whatsapp_body || '',
        email_subject: p.email_subject || '',
        email_badge: p.email_badge || 'WJGEEKS 3D PRO',
        email_title: p.email_title || '',
        email_body: p.email_body || '',
        email_cta_label: p.email_cta_label || '🔍 Ver Detalle en WJGEEKS 3D',
        variables_sugeridas: Array.isArray(p.variables_sugeridas) ? p.variables_sugeridas : [],
        variables_criticas: Array.isArray(p.variables_criticas) ? p.variables_criticas : [],
        es_sistema: Boolean(p.es_sistema),
        activo: p.activo ?? true,
        orden: p.orden ?? 100,
        updated_by: p.updated_by || 'Sistema',
        updated_at: p.updated_at || nowIso,
      }));
      const { data, error } = await supabase!
        .from('plantillas_mensajes')
        .upsert(rows, { onConflict: 'clave' })
        .select('*');
      if (error) {
        console.warn('Error batch-upserting plantillas_mensajes:', error.message);
        return null;
      }
      this.broadcastChange('plantilla_mensaje', 'upsert_batch');
      return (data || []) as PlantillaMensaje[];
    } catch (e) {
      console.warn('Exception in savePlantillasMensajesBatch:', e);
      return null;
    }
  },

  async deletePlantillaMensaje(this: CloudSyncContext, idOrClave: string): Promise<boolean> {
    if (!this.isAvailable() || !idOrClave) return false;
    try {
      const isUuid = UUID_REGEX.test(idOrClave);
      const query = supabase!.from('plantillas_mensajes').delete();
      const { error } = isUuid
        ? await query.eq('id', idOrClave)
        : await query.eq('clave', idOrClave);
      if (error) {
        console.warn('Error deleting plantilla_mensaje in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('plantilla_mensaje', 'delete');
      return true;
    } catch (e) {
      console.warn('Exception in deletePlantillaMensaje:', e);
      return false;
    }
  }
};
