import React from 'react';
import {
  Palette,
  Layers,
  Package,
  ShoppingCart,
  Plus,
  Trash2,
  ExternalLink,
  Link2
} from 'lucide-react';
import { Insumo, PiezaCotizada } from '../../../types';
import {
  ItemPinturaForm,
  ItemAccesorioForm,
  ItemEmpaqueForm,
  ItemEnlaceCompraForm
} from '../types/cotizador.types';
import { calcularCostoInsumoItem } from '../utils/pricingCalculator';
import { detect3DPlatform } from '../../../services/platformUtils';
import { WjgButton, WjgNumberInput, WjgSelect } from '../../../components/ui';

interface CotizadorDynamicListsProps {
  vaPintado: boolean;
  setVaPintado: (val: boolean) => void;
  pinturasSeleccionadas: ItemPinturaForm[];
  handleAddPintura: () => void;
  handleRemovePintura: (tempId: string) => void;
  handleUpdatePintura: (tempId: string, field: 'insumoId' | 'cantidadMl', val: any) => void;
  insumosPinturas: Insumo[];

  herrajesSeleccionados: ItemAccesorioForm[];
  handleAddHerraje: (presetModo?: 'unidad' | 'porcentaje', presetVal?: number) => void;
  handleRemoveHerraje: (tempId: string) => void;
  handleUpdateHerraje: (tempId: string, field: 'insumoId' | 'cantidad' | 'modoConsumo' | 'valorEntrada', val: any) => void;
  insumosHerrajes: Insumo[];

  empaquesSeleccionados: ItemEmpaqueForm[];
  handleAddEmpaque: () => void;
  handleRemoveEmpaque: (tempId: string) => void;
  handleUpdateEmpaque: (tempId: string, field: 'insumoId' | 'cantidad', val: any) => void;
  insumosEmpaques: Insumo[];

  enlacesCompra: ItemEnlaceCompraForm[];
  handleAddEnlaceCompra: () => void;
  handleRemoveEnlaceCompra: (tempId: string) => void;
  handleUpdateEnlaceCompra: (tempId: string, field: keyof ItemEnlaceCompraForm, val: any) => void;

  calculoEnVivo?: PiezaCotizada | null;
  modoVista?: 'rapido' | 'avanzado';
}

const fmtCop = (v: number | undefined) => `$${Math.round(v || 0).toLocaleString('es-CO')}`;

export const CotizadorDynamicLists: React.FC<CotizadorDynamicListsProps> = ({
  vaPintado,
  pinturasSeleccionadas,
  handleAddPintura,
  handleRemovePintura,
  handleUpdatePintura,
  insumosPinturas,

  herrajesSeleccionados,
  handleAddHerraje,
  handleRemoveHerraje,
  handleUpdateHerraje,
  insumosHerrajes,

  empaquesSeleccionados,
  handleAddEmpaque,
  handleRemoveEmpaque,
  handleUpdateEmpaque,
  insumosEmpaques,

  enlacesCompra,
  handleAddEnlaceCompra,
  handleRemoveEnlaceCompra,
  handleUpdateEnlaceCompra,

  calculoEnVivo,
  modoVista = 'rapido'
}) => {
  const apPinturas = calculoEnVivo?.desglose_apartados?.find(d => d.clave === 'pinturas');
  const apHerrajes = calculoEnVivo?.desglose_apartados?.find(d => d.clave === 'herrajes');
  const apEmpaque = calculoEnVivo?.desglose_apartados?.find(d => d.clave === 'empaque');
  const apArchivo = calculoEnVivo?.desglose_apartados?.find(d => d.clave === 'archivo_3d');

  return (
    <>
      {/* 1. Pinturas y Acabados */}
      {vaPintado && (
        <div
          className="cotizador-section-card"
          style={{
            marginBottom: '16px',
            border: '1px solid rgba(168, 85, 247, 0.28)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <Palette size={16} color="var(--wjg-tone-purple-text)" />
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                Pinturas, Primers y Barnices ({pinturasSeleccionadas.length})
              </span>
              <span
                style={{
                  fontSize: '0.66rem',
                  background: 'var(--wjg-tone-purple-bg)',
                  color: 'var(--wjg-tone-purple-text)',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  fontWeight: 700
                }}
              >
                100% por figura
              </span>
              {apPinturas && (
                <div className="section-subtotal-pill tabular-nums">
                  <span className="pill-cost">Costo: {fmtCop(apPinturas.costoUnitario)}</span>
                  <span style={{ opacity: 0.4 }}>|</span>
                  <span className="pill-charge">Cobro: {fmtCop(apPinturas.cobroUnitario)}</span>
                </div>
              )}
            </div>

            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Plus size={12} />}
              onClick={handleAddPintura}
              style={{ fontSize: '0.72rem', padding: '4px 10px' }}
            >
              Agregar Pintura
            </WjgButton>
          </div>

          {pinturasSeleccionadas.length === 0 ? (
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
              Sin pinturas seleccionadas. Clic en "+ Agregar Pintura" para asignar colores de taller.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {pinturasSeleccionadas.map(p => {
                const insPintura = insumosPinturas.find(i => i.id === p.insumoId);
                const costoPinturaRow = insPintura ? Math.round((insPintura.costo_unitario || 0) * (p.cantidadMl || 0)) : 0;

                return (
                  <div key={p.tempId} style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '170px' }}>
                      <WjgSelect
                        value={p.insumoId}
                        onChange={val => handleUpdatePintura(p.tempId, 'insumoId', val)}
                        placeholder="Selecciona pintura / primer..."
                        options={[
                          { value: '', label: 'Selecciona pintura / primer...' },
                          ...insumosPinturas.map(ins => ({
                            value: ins.id,
                            label: ins.nombre,
                            subtitle: `$${ins.costo_unitario}/ml`,
                          })),
                        ]}
                      />
                    </div>

                    <WjgNumberInput
                      value={p.cantidadMl}
                      onChange={val => handleUpdatePintura(p.tempId, 'cantidadMl', val)}
                      baseValue={0}
                      min={0}
                      placeholder="0"
                      unit="ml"
                      style={{ width: '100px' }}
                    />

                    <div
                      className="tabular-nums"
                      style={{
                        minWidth: '76px',
                        textAlign: 'right',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: 'var(--wjg-tone-purple-text)'
                      }}
                    >
                      {fmtCop(costoPinturaRow)}
                    </div>

                    <WjgButton
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => handleRemovePintura(p.tempId)}
                      title="Eliminar pintura"
                      aria-label="Eliminar pintura"
                    >
                      <Trash2 size={13} />
                    </WjgButton>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. Herrajes, Cintas, Insumos Porcionados & Ensamble (Uso Interno Taller) */}
      <div
        className="cotizador-section-card"
        style={{
          marginBottom: '16px',
          border: '1px solid rgba(56, 189, 248, 0.25)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <Layers size={15} color="var(--brand-cyan)" />
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                Herrajes, Cintas, Insumos Porcionados & Ensamble ({herrajesSeleccionados.length})
              </span>
              <span style={{ fontSize: '0.66rem', background: 'var(--wjg-tone-cyan-bg)', color: 'var(--wjg-tone-cyan-text)', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                100% por figura • % o Und
              </span>
              {apHerrajes && (
                <div className="section-subtotal-pill tabular-nums">
                  <span className="pill-cost">Costo: {fmtCop(apHerrajes.costoUnitario)}</span>
                  <span style={{ opacity: 0.4 }}>|</span>
                  <span className="pill-charge">Cobro: {fmtCop(apHerrajes.cobroUnitario)}</span>
                </div>
              )}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Ingresa por <strong>Porcentaje (% del rollo/total, ej: 5%)</strong> o por <strong>Fracción / Unidad decimal (ej: 0.2 o 1)</strong>. Se cobra íntegro por cada figura del lote.
            </div>
          </div>
          <WjgButton
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Plus size={13} />}
            onClick={() => handleAddHerraje()}
            style={{ fontSize: '0.76rem', padding: '6px 12px', minHeight: '38px' }}
          >
            Agregar Insumo / Cinta / Herraje
          </WjgButton>
        </div>

        {/* Barra de Inserción Rápida de Consumo Parcial (% o Fracción) Siempre Visible */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '6px',
          background: 'var(--wjg-tone-cyan-bg)',
          border: '1px solid var(--wjg-tone-cyan-border)',
          borderRadius: '8px',
          padding: '8px 10px',
          marginBottom: '10px'
        }}>
          <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--wjg-tone-cyan-text)' }}>
            Agregar consumo parcial directo:
          </span>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { label: '+ 5% Total', modo: 'porcentaje' as const, val: 5 },
              { label: '+ 10% Total', modo: 'porcentaje' as const, val: 10 },
              { label: '+ 20% (0.2)', modo: 'unidad' as const, val: 0.2 },
              { label: '+ 50% (0.5)', modo: 'unidad' as const, val: 0.5 },
              { label: '+ 1 Unidad', modo: 'unidad' as const, val: 1 }
            ].map(quick => (
              <WjgButton
                key={quick.label}
                type="button"
                variant={quick.modo === 'porcentaje' ? 'warning' : 'cyan'}
                size="sm"
                onClick={() => handleAddHerraje(quick.modo, quick.val)}
                style={{ padding: '4px 9px', minHeight: '32px', fontSize: '0.72rem' }}
              >
                {quick.label}
              </WjgButton>
            ))}
          </div>
        </div>

        {herrajesSeleccionados.length === 0 ? (
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
            Toca cualquiera de los botones superiores (ej. <strong>+ 5% Total</strong> o <strong>+ 20% (0.2)</strong>) para asignar cinta, pegante, imanes o herrajes a esta pieza.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {herrajesSeleccionados.map(h => {
              const insSeleccionado = insumosHerrajes.find(i => i.id === h.insumoId);
              const modo = h.modoConsumo || 'unidad';
              const valActual = h.valorEntrada !== undefined ? h.valorEntrada : h.cantidad;
              const calculo = insSeleccionado
                ? calcularCostoInsumoItem(insSeleccionado, h.cantidad, modo, valActual)
                : { costo: 0, cantidadEquivalente: 0, modo, valor: valActual };

              return (
                <div
                  key={h.tempId}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    background: 'var(--bg-elevated)',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '180px' }}>
                      <WjgSelect
                        value={h.insumoId}
                        onChange={val => handleUpdateHerraje(h.tempId, 'insumoId', val)}
                        placeholder="Selecciona cinta, insumo o herraje..."
                        options={[
                          { value: '', label: 'Selecciona cinta, insumo o herraje...' },
                          ...insumosHerrajes.map(ins => ({
                            value: ins.id,
                            label: ins.nombre,
                            subtitle: `Total: $${(ins.costo_total || ins.costo_unitario).toLocaleString('es-CO')} • Und: $${Math.round(ins.costo_unitario).toLocaleString('es-CO')}`,
                          })),
                        ]}
                      />
                    </div>

                    {/* Toggle Modo Dual: Fracción/Und vs Porcentaje (%) */}
                    <div style={{ display: 'inline-flex', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--wjg-tone-cyan-border)', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => handleUpdateHerraje(h.tempId, 'modoConsumo', 'unidad')}
                        style={{
                          padding: '5px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          border: 'none',
                          cursor: 'pointer',
                          background: modo === 'unidad' ? 'var(--brand-cyan)' : 'var(--bg-surface)',
                          color: modo === 'unidad' ? '#ffffff' : 'var(--text-muted)'
                        }}
                        title="Ingresar por unidad o fracción decimal (ej: 0.2 de cinta o 2 argollas)"
                      >
                        Und / Fracc
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateHerraje(h.tempId, 'modoConsumo', 'porcentaje')}
                        style={{
                          padding: '5px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          border: 'none',
                          cursor: 'pointer',
                          background: modo === 'porcentaje' ? '#d97706' : 'var(--bg-surface)',
                          color: modo === 'porcentaje' ? '#ffffff' : 'var(--text-muted)'
                        }}
                        title="Ingresar por porcentaje del producto total (ej: 5% del rollo de cinta)"
                      >
                        % Total
                      </button>
                    </div>

                    <WjgNumberInput
                      value={valActual}
                      onChange={val => handleUpdateHerraje(h.tempId, 'valorEntrada', val)}
                      baseValue={0}
                      min={0}
                      placeholder={modo === 'porcentaje' ? 'Ej: 5' : 'Ej: 0.2'}
                      unit={modo === 'porcentaje' ? '%' : 'und'}
                      unitStyle={{ color: modo === 'porcentaje' ? 'var(--wjg-tone-warning-text)' : 'var(--brand-cyan)', fontWeight: 700 }}
                      style={{ width: '105px' }}
                    />

                    <div
                      className="tabular-nums"
                      style={{
                        minWidth: '90px',
                        textAlign: 'right',
                        background: 'var(--wjg-tone-success-bg)',
                        border: '1px solid var(--wjg-tone-success-border)',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        color: 'var(--wjg-tone-success-text)'
                      }}
                      title="Costo calculado del consumo para uso interno del taller"
                    >
                      +{fmtCop(calculo.costo)}
                    </div>

                    <WjgButton
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => handleRemoveHerraje(h.tempId)}
                      title="Eliminar insumo"
                      aria-label="Eliminar insumo"
                    >
                      <Trash2 size={13} />
                    </WjgButton>
                  </div>

                  {/* Atajos rápidos para porcionado (5%, 10%, 20%, 0.2, 0.5, 1) y equivalencia en bodega */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span>Atajos rápidos:</span>
                      {[
                        { label: '5%', modo: 'porcentaje' as const, val: 5 },
                        { label: '10%', modo: 'porcentaje' as const, val: 10 },
                        { label: '20% (0.2)', modo: 'unidad' as const, val: 0.2 },
                        { label: '50% (0.5)', modo: 'unidad' as const, val: 0.5 },
                        { label: '1 und', modo: 'unidad' as const, val: 1 }
                      ].map(preset => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            handleUpdateHerraje(h.tempId, 'modoConsumo', preset.modo);
                            handleUpdateHerraje(h.tempId, 'valorEntrada', preset.val);
                          }}
                          style={{
                            background: (modo === preset.modo && Number(valActual) === preset.val) ? 'var(--wjg-tone-cyan-bg)' : 'var(--bg-surface)',
                            border: `1px solid ${(modo === preset.modo && Number(valActual) === preset.val) ? 'var(--wjg-tone-cyan-border)' : 'var(--border-subtle)'}`,
                            color: 'var(--text-main)',
                            borderRadius: '4px',
                            padding: '1px 6px',
                            fontSize: '0.68rem',
                            cursor: 'pointer'
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    {insSeleccionado && (
                      <span>
                        Descuento bodega: <strong>{calculo.cantidadEquivalente} und</strong> • Costo consumo: <strong style={{ color: 'var(--wjg-tone-success-text)' }}>{fmtCop(calculo.costo)} COP</strong>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Empaque y Presentación (Tarjetas, Cajas y Embalaje) */}
      <div
        className="cotizador-section-card"
        style={{
          marginBottom: '16px',
          border: empaquesSeleccionados.length > 0 ? '1px solid rgba(34, 197, 94, 0.35)' : '1px solid var(--border-subtle)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{
              background: 'var(--wjg-tone-success-bg)',
              color: 'var(--wjg-tone-success-text)',
              padding: '4px 8px',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '0.75rem',
              fontWeight: 600
            }}>
              <Package size={14} />
              <span>Empaque, Tarjetas y Cajas ({empaquesSeleccionados.length})</span>
            </div>
            <span style={{ fontSize: '0.66rem', background: 'var(--wjg-tone-success-bg)', color: 'var(--wjg-tone-success-text)', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
              100% por figura (no prorrateable)
            </span>
            {apEmpaque && (
              <div className="section-subtotal-pill tabular-nums">
                <span className="pill-cost">Costo: {fmtCop(apEmpaque.costoUnitario)}</span>
                <span style={{ opacity: 0.4 }}>|</span>
                <span className="pill-charge">Cobro: {fmtCop(apEmpaque.cobroUnitario)}</span>
              </div>
            )}
          </div>

          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<Plus size={12} />}
            onClick={handleAddEmpaque}
            style={{ fontSize: '0.74rem', padding: '4px 10px' }}
          >
            Agregar Empaque
          </WjgButton>
        </div>

        {empaquesSeleccionados.length === 0 ? (
          <div
            style={{
              border: '1px dashed var(--border-subtle)',
              borderRadius: '8px',
              padding: '12px',
              textAlign: 'center',
              color: 'var(--text-subtle)',
              fontSize: '0.75rem',
              cursor: 'pointer',
              background: 'var(--bg-elevated)'
            }}
            onClick={handleAddEmpaque}
          >
            <Package size={18} style={{ margin: '0 auto 4px auto', opacity: 0.6 }} />
            <div>Sin empaque especial asignado. Clic aquí para agregar caja, tarjeta o embalaje por figura.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {empaquesSeleccionados.map(emp => {
              const insumoEmp = insumosEmpaques.find(i => i.id === emp.insumoId);
              const subtotalEmp = insumoEmp
                ? calcularCostoInsumoItem(insumoEmp, emp.cantidad || 1, 'unidad', emp.cantidad || 1).costo
                : 0;

              return (
                <div key={emp.tempId} style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '170px' }}>
                    <WjgSelect
                      value={emp.insumoId}
                      onChange={val => handleUpdateEmpaque(emp.tempId, 'insumoId', val)}
                      placeholder="Selecciona caja, tarjeta o empaque..."
                      options={[
                        { value: '', label: 'Selecciona caja, tarjeta o empaque...' },
                        ...insumosEmpaques.map(ins => ({
                          value: ins.id,
                          label: ins.nombre,
                          subtitle: `$${ins.costo_unitario.toLocaleString('es-CO')}/und`,
                        })),
                      ]}
                    />
                  </div>

                  <WjgNumberInput
                    value={emp.cantidad}
                    onChange={val => handleUpdateEmpaque(emp.tempId, 'cantidad', val)}
                    baseValue={1}
                    min={0}
                    placeholder="1"
                    unit="und"
                    style={{ width: '95px' }}
                  />

                  <div className="tabular-nums" style={{ minWidth: '75px', textAlign: 'right', fontSize: '0.82rem', fontWeight: 700, color: 'var(--wjg-tone-success-text)' }}>
                    {fmtCop(subtotalEmp)}
                  </div>

                  <WjgButton
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => handleRemoveEmpaque(emp.tempId)}
                    title="Eliminar empaque"
                    aria-label="Eliminar empaque"
                  >
                    <Trash2 size={13} />
                  </WjgButton>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Enlaces de Referencia / Compra de Modelos STL (ocultable en modo rápido si está vacío) */}
      {(modoVista === 'avanzado' || enlacesCompra.length > 0) && (
        <div
          className="cotizador-section-card"
          style={{
            background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.05), rgba(56, 189, 248, 0.05))',
            border: '1px solid rgba(236, 72, 153, 0.32)',
            marginBottom: '16px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <ShoppingCart size={15} color="#ec4899" />
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Enlaces de Compra / Modelo STL (Uso Interno de Taller)
              </span>
              {apArchivo && (
                <div className="section-subtotal-pill tabular-nums">
                  <span className="pill-cost">Costo: {fmtCop(apArchivo.costoUnitario)}</span>
                  <span style={{ opacity: 0.4 }}>|</span>
                  <span className="pill-charge">Cobro: {fmtCop(apArchivo.cobroUnitario)}</span>
                </div>
              )}
            </div>

            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Plus size={12} color="#ec4899" />}
              onClick={handleAddEnlaceCompra}
              style={{ fontSize: '0.72rem', padding: '4px 10px', borderColor: 'rgba(236, 72, 153, 0.4)' }}
            >
              Agregar Link
            </WjgButton>
          </div>

          {enlacesCompra.length === 0 ? (
            <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: 0 }}>
              No hay enlaces añadidos. Si compraste el modelo STL en Cults3D, CGTrader o Patreon, puedes guardar el enlace aquí y su costo se sincroniza automáticamente con Archivo 3D Comprado.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {enlacesCompra.map(enl => {
                const platform = detect3DPlatform(enl.url);
                return (
                  <div
                    key={enl.tempId}
                    className="stl-links-row"
                    style={{
                      background: 'var(--bg-elevated)',
                      padding: '8px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <input
                      type="text"
                      className="form-input"
                      style={{ fontSize: '0.75rem', padding: '6px 8px' }}
                      value={enl.titulo}
                      onChange={e => handleUpdateEnlaceCompra(enl.tempId, 'titulo', e.target.value)}
                      placeholder={platform.name !== 'Enlace Web' ? platform.name : 'Ej: Patreon STL'}
                    />

                    <div style={{ position: 'relative' }}>
                      <input
                        type="url"
                        className="form-input"
                        style={{ fontSize: '0.75rem', padding: '6px 8px', paddingRight: '26px' }}
                        value={enl.url}
                        onChange={e => handleUpdateEnlaceCompra(enl.tempId, 'url', e.target.value)}
                        placeholder="https://..."
                      />
                      <Link2 size={12} style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }} />
                    </div>

                    <WjgNumberInput
                      value={enl.costoEstimado || 0}
                      onChange={val => handleUpdateEnlaceCompra(enl.tempId, 'costoEstimado', val)}
                      baseValue={0}
                      min={0}
                      compact
                      placeholder="$ Costo"
                      inputStyle={{ fontSize: '0.75rem' }}
                    />

                    {enl.url && (
                      <a
                        href={enl.url.startsWith('http') ? enl.url : `https://${enl.url}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '6px 8px',
                          borderRadius: '8px',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-main)'
                        }}
                        title="Abrir enlace en nueva pestaña"
                        aria-label="Abrir enlace en nueva pestaña"
                      >
                        <ExternalLink size={12} />
                      </a>
                    )}

                    <WjgButton
                      type="button"
                      variant="danger"
                      size="sm"
                      style={{ padding: '6px 8px' }}
                      onClick={() => handleRemoveEnlaceCompra(enl.tempId)}
                      title="Eliminar enlace"
                      aria-label="Eliminar enlace"
                    >
                      <Trash2 size={12} />
                    </WjgButton>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
};
