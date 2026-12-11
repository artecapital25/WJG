import React, { useState } from 'react';
import { Tag, X, Check } from 'lucide-react';
import { WjgButton, WjgTextInput, toast } from '../../../components/ui';
import type { CuponDescuento } from '../types/coupons.types';
import { normalizeCouponCode, validarYAplicarCupon } from '../utils/couponHelper';

interface CouponInputBarProps {
  cupones: CuponDescuento[];
  subtotalBrutoCOP: number;
  appliedCode?: string;
  appliedDiscountCOP?: number;
  onApplyCoupon: (codigo: string, descuentoCOP: number) => void;
  onClearCoupon: () => void;
}

export const CouponInputBar: React.FC<CouponInputBarProps> = ({
  cupones,
  subtotalBrutoCOP,
  appliedCode,
  appliedDiscountCOP = 0,
  onApplyCoupon,
  onClearCoupon,
}) => {
  const [inputCode, setInputCode] = useState(appliedCode || '');

  const handleApply = () => {
    const clean = normalizeCouponCode(inputCode);
    if (!clean) {
      toast.warning('Ingresa un código de cupón.');
      return;
    }
    const res = validarYAplicarCupon(clean, subtotalBrutoCOP, cupones);
    if (!res.valido || !res.cupon) {
      toast.warning(res.mensaje);
      return;
    }
    onApplyCoupon(res.cupon.codigo, res.descuentoCop);
    toast.success(res.mensaje);
  };

  return (
    <div
      style={{
        background: 'rgba(168, 85, 247, 0.06)',
        border: '1px solid rgba(168, 85, 247, 0.25)',
        borderRadius: '10px',
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700, color: '#c084fc' }}>
          <Tag size={13} /> CUPÓN DE DESCUENTO
        </span>
        {appliedCode && (
          <span className="tabular-nums" style={{ fontSize: '0.76rem', fontWeight: 800, color: '#34d399' }}>
            {appliedCode} (-${appliedDiscountCOP.toLocaleString('es-CO')})
          </span>
        )}
      </div>

      {appliedCode ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', color: 'var(--text-main)' }}>
            <Check size={14} color="#34d399" /> Cupón <strong>{appliedCode}</strong> aplicado (-${appliedDiscountCOP.toLocaleString('es-CO')})
          </span>
          <WjgButton
            size="sm"
            variant="danger"
            leftIcon={<X size={12} />}
            onClick={() => {
              setInputCode('');
              onClearCoupon();
            }}
          >
            Quitar
          </WjgButton>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <WjgTextInput
              value={inputCode}
              onChange={v => setInputCode(normalizeCouponCode(v))}
              placeholder={cupones.length > 0 ? 'Código promocional (ej. WJG10)' : 'Sin cupones activos'}
            />
          </div>
          <WjgButton size="sm" variant="cyan" onClick={handleApply} disabled={cupones.length === 0 || !inputCode.trim()}>
            Aplicar
          </WjgButton>
        </div>
      )}
    </div>
  );
};
