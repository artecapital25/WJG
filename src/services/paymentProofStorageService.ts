import { supabase, isSupabaseConfigured } from './supabaseClient';
import { processAndOptimizeImage, dataUrlToBlob } from './imageService';

export const PAYMENT_PROOF_BUCKET = 'comprobantes-pago';
export const PRIVATE_PROOF_PREFIX = 'private://comprobantes-pago/';

const SIGNED_URL_TTL_SECONDS = 3600;
const CACHE_TTL_MS = 50 * 60 * 1000;
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

/**
 * Determina si una referencia de comprobante apunta a una imagen (bóveda privada, DataURL o HTTP/HTTPS)
 * y no a texto plano legado (ej. "Transf. Nequi #123").
 */
export function isImageProofRef(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith(PRIVATE_PROOF_PREFIX) ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

/**
 * Extrae el path relativo dentro del bucket `comprobantes-pago` desde `private://comprobantes-pago/...`
 * o desde una URL de Supabase Storage que apunte al bucket privado.
 */
export function extractPrivateProofPath(ref?: string | null): string | null {
  if (!ref || typeof ref !== 'string') return null;
  const trimmed = ref.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith(PRIVATE_PROOF_PREFIX)) {
    return trimmed.slice(PRIVATE_PROOF_PREFIX.length).replace(/^\/+/, '');
  }

  const marker = `/storage/v1/object/`;
  const idx = trimmed.indexOf(marker);
  if (idx !== -1) {
    const after = trimmed.slice(idx + marker.length);
    const match = after.match(/^(?:sign|public|authenticated)\/comprobantes-pago\/([^?#]+)/i);
    if (match && match[1]) {
      return decodeURIComponent(match[1]);
    }
  }

  return null;
}

function sanitizeTag(tag?: string): string {
  const clean = (tag || 'pago')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return clean || 'pago';
}

/**
 * Optimiza a WebP (1280px, 0.82) y sube la captura al bucket privado `comprobantes-pago`.
 * Devuelve `private://comprobantes-pago/<path>` o DataURL WebP en modo offline.
 */
export async function uploadPaymentProof(input: File | string, contextTag?: string): Promise<string> {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.startsWith(PRIVATE_PROOF_PREFIX) || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
      return trimmed;
    }
  }

  const dataUrl =
    typeof input === 'string' && input.startsWith('data:image/')
      ? await processAndOptimizeImage(input, 1280, 1280, 0.82)
      : await processAndOptimizeImage(input, 1280, 1280, 0.82);

  if (!isSupabaseConfigured || !supabase) {
    return dataUrl;
  }

  const blob = dataUrlToBlob(dataUrl);
  const now = new Date();
  const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const safeTag = sanitizeTag(contextTag);
  const rand = Math.random().toString(36).slice(2, 8);
  const objectPath = `pagos/${ym}/${safeTag}-${Date.now()}-${rand}.webp`;

  const { error } = await supabase.storage
    .from(PAYMENT_PROOF_BUCKET)
    .upload(objectPath, blob, {
      contentType: 'image/webp',
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    console.warn('[paymentProofStorage] Error subiendo a comprobantes-pago, usando fallback local:', error.message);
    return dataUrl;
  }

  return `${PRIVATE_PROOF_PREFIX}${objectPath}`;
}

/**
 * Resuelve una Signed URL temporal (1h, cacheada 50m) para un comprobante privado en Supabase.
 * Para DataURL o HTTP(S) externos retorna la URL directamente. Para texto plano legado retorna null.
 */
export async function resolvePaymentProofSignedUrl(storedRef?: string | null): Promise<string | null> {
  if (!storedRef || typeof storedRef !== 'string') return null;
  const trimmed = storedRef.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  const privatePath = extractPrivateProofPath(trimmed);
  if (!privatePath) {
    if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
      return trimmed;
    }
    return null;
  }

  const cached = signedUrlCache.get(privatePath);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  if (!isSupabaseConfigured || !supabase) {
    return null;
  }

  const { data, error } = await supabase.storage
    .from(PAYMENT_PROOF_BUCKET)
    .createSignedUrl(privatePath, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    console.warn('[paymentProofStorage] No se pudo firmar URL del comprobante:', error?.message);
    return null;
  }

  signedUrlCache.set(privatePath, {
    url: data.signedUrl,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return data.signedUrl;
}

/**
 * Elimina un archivo borrador del bucket privado únicamente si el usuario canceló antes de guardar.
 */
export async function deleteUnusedDraftProof(storedRef?: string | null): Promise<void> {
  const privatePath = extractPrivateProofPath(storedRef);
  if (!privatePath || !isSupabaseConfigured || !supabase) return;

  try {
    signedUrlCache.delete(privatePath);
    await supabase.storage.from(PAYMENT_PROOF_BUCKET).remove([privatePath]);
  } catch (err) {
    console.warn('[paymentProofStorage] No se pudo eliminar borrador:', err);
  }
}

export function clearPaymentProofUrlCache(): void {
  signedUrlCache.clear();
}
