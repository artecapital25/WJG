import React, { useEffect, useMemo, useState } from 'react';
import { Boxes, Lock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Insumo, Resina, Filamento } from '../../../types';
import {
  TEMATICAS_SUGERIDAS,
  TarifaTamano,
  TarifarioCategoria,
  TarifarioRecetaInsumo,
  VarianteTarifa
} from '../types/tarifario.types';
import {
  INSUMO_ENVASE_FILAMENTO_ID,
  INSUMO_ENVASE_VIDRIO_ID,
  calcularCostoRecetaInsumos,
  calcularPrecioKitOficial,
  crearRecetaBaseAretes,
  crearRecetaBaseKitPintura,
  evaluarRentabilidadTarifa
} from '../utils/tarifarioHelpers';
import { ImageUploadField } from '../../../components/common/ImageUploadField';
import {
  WjgBadge,
  WjgButton,
  WjgModal,
  WjgNumberInput,
  WjgSelect,
  WjgSwitch,
  WjgTextArea,
  WjgTextInput,
  toast
} from '../../../components/ui';

export interface TarifarioItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  tarifa?: TarifaTamano | null;
  categorias: TarifarioCategoria[];
  insumos: Insumo[];
  resinas?: Resina[];
  filamentos?: Filamento[];
  defaultCategoriaId?: string;
  defaultAlturaCm?: number | null;
  onSave: (tarifa: TarifaTamano, isEdit: boolean) => void;
}

export const TarifarioItemModal: React.FC<TarifarioItemModalProps> = ({
  isOpen,
  onClose,
  tarifa,
  categorias,
  insumos,
  resinas = [],
  filamentos = [],
  defaultCategoriaId,
  defaultAlturaCm,
  onSave
}) => {
  const isEdit = Boolean(tarifa && tarifa.id);

  const [tarifaId, setTarifaId] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [nombre, setNombre] = useState('');
  const [variante, setVariante] = useState<VarianteTarifa>('personalizada');
  const [tieneAltura, setTieneAltura] = useState(true);
  const [alturaCm, setAlturaCm] = useState<number>(5);
  const [precioSugerido, setPrecioSugerido] = useState<number>(45000);
  const [tiempoEstimado, setTiempoEstimado] = useState('(3) Días hábiles');
  const [tematicaSugerida, setTematicaSugerida] = useState('');
  const [incluyeResumen, setIncluyeResumen] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [activo, setActivo] = useState(true);
  const [vincularReceta, setVincularReceta] = useState(false);
  const [recetaInsumos, setRecetaInsumos] = useState<TarifarioRecetaInsumo[]>([]);

  const categoriaSeleccionada = useMemo(
    () => categorias.find(c => c.id === categoriaId) || categorias[0],
    [categorias, categoriaId]
  );

  useEffect(() => {
    if (!isOpen) return;
    if (tarifa) {
      const catId = tarifa.categoria_id || defaultCategoriaId || categorias[0]?.id || 'cat-figuras-personalizadas';
      const cat = categorias.find(c => c.id === catId);
      setTarifaId(tarifa.id);
      setCategoriaId(catId);
      setNombre(tarifa.nombre || '');
      setVariante(tarifa.variante || 'personalizada');
      setTieneAltura(tarifa.altura_cm !== null && tarifa.altura_cm !== undefined);
      setAlturaCm(Number(tarifa.altura_cm) || 5);
      setPrecioSugerido(Number(tarifa.precio_sugerido) || 0);
      setTiempoEstimado(tarifa.tiempo_estimado || '(3) Días hábiles');
      setTematicaSugerida(tarifa.tematica_sugerida || '');
      setIncluyeResumen(tarifa.incluye_resumen || '');
      setDescripcion(tarifa.descripcion || '');
      setImagenUrl(tarifa.imagen_url || '');
      setActivo(tarifa.activo !== false);
      const rec = Array.isArray(tarifa.receta_insumos) ? tarifa.receta_insumos : [];
      setRecetaInsumos(rec);
      setVincularReceta(Boolean(rec.length > 0 || cat?.usa_receta_insumos));
    } else {
      const catId = defaultCategoriaId || categorias[0]?.id || 'cat-figuras-personalizadas';
      const cat = categorias.find(c => c.id === catId);
      const newId = `tt-${Date.now()}`;
      const altInit = defaultAlturaCm !== undefined ? defaultAlturaCm : (cat?.usa_matriz_cm === false ? null : 5);
      const esKit = Boolean(cat?.slug?.startsWith('kits_pintura'));
      const esKitFilamento = cat?.slug === 'kits_pintura_filamento';
      const esAretes = cat?.slug === 'aretes';
      const cmNum = Number(altInit) || 5;
      setTarifaId(newId);
      setCategoriaId(catId);
      setVariante(esKit ? 'personalizada' : 'estandar');
      setTieneAltura(altInit !== null);
      setAlturaCm(cmNum);
      setPrecioSugerido(
        esKit
          ? calcularPrecioKitOficial(esKitFilamento ? 'filamento' : 'resina', 'personalizada', cmNum)
          : esAretes
            ? 23000
            : altInit
              ? altInit * 10000
              : 0
      );
      setNombre(
        esKit && altInit
          ? `Kit de Pintura ${esKitFilamento ? 'Filamento' : 'Resina'} Personalizada (${altInit} cm)`
          : esAretes
            ? 'Aretes Estándar / Pequeños'
            : altInit
              ? `${cat?.nombre || 'Figura'} (${altInit} cm)`
              : ''
      );
      setTiempoEstimado(esAretes ? '(2) Días hábiles' : '(3) Días hábiles');
      setTematicaSugerida('');
      setIncluyeResumen(
        esKit
          ? `Figura ${cmNum} cm (${esKitFilamento ? 'Filamento' : 'Resina'}) + 5 botes de pintura + 2 pinceles + ${cmNum < 7 ? 'envase de vidrio' : 'estructura/envase en filamento'}`
          : esAretes
            ? 'Par de aretes + ganchos antialérgicos + cartón de presentación + bolsa'
            : ''
      );
      setDescripcion('');
      setImagenUrl('');
      setActivo(true);
      if (cat?.usa_receta_insumos) {
        setVincularReceta(true);
        setRecetaInsumos(
          esAretes
            ? crearRecetaBaseAretes(newId, insumos)
            : crearRecetaBaseKitPintura(newId, insumos, cmNum)
        );
      } else {
        setVincularReceta(false);
        setRecetaInsumos([]);
      }
    }
  }, [isOpen, tarifa, defaultCategoriaId, defaultAlturaCm, categorias, insumos]);

  const resumenReceta = useMemo(
    () => calcularCostoRecetaInsumos(recetaInsumos, insumos, precioSugerido),
    [recetaInsumos, insumos, precioSugerido]
  );

  const evaluacionInterna = useMemo(() => {
    const resConCosto = resinas.filter(r => Number(r.costo_gramo) > 0);
    const costoGramoResina =
      resConCosto.length > 0
        ? resConCosto.reduce((acc, r) => acc + Number(r.costo_gramo), 0) / resConCosto.length
        : 80;
    const filConCosto = filamentos.filter(f => Number(f.costo_gramo) > 0);
    const costoGramoFilamento =
      filConCosto.length > 0
        ? filConCosto.reduce((acc, f) => acc + Number(f.costo_gramo), 0) / filConCosto.length
        : 80;

    return evaluarRentabilidadTarifa(
      {
        id: tarifaId || 'preview',
        categoria_id: categoriaSeleccionada?.id,
        categoria_slug: categoriaSeleccionada?.slug,
        nombre,
        variante,
        altura_cm: tieneAltura ? alturaCm : null,
        precio_sugerido: precioSugerido,
        receta_insumos: vincularReceta ? recetaInsumos : []
      },
      insumos,
      {
        categoria: categoriaSeleccionada,
        costoGramoResina,
        costoGramoFilamento
      }
    );
  }, [tarifaId, categoriaSeleccionada, nombre, variante, tieneAltura, alturaCm, precioSugerido, vincularReceta, recetaInsumos, insumos, resinas, filamentos]);

  const handleAddLineaReceta = () => {
    const firstInsumo = insumos[0];
    setRecetaInsumos(prev => [
      ...prev,
      {
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tarifa_id: tarifaId,
        insumo_id: firstInsumo?.id || null,
        insumo_nombre: firstInsumo?.nombre || 'Insumo de taller',
        cantidad: 1,
        unidad: firstInsumo?.unidad_medida || 'und',
        notas: ''
      }
    ]);
  };

  const handleUpdateLineaReceta = (
    idx: number,
    patch: Partial<TarifarioRecetaInsumo>
  ) => {
    setRecetaInsumos(prev =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (patch.insumo_id) {
          const matched = insumos.find(ins => ins.id === patch.insumo_id);
          if (matched) {
            return {
              ...item,
              ...patch,
              insumo_nombre: matched.nombre,
              unidad: matched.unidad_medida || item.unidad || 'und'
            };
          }
        }
        return { ...item, ...patch };
      })
    );
  };

  const handleRemoveLineaReceta = (idx: number) => {
    setRecetaInsumos(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAplicarRecetaKit = () => {
    const esAretes = categoriaSeleccionada?.slug === 'aretes';
    setVincularReceta(true);
    if (esAretes) {
      setRecetaInsumos(crearRecetaBaseAretes(tarifaId, insumos));
      if (!incluyeResumen.trim()) {
        setIncluyeResumen('Par de aretes + ganchos antialérgicos + cartón de presentación + bolsa');
      }
      toast.success('Receta estándar de Aretes cruzada con insumos reales.');
      return;
    }

    const cmActual = tieneAltura ? Math.max(1, Number(alturaCm) || 5) : 5;
    setRecetaInsumos(crearRecetaBaseKitPintura(tarifaId, insumos, cmActual));
    if (!incluyeResumen.trim()) {
      setIncluyeResumen(
        `Figura ${cmActual} cm + 5 botes de pintura + 2 pinceles + ${cmActual < 7 ? 'envase de vidrio' : 'estructura/envase en filamento'}`
      );
    }
    toast.success(`Receta de Kit (${cmActual < 7 ? 'Envase vidrio < 7 cm' : 'Estructura filamento ≥ 7 cm'}) aplicada.`);
  };

  const handleAlturaChange = (nuevaAlt: number) => {
    setAlturaCm(nuevaAlt);
    const esKit = Boolean(categoriaSeleccionada?.slug?.startsWith('kits_pintura'));
    if (esKit && vincularReceta && recetaInsumos.length > 0) {
      const esVidrio = nuevaAlt < 7;
      const targetId = esVidrio ? INSUMO_ENVASE_VIDRIO_ID : INSUMO_ENVASE_FILAMENTO_ID;
      const oppositeId = esVidrio ? INSUMO_ENVASE_FILAMENTO_ID : INSUMO_ENVASE_VIDRIO_ID;
      const tieneEnvaseOficial = recetaInsumos.some(
        r => r.insumo_id === INSUMO_ENVASE_VIDRIO_ID || r.insumo_id === INSUMO_ENVASE_FILAMENTO_ID
      );
      if (tieneEnvaseOficial) {
        const insTarget = insumos.find(i => i.id === targetId);
        setRecetaInsumos(prev =>
          prev.map(r => {
            if (r.insumo_id === oppositeId) {
              return {
                ...r,
                insumo_id: insTarget?.id || targetId,
                insumo_nombre:
                  insTarget?.nombre ||
                  (esVidrio ? 'Envase de vidrio para Kit (< 7 cm)' : 'Estructura / Envase en filamento para Kit (≥ 7 cm)'),
                notas: esVidrio ? 'Envase vidrio (<7cm)' : 'Estructura filamento (>=7cm)'
              };
            }
            return r;
          })
        );
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const altFinal = tieneAltura ? Math.max(1, Number(alturaCm) || 1) : null;
    const cat = categoriaSeleccionada;

    const nombreFinal =
      nombre.trim() ||
      (altFinal
        ? `${cat?.nombre || 'Tarifa'} (${altFinal} cm)`
        : cat?.nombre || 'Tarifa personalizada');

    const saved: TarifaTamano = {
      id: tarifaId || `tt-${Date.now()}`,
      categoria_id: cat?.id || categoriaId || 'cat-figuras-personalizadas',
      categoria_slug: cat?.slug || 'figuras_personalizadas',
      nombre: nombreFinal,
      variante,
      altura_cm: altFinal,
      precio_sugerido: Math.max(0, Number(precioSugerido) || 0),
      tiempo_estimado: tiempoEstimado.trim() || '(3) Días hábiles',
      tematica_sugerida: tematicaSugerida.trim() || undefined,
      incluye_resumen: incluyeResumen.trim() || undefined,
      descripcion: descripcion.trim() || undefined,
      imagen_url: imagenUrl || undefined,
      orden: altFinal ?? 99,
      activo,
      receta_insumos: vincularReceta ? recetaInsumos : []
    };

    onSave(saved, isEdit);
    onClose();
  };

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Editar Tarifa: ${tarifa?.nombre || `${tarifa?.altura_cm ?? ''} cm`}` : 'Agregar Tarifa / Producto Oficial'}
      subtitle="Configura medidas (1–20 cm o libre), variantes Personalizada / Catálogo y cruce con insumos"
      icon={<Sparkles size={18} />}
      maxWidth="660px"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
          <WjgButton variant="secondary" size="sm" onClick={onClose}>
            Cancelar
          </WjgButton>
          <WjgButton type="submit" form="tarifario-item-form" variant="save" size="sm">
            Guardar Tarifa
          </WjgButton>
        </div>
      }
    >
      <form id="tarifario-item-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <ImageUploadField
          label="Foto de Referencia (opcional)"
          helperText="Se muestra en la Lista de Precios Oficial."
          value={imagenUrl}
          onChange={setImagenUrl}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
          <div style={{ minWidth: 0 }}>
            <label className="form-label">Categoría *</label>
            <WjgSelect
              value={categoriaId}
              onChange={(val) => {
                setCategoriaId(val);
                const cat = categorias.find(c => c.id === val);
                if (cat?.usa_receta_insumos && recetaInsumos.length === 0) {
                  setVincularReceta(true);
                  setRecetaInsumos(
                    cat.slug === 'aretes'
                      ? crearRecetaBaseAretes(tarifaId, insumos)
                      : crearRecetaBaseKitPintura(tarifaId, insumos, tieneAltura ? alturaCm : 5)
                  );
                }
              }}
              options={categorias.map(c => ({
                value: c.id,
                label: c.nombre,
                subtitle: c.usa_matriz_cm ? `${c.cm_min}–${c.cm_max} cm` : 'Medida libre'
              }))}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <label className="form-label">Tipo / Variante</label>
            <WjgSelect
              value={variante}
              onChange={(val) => setVariante(val as VarianteTarifa)}
              options={[
                { value: 'personalizada', label: 'Personalizada', subtitle: 'Bajo pedido / diseño nuevo' },
                { value: 'catalogo', label: 'Catálogo', subtitle: 'Modelo propio listo en biblioteca' },
                { value: 'estandar', label: 'Estándar / General', subtitle: 'Tarifa única del tamaño' }
              ]}
            />
          </div>
        </div>

        <WjgTextInput
          label="Nombre de la Tarifa / Producto *"
          value={nombre}
          onChange={setNombre}
          placeholder="Ej: Kit de Pintura Personalizada (5 cm)"
          required
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
          <div style={{ minWidth: 0 }}>
            <WjgSwitch
              checked={tieneAltura}
              onChange={setTieneAltura}
              label="Definir altura (cm)"
              description="Desactívalo para ítems sin medida"
            />
          </div>

          {tieneAltura && (
            <WjgNumberInput
              label="Altura (cm)"
              value={alturaCm}
              onChange={handleAlturaChange}
              min={1}
              max={100}
              step="0.5"
              unit={`cm (${Math.round((alturaCm || 0) * 10)}mm)`}
              required
            />
          )}

          <WjgNumberInput
            label="Precio Oficial (COP) *"
            value={precioSugerido}
            onChange={setPrecioSugerido}
            min={0}
            step="any"
            unit="COP"
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
          <div style={{ minWidth: 0 }}>
            <WjgTextInput
              label="Tiempo Estimado de Entrega (editable)"
              value={tiempoEstimado}
              onChange={setTiempoEstimado}
              placeholder="Ej: (3) Días hábiles"
            />
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
              {['(2) Días hábiles', '(3) Días hábiles', '(5) Días hábiles', '(7) Días hábiles'].map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTiempoEstimado(t)}
                  style={{
                    fontSize: '0.68rem',
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    cursor: 'pointer',
                    border: tiempoEstimado === t ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.12)',
                    background: tiempoEstimado === t ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.04)',
                    color: tiempoEstimado === t ? '#34d399' : 'var(--text-muted)'
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div style={{ minWidth: 0 }}>
            <WjgTextInput
              label="Temática sugerida (opcional)"
              value={tematicaSugerida}
              onChange={setTematicaSugerida}
              placeholder="Ej: Navidad, Halloween, Aniversario..."
            />
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
              {TEMATICAS_SUGERIDAS.slice(0, 5).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTematicaSugerida(tematicaSugerida === t ? '' : t)}
                  style={{
                    fontSize: '0.68rem',
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    cursor: 'pointer',
                    border: tematicaSugerida === t ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.12)',
                    background: tematicaSugerida === t ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.04)',
                    color: tematicaSugerida === t ? '#38bdf8' : 'var(--text-muted)'
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <WjgTextInput
          label="Qué incluye (visible al cliente, opcional)"
          value={incluyeResumen}
          onChange={setIncluyeResumen}
          placeholder="Ej: Figura 5 cm + 5 pinturas (2ml c/u) + 2 pinceles + caja"
        />

        <WjgTextArea
          label="Descripción / Notas técnicas (opcional)"
          value={descripcion}
          onChange={setDescripcion}
          rows={2}
          placeholder="Detalles del acabado, escala o condiciones..."
        />

        {/* CRUCE CON INSUMOS DE BODEGA */}
        <div
          style={{
            background: 'rgba(13, 19, 31, 0.85)',
            border: '1px solid rgba(168, 85, 247, 0.35)',
            borderRadius: '12px',
            padding: '12px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: vincularReceta ? '10px' : 0 }}>
            <div style={{ flex: 1, minWidth: '220px' }}>
              <WjgSwitch
                checked={vincularReceta}
                onChange={setVincularReceta}
                label={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Boxes size={14} color="#c084fc" />
                    <span>Cruzar con insumos de bodega (Receta del Kit / Pieza)</span>
                  </span>
                }
                description="Calcula costo real de pinturas, botes, pinceles y empaque"
              />
            </div>

            {vincularReceta && (
              <WjgButton variant="secondary" size="sm" onClick={handleAplicarRecetaKit}>
                {categoriaSeleccionada?.slug === 'aretes'
                  ? 'Receta Base Aretes'
                  : `Receta Kit (${(tieneAltura ? alturaCm : 5) < 7 ? 'Vidrio <7cm' : 'Filamento ≥7cm'})`}
              </WjgButton>
            )}
          </div>

          {vincularReceta && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recetaInsumos.map((linea, idx) => (
                <div
                  key={linea.id || idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(180px, 1.8fr) minmax(80px, 0.7fr) minmax(70px, 0.6fr) auto',
                    gap: '8px',
                    alignItems: 'center'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <WjgSelect
                      compact
                      value={linea.insumo_id || ''}
                      onChange={val => handleUpdateLineaReceta(idx, { insumo_id: val })}
                      searchPlaceholder="Buscar insumo en bodega..."
                      options={[
                        { value: '', label: linea.insumo_nombre || 'Insumo manual (sin vincular)' },
                        ...insumos.map(ins => ({
                          value: ins.id,
                          label: ins.nombre,
                          subtitle: `$${Math.round(ins.costo_unitario || 0).toLocaleString('es-CO')}/${ins.unidad_medida || 'und'} • Stock: ${ins.stock_actual ?? 0}`
                        }))
                      ]}
                    />
                  </div>

                  <WjgNumberInput
                    value={linea.cantidad}
                    onChange={val => handleUpdateLineaReceta(idx, { cantidad: val })}
                    baseValue={1}
                    min={0}
                    step="any"
                    compact
                  />

                  <WjgTextInput
                    value={linea.unidad}
                    onChange={val => handleUpdateLineaReceta(idx, { unidad: val })}
                    placeholder="und/ml"
                  />

                  <WjgButton
                    variant="danger"
                    size="sm"
                    onClick={() => handleRemoveLineaReceta(idx)}
                    title="Quitar insumo"
                    style={{ minHeight: '38px', padding: '0 10px' }}
                  >
                    <Trash2 size={14} />
                  </WjgButton>
                </div>
              ))}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '6px' }}>
                <WjgButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus size={14} />}
                  onClick={handleAddLineaReceta}
                >
                  Agregar Insumo a Receta
                </WjgButton>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <WjgBadge variant="purple">
                    Costo Insumos: ${resumenReceta.costoTotalInsumos.toLocaleString('es-CO')}
                  </WjgBadge>
                  <WjgBadge
                    variant={
                      evaluacionInterna.nivel === 'critico'
                        ? 'danger'
                        : evaluacionInterna.nivel === 'revisar'
                          ? 'warning'
                          : evaluacionInterna.nivel === 'excelente'
                            ? 'success'
                            : 'cyan'
                    }
                  >
                    {evaluacionInterna.etiqueta} ({evaluacionInterna.margenPctEstimado}%)
                  </WjgBadge>
                </div>
              </div>

              <div
                className="tabular-nums"
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: 'rgba(7, 10, 16, 0.72)',
                  border: '1px solid rgba(56, 189, 248, 0.2)',
                  fontSize: '0.73rem',
                  color: '#cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#38bdf8' }}>
                  <Lock size={12} />
                  <span>Solo visible para el taller — Evaluación interna</span>
                </div>
                <div>
                  Insumos: <strong>${evaluacionInterna.costoInsumosReceta.toLocaleString('es-CO')}</strong> + Est. fabricación (~{evaluacionInterna.gramosEstimadosFigura}g):{' '}
                  <strong>${evaluacionInterna.costoEstimadoFabricacion.toLocaleString('es-CO')}</strong> = Costo est. total:{' '}
                  <strong>${evaluacionInterna.costoTotalInternoEstimado.toLocaleString('es-CO')}</strong> • Margen neto est.:{' '}
                  <strong style={{ color: evaluacionInterna.margenNetoEstimado > 0 ? '#34d399' : '#f87171' }}>
                    ${evaluacionInterna.margenNetoEstimado.toLocaleString('es-CO')} COP
                  </strong>
                </div>
                <div style={{ color: '#94a3b8' }}>{evaluacionInterna.recomendacion}</div>
              </div>
            </div>
          )}
        </div>

        <WjgSwitch
          checked={activo}
          onChange={setActivo}
          label="Tarifa Visible / Activa"
          description="Las tarifas desactivadas no aparecen al cotizar ni en la lista pública"
        />
      </form>
    </WjgModal>
  );
};
