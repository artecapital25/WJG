import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert, Sliders, Truck, CreditCard, FileCode } from 'lucide-react';
import { NivelComplejidad, PiezaCotizada } from '../../../types';
import { WjgButton, WjgNumberInput, WjgSelect } from '../../../components/ui';

interface CotizadorAdvancedCostsCardProps {
  modoVista: 'rapido' | 'avanzado';
  cantidad: number;
  costoModeloComprado: number;
  setCostoModeloComprado: (val: number) => void;
  prorratearArchivo3D: boolean;
  setProrratearArchivo3D: (val: boolean) => void;
  nivelComplejidad: NivelComplejidad;
  setNivelComplejidad: (val: NivelComplejidad) => void;
  tasaFalloPct: number;
  setTasaFalloPct: (val: number) => void;
  incluirOverhead: boolean;
  setIncluirOverhead: (val: boolean) => void;
  gastosFijosMensuales: number;
  horasFacturablesMes: number;
  comisionPasarelaPct: number;
  setComisionPasarelaPct: (val: number) => void;
  costoEnvio: number;
  setCostoEnvio: (val: number) => void;
  calculoEnVivo: PiezaCotizada | null;
}

export const CotizadorAdvancedCostsCard: React.FC<CotizadorAdvancedCostsCardProps> = ({
  modoVista,
  cantidad,
  costoModeloComprado,
  setCostoModeloComprado,
  prorratearArchivo3D,
  setProrratearArchivo3D,
  nivelComplejidad,
  setNivelComplejidad,
  tasaFalloPct,
  setTasaFalloPct,
  incluirOverhead,
  setIncluirOverhead,
  gastosFijosMensuales,
  horasFacturablesMes,
  comisionPasarelaPct,
  setComisionPasarelaPct,
  costoEnvio,
  setCostoEnvio,
  calculoEnVivo
}) => {
  const [abierto, setAbierto] = useState(modoVista === 'avanzado');

  React.useEffect(() => {
    if (modoVista === 'avanzado') setAbierto(true);
  }, [modoVista]);

  const costoApartado =
    (calculoEnVivo?.costo_modelo_comprado || 0) +
    (calculoEnVivo?.costo_envio || 0) +
    (calculoEnVivo?.costo_riesgo_fallo || 0) +
    (calculoEnVivo?.costo_gastos_fijos || 0);

  const cobroApartado = (calculoEnVivo?.desglose_apartados || [])
    .filter(d => d.clave === 'archivo_envio' || d.clave === 'riesgo_overhead')
    .reduce((s, d) => s + d.cobroUnitario, 0);

  return (
    <div className="cotizador-section-card">
      <div
        className="cotizador-section-header"
        style={{ cursor: 'pointer' }}
        onClick={() => setAbierto(prev => !prev)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sliders size={16} color="var(--brand-cyan)" />
          <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}>
            Archivo 3D, Riesgo de Fallo, Overhead & Pasarela
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="section-subtotal-pill">
            <span className="costo-txt">Costo: ${costoApartado.toLocaleString('es-CO')}</span>
            <span style={{ opacity: 0.4 }}>|</span>
            <span className="cobro-txt">Cobro: ${cobroApartado.toLocaleString('es-CO')}</span>
          </span>
          {abierto ? <ChevronUp size={16} color="#94a3b8" /> : <ChevronDown size={16} color="#94a3b8" />}
        </div>
      </div>

      {abierto && (
        <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Fila 1: Archivo 3D Comprado + Prorrateo + Envío */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
            <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <FileCode size={13} color="#ec4899" />
                <span>Archivo 3D Comprado (Total Lote)</span>
              </label>
              <WjgNumberInput
                value={costoModeloComprado}
                onChange={setCostoModeloComprado}
                baseValue={0}
                min={0}
                placeholder="0"
                unit="COP"
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', fontSize: '0.75rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={prorratearArchivo3D}
                  onChange={e => setProrratearArchivo3D(e.target.checked)}
                  style={{ accentColor: 'var(--brand-cyan)', width: '15px', height: '15px' }}
                />
                <span>
                  Prorratear entre las {cantidad} unidad(es){cantidad > 1 && costoModeloComprado > 0 ? ` ($${Math.round(costoModeloComprado / cantidad).toLocaleString('es-CO')}/u)` : ''}
                </span>
              </label>
            </div>

            <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Truck size={13} color="#38bdf8" />
                <span>Envío / Domicilio (por figura)</span>
              </label>
              <WjgNumberInput
                value={costoEnvio}
                onChange={setCostoEnvio}
                baseValue={0}
                min={0}
                placeholder="0"
                unit="COP"
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', display: 'block', marginTop: '6px' }}>
                Se cobra unitario (sin prorratear lote).
              </span>
            </div>
          </div>

          {/* Fila 2: Complejidad, Tasa de Fallo, Comisión Pasarela y Overhead */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            <div>
              <label className="form-label">Complejidad Pieza</label>
              <WjgSelect
                value={nivelComplejidad}
                onChange={val => setNivelComplejidad(val as NivelComplejidad)}
                options={[
                  { value: 'simple', label: 'Simple (1.0x)', subtitle: 'Estándar sin sobrecarga' },
                  { value: 'estandar', label: 'Estándar (1.25x)', subtitle: '+25% riesgo & mano obra' },
                  { value: 'complejo', label: 'Complejo (1.6x)', subtitle: 'Soportes densos / multiparte' },
                  { value: 'extremo', label: 'Extremo (2.2x)', subtitle: 'Miniaturas ultra detalle' }
                ]}
              />
            </div>

            <div>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <ShieldAlert size={13} color="#ef4444" />
                <span>Tasa de Fallo / Riesgo</span>
              </label>
              <WjgNumberInput
                value={tasaFalloPct}
                onChange={setTasaFalloPct}
                baseValue={0}
                min={0}
                max={60}
                placeholder="0"
                unit="%"
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--wjg-tone-danger-text)', display: 'block', marginTop: '4px' }}>
                Respaldo: +${(calculoEnVivo?.costo_riesgo_fallo || 0).toLocaleString('es-CO')} COP
              </span>
            </div>

            <div>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <CreditCard size={13} color="#ec4899" />
                <span>Comisión Pasarela / Canal</span>
              </label>
              <WjgNumberInput
                value={comisionPasarelaPct}
                onChange={setComisionPasarelaPct}
                baseValue={0}
                min={0}
                max={50}
                placeholder="0"
                unit="%"
              />
              <div style={{ display: 'flex', gap: '4px', marginTop: '6px', flexWrap: 'wrap' }}>
                {[
                  { label: 'Directo 0%', v: 0 },
                  { label: 'Bold/Card 3.5%', v: 3.5 },
                  { label: 'ML/Etsy 15%', v: 15 }
                ].map(p => (
                  <WjgButton
                    key={p.label}
                    type="button"
                    variant={comisionPasarelaPct === p.v ? 'cyan' : 'secondary'}
                    size="sm"
                    style={{ minHeight: '28px', padding: '2px 7px', fontSize: '0.68rem' }}
                    onClick={() => setComisionPasarelaPct(p.v)}
                  >
                    {p.label}
                  </WjgButton>
                ))}
              </div>
            </div>
          </div>

          {/* Gastos Fijos Taller (Overhead) */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            padding: '10px 12px'
          }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              🏢 <strong style={{ color: 'var(--text-main)' }}>Gastos Fijos del Taller (Overhead):</strong>{' '}
              {gastosFijosMensuales > 0
                ? `$${gastosFijosMensuales.toLocaleString('es-CO')}/mes ÷ ${horasFacturablesMes}h = $${Math.round(gastosFijosMensuales / Math.max(1, horasFacturablesMes)).toLocaleString('es-CO')}/h`
                : 'Configura arriendo/internet mensual en Ajustes Taller si deseas prorratearlos.'}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, color: incluirOverhead ? '#38bdf8' : '#94a3b8' }}>
              <input
                type="checkbox"
                checked={incluirOverhead}
                onChange={e => setIncluirOverhead(e.target.checked)}
                style={{ accentColor: 'var(--brand-cyan)', width: '16px', height: '16px' }}
              />
              <span>Incluir Overhead (${(calculoEnVivo?.costo_gastos_fijos || 0).toLocaleString('es-CO')})</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
