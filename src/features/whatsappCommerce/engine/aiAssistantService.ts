import type {
  WaAiConfig,
  WaReceiptAiExtraction,
} from '../types/waCommerce.types';

export interface AiIntentExtraction {
  intent: 'catalog' | 'custom_3d' | 'order_status' | 'human' | 'payment_receipt' | 'unknown';
  usedAi: boolean;
  slots: {
    altura_cm?: number;
    tecnologia?: 'SLA_RESINA' | 'FDM_FILAMENTO';
    acabado?: 'CRUDO' | 'PINTADO';
    cantidad?: number;
    query?: string;
    order_code?: string;
  };
}

/**
 * Extractor determinista (0 tokens) para entender lenguaje natural común en español
 * antes de gastar cualquier token de Gemini Free Tier.
 */
export function extractIntentHeuristic(text: string): AiIntentExtraction {
  const clean = (text || '').trim().toLowerCase();
  const slots: AiIntentExtraction['slots'] = {};

  const cmMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:cm|cent[ií]metros?)/i);
  if (cmMatch) {
    slots.altura_cm = Math.max(2, Math.min(80, Number(cmMatch[1].replace(',', '.'))));
  }

  const qtyMatch = clean.match(/(\d+)\s*(?:unid(?:ad|ades)?|piezas?|figuras?|und)/i);
  if (qtyMatch) {
    slots.cantidad = Math.max(1, Number(qtyMatch[1]));
  }

  if (/filamento|pla|petg|fdm/i.test(clean)) {
    slots.tecnologia = 'FDM_FILAMENTO';
  } else if (/resina|sla/i.test(clean)) {
    slots.tecnologia = 'SLA_RESINA';
  }

  if (/sin\s*pintar|crudo|solo\s*impres|gris/i.test(clean)) {
    slots.acabado = 'CRUDO';
  } else if (/pintad[ao]|color|aer[oó]grafo|acabado/i.test(clean)) {
    slots.acabado = 'PINTADO';
  }

  const otMatch = clean.match(/\b((?:ot|cot|wa-pre|wa-ped|wa-cot)[- ]?\d[a-z0-9]*)\b/i);
  if (otMatch) {
    slots.order_code = otMatch[1].toUpperCase().replace(/\s+/g, '-');
  }

  if (/comprobante|transfer[ií]|pagu[eé]|nequi|daviplata|bancolombia|bre[- ]?b|pantallazo/i.test(clean)) {
    return { intent: 'payment_receipt', usedAi: false, slots };
  }
  if (/asesor|humano|persona|ayuda|hablar con|germ[aá]n|alguien/i.test(clean)) {
    return { intent: 'human', usedAi: false, slots };
  }
  if (/rastrear|estado|seguimiento|mi pedido|mi orden|\bot-\d+/i.test(clean) || slots.order_code) {
    return { intent: 'order_status', usedAi: false, slots };
  }
  if (/cotizar|personalizad|figura|impresi[oó]n 3d|stl|busto|goku|anime|modelado|escala/i.test(clean) || slots.altura_cm) {
    return { intent: 'custom_3d', usedAi: false, slots };
  }
  if (/cat[aá]logo|stock|disponible|precio|comprar|llevar|llavero|arete|collar|cloro|jab[oó]n|producto/i.test(clean)) {
    slots.query = clean;
    return { intent: 'catalog', usedAi: false, slots };
  }

  return { intent: 'unknown', usedAi: false, slots };
}

/**
 * Clasifica intención usando heurística gratuita primero; solo consulta Google Gemini Free Tier
 * si la heurística no logra determinar intención y existe API Key configurada.
 */
export async function extractIntentAndSlots(
  text: string,
  aiConfig: WaAiConfig,
  apiKey?: string
): Promise<AiIntentExtraction> {
  const heuristic = extractIntentHeuristic(text);
  if (heuristic.intent !== 'unknown') {
    return heuristic;
  }

  if (!aiConfig.enabled || aiConfig.provider !== 'gemini_free' || !apiKey?.trim()) {
    return heuristic;
  }

  const model = aiConfig.model || 'gemini-2.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const prompt = [
    'Eres un clasificador ultra compacto para una tienda en Colombia por WhatsApp.',
    'Responde SOLO JSON válido sin markdown con esta forma:',
    '{"intent":"catalog|custom_3d|order_status|human|payment_receipt|unknown","altura_cm":null,"tecnologia":null,"acabado":null,"cantidad":null,"query":""}',
    `Mensaje del cliente: "${text.slice(0, 400)}"`,
  ].join('\n');

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 120 },
      }),
    });
    if (!res.ok) return heuristic;
    const json = await res.json();
    const rawText: string = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      intent: parsed.intent || 'unknown',
      usedAi: true,
      slots: {
        ...heuristic.slots,
        ...(parsed.altura_cm ? { altura_cm: Number(parsed.altura_cm) } : {}),
        ...(parsed.tecnologia === 'SLA_RESINA' || parsed.tecnologia === 'FDM_FILAMENTO'
          ? { tecnologia: parsed.tecnologia }
          : {}),
        ...(parsed.acabado === 'CRUDO' || parsed.acabado === 'PINTADO'
          ? { acabado: parsed.acabado }
          : {}),
        ...(parsed.cantidad ? { cantidad: Number(parsed.cantidad) } : {}),
        ...(parsed.query ? { query: String(parsed.query) } : {}),
      },
    };
  } catch {
    return heuristic;
  }
}

/**
 * Intenta leer un comprobante de pago con Gemini Free Tier solo si `parse_receipts` está activo
 * y existe API Key. Ante cualquier fallo, cuota agotada o ausencia de clave, devuelve fallback manual.
 */
export async function parseReceiptWithAi(
  options: { imageBase64?: string; mimeType?: string; caption?: string },
  aiConfig: WaAiConfig,
  apiKey?: string
): Promise<WaReceiptAiExtraction> {
  if (!aiConfig.enabled || !aiConfig.parse_receipts || aiConfig.provider !== 'gemini_free' || !apiKey?.trim()) {
    return {
      parsed: false,
      fallbackManual: true,
      raw_note: 'Validación manual activada (sin lectura IA de comprobantes o sin API Key).',
    };
  }

  if (!options.imageBase64) {
    return {
      parsed: false,
      fallbackManual: true,
      raw_note: 'Comprobante guardado para revisión manual (no se recibió binario base64 para IA).',
    };
  }

  const model = aiConfig.model || 'gemini-2.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  try {
    const cleanBase64 = options.imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Extrae datos de este comprobante bancario colombiano. Responde SOLO JSON sin markdown: {"monto_detectado":number|null,"referencia":string|null,"metodo_detectado":string|null,"fecha_detectada":string|null}',
              },
              {
                inlineData: {
                  mimeType: options.mimeType || 'image/jpeg',
                  data: cleanBase64,
                },
              },
            ],
          },
        ],
        generationConfig: { temperature: 0, maxOutputTokens: 120 },
      }),
    });

    if (!res.ok) {
      return {
        parsed: false,
        fallbackManual: true,
        provider: 'gemini_free',
        raw_note: `Cuota o error Gemini (${res.status}). Se mantiene validación manual segura.`,
      };
    }

    const json = await res.json();
    const rawText: string = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText.replace(/```json|```/g, '').trim());
    return {
      parsed: true,
      fallbackManual: true,
      provider: 'gemini_free',
      monto_detectado: parsed.monto_detectado ? Number(parsed.monto_detectado) : undefined,
      referencia: parsed.referencia || undefined,
      metodo_detectado: parsed.metodo_detectado || undefined,
      fecha_detectada: parsed.fecha_detectada || undefined,
      raw_note: 'Pre-leído con IA gratuita. Verificar siempre contra el banco antes de pasar a POS.',
    };
  } catch {
    return {
      parsed: false,
      fallbackManual: true,
      provider: 'gemini_free',
      raw_note: 'No se pudo parsear con IA. Comprobante listo para revisión manual.',
    };
  }
}
