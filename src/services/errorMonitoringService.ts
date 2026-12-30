import { supabase, isSupabaseConfigured } from './supabaseClient';

export type FrontendErrorSeverity = 'fatal' | 'error' | 'warning';

export type FrontendErrorSource =
  | 'error_boundary'
  | 'window_error'
  | 'unhandled_rejection'
  | 'cloud_sync'
  | 'pos'
  | 'manual_test';

export interface FrontendErrorRecord {
  id: string;
  fingerprint: string;
  severity: FrontendErrorSeverity;
  source: FrontendErrorSource;
  module: string;
  user_role: string | null;
  message: string;
  stack: string | null;
  component_stack: string | null;
  app_version: string | null;
  route_path: string | null;
  resolved: boolean;
  resolved_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CaptureFrontendErrorInput {
  source: FrontendErrorSource;
  severity?: FrontendErrorSeverity;
  module?: string;
  role?: string;
  error?: unknown;
  message?: string;
  stack?: string;
  componentStack?: string;
  metadata?: Record<string, unknown>;
}

const APP_VERSION = '1.1.0-beta.1';
const DEDUPE_WINDOW_MS = 60_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_EVENTS = 10;
const MAX_LOCAL_BUFFER = 25;

const SENSITIVE_KEY_PATTERN = /(email|correo|telefono|phone|celular|nit|cc|cedula|documento|pin|password|clave|token|authorization|auth|secret|cookie|nombre_cliente|cliente_nombre)/i;

let monitoringContext: { module: string; role: string } = {
  module: 'general',
  role: 'unknown'
};

const recentFingerprints = new Map<string, number>();
let windowTimestamps: number[] = [];
let localBuffer: FrontendErrorRecord[] = [];
let globalListenersCleanup: (() => void) | null = null;

function extractSafeRoutePath(): string {
  if (typeof window === 'undefined' || !window.location) return '/';
  const pathname = window.location.pathname || '/';
  return sanitizePii(pathname, 200);
}

/**
 * Redacta información personal identificable (correos, teléfonos, cédulas/NITs,
 * tokens JWT/Bearer y parámetros query sensibles) preservando el contexto técnico.
 */
export function sanitizePii(value?: string | null, maxLength: number = 500): string {
  if (value === null || value === undefined) return '';
  let text = String(value);

  // Tokens Bearer / JWT
  text = text.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [token]');
  text = text.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g, '[token]');

  // Parámetros query sensibles o genéricos
  text = text.replace(/\?[^\s"'<>#]+/g, '[query]');

  // Correos electrónicos
  text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]');

  // Teléfonos internacionales o colombianos (ej. +57 320 2796115, 320-481-4702, 3204814702)
  text = text.replace(/(?:\+?57[\s.-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone]');
  text = text.replace(/\+\d{1,3}[\s.-]?\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g, '[phone]');

  // Cédulas, NITs u otros identificadores numéricos largos (7+ dígitos, con o sin puntos/guiones)
  text = text.replace(/\b\d{1,3}(?:\.\d{3}){2,}(?:-\d)?\b/g, '[id]');
  text = text.replace(/\b\d{7,}(?:-\d)?\b/g, '[id]');

  text = text.trim();
  if (text.length > maxLength) {
    return `${text.slice(0, Math.max(0, maxLength - 3))}...`;
  }
  return text;
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return sanitizePii(value, 240);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (depth >= 2) return '[truncated]';
  if (Array.isArray(value)) {
    return value.slice(0, 10).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 20);
    for (const [k, v] of entries) {
      if (SENSITIVE_KEY_PATTERN.test(k)) continue;
      clean[k] = sanitizeValue(v, depth + 1);
    }
    return clean;
  }
  return String(value).slice(0, 120);
}

/**
 * Elimina claves sensibles y sanitiza strings en metadata antes de enviar a Supabase.
 */
export function sanitizeMetadata(meta?: Record<string, unknown>): Record<string, unknown> {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return {};
  const result = sanitizeValue(meta, 0);
  return (result && typeof result === 'object' && !Array.isArray(result))
    ? (result as Record<string, unknown>)
    : {};
}

export function buildErrorFingerprint(source: string, moduleName: string, message: string): string {
  const normalized = sanitizePii(message, 160)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const raw = `${source}|${moduleName}|${normalized}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${source}-${moduleName}-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function setErrorMonitoringContext(ctx: { module?: string; role?: string }): void {
  if (typeof ctx.module === 'string' && ctx.module.trim()) {
    monitoringContext.module = sanitizePii(ctx.module, 64);
  }
  if (typeof ctx.role === 'string' && ctx.role.trim()) {
    monitoringContext.role = sanitizePii(ctx.role, 64);
  }
}

export function getErrorMonitoringContext(): { module: string; role: string } {
  return { ...monitoringContext };
}

export function getLocalBufferedErrors(): FrontendErrorRecord[] {
  return [...localBuffer];
}

export function resetErrorMonitoringStateForTests(): void {
  recentFingerprints.clear();
  windowTimestamps = [];
  localBuffer = [];
  monitoringContext = { module: 'general', role: 'unknown' };
  if (globalListenersCleanup) {
    globalListenersCleanup();
    globalListenersCleanup = null;
  }
}

function normalizeErrorPayload(error: unknown, fallbackMessage?: string): { message: string; stack: string | null } {
  if (error instanceof Error) {
    return {
      message: sanitizePii(fallbackMessage || error.message || error.name || 'Error desconocido', 500),
      stack: error.stack ? sanitizePii(error.stack, 1800) : null
    };
  }
  if (typeof error === 'string') {
    return {
      message: sanitizePii(fallbackMessage || error, 500),
      stack: null
    };
  }
  if (error && typeof error === 'object') {
    const maybeMsg = (error as { message?: unknown }).message;
    const maybeStack = (error as { stack?: unknown }).stack;
    return {
      message: sanitizePii(
        fallbackMessage || (typeof maybeMsg === 'string' ? maybeMsg : JSON.stringify(error)),
        500
      ),
      stack: typeof maybeStack === 'string' ? sanitizePii(maybeStack, 1800) : null
    };
  }
  return {
    message: sanitizePii(fallbackMessage || 'Error no especificado en frontend', 500),
    stack: null
  };
}

export async function captureFrontendError(
  input: CaptureFrontendErrorInput
): Promise<{ sent: boolean; skippedReason?: string; event?: FrontendErrorRecord }> {
  const now = Date.now();
  const isManualTest = input.source === 'manual_test';
  const moduleName = sanitizePii(input.module || monitoringContext.module || 'general', 64) || 'general';
  const role = sanitizePii(input.role || monitoringContext.role || 'unknown', 64) || 'unknown';
  const severity: FrontendErrorSeverity = input.severity || (input.source === 'error_boundary' ? 'fatal' : 'error');
  const { message, stack } = normalizeErrorPayload(input.error, input.message);
  const componentStack = input.componentStack ? sanitizePii(input.componentStack, 1800) : null;
  const fingerprint = buildErrorFingerprint(input.source, moduleName, message);

  if (!isManualTest) {
    // Limpiar entradas antiguas de deduplicación
    for (const [fp, ts] of recentFingerprints.entries()) {
      if (now - ts > DEDUPE_WINDOW_MS) {
        recentFingerprints.delete(fp);
      }
    }
    const lastSeen = recentFingerprints.get(fingerprint);
    if (lastSeen && now - lastSeen < DEDUPE_WINDOW_MS) {
      return { sent: false, skippedReason: 'deduplicated' };
    }

    // Rate limiting por ventana deslizante de 60 segundos
    windowTimestamps = windowTimestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (windowTimestamps.length >= RATE_LIMIT_MAX_EVENTS) {
      return { sent: false, skippedReason: 'rate_limited' };
    }

    recentFingerprints.set(fingerprint, now);
    windowTimestamps.push(now);
  }

  const insertPayload = {
    fingerprint,
    severity,
    source: input.source,
    module: moduleName,
    user_role: role,
    message,
    stack: input.stack ? sanitizePii(input.stack, 1800) : stack,
    component_stack: componentStack,
    app_version: APP_VERSION,
    route_path: extractSafeRoutePath(),
    metadata: sanitizeMetadata(input.metadata)
  };

  const event: FrontendErrorRecord = {
    id: `local-${now}-${Math.random().toString(36).slice(2, 7)}`,
    ...insertPayload,
    resolved: false,
    resolved_at: null,
    created_at: new Date(now).toISOString()
  };

  localBuffer = [event, ...localBuffer].slice(0, MAX_LOCAL_BUFFER);

  if (!isSupabaseConfigured || !supabase) {
    return { sent: false, skippedReason: 'supabase_unconfigured', event };
  }

  try {
    const { error } = await supabase.from('frontend_error_logs').insert(insertPayload);
    if (error) {
      return { sent: false, skippedReason: error.message || 'insert_failed', event };
    }
    return { sent: true, event };
  } catch {
    return { sent: false, skippedReason: 'network_error', event };
  }
}

/**
 * Registra listeners globales idempotentes para errores no capturados y promesas rechazadas.
 */
export function initGlobalErrorMonitoring(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  if (globalListenersCleanup) {
    return globalListenersCleanup;
  }

  const handleWindowError = (ev: ErrorEvent) => {
    void captureFrontendError({
      source: 'window_error',
      severity: 'error',
      error: ev.error || ev.message || 'Error global de ventana',
      metadata: {
        filename: ev.filename ? sanitizePii(ev.filename, 160) : undefined,
        lineno: ev.lineno,
        colno: ev.colno
      }
    });
  };

  const handleUnhandledRejection = (ev: PromiseRejectionEvent) => {
    void captureFrontendError({
      source: 'unhandled_rejection',
      severity: 'error',
      error: ev.reason || 'Promesa rechazada sin manejador'
    });
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  globalListenersCleanup = () => {
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    globalListenersCleanup = null;
  };

  return globalListenersCleanup;
}

export async function fetchRecentFrontendErrors(limit: number = 30): Promise<FrontendErrorRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    return getLocalBufferedErrors().slice(0, limit);
  }
  try {
    const { data, error } = await supabase
      .from('frontend_error_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error || !Array.isArray(data)) {
      return getLocalBufferedErrors().slice(0, limit);
    }
    return data as FrontendErrorRecord[];
  } catch {
    return getLocalBufferedErrors().slice(0, limit);
  }
}

export async function resolveFrontendError(id: string): Promise<boolean> {
  if (!id || id.startsWith('local-')) {
    localBuffer = localBuffer.map((ev) =>
      ev.id === id ? { ...ev, resolved: true, resolved_at: new Date().toISOString() } : ev
    );
    return true;
  }
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase
      .from('frontend_error_logs')
      .update({ resolved: true, resolved_at: new Date().toISOString() })
      .eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteFrontendError(id: string): Promise<boolean> {
  if (!id) return false;
  if (id.startsWith('local-')) {
    localBuffer = localBuffer.filter((ev) => ev.id !== id);
    return true;
  }
  if (!isSupabaseConfigured || !supabase) {
    localBuffer = localBuffer.filter((ev) => ev.id !== id);
    return true;
  }
  try {
    const { error } = await supabase.from('frontend_error_logs').delete().eq('id', id);
    if (!error) {
      localBuffer = localBuffer.filter((ev) => ev.id !== id);
    }
    return !error;
  } catch {
    return false;
  }
}

export async function resolveAllFrontendErrors(): Promise<boolean> {
  const nowIso = new Date().toISOString();
  localBuffer = localBuffer.map((ev) => (ev.resolved ? ev : { ...ev, resolved: true, resolved_at: nowIso }));
  if (!isSupabaseConfigured || !supabase) return true;
  try {
    const { error } = await supabase
      .from('frontend_error_logs')
      .update({ resolved: true, resolved_at: nowIso })
      .eq('resolved', false);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteResolvedFrontendErrors(): Promise<boolean> {
  localBuffer = localBuffer.filter((ev) => !ev.resolved);
  if (!isSupabaseConfigured || !supabase) return true;
  try {
    const { error } = await supabase
      .from('frontend_error_logs')
      .delete()
      .eq('resolved', true);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteAllFrontendErrors(): Promise<boolean> {
  localBuffer = [];
  if (!isSupabaseConfigured || !supabase) return true;
  try {
    const { error } = await supabase
      .from('frontend_error_logs')
      .delete()
      .not('id', 'is', null);
    return !error;
  } catch {
    return false;
  }
}
