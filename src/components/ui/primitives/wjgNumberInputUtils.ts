export interface ResolveNumericDisplayParams {
  value: number | '' | null | undefined;
  baseValue: number;
  watermarkBase: boolean;
  readOnly: boolean;
  isFocused: boolean;
  draftText: string | null;
}

export interface ResolveNumericDisplayResult {
  displayValue: string;
  isShowingWatermark: boolean;
}

export interface ResolveEffectiveRequiredParams {
  required: boolean;
  baseValue: number;
  isShowingWatermark: boolean;
  allowZeroSubmit: boolean;
}

export interface ParseLiveDraftOptions {
  baseValue: number;
  integer: boolean;
}

export interface CommitBlurDraftOptions {
  baseValue: number;
  min?: number;
  max?: number;
  integer: boolean;
}

export interface StepNumericValueOptions {
  rawDraft: string | null;
  currentValue: number | '' | null | undefined;
  baseValue: number;
  min?: number;
  max?: number;
  step?: string | number;
  arrowStep?: number;
  integer: boolean;
}

/**
 * Normaliza valores numéricos entrantes (`''`, `null`, `undefined`, `NaN`)
 * hacia `baseValue` sin lanzar errores.
 */
export function normalizeNumberValue(
  value: number | '' | null | undefined,
  baseValue = 0
): number {
  if (value === '' || value === null || value === undefined) {
    return baseValue;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : baseValue;
}

/**
 * Resuelve el delta de incremento/decremento para flechas ▲/▼.
 */
export function resolveStepDelta(step?: string | number, arrowStep = 1): number {
  if (typeof step === 'number' && Number.isFinite(step) && step > 0) {
    return step;
  }
  if (typeof step === 'string' && step !== 'any') {
    const parsed = Number(step);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return Number.isFinite(arrowStep) && arrowStep > 0 ? arrowStep : 1;
}

/**
 * Redondea el resultado de operaciones con paso decimal evitando ruido IEEE 754.
 */
export function roundDecimal(value: number, delta: number): number {
  if (!Number.isFinite(value)) return 0;
  const deltaStr = String(delta);
  const dotIdx = deltaStr.indexOf('.');
  const decimals = dotIdx >= 0 ? Math.min(6, deltaStr.length - dotIdx - 1) : 0;
  if (decimals === 0) return Math.round(value * 1e6) / 1e6;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Determina el texto visible en el input y si está mostrando la marca de agua base.
 */
export function resolveNumericDisplay({
  value,
  baseValue,
  watermarkBase,
  readOnly,
  isFocused,
  draftText,
}: ResolveNumericDisplayParams): ResolveNumericDisplayResult {
  if (isFocused && draftText !== null) {
    return {
      displayValue: draftText,
      isShowingWatermark: draftText === '',
    };
  }
  const numVal = normalizeNumberValue(value, baseValue);
  if (watermarkBase && !readOnly && numVal === baseValue) {
    return {
      displayValue: '',
      isShowingWatermark: true,
    };
  }
  return {
    displayValue: String(numVal),
    isShowingWatermark: false,
  };
}

/**
 * Calcula si el atributo nativo `required` debe activarse según el estado de marca de agua.
 */
export function resolveEffectiveRequired({
  required,
  baseValue,
  isShowingWatermark,
  allowZeroSubmit,
}: ResolveEffectiveRequiredParams): boolean {
  if (!required) return false;
  if (isShowingWatermark) {
    if (baseValue !== 0) return false;
    return !allowZeroSubmit;
  }
  return true;
}

/**
 * Parsea la escritura en vivo sin recortar contra `min`/`max` para evitar cortes mid-keystroke.
 */
export function parseLiveDraft(
  raw: string,
  { baseValue, integer }: ParseLiveDraftOptions
): number {
  if (raw.trim() === '') {
    return baseValue;
  }
  const parsed = integer ? parseInt(raw, 10) : parseFloat(raw);
  if (!Number.isFinite(parsed)) {
    return baseValue;
  }
  return integer ? Math.round(parsed) : parsed;
}

/**
 * Confirma el valor al salir del campo (`onBlur`), restaurando `baseValue` si queda vacío
 * y aplicando límites `min`/`max` únicamente si el usuario escribió un número.
 */
export function commitBlurDraft(
  raw: string | null,
  currentValue: number | '' | null | undefined,
  { baseValue, min, max, integer }: CommitBlurDraftOptions
): number {
  if (raw === null) {
    return normalizeNumberValue(currentValue, baseValue);
  }
  if (raw.trim() === '') {
    return baseValue;
  }
  let parsed = integer ? parseInt(raw, 10) : parseFloat(raw);
  if (!Number.isFinite(parsed)) {
    return baseValue;
  }
  if (min !== undefined && parsed < min) parsed = min;
  if (max !== undefined && parsed > max) parsed = max;
  return integer ? Math.round(parsed) : parsed;
}

/**
 * Calcula el siguiente valor al presionar ArrowUp/ArrowDown o los spinners nativos ▲/▼.
 */
export function stepNumericValue(
  direction: 'up' | 'down',
  {
    rawDraft,
    currentValue,
    baseValue,
    min,
    max,
    step,
    arrowStep = 1,
    integer,
  }: StepNumericValueOptions
): number {
  let start: number;
  if (rawDraft !== null && rawDraft.trim() !== '') {
    const parsedDraft = integer ? parseInt(rawDraft, 10) : parseFloat(rawDraft);
    start = Number.isFinite(parsedDraft)
      ? parsedDraft
      : normalizeNumberValue(currentValue, baseValue);
  } else {
    start = normalizeNumberValue(currentValue, baseValue);
  }

  const delta = resolveStepDelta(step, arrowStep);
  const signedDelta = direction === 'up' ? delta : -delta;
  let next = roundDecimal(start + signedDelta, delta);

  if (min !== undefined && next < min) next = min;
  if (max !== undefined && next > max) next = max;
  return integer ? Math.round(next) : next;
}
