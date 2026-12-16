import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SCROLL_TO_TOP_EVENT,
  hasPosDraftContent,
  requestScrollToPageTop,
  scrollToPageTop,
  shouldShowScrollTopButton,
} from '../scrollHelper';

describe('scrollHelper y protección de borrador POS Express', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('shouldShowScrollTopButton', () => {
    it('oculta el botón flotante por debajo del umbral y lo muestra desde >= 240px', () => {
      expect(shouldShowScrollTopButton(0)).toBe(false);
      expect(shouldShowScrollTopButton(239)).toBe(false);
      expect(shouldShowScrollTopButton(240)).toBe(true);
      expect(shouldShowScrollTopButton(920)).toBe(true);
      expect(shouldShowScrollTopButton(Number.NaN)).toBe(false);
      expect(shouldShowScrollTopButton(120, 100)).toBe(true);
    });
  });

  describe('scrollToPageTop y requestScrollToPageTop', () => {
    it('es seguro en entorno Node sin window ni document', () => {
      expect(() => scrollToPageTop()).not.toThrow();
      expect(() => requestScrollToPageTop('smooth')).not.toThrow();
    });

    it('invoca window.scrollTo(top: 0) y despacha evento global cuando window existe', () => {
      const scrollToSpy = vi.fn();
      const dispatchEventSpy = vi.fn();
      const mainScrollSpy = vi.fn();

      class MockCustomEvent {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      }

      vi.stubGlobal('window', {
        scrollTo: scrollToSpy,
        dispatchEvent: dispatchEventSpy,
      });
      vi.stubGlobal('document', {
        documentElement: { scrollTop: 320 },
        body: { scrollTop: 150 },
        querySelector: vi.fn(() => ({
          scrollTop: 180,
          scrollTo: mainScrollSpy,
        })),
      });
      vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
        cb();
        return 1;
      });
      vi.stubGlobal('CustomEvent', MockCustomEvent);

      requestScrollToPageTop('smooth');

      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
      expect(mainScrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
      expect(dispatchEventSpy).toHaveBeenCalledTimes(1);
      const evt = dispatchEventSpy.mock.calls[0][0] as { type: string; detail: { behavior: string } };
      expect(evt.type).toBe(SCROLL_TO_TOP_EVENT);
      expect(evt.detail).toEqual({ behavior: 'smooth' });

      scrollToPageTop({ behavior: 'auto', defer: false });
      expect((globalThis.document.documentElement as { scrollTop: number }).scrollTop).toBe(0);
    });
  });

  describe('hasPosDraftContent', () => {
    it('retorna false cuando el formulario de Nueva Venta POS está vacío en estado inicial', () => {
      expect(
        hasPosDraftContent({
          items: [{ nombre_producto: '', foto_url: '' }],
          clienteNombre: '',
          clienteTelefono: '',
          clienteNitCc: '',
          clienteCorreo: '',
          tematicaOcasion: '',
          notas: '',
          referenciaPago: '',
          comprobanteUrl: null,
          cuponCodigo: '',
        })
      ).toBe(false);
    });

    it('detecta borrador activo ante nombre de cliente, teléfono, producto, foto, múltiples ítems, soporte o cupón', () => {
      expect(
        hasPosDraftContent({
          items: [{ nombre_producto: '   ' }],
          clienteNombre: 'Ana',
        })
      ).toBe(true);

      expect(
        hasPosDraftContent({
          items: [{ nombre_producto: 'Goku SSJ' }],
        })
      ).toBe(true);

      expect(
        hasPosDraftContent({
          items: [{ foto_url: 'https://example.com/foto.webp' }],
        })
      ).toBe(true);

      expect(
        hasPosDraftContent({
          items: [{ nombre_producto: '' }, { nombre_producto: '' }],
        })
      ).toBe(true);

      expect(
        hasPosDraftContent({
          items: [{ nombre_producto: '' }],
          referenciaPago: 'NEQUI-4455',
        })
      ).toBe(true);

      expect(
        hasPosDraftContent({
          items: [{ nombre_producto: '' }],
          comprobanteUrl: 'private://comprobantes-pago/pagos/2026-12/test.webp',
        })
      ).toBe(true);

      expect(
        hasPosDraftContent({
          items: [{ nombre_producto: '' }],
          cuponCodigo: 'WJG10',
        })
      ).toBe(true);
    });
  });
});
