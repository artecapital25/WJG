// @ts-nocheck
/// <reference path="../deno.d.ts" />
// ==============================================================================
// Supabase Edge Function: google-calendar-sync
// Integración Oficial Google Calendar API v3 + Google Meet + Auto-Accept ACL
// WJGEEKS 3D PRO
// ==============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SCOPE_KEY = 'workshop_master';
const SHARED_CALENDAR_SUMMARY = 'WJGEEKS 3D • Calendario Operativo';
const DEFAULT_TIMEZONE = 'America/Bogota';

const DEFAULT_ALERT_SETTINGS = {
  enabled: true,
  cotizacion_dias_sin_produccion: 2,
  hora_alerta_am: '09:00',
  recordatorio_dia_antes_min: 1440,
  recordatorio_mismo_dia_min: 30,
  dispatch_whatsapp: true,
  dispatch_email: true,
  auto_close_resolved: true,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function getEnvConfig() {
  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim().replace(/\/$/, '');
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  const googleClientId = (Deno.env.get('GOOGLE_OAUTH_CLIENT_ID') || '').trim();
  const googleClientSecret = (Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET') || '').trim();
  return {
    supabaseUrl,
    serviceRoleKey,
    googleClientId,
    googleClientSecret,
    hasGoogleSecrets: Boolean(googleClientId && googleClientSecret),
  };
}

async function sbRest(
  path: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}
) {
  const { supabaseUrl, serviceRoleKey } = getEnvConfig();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Faltan variables internas SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
  }
  const url = `${supabaseUrl}/rest/v1/${path}`;
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Supabase REST ${res.status}: ${text}`);
  }
  return data;
}

async function getMasterConnection() {
  const rows = await sbRest(
    `google_calendar_connections?scope_key=eq.${encodeURIComponent(SCOPE_KEY)}&select=*&limit=1`
  );
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

async function upsertMasterConnection(patch: Record<string, unknown>) {
  const existing = await getMasterConnection();
  const nowIso = new Date().toISOString();
  if (existing) {
    const rows = await sbRest(
      `google_calendar_connections?scope_key=eq.${encodeURIComponent(SCOPE_KEY)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: { ...patch, updated_at: nowIso },
      }
    );
    return Array.isArray(rows) ? rows[0] : existing;
  } else {
    const rows = await sbRest('google_calendar_connections', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        scope_key: SCOPE_KEY,
        calendar_id: 'primary',
        alert_settings: DEFAULT_ALERT_SETTINGS,
        ...patch,
        created_at: nowIso,
        updated_at: nowIso,
      },
    });
    return Array.isArray(rows) ? rows[0] : null;
  }
}

async function ensureValidAccessToken(conn: any) {
  if (!conn) throw new Error('Google Calendar no está conectado.');
  const { googleClientId, googleClientSecret } = getEnvConfig();
  const expiresAt = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
  const now = Date.now();

  if (conn.access_token && expiresAt > now + 90_000) {
    return conn.access_token as string;
  }

  if (!conn.refresh_token) {
    throw new Error('La sesión de Google expiró y no tiene refresh_token. Reconecta Google Calendar.');
  }
  if (!googleClientId || !googleClientSecret) {
    throw new Error('Faltan GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET en Supabase Secrets.');
  }

  const params = new URLSearchParams({
    client_id: googleClientId,
    client_secret: googleClientSecret,
    refresh_token: conn.refresh_token,
    grant_type: 'refresh_token',
  });

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'No se pudo refrescar el token de Google.');
  }

  const newExpires = new Date(Date.now() + (Number(tokenData.expires_in) || 3600) * 1000).toISOString();
  await upsertMasterConnection({
    access_token: tokenData.access_token,
    token_expires_at: newExpires,
  });

  return tokenData.access_token as string;
}

async function googleFetch(accessToken: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (res.status === 204) return { ok: true, status: 204, data: null };
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

async function getTeamEmailsFromDb(explicitEmails?: string[]): Promise<string[]> {
  const emails = new Set<string>();
  if (Array.isArray(explicitEmails)) {
    for (const e of explicitEmails) {
      const clean = String(e || '').trim().toLowerCase();
      if (clean.includes('@')) emails.add(clean);
    }
  }
  try {
    const users = await sbRest('usuarios_taller?activo=eq.true&select=email');
    if (Array.isArray(users)) {
      for (const u of users) {
        const clean = String(u?.email || '').trim().toLowerCase();
        if (clean.includes('@')) emails.add(clean);
      }
    }
  } catch {
    // ignorar si falla lectura secundaria
  }
  return Array.from(emails);
}

async function applyTeamAcl(
  accessToken: string,
  calendarId: string,
  emails: string[],
  ownerEmail?: string | null
): Promise<string[]> {
  if (!calendarId || calendarId === 'primary') {
    // En el calendario primario personal de Google a veces no conviene abrir ACL escritor a todos
    // salvo explícito; aun así intentamos agregar si no es el dueño.
  }
  const applied: string[] = [];
  for (const email of emails) {
    if (ownerEmail && email.toLowerCase() === ownerEmail.toLowerCase()) {
      applied.push(email);
      continue;
    }
    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/acl?sendNotifications=false`;
    const res = await googleFetch(accessToken, url, {
      method: 'POST',
      body: JSON.stringify({
        role: 'writer',
        scope: { type: 'user', value: email },
      }),
    });
    if (res.ok || res.status === 409) {
      applied.push(email);
    }
  }
  return applied;
}

async function findOrCreateSharedWorkshopCalendar(accessToken: string): Promise<{ id: string; summary: string }> {
  const listRes = await googleFetch(accessToken, 'https://www.googleapis.com/calendar/v3/users/me/calendarList');
  if (listRes.ok && Array.isArray(listRes.data?.items)) {
    const match = listRes.data.items.find(
      (c: any) =>
        String(c.summary || '').trim().toLowerCase() === SHARED_CALENDAR_SUMMARY.toLowerCase() ||
        String(c.summary || '').toLowerCase().includes('wjgeeks 3d')
    );
    if (match?.id) {
      return { id: match.id, summary: match.summary || SHARED_CALENDAR_SUMMARY };
    }
  }

  const createRes = await googleFetch(accessToken, 'https://www.googleapis.com/calendar/v3/calendars', {
    method: 'POST',
    body: JSON.stringify({
      summary: SHARED_CALENDAR_SUMMARY,
      description: 'Calendario maestro operativo de WJGEEKS 3D PRO (reuniones Meet, entregas y alertas automáticas).',
      timeZone: DEFAULT_TIMEZONE,
    }),
  });

  if (createRes.ok && createRes.data?.id) {
    return {
      id: createRes.data.id,
      summary: createRes.data.summary || SHARED_CALENDAR_SUMMARY,
    };
  }

  return { id: 'primary', summary: 'Calendario Principal' };
}

function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function normalizeDateTimeWithTz(isoOrYmd: string, fallbackEnd = false, startRef?: string): { date?: string; dateTime?: string; timeZone?: string } {
  const val = String(isoOrYmd || '').trim();
  if (!val) {
    const today = new Date().toISOString().slice(0, 10);
    return { dateTime: `${today}T09:00:00-05:00`, timeZone: DEFAULT_TIMEZONE };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return { date: fallbackEnd && startRef === val ? addDaysYmd(val, 1) : val };
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(val)) {
    return { dateTime: `${val}:00-05:00`, timeZone: DEFAULT_TIMEZONE };
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(val)) {
    return { dateTime: `${val}-05:00`, timeZone: DEFAULT_TIMEZONE };
  }
  return { dateTime: val, timeZone: DEFAULT_TIMEZONE };
}

function buildGoogleEventPayload(ev: any, options: { resolve?: boolean } = {}) {
  const isAllDay = Boolean(ev.todo_el_dia) || (/^\d{4}-\d{2}-\d{2}$/.test(String(ev.fecha_inicio || '')) && !ev.hora_inicio);
  let start: any;
  let end: any;

  if (isAllDay) {
    const startYmd = String(ev.fecha_inicio || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const rawEndYmd = ev.fecha_fin ? String(ev.fecha_fin).slice(0, 10) : startYmd;
    const exclusiveEnd = rawEndYmd <= startYmd ? addDaysYmd(startYmd, 1) : addDaysYmd(rawEndYmd, 1);
    start = { date: startYmd };
    end = { date: exclusiveEnd };
  } else {
    const startStr = String(ev.fecha_inicio || '');
    start = normalizeDateTimeWithTz(startStr, false);
    if (ev.fecha_fin) {
      end = normalizeDateTimeWithTz(String(ev.fecha_fin), true, startStr);
    } else if (start.dateTime) {
      const startMs = new Date(start.dateTime).getTime();
      const endDate = new Date((Number.isFinite(startMs) ? startMs : Date.now()) + 30 * 60_000);
      end = { dateTime: endDate.toISOString(), timeZone: DEFAULT_TIMEZONE };
    } else {
      end = normalizeDateTimeWithTz(startStr, true, startStr);
    }
  }

  let summary = String(ev.titulo || 'Compromiso WJGEEKS 3D');
  if (options.resolve && !summary.startsWith('[RESUELTO')) {
    summary = `[RESUELTO ✅] ${summary}`;
  }

  const attendees = Array.isArray(ev.invitados)
    ? ev.invitados
        .filter((inv: any) => inv?.email && String(inv.email).includes('@'))
        .map((inv: any) => ({
          email: String(inv.email).trim(),
          displayName: inv.nombre || undefined,
        }))
    : [];

  let reminders: any;
  if (options.resolve) {
    reminders = { useDefault: false, overrides: [] };
  } else {
    const mins: number[] = Array.isArray(ev.recordatorios_min) && ev.recordatorios_min.length > 0
      ? ev.recordatorios_min.map(Number).filter((n: number) => Number.isFinite(n) && n >= 0)
      : [1440, 30];
    const overrides: Array<{ method: string; minutes: number }> = [];
    for (const m of mins) {
      if (overrides.length < 5) overrides.push({ method: 'popup', minutes: m });
      if (overrides.length < 5 && m >= 30) overrides.push({ method: 'email', minutes: m });
    }
    reminders = { useDefault: false, overrides };
  }

  let recurrence: string[] | undefined;
  if (ev.es_recurrente && ev.regla_recurrencia) {
    const ruleMap: Record<string, string> = {
      diaria: 'RRULE:FREQ=DAILY',
      semanal: 'RRULE:FREQ=WEEKLY',
      quincenal: 'RRULE:FREQ=WEEKLY;INTERVAL=2',
      mensual: 'RRULE:FREQ=MONTHLY',
    };
    const r = ruleMap[String(ev.regla_recurrencia)];
    if (r) recurrence = [r];
  }

  const payload: Record<string, unknown> = {
    summary,
    description: ev.descripcion || '',
    location: ev.ubicacion || undefined,
    start,
    end,
    attendees: attendees.length > 0 ? attendees : undefined,
    reminders,
    recurrence,
    guestsCanModify: true,
    guestsCanInviteOthers: true,
  };

  if (options.resolve) {
    payload.colorId = '10';
    payload.transparency = 'transparent';
  } else if (ev.tipo_evento === 'vencimiento_cobro' || ev.tipo_evento === 'alerta_pos' || ev.tipo_evento === 'alerta_stock') {
    payload.colorId = '11'; // Tomato
  } else if (ev.tipo_evento === 'vencimiento_cotizacion') {
    payload.colorId = '5'; // Banana
  } else if (ev.tipo_evento === 'reunion_equipo' || ev.tipo_evento === 'reunion_cliente') {
    payload.colorId = '9'; // Blueberry
  }

  if (ev.generar_meet && !ev.meet_link && !options.resolve) {
    payload.conferenceData = {
      createRequest: {
        requestId: `wjg-meet-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }

  return payload;
}

function extractMeetLink(googleEvent: any): string | null {
  if (googleEvent?.hangoutLink) return googleEvent.hangoutLink;
  const entryPoints = googleEvent?.conferenceData?.entryPoints;
  if (Array.isArray(entryPoints)) {
    const video = entryPoints.find((e: any) => e?.entryPointType === 'video' && e?.uri);
    if (video?.uri) return video.uri;
  }
  return null;
}

function mapGoogleEventToLocalType(gEv: any): string {
  const summary = String(gEv?.summary || '').toLowerCase();
  if (summary.includes('cobro') || summary.includes('pos')) return 'vencimiento_cobro';
  if (summary.includes('cotización') || summary.includes('cotizacion')) return 'vencimiento_cotizacion';
  if (extractMeetLink(gEv) || (Array.isArray(gEv?.attendees) && gEv.attendees.length > 0)) {
    return 'reunion_equipo';
  }
  return 'evento_manual';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders, status: 200 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || 'status');
    const envCfg = getEnvConfig();

    if (action === 'status') {
      const conn = await getMasterConnection().catch(() => null);
      return jsonResponse({
        success: true,
        hasGoogleSecrets: envCfg.hasGoogleSecrets,
        missingSecrets: [
          ...(!envCfg.googleClientId ? ['GOOGLE_OAUTH_CLIENT_ID'] : []),
          ...(!envCfg.googleClientSecret ? ['GOOGLE_OAUTH_CLIENT_SECRET'] : []),
        ],
        connected: Boolean(conn?.refresh_token && conn?.google_email),
        google_email: conn?.google_email || null,
        calendar_id: conn?.calendar_id || 'primary',
        calendar_summary: conn?.calendar_summary || null,
        is_shared_team_calendar: Boolean(conn?.is_shared_team_calendar),
        connected_by: conn?.connected_by || null,
        connected_at: conn?.connected_at || null,
        last_sync_at: conn?.last_sync_at || null,
        auto_accept_acl_emails: Array.isArray(conn?.auto_accept_acl_emails) ? conn.auto_accept_acl_emails : [],
        alert_settings: conn?.alert_settings || DEFAULT_ALERT_SETTINGS,
      });
    }

    if (action === 'get_auth_url') {
      if (!envCfg.hasGoogleSecrets) {
        return jsonResponse({
          success: false,
          needsSecrets: true,
          missingSecrets: [
            ...(!envCfg.googleClientId ? ['GOOGLE_OAUTH_CLIENT_ID'] : []),
            ...(!envCfg.googleClientSecret ? ['GOOGLE_OAUTH_CLIENT_SECRET'] : []),
          ],
          error: 'Faltan los secretos GOOGLE_OAUTH_CLIENT_ID y GOOGLE_OAUTH_CLIENT_SECRET en Supabase Edge Function Secrets.',
        });
      }
      const redirectUri = String(body.redirect_uri || '').trim();
      if (!redirectUri) {
        return jsonResponse({ success: false, error: 'redirect_uri es obligatorio.' }, 400);
      }

      const authParams = new URLSearchParams({
        client_id: envCfg.googleClientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: [
          'https://www.googleapis.com/auth/calendar',
          'https://www.googleapis.com/auth/calendar.events',
          'https://www.googleapis.com/auth/userinfo.email',
        ].join(' '),
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
        state: 'wjg_gcal_oauth',
      });

      return jsonResponse({
        success: true,
        auth_url: `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
      });
    }

    if (action === 'exchange_code') {
      if (!envCfg.hasGoogleSecrets) {
        return jsonResponse({ success: false, needsSecrets: true, error: 'Faltan secretos OAuth de Google.' });
      }
      const code = String(body.code || '').trim();
      const redirectUri = String(body.redirect_uri || '').trim();
      if (!code || !redirectUri) {
        return jsonResponse({ success: false, error: 'Faltan code o redirect_uri.' }, 400);
      }

      const tokenParams = new URLSearchParams({
        code,
        client_id: envCfg.googleClientId,
        client_secret: envCfg.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenParams.toString(),
      });
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData.access_token) {
        return jsonResponse({
          success: false,
          error: tokenData.error_description || tokenData.error || 'Error intercambiando código OAuth con Google.',
        });
      }

      const userRes = await googleFetch(tokenData.access_token, 'https://www.googleapis.com/oauth2/v2/userinfo');
      const googleEmail = userRes.data?.email || null;

      // Buscar o crear calendario compartido maestro del taller para aceptación automática del equipo
      const sharedCal = await findOrCreateSharedWorkshopCalendar(tokenData.access_token);
      const teamEmails = await getTeamEmailsFromDb(body.team_emails);
      const aclEmails = await applyTeamAcl(tokenData.access_token, sharedCal.id, teamEmails, googleEmail);

      const existing = await getMasterConnection().catch(() => null);
      const expiresAt = new Date(Date.now() + (Number(tokenData.expires_in) || 3600) * 1000).toISOString();
      const saved = await upsertMasterConnection({
        google_email: googleEmail,
        calendar_id: sharedCal.id,
        calendar_summary: sharedCal.summary,
        is_shared_team_calendar: sharedCal.id !== 'primary',
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token || existing?.refresh_token || null,
        token_expires_at: expiresAt,
        connected_by: body.connected_by || googleEmail || 'Equipo WJGEEKS',
        connected_at: new Date().toISOString(),
        auto_accept_acl_emails: aclEmails,
      });

      return jsonResponse({
        success: true,
        connected: true,
        google_email: saved?.google_email || googleEmail,
        calendar_id: saved?.calendar_id || sharedCal.id,
        calendar_summary: saved?.calendar_summary || sharedCal.summary,
        is_shared_team_calendar: sharedCal.id !== 'primary',
        auto_accept_acl_emails: aclEmails,
      });
    }

    if (action === 'save_settings') {
      const settings = { ...DEFAULT_ALERT_SETTINGS, ...(body.alert_settings || {}) };
      await upsertMasterConnection({ alert_settings: settings });
      return jsonResponse({ success: true, alert_settings: settings });
    }

    if (action === 'disconnect') {
      await upsertMasterConnection({
        google_email: null,
        access_token: null,
        refresh_token: null,
        token_expires_at: null,
        sync_token: null,
        auto_accept_acl_emails: [],
      });
      return jsonResponse({ success: true, connected: false });
    }

    // Acciones que requieren conexión OAuth activa
    const conn = await getMasterConnection();
    if (!conn?.refresh_token && !conn?.access_token) {
      return jsonResponse({
        success: false,
        connected: false,
        error: 'Google Calendar no está conectado todavía.',
      });
    }

    const accessToken = await ensureValidAccessToken(conn);
    const activeCalendarId = String(body.calendar_id || conn.calendar_id || 'primary');

    if (action === 'list_calendars') {
      const listRes = await googleFetch(accessToken, 'https://www.googleapis.com/calendar/v3/users/me/calendarList');
      if (!listRes.ok) {
        return jsonResponse({ success: false, error: listRes.data?.error?.message || 'No se pudieron listar los calendarios.' });
      }
      const items = (listRes.data?.items || [])
        .filter((c: any) => c.accessRole === 'owner' || c.accessRole === 'writer')
        .map((c: any) => ({
          id: c.id,
          summary: c.summary,
          primary: Boolean(c.primary),
          accessRole: c.accessRole,
          backgroundColor: c.backgroundColor,
        }));
      return jsonResponse({ success: true, calendars: items, active_calendar_id: conn.calendar_id });
    }

    if (action === 'select_calendar') {
      let targetId = String(body.calendar_id || '').trim();
      let targetSummary = String(body.calendar_summary || '').trim();
      let isShared = Boolean(body.is_shared_team_calendar);

      if (body.create_shared_team_calendar) {
        const shared = await findOrCreateSharedWorkshopCalendar(accessToken);
        targetId = shared.id;
        targetSummary = shared.summary;
        isShared = shared.id !== 'primary';
      }

      if (!targetId) {
        return jsonResponse({ success: false, error: 'calendar_id requerido.' }, 400);
      }

      const teamEmails = await getTeamEmailsFromDb(body.team_emails);
      const aclEmails = await applyTeamAcl(accessToken, targetId, teamEmails, conn.google_email);
      await upsertMasterConnection({
        calendar_id: targetId,
        calendar_summary: targetSummary || targetId,
        is_shared_team_calendar: isShared,
        auto_accept_acl_emails: aclEmails,
      });

      return jsonResponse({
        success: true,
        calendar_id: targetId,
        calendar_summary: targetSummary || targetId,
        is_shared_team_calendar: isShared,
        auto_accept_acl_emails: aclEmails,
      });
    }

    if (action === 'sync_team_acl') {
      const teamEmails = await getTeamEmailsFromDb(body.team_emails);
      const aclEmails = await applyTeamAcl(accessToken, activeCalendarId, teamEmails, conn.google_email);
      await upsertMasterConnection({ auto_accept_acl_emails: aclEmails });
      return jsonResponse({ success: true, auto_accept_acl_emails: aclEmails });
    }

    if (action === 'create_event') {
      const ev = body.event || {};
      const payload = buildGoogleEventPayload(ev, { resolve: false });
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(activeCalendarId)}/events?conferenceDataVersion=1&sendUpdates=all`;
      const gRes = await googleFetch(accessToken, url, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!gRes.ok) {
        return jsonResponse({
          success: false,
          error: gRes.data?.error?.message || `Google Calendar rechazó la creación (HTTP ${gRes.status}).`,
        });
      }

      const gEv = gRes.data;
      const meetLink = extractMeetLink(gEv);
      const nowIso = new Date().toISOString();

      if (body.local_event_id) {
        await sbRest(`calendar_events?id=eq.${encodeURIComponent(String(body.local_event_id))}`, {
          method: 'PATCH',
          body: {
            google_event_id: gEv.id,
            google_calendar_id: activeCalendarId,
            google_html_link: gEv.htmlLink || null,
            meet_link: meetLink,
            sync_status: 'synced',
            sync_error: null,
            last_synced_at: nowIso,
            updated_at: nowIso,
          },
        }).catch(() => null);
      }

      return jsonResponse({
        success: true,
        google_event_id: gEv.id,
        google_calendar_id: activeCalendarId,
        google_html_link: gEv.htmlLink || null,
        meet_link: meetLink,
        last_synced_at: nowIso,
      });
    }

    if (action === 'update_event') {
      const googleEventId = String(body.google_event_id || '').trim();
      if (!googleEventId) {
        return jsonResponse({ success: false, error: 'google_event_id requerido.' }, 400);
      }
      const ev = body.event || {};
      const resolve = Boolean(body.resolve);
      const payload = buildGoogleEventPayload(ev, { resolve });
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(activeCalendarId)}/events/${encodeURIComponent(googleEventId)}?conferenceDataVersion=1&sendUpdates=all`;
      const gRes = await googleFetch(accessToken, url, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      if (!gRes.ok) {
        return jsonResponse({
          success: false,
          error: gRes.data?.error?.message || `Google Calendar rechazó la actualización (HTTP ${gRes.status}).`,
        });
      }

      const gEv = gRes.data;
      const meetLink = extractMeetLink(gEv);
      const nowIso = new Date().toISOString();

      if (body.local_event_id) {
        await sbRest(`calendar_events?id=eq.${encodeURIComponent(String(body.local_event_id))}`, {
          method: 'PATCH',
          body: {
            google_html_link: gEv.htmlLink || null,
            meet_link: meetLink || ev.meet_link || null,
            sync_status: 'synced',
            sync_error: null,
            last_synced_at: nowIso,
            ...(resolve ? { estado: 'completado', resuelto_at: nowIso } : {}),
            updated_at: nowIso,
          },
        }).catch(() => null);
      }

      return jsonResponse({
        success: true,
        google_event_id: gEv.id,
        google_calendar_id: activeCalendarId,
        google_html_link: gEv.htmlLink || null,
        meet_link: meetLink,
        last_synced_at: nowIso,
      });
    }

    if (action === 'delete_event') {
      const googleEventId = String(body.google_event_id || '').trim();
      if (!googleEventId) {
        return jsonResponse({ success: true, deleted: true });
      }
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(activeCalendarId)}/events/${encodeURIComponent(googleEventId)}?sendUpdates=all`;
      const gRes = await googleFetch(accessToken, url, { method: 'DELETE' });
      if (!gRes.ok && gRes.status !== 404 && gRes.status !== 410) {
        return jsonResponse({
          success: false,
          error: gRes.data?.error?.message || `No se pudo cancelar en Google Calendar (HTTP ${gRes.status}).`,
        });
      }
      return jsonResponse({ success: true, deleted: true });
    }

    if (action === 'pull_events') {
      const now = Date.now();
      const timeMin = body.time_min || new Date(now - 30 * 86_400_000).toISOString();
      const timeMax = body.time_max || new Date(now + 90 * 86_400_000).toISOString();
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(activeCalendarId)}/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime&maxResults=250`;

      const gRes = await googleFetch(accessToken, url);
      if (!gRes.ok) {
        return jsonResponse({
          success: false,
          error: gRes.data?.error?.message || 'Error leyendo eventos desde Google Calendar.',
        });
      }

      const items = Array.isArray(gRes.data?.items) ? gRes.data.items : [];
      const existingRows = await sbRest(
        `calendar_events?google_event_id=not.is.null&select=id,google_event_id,alert_key,modulo_origen,entidad_origen_tipo,entidad_origen_id,creado_por_id,creado_por_nombre,tipo_evento,estado`
      ).catch(() => []);

      const existingMap = new Map<string, any>();
      if (Array.isArray(existingRows)) {
        for (const r of existingRows) {
          if (r.google_event_id) existingMap.set(r.google_event_id, r);
        }
      }

      let syncedCount = 0;
      const nowIso = new Date().toISOString();

      for (const gEv of items) {
        if (!gEv?.id || gEv.status === 'cancelled') continue;
        const startRaw = gEv.start?.dateTime || gEv.start?.date;
        if (!startRaw) continue;
        const endRaw = gEv.end?.dateTime || gEv.end?.date || null;
        const isAllDay = Boolean(gEv.start?.date && !gEv.start?.dateTime);
        const existing = existingMap.get(gEv.id);
        const meetLink = extractMeetLink(gEv);

        const invitados = Array.isArray(gEv.attendees)
          ? gEv.attendees.map((a: any) => ({
              email: a.email,
              nombre: a.displayName || a.email,
              responseStatus: a.responseStatus || 'accepted',
            }))
          : [];

        const isResolved = String(gEv.summary || '').startsWith('[RESUELTO');

        if (existing) {
          await sbRest(`calendar_events?id=eq.${encodeURIComponent(existing.id)}`, {
            method: 'PATCH',
            body: {
              titulo: gEv.summary || 'Evento Google Calendar',
              descripcion: gEv.description || null,
              fecha_inicio: startRaw,
              fecha_fin: endRaw,
              todo_el_dia: isAllDay,
              ubicacion: gEv.location || null,
              meet_link: meetLink,
              google_html_link: gEv.htmlLink || null,
              google_calendar_id: activeCalendarId,
              invitados,
              estado: isResolved ? 'completado' : existing.estado || 'pendiente',
              sync_status: 'synced',
              last_synced_at: nowIso,
              updated_at: nowIso,
            },
          }).catch(() => null);
        } else {
          await sbRest('calendar_events', {
            method: 'POST',
            body: {
              titulo: gEv.summary || 'Evento Google Calendar',
              descripcion: gEv.description || null,
              fecha_inicio: startRaw,
              fecha_fin: endRaw,
              todo_el_dia: isAllDay,
              tipo_evento: mapGoogleEventToLocalType(gEv),
              color: '#38bdf8',
              responsable: 'Todos',
              estado: isResolved ? 'completado' : 'pendiente',
              entidad_origen_tipo: 'evento_manual',
              modulo_origen: 'calendario',
              ubicacion: gEv.location || null,
              meet_link: meetLink,
              google_event_id: gEv.id,
              google_calendar_id: activeCalendarId,
              google_html_link: gEv.htmlLink || null,
              invitados,
              creado_por_nombre: gEv.creator?.displayName || gEv.creator?.email || 'Google Calendar',
              sync_status: 'synced',
              last_synced_at: nowIso,
              created_at: nowIso,
              updated_at: nowIso,
            },
          }).catch(() => null);
        }
        syncedCount += 1;
      }

      await upsertMasterConnection({ last_sync_at: nowIso });
      return jsonResponse({
        success: true,
        synced_count: syncedCount,
        last_sync_at: nowIso,
      });
    }

    return jsonResponse({ success: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return jsonResponse({
      success: false,
      error: err?.message || 'Error interno en google-calendar-sync',
    }, 200);
  }
});
