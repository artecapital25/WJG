import React, { useEffect, useState } from 'react';
import { FolderPlus, Layers, Trash2 } from 'lucide-react';
import { TarifarioCategoria } from '../types/tarifario.types';
import { slugifyCategoria } from '../utils/tarifarioHelpers';
import {
  WjgButton,
  WjgConfirmModal,
  WjgModal,
  WjgNumberInput,
  WjgSelect,
  WjgSwitch,
  WjgTextArea,
  WjgTextInput,
  toast
} from '../../../components/ui';

export interface TarifarioCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  categoria?: TarifarioCategoria | null;
  totalCategorias: number;
  onSave: (categoria: TarifarioCategoria, isEdit: boolean) => void;
  onDelete?: (categoriaId: string) => void;
}

export const TarifarioCategoryModal: React.FC<TarifarioCategoryModalProps> = ({
  isOpen,
  onClose,
  categoria,
  totalCategorias,
  onSave,
  onDelete
}) => {
  const isEdit = Boolean(categoria);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [colorAccent, setColorAccent] = useState('#38bdf8');
  const [usaMatrizCm, setUsaMatrizCm] = useState(true);
  const [cmMin, setCmMin] = useState(1);
  const [cmMax, setCmMax] = useState(20);
  const [usaRecetaInsumos, setUsaRecetaInsumos] = useState(false);
  const [activo, setActivo] = useState(true);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (categoria) {
      setNombre(categoria.nombre || '');
      setDescripcion(categoria.descripcion || '');
      setColorAccent(categoria.color_accent || '#38bdf8');
      setUsaMatrizCm(categoria.usa_matriz_cm !== false);
      setCmMin(categoria.cm_min || 1);
      setCmMax(categoria.cm_max || 20);
      setUsaRecetaInsumos(Boolean(categoria.usa_receta_insumos));
      setActivo(categoria.activo !== false);
    } else {
      setNombre('');
      setDescripcion('');
      setColorAccent('#38bdf8');
      setUsaMatrizCm(true);
      setCmMin(1);
      setCmMax(20);
      setUsaRecetaInsumos(false);
      setActivo(true);
    }
    setConfirmDeleteOpen(false);
  }, [isOpen, categoria]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      toast.warning('Ingresa el nombre de la categoría.');
      return;
    }

    const minVal = Math.max(1, Math.round(cmMin || 1));
    const maxVal = Math.max(minVal, Math.round(cmMax || 20));
    const slug = categoria?.slug || slugifyCategoria(nombre);

    const saved: TarifarioCategoria = {
      id: categoria?.id || `cat-${slug}-${Date.now()}`,
      slug,
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || undefined,
      icono: categoria?.icono || (usaRecetaInsumos ? 'palette' : 'layers'),
      color_accent: colorAccent,
      usa_matriz_cm: usaMatrizCm,
      cm_min: minVal,
      cm_max: maxVal,
      usa_receta_insumos: usaRecetaInsumos,
      orden: categoria?.orden ?? totalCategorias + 1,
      activo
    };

    onSave(saved, isEdit);
    onClose();
  };

  return (
    <>
      <WjgModal
        isOpen={isOpen}
        onClose={onClose}
        title={isEdit ? `Editar Categoría: ${categoria?.nombre}` : 'Nueva Categoría de Lista de Precios'}
        subtitle="Organiza escalas en centímetros (1–20 cm), kits armados o líneas libres"
        icon={isEdit ? <Layers size={18} /> : <FolderPlus size={18} />}
        maxWidth="540px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '10px', flexWrap: 'wrap' }}>
            {isEdit && onDelete && categoria ? (
              <WjgButton
                variant="danger"
                size="sm"
                leftIcon={<Trash2 size={14} />}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                Eliminar Categoría
              </WjgButton>
            ) : (
              <span />
            )}

            <div style={{ display: 'flex', gap: '8px' }}>
              <WjgButton variant="secondary" size="sm" onClick={onClose}>
                Cancelar
              </WjgButton>
              <WjgButton type="submit" form="tarifario-category-form" variant="save" size="sm">
                Guardar Categoría
              </WjgButton>
            </div>
          </div>
        }
      >
        <form id="tarifario-category-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <WjgTextInput
            label="Nombre de la Categoría *"
            value={nombre}
            onChange={setNombre}
            placeholder="Ej: Kits de Pintura, Llaveros 3D, Figuras de Acción..."
            required
          />

          <WjgTextArea
            label="Descripción comercial (opcional)"
            value={descripcion}
            onChange={setDescripcion}
            rows={2}
            placeholder="Describe qué incluye esta categoría para el equipo y clientes..."
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div>
              <label className="form-label">Color de acento</label>
              <WjgSelect
                value={colorAccent}
                onChange={setColorAccent}
                options={[
                  { value: '#38bdf8', label: 'Cyan Técnico (#38bdf8)' },
                  { value: '#a855f7', label: 'Púrpura Creativo (#a855f7)' },
                  { value: '#10b981', label: 'Esmeralda (#10b981)' },
                  { value: '#f59e0b', label: 'Ámbar (#f59e0b)' },
                  { value: '#2577d0', label: 'Azul Institucional (#2577d0)' }
                ]}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <WjgSwitch
                checked={activo}
                onChange={setActivo}
                label="Categoría Activa"
                description="Visible en selectores y lista"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <WjgSwitch
            checked={usaMatrizCm}
            onChange={setUsaMatrizCm}
            label="Matriz de tamaños por centímetros (ej. 1 cm – 20 cm)"
            description="Muestra tabla ordenada de alturas con casillas vacías listas para completar"
          />

          {usaMatrizCm && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <WjgNumberInput
                label="Altura mínima (cm)"
                value={cmMin}
                onChange={setCmMin}
                min={1}
                max={100}
                unit="cm"
              />
              <WjgNumberInput
                label="Altura máxima (cm)"
                value={cmMax}
                onChange={setCmMax}
                min={1}
                max={100}
                unit="cm"
              />
            </div>
          )}

          <WjgSwitch
            checked={usaRecetaInsumos}
            onChange={setUsaRecetaInsumos}
            label="Cruzar con receta de insumos (Pinturas, Pinceles, Cajas)"
            description="Activa el constructor de insumos y cálculo automático de costo real"
          />
        </form>
      </WjgModal>

      {categoria && (
        <WjgConfirmModal
          isOpen={confirmDeleteOpen}
          onClose={() => setConfirmDeleteOpen(false)}
          onConfirm={() => {
            onDelete?.(categoria.id);
            onClose();
          }}
          title={`Eliminar Categoría "${categoria.nombre}"`}
          message="Las tarifas asociadas quedarán disponibles sin perder cotizaciones o ventas POS históricas. ¿Deseas eliminar esta categoría?"
          confirmText="Eliminar Categoría"
          variant="danger"
        />
      )}
    </>
  );
};
