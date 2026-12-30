import React, { useState, useMemo } from 'react';
import { 
  X, 
  FlaskConical, 
  Trash2, 
  CheckCircle
} from 'lucide-react';
import { 
  RegistroProduccionInterna, 
  MotivoProduccionInterna, 
  TecnologiaFabricacion, 
  Filamento, 
  Resina, 
  Maquina, 
  ConfiguracionTaller 
} from '../../types';
import { WjgButton, WjgNumberInput, WjgSelect } from '../ui';

interface ModalProduccionInternaProps {
  isOpen: boolean;
  onClose: () => void;
  filamentos: Filamento[];
  resinas: Resina[];
  maquinas: Maquina[];
  config: ConfiguracionTaller;
  producciones: RegistroProduccionInterna[];
  onGuardarProduccion: (registro: RegistroProduccionInterna, descontarStock: boolean) => void;
  onEliminarProduccion: (id: string) => void;
}

const MOTIVOS_CONFIG: Record<MotivoProduccionInterna, { label: string; icon: string; color: string; desc: string }> = {
  EXHIBICION: {
    label: 'Exhibición / Vitrina',
    icon: '✨',
    color: '#38bdf8',
    desc: 'Piezas terminadas para mostrario comercial, ferias o vitrina física.'
  },
  PRUEBA_CALIBRACION: {
    label: 'Prueba / Calibración',
    icon: '🎯',
    color: '#a855f7',
    desc: 'Cubos de calibración, pruebas de tolerancia, temperatura o retracción.'
  },
  MUESTRA_COMERCIAL: {
    label: 'Muestra Cliente',
    icon: '🤝',
    color: '#10b981',
    desc: 'Muestras de color, material o prototipos entregados sin costo al cliente.'
  },
  DESARROLLO_INTERNO: {
    label: 'Desarrollo / I+D',
    icon: '💡',
    color: '#eab308',
    desc: 'Mejoras de taller, adaptadores, soportes de herramientas o prototipos.'
  },
  DESPERDICIO_FALLA: {
    label: 'Falla / Desperdicio',
    icon: '⚠️',
    color: '#ef4444',
    desc: 'Impresiones fallidas, cortes de luz o piezas desechadas por calidad.'
  }
};

export const ModalProduccionInterna: React.FC<ModalProduccionInternaProps> = ({
  isOpen,
  onClose,
  filamentos,
  resinas,
  maquinas,
  config,
  producciones,
  onGuardarProduccion,
  onEliminarProduccion
}) => {
  const [tab, setTab] = useState<'nuevo' | 'historial'>('nuevo');
  
  // Form State
  const [nombrePieza, setNombrePieza] = useState('');
  const [motivo, setMotivo] = useState<MotivoProduccionInterna>('EXHIBICION');
  const [tecnologia, setTecnologia] = useState<TecnologiaFabricacion>('FDM_FILAMENTO');
  const [maquinaId, setMaquinaId] = useState('');
  const [materialId, setMaterialId] = useState('');
  const [pesoConsumidoG, setPesoConsumidoG] = useState<number>(30);
  const [tiempoMinutos, setTiempoMinutos] = useState<number>(90);
  const [responsable, setResponsable] = useState('Germán');
  const [notas, setNotas] = useState('');
  const [descontarStock, setDescontarStock] = useState<boolean>(true);

  // Filtrado de máquinas y materiales según tecnología
  const maquinasDisponibles = useMemo(() => {
    return maquinas.filter(m => {
      if (tecnologia === 'FDM_FILAMENTO') {
        return m.tecnologia === 'FDM_FILAMENTO' || m.tipo.toLowerCase().includes('filamento') || m.nombre.toLowerCase().includes('bambu');
      }
      return m.tecnologia === 'SLA_RESINA' || m.tipo.toLowerCase().includes('resina') || m.nombre.toLowerCase().includes('mono');
    });
  }, [maquinas, tecnologia]);

  // Selección automática de máquina si cambia tecnología
  React.useEffect(() => {
    if (maquinasDisponibles.length > 0 && (!maquinaId || !maquinasDisponibles.some(m => m.id === maquinaId))) {
      setMaquinaId(maquinasDisponibles[0].id);
    }
  }, [maquinasDisponibles, maquinaId]);

  // Material seleccionado
  const materialSeleccionado = useMemo(() => {
    if (tecnologia === 'FDM_FILAMENTO') {
      return filamentos.find(f => f.id === materialId) || filamentos[0];
    }
    return resinas.find(r => r.id === materialId) || resinas[0];
  }, [tecnologia, materialId, filamentos, resinas]);

  React.useEffect(() => {
    if (materialSeleccionado && materialSeleccionado.id !== materialId) {
      setMaterialId(materialSeleccionado.id);
    }
  }, [materialSeleccionado, materialId]);

  // Cálculo de costos estimados
  const costoEstimado = useMemo(() => {
    let costoMaterial = 0;
    if (tecnologia === 'FDM_FILAMENTO') {
      const fil = materialSeleccionado as Filamento;
      const cG = fil?.costo_gramo || (fil?.precio_compra ? fil.precio_compra / (fil.peso_bobina_g || 1000) : 70);
      costoMaterial = (pesoConsumidoG || 0) * cG;
    } else {
      const res = materialSeleccionado as Resina;
      const cG = res?.costo_gramo || (res?.precio_compra ? res.precio_compra / (res.peso_g || 1000) : 120);
      costoMaterial = (pesoConsumidoG || 0) * cG;
    }

    const maq = maquinas.find(m => m.id === maquinaId);
    const kw = maq?.consumo_kwh || (tecnologia === 'FDM_FILAMENTO' ? 0.13 : 0.05);
    const horas = (tiempoMinutos || 0) / 60;
    const costoLuz = kw * horas * (config.tarifa_kwh || 834);
    
    return Math.round(costoMaterial + costoLuz);
  }, [tecnologia, materialSeleccionado, pesoConsumidoG, maquinaId, maquinas, tiempoMinutos, config.tarifa_kwh]);

  // Métricas históricas
  const metricas = useMemo(() => {
    const totalPiezas = producciones.length;
    const totalGramos = producciones.reduce((sum, p) => sum + (p.peso_consumido_g || 0), 0);
    const totalCosto = producciones.reduce((sum, p) => sum + (p.costo_total_estimado || 0), 0);
    return { totalPiezas, totalGramos, totalCosto };
  }, [producciones]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombrePieza.trim()) {
      alert('Por favor ingresa un nombre para la pieza.');
      return;
    }

    const maq = maquinas.find(m => m.id === maquinaId);
    const matNombre = tecnologia === 'FDM_FILAMENTO' 
      ? `${(materialSeleccionado as Filamento)?.marca || ''} ${(materialSeleccionado as Filamento)?.tipo || ''} ${(materialSeleccionado as Filamento)?.color || ''}`.trim()
      : `${(materialSeleccionado as Resina)?.marca || ''} ${(materialSeleccionado as Resina)?.tipo || ''} ${(materialSeleccionado as Resina)?.color || ''}`.trim();

    const nuevoRegistro: RegistroProduccionInterna = {
      id: `prod-int-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      nombre_pieza: nombrePieza.trim(),
      motivo,
      tecnologia,
      material_id: materialId,
      material_nombre: matNombre || 'Material Taller',
      peso_consumido_g: Number(pesoConsumidoG) || 0,
      tiempo_minutos: Number(tiempoMinutos) || 0,
      costo_total_estimado: costoEstimado,
      maquina_id: maquinaId,
      maquina_nombre: maq?.nombre || 'Impresora Taller',
      fecha: new Date().toISOString(),
      responsable,
      notas: notas.trim() || undefined
    };

    onGuardarProduccion(nuevoRegistro, descontarStock);
    setNombrePieza('');
    setNotas('');
    setTab('historial');
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }}>
      <div 
        className="modal-container"
        style={{
          maxWidth: '750px',
          width: '95%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-surface)',
          border: '1px solid var(--wjg-tone-cyan-border)',
          boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
          borderRadius: '16px'
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px 20px',
          borderBottom: '1px solid var(--border-subtle)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              background: 'var(--wjg-tone-cyan-bg)',
              padding: '8px',
              borderRadius: '10px',
              border: '1px solid var(--wjg-tone-cyan-border)'
            }}>
              <FlaskConical size={22} color="var(--brand-cyan)" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Producción Interna, Pruebas & Exhibición
              </h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Registro y costeo de piezas no comerciales con descuento automático de bodega.
              </p>
            </div>
          </div>
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            aria-label="Cerrar modal"
            style={{ borderRadius: '50%', width: '34px', height: '34px', minHeight: '34px', padding: 0 }}
          >
            <X size={18} />
          </WjgButton>
        </div>

        {/* Subtabs */}
        <div style={{
          display: 'flex',
          gap: '8px',
          padding: '10px 20px',
          background: 'var(--bg-elevated)',
          borderBottom: '1px solid var(--border-subtle)'
        }}>
          <WjgButton
            type="button"
            variant={tab === 'nuevo' ? 'primary' : 'secondary'}
            size="sm"
            style={{ padding: '6px 14px' }}
            onClick={() => setTab('nuevo')}
          >
            ➕ Nuevo Registro
          </WjgButton>
          <WjgButton
            type="button"
            variant={tab === 'historial' ? 'cyan' : 'secondary'}
            size="sm"
            style={{ padding: '6px 14px' }}
            onClick={() => setTab('historial')}
          >
            📜 Historial & Gastos ({producciones.length})
          </WjgButton>
        </div>

        {/* Contenido Scrollable */}
        <div style={{ overflowY: 'auto', padding: '20px', flex: 1 }}>
          {tab === 'nuevo' ? (
            <form onSubmit={handleSubmit}>
              {/* Motivo Selector */}
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '6px' }}>
                  Motivo de la Producción
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
                  {(Object.keys(MOTIVOS_CONFIG) as MotivoProduccionInterna[]).map(key => {
                    const cfg = MOTIVOS_CONFIG[key];
                    const isSelected = motivo === key;
                    return (
                      <button
                        type="button"
                        key={key}
                        onClick={() => setMotivo(key)}
                        style={{
                          background: isSelected ? `${cfg.color}22` : 'var(--bg-elevated)',
                          border: `1px solid ${isSelected ? cfg.color : 'var(--border-subtle)'}`,
                          borderRadius: '8px',
                          padding: '8px',
                          textAlign: 'left',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontSize: '1.1rem', marginBottom: '4px' }}>{cfg.icon}</div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: isSelected ? cfg.color : 'var(--text-main)' }}>
                          {cfg.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '6px', fontStyle: 'italic' }}>
                  💡 {MOTIVOS_CONFIG[motivo].desc}
                </div>
              </div>

              {/* Nombre de la Pieza */}
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ fontWeight: 700 }}>Nombre de la Pieza / Modelo</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej: Busto Spider-Man Vitrina 12cm / Torre de Calibración PLA / Base Lámpara"
                  value={nombrePieza}
                  onChange={e => setNombrePieza(e.target.value)}
                  required
                />
              </div>

              {/* Grid Tecnología & Máquina */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>Tecnología de Fabricación</label>
                  <WjgSelect
                    value={tecnologia}
                    onChange={(val) => {
                      const t = val as TecnologiaFabricacion;
                      setTecnologia(t);
                      if (t === 'FDM_FILAMENTO' && filamentos.length > 0) setMaterialId(filamentos[0].id);
                      if (t === 'SLA_RESINA' && resinas.length > 0) setMaterialId(resinas[0].id);
                    }}
                    options={[
                      { value: 'FDM_FILAMENTO', label: '🧵 Filamento (FDM / FFF)' },
                      { value: 'SLA_RESINA', label: '🧪 Resina (SLA / MSLA)' },
                    ]}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>Impresora Asignada</label>
                  <WjgSelect
                    value={maquinaId}
                    onChange={setMaquinaId}
                    options={maquinasDisponibles.map(m => ({
                      value: m.id,
                      label: `${m.nombre} (${m.tipo})`,
                    }))}
                  />
                </div>
              </div>

              {/* Selector de Material con Stock en Vivo */}
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ fontWeight: 700 }}>
                  {tecnologia === 'FDM_FILAMENTO' ? 'Carrete de Filamento' : 'Botella de Resina'}
                </label>
                <WjgSelect
                  value={materialId}
                  onChange={setMaterialId}
                  style={{ borderColor: '#38bdf8' }}
                  options={
                    tecnologia === 'FDM_FILAMENTO'
                      ? filamentos.map(f => ({
                          value: f.id,
                          label: `${f.marca} ${f.tipo} - ${f.color}`,
                          subtitle: `Bodega: ${Math.round(f.stock_actual_g || 0)}g • $${Math.round(f.costo_gramo || (f.precio_compra / 1000))}/g`,
                        }))
                      : resinas.map(r => ({
                          value: r.id,
                          label: `${r.marca} ${r.tipo} - ${r.color}`,
                          subtitle: `Bodega: ${Math.round(r.peso_g || 0)}g • $${Math.round(r.costo_gramo || (r.precio_compra / 1000))}/g`,
                        }))
                  }
                />
              </div>

              {/* Grid Peso, Tiempo y Responsable */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                <div className="form-group">
                  <WjgNumberInput
                    label={<span style={{ fontWeight: 700 }}>Peso Consumido (g)</span>}
                    value={pesoConsumidoG}
                    onChange={setPesoConsumidoG}
                    baseValue={0}
                    min={1}
                    step={0.5}
                    required
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label={<span style={{ fontWeight: 700 }}>Tiempo Impresión (min)</span>}
                    value={tiempoMinutos}
                    onChange={setTiempoMinutos}
                    baseValue={0}
                    min={1}
                    integer
                    required
                  />
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '2px' }}>
                    {(tiempoMinutos / 60).toFixed(1)} horas
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>Responsable</label>
                  <WjgSelect
                    value={responsable}
                    onChange={setResponsable}
                    options={[
                      { value: 'Germán', label: 'Germán' },
                      { value: 'Juan', label: 'Juan' },
                      { value: 'Taller WJGEEKS', label: 'Taller WJGEEKS' },
                    ]}
                  />
                </div>
              </div>

              {/* Checkbox Descuento Automático de Bodega */}
              <div style={{
                background: 'var(--wjg-tone-cyan-bg)',
                border: '1px solid var(--wjg-tone-cyan-border)',
                borderRadius: '8px',
                padding: '12px',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <input
                  type="checkbox"
                  id="chk-descontar-bodega"
                  checked={descontarStock}
                  onChange={e => setDescontarStock(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--brand-cyan)', cursor: 'pointer' }}
                />
                <label htmlFor="chk-descontar-bodega" style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-main)', cursor: 'pointer' }}>
                  <strong>Descontar {pesoConsumidoG}g automáticamente de bodega</strong>
                  <span style={{ display: 'block', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Mantiene el inventario real y exacto sin descuadres en rollos ni botellas.
                  </span>
                </label>
              </div>

              {/* Costo Resumen Card */}
              <div style={{
                background: 'var(--wjg-tone-warning-bg)',
                border: '1px solid var(--wjg-tone-warning-border)',
                borderRadius: '10px',
                padding: '12px 16px',
                marginBottom: '16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--wjg-tone-warning-text)', fontWeight: 700 }}>
                    Costo Interno Absorbido por Taller
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Material (${costoEstimado.toLocaleString('es-CO')}) + Energía eléctrica
                  </div>
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--wjg-tone-warning-text)' }}>
                  ${costoEstimado.toLocaleString('es-CO')} COP
                </div>
              </div>

              {/* Botones de acción */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <WjgButton
                  type="button"
                  variant="secondary"
                  onClick={onClose}
                >
                  Cancelar
                </WjgButton>
                <WjgButton
                  type="submit"
                  variant="save"
                  leftIcon={<CheckCircle size={16} />}
                  style={{ padding: '10px 20px' }}
                >
                  Guardar y Descontar Insumos
                </WjgButton>
              </div>
            </form>
          ) : (
            <div>
              {/* Tarjetas Métricas */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '16px' }}>
                <div style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  padding: '12px',
                  borderRadius: '8px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Piezas Producidas</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>{metricas.totalPiezas}</div>
                </div>

                <div style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  padding: '12px',
                  borderRadius: '8px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Gramos Consumidos</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent-purple)' }}>{Math.round(metricas.totalGramos)}g</div>
                </div>

                <div style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  padding: '12px',
                  borderRadius: '8px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Gasto Absorbido</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--wjg-tone-warning-text)' }}>
                    ${metricas.totalCosto.toLocaleString('es-CO')}
                  </div>
                </div>
              </div>

              {/* Lista de Registros */}
              {producciones.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-subtle)' }}>
                  <FlaskConical size={36} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                  <p>Aún no hay registros de producción interna ni pruebas.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {producciones.map(p => {
                    const cfg = MOTIVOS_CONFIG[p.motivo] || MOTIVOS_CONFIG.EXHIBICION;
                    return (
                      <div
                        key={p.id}
                        style={{
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          padding: '12px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '10px'
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <span style={{
                              background: `${cfg.color}22`,
                              color: cfg.color,
                              border: `1px solid ${cfg.color}44`,
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              padding: '2px 6px',
                              borderRadius: '4px'
                            }}>
                              {cfg.icon} {cfg.label}
                            </span>
                            <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-main)' }}>
                              {p.nombre_pieza}
                            </span>
                          </div>

                          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            <span>🧵 {p.material_nombre}</span>
                            <span>⚖️ {p.peso_consumido_g}g</span>
                            <span>⏱️ {p.tiempo_minutos} min</span>
                            <span>👤 {p.responsable}</span>
                            <span>📅 {new Date(p.fecha).toLocaleDateString('es-CO')}</span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Costo Taller</div>
                            <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--wjg-tone-warning-text)' }}>
                              ${p.costo_total_estimado.toLocaleString('es-CO')}
                            </div>
                          </div>
                          <WjgButton
                            type="button"
                            variant="danger"
                            size="sm"
                            style={{ padding: '6px' }}
                            aria-label={`Eliminar ${p.nombre_pieza}`}
                            onClick={() => {
                              if (confirm(`¿Eliminar el registro de ${p.nombre_pieza}?`)) {
                                onEliminarProduccion(p.id);
                              }
                            }}
                            title="Eliminar registro"
                          >
                            <Trash2 size={14} />
                          </WjgButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
