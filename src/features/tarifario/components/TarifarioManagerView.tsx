import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Check,
  Copy,
  Edit3,
  FileDown,
  FolderPlus,
  Layers,
  Lock,
  Palette,
  Plus,
  Ruler,
  Sparkles,
  Trash2
} from 'lucide-react';
import { ConfiguracionTaller, Filamento, Insumo, Resina } from '../../../types';
import { TarifaTamano, TarifarioCategoria } from '../types/tarifario.types';
import {
  buildMatrizTamanosCategoria,
  evaluarRentabilidadTarifa,
  generarTextoListaPreciosOficial,
  tarifaPerteneceACategoria
} from '../utils/tarifarioHelpers';
import { generarPDFListaPreciosOficial } from '../../../services/pdfService';
import { TarifarioCategoryModal } from './TarifarioCategoryModal';
import { TarifarioItemModal } from './TarifarioItemModal';
import {
  WjgAlertBanner,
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
  resinas?: Resina[];
  filamentos?: Filamento[];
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
  resinas = [],
  filamentos = [],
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
  const [filtroInterno, setFiltroInterno] = useState<'todos' | 'criticos' | 'catalogo' | 'personalizada'>('todos');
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

  const costosMaterialPromedio = useMemo(() => {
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
    return {
      costoGramoResina,
      costoGramoFilamento,
      pisoMargenPct: config.piso_margen_alerta_pct ?? 20
    };
  }, [resinas, filamentos, config.piso_margen_alerta_pct]);

  const { filasMatriz, tarifasLibres } = useMemo(() => {
    if (!activeCategory) return { filasMatriz: [], tarifasLibres: [] };
    return buildMatrizTamanosCategoria(activeCategory, tarifas);
  }, [activeCategory, tarifas]);

  const coincideFiltroTarifa = (t: TarifaTamano, q: string) => {
    const matchText =
      !q ||
      (t.nombre || '').toLowerCase().includes(q) ||
      (t.descripcion || '').toLowerCase().includes(q) ||
      (t.incluye_resumen || '').toLowerCase().includes(q) ||
      (t.variante || '').toLowerCase().includes(q) ||
      `${t.altura_cm ?? ''} cm`.includes(q);
    if (!matchText) return false;
    if (!activeCategory?.usa_receta_insumos || filtroInterno === 'todos') return true;
    if (filtroInterno === 'catalogo') return t.variante === 'catalogo';
    if (filtroInterno === 'personalizada') return t.variante === 'personalizada';
    if (filtroInterno === 'criticos') {
      const ev = evaluarRentabilidadTarifa(t, insumos, { ...costosMaterialPromedio, categoria: activeCategory });
      return ev.nivel === 'critico' || ev.nivel === 'revisar';
    }
    return true;
  };

  const filasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return filasMatriz
      .map(fila => ({
        ...fila,
        tarifas: fila.tarifas.filter(t => coincideFiltroTarifa(t, q))
      }))
      .filter(fila => {
        if (fila.tarifas.length > 0) return true;
        if (q || (activeCategory?.usa_receta_insumos && filtroInterno !== 'todos')) return false;
        return mostrarCeldasVacias && fila.vacio;
      });
  }, [filasMatriz, mostrarCeldasVacias, busqueda, filtroInterno, activeCategory, insumos, costosMaterialPromedio]);

  const libresFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return tarifasLibres.filter(t => coincideFiltroTarifa(t, q));
  }, [tarifasLibres, busqueda, filtroInterno, activeCategory, insumos, costosMaterialPromedio]);

  const analisisCategoriaActual = useMemo(() => {
    if (!activeCategory?.usa_receta_insumos) return null;
    const items = tarifas.filter(t => tarifaPerteneceACategoria(t, activeCategory));
    let buenasOExcelentes = 0;
    let revisar = 0;
    let criticas = 0;
    const pendientesSet = new Set<string>();

    items.forEach(t => {
      const ev = evaluarRentabilidadTarifa(t, insumos, { ...costosMaterialPromedio, categoria: activeCategory });
      if (ev.nivel === 'critico') criticas++;
      else if (ev.nivel === 'revisar') revisar++;
      else buenasOExcelentes++;
      ev.insumosPendientesValor.forEach(n => pendientesSet.add(n));
    });

    return {
      total: items.length,
      buenasOExcelentes,
      revisar,
      criticas,
      insumosPendientes: Array.from(pendientesSet)
    };
  }, [activeCategory, tarifas, insumos, costosMaterialPromedio]);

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
    const mostrarEvaluacionInterna = Boolean(tieneReceta || activeCategory?.usa_receta_insumos);
    const evalInterna = mostrarEvaluacionInterna
      ? evaluarRentabilidadTarifa(t, insumos, { ...costosMaterialPromedio, categoria: activeCategory })
      : null;

    const borderLeftColor = evalInterna
      ? evalInterna.nivel === 'critico'
        ? '#ef4444'
        : evalInterna.nivel === 'revisar'
          ? '#f59e0b'
          : evalInterna.nivel === 'excelente'
            ? '#10b981'
            : '#38bdf8'
      : 'rgba(255, 255, 255, 0.08)';

    const badgeNivelVariant =
      evalInterna?.nivel === 'critico'
        ? 'danger'
        : evalInterna?.nivel === 'revisar'
          ? 'warning'
          : evalInterna?.nivel === 'excelente'
            ? 'success'
            : 'cyan';

    return (
      <div
        key={t.id}
        style={{
          background: 'rgba(13, 19, 31, 0.78)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderLeft: mostrarEvaluacionInterna ? `3px solid ${borderLeftColor}` : '1px solid rgba(255, 255, 255, 0.08)',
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
              {evalInterna && (
                <WjgBadge variant={badgeNivelVariant}>
                  {evalInterna.etiqueta} ({evalInterna.margenPctEstimado}%)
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
              {evalInterna && (
                <>
                  <WjgBadge variant="purple" icon={<Boxes size={11} />}>
                    Insumos: ${evalInterna.costoInsumosReceta.toLocaleString('es-CO')}
                  </WjgBadge>
                  {evalInterna.insumosPendientesValor.length > 0 && (
                    <WjgBadge variant="warning" icon={<AlertTriangle size={11} />}>
                      ⏳ Pendiente valor: {evalInterna.insumosPendientesValor.join(', ')}
                    </WjgBadge>
                  )}
                </>
              )}
            </div>

            {evalInterna && (
              <div
                className="tabular-nums"
                style={{
                  marginTop: '7px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  background: 'rgba(7, 10, 16, 0.55)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  fontSize: '0.72rem',
                  color: '#cbd5e1',
                  display: 'flex',
                  gap: '10px',
                  flexWrap: 'wrap',
                  alignItems: 'center'
                }}
              >
                <span style={{ color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
                  <Lock size={11} /> Interno:
                </span>
                <span>
                  Est. {evalInterna.tecnologiaInferida === 'FDM_FILAMENTO' ? 'Filamento' : 'Resina'} (~{evalInterna.gramosEstimadosFigura}g):{' '}
                  <strong>${evalInterna.costoEstimadoFabricacion.toLocaleString('es-CO')}</strong>
                </span>
                <span>
                  Costo est. total: <strong>${evalInterna.costoTotalInternoEstimado.toLocaleString('es-CO')}</strong>
                </span>
                <span style={{ color: evalInterna.margenNetoEstimado > 0 ? '#34d399' : '#f87171', fontWeight: 700 }}>
                  Margen est.: ${evalInterna.margenNetoEstimado.toLocaleString('es-CO')}
                </span>
                {(evalInterna.nivel === 'critico' || evalInterna.nivel === 'revisar') && (
                  <span style={{ color: '#fbbf24', fontWeight: 700 }}>
                    Sugerido ≥ ${evalInterna.precioMinimoSugerido.toLocaleString('es-CO')} COP
                  </span>
                )}
              </div>
            )}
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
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

        {/* Panel Interno de Rentabilidad (Solo Taller — No visible al cliente) */}
        {analisisCategoriaActual && analisisCategoriaActual.total > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
            <div
              style={{
                background: 'rgba(13, 19, 31, 0.85)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '12px',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Lock size={13} />
                  <span>ANÁLISIS INTERNO DE RENTABILIDAD (SOLO TALLER — NO VISIBLE AL CLIENTE)</span>
                </span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <WjgBadge variant="success">OK / Buenas: {analisisCategoriaActual.buenasOExcelentes}</WjgBadge>
                  <WjgBadge variant="warning">Revisar: {analisisCategoriaActual.revisar}</WjgBadge>
                  <WjgBadge variant="danger">Cambiar Precio: {analisisCategoriaActual.criticas}</WjgBadge>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <WjgTabs
                  variant="pills"
                  activeId={filtroInterno}
                  onChange={id => setFiltroInterno(id as any)}
                  tabs={[
                    { id: 'todos', label: 'Todos', badge: analisisCategoriaActual.total },
                    { id: 'criticos', label: 'Cambiar / Revisar', badge: analisisCategoriaActual.criticas + analisisCategoriaActual.revisar },
                    { id: 'catalogo', label: 'Catálogo' },
                    { id: 'personalizada', label: 'Personalizada' }
                  ]}
                />
              </div>
            </div>

            {analisisCategoriaActual.insumosPendientes.length > 0 && (
              <WjgAlertBanner
                tone="warning"
                compact
                icon={<AlertTriangle size={16} />}
                title="Insumos pendientes por asignar valor unitario"
              >
                {analisisCategoriaActual.insumosPendientes.join(', ')}. Al asignarles precio en <strong>Materiales → Insumos</strong>, la rentabilidad interna de los kits se recalcula automáticamente.
              </WjgAlertBanner>
            )}
          </div>
        )}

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
