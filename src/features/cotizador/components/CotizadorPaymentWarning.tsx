import React from 'react';
import { CreditCard, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CotizadorPaymentWarningProps } from '../types/cotizador.types';
import { WjgButton, WjgNumberInput } from '../../../components/ui';

export const CotizadorPaymentWarning: React.FC<CotizadorPaymentWarningProps> = React.memo(({
  total,
  estadoPagoInicial,
  setEstadoPagoInicial,
  abonoInicial,
  setAbonoInicial,
  metodoPagoInicial,
  setMetodoPagoInicial,
  abonoEfectivo
}) => {
  const minimo50 = Math.ceil(total * 0.5);
  const cumple50 = abonoEfectivo >= minimo50;
  const porcentaje = total > 0 ? Math.round((abonoEfectivo / total) * 100) : 0;

  return (
    <div style={{
      background: 'var(--bg-elevated)',
      border: '1px solid var(--wjg-tone-info-border)',
      borderRadius: '12px',
      padding: '16px',
      margin: '16px 0'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '6px' }}>
        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CreditCard size={16} color="var(--brand-cyan)" />
          <span>Estado de Pago / Anticipo (Política WJGEEKS)</span>
        </div>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          Mínimo sugerido: 50% anticipo
        </span>
      </div>

      {/* Selector de Estado de Pago Inicial */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '8px', marginBottom: '12px' }}>
        <WjgButton
          size="sm"
          variant={estadoPagoInicial === 'Pendiente' ? 'danger' : 'secondary'}
          onClick={() => {
            setEstadoPagoInicial('Pendiente');
            setAbonoInicial(0);
          }}
        >
          🔴 Sin Pago (Pendiente)
        </WjgButton>

        <WjgButton
          size="sm"
          variant={estadoPagoInicial === 'Abono Parcial' ? 'warning' : 'secondary'}
          onClick={() => {
            setEstadoPagoInicial('Abono Parcial');
            if (abonoInicial === 0) setAbonoInicial(minimo50);
          }}
        >
          🟡 Abono (Anticipo)
        </WjgButton>

        <WjgButton
          size="sm"
          variant={estadoPagoInicial === 'Pagado Total' ? 'save' : 'secondary'}
          onClick={() => {
            setEstadoPagoInicial('Pagado Total');
            setAbonoInicial(total);
          }}
        >
          🟢 Pago Total (100%)
        </WjgButton>
      </div>

      {/* Regla del 50%: Panel de Abono con Presets */}
      {estadoPagoInicial === 'Abono Parcial' && (
        <div style={{
          background: 'var(--wjg-tone-warning-bg)',
          border: `1px solid ${cumple50 ? 'var(--wjg-tone-success-border)' : 'var(--wjg-tone-warning-border)'}`,
          borderRadius: '10px',
          padding: '12px',
          marginBottom: '10px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--wjg-tone-warning-text)' }}>
              Monto Abonado por el Cliente:
            </span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <WjgButton
                size="sm"
                variant="secondary"
                style={{ padding: '4px 9px', fontSize: '0.72rem', borderColor: 'var(--wjg-tone-warning-border)', color: 'var(--wjg-tone-warning-text)' }}
                onClick={() => setAbonoInicial(minimo50)}
              >
                ⭐ 50% (${minimo50.toLocaleString('es-CO')})
              </WjgButton>
              <WjgButton
                size="sm"
                variant="secondary"
                style={{ padding: '4px 9px', fontSize: '0.72rem' }}
                onClick={() => setAbonoInicial(Math.round(total * 0.3))}
              >
                30% (${Math.round(total * 0.3).toLocaleString('es-CO')})
              </WjgButton>
              <WjgButton
                size="sm"
                variant="secondary"
                style={{ padding: '4px 9px', fontSize: '0.72rem' }}
                onClick={() => setAbonoInicial(Math.round(total * 0.7))}
              >
                70% (${Math.round(total * 0.7).toLocaleString('es-CO')})
              </WjgButton>
            </div>
          </div>

          <WjgNumberInput
            value={abonoInicial}
            onChange={setAbonoInicial}
            baseValue={0}
            min={0}
            max={total}
            prefix="$"
            prefixStyle={{ color: '#fbbf24' }}
            inputMode="numeric"
            placeholder="0"
            inputStyle={{ fontWeight: 700, color: '#fbbf24' }}
          />

          {/* Banner de Advertencia de la Regla del 50% */}
          {!cumple50 ? (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '8px',
              color: '#f87171',
              fontSize: '0.74rem',
              fontWeight: 600
            }}>
              <AlertTriangle size={14} />
              <span>
                Atención: El anticipo actual es del {porcentaje}% (faltan ${(minimo50 - abonoEfectivo).toLocaleString('es-CO')} COP para alcanzar la política del 50%).
              </span>
            </div>
          ) : (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '8px',
              color: '#4ade80',
              fontSize: '0.74rem',
              fontWeight: 600
            }}>
              <CheckCircle2 size={14} />
              <span>
                Anticipo conforme a la política WJGEEKS ({porcentaje}% cubierto). Se autoriza inicio en Taller.
              </span>
            </div>
          )}
        </div>
      )}

      {/* Medio de Pago */}
      {estadoPagoInicial !== 'Pendiente' && (
        <div>
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
            Medio de Pago:
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px' }}>
            {['Bre-B', 'Nequi', 'Efectivo', 'Transferencia', 'Tarjeta'].map((mp) => (
              <button
                key={mp}
                type="button"
                onClick={() => setMetodoPagoInicial(mp)}
                style={{
                  background: metodoPagoInicial === mp ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${metodoPagoInicial === mp ? 'var(--brand-cyan)' : 'var(--border-subtle)'}`,
                  borderRadius: '6px',
                  padding: '6px 8px',
                  fontSize: '0.78rem',
                  fontWeight: metodoPagoInicial === mp ? 700 : 500,
                  color: metodoPagoInicial === mp ? '#fff' : 'var(--text-muted)',
                  cursor: 'pointer'
                }}
              >
                {mp}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
CotizadorPaymentWarning.displayName = 'CotizadorPaymentWarning';
