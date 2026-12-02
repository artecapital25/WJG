import React, { useMemo, useState } from 'react';
import {
  Boxes,
  Check,
  Copy,
  Edit3,
  FileDown,
  FolderPlus,
  Layers,
  Palette,
  Plus,
  Ruler,
  Sparkles,
  Trash2
} from 'lucide-react';
import { ConfiguracionTaller, Insumo } from '../../../types';
import { TarifaTamano, TarifarioCategoria } from '../types/tarifario.types';
import {
  buildMatrizTamanosCategoria,
  calcularCostoRecetaInsumos,
  generarTextoListaPreciosOficial,
  tarifaPerteneceACategoria
} from '../utils/tarifarioHelpers';
import { generarPDFListaPreciosOficial } from '../../../services/pdfService';
import { TarifarioCategoryModal } from './TarifarioCategoryModal';
import { TarifarioItemModal } from './TarifarioItemModal';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgEmptyState,
  WjgSearchInput,
  WjgSectionHeader,
  WjgStatCard,
  WjgSwitch,
  WjgTabs,
  toast
} from '../../../components/ui';

export interface TarifarioManagerViewProps {
  categorias: TarifarioCategoria[];
  tarifas: TarifaTamano[];
  insumos: Insumo[];
  config: ConfiguracionTaller;
  onSaveCategoria: (categoria: TarifarioCategoria, isEdit: boolean) => void;
  onDeleteCategoria: (categoriaId: string) => void;
  onSaveTarifa: (tarifa: TarifaTamano, isEdit: boolean) => void;
  onDeleteTarifa: (tarifaId: string) => void;
}

export const TarifarioManagerView: React.FC<TarifarioManagerViewProps> = ({
  categorias,
  tarifas,
  insumos,
  config,
  onSaveCategoria,
  onDeleteCategoria,
  onSaveTarifa,
  onDeleteTarifa
}) => {
  const sortedCategorias = useMemo(
    () => [...categorias].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
    [categorias]
  );

  const [activeCatId, setActiveCatId] = useState<string>(
    sortedCategorias[0]?.id || 'cat-figuras-personalizadas'
  );
  const [mostrarCeldasVacias, setMostrarCeldasVacias] = useState<boolean>(true);
  const [busqueda, setBusqueda] = useState('');
  const [copiadoWa, setCopiadoWa] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catEnEdicion, setCatEnEdicion] = useState<TarifarioCategoria | null>(null);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemEnEdicion, setItemEnEdicion] = useState<TarifaTamano | null>(null);
  const [defaultCmModal, setDefaultCmModal] = useState<number | null | undefined>(undefined);

  const [tarifaParaEliminar, setTarifaParaEliminar] = useState<TarifaTamano | null>(null);

  const activeCategory = useMemo(
    () => sortedCategorias.find(c => c.id === activeCatId) || sortedCategorias[0],
    [sortedCategorias, activeCatId]
  );

  const { filasMatriz, tarifasLibres } = useMemo(() => {
    if (!activeCategory) return { filasMatriz: [], tarifasLibres: [] };
    return buildMatrizTamanosCategoria(activeCategory, tarifas);
  }, [activeCategory, tarifas]);

  const filasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return filasMatriz.filter(fila => {
      if (!mostrarCeldasVacias && fila.vacio) return false;
      if (!q) return true;
      if (`${fila.cm} cm`.includes(q)) return true;
      return fila.tarifas.some(
        t =>
          (t.nombre || '').toLowerCase().includes(q) ||
          (t.descripcion || '').toLowerCase().includes(q) ||
          (t.variante || '').toLowerCase().includes(q)
      );
    });
  }, [filasMatriz, mostrarCeldasVacias, busqueda]);

  const libresFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return tarifasLibres;
    return tarifasLibres.filter(
      t =>
        (t.nombre || '').toLowerCase().includes(q) ||
        (t.descripcion || '').toLowerCase().includes(q) ||
        (t.incluye_resumen || '').toLowerCase().includes(q)
    );
  }, [tarifasLibres, busqueda]);

  const stats = useMemo(() => {
    const conPrecio = tarifas.filter(
      t => t.activo !== false && t.precio_sugerido !== null && t.precio_sugerido !== undefined && Number(t.precio_sugerido) > 0
    );
    const conReceta = tarifas.filter(t => Array.isArray(t.receta_insumos) && t.receta_insumos.length > 0);
    return {
      categoriasActivas: sortedCategorias.filter(c => c.activo !== false).length,
      preciosDefinidos: conPrecio.length,
      kitsConReceta: conReceta.length
    };
  }, [sortedCategorias, tarifas]);

  const handleCopyListaWhatsApp = async () => {
    const txt = generarTextoListaPreciosOficial(sortedCategorias, tarifas, config);
    try {
      await navigator.clipboard.writeText(txt);
      setCopiadoWa(true);
      toast.success('Lista Oficial de Precios copiada para WhatsApp.');
      setTimeout(() => setCopiadoWa(false), 2500);
    } catch {
      toast.error('No se pudo copiar al portapapeles.');
    }
  };

  const handleExportarPDF = async () => {
    try {
      await generarPDFListaPreciosOficial(sortedCategorias, tarifas, config);
      toast.success('PDF Lista Oficial de Precios descargado.');
    } catch {
      toast.error('Error generando PDF de Lista de Precios.');
    }
  };

  const openNewTarifa = (cmPreset?: number | null) => {
    setItemEnEdicion(null);
    setDefaultCmModal(cmPreset);
    setItemModalOpen(true);
  };

  const openEditTarifa = (t: TarifaTamano) => {
    setItemEnEdicion(t);
    setDefaultCmModal(undefined);
    setItemModalOpen(true);
  };

  const renderTarifaCardItem = (t: TarifaTamano) => {
    const precio = Number(t.precio_sugerido || 0);
    const tieneReceta = Array.isArray(t.receta_insumos) && t.receta_insumos.length > 0;
    const resumenReceta = tieneReceta
      ? calcularCostoRecetaInsumos(t.receta_insumos, insumos, precio)
      : null;

    return (
      <div
        key={t.id}
        style={{
          background: 'rgba(13, 19, 31, 0.78)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '12px',
          padding: '12px 14px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flex: 1, minWidth: '220px' }}>
          {t.imagen_url && (
            <img
              src={t.imagen_url}
              alt={t.nombre || 'Tarifa'}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '10px',
                objectFit: 'cover',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                flexShrink: 0
              }}
            />
          )}

          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
              <span style={{ fontWeight: 800, fontSize: '0.94rem', color: '#ffffff' }}>
                {t.nombre || (t.altura_cm ? `Figura ${t.altura_cm} cm` : 'Tarifa sin nombre')}
              </span>
              {t.variante && (
                <WjgBadge variant={t.variante === 'catalogo' ? 'success' : t.variante === 'personalizada' ? 'cyan' : 'neutral'}>
                  {t.variante === 'catalogo' ? 'Catálogo' : t.variante === 'personalizada' ? 'Personalizada' : 'Estándar'}
                </WjgBadge>
              )}
              {t.activo === false && <WjgBadge variant="danger">Oculta</WjgBadge>}
              {t.tematica_sugerida && <WjgBadge variant="purple">{t.tematica_sugerida}</WjgBadge>}
            </div>

            {t.incluye_resumen && (
              <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginBottom: '3px' }}>
                📦 {t.incluye_resumen}
              </div>
            )}

            {t.descripcion && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {t.descripcion}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: '6px' }}>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                ⏱️ {t.tiempo_estimado || '(3) Días hábiles'}
              </span>
              {resumenReceta && (
                <>
                  <WjgBadge variant="purple" icon={<Boxes size={11} />}>
                    Insumos: ${resumenReceta.costoTotalInsumos.toLocaleString('es-CO')}
                  </WjgBadge>
                  <WjgBadge variant={resumenReceta.stockCompletoDisponible ? 'success' : 'warning'}>
                    {resumenReceta.stockCompletoDisponible ? 'Insumos OK' : 'Revisar Stock'}
                  </WjgBadge>
                </>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginLeft: 'auto' }}>
          <div style={{ textAlign: 'right' }}>
            <div
              className="tabular-nums"
              style={{
                fontSize: '1.22rem',
                fontWeight: 900,
                fontFamily: 'var(--font-display)',
                color: precio > 0 ? '#38bdf8' : 'var(--text-subtle)'
              }}
            >
              {precio > 0 ? `$${precio.toLocaleString('es-CO')}` : 'Sin precio'}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>COP</div>
          </div>

          <div style={{ display: 'flex', gap: '6px' }}>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<Edit3 size={13} />}
              onClick={() => openEditTarifa(t)}
              title="Editar tarifa"
            >
              Editar
            </WjgButton>
            <WjgButton
              variant="danger"
              size="sm"
              onClick={() => setTarifaParaEliminar(t)}
              title="Eliminar tarifa"
            >
              <Trash2 size={13} />
            </WjgButton>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <WjgSectionHeader
        title="Lista de Precios Oficiales & Tarifario por Tamaño"
        subtitle="Administra Figuras Personalizadas, Kits de Pintura (cruzados con insumos) y categorías libres desde 1 cm hasta 20 cm."
        icon={<Sparkles size={22} color="var(--brand-cyan)" />}
        actions={
          <>
            <WjgButton
              variant={copiadoWa ? 'save' : 'whatsapp'}
              size="sm"
              leftIcon={copiadoWa ? <Check size={14} /> : <Copy size={14} />}
              onClick={handleCopyListaWhatsApp}
            >
              {copiadoWa ? 'Lista Copiada' : 'Copiar Lista WhatsApp'}
            </WjgButton>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<FileDown size={14} />}
              onClick={handleExportarPDF}
            >
              PDF Oficial
            </WjgButton>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<FolderPlus size={14} />}
              onClick={() => {
                setCatEnEdicion(null);
                setCatModalOpen(true);
              }}
            >
              Nueva Categoría
            </WjgButton>
            <WjgButton
              variant="cyan"
              size="sm"
              leftIcon={<Plus size={14} />}
              onClick={() => openNewTarifa(null)}
            >
              Agregar Tarifa
            </WjgButton>
          </>
        }
      />

      {/* KPIs del Tarifario */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
        <WjgStatCard
          label="Categorías Activas"
          value={stats.categoriasActivas}
          subtitle="Figuras, Kits y Personalizables"
          icon={<Layers size={16} />}
          accentColor="#38bdf8"
        />
        <WjgStatCard
          label="Precios Oficiales"
          value={stats.preciosDefinidos}
          subtitle="Listos para Cotizador y POS"
          icon={<Sparkles size={16} />}
          accentColor="#10b981"
        />
        <WjgStatCard
          label="Kits con Receta"
          value={stats.kitsConReceta}
          subtitle="Cruzados con insumos de bodega"
          icon={<Palette size={16} />}
          accentColor="#c084fc"
        />
        <WjgStatCard
          label="Rango Estándar"
          value={activeCategory?.usa_matriz_cm ? `${activeCategory.cm_min}–${activeCategory.cm_max} cm` : 'Libre'}
          subtitle="Casillas en blanco editables"
          icon={<Ruler size={16} />}
          accentColor="#fbbf24"
        />
      </div>

      {/* Selector de Categorías */}
      <WjgCard>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
          <WjgTabs
            variant="pills"
            activeId={activeCategory?.id || ''}
            onChange={setActiveCatId}
            tabs={sortedCategorias.map(cat => {
              const count = tarifas.filter(
                t => tarifaPerteneceACategoria(t, cat) && (t.precio_sugerido ?? 0) > 0
              ).length;
              return {
                id: cat.id,
                label: cat.nombre,
                badge: count
              };
            })}
          />

          {activeCategory && (
            <WjgButton
              variant="ghost"
              size="sm"
              leftIcon={<Edit3 size={13} />}
              onClick={() => {
                setCatEnEdicion(activeCategory);
                setCatModalOpen(true);
              }}
            >
              Configurar Categoría
            </WjgButton>
          )}
        </div>

        {/* Barra de Filtro y Toggle Matriz */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <div style={{ flex: 1, minWidth: '220px' }}>
            <WjgSearchInput
              value={busqueda}
              onChange={setBusqueda}
              placeholder="Buscar medida (ej. 5 cm), kit, variante o descripción..."
            />
          </div>

          {activeCategory?.usa_matriz_cm && (
            <div style={{ minWidth: '240px' }}>
              <WjgSwitch
                checked={mostrarCeldasVacias}
                onChange={setMostrarCeldasVacias}
                label={`Mostrar matriz ${activeCategory.cm_min}–${activeCategory.cm_max} cm`}
                description="Incluye medidas aún en blanco"
              />
            </div>
          )}
        </div>

        {/* Matriz 1..20 cm */}
        {activeCategory?.usa_matriz_cm && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filasFiltradas.length === 0 ? (
              <WjgEmptyState
                title="Sin medidas configuradas en este filtro"
                description="Activa la matriz completa 1–20 cm o agrega una nueva tarifa oficial."
                action={
                  <WjgButton variant="cyan" size="sm" leftIcon={<Plus size={14} />} onClick={() => openNewTarifa(5)}>
                    Configurar Nueva Medida
                  </WjgButton>
                }
              />
            ) : (
              filasFiltradas.map(fila => {
                if (fila.vacio && fila.tarifas.length === 0) {
                  return (
                    <div
                      key={`cm-${fila.cm}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1px dashed rgba(255, 255, 255, 0.12)',
                        background: 'rgba(7, 10, 16, 0.45)',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <WjgBadge variant="neutral">{fila.cm} cm ({fila.cm * 10} mm)</WjgBadge>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                          Campo en blanco — sin tarifa oficial asignada aún
                        </span>
                      </div>

                      <WjgButton
                        variant="secondary"
                        size="sm"
                        leftIcon={<Plus size={13} />}
                        onClick={() => openNewTarifa(fila.cm)}
                      >
                        Definir {fila.cm} cm
                      </WjgButton>
                    </div>
                  );
                }

                return (
                  <div
                    key={`cm-${fila.cm}`}
                    style={{
                      background: 'rgba(19, 28, 46, 0.72)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      borderRadius: '14px',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <WjgBadge variant="cyan">{fila.cm} cm</WjgBadge>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {fila.cm * 10} mm
                        </span>
                      </div>

                      <WjgButton
                        variant="ghost"
                        size="sm"
                        leftIcon={<Plus size={12} />}
                        onClick={() => openNewTarifa(fila.cm)}
                      >
                        Agregar variante en {fila.cm} cm
                      </WjgButton>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {fila.tarifas.map(renderTarifaCardItem)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tarifas libres (sin altura cm o fuera de matriz) */}
        {libresFiltradas.length > 0 && (
          <div style={{ marginTop: activeCategory?.usa_matriz_cm ? '16px' : 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Tarifas sin medida fija / especiales
            </div>
            {libresFiltradas.map(renderTarifaCardItem)}
          </div>
        )}

        {!activeCategory?.usa_matriz_cm && libresFiltradas.length === 0 && (
          <WjgEmptyState
            title={`Sin tarifas en "${activeCategory?.nombre || 'Categoría'}"`}
            description="Agrega productos, kits o servicios en esta categoría para usarlos en Cotizador y POS Express."
            action={
              <WjgButton variant="cyan" size="sm" leftIcon={<Plus size={14} />} onClick={() => openNewTarifa(null)}>
                Agregar Tarifa
              </WjgButton>
            }
          />
        )}
      </WjgCard>

      <TarifarioCategoryModal
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        categoria={catEnEdicion}
        totalCategorias={sortedCategorias.length}
        onSave={onSaveCategoria}
        onDelete={onDeleteCategoria}
      />

      <TarifarioItemModal
        isOpen={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        tarifa={itemEnEdicion}
        categorias={sortedCategorias}
        insumos={insumos}
        defaultCategoriaId={activeCategory?.id}
        defaultAlturaCm={defaultCmModal}
        onSave={onSaveTarifa}
      />

      <WjgConfirmModal
        isOpen={Boolean(tarifaParaEliminar)}
        onClose={() => setTarifaParaEliminar(null)}
        onConfirm={() => {
          if (tarifaParaEliminar) {
            onDeleteTarifa(tarifaParaEliminar.id);
            setTarifaParaEliminar(null);
          }
        }}
        title="Eliminar Tarifa Oficial"
        message={`¿Eliminar "${tarifaParaEliminar?.nombre || `${tarifaParaEliminar?.altura_cm ?? ''} cm`}" del tarifario?\n\nLas cotizaciones y ventas POS creadas anteriormente conservarán sus precios originales intactos.`}
        confirmText="Eliminar Tarifa"
        variant="danger"
      />
    </div>
  );
};
