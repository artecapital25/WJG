import React, { useState, useEffect } from 'react';
import { WjgButton, WjgNumberInput, WjgSelect, toast } from '../ui';
import { Wrench, Plus, Trash2 } from 'lucide-react';
import type { ConfiguracionTaller, RepuestoMaquina } from '../../types';
import { ImageUploadField } from '../common/ImageUploadField';

interface MaquinaModalProps {
  itemEnEdicion: any;
  setItemEnEdicion: React.Dispatch<React.SetStateAction<any>>;
  config: ConfiguracionTaller;
  onSave: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const MaquinaModal: React.FC<MaquinaModalProps> = ({
  itemEnEdicion,
  setItemEnEdicion,
  config,
  onSave,
  onClose
}) => {
  const [nuevoRepuesto, setNuevoRepuesto] = useState({ nombre: '', costo_compra: '', vida_util_horas: '' });
  const [unidadPotencia, setUnidadPotencia] = useState<'W' | 'kW'>('W');

  useEffect(() => {
    setNuevoRepuesto({ nombre: '', costo_compra: '', vida_util_horas: '' });
  }, [itemEnEdicion?.id]);

  const handleAddRepuesto = (preset?: { nombre: string; costo_compra: number; vida_util_horas: number }) => {
    const nombre = preset ? preset.nombre : nuevoRepuesto.nombre.trim();
    const costo = preset ? preset.costo_compra : Number(nuevoRepuesto.costo_compra);
    const horas = preset ? preset.vida_util_horas : Number(nuevoRepuesto.vida_util_horas);

    if (!nombre) {
      toast.error('Indica el nombre del repuesto o componente');
      return;
    }
    if (!costo || costo <= 0) {
      toast.error('Indica el costo de compra del repuesto');
      return;
    }
    if (!horas || horas <= 0) {
      toast.error('Indica la vida útil estimada en horas de impresión');
      return;
    }

    const costo_hora = Number((costo / horas).toFixed(2));
    const costo_minuto = Number((costo / (horas * 60)).toFixed(4));

    const item: RepuestoMaquina = {
      id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      nombre,
      costo_compra: costo,
      vida_util_horas: horas,
      costo_hora,
      costo_minuto,
      activo: true
    };

    const currentRepuestos = Array.isArray(itemEnEdicion?.repuestos) ? itemEnEdicion.repuestos : [];
    setItemEnEdicion({
      ...itemEnEdicion,
      repuestos: [...currentRepuestos, item]
    });
    setNuevoRepuesto({ nombre: '', costo_compra: '', vida_util_horas: '' });
    toast.success(`Repuesto "${nombre}" añadido`);
  };

  const handleRemoveRepuesto = (id: string) => {
    const currentRepuestos = Array.isArray(itemEnEdicion?.repuestos) ? itemEnEdicion.repuestos : [];
    setItemEnEdicion({
      ...itemEnEdicion,
      repuestos: currentRepuestos.filter((r: RepuestoMaquina) => r.id !== id)
    });
  };

  const handleToggleRepuesto = (id: string) => {
    const currentRepuestos = Array.isArray(itemEnEdicion?.repuestos) ? itemEnEdicion.repuestos : [];
    setItemEnEdicion({
      ...itemEnEdicion,
      repuestos: currentRepuestos.map((r: RepuestoMaquina) => r.id === id ? { ...r, activo: !r.activo } : r)
    });
  };


  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>
          {itemEnEdicion.isEdit ? 'Editar' : 'Agregar'} MAQUINA
        </h3>
            {/* FORMULARIO MAQUINARIA */}
            {(
              <form onSubmit={onSave}>
                <ImageUploadField
                  label="Fotografía de la Máquina / Impresora 3D"
                  helperText="Foto de la máquina en el taller para control visual e inventario."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div className="form-group">
                  <label className="form-label">Nombre de la Máquina</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.nombre}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, nombre: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Tipo de Equipo</label>
                    <input 
                      type="text" 
                      list="tipos-maquina-list"
                      className="form-input"
                      value={itemEnEdicion.tipo}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, tipo: e.target.value })}
                      placeholder="Selecciona o escribe el tipo..."
                      required
                    />
                    <datalist id="tipos-maquina-list">
                      <option value="Impresora 3D Resina" />
                      <option value="Impresora 3D Filamento (FDM)" />
                      <option value="Estación de Curado" />
                      <option value="Aerógrafo / Pintura" />
                      <option value="Herramienta Eléctrica" />
                      <option value="Cortadora / Grabadora Láser" />
                      <option value="Horno / Cámara Térmica" />
                      <option value="Pulidora / Desbaste" />
                    </datalist>
                  </div>
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label className="form-label" style={{ margin: 0 }}>
                        Potencia / Consumo
                      </label>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <WjgButton
                          type="button"
                          size="sm"
                          variant={unidadPotencia === 'W' ? 'cyan' : 'secondary'}
                          style={{ padding: '2px 8px', minHeight: '24px', fontSize: '0.68rem' }}
                          onClick={() => setUnidadPotencia('W')}
                        >
                          Watts (W)
                        </WjgButton>
                        <WjgButton
                          type="button"
                          size="sm"
                          variant={unidadPotencia === 'kW' ? 'cyan' : 'secondary'}
                          style={{ padding: '2px 8px', minHeight: '24px', fontSize: '0.68rem' }}
                          onClick={() => setUnidadPotencia('kW')}
                        >
                          kW
                        </WjgButton>
                      </div>
                    </div>
                    <WjgNumberInput
                      value={unidadPotencia === 'W' ? Math.round((Number(itemEnEdicion.consumo_kwh) || 0) * 1000) : itemEnEdicion.consumo_kwh}
                      onChange={val => {
                        const kwh = unidadPotencia === 'W' ? val / 1000 : val;
                        setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: kwh });
                      }}
                      baseValue={0}
                      min={0}
                      step={unidadPotencia === 'W' ? 1 : 0.001}
                      allowZeroSubmit
                      required
                      unit={unidadPotencia === 'W' ? 'W' : 'kW'}
                      unitStyle={{ color: 'var(--brand-cyan)', fontWeight: 700 }}
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--brand-cyan)', display: 'block', marginTop: '2px' }}>
                      ⚡ {Math.round((Number(itemEnEdicion.consumo_kwh) || 0) * 1000)}W = ${(((Number(itemEnEdicion.consumo_kwh) || 0) * (config.tarifa_kwh || 834)) / 60).toFixed(2)}/min luz
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                      <WjgButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        style={{ fontSize: '0.64rem', minHeight: '22px', padding: '1px 6px' }}
                        onClick={() => setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: 0.05 })}
                      >
                        50W (Resina 4K)
                      </WjgButton>
                      <WjgButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        style={{ fontSize: '0.64rem', minHeight: '22px', padding: '1px 6px' }}
                        onClick={() => setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: 0.06 })}
                      >
                        60W (Resina 6K)
                      </WjgButton>
                      <WjgButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        style={{ fontSize: '0.64rem', minHeight: '22px', padding: '1px 6px' }}
                        onClick={() => setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: 0.13 })}
                      >
                        130W (Bambulab)
                      </WjgButton>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 600 }}>Tecnología de Fabricación</label>
                    <WjgSelect
                      value={itemEnEdicion.tecnologia || 'SLA_RESINA'}
                      onChange={(val) => setItemEnEdicion({ ...itemEnEdicion, tecnologia: val })}
                      style={{ borderColor: 'var(--brand-cyan)' }}
                      options={[
                        { value: 'SLA_RESINA', label: '🧪 Impresión 3D Resina (SLA / MSLA)' },
                        { value: 'FDM_FILAMENTO', label: '🧵 Impresión 3D Filamento (FDM / FFF)' },
                        { value: 'CORTE_LASER', label: '⚡ Corte / Grabado Láser' },
                        { value: 'CNC_ROUTER', label: '⚙️ CNC Router / Mecanizado' },
                      ]}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Estado de la Máquina</label>
                    <WjgSelect
                      value={itemEnEdicion.estado || 'Disponible'}
                      onChange={(val) => setItemEnEdicion({ ...itemEnEdicion, estado: val })}
                      options={[
                        { value: 'Disponible', label: '🟢 Disponible para Producción' },
                        { value: 'En Uso', label: '🟡 En Uso' },
                        { value: 'Mantenimiento', label: '🔴 En Mantenimiento' },
                      ]}
                    />
                  </div>
                </div>

                {/* Depreciación y Amortización del Equipo */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginTop: '10px', background: 'var(--bg-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid var(--wjg-tone-cyan-border)' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <WjgNumberInput
                      label={<span style={{ fontSize: '0.74rem' }}>Precio Compra Máquina (COP)</span>}
                      value={itemEnEdicion.precio_compra || 0}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, precio_compra: val })}
                      baseValue={0}
                      min={0}
                      placeholder="Ej: 1800000"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <WjgNumberInput
                      label={<span style={{ fontSize: '0.74rem' }}>Vida Útil Estimada (Horas)</span>}
                      value={itemEnEdicion.vida_util_horas || 0}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, vida_util_horas: val })}
                      baseValue={0}
                      min={0}
                      placeholder="Ej: 4000"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <WjgNumberInput
                      label={<span style={{ fontSize: '0.74rem' }}>Mantenimiento Mensual (COP)</span>}
                      value={itemEnEdicion.mantenimiento_mensual || 0}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, mantenimiento_mensual: val })}
                      baseValue={0}
                      min={0}
                      placeholder="Ej: 35000"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <WjgNumberInput
                      label={<span style={{ fontSize: '0.74rem' }}>Horómetro Acumulado (Horas)</span>}
                      value={itemEnEdicion.horas_acumuladas || 0}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, horas_acumuladas: Math.max(0, val) })}
                      baseValue={0}
                      min={0}
                      step={0.5}
                      unit="h"
                      placeholder="Ej: 120"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0, gridColumn: '1 / -1' }}>
                    <label className="form-label" style={{ fontSize: '0.74rem' }}>Notas de Mantenimiento (opcional)</label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ fontSize: '0.78rem', padding: '6px 10px' }}
                      placeholder="Ej: Último cambio de FEP, lubricación eje Z, calibración..."
                      value={itemEnEdicion.notas_mantenimiento || ''}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, notas_mantenimiento: e.target.value })}
                    />
                  </div>
                  {(Number(itemEnEdicion.precio_compra) > 0 && Number(itemEnEdicion.vida_util_horas) > 0) && (
                    <div style={{ gridColumn: '1 / -1', fontSize: '0.73rem', color: 'var(--brand-cyan)' }}>
                      Depreciación amortizada: <strong>${Math.round(Number(itemEnEdicion.precio_compra) / Number(itemEnEdicion.vida_util_horas)).toLocaleString('es-CO')} COP/h</strong> (${(Number(itemEnEdicion.precio_compra) / (Number(itemEnEdicion.vida_util_horas) * 60)).toFixed(2)}/min)
                    </div>
                  )}
                </div>

                {/* MODULO DE REPUESTOS Y MANTENIMIENTO DENTRO DEL MODAL */}
                {(() => {
                  const consumoKwh = Number(itemEnEdicion.consumo_kwh) || 0.05;
                  const tarifa = config.tarifa_kwh || 834.0;
                  const energiaMin = (consumoKwh * tarifa) / 60;
                  const repuestosList: RepuestoMaquina[] = Array.isArray(itemEnEdicion.repuestos) ? itemEnEdicion.repuestos : [];
                  const repuestosMin = repuestosList
                    .filter(r => r.activo !== false)
                    .reduce((sum, r) => sum + (Number(r.costo_minuto) || 0), 0);
                  const totalMin = energiaMin + repuestosMin;

                  const nomModal = (itemEnEdicion.nombre || '').toLowerCase();
                  const tipoModal = (itemEnEdicion.tipo || '').toLowerCase();
                  const esResinaModal = tipoModal.includes('resina') || nomModal.includes('mono') || nomModal.includes('photon');
                  const esFdmModal = tipoModal.includes('filamento') || tipoModal.includes('fdm') || nomModal.includes('bambu') || nomModal.includes('ender') || nomModal.includes('kobra');

                  return (
                    <div style={{ marginTop: '16px', background: 'var(--bg-elevated)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.9rem', color: 'var(--wjg-tone-warning-text)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Wrench size={15} />
                            Repuestos, Desgaste y Mantenimiento
                          </h4>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Amortización por horas de vida útil sumada a la tarifa de impresión
                          </span>
                        </div>
                      </div>

                      {/* Presets Rápidos Filtrados por Tecnología */}
                      <div style={{ marginBottom: '12px' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
                          PRESETS SUGERIDOS ({esResinaModal ? 'TECNOLOGÍA RESINA' : esFdmModal ? 'TECNOLOGÍA FILAMENTO FDM' : 'GENERAL'}):
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {esResinaModal && (
                            <>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Film FEP / Release Film', costo_compra: 75000, vida_util_horas: 300 })}
                              >
                                + Film FEP ($75k/300h)
                              </WjgButton>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Pantalla LCD Mono 4K/8K', costo_compra: 180000, vida_util_horas: 2000 })}
                              >
                                + Pantalla LCD ($180k/2000h)
                              </WjgButton>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Lubricación & Grasa Eje Z', costo_compra: 20000, vida_util_horas: 400 })}
                              >
                                + Grasa Eje Z ($20k/400h)
                              </WjgButton>
                            </>
                          )}
                          {esFdmModal && (
                            <>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Boquilla / Nozzle Endurecido', costo_compra: 45000, vida_util_horas: 600 })}
                              >
                                + Nozzle FDM ($45k/600h)
                              </WjgButton>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Placa Texturada PEI & Lubricación', costo_compra: 40000, vida_util_horas: 1000 })}
                              >
                                + Placa PEI ($40k/1000h)
                              </WjgButton>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Lubricación & Grasa Eje Z', costo_compra: 20000, vida_util_horas: 400 })}
                              >
                                + Grasa Eje Z ($20k/400h)
                              </WjgButton>
                            </>
                          )}
                          {!esResinaModal && !esFdmModal && (
                            <>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Lámpara UV / Consumible', costo_compra: 40000, vida_util_horas: 1000 })}
                              >
                                + Consumible UV ($40k/1000h)
                              </WjgButton>
                              <WjgButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                style={{ fontSize: '0.7rem', minHeight: '28px', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Mantenimiento & Filtros', costo_compra: 20000, vida_util_horas: 400 })}
                              >
                                + Filtros ($20k/400h)
                              </WjgButton>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Lista de Repuestos */}
                      {repuestosList.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                          {repuestosList.map((r, idx) => (
                            <div 
                              key={r.id || idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '8px 10px',
                                background: 'var(--bg-surface)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: '6px',
                                opacity: r.activo !== false ? 1 : 0.5
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                <input 
                                  type="checkbox"
                                  checked={r.activo !== false}
                                  onChange={() => handleToggleRepuesto(r.id)}
                                  title="Activar o desactivar este repuesto de la tarifa"
                                  style={{ accentColor: 'var(--wjg-tone-warning-accent)', cursor: 'pointer' }}
                                />
                                <div>
                                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>
                                    {r.nombre}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                    ${Number(r.costo_compra || 0).toLocaleString('es-CO')} COP / {r.vida_util_horas} horas
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', maxWidth: '175px' }}>
                                    <span style={{ fontSize: '0.66rem', color: 'var(--text-subtle)', whiteSpace: 'nowrap' }}>Uso actual:</span>
                                    <WjgNumberInput
                                      value={Number(r.horas_acumuladas) || 0}
                                      onChange={val => {
                                        const currentRepuestos = Array.isArray(itemEnEdicion?.repuestos) ? itemEnEdicion.repuestos : [];
                                        setItemEnEdicion({
                                          ...itemEnEdicion,
                                          repuestos: currentRepuestos.map((x: RepuestoMaquina) =>
                                            x.id === r.id ? { ...x, horas_acumuladas: Math.max(0, val) } : x
                                          )
                                        });
                                      }}
                                      baseValue={0}
                                      min={0}
                                      step={0.5}
                                      compact
                                      unit="h"
                                      inputStyle={{ fontSize: '0.7rem', padding: '2px 6px' }}
                                    />
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontSize: '0.78rem', color: 'var(--wjg-tone-warning-text)', fontWeight: 700 }}>
                                    +${(Number(r.costo_minuto) || 0).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/min
                                  </div>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                                    ${Math.round((Number(r.costo_hora) || (Number(r.costo_minuto) || 0) * 60)).toLocaleString('es-CO')}/h
                                  </div>
                                </div>
                                <WjgButton
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  style={{ padding: '3px 6px', minHeight: 'auto' }}
                                  onClick={() => handleRemoveRepuesto(r.id)}
                                  title="Eliminar repuesto"
                                >
                                  <Trash2 size={12} />
                                </WjgButton>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontStyle: 'italic', marginBottom: '10px' }}>
                          Sin repuestos específicos configurados aún. La máquina cobrará únicamente energía eléctrica pura más cualquier tarifa base configurada.
                        </div>
                      )}

                      {/* Mini Formulario */}
                      <div style={{ background: 'var(--bg-surface)', padding: '10px', borderRadius: '6px', border: '1px dashed var(--border-specular)' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
                          + Agregar Repuesto Personalizado
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '6px', alignItems: 'center' }}>
                          <input 
                            type="text"
                            className="form-input"
                            style={{ fontSize: '0.75rem', padding: '6px 8px' }}
                            placeholder="Nombre componente..."
                            value={nuevoRepuesto.nombre}
                            onChange={e => setNuevoRepuesto({ ...nuevoRepuesto, nombre: e.target.value })}
                          />
                          <WjgNumberInput
                            value={nuevoRepuesto.costo_compra === '' ? 0 : Number(nuevoRepuesto.costo_compra)}
                            onChange={val => setNuevoRepuesto({ ...nuevoRepuesto, costo_compra: val === 0 ? '' : String(val) })}
                            baseValue={0}
                            min={0}
                            compact
                            placeholder="Costo COP"
                            inputStyle={{ fontSize: '0.75rem' }}
                          />
                          <WjgNumberInput
                            value={nuevoRepuesto.vida_util_horas === '' ? 0 : Number(nuevoRepuesto.vida_util_horas)}
                            onChange={val => setNuevoRepuesto({ ...nuevoRepuesto, vida_util_horas: val === 0 ? '' : String(val) })}
                            baseValue={0}
                            min={0}
                            compact
                            placeholder="Horas uso"
                            inputStyle={{ fontSize: '0.75rem' }}
                          />
                          <WjgButton
                            type="button"
                            variant="secondary"
                            size="sm"
                            leftIcon={<Plus size={12} />}
                            style={{ fontSize: '0.75rem', padding: '6px 10px', whiteSpace: 'nowrap' }}
                            onClick={() => handleAddRepuesto()}
                          >
                            Agregar
                          </WjgButton>
                        </div>
                      </div>

                      {/* Resumen Total */}
                      <div style={{ marginTop: '12px', padding: '10px 12px', background: 'var(--wjg-tone-cyan-bg)', borderRadius: '6px', border: '1px solid var(--wjg-tone-cyan-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            ⚡ Energía: <strong style={{ color: 'var(--brand-cyan)' }}>${energiaMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/min</strong> + 🛠️ Repuestos: <strong style={{ color: 'var(--wjg-tone-warning-text)' }}>${repuestosMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/min</strong>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '2px' }}>
                            Tarifa por hora: <strong style={{ color: 'var(--text-main)' }}>${Math.round(totalMin * 60).toLocaleString('es-CO')} COP/hora</strong>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Tarifa Minuto Total:</div>
                          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>
                            ${totalMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP/min
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <WjgButton type="submit" variant="primary" style={{ flex: 1 }}>Guardar Máquina</WjgButton>
                  <WjgButton type="button" variant="secondary" onClick={() => onClose()}>Cancelar</WjgButton>
                </div>
              </form>
            )}
      </div>
    </div>
  );
};
