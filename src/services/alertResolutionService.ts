import type { OperationalAlertCandidate } from '../types';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { WhatsAppGatewayService } from './whatsappGatewayService';

export const DISMISSED_ALERTS_STORAGE_KEY = 'wjg_dismissed_operational_alerts';
export const DISMISSED_ALERTS_EVENT = 'wjg:alerts-dismissed-updated';

interface DismissedAlertEntry {
  key: string;
  dismissed_at: string;
  actor?: string;
}

export interface GatewayHealthLogRecord {
  id: string;
  checked_at: string;
  gateway_url: string;
  status: 'ok' | 'degraded' | 'down' | 'ping_dispatched';
  http_status: number | null;
  latency_ms: number | null;
  connected: boolean | null;
  error_message: string | null;
  source: 'pg_cron' | 'manual_ui' | 'edge_check';
  resolved: boolean;
  resolved_at: string | null;
}

let memoryDismissedMap: Record<string, DismissedAlertEntry> = {};

function readDismissedMap(): Record<string, DismissedAlertEntry> {
  if (typeof window === 'undefined') return { ...memoryDismissedMap };
  try {
    const raw = localStorage.getItem(DISMISSED_ALERTS_STORAGE_KEY);
    if (!raw) return { ...memoryDismissedMap };
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const map: Record<string, DismissedAlertEntry> = {};
      for (const k of parsed) {
        if (typeof k === 'string' && k) {
          map[k] = { key: k, dismissed_at: new Date().toISOString() };
        }
      }
      memoryDismissedMap = { ...map };
      return map;
    }
    const result = parsed && typeof parsed === 'object' ? parsed : {};
    memoryDismissedMap = { ...result };
    return result;
  } catch {
    return { ...memoryDismissedMap };
  }
}

function writeDismissedMap(map: Record<string, DismissedAlertEntry>): Set<string> {
  memoryDismissedMap = { ...map };
  const keys = Object.keys(map);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DISMISSED_ALERTS_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent(DISMISSED_ALERTS_EVENT, { detail: { keys } }));
  }
  return new Set(keys);
}

export function getDismissedAlertKeys(): Set<string> {
  return new Set(Object.keys(readDismissedMap()));
}

export function dismissOperationalAlertKey(alertKey: string, actor?: string): Set<string> {
  if (!alertKey) return getDismissedAlertKeys();
  const map = readDismissedMap();
  map[alertKey] = {
    key: alertKey,
    dismissed_at: new Date().toISOString(),
    actor: actor || 'Equipo'
  };
  return writeDismissedMap(map);
}

export function dismissOperationalAlertKeys(alertKeys: string[], actor?: string): Set<string> {
  const map = readDismissedMap();
  const nowIso = new Date().toISOString();
  for (const key of alertKeys) {
    if (!key) continue;
    map[key] = { key, dismissed_at: nowIso, actor: actor || 'Equipo' };
  }
  return writeDismissedMap(map);
}

export function restoreDismissedAlertKey(alertKey: string): Set<string> {
  const map = readDismissedMap();
  delete map[alertKey];
  return writeDismissedMap(map);
}

export function clearAllDismissedAlertKeys(): void {
  writeDismissedMap({});
}

export function filterActiveAlertCandidates(
  candidates: OperationalAlertCandidate[],
  dismissedKeys: Set<string>
): { active: OperationalAlertCandidate[]; dismissed: OperationalAlertCandidate[] } {
  const active: OperationalAlertCandidate[] = [];
  const dismissed: OperationalAlertCandidate[] = [];
  for (const cand of candidates) {
    if (dismissedKeys.has(cand.alertKey)) {
      dismissed.push(cand);
    } else {
      active.push(cand);
    }
  }
  return { active, dismissed };
}

export async function fetchGatewayHealthLogs(limit: number = 15): Promise<GatewayHealthLogRecord[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  try {
    const { data, error } = await supabase
      .from('whatsapp_gateway_health_logs')
      .select('*')
      .order('checked_at', { ascending: false })
      .limit(limit);
    if (error || !Array.isArray(data)) return [];
    return data as GatewayHealthLogRecord[];
  } catch {
    return [];
  }
}

export async function probeAndLogGatewayHealth(gatewayUrl?: string): Promise<{
  ok: boolean;
  latencyMs: number;
  connected?: boolean;
  error?: string;
}> {
  const targetUrl = `${(gatewayUrl || WhatsAppGatewayService.getConfig().gatewayUrl || 'https://wjg.onrender.com').replace(/\/+$/, '')}/health`;
  const startedAt = Date.now();
  let ok = false;
  let connected: boolean | undefined;
  let errorMsg: string | undefined;

  try {
    const res = await WhatsAppGatewayService.checkStatus();
    const latencyMs = Date.now() - startedAt;
    ok = res.status !== 'error';
    connected = Boolean(res.connected);
    errorMsg = res.status === 'error' ? (res.message || 'Error en gateway') : undefined;

    if (isSupabaseConfigured && supabase) {
      await supabase.from('whatsapp_gateway_health_logs').insert({
        gateway_url: targetUrl,
        status: ok ? (connected ? 'ok' : 'degraded') : 'down',
        http_status: ok ? 200 : null,
        latency_ms: latencyMs,
        connected: connected ?? null,
        error_message: errorMsg || null,
        source: 'manual_ui'
      });
    }

    return { ok, latencyMs, connected, error: errorMsg };
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    errorMsg = err?.message || 'Error consultando /health';
    if (isSupabaseConfigured && supabase) {
      await supabase.from('whatsapp_gateway_health_logs').insert({
        gateway_url: targetUrl,
        status: 'down',
        http_status: null,
        latency_ms: latencyMs,
        connected: false,
        error_message: errorMsg,
        source: 'manual_ui'
      });
    }
    return { ok: false, latencyMs, connected: false, error: errorMsg };
  }
}

export async function clearGatewayHealthLogs(): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase
      .from('whatsapp_gateway_health_logs')
      .delete()
      .not('id', 'is', null);
    return !error;
  } catch {
    return false;
  }
}
