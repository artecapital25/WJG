/**
 * ==============================================================================
 * SERVIDOR GATEWAY REAL DE WHATSAPP CON BAILEYS (WJGEEKS 3D PRO)
 * Línea Oficial: +57 320 2796115
 * Correo Oficial: wjgeeks3d@gmail.com
 * ==============================================================================
 * Conecta directamente a la red oficial de WhatsApp mediante el protocolo Multi-Device
 * usando @whiskeysockets/baileys.
 *
 * - Persistencia PERMANENTE en Supabase (`public.whatsapp_baileys_sessions`) cuando
 *   existen SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (sobrevive reinicios de Render).
 * - Fallback automático a carpeta local `auth_info_baileys` en desarrollo local.
 * - Reconexión con backoff exponencial (2s -> 4s -> 8s -> 15s -> 30s).
 * - Endpoint /reset para forzar limpieza limpia cuando el usuario lo solicite.
 * ==============================================================================
 */

const http = require('http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const pino = require('pino');
const { createClient } = require('@supabase/supabase-js');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  initAuthCreds,
  BufferJSON,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers
} = require('@whiskeysockets/baileys');

const PORT = process.env.PORT || 3001;
const OFFICIAL_PHONE = '+57 320 2796115';
const AUTH_DIR = path.join(__dirname, '..', 'auth_info_baileys');
const WA_SESSION_ID = process.env.WA_SESSION_ID || 'wjgeeks-main';
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const WA_GATEWAY_SECRET = (process.env.WA_GATEWAY_SECRET || process.env.WHATSAPP_GATEWAY_API_KEY || '').trim();
function normalizeOriginEntry(val) {
  return String(val || '').trim().replace(/^['"]+|['"]+$/g, '').replace(/\/+$/, '');
}

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(normalizeOriginEntry)
  .filter(Boolean);
const STARTED_AT = Date.now();

const RATE_WINDOW_MS = 60_000;
const gwRateBuckets = new Map();

function getClientIp(req) {
  return (
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

function checkGatewayRateLimit(ip, pathname) {
  const now = Date.now();
  let bucket = gwRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    bucket = { total: 0, sends: 0, sensitive: 0, resetAt: now + RATE_WINDOW_MS };
    gwRateBuckets.set(ip, bucket);
  }
  bucket.total += 1;
  if (bucket.total > 120) return false;
  if (pathname === '/send' || pathname === '/send-image' || pathname === '/send-document') {
    bucket.sends += 1;
    if (bucket.sends > 30) return false;
  }
  if (pathname === '/reset' || pathname === '/pair') {
    bucket.sensitive += 1;
    if (bucket.sensitive > 5) return false;
  }
  return true;
}

function isOriginAllowed(origin) {
  if (!origin) return false;
  const cleanOrigin = normalizeOriginEntry(origin).toLowerCase();
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleanOrigin);
  const isVercel = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i.test(cleanOrigin);
  if (ALLOWED_ORIGINS.length > 0) {
    const matched = ALLOWED_ORIGINS.some(rule => {
      const cleanRule = rule.toLowerCase();
      if (cleanOrigin === cleanRule) return true;
      if (cleanRule.includes('*')) {
        const escaped = cleanRule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+');
        return new RegExp(`^${escaped}$`, 'i').test(cleanOrigin);
      }
      return false;
    });
    return matched || isLocal || isVercel;
  }
  return isLocal || isVercel;
}

function constantTimeEquals(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isAuthorizedGatewayRequest(req) {
  if (!WA_GATEWAY_SECRET) return true;
  const keyHeader = req.headers['x-wjg-gateway-key'];
  const authHeader = String(req.headers['authorization'] || '');
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  return constantTimeEquals(keyHeader, WA_GATEWAY_SECRET) || constantTimeEquals(bearer, WA_GATEWAY_SECRET);
}

function readJsonBodyWithLimit(req, res, maxBytes, onJson) {
  let body = '';
  let sizeBytes = 0;
  let aborted = false;
  req.on('data', chunk => {
    sizeBytes += chunk.length;
    if (sizeBytes > maxBytes) {
      aborted = true;
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Payload excede el tamaño máximo permitido' }));
      req.destroy();
      return;
    }
    body += chunk;
  });
  req.on('end', () => {
    if (aborted) return;
    onJson(body);
  });
}

const supabaseAdmin =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false }
      })
    : null;

const STORAGE_MODE = supabaseAdmin ? 'supabase_persistent' : 'local_ephemeral';

if (!supabaseAdmin && !fs.existsSync(AUTH_DIR)) {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
}

let sock = null;
let rawQrCode = null;
let base64QrCode = null;
let isReconnecting = false;
let reconnectAttempts = 0;

let sessionState = {
  connected: false,
  status: 'connecting',
  phone: OFFICIAL_PHONE,
  qrCode: null,
  pairingCode: null,
  totalSent: 0,
  history: []
};

function formatToJid(numberStr) {
  const raw = String(numberStr || '').trim();
  if (raw.includes('@g.us') || raw.includes('@s.whatsapp.net')) {
    return raw;
  }
  let clean = raw.replace(/[^0-9]/g, '');
  if (clean.length === 10 && clean.startsWith('3')) {
    clean = '57' + clean;
  }
  return clean + '@s.whatsapp.net';
}

function cleanLocalSessionFolder() {
  try {
    if (fs.existsSync(AUTH_DIR)) {
      const files = fs.readdirSync(AUTH_DIR);
      for (const file of files) {
        fs.rmSync(path.join(AUTH_DIR, file), { recursive: true, force: true });
      }
      console.log('[WA-BAILEYS] Carpeta auth_info_baileys purgada.');
    }
  } catch (err) {
    console.error('[WA-BAILEYS] Error limpiando auth_info_baileys:', err.message);
  }
}

const activeAuthFlushers = new Set();

async function cleanSupabaseSession() {
  for (const flusher of activeAuthFlushers) {
    try {
      await flusher({ discardPending: true });
    } catch (_) {}
  }
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin
      .from('whatsapp_baileys_sessions')
      .delete()
      .eq('session_id', WA_SESSION_ID);
    console.log(`[WA-BAILEYS] Sesión Supabase "${WA_SESSION_ID}" purgada.`);
  } catch (err) {
    console.error('[WA-BAILEYS] Error limpiando sesión en Supabase:', err.message);
  }
}

/**
 * AuthState persistente sobre tabla `public.whatsapp_baileys_sessions` en Supabase.
 * Usa caché en memoria y batching/debounce de llaves para reducir tráfico a PostgreSQL.
 */
async function useSupabaseAuthState() {
  if (!supabaseAdmin) {
    return useMultiFileAuthState(AUTH_DIR);
  }

  // Verificar accesibilidad de la tabla antes de arrancar
  const probe = await supabaseAdmin
    .from('whatsapp_baileys_sessions')
    .select('key_id')
    .eq('session_id', WA_SESSION_ID)
    .limit(1);

  if (probe.error) {
    console.warn('[WA-BAILEYS] Tabla whatsapp_baileys_sessions no disponible, usando disco local:', probe.error.message);
    if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });
    return useMultiFileAuthState(AUTH_DIR);
  }

  const keyCache = new Map();
  const pendingUpserts = new Map();
  const pendingDeletes = new Set();
  let flushTimer = null;
  let credsTimer = null;
  let isFlushingKeys = false;
  let isFlushingCreds = false;
  let pendingCredsWrite = false;

  const readData = async (keyId) => {
    if (keyCache.has(keyId)) {
      return keyCache.get(keyId);
    }
    try {
      const { data, error } = await supabaseAdmin
        .from('whatsapp_baileys_sessions')
        .select('data_json')
        .eq('session_id', WA_SESSION_ID)
        .eq('key_id', keyId)
        .maybeSingle();
      if (error || !data?.data_json) return null;
      const revived = JSON.parse(JSON.stringify(data.data_json), BufferJSON.reviver);
      keyCache.set(keyId, revived);
      return revived;
    } catch (_) {
      return null;
    }
  };

  const writeData = async (keyId, value) => {
    try {
      const serialized = JSON.parse(JSON.stringify(value, BufferJSON.replacer));
      keyCache.set(keyId, value);
      await supabaseAdmin.from('whatsapp_baileys_sessions').upsert(
        {
          session_id: WA_SESSION_ID,
          key_id: keyId,
          data_json: serialized,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'session_id,key_id' }
      );
    } catch (err) {
      console.error(`[WA-BAILEYS] Error guardando key ${keyId}:`, err.message);
    }
  };

  const flushPendingKeys = async ({ discardPending = false } = {}) => {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (discardPending) {
      pendingUpserts.clear();
      pendingDeletes.clear();
      keyCache.clear();
      if (credsTimer) {
        clearTimeout(credsTimer);
        credsTimer = null;
      }
      pendingCredsWrite = false;
      return;
    }
    if (isFlushingKeys) return;
    if (pendingUpserts.size === 0 && pendingDeletes.size === 0) return;

    isFlushingKeys = true;
    const upsertsBatch = Array.from(pendingUpserts.entries());
    const deletesBatch = Array.from(pendingDeletes);
    pendingUpserts.clear();
    pendingDeletes.clear();

    try {
      if (upsertsBatch.length > 0) {
        const nowIso = new Date().toISOString();
        const rows = upsertsBatch.map(([keyId, dataJson]) => ({
          session_id: WA_SESSION_ID,
          key_id: keyId,
          data_json: dataJson,
          updated_at: nowIso
        }));
        const { error } = await supabaseAdmin
          .from('whatsapp_baileys_sessions')
          .upsert(rows, { onConflict: 'session_id,key_id' });
        if (error) throw error;
      }
      if (deletesBatch.length > 0) {
        const { error } = await supabaseAdmin
          .from('whatsapp_baileys_sessions')
          .delete()
          .eq('session_id', WA_SESSION_ID)
          .in('key_id', deletesBatch);
        if (error) throw error;
      }
    } catch (err) {
      console.error('[WA-BAILEYS] Error en batch flush de keys, re-encolando:', err.message);
      for (const [k, v] of upsertsBatch) {
        if (!pendingUpserts.has(k) && !pendingDeletes.has(k)) pendingUpserts.set(k, v);
      }
      for (const k of deletesBatch) {
        if (!pendingUpserts.has(k)) pendingDeletes.add(k);
      }
    } finally {
      isFlushingKeys = false;
      if (pendingUpserts.size > 0 || pendingDeletes.size > 0) {
        scheduleFlush();
      }
    }
  };

  const scheduleFlush = () => {
    if (pendingUpserts.size + pendingDeletes.size >= 40) {
      void flushPendingKeys();
      return;
    }
    if (!flushTimer) {
      flushTimer = setTimeout(() => {
        void flushPendingKeys();
      }, 2500);
    }
  };

  const creds = (await readData('creds')) || initAuthCreds();

  const flushCredsNow = async () => {
    if (credsTimer) {
      clearTimeout(credsTimer);
      credsTimer = null;
    }
    if (!pendingCredsWrite || isFlushingCreds) return;
    isFlushingCreds = true;
    pendingCredsWrite = false;
    try {
      await writeData('creds', creds);
    } finally {
      isFlushingCreds = false;
    }
  };

  activeAuthFlushers.add(async (opts = {}) => {
    if (opts.discardPending) {
      await flushPendingKeys({ discardPending: true });
      return;
    }
    await flushPendingKeys();
    if (pendingCredsWrite) await flushCredsNow();
  });

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const result = {};
          const missingIds = [];
          for (const id of ids) {
            const keyId = `${type}-${id}`;
            if (keyCache.has(keyId)) {
              const cached = keyCache.get(keyId);
              if (cached !== null && cached !== undefined) {
                result[id] = cached;
              }
            } else {
              missingIds.push(id);
            }
          }
          if (missingIds.length === 0) return result;

          const missingKeys = missingIds.map(id => `${type}-${id}`);
          try {
            const { data } = await supabaseAdmin
              .from('whatsapp_baileys_sessions')
              .select('key_id, data_json')
              .eq('session_id', WA_SESSION_ID)
              .in('key_id', missingKeys);
            const rowMap = new Map((data || []).map(r => [r.key_id, r.data_json]));
            missingIds.forEach(id => {
              const keyId = `${type}-${id}`;
              const raw = rowMap.get(keyId);
              if (raw) {
                const revived = JSON.parse(JSON.stringify(raw), BufferJSON.reviver);
                keyCache.set(keyId, revived);
                result[id] = revived;
              } else {
                keyCache.set(keyId, null);
              }
            });
          } catch (_) {}
          return result;
        },
        set: async (data) => {
          for (const category of Object.keys(data)) {
            for (const id of Object.keys(data[category])) {
              const val = data[category][id];
              const keyId = `${category}-${id}`;
              if (val) {
                keyCache.set(keyId, val);
                pendingDeletes.delete(keyId);
                pendingUpserts.set(keyId, JSON.parse(JSON.stringify(val, BufferJSON.replacer)));
              } else {
                keyCache.set(keyId, null);
                pendingUpserts.delete(keyId);
                pendingDeletes.add(keyId);
              }
            }
          }
          scheduleFlush();
        }
      }
    },
    saveCreds: async () => {
      pendingCredsWrite = true;
      if (!credsTimer) {
        credsTimer = setTimeout(() => {
          void flushCredsNow();
        }, 1500);
      }
    }
  };
}

function getBackoffDelayMs() {
  const delays = [2000, 4000, 8000, 15000, 30000];
  const idx = Math.min(reconnectAttempts, delays.length - 1);
  reconnectAttempts += 1;
  return delays[idx];
}

async function startWhatsAppSocket(forceReset = false) {
  if (isReconnecting) return;
  isReconnecting = true;

  if (forceReset) {
    reconnectAttempts = 0;
    cleanLocalSessionFolder();
    await cleanSupabaseSession();
  }

  try {
    if (sock) {
      try { sock.end(undefined); } catch (_) {}
      sock = null;
    }

    const { state, saveCreds } = await useSupabaseAuthState();
    let version = [2, 3000, 1043857760];
    try {
      const v = await fetchLatestBaileysVersion();
      if (v?.version) version = v.version;
    } catch (_) {}

    console.log(`[WA-BAILEYS] Iniciando socket Multi-Device (v${version.join('.')}, modo: ${STORAGE_MODE})...`);

    sock = makeWASocket({
      version,
      logger: pino({ level: 'silent' }),
      auth: state,
      browser: Browsers.windows('Desktop'),
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 25000
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        rawQrCode = qr;
        try {
          base64QrCode = await QRCode.toDataURL(qr, {
            margin: 2,
            scale: 8,
            errorCorrectionLevel: 'M',
            color: { dark: '#0f172a', light: '#ffffff' }
          });
          sessionState.qrCode = base64QrCode;
          sessionState.status = 'qr_ready';
          sessionState.connected = false;
          sessionState.message = 'Código QR listo para escanear';
          console.log('[WA-BAILEYS] Código QR criptográfico generado.');
        } catch (err) {
          console.error('[WA-BAILEYS] Error generando DataURL QR:', err.message);
        }
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;
        const shouldReconnect = !isLoggedOut;

        sessionState.connected = false;
        sessionState.status = shouldReconnect ? (sessionState.qrCode ? 'qr_ready' : 'connecting') : 'disconnected';
        sessionState.message = shouldReconnect
          ? (sessionState.qrCode ? 'Código QR listo para escanear' : 'Reconectando sesión con WhatsApp...')
          : 'Sesión cerrada desde el teléfono. Escanea nuevamente el código QR.';

        if (isLoggedOut) {
          sessionState.qrCode = null;
          rawQrCode = null;
          base64QrCode = null;
        }

        const delayMs = getBackoffDelayMs();
        console.log(`[WA-BAILEYS] Conexión cerrada (Código: ${statusCode || 'timeout'}). Reconectando en ${delayMs}ms (Reset: ${isLoggedOut})`);

        isReconnecting = false;
        if (shouldReconnect) {
          setTimeout(() => startWhatsAppSocket(false), delayMs);
        } else {
          setTimeout(() => startWhatsAppSocket(true), 2500);
        }
      } else if (connection === 'open') {
        isReconnecting = false;
        reconnectAttempts = 0;
        sessionState.connected = true;
        sessionState.status = 'connected';
        sessionState.qrCode = null;
        rawQrCode = null;
        base64QrCode = null;

        const connectedJid = sock.user?.id || '';
        const cleanNumber = connectedJid.split(':')[0] || connectedJid.split('@')[0];
        if (cleanNumber) {
          sessionState.phone = `+${cleanNumber}`;
        }

        console.log(`[WA-BAILEYS] WHATSAPP OFICIAL CONECTADO (${sessionState.phone}) [${STORAGE_MODE}]`);
      }
    });

    // Puente entrante estrictamente opt-in hacia el módulo WhatsApp Comercial.
    // Desactivado por defecto para no alterar las notificaciones salientes actuales en Render.
    const inboundWebhookUrl = (process.env.WA_COMMERCE_INBOUND_WEBHOOK_URL || '').trim();
    if (inboundWebhookUrl) {
      sock.ev.on('messages.upsert', async (event) => {
        try {
          if (event?.type !== 'notify' || !Array.isArray(event?.messages)) return;
          for (const msg of event.messages) {
            if (!msg?.message || msg?.key?.fromMe) continue;
            const remoteJid = String(msg.key.remoteJid || '');
            if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') continue;
            const phone = remoteJid.split('@')[0];
            const text =
              msg.message.conversation ||
              msg.message.extendedTextMessage?.text ||
              msg.message.imageMessage?.caption ||
              '';
            await fetch(inboundWebhookUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(WA_GATEWAY_SECRET ? { 'X-WJG-Gateway-Key': WA_GATEWAY_SECRET } : {})
              },
              body: JSON.stringify({
                source: 'baileys_gateway',
                external_message_id: msg.key.id,
                phone: `+${phone.replace(/\D/g, '')}`,
                customer_name: msg.pushName || 'Cliente WhatsApp',
                text,
                has_image: Boolean(msg.message.imageMessage)
              })
            }).catch(() => {});
          }
        } catch (err) {
          console.error('[WA-BAILEYS] Error reenviando mensaje entrante opt-in:', err.message);
        }
      });
    }
  } catch (err) {
    console.error('[WA-BAILEYS] Error al iniciar socket:', err.message);
    isReconnecting = false;
    setTimeout(() => startWhatsAppSocket(false), getBackoffDelayMs());
  } finally {
    isReconnecting = false;
  }
}

startWhatsAppSocket(false);

const server = http.createServer(async (req, res) => {
  const reqOrigin = String(req.headers.origin || '').trim();
  if (reqOrigin && isOriginAllowed(reqOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    res.setHeader('Vary', 'Origin');
  } else if (!reqOrigin && ALLOWED_ORIGINS.length === 0) {
    res.setHeader('Access-Control-Allow-Origin', 'https://wjgeeks.vercel.app');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey, X-WJG-Gateway-Key, Access-Control-Allow-Private-Network, X-Requested-With');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const uptimeSec = Math.floor((Date.now() - STARTED_AT) / 1000);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      service: 'WJGEEKS 3D - WhatsApp Gateway',
      connected: sessionState.connected,
      uptimeSec,
      timestamp: new Date().toISOString()
    }));
    return;
  }

  const clientIp = getClientIp(req);
  if (!checkGatewayRateLimit(clientIp, url.pathname)) {
    res.writeHead(429, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'Demasiadas solicitudes. Intenta nuevamente en un minuto.' }));
    return;
  }

  if (!isAuthorizedGatewayRequest(req)) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'No autorizado en WhatsApp Gateway.' }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      connected: sessionState.connected,
      status: sessionState.connected ? 'connected' : (sessionState.qrCode ? 'qr_ready' : 'connecting'),
      phone: sessionState.phone,
      qr: sessionState.qrCode,
      pairingCode: sessionState.pairingCode,
      storageMode: STORAGE_MODE,
      uptimeSec,
      totalSent: sessionState.totalSent,
      message: sessionState.connected
        ? `Línea oficial activa: ${sessionState.phone}`
        : (sessionState.qrCode ? 'Código QR listo para escanear' : 'Conectando con WhatsApp...')
    }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/qr') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      connected: sessionState.connected,
      qr: sessionState.qrCode,
      storageMode: STORAGE_MODE,
      message: sessionState.connected
        ? `WhatsApp ya está conectado con ${sessionState.phone}`
        : (sessionState.qrCode ? 'Escanea el código QR desde WhatsApp > Dispositivos vinculados' : 'Generando QR criptográfico...')
    }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/reset') {
    console.log('[WA-BAILEYS] Solicitud de reseteo completo de sesión.');
    sessionState.connected = false;
    sessionState.status = 'connecting';
    sessionState.qrCode = null;
    sessionState.pairingCode = null;

    startWhatsAppSocket(true);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      message: 'Sesión reseteada correctamente. Generando nuevo código QR limpio...'
    }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/pair') {
    readJsonBodyWithLimit(req, res, 1 * 1024 * 1024, async (body) => {
      try {
        const payload = JSON.parse(body || '{}');
        const phoneToPair = (payload.phone || payload.number || '573202796115').replace(/[^0-9]/g, '');

        if (!sock) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Socket no disponible' }));
          return;
        }

        const code = await sock.requestPairingCode(phoneToPair);
        sessionState.pairingCode = code;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          code,
          message: `Ingresa este código en WhatsApp > Dispositivos vinculados > Vincular con número de teléfono: ${code}`
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/groups') {
    if (!sessionState.connected || !sock) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: false,
        groups: [],
        error: 'WhatsApp Gateway no está conectado.'
      }));
      return;
    }
    try {
      const participating = await sock.groupFetchAllParticipating();
      const groups = Object.values(participating || {})
        .map(g => ({
          id: g.id,
          subject: g.subject || 'Grupo sin nombre',
          size: Array.isArray(g.participants) ? g.participants.length : 0
        }))
        .sort((a, b) => a.subject.localeCompare(b.subject));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, groups }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, groups: [], error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/send-document') {
    let body = '';
    let sizeBytes = 0;
    let aborted = false;
    req.on('data', chunk => {
      sizeBytes += chunk.length;
      if (sizeBytes > 15 * 1024 * 1024) {
        aborted = true;
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Documento supera límite de 15MB' }));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', async () => {
      if (aborted) return;
      try {
        const payload = JSON.parse(body || '{}');
        const target = payload.to || payload.number || payload.phone;
        const rawBase64 = payload.base64 || payload.documentBase64;
        const fileName = payload.fileName || 'documento.pdf';
        const mimetype = payload.mimetype || 'application/pdf';
        const caption = payload.caption || '';

        if (!target || !rawBase64) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Faltan parámetros: to/number y base64 requeridos' }));
          return;
        }

        if (!sessionState.connected || !sock) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'WhatsApp Gateway no está vinculado. Escanea el código QR en la aplicación.'
          }));
          return;
        }

        const cleanBase64 = String(rawBase64).replace(/^data:[^;]+;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        const targetJid = formatToJid(target);

        const result = await sock.sendMessage(targetJid, {
          document: buffer,
          fileName,
          mimetype,
          caption
        });
        const messageId = result?.key?.id || `wjg-doc-${Date.now()}`;

        sessionState.totalSent++;
        sessionState.history.unshift({
          id: messageId,
          target,
          text: `[PDF: ${fileName}] ${caption.substring(0, 80)}`,
          timestamp: new Date().toISOString()
        });
        if (sessionState.history.length > 50) sessionState.history.pop();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          id: messageId,
          message: `Documento "${fileName}" enviado por ${sessionState.phone}`
        }));
      } catch (err) {
        console.error('[WA-REAL SEND-DOC ERROR]', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/send-image') {
    readJsonBodyWithLimit(req, res, 15 * 1024 * 1024, async (body) => {
      try {
        const payload = JSON.parse(body || '{}');
        const target = payload.to || payload.number || payload.phone;
        const rawBase64 = payload.imageBase64 || payload.base64;
        const caption = payload.caption || '';
        const mimetype = payload.mimetype || 'image/jpeg';

        if (!target || !rawBase64) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Faltan parámetros: to/number e imageBase64 requeridos' }));
          return;
        }

        if (!sessionState.connected || !sock) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'WhatsApp Gateway no está vinculado. Escanea el código QR en la aplicación.'
          }));
          return;
        }

        const cleanBase64 = String(rawBase64).replace(/^data:[^;]+;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        const targetJid = formatToJid(target);

        const result = await sock.sendMessage(targetJid, {
          image: buffer,
          mimetype,
          caption
        });
        const messageId = result?.key?.id || `wjg-img-${Date.now()}`;

        sessionState.totalSent++;
        sessionState.history.unshift({
          id: messageId,
          target,
          text: `[IMG] ${caption.substring(0, 80)}`,
          timestamp: new Date().toISOString()
        });
        if (sessionState.history.length > 50) sessionState.history.pop();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          id: messageId,
          message: `Imagen enviada por ${sessionState.phone}`
        }));
      } catch (err) {
        console.error('[WA-REAL SEND-IMAGE ERROR]', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/send') {
    readJsonBodyWithLimit(req, res, 1 * 1024 * 1024, async (body) => {
      try {
        const payload = JSON.parse(body || '{}');
        const target = payload.number || payload.phone || payload.to;
        const text = payload.message || payload.text;

        if (!target || !text) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Faltan parámetros: number y message requeridos' }));
          return;
        }

        if (!sessionState.connected || !sock) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'WhatsApp Gateway no está vinculado. Escanea el código QR en la aplicación.'
          }));
          return;
        }

        const targetJid = formatToJid(target);
        const result = await sock.sendMessage(targetJid, { text });
        const messageId = result?.key?.id || `wjg-msg-${Date.now()}`;

        sessionState.totalSent++;
        sessionState.history.unshift({
          id: messageId,
          target,
          text: text.substring(0, 100) + '...',
          timestamp: new Date().toISOString()
        });
        if (sessionState.history.length > 50) sessionState.history.pop();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          id: messageId,
          message: `Mensaje despachado exitosamente por la línea oficial ${sessionState.phone}`
        }));
      } catch (err) {
        console.error('[WA-REAL SEND ERROR]', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Ruta no encontrada en WhatsApp Gateway' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 WJGEEKS 3D - WHATSAPP GATEWAY (${STORAGE_MODE}) en puerto ${PORT}`);
  const renderUrl = process.env.RENDER_EXTERNAL_URL || 'https://wjg.onrender.com';
  setInterval(() => {
    try {
      const https = require('https');
      https.get(`${renderUrl}/health`, () => {}).on('error', () => {});
    } catch (_) {}
  }, 8 * 60 * 1000);
});

async function flushAndExit(signal) {
  console.log(`[WA-BAILEYS] Recibida señal ${signal}, volcando sesión pendiente a Supabase...`);
  for (const flusher of activeAuthFlushers) {
    try {
      await flusher({ discardPending: false });
    } catch (err) {
      console.error('[WA-BAILEYS] Error en flush de cierre:', err?.message || err);
    }
  }
  process.exit(0);
}

process.on('SIGINT', () => void flushAndExit('SIGINT'));
process.on('SIGTERM', () => void flushAndExit('SIGTERM'));
