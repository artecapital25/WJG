import React, { useState, useEffect } from 'react';
import { WjgButton, WjgConfirmModal, toast } from '../ui';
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
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<Cloud size={15} />}
            onClick={async () => {
              toast.info('Sincronizando catálogos con la nube...');
              await onRefreshCatalogos();
              toast.success('¡Catálogos sincronizados con la nube (Supabase)!');
            }}
            style={{ color: 'var(--brand-cyan)', borderColor: 'var(--wjg-tone-cyan-border)' }}
            title="Trae las impresoras, insumos y tarifas creadas por compañeros desde Supabase"
          >
            Sincronizar Catálogos Ahora
          </WjgButton>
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
          background: 'var(--bg-elevated)',
          borderRadius: '12px',
          border: '1px solid var(--border-subtle)'
        }}>
          <WjgButton
            type="button"
            size="sm"
            variant={activeCategory === 'materiales' ? 'cyan' : 'ghost'}
            leftIcon={<Package size={15} />}
            onClick={() => {
              setActiveCategory('materiales');
              setSubTab('filamentos');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            📦 Materiales ({filamentos.length + resinas.length + insumos.length})
          </WjgButton>

          <WjgButton
            type="button"
            size="sm"
            variant={activeCategory === 'directorio' ? 'cyan' : 'ghost'}
            leftIcon={<Users size={15} />}
            onClick={() => {
              setActiveCategory('directorio');
              setSubTab('clientes');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            👥 Directorio ({clientes.length + proveedores.length})
          </WjgButton>

          <WjgButton
            type="button"
            size="sm"
            variant={activeCategory === 'ajustes' ? 'cyan' : 'ghost'}
            leftIcon={<Wrench size={15} />}
            onClick={() => {
              setActiveCategory('ajustes');
              setSubTab('maquinaria');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            ⚙️ Maquinaria & Taller ({maquinas.length})
          </WjgButton>
        </div>
      )}

      {/* Subpestañas contextuales por Categoría Especializada (Opción B) */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {activeCategory === 'materiales' && (
          <>
            <WjgButton
              size="sm"
              variant={subTab === 'filamentos' ? 'cyan' : 'secondary'}
              leftIcon={<Zap size={14} />}
              onClick={() => setSubTab('filamentos')}
            >
              🧵 Filamentos FDM ({filamentos.length})
            </WjgButton>

            <WjgButton
              size="sm"
              variant={subTab === 'resinas' ? 'cyan' : 'secondary'}
              leftIcon={<Layers size={14} />}
              onClick={() => setSubTab('resinas')}
            >
              💧 Resinas SLA ({resinas.length})
            </WjgButton>

            <WjgButton
              size="sm"
              variant={subTab === 'insumos' ? 'cyan' : 'secondary'}
              leftIcon={<Package size={14} />}
              onClick={() => setSubTab('insumos')}
            >
              📦 Insumos & Auxiliares ({insumos.length})
            </WjgButton>
          </>
        )}

        {activeCategory === 'directorio' && (
          <>
            <WjgButton
              size="sm"
              variant={subTab === 'clientes' ? 'cyan' : 'secondary'}
              leftIcon={<Users size={14} />}
              onClick={() => setSubTab('clientes')}
            >
              🏢 Clientes ({clientes.length})
            </WjgButton>

            <WjgButton
              size="sm"
              variant={subTab === 'proveedores' ? 'cyan' : 'secondary'}
              leftIcon={<Truck size={14} />}
              onClick={() => setSubTab('proveedores')}
            >
              🚚 Proveedores ({proveedores.length})
            </WjgButton>

            <WjgButton
              size="sm"
              variant={subTab === 'personal' ? 'cyan' : 'secondary'}
              leftIcon={<Briefcase size={14} />}
              onClick={() => setSubTab('personal')}
            >
              💼 Tarifas Personal ({personal.length})
            </WjgButton>
          </>
        )}

        {activeCategory === 'ajustes' && (
          <>
            <WjgButton
              size="sm"
              variant={subTab === 'maquinaria' ? 'cyan' : 'secondary'}
              leftIcon={<Wrench size={14} />}
              onClick={() => setSubTab('maquinaria')}
            >
              🖨️ Maquinaria ({maquinas.length})
            </WjgButton>

            <WjgButton
              size="sm"
              variant={subTab === 'tarifas' ? 'cyan' : 'secondary'}
              leftIcon={<Sparkles size={14} />}
              onClick={() => setSubTab('tarifas')}
            >
              📐 Tarifario Tamaños ({tarifasTamanos.length})
            </WjgButton>

            <WjgButton
              size="sm"
              variant={subTab === 'configuracion' ? 'cyan' : 'secondary'}
              leftIcon={<CreditCard size={14} />}
              onClick={() => setSubTab('configuracion')}
            >
              🏛️ Bancos & Taller
            </WjgButton>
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
              background: 'var(--bg-surface)',
              border: '1px solid var(--wjg-tone-cyan-border)',
              borderRadius: '16px',
              padding: '16px',
              boxShadow: 'var(--shadow-lg)',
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
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-main)',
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
