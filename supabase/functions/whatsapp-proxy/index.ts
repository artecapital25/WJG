// @ts-nocheck
/// <reference path="../deno.d.ts" />
// ==============================================================================
// Supabase Edge Function: whatsapp-proxy
// Proxy autenticado con JWT de personal hacia WhatsApp Gateway (Render)
// Mantiene WA_GATEWAY_SECRET exclusivamente en el servidor
// ==============================================================================

const RATE_WINDOW_MS = 60_000;
const MAX_REQ_PER_MIN = 60;
const MAX_SEND_PER_MIN = 25;
const rateBuckets = new Map<string, { total: number; sends: number; resetAt: number }>();

function normalizeOriginEntry(val: string): string {
  return String(val || '').trim().replace(/^['"]+|['"]+$/g, '').replace(/\/+$/, '');
}

function originMatchesRule(origin: string, rule: string): boolean {
  const cleanOrigin = normalizeOriginEntry(origin).toLowerCase();
  const cleanRule = normalizeOriginEntry(rule).toLowerCase();
  if (!cleanOrigin || !cleanRule) return false;
  if (cleanOrigin === cleanRule) return true;
  if (cleanRule.includes('*')) {
    const escaped = cleanRule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+');
    return new RegExp(`^${escaped}$`, 'i').test(cleanOrigin);
  }
  return false;
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = normalizeOriginEntry(req.headers.get('origin') || '');
  const allowedEnv = (Deno.env.get('ALLOWED_ORIGINS') || '')
    .split(',')
    .map(normalizeOriginEntry)
    .filter(Boolean);

  let allowOrigin = '*';
  if (origin) {
    const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    const isVercel = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i.test(origin);
    const isConfigured = allowedEnv.some(rule => originMatchesRule(origin, rule));
    if (allowedEnv.length > 0) {
      allowOrigin = isConfigured || isLocal || isVercel ? origin : allowedEnv[0];
    } else {
      allowOrigin = origin;
    }
  }

  const reqHeaders = req.headers.get('access-control-request-headers');
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': reqHeaders || 'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResponse(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

async function verifyActiveStaffJwt(req: Request): Promise<{ ok: boolean; userId?: string; error?: string; status?: number }> {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { ok: false, error: 'Token de autorización requerido.', status: 401 };
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim().replace(/\/$/, '');
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  const anonKey = (Deno.env.get('SUPABASE_ANON_KEY') || serviceRoleKey).trim();

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!userRes.ok) {
    return { ok: false, error: 'Sesión expirada o no válida.', status: 401 };
  }
  const authUser = await userRes.json().catch(() => null);
  if (!authUser?.id) {
    return { ok: false, error: 'Usuario no autenticado.', status: 401 };
  }

  const staffRes = await fetch(
    `${supabaseUrl}/rest/v1/usuarios_taller?auth_user_id=eq.${encodeURIComponent(authUser.id)}&select=id,activo&limit=1`,
    {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    }
  );
  const staffRows = await staffRes.json().catch(() => []);
  const staff = Array.isArray(staffRows) ? staffRows[0] : null;
  if (!staff || !staff.activo) {
    return { ok: false, error: 'Acceso denegado: operador inactivo o no autorizado.', status: 403 };
  }

  return { ok: true, userId: staff.id };
}

function checkRateLimit(userId: string, isSendAction: boolean): boolean {
  const now = Date.now();
  let bucket = rateBuckets.get(userId);
  if (!bucket || now > bucket.resetAt) {
    bucket = { total: 0, sends: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(userId, bucket);
  }
  bucket.total += 1;
  if (isSendAction) bucket.sends += 1;
  if (bucket.total > MAX_REQ_PER_MIN) return false;
  if (isSendAction && bucket.sends > MAX_SEND_PER_MIN) return false;
  return true;
}

const ACTION_MAP: Record<string, { method: 'GET' | 'POST'; path: string; isSend: boolean }> = {
  status: { method: 'GET', path: '/status', isSend: false },
  qr: { method: 'GET', path: '/qr', isSend: false },
  groups: { method: 'GET', path: '/groups', isSend: false },
  send: { method: 'POST', path: '/send', isSend: true },
  'send-document': { method: 'POST', path: '/send-document', isSend: true },
  'send-image': { method: 'POST', path: '/send-image', isSend: true },
  pair: { method: 'POST', path: '/pair', isSend: false },
  reset: { method: 'POST', path: '/reset', isSend: false },
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req), status: 200 });
  }

  try {
    const authCheck = await verifyActiveStaffJwt(req);
    if (!authCheck.ok) {
      return jsonResponse(req, { success: false, error: authCheck.error }, authCheck.status || 401);
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '').trim();
    const spec = ACTION_MAP[action];
    if (!spec) {
      return jsonResponse(req, { success: false, error: `Acción no soportada: ${action}` }, 400);
    }

    if (!checkRateLimit(authCheck.userId!, spec.isSend)) {
      return jsonResponse(req, { success: false, error: 'Límite de solicitudes de WhatsApp excedido. Espera un minuto.' }, 429);
    }

    const gatewayUrl = (Deno.env.get('WA_GATEWAY_URL') || 'https://wjg.onrender.com').trim().replace(/\/+$/, '');
    const gatewaySecret = (Deno.env.get('WA_GATEWAY_SECRET') || '').trim();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (gatewaySecret) {
      headers['X-WJG-Gateway-Key'] = gatewaySecret;
    }

    const upstreamRes = await fetch(`${gatewayUrl}${spec.path}`, {
      method: spec.method,
      headers,
      body: spec.method === 'POST' ? JSON.stringify(body.payload || {}) : undefined,
    });

    const rawText = await upstreamRes.text();
    let parsed: any = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsed = { success: false, error: 'Respuesta inválida del servidor Gateway.' };
    }

    return jsonResponse(req, parsed, upstreamRes.status);
  } catch (err: any) {
    console.error('[whatsapp-proxy]', err);
    return jsonResponse(req, { success: false, error: 'No se pudo conectar con el servicio de WhatsApp.' }, 502);
  }
});
