import { describe, expect, it } from 'vitest';
import {
  commitBlurDraft,
  normalizeNumberValue,
  parseLiveDraft,
  resolveEffectiveRequired,
  resolveNumericDisplay,
  stepNumericValue,
} from '../wjgNumberInputUtils';

describe('wjgNumberInputUtils', () => {
  it('muestra marca de agua cuando value coincide con baseValue y no es readOnly', () => {
    expect(
      resolveNumericDisplay({
        value: 1,
        baseValue: 1,
        watermarkBase: true,
        readOnly: false,
        isFocused: false,
        draftText: null,
      })
    ).toEqual({ displayValue: '', isShowingWatermark: true });

    expect(
      resolveNumericDisplay({
        value: 0,
        baseValue: 0,
        watermarkBase: true,
        readOnly: false,
        isFocused: false,
        draftText: null,
      })
    ).toEqual({ displayValue: '', isShowingWatermark: true });

    expect(
      resolveNumericDisplay({
        value: 1000,
        baseValue: 1000,
        watermarkBase: true,
        readOnly: false,
        isFocused: false,
        draftText: null,
      })
    ).toEqual({ displayValue: '', isShowingWatermark: true });
  });

  it('muestra texto normal cuando value difiere de baseValue o es readOnly', () => {
    expect(
      resolveNumericDisplay({
        value: 12,
        baseValue: 1,
        watermarkBase: true,
        readOnly: false,
        isFocused: false,
        draftText: null,
      })
    ).toEqual({ displayValue: '12', isShowingWatermark: false });

    expect(
      resolveNumericDisplay({
        value: 1000,
        baseValue: 1000,
        watermarkBase: true,
        readOnly: true,
        isFocused: false,
        draftText: null,
      })
    ).toEqual({ displayValue: '1000', isShowingWatermark: false });
  });

  it('permite escritura libre sin interferencia ni clamping mid-keystroke', () => {
    expect(parseLiveDraft('5', { baseValue: 1, integer: true })).toBe(5);
    expect(parseLiveDraft('', { baseValue: 1, integer: true })).toBe(1);
    expect(parseLiveDraft('2', { baseValue: 0, integer: false })).toBe(2);
    expect(parseLiveDraft('0.5', { baseValue: 0, integer: false })).toBe(0.5);
  });

  it('restaura baseValue en onBlur cuando queda vacío (incluso si baseValue < min) y aplica min/max solo si hay número', () => {
    expect(
      commitBlurDraft('', 5000, { baseValue: 0, min: 1, integer: false })
    ).toBe(0);
    expect(
      commitBlurDraft('', 5, { baseValue: 1, min: 1, integer: true })
    ).toBe(1);
    expect(
      commitBlurDraft('2', 0, { baseValue: 0, min: 10, integer: false })
    ).toBe(10);
    expect(
      commitBlurDraft('150', 0, { baseValue: 0, min: 0, max: 100, integer: false })
    ).toBe(100);
    expect(
      commitBlurDraft('0.5', 1, { baseValue: 1, min: 0.1, integer: false })
    ).toBe(0.5);
  });

  it('incrementa o decrementa desde la marca de agua base con ▲/▼ sin ruido flotante', () => {
    expect(
      stepNumericValue('up', {
        rawDraft: '',
        currentValue: 1,
        baseValue: 1,
        min: 1,
        integer: true,
      })
    ).toBe(2);

    expect(
      stepNumericValue('down', {
        rawDraft: '',
        currentValue: 1,
        baseValue: 1,
        min: 1,
        integer: true,
      })
    ).toBe(1);

    expect(
      stepNumericValue('up', {
        rawDraft: '',
        currentValue: 1000,
        baseValue: 1000,
        min: 1,
        integer: true,
      })
    ).toBe(1001);

    expect(
      stepNumericValue('up', {
        rawDraft: '1.15',
        currentValue: 1.15,
        baseValue: 1.15,
        step: 0.01,
        integer: false,
      })
    ).toBe(1.16);
  });

  it('resuelve required efectivo correctamente para base != 0 y allowZeroSubmit', () => {
    expect(
      resolveEffectiveRequired({
        required: true,
        baseValue: 1,
        isShowingWatermark: true,
        allowZeroSubmit: false,
      })
    ).toBe(false);

    expect(
      resolveEffectiveRequired({
        required: true,
        baseValue: 0,
        isShowingWatermark: true,
        allowZeroSubmit: true,
      })
    ).toBe(false);

    expect(
      resolveEffectiveRequired({
        required: true,
        baseValue: 0,
        isShowingWatermark: true,
        allowZeroSubmit: false,
      })
    ).toBe(true);

    expect(normalizeNumberValue(undefined, 1000)).toBe(1000);
    expect(normalizeNumberValue('', 0)).toBe(0);
  });
});
