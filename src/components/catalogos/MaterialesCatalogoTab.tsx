import React, { useState, useMemo } from 'react';
import { WjgBadge, WjgButton, WjgProgressBar, WjgSearchInput, getAlertSurfaceClassName, resolveStockAlert, toast } from '../ui';
import { Plus, Trash2, Edit3, ExternalLink, Camera } from 'lucide-react';
import type { Resina, Filamento, Insumo } from '../../types';
import { StorageService } from '../../services/storageService';
import { CloudSyncService, ensureValidUuid } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import type { ConfirmActionRequest, ZoomImageRequest } from './catalogosTypes';
import { MaterialModals } from './MaterialModals';

interface MaterialesCatalogoTabProps {
  subTab: 'resinas' | 'filamentos' | 'insumos';
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onUpdateResinas: (r: Resina[]) => void;
  onDeleteResina?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateFilamentos?: (f: Filamento[]) => void;
  onDeleteFilamento?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateInsumos: (i: Insumo[]) => void;
  onDeleteInsumo?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onOpenZoom: (img: ZoomImageRequest) => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export const MaterialesCatalogoTab: React.FC<MaterialesCatalogoTabProps> = ({
  subTab,
  resinas,
  filamentos,
  insumos,
  searchQuery,
  onSearchChange,
  onUpdateResinas,
  onDeleteResina,
  onUpdateFilamentos,
  onDeleteFilamento,
  onUpdateInsumos,
  onDeleteInsumo,
  onOpenZoom,
  onRequestConfirm
}) => {
  const [modalType, setModalType] = useState<'resina' | 'filamento' | 'insumo' | null>(null);
  const [itemEnEdicion, setItemEnEdicion] = useState<any>(null);

  const sortedResinas = useMemo(() => {
    return [...resinas].sort((a, b) => `${a.tipo} ${a.color}`.localeCompare(`${b.tipo} ${b.color}`));
  }, [resinas]);

  const sortedFilamentos = useMemo(() => {
    return [...filamentos].sort((a, b) => `${a.marca} ${a.tipo} ${a.color}`.localeCompare(`${b.marca} ${b.tipo} ${b.color}`));
  }, [filamentos]);

  const sortedInsumos = useMemo(() => {
    return [...insumos].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [insumos]);

  // HANDLERS RESINAS
  // -----------------------------------------------------------------
  const handleOpenModalResina = (res?: Resina) => {
    if (res) {
      setItemEnEdicion({ ...res, isEdit: true, imagen_url: res.imagen_url || '' });
    } else {
      setItemEnEdicion({
        id: ensureValidUuid(),
        tipo: 'Resina Standar',
        marca: 'Anycubic',
        color: 'Negro',
        volumen_l: 1.0,
        densidad_g_cm3: 1.13,
        peso_g: 1130,
        precio_compra: 89000,
        velocidad_impresion_mm_h: 20.0,
        imagen_url: '',
        isEdit: false
      });
    }
    setModalType('resina');
  };

  const handleSaveResina = (e: React.FormEvent) => {
    e.preventDefault();
    const peso = itemEnEdicion.peso_g || (itemEnEdicion.densidad_g_cm3 * (itemEnEdicion.volumen_l * 1000));
    const costo_gramo = peso > 0 ? (itemEnEdicion.precio_compra / peso) : 0;
    const resumen = `${itemEnEdicion.tipo} Color ${itemEnEdicion.color}`;

    const resinaGuardada: Resina = {
      id: itemEnEdicion.id,
      tipo: itemEnEdicion.tipo,
      marca: itemEnEdicion.marca,
      color: itemEnEdicion.color,
      volumen_l: Number(itemEnEdicion.volumen_l),
      densidad_g_cm3: Number(itemEnEdicion.densidad_g_cm3),
      peso_g: Number(peso),
      precio_compra: Number(itemEnEdicion.precio_compra),
      costo_gramo: Number(costo_gramo.toFixed(4)),
      velocidad_impresion_mm_h: Number(itemEnEdicion.velocidad_impresion_mm_h),
      resumen,
      imagen_url: itemEnEdicion.imagen_url || ''
    };

    let updated: Resina[];
    if (itemEnEdicion.isEdit) {
      updated = resinas.map(r => r.id === resinaGuardada.id ? resinaGuardada : r);
    } else {
      updated = [resinaGuardada, ...resinas];
    }

    onUpdateResinas(updated);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteResina = (id: string) => {
    const resinaABorrar = resinas.find(r => r.id === id);
    if (!resinaABorrar) return;

    onRequestConfirm({
      title: 'Eliminar Resina',
      message: `¿Eliminar definitivamente la resina "${resinaABorrar.tipo} (${resinaABorrar.color})"?\n\nEsta acción borrará el registro de Supabase y del inventario local de forma permanente.`,
      confirmText: 'Eliminar Resina',
      variant: 'danger',
      onConfirm: async () => {
        if (onDeleteResina) {
          const res = await onDeleteResina(id, resinaABorrar.tipo);
          if (res.success) {
            toast.success(`Resina "${resinaABorrar.tipo}" eliminada del catálogo`);
          } else {
            toast.error(res.error || 'No se pudo eliminar la resina en Supabase; se restauró el registro.');
          }
          return;
        }
        const updated = resinas.filter(r => r.id !== id);
        onUpdateResinas(updated);
        StorageService.saveResinas(updated);
        const ok = await CloudSyncService.deleteResina(id);
        if (ok) {
          toast.success(`Resina "${resinaABorrar.tipo}" eliminada del catálogo`);
        } else {
          toast.error('No se pudo eliminar la resina en Supabase.');
        }
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS FILAMENTOS
  // -----------------------------------------------------------------
  const handleOpenModalFilamento = (fil?: Filamento) => {
    if (fil) {
      setItemEnEdicion({ ...fil, isEdit: true, imagen_url: fil.imagen_url || '' });
    } else {
      setItemEnEdicion({
        id: ensureValidUuid(),
        marca: 'eSun',
        tipo: 'PLA+',
        color: 'Negro',
        peso_bobina_g: 1000,
        precio_compra: 85000,
        costo_gramo: 85,
        stock_actual_g: 1000,
        temperatura_nozzle: 215,
        temperatura_bed: 60,
        densidad_g_cm3: 1.24,
        enlace_compra: '',
        imagen_url: '',
        activo: true,
        isEdit: false
      });
    }
    setModalType('filamento');
  };

  const handleSaveFilamento = (e: React.FormEvent) => {
    e.preventDefault();
    const peso = Number(itemEnEdicion.peso_bobina_g) || 1000;
    const precio = Number(itemEnEdicion.precio_compra) || 85000;
    const costo_gramo = peso > 0 ? Number((precio / peso).toFixed(2)) : 85;

    const filamentoGuardado: Filamento = {
      id: itemEnEdicion.id || ensureValidUuid(),
      marca: itemEnEdicion.marca || 'Genérico',
      tipo: itemEnEdicion.tipo || 'PLA',
      color: itemEnEdicion.color || 'Negro',
      peso_bobina_g: peso,
      precio_compra: precio,
      costo_gramo: costo_gramo,
      stock_actual_g: Number(itemEnEdicion.stock_actual_g) || peso,
      temperatura_nozzle: Number(itemEnEdicion.temperatura_nozzle) || 215,
      temperatura_bed: Number(itemEnEdicion.temperatura_bed) || 60,
      densidad_g_cm3: Number(itemEnEdicion.densidad_g_cm3) || 1.24,
      enlace_compra: itemEnEdicion.enlace_compra || '',
      imagen_url: itemEnEdicion.imagen_url || '',
      activo: itemEnEdicion.activo !== false
    };

    let updated: Filamento[];
    if (itemEnEdicion.isEdit) {
      updated = filamentos.map(f => f.id === filamentoGuardado.id ? filamentoGuardado : f);
    } else {
      updated = [filamentoGuardado, ...filamentos];
    }

    if (onUpdateFilamentos) {
      onUpdateFilamentos(updated);
    } else {
      StorageService.saveFilamentos(updated);
      CloudSyncService.saveFilamento(filamentoGuardado);
    }
    toast.success(`Filamento "${filamentoGuardado.marca} ${filamentoGuardado.tipo} (${filamentoGuardado.color})" guardado`);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteFilamento = (id: string) => {
    const fil = filamentos.find(f => f.id === id);
    if (!fil) return;
    onRequestConfirm({
      title: 'Eliminar Filamento',
      message: `¿Eliminar definitivamente el filamento "${fil.marca} ${fil.tipo} (${fil.color})"?\n\nEsta acción borrará el registro de Supabase y del taller de forma permanente.`,
      confirmText: 'Eliminar Filamento',
      variant: 'danger',
      onConfirm: async () => {
        if (onDeleteFilamento) {
          const res = await onDeleteFilamento(id, fil.tipo);
          if (res.success) {
            toast.success('Filamento eliminado del taller');
          } else {
            toast.error(res.error || 'No se pudo eliminar el filamento en Supabase; se restauró el registro.');
          }
          return;
        }
        const updated = filamentos.filter(f => f.id !== id);
        StorageService.saveFilamentos(updated);
        const ok = await CloudSyncService.deleteFilamento(id);
        if (ok) {
          toast.success('Filamento eliminado del taller');
        } else {
          toast.error('No se pudo eliminar el filamento en Supabase.');
        }
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS INSUMOS
  // -----------------------------------------------------------------
  const handleOpenModalInsumo = (ins?: Insumo) => {
    if (ins) {
      setItemEnEdicion({ 
        ...ins, 
        isEdit: true, 
        imagen_url: ins.imagen_url || '',
        stock_actual: ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion,
        permite_fraccion: ins.permite_fraccion ?? ((ins.nombre || '').toLowerCase().includes('cinta') || (ins.nombre || '').toLowerCase().includes('velcro'))
      });
    } else {
      setItemEnEdicion({
        id: ensureValidUuid(),
        codigo: insumos.length + 1,
        nombre: '',
        marca: 'Genérico',
        categoria: 'Ferretería',
        presentacion: 1,
        stock_actual: 1,
        permite_fraccion: true,
        costo_total: 12000,
        enlace_compra: '',
        imagen_url: '',
        isEdit: false
      });
    }
    setModalType('insumo');
  };

  const handleSaveInsumo = (e: React.FormEvent) => {
    e.preventDefault();
    const presentacionNum = Number(itemEnEdicion.presentacion) || 1;
    const costoTotalNum = Number(itemEnEdicion.costo_total) || 0;
    const costo_unitario = presentacionNum > 0 
      ? (costoTotalNum / presentacionNum) 
      : costoTotalNum;

    const insumoGuardado: Insumo = {
      id: itemEnEdicion.id,
      codigo: itemEnEdicion.codigo || insumos.length + 1,
      nombre: itemEnEdicion.nombre,
      marca: itemEnEdicion.marca,
      categoria: itemEnEdicion.categoria,
      presentacion: Number(presentacionNum.toFixed(2)),
      stock_actual: itemEnEdicion.stock_actual !== undefined ? Number(Number(itemEnEdicion.stock_actual).toFixed(2)) : Number(presentacionNum.toFixed(2)),
      permite_fraccion: Boolean(itemEnEdicion.permite_fraccion),
      costo_total: costoTotalNum,
      costo_unitario: Number(costo_unitario.toFixed(2)),
      enlace_compra: itemEnEdicion.enlace_compra,
      imagen_url: itemEnEdicion.imagen_url || ''
    };

    let updated: Insumo[];
    if (itemEnEdicion.isEdit) {
      updated = insumos.map(i => i.id === insumoGuardado.id ? insumoGuardado : i);
    } else {
      updated = [insumoGuardado, ...insumos];
    }

    onUpdateInsumos(updated);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteInsumo = (id: string) => {
    const insumoABorrar = insumos.find(i => i.id === id);
    if (!insumoABorrar) return;

    onRequestConfirm({
      title: 'Eliminar Insumo',
      message: `¿Eliminar definitivamente el insumo "${insumoABorrar.nombre}"?\n\nEsta acción borrará el registro de Supabase y del taller de forma permanente.`,
      confirmText: 'Eliminar Insumo',
      variant: 'danger',
      onConfirm: async () => {
        if (onDeleteInsumo) {
          const res = await onDeleteInsumo(id, insumoABorrar.nombre);
          if (res.success) {
            toast.success(`Insumo "${insumoABorrar.nombre}" eliminado`);
          } else {
            toast.error(res.error || 'No se pudo eliminar el insumo en Supabase; se restauró el registro.');
          }
          return;
        }
        const updated = insumos.filter(i => i.id !== id);
        onUpdateInsumos(updated);
        StorageService.saveInsumos(updated);
        const ok = await CloudSyncService.deleteInsumo(id);
        if (ok) {
          toast.success(`Insumo "${insumoABorrar.nombre}" eliminado`);
        } else {
          toast.error('No se pudo eliminar el insumo en Supabase.');
        }
      }
    });
  };

  return (
    <>
      {/* VISTA 1: RESINAS */}
      {subTab === 'resinas' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Catálogo de Resinas 3D</h3>
            <WjgButton variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalResina()}>
              Agregar Resina
            </WjgButton>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedResinas.map(res => {
              const pesoActual = Number(res.peso_g) || 0;
              const stockAlert = resolveStockAlert({
                actual: pesoActual,
                tipo: 'resina',
                capacidadMaxima: 1000,
                cancelado: res.activo === false,
              });
              return (
              <div
                key={res.id}
                className={getAlertSurfaceClassName(stockAlert.tone)}
                style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      {/* Miniatura de Resina */}
                      {res.imagen_url ? (
                        <div 
                          onClick={() => onOpenZoom({ url: res.imagen_url!, title: `${res.tipo} - ${res.color}` })}
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            flexShrink: 0,
                            cursor: 'pointer',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            background: '#050508'
                          }}
                          title="Clic para ampliar foto"
                        >
                          <img src={res.imagen_url} alt={res.tipo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ) : (
                        <div 
                          onClick={() => handleOpenModalResina(res)}
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            background: 'rgba(56, 189, 248, 0.08)',
                            border: '1px dashed rgba(56, 189, 248, 0.3)',
                            cursor: 'pointer',
                            color: 'var(--brand-cyan)'
                          }}
                          title="Agregar foto a esta resina"
                        >
                          <Camera size={18} />
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {res.tipo}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--brand-cyan)', fontWeight: 600 }}>
                          Color: {res.color}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                      <WjgButton
                        variant="secondary"
                        size="sm"
                        style={{ padding: '4px 8px', minHeight: 'auto' }}
                        onClick={() => handleOpenModalResina(res)}
                        title="Editar resina y foto"
                      >
                        <Edit3 size={13} />
                      </WjgButton>
                      <WjgButton
                        variant="danger"
                        size="sm"
                        style={{ padding: '4px 8px', minHeight: 'auto' }}
                        onClick={() => handleDeleteResina(res.id)}
                        title="Eliminar resina"
                      >
                        <Trash2 size={13} />
                      </WjgButton>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' }}>
                      <span>Marca: {res.marca} • {res.densidad_g_cm3} g/cm³</span>
                      <WjgBadge variant={stockAlert.badgeVariant}>
                        {stockAlert.label}: {pesoActual}g
                      </WjgBadge>
                    </div>
                    <WjgProgressBar percent={stockAlert.percent ?? 0} size="sm" showPercent={false} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', fontSize: '0.85rem', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  <span style={{ color: 'var(--brand-cyan)', fontWeight: 600 }}>
                    ${res.costo_gramo.toFixed(1)} / g (${res.precio_compra.toLocaleString('es-CO')}/bote)
                  </span>
                  <span style={{ color: 'var(--text-subtle)' }}>
                    {res.velocidad_impresion_mm_h} mm/h
                  </span>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VISTA FILAMENTOS (FDM) */}
      {subTab === 'filamentos' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Catálogo de Filamentos 3D (FDM)</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                Bobinas de PLA, PETG, ABS, TPU con control de costo por gramo y stock en bodega
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <WjgSearchInput
                compact
                placeholder="Buscar filamento..."
                value={searchQuery}
                onChange={onSearchChange}
                style={{ width: '210px' }}
              />
              <WjgButton variant="save" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalFilamento()}>
                Agregar Filamento
              </WjgButton>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedFilamentos
              .filter(f => 
                f.marca.toLowerCase().includes(searchQuery.toLowerCase()) || 
                f.tipo.toLowerCase().includes(searchQuery.toLowerCase()) || 
                f.color.toLowerCase().includes(searchQuery.toLowerCase())
              )
              .map(fil => {
                const gramosFil = Number(fil.stock_actual_g) || 0;
                const pesoBobina = fil.peso_bobina_g || 1000;
                const stockAlert = resolveStockAlert({
                  actual: gramosFil,
                  tipo: 'filamento',
                  capacidadMaxima: pesoBobina,
                  cancelado: fil.activo === false,
                });
                return (
                <div
                  key={fil.id}
                  className={getAlertSurfaceClassName(stockAlert.tone)}
                  style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ 
                            display: 'inline-block', 
                            width: '12px', 
                            height: '12px', 
                            borderRadius: '50%', 
                            background: fil.color.toLowerCase().includes('negro') ? '#1e293b' :
                              fil.color.toLowerCase().includes('blanco') ? '#f8fafc' :
                              fil.color.toLowerCase().includes('rojo') ? '#ef4444' :
                              fil.color.toLowerCase().includes('azul') ? '#3b82f6' :
                              fil.color.toLowerCase().includes('gris') ? '#94a3b8' :
                              fil.color.toLowerCase().includes('verde') ? '#22c55e' :
                              fil.color.toLowerCase().includes('amarillo') ? '#eab308' : 'var(--brand-cyan)',
                            border: '1px solid rgba(255,255,255,0.3)'
                          }} />
                          <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
                            {fil.marca} {fil.tipo}
                          </h4>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--brand-cyan)', fontWeight: 600, marginTop: '2px' }}>
                          Color: {fil.color}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '4px' }}>
                        {fil.enlace_compra && (
                          <a href={fil.enlace_compra} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-cyan)', padding: '3px 4px' }} title="Ver enlace">
                            <ExternalLink size={13} />
                          </a>
                        )}
                        <WjgButton
                          variant="secondary"
                          size="sm"
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleOpenModalFilamento(fil)}
                          title="Editar filamento"
                        >
                          <Edit3 size={13} />
                        </WjgButton>
                        <WjgButton
                          variant="danger"
                          size="sm"
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleDeleteFilamento(fil.id)}
                          title="Eliminar filamento"
                        >
                          <Trash2 size={13} />
                        </WjgButton>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>🌡️ Nozzle: {fil.temperatura_nozzle || 215}°C • Bed: {fil.temperatura_bed || 60}°C</span>
                        <span>{fil.densidad_g_cm3 || 1.24} g/cm³</span>
                      </div>
                      
                      {/* Barra de Stock con Escala 0% -> 100% */}
                      <div style={{ marginTop: '6px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', marginBottom: '4px', gap: '6px' }}>
                          <WjgBadge variant={stockAlert.badgeVariant}>
                            {stockAlert.label}: {gramosFil}g
                          </WjgBadge>
                          <span className="tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                            {stockAlert.percent ?? 0}% de bobina ({pesoBobina}g)
                          </span>
                        </div>
                        <WjgProgressBar percent={stockAlert.percent ?? 0} size="sm" showPercent={false} />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '0.85rem', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ color: 'var(--brand-cyan)', fontWeight: 700 }}>
                      ${fil.costo_gramo.toFixed(2)} COP / gramo
                    </span>
                    <span style={{ color: 'var(--text-subtle)', fontSize: '0.75rem' }}>
                      ${fil.precio_compra.toLocaleString('es-CO')} / {fil.peso_bobina_g}g
                    </span>
                  </div>
                </div>
                );
              })}
          </div>
        </div>
      )}

      {/* VISTA 2: INSUMOS */}
      {subTab === 'insumos' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Insumos de Acabados & Taller</h3>
              <WjgButton variant="save" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalInsumo()}>
                Agregar Insumo
              </WjgButton>
            </div>
            <WjgSearchInput
              compact
              placeholder="Buscar insumo (pescadores, tornillos, imanes...)..."
              value={searchQuery}
              onChange={onSearchChange}
              style={{ width: '250px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedInsumos
              .filter(i => i.nombre.toLowerCase().includes(searchQuery.toLowerCase()) || i.categoria.toLowerCase().includes(searchQuery.toLowerCase()))
              .map(ins => {
                const stockActual = ins.stock_actual !== undefined ? Number(ins.stock_actual) : Number(ins.presentacion) || 0;
                const stockAlert = resolveStockAlert({
                  actual: stockActual,
                  tipo: 'insumo',
                  capacidadMaxima: Math.max(Number(ins.presentacion) || 6, 6),
                  cancelado: ins.activo === false,
                });
                return (
                <div
                  key={ins.id}
                  className={getAlertSurfaceClassName(stockAlert.tone)}
                  style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.72rem', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--brand-cyan)', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                          {ins.categoria}
                        </span>
                        <WjgBadge variant={stockAlert.badgeVariant}>
                          {stockAlert.label} ({Number(stockActual.toFixed(2))} {ins.unidad_medida || 'und'})
                        </WjgBadge>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                        {ins.enlace_compra && (
                          <a href={ins.enlace_compra} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-cyan)', padding: '2px 4px' }} title="Ver enlace de compra">
                            <ExternalLink size={14} />
                          </a>
                        )}
                        <WjgButton
                          variant="secondary"
                          size="sm"
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleOpenModalInsumo(ins)}
                          title="Editar insumo y foto"
                        >
                          <Edit3 size={13} />
                        </WjgButton>
                        <WjgButton
                          variant="danger"
                          size="sm"
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleDeleteInsumo(ins.id)}
                          title="Eliminar insumo"
                        >
                          <Trash2 size={13} />
                        </WjgButton>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                      {/* Miniatura de Foto del Insumo (pescador, tornillo, imán, etc.) */}
                      {ins.imagen_url ? (
                        <div
                          onClick={() => onOpenZoom({ url: ins.imagen_url!, title: ins.nombre })}
                          style={{
                            width: '54px',
                            height: '54px',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            flexShrink: 0,
                            cursor: 'pointer',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            background: '#050508'
                          }}
                          title="Clic para ampliar foto"
                        >
                          <img src={ins.imagen_url} alt={ins.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ) : (
                        <div
                          onClick={() => handleOpenModalInsumo(ins)}
                          style={{
                            width: '54px',
                            height: '54px',
                            borderRadius: '8px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px dashed rgba(255, 255, 255, 0.18)',
                            cursor: 'pointer',
                            color: 'var(--text-muted)',
                            gap: '2px'
                          }}
                          title="Tomar o agregar foto"
                        >
                          <Camera size={16} />
                          <span style={{ fontSize: '0.62rem' }}>+ Foto</span>
                        </div>
                      )}

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: '1.25', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span>{ins.nombre}</span>
                          {(ins.permite_fraccion || (ins.nombre || '').toLowerCase().includes('cinta')) && (
                            <span style={{ fontSize: '0.65rem', background: 'var(--wjg-tone-warning-bg)', color: 'var(--wjg-tone-warning-text)', border: '1px solid var(--wjg-tone-warning-border)', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                              Fraccionable / %
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Marca: {ins.marca} | Presentación: {ins.presentacion} {ins.stock_actual !== undefined ? `| Stock Bodega: ${Number(ins.stock_actual).toFixed(2)}` : ''}
                        </div>
                        <div style={{ marginTop: '6px' }}>
                          <WjgProgressBar percent={stockAlert.percent ?? 0} size="sm" showPercent={false} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '10px', fontWeight: 700, color: 'var(--accent-success)', fontSize: '0.88rem', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    ${ins.costo_unitario.toLocaleString('es-CO')} / unidad <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>(Total: ${ins.costo_total.toLocaleString('es-CO')} • 10%: ${Math.round(ins.costo_total * 0.1).toLocaleString('es-CO')})</span>
                  </div>
                </div>
                );
              })}
          </div>
        </div>
      )}

      <MaterialModals
        modalType={modalType}
        itemEnEdicion={itemEnEdicion}
        setItemEnEdicion={setItemEnEdicion}
        onSaveResina={handleSaveResina}
        onSaveFilamento={handleSaveFilamento}
        onSaveInsumo={handleSaveInsumo}
        onClose={() => setModalType(null)}
      />
    </>
  );
};
