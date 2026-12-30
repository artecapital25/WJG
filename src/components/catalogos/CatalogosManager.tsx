import React, { useState, useEffect } from 'react';
import { WjgConfirmModal, toast } from '../ui';
import {
  Settings,
  Layers,
  Wrench,
  Package,
  Users,
  Briefcase,
  CreditCard,
  Truck,
  X,
  Cloud,
  Zap,
  Sparkles
} from 'lucide-react';
import type {
  Resina,
  Filamento,
  Insumo,
  Maquina,
  Personal,
  Cliente,
  Proveedor,
  ConfiguracionTaller,
  TarifaTamano,
  TarifarioCategoria,
  Cotizacion,
  OrdenTrabajo,
  VentaExpress
} from '../../types';
import { TARIFARIO_CATEGORIAS_INICIALES } from '../../data/initialData';
import { TarifarioManagerView } from '../../features/tarifario';
import { CloudSyncService } from '../../services/cloudSyncService';
import type { ConfirmActionRequest, ZoomImageRequest } from './catalogosTypes';
import { MaterialesCatalogoTab } from './MaterialesCatalogoTab';
import { MaquinariaCatalogoTab } from './MaquinariaCatalogoTab';
import { DirectorioCatalogoTab } from './DirectorioCatalogoTab';
import { ConfiguracionTallerTab } from './ConfiguracionTallerTab';

export type CatalogCategory = 'materiales' | 'directorio' | 'ajustes';
export type SubTab = 'resinas' | 'filamentos' | 'insumos' | 'maquinaria' | 'personal' | 'clientes' | 'proveedores' | 'configuracion' | 'tarifas';

interface CatalogosManagerProps {
  initialCategory?: CatalogCategory;
  initialSubTab?: SubTab;
  resinas: Resina[];
  filamentos?: Filamento[];
  insumos: Insumo[];
  maquinas: Maquina[];
  personal: Personal[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  config: ConfiguracionTaller;
  tarifasTamanos?: TarifaTamano[];
  tarifarioCategorias?: TarifarioCategoria[];
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  onUpsertCliente?: (c: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente | void;
  onUpdateResinas: (r: Resina[]) => void;
  onDeleteResina?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateFilamentos?: (f: Filamento[]) => void;
  onDeleteFilamento?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateInsumos: (i: Insumo[]) => void;
  onDeleteInsumo?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateMaquinas: (m: Maquina[]) => void;
  onUpdatePersonal: (p: Personal[]) => void;
  onUpdateClientes: (c: Cliente[]) => void;
  onUpdateProveedores: (pr: Proveedor[]) => void;
  onUpdateConfig: (cfg: ConfiguracionTaller) => void;
  onUpdateTarifasTamanos?: (t: TarifaTamano[]) => void;
  onSaveTarifaTamano?: (tarifa: TarifaTamano, isEdit: boolean) => void;
  onDeleteTarifaTamano?: (tarifaId: string) => void;
  onSaveTarifarioCategoria?: (categoria: TarifarioCategoria, isEdit: boolean) => void;
  onDeleteTarifarioCategoria?: (categoriaId: string) => void;
  onOpenBackup?: () => void;
  onRefreshCatalogos?: () => Promise<void>;
  onNavigateToPersonal?: () => void;
}

export const CatalogosManager: React.FC<CatalogosManagerProps> = ({
  initialCategory,
  initialSubTab,
  resinas,
  filamentos = [],
  insumos,
  maquinas,
  personal,
  clientes,
  proveedores,
  config,
  tarifasTamanos = [],
  tarifarioCategorias = TARIFARIO_CATEGORIAS_INICIALES,
  cotizaciones = [],
  ventasExpress = [],
  ordenes = [],
  onUpsertCliente,
  onUpdateResinas,
  onDeleteResina,
  onUpdateFilamentos,
  onDeleteFilamento,
  onUpdateInsumos,
  onDeleteInsumo,
  onUpdateMaquinas,
  onUpdatePersonal,
  onUpdateClientes,
  onUpdateProveedores,
  onUpdateConfig,
  onUpdateTarifasTamanos,
  onSaveTarifaTamano,
  onDeleteTarifaTamano,
  onSaveTarifarioCategoria,
  onDeleteTarifarioCategoria,
  onOpenBackup,
  onRefreshCatalogos,
  onNavigateToPersonal
}) => {
  const determineDefaultSubTab = (cat?: CatalogCategory, explicitSub?: SubTab): SubTab => {
    if (explicitSub) return explicitSub;
    if (cat === 'materiales') return 'filamentos';
    if (cat === 'directorio') return 'clientes';
    return 'maquinaria';
  };

  const determineCategoryFromSubTab = (sub: SubTab): CatalogCategory => {
    if (sub === 'filamentos' || sub === 'resinas' || sub === 'insumos') return 'materiales';
    if (sub === 'clientes' || sub === 'proveedores' || sub === 'personal') return 'directorio';
    return 'ajustes';
  };

  const [activeCategory, setActiveCategory] = useState<CatalogCategory>(
    initialCategory || (initialSubTab ? determineCategoryFromSubTab(initialSubTab) : 'materiales')
  );

  const [subTab, setSubTab] = useState<SubTab>(
    determineDefaultSubTab(initialCategory, initialSubTab)
  );

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
      setSubTab(determineDefaultSubTab(initialCategory, initialSubTab));
    } else if (initialSubTab) {
      setActiveCategory(determineCategoryFromSubTab(initialSubTab));
      setSubTab(initialSubTab);
    }
  }, [initialCategory, initialSubTab]);


  const [searchQuery, setSearchQuery] = useState('');
  const [zoomModalImg, setZoomModalImg] = useState<ZoomImageRequest | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionRequest | null>(null);

  return (
    <div>
      <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 className="section-title">
            {initialCategory === 'materiales' ? (
              <>
                <Package size={22} color="var(--brand-cyan)" />
                Materiales & Bodega
              </>
            ) : initialCategory === 'directorio' ? (
              <>
                <Users size={22} color="var(--brand-cyan)" />
                Directorio Comercial
              </>
            ) : (
              <>
                <Settings size={22} color="var(--brand-cyan)" />
                Ajustes & Maquinaria de Taller
              </>
            )}
          </h2>
          <p className="section-subtitle">
            {initialCategory === 'materiales'
              ? 'Gestión de stock de filamentos FDM, resinas SLA e insumos de acabados'
              : initialCategory === 'directorio'
              ? 'Directorio unificado de clientes, proveedores y tarifas horarias de personal'
              : 'Parámetros de maquinaria, tarifario estándar por alturas y cuentas bancarias'}
          </p>
        </div>
        {onRefreshCatalogos && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              toast.info('Sincronizando catálogos con la nube...');
              await onRefreshCatalogos();
              toast.success('¡Catálogos sincronizados con la nube (Supabase)!');
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--brand-cyan)', borderColor: 'rgba(56, 189, 248, 0.4)' }}
            title="Trae las impresoras, insumos y tarifas creadas por compañeros desde Supabase"
          >
            <Cloud size={15} />
            <span>Sincronizar Catálogos Ahora</span>
          </button>
        )}
      </div>

      {/* Selector de Categorías Principales (Solo si no viene predeterminada por la navegación) */}
      {!initialCategory && (
        <div style={{
          display: 'flex',
          gap: '8px',
          overflowX: 'auto',
          padding: '6px',
          marginBottom: '14px',
          background: 'rgba(15, 23, 42, 0.65)',
          borderRadius: '12px',
          border: '1px solid var(--border-subtle)'
        }}>
          <button
            type="button"
            className={`btn btn-sm ${activeCategory === 'materiales' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              setActiveCategory('materiales');
              setSubTab('filamentos');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            <Package size={15} />
            <span>📦 Materiales ({filamentos.length + resinas.length + insumos.length})</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${activeCategory === 'directorio' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              setActiveCategory('directorio');
              setSubTab('clientes');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            <Users size={15} />
            <span>👥 Directorio ({clientes.length + proveedores.length})</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${activeCategory === 'ajustes' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              setActiveCategory('ajustes');
              setSubTab('maquinaria');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            <Wrench size={15} />
            <span>⚙️ Maquinaria & Taller ({maquinas.length})</span>
          </button>
        </div>
      )}

      {/* Subpestañas contextuales por Categoría Especializada (Opción B) */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {activeCategory === 'materiales' && (
          <>
            <button 
              className={`btn btn-sm ${subTab === 'filamentos' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('filamentos')}
            >
              <Zap size={14} />
              <span>🧵 Filamentos FDM ({filamentos.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'resinas' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('resinas')}
            >
              <Layers size={14} />
              <span>💧 Resinas SLA ({resinas.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'insumos' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('insumos')}
            >
              <Package size={14} />
              <span>📦 Insumos & Auxiliares ({insumos.length})</span>
            </button>
          </>
        )}

        {activeCategory === 'directorio' && (
          <>
            <button 
              className={`btn btn-sm ${subTab === 'clientes' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('clientes')}
            >
              <Users size={14} />
              <span>🏢 Clientes ({clientes.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'proveedores' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('proveedores')}
            >
              <Truck size={14} />
              <span>🚚 Proveedores ({proveedores.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'personal' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('personal')}
            >
              <Briefcase size={14} />
              <span>💼 Tarifas Personal ({personal.length})</span>
            </button>
          </>
        )}

        {activeCategory === 'ajustes' && (
          <>
            <button 
              className={`btn btn-sm ${subTab === 'maquinaria' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('maquinaria')}
            >
              <Wrench size={14} />
              <span>🖨️ Maquinaria ({maquinas.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'tarifas' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('tarifas')}
            >
              <Sparkles size={14} />
              <span>📐 Tarifario Tamaños ({tarifasTamanos.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'configuracion' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('configuracion')}
            >
              <CreditCard size={14} />
              <span>🏛️ Bancos & Taller</span>
            </button>
          </>
        )}
      </div>


      {(subTab === 'resinas' || subTab === 'filamentos' || subTab === 'insumos') && (
        <MaterialesCatalogoTab
          subTab={subTab}
          resinas={resinas}
          filamentos={filamentos}
          insumos={insumos}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onUpdateResinas={onUpdateResinas}
          onDeleteResina={onDeleteResina}
          onUpdateFilamentos={onUpdateFilamentos}
          onDeleteFilamento={onDeleteFilamento}
          onUpdateInsumos={onUpdateInsumos}
          onDeleteInsumo={onDeleteInsumo}
          onOpenZoom={setZoomModalImg}
          onRequestConfirm={setConfirmAction}
        />
      )}

      {subTab === 'maquinaria' && (
        <MaquinariaCatalogoTab
          maquinas={maquinas}
          config={config}
          onUpdateMaquinas={onUpdateMaquinas}
          onOpenZoom={setZoomModalImg}
          onRequestConfirm={setConfirmAction}
        />
      )}

      {(subTab === 'personal' || subTab === 'clientes' || subTab === 'proveedores') && (
        <DirectorioCatalogoTab
          subTab={subTab}
          personal={personal}
          clientes={clientes}
          proveedores={proveedores}
          cotizaciones={cotizaciones}
          ventasExpress={ventasExpress}
          ordenes={ordenes}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onUpsertCliente={onUpsertCliente}
          onUpdatePersonal={onUpdatePersonal}
          onUpdateClientes={onUpdateClientes}
          onUpdateProveedores={onUpdateProveedores}
          onNavigateToPersonal={onNavigateToPersonal}
          onRequestConfirm={setConfirmAction}
        />
      )}

      {subTab === 'configuracion' && (
        <ConfiguracionTallerTab
          config={config}
          maquinas={maquinas}
          onUpdateConfig={onUpdateConfig}
          onUpdateMaquinas={onUpdateMaquinas}
          onOpenBackup={onOpenBackup}
          onRequestConfirm={setConfirmAction}
        />
      )}

      {/* VISTA 8: TARIFARIO MODULAR DE TAMAÑOS, KITS Y PRECIOS OFICIALES */}
      {subTab === 'tarifas' && (
        <TarifarioManagerView
          categorias={tarifarioCategorias}
          tarifas={tarifasTamanos}
          insumos={insumos}
          resinas={resinas}
          filamentos={filamentos}
          config={config}
          onSaveCategoria={(cat, isEdit) => {
            if (onSaveTarifarioCategoria) {
              onSaveTarifarioCategoria(cat, isEdit);
            }
          }}
          onDeleteCategoria={(catId) => {
            if (onDeleteTarifarioCategoria) {
              onDeleteTarifarioCategoria(catId);
            }
          }}
          onSaveTarifa={(tarifa, isEdit) => {
            if (onSaveTarifaTamano) {
              onSaveTarifaTamano(tarifa, isEdit);
              return;
            }
            if (onUpdateTarifasTamanos) {
              const updated = isEdit
                ? tarifasTamanos.map(t => (t.id === tarifa.id ? tarifa : t))
                : [...tarifasTamanos, tarifa];
              onUpdateTarifasTamanos(updated);
            }
          }}
          onDeleteTarifa={(tarifaId) => {
            if (onDeleteTarifaTamano) {
              onDeleteTarifaTamano(tarifaId);
              return;
            }
            if (onUpdateTarifasTamanos) {
              onUpdateTarifasTamanos(tarifasTamanos.filter(t => t.id !== tarifaId));
              CloudSyncService.deleteTarifaTamano(tarifaId);
            }
          }}
        />
      )}

      {/* MODAL ZOOM DE FOTO EN ALTA DEFINICIÓN */}
      {zoomModalImg && (
        <div 
          onClick={() => setZoomModalImg(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.9)',
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '90vw',
              maxHeight: '90vh',
              background: '#0a0a0f',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              borderRadius: '16px',
              padding: '16px',
              boxShadow: '0 25px 60px rgba(0,0,0,0.8)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}
          >
            <button
              type="button"
              onClick={() => setZoomModalImg(null)}
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                color: '#fff',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--brand-cyan)', marginBottom: '12px' }}>
              {zoomModalImg.title}
            </div>
            <img
              src={zoomModalImg.url}
              alt={zoomModalImg.title}
              style={{
                maxWidth: '85vw',
                maxHeight: '75vh',
                objectFit: 'contain',
                borderRadius: '8px'
              }}
            />
          </div>
        </div>
      )}

      <WjgConfirmModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (confirmAction) {
            await confirmAction.onConfirm();
          }
        }}
        title={confirmAction?.title || 'Confirmar Acción'}
        message={confirmAction?.message || ''}
        confirmText={confirmAction?.confirmText || 'Confirmar'}
        variant={confirmAction?.variant || 'danger'}
      />

    </div>
  );
};
