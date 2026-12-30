import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearAllDismissedAlertKeys,
  dismissOperationalAlertKey,
  dismissOperationalAlertKeys,
  filterActiveAlertCandidates,
  getDismissedAlertKeys,
  restoreDismissedAlertKey
} from '../alertResolutionService';
import {
  captureFrontendError,
  deleteAllFrontendErrors,
  deleteFrontendError,
  deleteResolvedFrontendErrors,
  getLocalBufferedErrors,
  resetErrorMonitoringStateForTests,
  resolveAllFrontendErrors,
  resolveFrontendError
} from '../errorMonitoringService';
import type { OperationalAlertCandidate } from '../../types';

const makeCandidate = (alertKey: string): OperationalAlertCandidate => ({
  alertKey,
  modulo: 'ventas',
  tipoEvento: 'vencimiento_cotizacion',
  entidadTipo: 'cotizacion',
  entidadId: alertKey,
  titulo: `Alerta ${alertKey}`,
  descripcion: 'Detalle de prueba',
  fechaReferencia: '2026-12-30',
  horaAm: '09:00',
  responsable: 'Todos',
  severidad: 'warning',
  etiquetaEstado: '2d',
  recordatoriosMin: [1440, 30]
});

describe('alertResolutionService & limpieza de frontend_error_logs', () => {
  beforeEach(() => {
    clearAllDismissedAlertKeys();
    resetErrorMonitoringStateForTests();
  });

  it('descarta, filtra, restaura y limpia alertas operativas', () => {
    const cands = [makeCandidate('a1'), makeCandidate('a2'), makeCandidate('a3')];

    dismissOperationalAlertKey('a1', 'Germán');
    expect(getDismissedAlertKeys().has('a1')).toBe(true);

    let filtered = filterActiveAlertCandidates(cands, getDismissedAlertKeys());
    expect(filtered.active.map(c => c.alertKey)).toEqual(['a2', 'a3']);
    expect(filtered.dismissed.map(c => c.alertKey)).toEqual(['a1']);

    dismissOperationalAlertKeys(['a2', 'a3'], 'Wendy');
    filtered = filterActiveAlertCandidates(cands, getDismissedAlertKeys());
    expect(filtered.active).toHaveLength(0);
    expect(filtered.dismissed).toHaveLength(3);

    restoreDismissedAlertKey('a2');
    filtered = filterActiveAlertCandidates(cands, getDismissedAlertKeys());
    expect(filtered.active.map(c => c.alertKey)).toEqual(['a2']);

    clearAllDismissedAlertKeys();
    expect(getDismissedAlertKeys().size).toBe(0);
  });

  it('permite resolver todas, borrar resueltas, borrar individual y vaciar el buffer local de errores', async () => {
    await captureFrontendError({ source: 'manual_test', severity: 'warning', message: 'Error 1' });
    await captureFrontendError({ source: 'manual_test', severity: 'error', message: 'Error 2' });
    await captureFrontendError({ source: 'manual_test', severity: 'fatal', message: 'Error 3' });

    const initial = getLocalBufferedErrors();
    expect(initial).toHaveLength(3);

    await resolveFrontendError(initial[0].id);
    await deleteResolvedFrontendErrors();
    expect(getLocalBufferedErrors()).toHaveLength(2);

    const remaining = getLocalBufferedErrors();
    await deleteFrontendError(remaining[0].id);
    expect(getLocalBufferedErrors()).toHaveLength(1);

    await resolveAllFrontendErrors();
    expect(getLocalBufferedErrors().every(e => e.resolved)).toBe(true);

    await deleteAllFrontendErrors();
    expect(getLocalBufferedErrors()).toHaveLength(0);
  });
});
