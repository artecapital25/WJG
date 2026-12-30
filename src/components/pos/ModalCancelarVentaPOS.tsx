import React, { useEffect, useState } from 'react';
import {
  Archive,
  Ban,
  Boxes,
  FlaskConical,
  Trash2,
  Undo2,
  Wrench
} from 'lucide-react';
import type { ConsumoRealProduccion, OrdenTrabajo, ProductoStock, TratamientoAbonoOT } from '../../types';
import type { CancelacionPOSOptions, VentaExpress } from '../../types/pos';
import { calcularStockEsperadoPorProductoPOS, normalizeVentaItems } from '../../utils/posItemsHelper';
import { otYaInicioProduccion } from '../../services/inventoryDeductionHelper';
import {
  WjgAlertBanner,
  WjgButton,
  WjgModal,
  WjgSelect,
  WjgSwitch,
  WjgTextArea
} from '../ui';

export interface ModalCancelarVentaPOSProps {
  isOpen: boolean;
  venta: VentaExpress | null;
  ordenes?: OrdenTrabajo[];
  productosStock?: ProductoStock[];
  consumosReales?: ConsumoRealProduccion[];
  onClose: () => void;
  onConfirmarCancelacion: (ventaId: string, opciones: CancelacionPOSOptions) => void;
}

const MOTIVOS_POS = [
  { value: 'Cliente canceló / se arrepintió', label: '🙅 Cliente canceló o se arrepintió' },
  { value: 'Error al registrar la venta / duplicado', label: '⚠️ Error de digitación o duplicado' },
  { value: 'Cambio por otra referencia o cotización', label: '🔄 Cambio por otra referencia' },
  { value: 'Registro de prueba del sistema', label: '🧪 Registro de prueba' }
];

const TRATAMIENTOS_ABONO: Array<{
  id: TratamientoAbonoOT;
  title: string;
  desc: string;
  color: string;
  bg: string;
  border: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'retener_abono',
    title: 'Retener abono (ya estaba en producción / costos)',
    desc: 'Mantiene el dinero en caja marcado como Retenido por Cancelación.',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.45)',
    icon: <Ban size={15} color="#fbbf24" />
  },
  {
    id: 'devolver_abono',
    title: 'Devolver dinero al cliente (anular saldo y registrar egreso)',
    desc: 'Registra automáticamente un egreso en Flujo de Caja (DEVOLUCION_CLIENTE) y deja el pago neto en $0.',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.45)',
    icon: <Undo2 size={15} color="#38bdf8" />
  },
  {
    id: 'purgar_prueba',
    title: 'Anular pago a $0 y limpiar abonos (error / prueba)',
    desc: 'Deja el pago de la venta en $0 y elimina los abonos vinculados en abonos_pagos.',
    color: '#f87171',
    bg: 'rgba(239, 68, 68, 0.12)',
    border: 'rgba(239, 68, 68, 0.45)',
    icon: <FlaskConical size={15} color="#f87171" />
  }
];

export const ModalCancelarVentaPOS: React.FC<ModalCancelarVentaPOSProps> = ({
  isOpen,
  venta,
  ordenes = [],
  productosStock = [],
  consumosReales = [],
  onClose,
  onConfirmarCancelacion
}) => {
  const [modo, setModo] = useState<'archivar' | 'eliminar'>('archivar');
  const [motivo, setMotivo] = useState(MOTIVOS_POS[0].value);
  const [notaExtra, setNotaExtra] = useState('');
  const [devolverStock, setDevolverStock] = useState(true);
  const [cancelarOTs, setCancelarOTs] = useState(true);
  const [devolverMaterialesOT, setDevolverMaterialesOT] = useState(false);
  const [tratamientoAbono, setTratamientoAbono] = useState<TratamientoAbonoOT>('purgar_prueba');

  const otIdsSet = new Set([venta?.ot_id, ...(venta?.ot_ids || [])].filter(Boolean));
  const otNumsSet = new Set([venta?.ot_numero, ...(venta?.ot_numeros || [])].filter(Boolean));
  const otsVinculadas = venta
    ? ordenes.filter(
        o =>
          o.pos_venta_id === venta.id ||
          otIdsSet.has(o.id) ||
          otNumsSet.has(o.numero_ot)
      )
    : [];

  const hayOTEnProduccion = otsVinculadas.some(o => otYaInicioProduccion(o));
  const otIdsLinkedSet = new Set(otsVinculadas.map(o => o.id));
  const tieneMaterialesDescontados =
    otsVinculadas.some(o => Boolean(o.inventario_descontado)) ||
    consumosReales.some(c => otIdsLinkedSet.has(c.orden_trabajo_id) && Boolean(c.descontado_de_inventario));

  useEffect(() => {
    if (!isOpen || !venta) return;
    setModo('archivar');
    setMotivo(MOTIVOS_POS[0].value);
    setNotaExtra('');
    setDevolverStock(true);
    setCancelarOTs(true);
    setDevolverMaterialesOT(tieneMaterialesDescontados && !hayOTEnProduccion);
    setTratamientoAbono((venta.abono || 0) > 0 ? (hayOTEnProduccion ? 'retener_abono' : 'devolver_abono') : 'purgar_prueba');
  }, [isOpen, venta?.id, tieneMaterialesDescontados, hayOTEnProduccion]);

  if (!isOpen || !venta) return null;

  const items = normalizeVentaItems(venta);
  const stockARestaurarMap = calcularStockEsperadoPorProductoPOS(venta);
  const stockDetalle = Array.from(stockARestaurarMap.entries()).map(([prodId, qty]) => {
    const prod = productosStock.find(p => p.id === prodId);
    return {
      prodId,
      nombre: prod?.nombre || 'Producto de vitrina',
      qty
    };
  });

  const tieneAbono = (venta.abono || 0) > 0;

  const handleConfirm = () => {
    const motivoFinal = notaExtra.trim() ? `${motivo}: ${notaExtra.trim()}` : motivo;
    onConfirmarCancelacion(venta.id, {
      modo,
      motivo: motivoFinal,
      devolverStock,
      cancelarOTs,
      devolverMaterialesOT: cancelarOTs && tieneMaterialesDescontados ? devolverMaterialesOT : false,
      tratamientoAbono: tieneAbono ? tratamientoAbono : 'purgar_prueba'
    });
    onClose();
  };

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      title={modo === 'archivar' ? `Cancelar Venta ${venta.numero_venta}` : `Eliminar Definitivamente ${venta.numero_venta}`}
      subtitle={`${venta.cliente_nombre} • Total: $${venta.total.toLocaleString('es-CO')} COP`}
      icon={modo === 'archivar' ? <Archive size={18} color="#fbbf24" /> : <Trash2 size={18} color="#f87171" />}
      maxWidth="580px"
      borderColor={modo === 'archivar' ? 'rgba(245, 158, 11, 0.45)' : 'rgba(239, 68, 68, 0.45)'}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
          <WjgButton variant="secondary" size="sm" onClick={onClose}>
            Volver
          </WjgButton>
          <WjgButton
            variant={modo === 'archivar' ? 'warning' : 'danger'}
            size="sm"
            leftIcon={modo === 'archivar' ? <Archive size={14} /> : <Trash2 size={14} />}
            onClick={handleConfirm}
          >
            {modo === 'archivar' ? 'Confirmar Cancelación y Archivar' : 'Eliminar Definitivamente'}
          </WjgButton>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Selector de Modo: Archivar vs Eliminar Definitivamente */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setModo('archivar')}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: '10px',
              cursor: 'pointer',
              background: modo === 'archivar' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(15, 23, 42, 0.45)',
              border: `1px solid ${modo === 'archivar' ? 'var(--wjg-tone-warning-border)' : 'var(--border-subtle)'}`,
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: modo === 'archivar' ? 'var(--wjg-tone-warning-text)' : 'var(--text-main)' }}>
              🚫 Cancelar y Archivar
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Sale de pendientes y queda en Entregados y Cancelados.
            </div>
          </button>
          <button
            type="button"
            onClick={() => setModo('eliminar')}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: '10px',
              cursor: 'pointer',
              background: modo === 'eliminar' ? 'var(--wjg-tone-danger-bg)' : 'var(--bg-elevated)',
              border: `1px solid ${modo === 'eliminar' ? 'var(--wjg-tone-danger-border)' : 'var(--border-subtle)'}`,
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: modo === 'eliminar' ? 'var(--wjg-tone-danger-text)' : 'var(--text-main)' }}>
              🗑️ Eliminar Registro
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Borra por completo (ideal para datos de prueba o error).
            </div>
          </button>
        </div>

        {/* Resumen de ítems */}
        <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', fontSize: '0.78rem' }}>
          <div style={{ fontWeight: 800, color: 'var(--text-main)', marginBottom: '6px' }}>
            Artículos en esta venta ({items.length}):
          </div>
          {items.map(it => (
            <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', marginBottom: '3px' }}>
              <span>• {it.nombre_producto} (x{it.cantidad})</span>
              <span>
                {it.cantidad_entregada > 0 ? `${it.cantidad_entregada} ent.` : ''}
                {it.cantidad_entregada > 0 && it.cantidad_pendiente_produccion > 0 ? ' / ' : ''}
                {it.cantidad_pendiente_produccion > 0 ? `${it.cantidad_pendiente_produccion} taller` : ''}
              </span>
            </div>
          ))}
        </div>

        {/* Rollback de Stock de figuras físicas */}
        {stockDetalle.length > 0 && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#34d399' }}>
                <Boxes size={15} />
                <span>Devolver figuras físicas al inventario</span>
              </div>
              <WjgSwitch checked={devolverStock} onChange={setDevolverStock} label="Devolver stock" />
            </div>
            <div style={{ marginTop: '6px', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              {stockDetalle.map(sd => (
                <div key={sd.prodId}>• {sd.nombre}: <strong>+{sd.qty} und.</strong></div>
              ))}
            </div>
          </div>
        )}

        {/* Rollback de OTs y Materiales */}
        {otsVinculadas.length > 0 && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.3)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#38bdf8' }}>
                <Wrench size={15} />
                <span>Cancelar {otsVinculadas.length} orden(es) de trabajo en Taller</span>
              </div>
              <WjgSwitch checked={cancelarOTs} onChange={setCancelarOTs} label="Cancelar OTs" />
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              {otsVinculadas.map(o => (
                <div key={o.id}>• {o.numero_ot}: {o.item_nombre} ({o.estado})</div>
              ))}
            </div>

            {cancelarOTs && tieneMaterialesDescontados && (
              <div style={{ paddingTop: '8px', borderTop: '1px solid rgba(56, 189, 248, 0.2)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '0.77rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    🧪 Devolver resina / filamento / insumos descontados a bodega
                  </span>
                  <WjgSwitch
                    checked={devolverMaterialesOT}
                    onChange={setDevolverMaterialesOT}
                    label="Devolver materiales"
                  />
                </div>
                {hayOTEnProduccion && (
                  <div style={{ fontSize: '0.7rem', color: '#fbbf24', marginTop: '4px' }}>
                    ⚠️ Esta OT ya entró en producción: por regla del taller los materiales se mantienen descontados (y si no se habían rebajado aún, se descontarán al cancelar, salvo purga de prueba). Desactiva solo si el material realmente NO se gastó.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tratamiento de Abonos */}
        {tieneAbono && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {hayOTEnProduccion && (
              <WjgAlertBanner tone="warning" title="Pedido en producción detectado">
                Puedes retener el abono por costos de fabricación o elegir devolverlo si corresponde.
              </WjgAlertBanner>
            )}
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fbbf24' }}>
              Decisión sobre el dinero abonado (${(venta.abono || 0).toLocaleString('es-CO')} COP):
            </div>
            {TRATAMIENTOS_ABONO.map(opt => {
              const active = tratamientoAbono === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTratamientoAbono(opt.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: active ? opt.bg : 'var(--bg-elevated)',
                    border: `1px solid ${active ? opt.border : 'var(--border-subtle)'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px'
                  }}
                >
                  <div style={{ marginTop: '2px' }}>{opt.icon}</div>
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: active ? opt.color : 'var(--text-main)' }}>
                      {opt.title}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Motivo */}
        <div>
          <label className="form-label">Motivo de cancelación</label>
          <WjgSelect value={motivo} onChange={setMotivo} options={MOTIVOS_POS} />
        </div>

        <WjgTextArea
          label="Observación adicional (opcional)"
          value={notaExtra}
          onChange={setNotaExtra}
          placeholder="Detalle adicional para auditoría..."
          rows={2}
        />
      </div>
    </WjgModal>
  );
};
