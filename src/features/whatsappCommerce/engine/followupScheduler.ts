import type {
  WaFollowupConfig,
  WaFollowupItem,
  WaRequest,
} from '../types/waCommerce.types';
import { makeWaUuid } from '../services/waCommerceSyncService';

export function buildFollowupSchedule(
  conversationId: string,
  requestId: string,
  followupConfig: WaFollowupConfig,
  now: Date = new Date()
): WaFollowupItem[] {
  const baseMs = now.getTime();
  const r1Ms = Math.max(0.5, Number(followupConfig.reminder_1_hours || 2)) * 3600_000;
  const r2Ms = Math.max(1, Number(followupConfig.reminder_2_hours || 12)) * 3600_000;
  const expMs = Math.max(2, Number(followupConfig.expiry_hours || 36)) * 3600_000;

  return [
    {
      id: makeWaUuid(),
      conversation_id: conversationId,
      request_id: requestId,
      step_type: 'REMINDER_1',
      scheduled_for: new Date(baseMs + r1Ms).toISOString(),
      status: 'PENDING',
    },
    {
      id: makeWaUuid(),
      conversation_id: conversationId,
      request_id: requestId,
      step_type: 'REMINDER_2',
      scheduled_for: new Date(baseMs + Math.max(r2Ms, r1Ms + 3600_000)).toISOString(),
      status: 'PENDING',
    },
    {
      id: makeWaUuid(),
      conversation_id: conversationId,
      request_id: requestId,
      step_type: 'EXPIRY',
      scheduled_for: new Date(baseMs + Math.max(expMs, r2Ms + 3600_000)).toISOString(),
      status: 'PENDING',
    },
  ];
}

export function cancelPendingFollowupsForRequest(
  followups: WaFollowupItem[],
  requestId: string
): WaFollowupItem[] {
  const nowIso = new Date().toISOString();
  return followups.map(f =>
    f.request_id === requestId && f.status === 'PENDING'
      ? { ...f, status: 'CANCELLED', executed_at: nowIso }
      : f
  );
}

export interface EvaluatedFollowupsResult {
  updatedFollowups: WaFollowupItem[];
  expiredRequestIds: string[];
  remindersToSend: Array<{
    followup: WaFollowupItem;
    messageText: string;
  }>;
}

export function interpolateFollowupTemplate(
  template: string,
  vars: { nombre: string; codigo: string }
): string {
  return (template || '')
    .replace(/\{\{\s*nombre\s*\}\}/gi, vars.nombre || 'cliente')
    .replace(/\{\{\s*codigo\s*\}\}/gi, vars.codigo || '');
}

/**
 * Evalúa qué recordatorios o vencimientos ya cumplieron su fecha sin disparar nada
 * para solicitudes ya pagadas, aprobadas o canceladas.
 */
export function evaluateDueFollowups(
  followups: WaFollowupItem[],
  requests: WaRequest[],
  followupConfig: WaFollowupConfig,
  now: Date = new Date()
): EvaluatedFollowupsResult {
  const nowMs = now.getTime();
  const reqMap = new Map(requests.map(r => [r.id, r]));
  const expiredRequestIds: string[] = [];
  const remindersToSend: Array<{ followup: WaFollowupItem; messageText: string }> = [];

  const closedStatuses = new Set(['PAGO_POR_VERIFICAR', 'APROBADA_POS', 'CANCELADA', 'VENCIDA']);

  const updatedFollowups = followups.map(item => {
    if (item.status !== 'PENDING') return item;
    const dueMs = new Date(item.scheduled_for).getTime();
    if (!Number.isFinite(dueMs) || dueMs > nowMs) return item;

    const req = reqMap.get(item.request_id);
    if (!req || closedStatuses.has(req.estado)) {
      return { ...item, status: 'SKIPPED' as const, executed_at: now.toISOString() };
    }

    if (item.step_type === 'EXPIRY') {
      expiredRequestIds.push(req.id);
      return { ...item, status: 'SENT' as const, executed_at: now.toISOString() };
    }

    const template =
      item.step_type === 'REMINDER_1'
        ? followupConfig.reminder_1_template
        : followupConfig.reminder_2_template;
    const messageText = interpolateFollowupTemplate(template, {
      nombre: req.customer_name,
      codigo: req.code,
    });
    const sent: WaFollowupItem = { ...item, status: 'SENT', executed_at: now.toISOString() };
    remindersToSend.push({ followup: sent, messageText });
    return sent;
  });

  return { updatedFollowups, expiredRequestIds, remindersToSend };
}
