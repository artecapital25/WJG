import React from 'react';
import { WjgButton, WjgNumberInput, WjgSelect } from '../ui';
import type { Resina, Filamento, Insumo } from '../../types';
import { ImageUploadField } from '../common/ImageUploadField';

interface MaterialModalsProps {
  modalType: 'resina' | 'filamento' | 'insumo' | null;
  itemEnEdicion: any;
  setItemEnEdicion: React.Dispatch<React.SetStateAction<any>>;
  onSaveResina: (e: React.FormEvent) => void;
  onSaveFilamento: (e: React.FormEvent) => void;
  onSaveInsumo: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const MaterialModals: React.FC<MaterialModalsProps> = ({
  modalType,
  itemEnEdicion,
  setItemEnEdicion,
  onSaveResina,
  onSaveFilamento,
  onSaveInsumo,
  onClose
}) => {
  if (!modalType || !itemEnEdicion) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>
          {itemEnEdicion.isEdit ? 'Editar' : 'Agregar'} {modalType.toUpperCase()}
        </h3>
            {/* FORMULARIO RESINA */}
            {modalType === 'resina' && (
              <form onSubmit={onSaveResina}>
                <ImageUploadField
                  label="Fotografía del Bote o Muestra de Resina"
                  helperText="Sube foto del envase o tómala con la cámara del celular en el taller."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div className="form-group">
                  <label className="form-label">Tipo de Resina (Línea)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.tipo}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, tipo: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Marca</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.marca}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, marca: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Color</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.color}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, color: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Precio Compra Envase ($)"
                      value={itemEnEdicion.precio_compra}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, precio_compra: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Peso del Bote (Gramos)"
                      value={itemEnEdicion.peso_g}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, peso_g: val })}
                      baseValue={1000}
                      min={1}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Densidad (g/cm³)"
                      value={itemEnEdicion.densidad_g_cm3}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, densidad_g_cm3: val })}
                      baseValue={1.13}
                      min={0}
                      step={0.01}
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Velocidad (mm/h)"
                      value={itemEnEdicion.velocidad_impresion_mm_h}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, velocidad_impresion_mm_h: val })}
                      baseValue={20}
                      min={1}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <WjgButton type="submit" variant="primary" style={{ flex: 1 }}>Guardar Resina</WjgButton>
                  <WjgButton type="button" variant="secondary" onClick={() => onClose()}>Cancelar</WjgButton>
                </div>
              </form>
            )}

            {/* FORMULARIO FILAMENTO */}
            {modalType === 'filamento' && (
              <form onSubmit={onSaveFilamento}>
                <ImageUploadField
                  label="Fotografía de la Bobina o Muestra"
                  helperText="Sube foto del carrete o tómala con la cámara en el taller."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Marca *</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.marca}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, marca: e.target.value })}
                      placeholder="eSun, Bambu Lab, Polymaker..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tipo de Filamento *</label>
                    <input 
                      type="text" 
                      list="tipos-filamento-list"
                      className="form-input" 
                      value={itemEnEdicion.tipo}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, tipo: e.target.value })}
                      placeholder="PLA+, PETG, ABS, TPU..."
                      required
                    />
                    <datalist id="tipos-filamento-list">
                      <option value="PLA" />
                      <option value="PLA+" />
                      <option value="PETG" />
                      <option value="ABS" />
                      <option value="TPU 95A" />
                      <option value="ASA" />
                      <option value="NYLON" />
                      <option value="FIBRA_CARBONO" />
                    </datalist>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Color / Tono *</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.color}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, color: e.target.value })}
                      placeholder="Negro, Blanco Frío, Rojo Ferrari..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Stock en Bodega (g)"
                      value={itemEnEdicion.stock_actual_g}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, stock_actual_g: val })}
                      baseValue={0}
                      min={0}
                      unit="g"
                      placeholder="Gramos"
                      allowZeroSubmit
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Precio Compra Rollo (COP) *"
                      value={itemEnEdicion.precio_compra}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, precio_compra: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Peso Total Rollo (g)"
                      value={itemEnEdicion.peso_bobina_g}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, peso_bobina_g: val })}
                      baseValue={1000}
                      min={1}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Temp. Boquilla (°C)"
                      value={itemEnEdicion.temperatura_nozzle}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, temperatura_nozzle: val })}
                      baseValue={215}
                      min={0}
                      integer
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Temp. Cama (°C)"
                      value={itemEnEdicion.temperatura_bed}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, temperatura_bed: val })}
                      baseValue={60}
                      min={0}
                      integer
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Densidad (g/cm³)"
                      value={itemEnEdicion.densidad_g_cm3}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, densidad_g_cm3: val })}
                      baseValue={1.24}
                      min={0}
                      step={0.01}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Enlace de Compra / Reposición</label>
                  <input 
                    type="url" 
                    className="form-input" 
                    value={itemEnEdicion.enlace_compra || ''}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, enlace_compra: e.target.value })}
                    placeholder="https://..."
                  />
                </div>

                <div style={{ padding: '8px 12px', background: 'rgba(56, 189, 248, 0.08)', borderRadius: '6px', border: '1px solid rgba(56, 189, 248, 0.25)', fontSize: '0.8rem', color: '#38bdf8', marginBottom: '12px' }}>
                  💰 <strong>Costo Calculado:</strong> ${(Number(itemEnEdicion.precio_compra || 0) / (Number(itemEnEdicion.peso_bobina_g) || 1000)).toFixed(2)} COP por gramo
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <WjgButton type="submit" variant="primary" style={{ flex: 1 }}>Guardar Filamento</WjgButton>
                  <WjgButton type="button" variant="secondary" onClick={() => onClose()}>Cancelar</WjgButton>
                </div>
              </form>
            )}

            {/* FORMULARIO INSUMO */}
            {modalType === 'insumo' && (
              <form onSubmit={onSaveInsumo}>
                <ImageUploadField
                  label="Fotografía del Insumo (Pescador, Tornillo, Imán, Empaque, etc.)"
                  helperText="Toma foto directa del insumo físico con la cámara del celular o sube una imagen."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div className="form-group">
                  <label className="form-label">Nombre del Insumo</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.nombre}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, nombre: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Categoría</label>
                    <WjgSelect
                      value={itemEnEdicion.categoria}
                      onChange={(val) => setItemEnEdicion({ ...itemEnEdicion, categoria: val })}
                      options={[
                        { value: 'Pintura', label: 'Pintura' },
                        { value: 'Químicos', label: 'Químicos' },
                        { value: 'Bisutería', label: 'Bisutería' },
                        { value: 'Ferretería', label: 'Ferretería' },
                        { value: 'Empaque', label: 'Empaque' },
                        { value: 'Electrónica', label: 'Electrónica' },
                        { value: 'General', label: 'General' },
                      ]}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Marca</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.marca}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, marca: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Costo Total ($ COP)"
                      value={itemEnEdicion.costo_total}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, costo_total: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Presentación (ml, g, rollo, und)"
                      value={itemEnEdicion.presentacion}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, presentacion: val })}
                      baseValue={0.01}
                      min={0.01}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Stock Bodega (Decimal)"
                      value={itemEnEdicion.stock_actual ?? itemEnEdicion.presentacion}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, stock_actual: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      placeholder="Ej: 4.8"
                    />
                  </div>
                </div>

                {/* Configuración de Porcionado / Porcentaje (Uso Interno Taller) */}
                <div style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700, color: '#fbbf24' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(itemEnEdicion.permite_fraccion)}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, permite_fraccion: e.target.checked })}
                    />
                    <span>Permitir consumo porcionado o por porcentaje (ej: 5% o 0.2 de Cinta / Pegante / Rollo)</span>
                  </label>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '6px', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    <span>• <strong>5%:</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.05).toLocaleString('es-CO')} COP</span>
                    <span>• <strong>10%:</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.10).toLocaleString('es-CO')} COP</span>
                    <span>• <strong>20% (0.2):</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.20).toLocaleString('es-CO')} COP</span>
                    <span>• <strong>50% (0.5):</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.50).toLocaleString('es-CO')} COP</span>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Enlace de Compra (URL)</label>
                  <input 
                    type="url" 
                    className="form-input" 
                    value={itemEnEdicion.enlace_compra || ''}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, enlace_compra: e.target.value })}
                    placeholder="https://mercadolibre.com..."
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <WjgButton type="submit" variant="primary" style={{ flex: 1 }}>Guardar Insumo</WjgButton>
                  <WjgButton type="button" variant="secondary" onClick={() => onClose()}>Cancelar</WjgButton>
                </div>
              </form>
            )}
      </div>
    </div>
  );
};
