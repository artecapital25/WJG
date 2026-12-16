import React, { useRef, useState } from 'react';
import {
  commitBlurDraft,
  normalizeNumberValue,
  parseLiveDraft,
  resolveEffectiveRequired,
  resolveNumericDisplay,
  stepNumericValue,
} from './wjgNumberInputUtils';

export interface WjgNumberInputProps {
  value: number | '' | null | undefined;
  onChange: (value: number) => void;
  label?: React.ReactNode;
  unit?: string;
  unitStyle?: React.CSSProperties;
  prefix?: string;
  prefixStyle?: React.CSSProperties;
  placeholder?: string;
  baseValue?: number;
  watermarkBase?: boolean;
  allowZeroSubmit?: boolean;
  /** Alias retrocompatible de `allowZeroSubmit` (no muestra '0' fijo). */
  allowZeroDisplay?: boolean;
  integer?: boolean;
  arrowStep?: number;
  disableWheel?: boolean;
  selectOnFocus?: boolean;
  compact?: boolean;
  min?: number;
  max?: number;
  step?: string | number;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  id?: string;
  name?: string;
  title?: string;
  ariaLabel?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  hint?: string;
  className?: string;
  style?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * Campo numérico oficial WJGEEKS 3D PRO.
 * - Muestra `baseValue` (0, 1 o base técnica) como marca de agua gris no intrusiva.
 * - Selecciona el valor editado al enfocar sin interferir con el clic.
 * - Aplica validación `min`/`max` y restauración de base únicamente en `onBlur`.
 * - Bloquea cambios accidentales con la rueda del mouse e inicia `▲/▼` desde la base.
 */
export const WjgNumberInput: React.FC<WjgNumberInputProps> = ({
  value,
  onChange,
  label,
  unit,
  unitStyle,
  prefix,
  prefixStyle,
  placeholder,
  baseValue = 0,
  watermarkBase = true,
  allowZeroSubmit = false,
  allowZeroDisplay = false,
  integer = false,
  arrowStep = 1,
  disableWheel = true,
  selectOnFocus = true,
  compact = false,
  min = 0,
  max,
  step = 'any',
  required = false,
  disabled = false,
  readOnly = false,
  autoFocus = false,
  id,
  name,
  title,
  ariaLabel,
  inputMode,
  hint,
  className = '',
  style,
  inputStyle,
  onBlur,
  onFocus,
  onKeyDown,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draftText, setDraftText] = useState<string | null>(null);
  const preventMouseUpClearRef = useRef(false);
  const pointerHalfRef = useRef<{ dir: 'up' | 'down'; ts: number } | null>(null);

  const effectiveAllowZeroSubmit = allowZeroSubmit || allowZeroDisplay;
  const effectivePlaceholder = placeholder ?? String(baseValue);
  const normalizedValue = normalizeNumberValue(value, baseValue);

  const { displayValue, isShowingWatermark } = resolveNumericDisplay({
    value,
    baseValue,
    watermarkBase,
    readOnly,
    isFocused,
    draftText,
  });

  const effectiveRequired = resolveEffectiveRequired({
    required,
    baseValue,
    isShowingWatermark,
    allowZeroSubmit: effectiveAllowZeroSubmit,
  });

  const resolvedInputMode = inputMode ?? (integer ? 'numeric' : 'decimal');

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    setDraftText(isShowingWatermark ? '' : String(normalizedValue));

    if (selectOnFocus && !isShowingWatermark && !readOnly) {
      const target = e.currentTarget;
      preventMouseUpClearRef.current = true;
      try {
        target.select();
      } catch {
        // Algunos navegadores móviles no soportan select() en inputs numéricos
      }
    }
    onFocus?.(e);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
    if (preventMouseUpClearRef.current) {
      e.preventDefault();
      preventMouseUpClearRef.current = false;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLInputElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dir = e.clientY < rect.top + rect.height / 2 ? 'up' : 'down';
    pointerHalfRef.current = { dir, ts: Date.now() };
  };

  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    if (disableWheel && document.activeElement === e.currentTarget) {
      e.currentTarget.blur();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!disabled && !readOnly && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? 'up' : 'down';
      const next = stepNumericValue(dir, {
        rawDraft: draftText,
        currentValue: value,
        baseValue,
        min,
        max,
        step,
        arrowStep,
        integer,
      });
      setDraftText(String(next));
      onChange(next);
    }
    onKeyDown?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const currentVisible = draftText ?? displayValue;
    const nativeInputType = (e.nativeEvent as InputEvent | undefined)?.inputType;

    // Clic en flechas spinner nativas del navegador cuando el campo está visualmente vacío
    if (currentVisible === '' && !nativeInputType && !readOnly && !disabled) {
      const recentPointer =
        pointerHalfRef.current && Date.now() - pointerHalfRef.current.ts <= 600
          ? pointerHalfRef.current.dir
          : 'up';
      const next = stepNumericValue(recentPointer, {
        rawDraft: null,
        currentValue: value,
        baseValue,
        min,
        max,
        step,
        arrowStep,
        integer,
      });
      setDraftText(String(next));
      onChange(next);
      return;
    }

    setDraftText(raw);
    onChange(parseLiveDraft(raw, { baseValue, integer }));
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const committed = commitBlurDraft(draftText, value, {
      baseValue,
      min,
      max,
      integer,
    });
    setIsFocused(false);
    setDraftText(null);
    preventMouseUpClearRef.current = false;

    if (committed !== normalizedValue || draftText === '') {
      onChange(committed);
    }
    onBlur?.(e);
  };

  const dynamicPaddingRight = unit
    ? `${Math.max(compact ? 26 : 34, Math.ceil(unit.length * (compact ? 6.2 : 6.8) + (compact ? 14 : 18)))}px`
    : undefined;

  const dynamicPaddingLeft = prefix
    ? `${Math.max(24, prefix.length * 8 + 14)}px`
    : undefined;

  const inputClasses = [
    'form-input tabular-nums',
    compact ? 'wjg-number-input--compact' : '',
    isShowingWatermark ? 'wjg-number-input--watermark' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const inputEl = (
    <input
      id={id}
      name={name}
      title={title}
      aria-label={ariaLabel}
      type="number"
      inputMode={resolvedInputMode}
      min={min}
      max={max}
      step={step}
      required={effectiveRequired}
      disabled={disabled}
      readOnly={readOnly}
      autoFocus={autoFocus}
      placeholder={effectivePlaceholder}
      value={displayValue}
      onFocus={handleFocus}
      onMouseUp={handleMouseUp}
      onPointerDown={handlePointerDown}
      onWheel={handleWheel}
      onKeyDown={handleKeyDown}
      onChange={handleChange}
      onBlur={handleBlur}
      className={inputClasses}
      style={{
        width: '100%',
        minWidth: 0,
        ...(dynamicPaddingRight ? { paddingRight: dynamicPaddingRight } : {}),
        ...(dynamicPaddingLeft ? { paddingLeft: dynamicPaddingLeft } : {}),
        ...inputStyle,
      }}
    />
  );

  return (
    <div style={{ minWidth: 0, ...style }}>
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
        </label>
      )}
      {unit || prefix ? (
        <div className="input-with-unit">
          {prefix && (
            <span className="input-prefix-badge" style={prefixStyle}>
              {prefix}
            </span>
          )}
          {inputEl}
          {unit && (
            <span className="input-unit-badge" style={unitStyle}>
              {unit}
            </span>
          )}
        </div>
      ) : (
        inputEl
      )}
      {hint && (
        <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '4px' }}>
          {hint}
        </div>
      )}
    </div>
  );
};
