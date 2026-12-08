import React, { useRef, useState } from 'react';
import {
  Boxes,
  Camera,
  CheckCircle2,
  Package,
  Plus,
  Sparkles,
  Trash2,
  Wrench
} from 'lucide-react';
import type {
  ConfiguracionTaller,
  ProductoStock,
  TarifaTamano
} from '../../types';
import type {
  EstadoEntregaPOS,
  ModoDescuentoStockPOS,
  VentaExpressItem
} from '../../types/pos';
import { processAndOptimizeImage } from '../../services/imageService';
import { isPosNoDeductionAllowed, resolveDefaultPosStockMode } from '../../services/operationalRulesService';
import { TEMATICAS_SUGERIDAS } from '../../features/tarifario';
import {
  createEmptyPosItem,
  normalizePosItem,
  summarizeVentaItems
} from '../../utils/posItemsHelper';
import { WjgBadge, WjgButton, WjgSelect, toast } from '../ui';

const PRODUCTOS_SUGERIDOS = [
  'Figura Personalizada en Resina',
  'Miniatura Pintada a Mano',
  'Estatua Coleccionable',
  'Diorama / Escenario',
  'Llavero / Accesorio Geek'
];

export interface POSItemsCartEditorProps {
  items: VentaExpressItem[];
  onChange: (nextItems: VentaExpressItem[]) => void;
  productosStock?: ProductoStock[];
  tarifasTamanos?: TarifaTamano[];
  config?: ConfiguracionTaller;
  onOpenTarifarioForIndex?: (index: number) => void;
}

export const POSItemsCartEditor: React.FC<POSItemsCartEditorProps> = ({
  items,
  onChange,
  productosStock = [],
  tarifasTamanos = [],
  config,
  onOpenTarifarioForIndex
}) => {
  const [processingIdx, setProcessingIdx] = useState<number | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const summary = summarizeVentaItems(items);

  const updateItemAt = (index: number, patch: Partial<VentaExpressItem>) => {
    const next = items.map((it, i) => {
      if (i !== index) return it;
      return normalizePosItem({ ...it, ...patch });
    });
    onChange(next);
  };

  const handleImageUpload = async (
    index: number,
    itemId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setProcessingIdx(index);
      const optimized = await processAndOptimizeImage(file, 800, 800, 0.82);
      updateItemAt(index, { foto_url: optimized });
      toast.success(`Foto cargada en Producto #${index + 1}`);
    } catch {
      toast.error('No se pudo procesar la imagen.');
    } finally {
      setProcessingIdx(null);
      if (fileInputRefs.current[itemId]) {
        fileInputRefs.current[itemId]!.value = '';
      }
    }
  };

  const handleSelectStock = (index: number, prodId: string) => {
    const current = items[index];
    if (!prodId) {
      updateItemAt(index, {
        producto_stock_id: undefined,
        modo_descuento_stock: 'ninguno'
      });
      return;
    }

    const prod = productosStock.find(p => p.id === prodId);
    if (!prod) return;

    const cant = Math.max(1, current.cantidad || 1);
    const disp = Math.max(0, Number(prod.stock_actual) || 0);
    const defaultStockMode = resolveDefaultPosStockMode(config);

    let estadoEntrega: EstadoEntregaPOS = 'entregado';
    let entregadas = cant;
    let modoStock: ModoDescuentoStockPOS = defaultStockMode === 'ninguno' ? 'inmediato' : defaultStockMode;

    if (disp <= 0) {
      estadoEntrega = 'no_entregado';
      entregadas = 0;
      modoStock = 'ninguno';
    } else if (disp < cant) {
      estadoEntrega = 'parcial';
      entregadas = disp;
    }

    updateItemAt(index, {
      producto_stock_id: prod.id,
      nombre_producto: prod.nombre,
      precio_unitario: Number(prod.precio_unitario) || current.precio_unitario || 0,
      foto_url: current.foto_url || prod.imagen_url || undefined,
      estado_entrega: estadoEntrega,
      cantidad_entregada: entregadas,
      modo_descuento_stock: modoStock
    });
  };

  const handleSetEstadoEntrega = (index: number, nuevoEstado: EstadoEntregaPOS) => {
    const current = items[index];
    if (nuevoEstado === 'entregado') {
      updateItemAt(index, {
        estado_entrega: 'entregado',
        cantidad_entregada: current.cantidad,
        modo_descuento_stock: current.producto_stock_id
          ? (current.modo_descuento_stock && current.modo_descuento_stock !== 'ninguno'
              ? current.modo_descuento_stock
              : resolveDefaultPosStockMode(config))
          : 'ninguno'
      });
    } else if (nuevoEstado === 'no_entregado') {
      updateItemAt(index, {
        estado_entrega: 'no_entregado',
        cantidad_entregada: 0
      });
    } else {
      // Entrega Parcial: si solo había 1 unidad, subir a 2 para permitir 1 entregada + 1 a taller
      const cantFinal = current.cantidad <= 1 ? 2 : current.cantidad;
      const defaultEnt = Math.max(1, Math.min(cantFinal - 1, current.cantidad_entregada || 1));
      updateItemAt(index, {
        cantidad: cantFinal,
        estado_entrega: 'parcial',
        cantidad_entregada: defaultEnt,
        modo_descuento_stock: current.producto_stock_id
          ? (current.modo_descuento_stock && current.modo_descuento_stock !== 'ninguno'
              ? current.modo_descuento_stock
              : resolveDefaultPosStockMode(config))
          : 'ninguno'
      });
    }
  };

  const handleAddItem = () => {
    onChange([
      ...items,
      createEmptyPosItem({
        precio_unitario: 0,
        estado_entrega: 'no_entregado'
      })
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== index));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Package size={15} />
          PRODUCTOS DE LA VENTA ({items.length})
        </span>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {summary.cantidadEntregadaTotal > 0 && (
            <WjgBadge variant="success">
              ✅ {summary.cantidadEntregadaTotal} entregada(s)
            </WjgBadge>
          )}
          {summary.cantidadPendienteTotal > 0 && (
            <WjgBadge variant="warning">
              🛠️ {summary.cantidadPendienteTotal} a taller
            </WjgBadge>
          )}
        </div>
      </div>

      {items.map((item, idx) => {
        const stockObj = item.producto_stock_id
          ? productosStock.find(p => p.id === item.producto_stock_id)
          : undefined;
        const stockInsuficiente =
          Boolean(stockObj) &&
          item.cantidad_entregada > 0 &&
          (stockObj!.stock_actual || 0) < item.cantidad_entregada;

        return (
          <div
            key={item.id}
            style={{
              background: 'rgba(15, 23, 42, 0.55)',
              border: item.estado_entrega === 'parcial'
                ? '1px solid rgba(245, 158, 11, 0.45)'
                : item.estado_entrega === 'entregado'
                  ? '1px solid rgba(16, 185, 129, 0.35)'
                  : '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              minWidth: 0,
              maxWidth: '100%',
              boxSizing: 'border-box'
            }}
          >
            {/* Cabecera del casillero */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'rgba(56, 189, 248, 0.16)',
                    color: '#38bdf8',
                    border: '1px solid rgba(56, 189, 248, 0.35)'
                  }}
                >
                  Producto #{idx + 1}
                </span>
                <span className="tabular-nums" style={{ fontSize: '0.8rem', fontWeight: 800, color: '#fff' }}>
                  ${item.subtotal.toLocaleString('es-CO')} COP
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {tarifasTamanos.length > 0 && onOpenTarifarioForIndex && (
                  <button
                    type="button"
                    onClick={() => onOpenTarifarioForIndex(idx)}
                    style={{
                      background: 'rgba(56, 189, 248, 0.14)',
                      border: '1px solid rgba(56, 189, 248, 0.4)',
                      color: '#38bdf8',
                      borderRadius: '7px',
                      padding: '4px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <Sparkles size={12} />
                    <span>Tarifario</span>
                  </button>
                )}

                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    title="Quitar este producto"
                    style={{
                      background: 'rgba(239, 68, 68, 0.14)',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      color: '#f87171',
                      borderRadius: '7px',
                      padding: '4px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <Trash2 size={12} />
                    <span>Quitar</span>
                  </button>
                )}
              </div>
            </div>

            {/* Foto + Stock Vitrina */}
            <div style={{ display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr)', gap: '10px', alignItems: 'start', minWidth: 0 }}>
              <div>
                {item.foto_url ? (
                  <div style={{ position: 'relative', width: '92px', height: '92px', borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                    <img src={item.foto_url} alt={item.nombre_producto || `Producto ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      type="button"
                      onClick={() => updateItemAt(idx, { foto_url: undefined })}
                      title="Quitar foto"
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '4px',
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(239, 68, 68, 0.9)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      width: '92px',
                      height: '92px',
                      borderRadius: '10px',
                      border: '1.5px dashed rgba(56, 189, 248, 0.4)',
                      background: 'rgba(0, 0, 0, 0.25)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      padding: '6px',
                      textAlign: 'center'
                    }}
                  >
                    <Camera size={18} color="#38bdf8" />
                    <button
                      type="button"
                      onClick={() => fileInputRefs.current[item.id]?.click()}
                      style={{
                        background: 'rgba(56, 189, 248, 0.16)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        color: '#38bdf8',
                        borderRadius: '6px',
                        padding: '2px 6px',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {processingIdx === idx ? '...' : 'Subir foto'}
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  ref={el => {
                    fileInputRefs.current[item.id] = el;
                  }}
                  style={{ display: 'none' }}
                  onChange={e => handleImageUpload(idx, item.id, e)}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
                {/* Selector de Stock Físico */}
                {productosStock.length > 0 && (
                  <div>
                    <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '3px' }}>
                      <Boxes size={12} />
                      <span>Vitrina / Stock Físico (opcional)</span>
                    </label>
                    <WjgSelect
                      compact
                      value={item.producto_stock_id || ''}
                      onChange={val => handleSelectStock(idx, val)}
                      searchPlaceholder="Buscar en vitrina..."
                      options={[
                        { value: '', label: 'Personalizado / A pedido', subtitle: 'Sin vínculo a vitrina' },
                        ...productosStock.map(p => ({
                          value: p.id,
                          label: p.nombre,
                          subtitle: `Stock: ${p.stock_actual} ud • $${p.precio_unitario.toLocaleString('es-CO')}`
                        }))
                      ]}
                    />
                  </div>
                )}

                {/* Nombre del producto */}
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>
                    Nombre del Producto / Figura *
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Cascanueces Navideño 15 cm"
                    value={item.nombre_producto}
                    onChange={e => updateItemAt(idx, { nombre_producto: e.target.value })}
                    required
                  />
                  {!item.nombre_producto.trim() && (
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '4px' }}>
                      {PRODUCTOS_SUGERIDOS.slice(0, 2).map(sug => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => updateItemAt(idx, { nombre_producto: sug })}
                          style={{
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '6px',
                            padding: '2px 6px',
                            fontSize: '0.66rem',
                            color: 'var(--text-muted)',
                            cursor: 'pointer'
                          }}
                        >
                          + {sug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Cantidad y Precio Unitario */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 92px), 1fr))', gap: '8px', alignItems: 'end', minWidth: 0 }}>
              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>
                  Cant.
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  className="form-input"
                  min="1"
                  max="999"
                  step="1"
                  value={item.cantidad}
                  onChange={e => {
                    const nuevaCant = Math.max(1, parseInt(e.target.value, 10) || 1);
                    updateItemAt(idx, { cantidad: nuevaCant });
                  }}
                  style={{ textAlign: 'center', fontWeight: 800 }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>
                  Precio Unit. (COP) *
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  className="form-input"
                  min="0"
                  step="any"
                  value={item.precio_unitario === 0 ? '' : item.precio_unitario}
                  placeholder="Ej: 45000"
                  onChange={e =>
                    updateItemAt(idx, {
                      precio_unitario: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value))
                    })
                  }
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>
                  Temática (opc.)
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Navidad, Anime..."
                  value={item.tematica_ocasion || ''}
                  onChange={e => updateItemAt(idx, { tematica_ocasion: e.target.value })}
                />
              </div>
            </div>

            {/* Selector rápido de temáticas */}
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {TEMATICAS_SUGERIDAS.slice(0, 5).map(tema => {
                const active = (item.tematica_ocasion || '').trim().toLowerCase() === tema.toLowerCase();
                return (
                  <button
                    key={tema}
                    type="button"
                    onClick={() => updateItemAt(idx, { tematica_ocasion: active ? '' : tema })}
                    style={{
                      padding: '2px 7px',
                      borderRadius: '999px',
                      fontSize: '0.65rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: active ? '1px solid rgba(56, 189, 248, 0.6)' : '1px solid rgba(255, 255, 255, 0.1)',
                      background: active ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                      color: active ? '#38bdf8' : 'var(--text-muted)'
                    }}
                  >
                    {tema}
                  </button>
                );
              })}
            </div>

            {/* BOTÓN / SELECTOR DE ESTADO DE ENTREGA (Entregado | Entrega Parcial | No Entregado) */}
            <div
              style={{
                background: 'rgba(0, 0, 0, 0.25)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '9px'
              }}
            >
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>ESTADO DE ENTREGA DE ESTE PRODUCTO:</span>
                {stockObj && (
                  <span style={{ color: stockObj.stock_actual > 0 ? '#34d399' : '#f87171' }}>
                    En vitrina: {stockObj.stock_actual} und.
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px', minWidth: 0 }}>
                <button
                  type="button"
                  onClick={() => handleSetEstadoEntrega(idx, 'entregado')}
                  style={{
                    padding: '6px 6px',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: item.estado_entrega === 'entregado' ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.12)',
                    background: item.estado_entrega === 'entregado' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.04)',
                    color: item.estado_entrega === 'entregado' ? '#34d399' : '#cbd5e1'
                  }}
                >
                  ✅ Entregado
                </button>

                <button
                  type="button"
                  onClick={() => handleSetEstadoEntrega(idx, 'parcial')}
                  style={{
                    padding: '6px 6px',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: item.estado_entrega === 'parcial' ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.12)',
                    background: item.estado_entrega === 'parcial' ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255,255,255,0.04)',
                    color: item.estado_entrega === 'parcial' ? '#fbbf24' : '#cbd5e1'
                  }}
                >
                  🌗 Entrega Parcial
                </button>

                <button
                  type="button"
                  onClick={() => handleSetEstadoEntrega(idx, 'no_entregado')}
                  style={{
                    padding: '6px 6px',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: item.estado_entrega === 'no_entregado' ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.12)',
                    background: item.estado_entrega === 'no_entregado' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.04)',
                    color: item.estado_entrega === 'no_entregado' ? '#38bdf8' : '#cbd5e1'
                  }}
                >
                  🛠️ No Entregado
                </button>
              </div>

              {/* Desglose de Entrega Parcial */}
              {item.estado_entrega === 'parcial' && (
                <div
                  style={{
                    marginTop: '8px',
                    padding: '8px',
                    borderRadius: '8px',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 125px), 1fr))',
                    gap: '8px',
                    alignItems: 'center',
                    minWidth: 0
                  }}
                >
                  <div>
                    <label style={{ fontSize: '0.68rem', fontWeight: 700, color: '#fcd34d', display: 'block', marginBottom: '3px' }}>
                      Entregadas hoy (Stock):
                    </label>
                    <input
                      type="number"
                      className="form-input"
                      min="1"
                      max={Math.max(1, item.cantidad - 1)}
                      step="1"
                      value={item.cantidad_entregada}
                      onChange={e =>
                        updateItemAt(idx, {
                          cantidad_entregada: Math.max(
                            1,
                            Math.min(item.cantidad - 1, parseInt(e.target.value, 10) || 1)
                          )
                        })
                      }
                      style={{ textAlign: 'center', fontWeight: 800, padding: '4px 8px' }}
                    />
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#e2e8f0' }}>
                    <div style={{ color: '#94a3b8', fontSize: '0.68rem' }}>Pasa a Taller (OT):</div>
                    <strong style={{ color: '#38bdf8', fontSize: '0.92rem' }}>
                      {item.cantidad_pendiente_produccion} und. → Nueva OT
                    </strong>
                  </div>
                </div>
              )}

              {/* Descuento de stock si entregó al menos 1 unidad vinculada */}
              {item.producto_stock_id && item.cantidad_entregada > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <label style={{ fontSize: '0.68rem', fontWeight: 700, color: '#cbd5e1', display: 'block', marginBottom: '3px' }}>
                    Descuento de bodega ({item.cantidad_entregada} und. entregada{item.cantidad_entregada > 1 ? 's' : ''}):
                  </label>
                  <WjgSelect
                    compact
                    value={item.modo_descuento_stock || resolveDefaultPosStockMode(config)}
                    onChange={val => updateItemAt(idx, { modo_descuento_stock: val as ModoDescuentoStockPOS })}
                    options={[
                      { value: 'inmediato', label: 'Descontar ahora (Inmediato)' },
                      { value: 'parcial_al_liquidar', label: 'Al liquidar 100% (Fiado/Crédito)' },
                      ...(isPosNoDeductionAllowed(config)
                        ? [{ value: 'ninguno', label: 'Sin descuento automático' }]
                        : [])
                    ]}
                  />
                  {stockInsuficiente && (
                    <div style={{ fontSize: '0.68rem', color: '#fbbf24', marginTop: '4px', fontWeight: 600 }}>
                      ⚠️ Vitrina reporta {stockObj!.stock_actual} und. (entregando {item.cantidad_entregada}).
                    </div>
                  )}
                </div>
              )}

              {/* Validación rápida de diseño cuando genera OT */}
              {item.cantidad_pendiente_produccion > 0 && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#38bdf8', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Wrench size={11} />
                    <span>OT automática para Taller (Juan) • Diseño 3D:</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 125px), 1fr))', gap: '6px', minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => updateItemAt(idx, { estado_diseno: 'ya_realizado' })}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '7px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        border: (item.estado_diseno || 'ya_realizado') === 'ya_realizado' ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.1)',
                        background: (item.estado_diseno || 'ya_realizado') === 'ya_realizado' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(0,0,0,0.2)',
                        color: (item.estado_diseno || 'ya_realizado') === 'ya_realizado' ? '#34d399' : '#94a3b8'
                      }}
                    >
                      <CheckCircle2 size={12} />
                      <span>Diseño Listo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItemAt(idx, { estado_diseno: 'requiere_nuevo' })}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '7px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        border: item.estado_diseno === 'requiere_nuevo' ? '1px solid #fbbf24' : '1px solid rgba(255,255,255,0.1)',
                        background: item.estado_diseno === 'requiere_nuevo' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(0,0,0,0.2)',
                        color: item.estado_diseno === 'requiere_nuevo' ? '#fbbf24' : '#94a3b8'
                      }}
                    >
                      <Sparkles size={12} />
                      <span>Req. Diseño (Germán)</span>
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 125px), 1fr))', gap: '6px', marginTop: '6px', minWidth: 0 }}>
                    <input
                      type="url"
                      className="form-input"
                      placeholder="Enlace STL / referencia (opc.)"
                      value={item.enlace_diseno || ''}
                      onChange={e => updateItemAt(idx, { enlace_diseno: e.target.value })}
                      style={{ fontSize: '0.74rem', padding: '5px 8px' }}
                    />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Nota técnica taller (opc.)"
                      value={item.notas_diseno || ''}
                      onChange={e => updateItemAt(idx, { notas_diseno: e.target.value })}
                      style={{ fontSize: '0.74rem', padding: '5px 8px' }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Botón agregar otro producto */}
      <WjgButton
        type="button"
        variant="cyan"
        size="sm"
        fullWidth
        leftIcon={<Plus size={15} />}
        onClick={handleAddItem}
      >
        Agregar otro producto a esta venta
      </WjgButton>
    </div>
  );
};
