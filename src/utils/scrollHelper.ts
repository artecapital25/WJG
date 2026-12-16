export const SCROLL_TO_TOP_EVENT = 'wjg:scroll-to-top';

export function scrollToPageTop(options?: { behavior?: ScrollBehavior; defer?: boolean }): void {
  if (typeof window === 'undefined') return;
  const behavior: ScrollBehavior = options?.behavior ?? 'smooth';
  const defer = Boolean(options?.defer);

  const run = () => {
    try {
      window.scrollTo({ top: 0, behavior });
    } catch {
      window.scrollTo(0, 0);
    }

    if (typeof document !== 'undefined') {
      if (behavior === 'auto') {
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      }
      const mainEl = document.querySelector<HTMLElement>('.main-content');
      if (mainEl && mainEl.scrollTop > 0) {
        if (typeof mainEl.scrollTo === 'function') {
          mainEl.scrollTo({ top: 0, behavior });
        } else {
          mainEl.scrollTop = 0;
        }
      }
    }
  };

  if (defer && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => run());
  } else {
    run();
  }
}

export function requestScrollToPageTop(behavior: ScrollBehavior = 'smooth'): void {
  scrollToPageTop({ behavior, defer: true });
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SCROLL_TO_TOP_EVENT, { detail: { behavior } }));
  }
}

export function shouldShowScrollTopButton(scrollY: number, threshold: number = 240): boolean {
  return Number.isFinite(scrollY) && scrollY >= threshold;
}

export interface PosDraftCheckInput {
  items: Array<{
    nombre_producto?: string;
    foto_url?: string;
    producto_stock_id?: string;
    tarifa_id?: string;
  }>;
  clienteNombre?: string;
  clienteTelefono?: string;
  clienteNitCc?: string;
  clienteCorreo?: string;
  tematicaOcasion?: string;
  notas?: string;
  referenciaPago?: string;
  comprobanteUrl?: string | null;
  cuponCodigo?: string;
}

export function hasPosDraftContent(input: PosDraftCheckInput): boolean {
  const items = Array.isArray(input.items) ? input.items : [];
  if (items.length > 1) return true;

  const hasItemData = items.some(
    it =>
      Boolean(it?.nombre_producto?.trim()) ||
      Boolean(it?.foto_url?.trim()) ||
      Boolean(it?.producto_stock_id?.trim()) ||
      Boolean(it?.tarifa_id?.trim())
  );
  if (hasItemData) return true;

  const textFields = [
    input.clienteNombre,
    input.clienteTelefono,
    input.clienteNitCc,
    input.clienteCorreo,
    input.tematicaOcasion,
    input.notas,
    input.referenciaPago,
    input.cuponCodigo,
  ];
  if (textFields.some(val => Boolean(val?.trim()))) return true;

  return Boolean(input.comprobanteUrl);
}
