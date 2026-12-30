import React from 'react';
import { Scale, Zap, Upload, Layers } from 'lucide-react';
import { Resina, Filamento, Maquina, PiezaCotizada, TecnologiaFabricacion } from '../../../types';
import { WjgButton, WjgNumberInput, WjgSelect } from '../../../components/ui';

interface CotizadorMaterialsCardProps {
  resinas: Resina[];
  resinaId: string;
  setResinaId: (val: string) => void;
  resinaActual?: Resina;
  filamentos?: Filamento[];
  filamentoId?: string;
  setFilamentoId?: (val: string) => void;
  filamentoActual?: Filamento;
  mermaPorcentajeFdm?: number;
  setMermaPorcentajeFdm?: (val: number) => void;
  mermaPorcentajeResina?: number;
  setMermaPorcentajeResina?: (val: number) => void;
  onSelectMaquina?: (mId: string) => void;
  modoCalculoResina: 'volumen' | 'manual';
  setModoCalculoResina: (val: 'volumen' | 'manual') => void;
  pesoResinaManualG: number;
  setPesoResinaManualG: (val: number) => void;
  tipoEstructura: 'solido' | 'ahuecado';
  setTipoEstructura: (val: 'solido' | 'ahuecado') => void;
  porcentajeRelleno: number;
  setPorcentajeRelleno: (val: number) => void;
  maquinas: Maquina[];
  maquinaId: string;
  setMaquinaId: (val: string) => void;
  maquinaActual?: Maquina;
  tiempoImpresionModo: 'auto' | 'manual';
  setTiempoImpresionModo: (val: 'auto' | 'manual') => void;
  tiempoImpresionManualMin: number;
  setTiempoImpresionManualMin: (val: number) => void;
  altoMm: number;
  calculoEnVivo: PiezaCotizada | null;

  // Props Multi-Fabricación
  tecnologia?: TecnologiaFabricacion;
  setTecnologia?: (val: TecnologiaFabricacion) => void;
  materialFilamento?: string;
  setMaterialFilamento?: (val: string) => void;
  pesoFilamentoG?: number;
  setPesoFilamentoG?: (val: number) => void;
  costoRolloKg?: number;
  setCostoRolloKg?: (val: number) => void;
  tiempoFDMMin?: number;
  setTiempoFDMMin?: (val: number) => void;
  materialLamina?: string;
  setMaterialLamina?: (val: string) => void;
  espesorLaminaMm?: number;
  setEspesorLaminaMm?: (val: number) => void;
  longitudCorteMm?: number;
  setLongitudCorteMm?: (val: number) => void;
  costoMetroCuadradoLamina?: number;
  setCostoMetroCuadradoLamina?: (val: number) => void;
  tiempoLaserMin?: number;
  setTiempoLaserMin?: (val: number) => void;
  tipoProcesoLaser?: 'corte' | 'grabado' | 'ambos';
  setTipoProcesoLaser?: (val: 'corte' | 'grabado' | 'ambos') => void;
  materialBloque?: string;
  setMaterialBloque?: (val: string) => void;
  costoBloqueMaterial?: number;
  setCostoBloqueMaterial?: (val: number) => void;
  tiempoMecanizadoMin?: number;
  setTiempoMecanizadoMin?: (val: number) => void;

  // Cotizador 2.0: AMS, Consumibles SLA & G-Code
  modoVista?: 'rapido' | 'avanzado';
  amsActivo?: boolean;
  setAmsActivo?: (val: boolean) => void;
  amsColores?: number;
  setAmsColores?: (val: number) => void;
  amsPurgaPct?: number;
  setAmsPurgaPct?: (val: number) => void;
  amsPurgaGramosManual?: number;
  setAmsPurgaGramosManual?: (val: number) => void;
  consumiblesSlaExtra?: number;
  setConsumiblesSlaExtra?: (val: number) => void;
  gcodeInfo?: string | null;
  onImportGCode?: (file: File) => void;
}

export const CotizadorMaterialsCard: React.FC<CotizadorMaterialsCardProps> = ({
  resinas,
  resinaId,
  setResinaId,
  resinaActual,
  filamentos = [],
  filamentoId,
  setFilamentoId,
  filamentoActual,
  mermaPorcentajeFdm = 5,
  setMermaPorcentajeFdm,
  mermaPorcentajeResina = 10,
  setMermaPorcentajeResina,
  onSelectMaquina,
  modoCalculoResina,
  setModoCalculoResina,
  pesoResinaManualG,
  setPesoResinaManualG,
  tipoEstructura,
  setTipoEstructura,
  porcentajeRelleno,
  setPorcentajeRelleno,
  maquinas,
  maquinaId,
  setMaquinaId,
  maquinaActual,
  tiempoImpresionModo,
  setTiempoImpresionModo,
  tiempoImpresionManualMin,
  setTiempoImpresionManualMin,
  altoMm,
  calculoEnVivo,
  tecnologia = 'SLA_RESINA',
  setTecnologia,
  pesoFilamentoG = 45,
  setPesoFilamentoG,
  costoRolloKg = 85000,
  setCostoRolloKg,
  tiempoFDMMin = 180,
  setTiempoFDMMin,
  materialLamina = 'Acrílico Cristal 3mm',
  setMaterialLamina,
  espesorLaminaMm = 3,
  setEspesorLaminaMm,
  tiempoLaserMin = 15,
  setTiempoLaserMin,
  tipoProcesoLaser = 'corte',
  setTipoProcesoLaser,
  materialBloque = 'Madera Cedro / MDF',
  setMaterialBloque,
  costoBloqueMaterial = 35000,
  setCostoBloqueMaterial,
  tiempoMecanizadoMin = 45,
  setTiempoMecanizadoMin,
  modoVista = 'rapido',
  amsActivo = false,
  setAmsActivo,
  amsColores = 1,
  setAmsColores,
  amsPurgaPct = 12,
  setAmsPurgaPct,
  amsPurgaGramosManual = 0,
  setAmsPurgaGramosManual,
  consumiblesSlaExtra = 0,
  setConsumiblesSlaExtra,
  gcodeInfo = null,
  onImportGCode
}) => {
  // Filtrado estricto de maquinaria por tecnología
  const maquinasSLA = maquinas.filter(m => 
    m.tecnologia === 'SLA_RESINA' || 
    m.nombre.toLowerCase().includes('mono') || 
    m.nombre.toLowerCase().includes('photon') || 
    (m.tipo || '').toLowerCase().includes('resina')
  );
  const maquinasSLAParaSelect = maquinasSLA.length > 0 ? maquinasSLA : maquinas;

  const maquinasFDM = maquinas.filter(m => 
    m.tecnologia === 'FDM_FILAMENTO' || 
    m.nombre.toLowerCase().includes('bambu') || 
    m.nombre.toLowerCase().includes('p1s') || 
    m.nombre.toLowerCase().includes('p2s') || 
    m.nombre.toLowerCase().includes('kobra') || 
    m.nombre.toLowerCase().includes('ender') || 
    (m.tipo || '').toLowerCase().includes('fdm') ||
    (m.tipo || '').toLowerCase().includes('filamento')
  );
  const maquinasFDMParaSelect = maquinasFDM.length > 0 ? maquinasFDM : maquinas;

  // Filamentos ordenados alfabéticamente
  const filamentosOrdenados = React.useMemo(() => {
    return [...filamentos].sort((a, b) => {
      const keyA = `${a.marca} ${a.tipo} ${a.color}`.trim();
      const keyB = `${b.marca} ${b.tipo} ${b.color}`.trim();
      return keyA.localeCompare(keyB);
    });
  }, [filamentos]);

  const gcodeInputRef = React.useRef<HTMLInputElement>(null);
  const apartadoMat = calculoEnVivo?.desglose_apartados?.find(d => d.clave === 'material');
  const apartadoMaq = calculoEnVivo?.desglose_apartados?.find(d => d.clave === 'maquina');
  const costoMatMaq = (apartadoMat?.costoUnitario ?? (calculoEnVivo?.costo_resina || 0)) + (apartadoMaq?.costoUnitario ?? 0);
  const cobroMatMaq = (apartadoMat?.cobroUnitario ?? 0) + (apartadoMaq?.cobroUnitario ?? 0);

  return (
    <div className="cotizador-section-card">
      
      {/* Selector de Tecnología de Fabricación */}
      <div style={{ marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <label className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>
            <Zap size={15} color="var(--brand-cyan)" />
            Tecnología, Material y Máquina
          </label>
          <span className="section-subtotal-pill">
            <span className="costo-txt">Costo: ${costoMatMaq.toLocaleString('es-CO')}</span>
            <span style={{ opacity: 0.4 }}>|</span>
            <span className="cobro-txt">Cobro: ${cobroMatMaq.toLocaleString('es-CO')}</span>
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
          <WjgButton
            type="button"
            variant={tecnologia === 'SLA_RESINA' ? 'cyan' : 'secondary'}
            size="sm"
            style={{ padding: '8px 10px', fontWeight: 700 }}
            onClick={() => setTecnologia && setTecnologia('SLA_RESINA')}
          >
            🖨️ SLA Resina
          </WjgButton>

          <WjgButton
            type="button"
            variant={tecnologia === 'FDM_FILAMENTO' ? 'cyan' : 'secondary'}
            size="sm"
            style={{ padding: '8px 10px', fontWeight: 700 }}
            onClick={() => setTecnologia && setTecnologia('FDM_FILAMENTO')}
          >
            🧵 FDM Filamento
          </WjgButton>

          <WjgButton
            type="button"
            variant={tecnologia === 'CORTE_LASER' || tecnologia === 'GRABADO_LASER' ? 'cyan' : 'secondary'}
            size="sm"
            style={{ padding: '8px 10px', fontWeight: 700 }}
            onClick={() => setTecnologia && setTecnologia('CORTE_LASER')}
          >
            ⚡ Corte Láser
          </WjgButton>

          <WjgButton
            type="button"
            variant={tecnologia === 'CNC_ROUTER' ? 'cyan' : 'secondary'}
            size="sm"
            style={{ padding: '8px 10px', fontWeight: 700 }}
            onClick={() => setTecnologia && setTecnologia('CNC_ROUTER')}
          >
            🪵 Router CNC
          </WjgButton>
        </div>
      </div>

      {/* 1. MODO SLA RESINA */}
      {tecnologia === 'SLA_RESINA' && (
        <>
          {/* Selector de Modo de Resina */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <label className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Scale size={14} color="var(--brand-cyan)" />
              Cálculo de Consumo de Resina
            </label>
            <div style={{ display: 'flex', gap: '6px' }}>
              <WjgButton
                type="button"
                variant={modoCalculoResina === 'volumen' ? 'cyan' : 'secondary'}
                size="sm"
                onClick={() => setModoCalculoResina('volumen')}
              >
                Por Volumen (X×Y×Z)
              </WjgButton>
              <WjgButton
                type="button"
                variant={modoCalculoResina === 'manual' ? 'cyan' : 'secondary'}
                size="sm"
                onClick={() => setModoCalculoResina('manual')}
              >
                Gramos Exactos (Slicer)
              </WjgButton>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'flex-end' }}>
            <div>
              <label className="form-label">Tipo de Resina</label>
              <WjgSelect
                value={resinaId}
                onChange={setResinaId}
                placeholder="Seleccionar resina..."
                options={resinas.map(r => ({
                  value: r.id,
                  label: `${r.tipo} (${r.color})`,
                  subtitle: `$${r.precio_compra.toLocaleString('es-CO')} COP • $${r.costo_gramo}/g`,
                }))}
              />
            </div>

            {modoCalculoResina === 'manual' && (
              <div>
                <WjgNumberInput
                  label="Peso Slicer (Gramos)"
                  value={pesoResinaManualG}
                  onChange={setPesoResinaManualG}
                  baseValue={0}
                  min={0}
                  placeholder="0"
                  unit="g"
                />
              </div>
            )}

            <div>
              <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>% Merma Resina</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--brand-cyan)' }}>Lavado / Tina</span>
              </label>
              <WjgNumberInput
                value={mermaPorcentajeResina}
                onChange={val => setMermaPorcentajeResina?.(val)}
                baseValue={0}
                min={0}
                placeholder="10"
                unit="%"
              />
            </div>
          </div>

          {/* Selector de Estructura y Vaciado */}
          {modoCalculoResina === 'volumen' && (
            <div style={{ marginTop: '12px', background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  Estructura Interna del Modelo
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <WjgButton
                    type="button"
                    variant={tipoEstructura === 'solido' ? 'cyan' : 'secondary'}
                    size="sm"
                    style={{ fontSize: '0.72rem', padding: '2px 8px', minHeight: '30px' }}
                    onClick={() => setTipoEstructura('solido')}
                  >
                    Sólido (100%)
                  </WjgButton>
                  <WjgButton
                    type="button"
                    variant={tipoEstructura === 'ahuecado' ? 'cyan' : 'secondary'}
                    size="sm"
                    style={{ fontSize: '0.72rem', padding: '2px 8px', minHeight: '30px' }}
                    onClick={() => setTipoEstructura('ahuecado')}
                  >
                    Ahuecado / Vaciado
                  </WjgButton>
                </div>
              </div>

              {tipoEstructura === 'ahuecado' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Porcentaje estimado de masa efectiva:</span>
                    <input 
                      type="range"
                      min="15"
                      max="70"
                      step="5"
                      value={porcentajeRelleno}
                      onChange={e => setPorcentajeRelleno(parseInt(e.target.value) || 35)}
                      style={{ accentColor: 'var(--brand-cyan)', width: '120px' }}
                    />
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-cyan)' }}>{porcentajeRelleno}%</span>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: 'var(--wjg-tone-warning-text)', margin: 0 }}>
                    🏺 <strong>Modo Ahuecado:</strong> Asume pieza vaciada en Chitubox/Lychee con pared de 2mm (~{porcentajeRelleno}% de material).
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Proceso 1: Impresora 3D Principal */}
          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--brand-cyan)' }}>
                🖨️ Proceso 1: Impresión 3D SLA
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <WjgButton
                  type="button"
                  variant={tiempoImpresionModo === 'auto' ? 'cyan' : 'secondary'}
                  size="sm"
                  style={{ fontSize: '0.7rem', padding: '2px 8px', minHeight: '28px' }}
                  onClick={() => setTiempoImpresionModo('auto')}
                >
                  ⚡ Auto ({Math.round((altoMm / (resinaActual?.velocidad_impresion_mm_h || 20)) * 60)} min)
                </WjgButton>
                <WjgButton
                  type="button"
                  variant={tiempoImpresionModo === 'manual' ? 'cyan' : 'secondary'}
                  size="sm"
                  style={{ fontSize: '0.7rem', padding: '2px 8px', minHeight: '28px' }}
                  onClick={() => {
                    if (tiempoImpresionModo !== 'manual' && (!tiempoImpresionManualMin || tiempoImpresionManualMin <= 0)) {
                      setTiempoImpresionManualMin(Math.max(1, Math.round(calculoEnVivo?.tiempo_impresion_min || ((altoMm / (resinaActual?.velocidad_impresion_mm_h || 20)) * 60))));
                    }
                    setTiempoImpresionModo('manual');
                  }}
                >
                  ✏️ Manual (Slicer)
                </WjgButton>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'flex-end' }}>
              <div>
                <label className="form-label">Impresora 3D SLA</label>
                <WjgSelect
                  value={maquinaId}
                  onChange={val => (onSelectMaquina ? onSelectMaquina(val) : setMaquinaId(val))}
                  placeholder="Seleccionar impresora SLA..."
                  options={maquinasSLAParaSelect.map(m => ({
                    value: m.id,
                    label: `${m.nombre} (${m.tipo})`,
                    subtitle: `Consumo: ${m.consumo_kwh} kW/h • $${m.costo_minuto.toFixed(2)}/min`,
                  }))}
                />
              </div>

              <div>
                <WjgNumberInput
                  label="Tiempo Estimado Slicer"
                  value={
                    tiempoImpresionModo === 'manual'
                      ? tiempoImpresionManualMin
                      : Math.round(calculoEnVivo?.tiempo_impresion_min || ((altoMm / (resinaActual?.velocidad_impresion_mm_h || 20)) * 60))
                  }
                  onChange={val => {
                    setTiempoImpresionModo('manual');
                    setTiempoImpresionManualMin(val);
                  }}
                  baseValue={0}
                  min={1}
                  integer
                  placeholder="Minutos"
                  unit="min"
                />
              </div>
            </div>

            {(() => {
              const minsSLA = Math.round(
                calculoEnVivo?.tiempo_impresion_min ||
                (tiempoImpresionModo === 'manual' ? tiempoImpresionManualMin : (altoMm / (resinaActual?.velocidad_impresion_mm_h || 20)) * 60)
              );
              return (
                <div style={{ fontSize: '0.74rem', color: 'var(--wjg-tone-cyan-text)', background: 'var(--wjg-tone-cyan-bg)', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--wjg-tone-cyan-border)', display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '10px' }}>
                  <div>
                    💡 <strong>Desglose SLA 3DPCC:</strong> {Math.floor(minsSLA / 60)}h {minsSLA % 60}m ({minsSLA} min) en {maquinaActual?.nombre || 'SLA'} •{' '}
                    {tiempoImpresionModo === 'auto'
                      ? `Auto por Z (${altoMm} mm ÷ ${resinaActual?.velocidad_impresion_mm_h || 20} mm/h)`
                      : 'Tiempo Slicer Manual'}
                  </div>
                  <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', color: 'var(--text-main)', marginTop: '2px' }}>
                    <span>🧪 Resina: ${(calculoEnVivo?.costo_resina || 0).toLocaleString('es-CO')} COP ({(calculoEnVivo?.peso_estimado_g || 0).toFixed(1)}g + {mermaPorcentajeResina}% merma)</span>
                    <span>⚡ Energía: ${(calculoEnVivo?.costo_energia || 0).toLocaleString('es-CO')} COP</span>
                    <span>🔧 FEP/LCD: ${(calculoEnVivo?.costo_repuestos_maquina || 0).toLocaleString('es-CO')} COP</span>
                    <span>🧼 Lavado/Curado UV: ${(calculoEnVivo?.costo_curado || 0).toLocaleString('es-CO')} COP</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {(modoVista === 'avanzado' || consumiblesSlaExtra > 0) && setConsumiblesSlaExtra && (
            <div style={{ marginTop: '10px', background: 'rgba(6, 182, 212, 0.06)', border: '1px solid rgba(6, 182, 212, 0.25)', borderRadius: '10px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                🧤 <strong style={{ color: '#22d3ee' }}>Consumibles SLA por impresión</strong> (guantes nitrilo, papel, filtros 190µm)
              </div>
              <WjgNumberInput
                value={consumiblesSlaExtra}
                onChange={setConsumiblesSlaExtra}
                baseValue={0}
                min={0}
                placeholder="1500"
                unit="COP"
                style={{ width: '150px' }}
              />
            </div>
          )}
        </>
      )}

      {/* 2. MODO FDM FILAMENTO */}
      {tecnologia === 'FDM_FILAMENTO' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Dropzone rápido .gcode */}
          {onImportGCode && (
            <div
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) onImportGCode(file);
              }}
              onClick={() => gcodeInputRef.current?.click()}
              style={{
                border: '1px dashed rgba(56, 189, 248, 0.45)',
                background: 'rgba(56, 189, 248, 0.06)',
                borderRadius: '10px',
                padding: '10px 14px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Upload size={16} color="var(--brand-cyan)" />
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    Importar archivo Slicer (.3mf / .gcode / Bambu / Orca / Cura)
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {gcodeInfo ? `✓ Leído: ${gcodeInfo}` : 'Arrastra o toca aquí para cargar gramos, purga AMS y tiempo exacto automáticamente'}
                  </div>
                </div>
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  minHeight: '32px',
                  padding: '4px 10px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-main)'
                }}
              >
                Elegir archivo
              </span>
              <input
                ref={gcodeInputRef}
                type="file"
                accept=".gcode,.gco,.g,.bgcode,.3mf,.ctb,.goo,.pwmb,.pm5s,.pwmo,.photon"
                style={{ display: 'none' }}
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) onImportGCode(file);
                  e.target.value = '';
                }}
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label className="form-label" style={{ margin: 0 }}>Bobina de Filamento</label>
                <span style={{ fontSize: '0.7rem', color: 'var(--brand-cyan)' }}>
                  {filamentos.length} en inventario
                </span>
              </div>
              <WjgSelect
                value={filamentoId || (filamentos[0]?.id || '')}
                onChange={val => setFilamentoId && setFilamentoId(val)}
                placeholder="Seleccionar filamento..."
                options={
                  filamentosOrdenados && filamentosOrdenados.length > 0
                    ? filamentosOrdenados.map(f => ({
                        value: f.id,
                        label: `${f.marca} ${f.tipo} (${f.color})`,
                        subtitle: `$${f.costo_gramo}/g • Stock: ${f.stock_actual_g || 1000}g`,
                      }))
                    : [{ value: '', label: 'No hay filamentos cargados en catálogo', disabled: true }]
                }
              />
            </div>

            <div>
              <WjgNumberInput
                label="Peso Slicer (Gramos)"
                value={pesoFilamentoG}
                onChange={val => setPesoFilamentoG?.(val)}
                baseValue={0}
                min={0}
                placeholder="0"
                unit="g"
              />
            </div>

            <div>
              <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>% Merma / Soportes</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--brand-cyan)' }}>Desperdicio</span>
              </label>
              <WjgNumberInput
                value={mermaPorcentajeFdm}
                onChange={val => setMermaPorcentajeFdm?.(val)}
                baseValue={0}
                min={0}
                placeholder="5"
                unit="%"
              />
            </div>

            <div>
              <WjgNumberInput
                label="Costo Rollo Filamento"
                value={filamentoActual ? Math.round(filamentoActual.costo_gramo * 1000) : costoRolloKg}
                onChange={val => setCostoRolloKg?.(val)}
                baseValue={0}
                min={0}
                readOnly={Boolean(filamentoActual)}
                placeholder="COP por kg"
                unit="$/kg"
                inputStyle={filamentoActual ? { background: 'rgba(255,255,255,0.04)', color: 'var(--text-muted)' } : undefined}
              />
            </div>
          </div>

          {/* Multicolor / Bambu AMS */}
          {setAmsActivo && (
            <div style={{
              background: amsActivo ? 'rgba(139, 92, 246, 0.08)' : 'rgba(255,255,255,0.02)',
              border: `1px solid ${amsActivo ? 'rgba(139, 92, 246, 0.35)' : 'rgba(255,255,255,0.07)'}`,
              borderRadius: '10px',
              padding: '10px 12px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, color: amsActivo ? 'var(--wjg-tone-purple-text)' : 'var(--text-muted)' }}>
                  <input
                    type="checkbox"
                    checked={amsActivo}
                    onChange={e => setAmsActivo(e.target.checked)}
                    style={{ accentColor: '#8b5cf6', width: '16px', height: '16px' }}
                  />
                  <Layers size={14} color={amsActivo ? 'var(--wjg-tone-purple-accent)' : 'var(--text-muted)'} />
                  <span>Impresión Multicolor / Bambu AMS (Purga + Torre)</span>
                </label>
                {amsActivo && (
                  <span style={{ fontSize: '0.74rem', color: 'var(--wjg-tone-purple-text)', fontWeight: 700 }} className="tabular-nums">
                    Purga estimada: +{calculoEnVivo?.ams_purga_gramos ?? Math.round((pesoFilamentoG * amsPurgaPct) / 100)} g
                  </span>
                )}
              </div>

              {amsActivo && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', marginTop: '10px' }}>
                  <div>
                    <label className="form-label">Colores AMS</label>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[2, 4, 8].map(c => (
                        <WjgButton
                          key={c}
                          type="button"
                          variant={amsColores === c ? 'cyan' : 'secondary'}
                          size="sm"
                          style={{ flex: 1, minHeight: '34px', padding: '2px' }}
                          onClick={() => setAmsColores?.(c)}
                        >
                          {c} col.
                        </WjgButton>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="form-label">Purga % sobre modelo</label>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[20, 45, 90].map(p => (
                        <WjgButton
                          key={p}
                          type="button"
                          variant={amsPurgaPct === p && amsPurgaGramosManual === 0 ? 'primary' : 'secondary'}
                          size="sm"
                          style={{ flex: 1, minHeight: '34px', padding: '2px', fontSize: '0.72rem' }}
                          onClick={() => {
                            setAmsPurgaGramosManual?.(0);
                            setAmsPurgaPct?.(p);
                          }}
                        >
                          +{p}%
                        </WjgButton>
                      ))}
                    </div>
                  </div>
                  <div>
                    <WjgNumberInput
                      label="Purga exacta (opcional)"
                      value={amsPurgaGramosManual}
                      onChange={val => setAmsPurgaGramosManual?.(val)}
                      baseValue={0}
                      min={0}
                      placeholder="Auto %"
                      unit="g"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {filamentoActual && (
            <div style={{ display: 'flex', gap: '12px', fontSize: '0.72rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.02)', padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.05)', flexWrap: 'wrap' }}>
              <span>🎨 <strong>Color:</strong> {filamentoActual.color}</span>
              <span>🏷️ <strong>Marca:</strong> {filamentoActual.marca}</span>
              <span>🌡️ <strong>Nozzle:</strong> {filamentoActual.temperatura_nozzle || 215}°C</span>
              <span>🔥 <strong>Bed:</strong> {filamentoActual.temperatura_bed || 60}°C</span>
              <span>📦 <strong>Stock Bodega:</strong> {filamentoActual.stock_actual_g}g</span>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'flex-end' }}>
            <div>
              <label className="form-label">Impresora FDM (Filamento)</label>
              <WjgSelect
                value={maquinaId}
                onChange={val => (onSelectMaquina ? onSelectMaquina(val) : setMaquinaId(val))}
                placeholder="Seleccionar impresora FDM..."
                options={maquinasFDMParaSelect.map(m => ({
                  value: m.id,
                  label: `${m.nombre} (${m.tipo})`,
                  subtitle: `${m.consumo_kwh} kW/h • $${m.costo_minuto.toFixed(2)}/min`,
                }))}
              />
            </div>

            <div>
              <WjgNumberInput
                label="Tiempo Estimado Slicer"
                value={tiempoFDMMin}
                onChange={val => setTiempoFDMMin?.(val)}
                baseValue={0}
                min={1}
                integer
                placeholder="Minutos"
                unit="min"
              />
            </div>
          </div>

          <div style={{ fontSize: '0.74rem', color: 'var(--wjg-tone-cyan-text)', background: 'var(--wjg-tone-cyan-bg)', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--wjg-tone-cyan-border)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <div>
              💡 <strong>Desglose FDM 3DPCC:</strong> {Math.floor(tiempoFDMMin / 60)}h {tiempoFDMMin % 60}m de máquina ({maquinaActual?.nombre || 'FDM'})
            </div>
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', color: 'var(--text-main)', marginTop: '2px' }}>
              <span>🧶 Material: ${(calculoEnVivo?.costo_resina || 0).toLocaleString('es-CO')} COP ({(pesoFilamentoG * (1 + mermaPorcentajeFdm/100)).toFixed(1)}g con {mermaPorcentajeFdm}% merma)</span>
              <span>⚡ Energía: ${(calculoEnVivo?.costo_energia || 0).toLocaleString('es-CO')} COP</span>
              <span>🔧 Boquilla/PEI: ${(calculoEnVivo?.costo_repuestos_maquina || 0).toLocaleString('es-CO')} COP</span>
            </div>
          </div>
        </div>
      )}

      {/* 3. MODO CORTE / GRABADO LÁSER */}
      {(tecnologia === 'CORTE_LASER' || tecnologia === 'GRABADO_LASER') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div>
              <label className="form-label">Tipo de Proceso Láser</label>
              <WjgSelect
                value={tipoProcesoLaser}
                onChange={val => setTipoProcesoLaser && setTipoProcesoLaser(val as any)}
                options={[
                  { value: 'corte', label: 'Corte Vectorial Continuo' },
                  { value: 'grabado', label: 'Grabado Rasterizado / Superficie' },
                  { value: 'ambos', label: 'Corte + Grabado Combinado' },
                ]}
              />
            </div>

            <div>
              <label className="form-label">Material de Lámina</label>
              <WjgSelect
                value={materialLamina}
                onChange={val => setMaterialLamina && setMaterialLamina(val)}
                options={[
                  { value: 'Acrílico Cristal 3mm', label: 'Acrílico Cristal 3mm' },
                  { value: 'Acrílico Cristal 4mm', label: 'Acrílico Cristal 4mm' },
                  { value: 'Acrílico Color 3mm', label: 'Acrílico Color 3mm (Negro / Blanco / Humo)' },
                  { value: 'MDF 3mm', label: 'MDF 3mm' },
                  { value: 'MDF 5.5mm', label: 'MDF 5.5mm' },
                  { value: 'Triplex Pino 4mm', label: 'Triplex Pino 4mm' },
                  { value: 'Cuero Sintético', label: 'Cuero Sintético / Foamy' },
                ]}
              />
            </div>

            <div>
              <WjgNumberInput
                label="Espesor Lámina"
                value={espesorLaminaMm}
                onChange={val => setEspesorLaminaMm?.(val)}
                baseValue={1}
                min={1}
                step="any"
                placeholder="1"
                unit="mm"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'flex-end' }}>
            <div>
              <label className="form-label">Máquina Láser CO₂</label>
              <WjgSelect
                value={maquinaId}
                onChange={setMaquinaId}
                options={maquinas.map(m => ({
                  value: m.id,
                  label: `${m.nombre} (${m.tipo})`,
                }))}
              />
            </div>

            <div>
              <WjgNumberInput
                label="Tiempo Máquina Láser"
                value={tiempoLaserMin}
                onChange={val => setTiempoLaserMin?.(val)}
                baseValue={1}
                min={1}
                integer
                placeholder="1"
                unit="min"
              />
            </div>
          </div>

          <div style={{ fontSize: '0.72rem', color: '#f43f5e', background: 'rgba(244, 63, 94, 0.08)', padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(244, 63, 94, 0.2)' }}>
            ⚡ <strong>Láser:</strong> Proceso {tipoProcesoLaser.toUpperCase()} en {materialLamina} • Tiempo: {tiempoLaserMin} minutos • Amortización de tubo láser + chiller y extracción de humos incluidos.
          </div>
        </div>
      )}

      {/* 4. MODO ROUTER CNC */}
      {tecnologia === 'CNC_ROUTER' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div>
              <label className="form-label">Material de Bloque / Tablero</label>
              <WjgSelect
                value={materialBloque}
                onChange={val => setMaterialBloque && setMaterialBloque(val)}
                options={[
                  { value: 'Madera Cedro / Pino', label: 'Madera Cedro / Pino Macizo' },
                  { value: 'MDF 15mm / 18mm', label: 'MDF 15mm / 18mm Industrial' },
                  { value: 'Nylamid / Poliacetal', label: 'Nylamid / Poliacetal / Delrin' },
                  { value: 'Aluminio 6061', label: 'Aluminio 6061 / Dural' },
                  { value: 'Acrílico Grueso 10mm', label: 'Acrílico 10mm / 15mm' },
                ]}
              />
            </div>

            <div>
              <WjgNumberInput
                label="Costo Material Bloque ($ COP)"
                value={costoBloqueMaterial}
                onChange={val => setCostoBloqueMaterial?.(val)}
                baseValue={0}
                min={0}
                placeholder="0"
                unit="COP"
              />
            </div>

            <div>
              <WjgNumberInput
                label="Tiempo de Mecanizado"
                value={tiempoMecanizadoMin}
                onChange={val => setTiempoMecanizadoMin?.(val)}
                baseValue={1}
                min={1}
                integer
                placeholder="1"
                unit="min"
              />
            </div>
          </div>

          <div style={{ fontSize: '0.72rem', color: '#10b981', background: 'rgba(16, 185, 129, 0.08)', padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            🪵 <strong>Router CNC:</strong> Bloque {materialBloque} • Mecanizado: {tiempoMecanizadoMin} min • Incluye desgaste de fresa y potencia de spindle industrial.
          </div>
        </div>
      )}

    </div>
  );
};
