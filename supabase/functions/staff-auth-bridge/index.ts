// @ts-nocheck
/// <reference path="../deno.d.ts" />
// ==============================================================================
// Supabase Edge Function: staff-auth-bridge
// Puente seguro entre public.usuarios_taller y Supabase Auth (JWT real)
// WJGEEKS 3D PRO — Ola 1A
// ==============================================================================

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;
const MAX_RECOVERY_ATTEMPTS = 5;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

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

function getClientIp(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('cf-connecting-ip') ||
    'unknown'
  );
}

function isRateLimited(key: string, maxAttempts: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    return false;
  }
  return entry.count >= maxAttempts;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(key: string): void {
  rateBuckets.delete(key);
}

function getEnv() {
  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim().replace(/\/$/, '');
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  const anonKey = (Deno.env.get('SUPABASE_ANON_KEY') || serviceRoleKey).trim();
  const pepper = (Deno.env.get('AUTH_BRIDGE_PEPPER') || serviceRoleKey).trim();
  return { supabaseUrl, serviceRoleKey, anonKey, pepper };
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveAuthPassword(rawCredential: string, pepper: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(pepper),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(rawCredential.trim()));
  const hex = Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  return `wjg2_${hex}`;
}

function normalizeName(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function digitsOnly(s: string): string {
  return String(s || '').replace(/\D/g, '');
}

async function sbRest(path: string, init: RequestInit = {}) {
  const { supabaseUrl, serviceRoleKey } = getEnv();
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

async function signInWithPassword(email: string, password: string) {
  const { supabaseUrl, anonKey } = getEnv();
  const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function findAuthUserByEmail(email: string): Promise<any | null> {
  const { supabaseUrl, serviceRoleKey } = getEnv();
  const target = email.trim().toLowerCase();
  const res = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=200`, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const users = Array.isArray(data?.users) ? data.users : [];
  return users.find((u: any) => String(u?.email || '').trim().toLowerCase() === target) || null;
}

async function upsertAuthUser(params: {
  authUserId?: string | null;
  email: string;
  password?: string;
  nombre: string;
  rol: string;
  tallerUserId: string;
  activo?: boolean;
}): Promise<{ ok: boolean; authUserId?: string; error?: string }> {
  const { supabaseUrl, serviceRoleKey } = getEnv();
  let targetAuthId = params.authUserId || null;

  if (!targetAuthId) {
    const existing = await findAuthUserByEmail(params.email);
    if (existing?.id) targetAuthId = existing.id;
  }

  const userMetadata = {
    usuarios_taller_id: params.tallerUserId,
    nombre: params.nombre,
    rol: params.rol,
  };

  if (targetAuthId) {
    const body: Record<string, unknown> = {
      email: params.email.trim().toLowerCase(),
      email_confirm: true,
      user_metadata: userMetadata,
    };
    if (params.password) body.password = params.password;
    if (typeof params.activo === 'boolean') {
      body.ban_duration = params.activo ? 'none' : '876000h';
    }
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetAuthId)}`, {
      method: 'PUT',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.msg || data?.message || 'Error actualizando usuario Auth.' };
    }
    return { ok: true, authUserId: targetAuthId };
  }

  if (!params.password) {
    return { ok: false, error: 'Se requiere contraseña inicial para crear cuenta Auth.' };
  }

  const createRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email.trim().toLowerCase(),
      password: params.password,
      email_confirm: true,
      user_metadata: userMetadata,
    }),
  });
  const createData = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createData?.id) {
    return { ok: false, error: createData?.msg || createData?.message || 'Error creando usuario Auth.' };
  }
  return { ok: true, authUserId: createData.id };
}

async function getBearerAuthUser(req: Request): Promise<any | null> {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const { supabaseUrl, anonKey } = getEnv();
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;
  const user = await res.json().catch(() => null);
  return user?.id ? user : null;
}

function sanitizeTallerUser(u: any) {
  return {
    id: u.id,
    nombre: u.nombre,
    rol: u.rol,
    area_responsabilidad: u.area_responsabilidad,
    costo_hora: u.costo_hora,
    costo_minuto: u.costo_minuto,
    aplica_mano_obra: u.aplica_mano_obra,
    telefono: u.telefono,
    telefono_notificaciones: u.telefono_notificaciones,
    email: u.email,
    permisos_areas: u.permisos_areas,
    activo: u.activo,
    must_change_password: Boolean(u.must_change_password),
    ultimo_acceso: u.ultimo_acceso,
  };
}

function matchStaffIdentifier(users: any[], identifier: string): any | null {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const cleanEmail = raw.toLowerCase();
  const cleanName = normalizeName(raw);
  const cleanPhone = digitsOnly(raw);
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw);

  if (isUuid) {
    const byId = users.find(u => u.id === raw);
    if (byId) return byId;
  }
  if (cleanEmail.includes('@')) {
    const byEmail = users.find(u => String(u.email || '').trim().toLowerCase() === cleanEmail);
    if (byEmail) return byEmail;
  }
  if (cleanPhone.length >= 7) {
    const byPhone = users.find(u => {
      const p1 = digitsOnly(u.telefono);
      const p2 = digitsOnly(u.telefono_notificaciones);
      return (p1.length >= 7 && (p1.includes(cleanPhone) || cleanPhone.includes(p1))) ||
             (p2.length >= 7 && (p2.includes(cleanPhone) || cleanPhone.includes(p2)));
    });
    if (byPhone) return byPhone;
  }
  // Exact normalized name or first-name match
  const exactName = users.find(u => normalizeName(u.nombre) === cleanName);
  if (exactName) return exactName;

  return users.find(u => {
    const first = normalizeName(u.nombre).split(/\s+/)[0];
    return first === cleanName || normalizeName(u.nombre).includes(cleanName);
  }) || null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req), status: 200 });
  }

  try {
    const { pepper } = getEnv();
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '').trim();
    const clientIp = getClientIp(req);

    // =========================================================================
    // 1. LOGIN (Email / Nombre / Teléfono + Clave o PIN personal -> JWT)
    // =========================================================================
    if (action === 'login') {
      const identifier = String(body.identifier || '').trim();
      const rawPassword = String(body.password || '').trim();

      if (!identifier || !rawPassword) {
        return jsonResponse(req, { success: false, error: 'Ingresa tu usuario/correo y clave de acceso.' }, 400);
      }

      const rateKey = `login:${clientIp}:${normalizeName(identifier).slice(0, 32)}`;
      if (isRateLimited(rateKey, MAX_LOGIN_ATTEMPTS)) {
        return jsonResponse(req, {
          success: false,
          error: 'Demasiados intentos fallidos. Espera 15 minutos antes de intentar nuevamente.',
        }, 429);
      }

      const usersRes = await sbRest('usuarios_taller?select=*');
      const users = Array.isArray(usersRes.data) ? usersRes.data : [];
      const user = matchStaffIdentifier(users, identifier);

      if (!user) {
        recordFailedAttempt(rateKey);
        return jsonResponse(req, { success: false, error: 'Credenciales inválidas.' }, 401);
      }
      if (!user.activo) {
        return jsonResponse(req, {
          success: false,
          error: 'Esta cuenta ha sido desactivada por el administrador.',
        }, 403);
      }
      if (!user.email || !String(user.email).includes('@')) {
        return jsonResponse(req, {
          success: false,
          error: 'Tu perfil no tiene un correo electrónico válido configurado. Contacta al administrador.',
        }, 400);
      }

      const userEmail = String(user.email).trim().toLowerCase();
      const derivedPassword = await deriveAuthPassword(rawPassword, pepper);
      const enteredSha256 = await sha256Hex(rawPassword);

      const legacyMatches =
        (user.pin_acceso && String(user.pin_acceso).trim() === rawPassword) ||
        (user.password_hash && String(user.password_hash).toLowerCase() === enteredSha256) ||
        (user.pin_hash && String(user.pin_hash).toLowerCase() === enteredSha256);

      let authSession: any = null;

      if (user.auth_user_id) {
        const signRes = await signInWithPassword(userEmail, derivedPassword);
        if (signRes.ok && signRes.data?.access_token) {
          authSession = signRes.data;
        } else if (rawPassword.length >= 6) {
          const directRes = await signInWithPassword(userEmail, rawPassword);
          if (directRes.ok && directRes.data?.access_token) {
            await upsertAuthUser({
              authUserId: user.auth_user_id,
              email: userEmail,
              password: derivedPassword,
              nombre: user.nombre,
              rol: user.rol,
              tallerUserId: user.id,
              activo: true,
            });
            const reSign = await signInWithPassword(userEmail, derivedPassword);
            authSession = reSign.ok ? reSign.data : directRes.data;
          }
        }

        // Respaldo: si el hash en BD fue actualizado vía SQL administrativo, sincronizar a Auth
        if (!authSession && legacyMatches) {
          await upsertAuthUser({
            authUserId: user.auth_user_id,
            email: userEmail,
            password: derivedPassword,
            nombre: user.nombre,
            rol: user.rol,
            tallerUserId: user.id,
            activo: true,
          });
          const reSign = await signInWithPassword(userEmail, derivedPassword);
          if (reSign.ok && reSign.data?.access_token) {
            authSession = reSign.data;
          }
        }
      } else {
        // Migración transparente del primer inicio de sesión a Supabase Auth
        if (!legacyMatches) {
          recordFailedAttempt(rateKey);
          return jsonResponse(req, { success: false, error: 'Contraseña o PIN incorrecto.' }, 401);
        }

        const upRes = await upsertAuthUser({
          email: userEmail,
          password: derivedPassword,
          nombre: user.nombre,
          rol: user.rol,
          tallerUserId: user.id,
          activo: true,
        });
        if (!upRes.ok || !upRes.authUserId) {
          return jsonResponse(req, { success: false, error: upRes.error || 'No se pudo vincular la sesión.' }, 500);
        }

        await sbRest(`usuarios_taller?id=eq.${encodeURIComponent(user.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            auth_user_id: upRes.authUserId,
            pin_hash: enteredSha256,
            password_hash: enteredSha256,
            pin_acceso: null,
            ultimo_acceso: new Date().toISOString(),
          }),
        });

        const signRes = await signInWithPassword(userEmail, derivedPassword);
        if (signRes.ok && signRes.data?.access_token) {
          authSession = signRes.data;
        }
      }

      if (!authSession?.access_token) {
        recordFailedAttempt(rateKey);
        return jsonResponse(req, { success: false, error: 'Contraseña o PIN incorrecto.' }, 401);
      }

      clearAttempts(rateKey);
      const nowIso = new Date().toISOString();
      await sbRest(`usuarios_taller?id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ ultimo_acceso: nowIso }),
      });

      return jsonResponse(req, {
        success: true,
        session: {
          access_token: authSession.access_token,
          refresh_token: authSession.refresh_token,
          expires_in: authSession.expires_in,
          expires_at: authSession.expires_at,
          token_type: authSession.token_type || 'bearer',
        },
        user: sanitizeTallerUser({ ...user, ultimo_acceso: nowIso }),
      });
    }

    // =========================================================================
    // 2. CHANGE_PASSWORD (Usuario autenticado cambia su clave/PIN a conveniencia)
    // =========================================================================
    if (action === 'change_password') {
      const authUser = await getBearerAuthUser(req);
      if (!authUser) {
        return jsonResponse(req, { success: false, error: 'Sesión no válida o expirada.' }, 401);
      }

      const currentPassword = String(body.current_password || '').trim();
      const newPassword = String(body.new_password || '').trim();

      if (newPassword.length < 4) {
        return jsonResponse(req, {
          success: false,
          error: 'La nueva clave o PIN debe tener al menos 4 caracteres.',
        }, 400);
      }

      const uRes = await sbRest(`usuarios_taller?auth_user_id=eq.${encodeURIComponent(authUser.id)}&select=*&limit=1`);
      const user = Array.isArray(uRes.data) && uRes.data.length > 0 ? uRes.data[0] : null;
      if (!user || !user.activo) {
        return jsonResponse(req, { success: false, error: 'Colaborador no encontrado o inactivo.' }, 403);
      }

      const userEmail = String(user.email || authUser.email || '').trim().toLowerCase();
      const currentDerived = await deriveAuthPassword(currentPassword, pepper);
      const currentSha = await sha256Hex(currentPassword);

      const checkAuth = await signInWithPassword(userEmail, currentDerived);
      const matchesLegacy =
        (user.password_hash && user.password_hash === currentSha) ||
        (user.pin_hash && user.pin_hash === currentSha) ||
        (user.pin_acceso && user.pin_acceso === currentPassword);

      if (!checkAuth.ok && !matchesLegacy) {
        return jsonResponse(req, { success: false, error: 'La clave o PIN actual no coincide.' }, 401);
      }

      const newDerived = await deriveAuthPassword(newPassword, pepper);
      const newSha = await sha256Hex(newPassword);

      const upRes = await upsertAuthUser({
        authUserId: authUser.id,
        email: userEmail,
        password: newDerived,
        nombre: user.nombre,
        rol: user.rol,
        tallerUserId: user.id,
        activo: true,
      });

      if (!upRes.ok) {
        return jsonResponse(req, { success: false, error: upRes.error || 'No se pudo actualizar la clave.' }, 500);
      }

      await sbRest(`usuarios_taller?id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          pin_hash: newSha,
          password_hash: newSha,
          pin_acceso: null,
          must_change_password: false,
        }),
      });

      const freshSign = await signInWithPassword(userEmail, newDerived);
      return jsonResponse(req, {
        success: true,
        message: '¡Clave de acceso actualizada exitosamente!',
        session: freshSign.ok && freshSign.data?.access_token
          ? {
              access_token: freshSign.data.access_token,
              refresh_token: freshSign.data.refresh_token,
              expires_in: freshSign.data.expires_in,
              expires_at: freshSign.data.expires_at,
              token_type: freshSign.data.token_type || 'bearer',
            }
          : null,
      });
    }

    // =========================================================================
    // 3. RECOVER_BY_CEDULA (Recuperación por cédula y teléfono registrados)
    // =========================================================================
    if (action === 'recover_by_cedula') {
      const cedula = String(body.cedula || '').trim();
      const telefono = String(body.telefono || '').trim();
      const newPassword = String(body.new_password || '').trim();

      const rateKey = `recover:${clientIp}`;
      if (isRateLimited(rateKey, MAX_RECOVERY_ATTEMPTS)) {
        return jsonResponse(req, {
          success: false,
          error: 'Demasiados intentos de recuperación. Espera 15 minutos.',
        }, 429);
      }

      if (!cedula || !telefono || newPassword.length < 4) {
        return jsonResponse(req, {
          success: false,
          error: 'Ingresa cédula, teléfono y una nueva clave de al menos 4 caracteres.',
        }, 400);
      }

      const cleanPhone = digitsOnly(telefono);
      if (cleanPhone.length < 7) {
        recordFailedAttempt(rateKey);
        return jsonResponse(req, { success: false, error: 'Número de teléfono inválido.' }, 400);
      }

      const usersRes = await sbRest('usuarios_taller?select=*');
      const users = Array.isArray(usersRes.data) ? usersRes.data : [];
      const target = users.find(u => {
        if (!u.activo) return false;
        const cMatch = String(u.cedula || '').trim() === cedula;
        if (!cMatch) return false;
        const p1 = digitsOnly(u.telefono);
        const p2 = digitsOnly(u.telefono_notificaciones);
        return (p1 && (p1.includes(cleanPhone) || cleanPhone.includes(p1))) ||
               (p2 && (p2.includes(cleanPhone) || cleanPhone.includes(p2)));
      });

      if (!target || !target.email) {
        recordFailedAttempt(rateKey);
        return jsonResponse(req, {
          success: false,
          error: 'No se encontró ningún colaborador activo con esa cédula y teléfono.',
        }, 404);
      }

      const newDerived = await deriveAuthPassword(newPassword, pepper);
      const newSha = await sha256Hex(newPassword);

      const upRes = await upsertAuthUser({
        authUserId: target.auth_user_id,
        email: String(target.email).trim().toLowerCase(),
        password: newDerived,
        nombre: target.nombre,
        rol: target.rol,
        tallerUserId: target.id,
        activo: true,
      });

      if (!upRes.ok) {
        return jsonResponse(req, { success: false, error: upRes.error || 'No se pudo restablecer la clave.' }, 500);
      }

      await sbRest(`usuarios_taller?id=eq.${encodeURIComponent(target.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          auth_user_id: upRes.authUserId,
          pin_hash: newSha,
          password_hash: newSha,
          pin_acceso: null,
          must_change_password: false,
        }),
      });

      clearAttempts(rateKey);
      return jsonResponse(req, {
        success: true,
        message: '¡Clave o PIN restablecido con éxito! Ya puedes iniciar sesión.',
      });
    }

    // =========================================================================
    // 4. ADMIN_SYNC_USER (Solo ADMIN_COBRANZAS autenticado)
    // =========================================================================
    if (action === 'admin_sync_user') {
      const authUser = await getBearerAuthUser(req);
      if (!authUser) {
        return jsonResponse(req, { success: false, error: 'Autenticación requerida.' }, 401);
      }

      const adminRes = await sbRest(
        `usuarios_taller?auth_user_id=eq.${encodeURIComponent(authUser.id)}&select=id,rol,activo&limit=1`
      );
      const adminRow = Array.isArray(adminRes.data) ? adminRes.data[0] : null;
      if (!adminRow || !adminRow.activo || String(adminRow.rol || '').toUpperCase() !== 'ADMIN_COBRANZAS') {
        return jsonResponse(req, { success: false, error: 'Solo un administrador autorizado puede gestionar cuentas.' }, 403);
      }

      const usuarioId = String(body.usuario_id || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const nombre = String(body.nombre || '').trim();
      const rol = String(body.rol || 'ADMIN_COBRANZAS').trim();
      const passwordRaw = body.password ? String(body.password).trim() : '';
      const activo = typeof body.activo === 'boolean' ? body.activo : true;

      if (!usuarioId || !email.includes('@')) {
        return jsonResponse(req, { success: false, error: 'usuario_id y email válido son obligatorios.' }, 400);
      }

      const existingRes = await sbRest(`usuarios_taller?id=eq.${encodeURIComponent(usuarioId)}&select=auth_user_id&limit=1`);
      const existingRow = Array.isArray(existingRes.data) ? existingRes.data[0] : null;

      const derived = passwordRaw ? await deriveAuthPassword(passwordRaw, pepper) : undefined;
      const upRes = await upsertAuthUser({
        authUserId: existingRow?.auth_user_id,
        email,
        password: derived,
        nombre: nombre || email.split('@')[0],
        rol,
        tallerUserId: usuarioId,
        activo,
      });

      if (!upRes.ok) {
        return jsonResponse(req, { success: false, error: upRes.error || 'Error sincronizando cuenta Auth.' }, 500);
      }

      const patchPayload: Record<string, unknown> = { auth_user_id: upRes.authUserId };
      if (passwordRaw) {
        const sha = await sha256Hex(passwordRaw);
        patchPayload.pin_hash = sha;
        patchPayload.password_hash = sha;
        patchPayload.pin_acceso = null;
      }
      await sbRest(`usuarios_taller?id=eq.${encodeURIComponent(usuarioId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patchPayload),
      });

      return jsonResponse(req, { success: true, auth_user_id: upRes.authUserId });
    }

    return jsonResponse(req, { success: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    console.error('[staff-auth-bridge]', err);
    return jsonResponse(req, { success: false, error: 'Error interno en el servicio de autenticación.' }, 500);
  }
});
