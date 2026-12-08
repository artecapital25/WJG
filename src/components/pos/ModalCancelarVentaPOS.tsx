import React, { useEffect, useState } from 'react';
import {
  Ban,
  Boxes,
  FlaskConical,
  Trash2,
  Undo2,
  Wrench
} from 'lucide-react';
import type { OrdenTrabajo, ProductoStock, TratamientoAbonoOT } from '../../types';
import type { CancelacionPOSOptions, VentaExpress } from '../../types/pos';
import { calcularStockEsperadoPorProductoPOS, normalizeVentaItems } from '../../utils/posItemsHelper';
import {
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
    title: 'Retener abono por costos / producción',
    desc: 'Mantiene el dinero en caja marcado como Retenido por Cancelación.',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.45)',
    icon: <Ban size={15} color="#fbbf24" />
  },
  {
    id: 'devolver_abono',
    title: 'Devolver dinero al cliente (registrar egreso)',
    desc: 'Registra automáticamente un egreso en Flujo de Caja (DEVOLUCION_CLIENTE).',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.45)',
    icon: <Undo2 size={15} color="#38bdf8" />
  },
  {
    id: 'purgar_prueba',
    title: 'Purgar registro y limpiar abonos',
    desc: 'Borra la venta y elimina los abonos vinculados en abonos_pagos.',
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
  onClose,
  onConfirmarCancelacion
}) => {
  const [motivo, setMotivo] = useState(MOTIVOS_POS[0].value);
  const [notaExtra, setNotaExtra] = useState('');
  const [devolverStock, setDevolverStock] = useState(true);
  const [cancelarOTs, setCancelarOTs] = useState(true);
  const [tratamientoAbono, setTratamientoAbono] = useState<TratamientoAbonoOT>('purgar_prueba');

  useEffect(() => {
    if (!isOpen || !venta) return;
    setMotivo(MOTIVOS_POS[0].value);
    setNotaExtra('');
    setDevolverStock(true);
    setCancelarOTs(true);
    setTratamientoAbono((venta.abono || 0) > 0 ? 'retener_abono' : 'purgar_prueba');
  }, [isOpen, venta?.id]);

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

  const otIdsSet = new Set([venta.ot_id, ...(venta.ot_ids || [])].filter(Boolean));
  const otNumsSet = new Set([venta.ot_numero, ...(venta.ot_numeros || [])].filter(Boolean));
  const otsVinculadas = ordenes.filter(
    o =>
      o.pos_venta_id === venta.id ||
      otIdsSet.has(o.id) ||
      otNumsSet.has(o.numero_ot)
  );

  const tieneAbono = (venta.abono || 0) > 0;

  const handleConfirm = () => {
    const motivoFinal = notaExtra.trim() ? `${motivo}: ${notaExtra.trim()}` : motivo;
    onConfirmarCancelacion(venta.id, {
      motivo: motivoFinal,
      devolverStock,
      cancelarOTs,
      tratamientoAbono: tieneAbono ? tratamientoAbono : 'purgar_prueba'
    });
    onClose();
  };

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancelar / Eliminar ${venta.numero_venta}`}
      subtitle={`${venta.cliente_nombre} • Total: $${venta.total.toLocaleString('es-CO')} COP`}
      icon={<Trash2 size={18} color="#f87171" />}
      maxWidth="560px"
      borderColor="rgba(239, 68, 68, 0.4)"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
          <WjgButton variant="secondary" size="sm" onClick={onClose}>
            Volver
          </WjgButton>
          <WjgButton variant="danger" size="sm" leftIcon={<Trash2 size={14} />} onClick={handleConfirm}>
            Confirmar Cancelación y Rollback
          </WjgButton>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Resumen de ítems */}
        <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.55)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.78rem' }}>
          <div style={{ fontWeight: 800, color: '#fff', marginBottom: '6px' }}>
            Artículos en esta venta ({items.length}):
          </div>
          {items.map(it => (
            <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', marginBottom: '3px' }}>
              <span>• {it.nombre_producto} (x{it.cantidad})</span>
              <span>
                {it.cantidad_entregada > 0 ? `${it.cantidad_entregada} ent.` : ''}
                {it.cantidad_entregada > 0 && it.cantidad_pendiente_produccion > 0 ? ' / ' : ''}
                {it.cantidad_pendiente_produccion > 0 ? `${it.cantidad_pendiente_produccion} taller` : ''}
              </span>
            </div>
          ))}
        </div>

        {/* Rollback de Stock */}
        {stockDetalle.length > 0 && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#34d399' }}>
                <Boxes size={15} />
                <span>Devolver unidades entregadas al inventario</span>
              </div>
              <WjgSwitch checked={devolverStock} onChange={setDevolverStock} label="Devolver stock" />
            </div>
            <div style={{ marginTop: '6px', fontSize: '0.73rem', color: '#cbd5e1' }}>
              {stockDetalle.map(sd => (
                <div key={sd.prodId}>• {sd.nombre}: <strong>+{sd.qty} und.</strong></div>
              ))}
            </div>
          </div>
        )}

        {/* Rollback de OTs */}
        {otsVinculadas.length > 0 && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#38bdf8' }}>
                <Wrench size={15} />
                <span>Cancelar {otsVinculadas.length} orden(es) de trabajo en Taller</span>
              </div>
              <WjgSwitch checked={cancelarOTs} onChange={setCancelarOTs} label="Cancelar OTs" />
            </div>
            <div style={{ marginTop: '6px', fontSize: '0.73rem', color: '#cbd5e1' }}>
              {otsVinculadas.map(o => (
                <div key={o.id}>• {o.numero_ot}: {o.item_nombre} ({o.estado})</div>
              ))}
            </div>
          </div>
        )}

        {/* Tratamiento de Abonos */}
        {tieneAbono && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fbbf24' }}>
              Tratamiento del dinero abonado (${(venta.abono || 0).toLocaleString('es-CO')} COP):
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
                    background: active ? opt.bg : 'rgba(15, 23, 42, 0.45)',
                    border: `1px solid ${active ? opt.border : 'rgba(255,255,255,0.1)'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px'
                  }}
                >
                  <div style={{ marginTop: '2px' }}>{opt.icon}</div>
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: active ? opt.color : '#fff' }}>
                      {opt.title}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>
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
