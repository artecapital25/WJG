import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Clock, Copy, Send, Settings, Sliders, Sparkles, Tag } from 'lucide-react';
import { ConfiguracionTaller, Insumo } from '../../../types';
import {
  TEMATICAS_SUGERIDAS,
  TarifaTamano,
  TarifarioCategoria
} from '../types/tarifario.types';
import {
  calcularCostoRecetaInsumos,
  formatearNombreConTematica,
  generarTextoListaPreciosOficial,
  generarTextoTarifaIndividual,
  tarifaPerteneceACategoria
} from '../utils/tarifarioHelpers';
import {
  WjgBadge,
  WjgButton,
  WjgEmptyState,
  WjgModal,
  WjgSearchInput,
  WjgTabs,
  WjgTextInput,
  toast
} from '../../../components/ui';

export interface TarifaSelectionPayload {
  tarifa: TarifaTamano;
  categoria?: TarifarioCategoria;
  tematicaOcasion: string;
  nombreFinal: string;
}

export interface TarifarioPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  tarifas: TarifaTamano[];
  categorias?: TarifarioCategoria[];
  insumos?: Insumo[];
  config?: ConfiguracionTaller | null;
  onSelectTarifa: (tarifa: TarifaTamano, extras?: TarifaSelectionPayload) => void;
  onNavigateToCatalogos?: () => void;
  initialTematica?: string;
}

export const TarifarioPickerModal: React.FC<TarifarioPickerModalProps> = ({
  isOpen,
  onClose,
  tarifas,
  categorias = [],
  insumos = [],
  config,
  onSelectTarifa,
  onNavigateToCatalogos,
  initialTematica = ''
}) => {
  const categoriasActivas = useMemo(() => {
    const base =
      categorias.length > 0
        ? categorias
        : [
            {
              id: 'cat-figuras-personalizadas',
              slug: 'figuras_personalizadas',
              nombre: 'Figuras Personalizadas',
              usa_matriz_cm: true,
              cm_min: 1,
              cm_max: 20,
              usa_receta_insumos: false,
              orden: 1,
              activo: true
            }
          ];
    return [...base].filter(c => c.activo !== false).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  }, [categorias]);

  const [selectedCatId, setSelectedCatId] = useState<string>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [tematicaOcasion, setTematicaOcasion] = useState(initialTematica);
  const [customCm, setCustomCm] = useState<number>(8);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const tarifasDisponibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return [...tarifas]
      .filter(t => t.activo !== false && (t.precio_sugerido ?? 0) > 0)
      .filter(t => {
        if (selectedCatId === 'todas') return true;
        const cat = categoriasActivas.find(c => c.id === selectedCatId);
        return cat ? tarifaPerteneceACategoria(t, cat) : true;
      })
      .filter(t => {
        if (!q) return true;
        return (
          (t.nombre || '').toLowerCase().includes(q) ||
          (t.descripcion || '').toLowerCase().includes(q) ||
          (t.incluye_resumen || '').toLowerCase().includes(q) ||
          `${t.altura_cm ?? ''} cm`.includes(q)
        );
      })
      .sort((a, b) => (a.altura_cm ?? 999) - (b.altura_cm ?? 999) || (a.orden ?? 0) - (b.orden ?? 0));
  }, [tarifas, selectedCatId, categoriasActivas, busqueda]);

  const calcularPrecioEstimado = (cm: number): number => {
    if (cm <= 0) return 0;
    const encontrada = tarifas.find(
      t =>
        t.activo !== false &&
        Number(t.altura_cm) === cm &&
        (t.precio_sugerido ?? 0) > 0 &&
        (!t.categoria_slug || t.categoria_slug === 'figuras_personalizadas')
    );
    if (encontrada) return Number(encontrada.precio_sugerido) || 0;
    return Math.max(30000, Math.round(cm * 10000));
  };

  const precioEstimadoCustom = calcularPrecioEstimado(customCm);

  const handleCopyFullList = async () => {
    const msg = generarTextoListaPreciosOficial(categoriasActivas, tarifas, config);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedAll(true);
      toast.success('Lista oficial copiada para WhatsApp.');
      setTimeout(() => setCopiedAll(false), 2500);
    } catch {
      toast.error('No se pudo copiar al portapapeles.');
    }
  };

  const handleCopySingleItem = async (tarifa: TarifaTamano, cat?: TarifarioCategoria) => {
    const msg = generarTextoTarifaIndividual(tarifa, cat, tematicaOcasion);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(tarifa.id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      toast.error('No se pudo copiar.');
    }
  };

  const handleChooseTarifa = (tarifa: TarifaTamano) => {
    const cat = categoriasActivas.find(c => tarifaPerteneceACategoria(tarifa, c));
    const baseName = tarifa.nombre || (tarifa.altura_cm ? `Figura (${tarifa.altura_cm} cm)` : 'Producto WJGEEKS');
    const tema = tematicaOcasion.trim() || tarifa.tematica_sugerida || '';
    const nombreFinal = formatearNombreConTematica(baseName, tema);

    onSelectTarifa(tarifa, {
      tarifa,
      categoria: cat,
      tematicaOcasion: tema,
      nombreFinal
    });
    onClose();
  };

  const handleApplyCustom = () => {
    const baseName = `Figura Personalizada (${customCm} cm)`;
    const tema = tematicaOcasion.trim();
    const customTarifa: TarifaTamano = {
      id: `custom-${customCm}`,
      altura_cm: customCm,
      precio_sugerido: precioEstimadoCustom,
      nombre: baseName,
      descripcion: `Figura estimada (${customCm} cm)`,
      tiempo_estimado: customCm > 10 ? '(7) Días hábiles' : '(3) Días hábiles',
      variante: 'personalizada'
    };
    onSelectTarifa(customTarifa, {
      tarifa: customTarifa,
      tematicaOcasion: tema,
      nombreFinal: formatearNombreConTematica(baseName, tema)
    });
    onClose();
  };

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      title="Lista de Precios Oficiales & Tarifario"
      subtitle="Selecciona figuras, Kits de Pintura o medidas y agrega temática opcional (Navidad, Halloween, etc.)"
      icon={<Sparkles size={18} />}
      maxWidth="780px"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '10px', flexWrap: 'wrap' }}>
          {onNavigateToCatalogos ? (
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<Settings size={14} />}
              onClick={() => {
                onClose();
                onNavigateToCatalogos();
              }}
            >
              Administrar Lista Oficial
            </WjgButton>
          ) : (
            <span />
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <WjgButton
              variant={copiedAll ? 'save' : 'cyan'}
              size="sm"
              leftIcon={copiedAll ? <Check size={14} /> : <Copy size={14} />}
              onClick={handleCopyFullList}
            >
              {copiedAll ? '¡Lista Copiada!' : 'Copiar Lista WhatsApp'}
            </WjgButton>
            <WjgButton variant="secondary" size="sm" onClick={onClose}>
              Cerrar
            </WjgButton>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Selector Opcional de Temática / Ocasión */}
        <div
          style={{
            background: 'rgba(168, 85, 247, 0.08)',
            border: '1px solid rgba(168, 85, 247, 0.3)',
            borderRadius: '12px',
            padding: '12px'
          }}
        >
          <WjgTextInput
            label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Tag size={13} color="#c084fc" />
                <span>Temática / Ocasión de la Figura o Kit (Opcional)</span>
              </span>
            }
            value={tematicaOcasion}
            onChange={setTematicaOcasion}
            placeholder="Ej: Navidad, Halloween, Aniversario, Cumpleaños, Personaje..."
          />
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
            {TEMATICAS_SUGERIDAS.slice(0, 7).map(t => {
              const active = tematicaOcasion === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTematicaOcasion(active ? '' : t)}
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    cursor: 'pointer',
                    border: active ? '1px solid #c084fc' : '1px solid rgba(255,255,255,0.12)',
                    background: active ? 'rgba(168, 85, 247, 0.25)' : 'rgba(15, 23, 42, 0.7)',
                    color: active ? '#e9d5ff' : 'var(--text-muted)'
                  }}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pestañas por Categoría y Búsqueda */}
        <WjgTabs
          variant="pills"
          activeId={selectedCatId}
          onChange={setSelectedCatId}
          tabs={[
            { id: 'todas', label: 'Todas', badge: tarifas.filter(t => t.activo !== false && (t.precio_sugerido ?? 0) > 0).length },
            ...categoriasActivas.map(c => ({
              id: c.id,
              label: c.nombre,
              badge: tarifas.filter(t => t.activo !== false && (t.precio_sugerido ?? 0) > 0 && tarifaPerteneceACategoria(t, c)).length
            }))
          ]}
        />

        <WjgSearchInput
          value={busqueda}
          onChange={setBusqueda}
          placeholder="Buscar medida, kit de pintura, catálogo o personalizada..."
        />

        {/* Tarjetas de Tarifas Configuradas */}
        {tarifasDisponibles.length === 0 ? (
          <WjgEmptyState
            title="Sin precios definidos en esta categoría"
            description="Puedes configurar nuevas medidas (1–20 cm) en Ajustes Taller > Tarifario Oficial o usar el estimador inferior."
          />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '10px' }}>
            {tarifasDisponibles.map(t => {
              const cat = categoriasActivas.find(c => tarifaPerteneceACategoria(t, c));
              const precio = Number(t.precio_sugerido || 0);
              const isCopied = copiedId === t.id;
              const costoReceta =
                Array.isArray(t.receta_insumos) && t.receta_insumos.length > 0 && insumos.length > 0
                  ? calcularCostoRecetaInsumos(t.receta_insumos, insumos, precio).costoTotalInsumos
                  : null;

              return (
                <div
                  key={t.id}
                  style={{
                    background: 'rgba(13, 19, 31, 0.85)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        {t.altura_cm && <WjgBadge variant="cyan">{t.altura_cm} cm</WjgBadge>}
                        {t.variante && (
                          <WjgBadge variant={t.variante === 'catalogo' ? 'success' : 'neutral'}>
                            {t.variante === 'catalogo' ? 'Catálogo' : t.variante === 'personalizada' ? 'Personalizada' : 'Estándar'}
                          </WjgBadge>
                        )}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#ffffff', marginTop: '6px' }}>
                        {formatearNombreConTematica(
                          t.nombre || (t.altura_cm ? `Figura ${t.altura_cm} cm` : 'Tarifa'),
                          tematicaOcasion
                        )}
                      </div>
                      {cat && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--brand-cyan)', marginTop: '2px' }}>
                          {cat.nombre}
                        </div>
                      )}
                      {t.incluye_resumen && (
                        <div style={{ fontSize: '0.73rem', color: '#cbd5e1', marginTop: '4px' }}>
                          📦 {t.incluye_resumen}
                        </div>
                      )}
                      {t.tiempo_estimado && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                          <Clock size={11} />
                          <span>{t.tiempo_estimado}</span>
                        </div>
                      )}
                      {costoReceta !== null && (
                        <div style={{ fontSize: '0.68rem', color: '#c084fc', marginTop: '3px' }}>
                          Insumos cruzados: ${costoReceta.toLocaleString('es-CO')} COP
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="tabular-nums" style={{ fontSize: '1.18rem', fontWeight: 900, color: '#38bdf8', fontFamily: 'var(--font-display)' }}>
                        ${precio.toLocaleString('es-CO')}
                      </div>
                      <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>COP</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <WjgButton
                      variant="secondary"
                      size="sm"
                      style={{ flex: 1 }}
                      leftIcon={isCopied ? <Check size={13} color="#34d399" /> : <Send size={13} />}
                      onClick={() => handleCopySingleItem(t, cat)}
                    >
                      {isCopied ? '¡Copiado!' : 'Copiar WA'}
                    </WjgButton>
                    <WjgButton
                      variant="cyan"
                      size="sm"
                      style={{ flex: 1 }}
                      rightIcon={<ArrowRight size={13} />}
                      onClick={() => handleChooseTarifa(t)}
                    >
                      Aplicar
                    </WjgButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Estimador rápido personalizado */}
        <div
          style={{
            background: 'rgba(7, 10, 16, 0.72)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            padding: '12px 14px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', fontWeight: 700, color: '#fff' }}>
              <Sliders size={15} color="var(--brand-cyan)" />
              Estimador de Tamaño Personalizado (1–25 cm)
            </span>
            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              Referencia: {customCm} cm ({customCm * 10} mm)
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', alignItems: 'center' }}>
            <input
              type="range"
              min="1"
              max="25"
              step="0.5"
              value={customCm}
              onChange={e => setCustomCm(parseFloat(e.target.value) || 5)}
              style={{ width: '100%', accentColor: 'var(--brand-cyan)', cursor: 'pointer' }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.04)', padding: '8px 12px', borderRadius: '10px' }}>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Estimado:</div>
                <div className="tabular-nums" style={{ fontSize: '1.1rem', fontWeight: 900, color: '#38bdf8' }}>
                  ${precioEstimadoCustom.toLocaleString('es-CO')} COP
                </div>
              </div>
              <WjgButton variant="secondary" size="sm" rightIcon={<ArrowRight size={13} />} onClick={handleApplyCustom}>
                Usar Medida
              </WjgButton>
            </div>
          </div>
        </div>
      </div>
    </WjgModal>
  );
};
