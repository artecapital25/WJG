import { describe, it, expect, beforeEach, vi } from 'vitest';

const insertMock = vi.fn();
const selectMock = vi.fn();
const updateEqMock = vi.fn();

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: () => ({
      insert: (payload: unknown) => insertMock(payload),
      select: () => ({
        order: () => ({
          limit: () => selectMock()
        })
      }),
      update: () => ({
        eq: () => updateEqMock()
      })
    })
  }
}));

import {
  sanitizePii,
  sanitizeMetadata,
  buildErrorFingerprint,
  setErrorMonitoringContext,
  getErrorMonitoringContext,
  captureFrontendError,
  getLocalBufferedErrors,
  resetErrorMonitoringStateForTests
} from '../errorMonitoringService';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';

describe('errorMonitoringService (AGES-001)', () => {
  beforeEach(() => {
    resetErrorMonitoringStateForTests();
    insertMock.mockReset();
    selectMock.mockReset();
    updateEqMock.mockReset();
    insertMock.mockResolvedValue({ error: null });
    selectMock.mockResolvedValue({ data: [], error: null });
    updateEqMock.mockResolvedValue({ error: null });
  });

  it('sanitizePii redacta correos, teléfonos, cédulas/NITs, tokens JWT/Bearer y query params', () => {
    const raw =
      'Fallo para cliente@ejemplo.com tel +57 320 2796115 o 3204814702 CC 1.033.796.709 NIT 9012345678 Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdef123456 https://app.test/tracking?token=secret123';
    const clean = sanitizePii(raw, 600);

    expect(clean).not.toContain('cliente@ejemplo.com');
    expect(clean).not.toContain('320 2796115');
    expect(clean).not.toContain('3204814702');
    expect(clean).not.toContain('1.033.796.709');
    expect(clean).not.toContain('9012345678');
    expect(clean).not.toContain('secret123');
    expect(clean).not.toContain('eyJhbGci');
    expect(clean).toContain('[email]');
    expect(clean).toContain('[phone]');
    expect(clean).toContain('[id]');
    expect(clean).toContain('[token]');
    expect(clean).toContain('[query]');
    expect(clean).toContain('Fallo para');
  });

  it('sanitizeMetadata elimina claves sensibles y redacta strings anidados', () => {
    const clean = sanitizeMetadata({
      taskType: 'orden',
      email: 'privado@correo.com',
      telefono: '3204814702',
      pin: '1234',
      token: 'abc',
      nested: {
        detail: 'Error en contacto@dominio.co',
        correo: 'otro@dominio.co',
        retries: 3
      }
    });

    expect(clean.taskType).toBe('orden');
    expect(clean.email).toBeUndefined();
    expect(clean.telefono).toBeUndefined();
    expect(clean.pin).toBeUndefined();
    expect(clean.token).toBeUndefined();
    expect((clean.nested as Record<string, unknown>).correo).toBeUndefined();
    expect((clean.nested as Record<string, unknown>).retries).toBe(3);
    expect((clean.nested as Record<string, unknown>).detail).toBe('Error en [email]');
  });

  it('deduplica errores idénticos en 60s y aplica rate-limit de máx 10 eventos/min', async () => {
    const fp1 = buildErrorFingerprint('cloud_sync', 'orden', 'Timeout conectando');
    const fp2 = buildErrorFingerprint('cloud_sync', 'orden', 'Timeout conectando');
    expect(fp1).toBe(fp2);

    const first = await captureFrontendError({
      source: 'cloud_sync',
      module: 'orden',
      role: 'ADMIN_COBRANZAS',
      message: 'Timeout conectando'
    });
    const dup = await captureFrontendError({
      source: 'cloud_sync',
      module: 'orden',
      role: 'ADMIN_COBRANZAS',
      message: 'Timeout conectando'
    });

    expect(first.sent).toBe(true);
    expect(dup.sent).toBe(false);
    expect(dup.skippedReason).toBe('deduplicated');

    // Ya hay 1 evento en la ventana; enviamos 9 distintos más para alcanzar 10
    for (let i = 0; i < 9; i++) {
      const r = await captureFrontendError({
        source: 'window_error',
        module: 'taller',
        message: `Error único #${i}`
      });
      expect(r.sent).toBe(true);
    }

    const eleventh = await captureFrontendError({
      source: 'window_error',
      module: 'taller',
      message: 'Error número once'
    });
    expect(eleventh.sent).toBe(false);
    expect(eleventh.skippedReason).toBe('rate_limited');
    expect(insertMock).toHaveBeenCalledTimes(10);
  });

  it('construye payload sanitizado para frontend_error_logs y nunca lanza ante fallo de red', async () => {
    setErrorMonitoringContext({ module: 'pos', role: 'PINTURA_ACABADOS' });
    expect(getErrorMonitoringContext()).toEqual({ module: 'pos', role: 'PINTURA_ACABADOS' });

    insertMock.mockRejectedValueOnce(new Error('Network down'));

    const res = await captureFrontendError({
      source: 'pos',
      severity: 'error',
      error: new Error('Error guardando venta de cliente@mail.com tel 3101234567'),
      metadata: {
        email: 'cliente@mail.com',
        taskType: 'venta_express',
        discarded: true
      }
    });

    expect(res.sent).toBe(false);
    expect(res.skippedReason).toBe('network_error');
    expect(insertMock).toHaveBeenCalledTimes(1);

    const payload = insertMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.module).toBe('pos');
    expect(payload.user_role).toBe('PINTURA_ACABADOS');
    expect(payload.source).toBe('pos');
    expect(payload.severity).toBe('error');
    expect(String(payload.message)).not.toContain('cliente@mail.com');
    expect(String(payload.message)).not.toContain('3101234567');
    expect((payload.metadata as Record<string, unknown>).email).toBeUndefined();
    expect((payload.metadata as Record<string, unknown>).taskType).toBe('venta_express');
    expect(getLocalBufferedErrors().length).toBe(1);
  });

  it('ErrorBoundary.componentDidCatch captura error fatal con moduleName y userRole sin PII', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const boundary = new ErrorBoundary({
      children: null,
      moduleName: 'taller',
      userRole: 'ADMIN_COBRANZAS'
    });
    boundary.setState = vi.fn();

    boundary.componentDidCatch(
      new Error('Crash en render para usuario@dominio.com'),
      { componentStack: '\n    at TallerView\n    at App' }
    );

    await Promise.resolve();
    consoleSpy.mockRestore();

    expect(insertMock).toHaveBeenCalledTimes(1);
    const payload = insertMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.source).toBe('error_boundary');
    expect(payload.severity).toBe('fatal');
    expect(payload.module).toBe('taller');
    expect(payload.user_role).toBe('ADMIN_COBRANZAS');
    expect(String(payload.message)).toBe('Crash en render para [email]');
    expect(String(payload.component_stack)).toContain('TallerView');
  });
});
