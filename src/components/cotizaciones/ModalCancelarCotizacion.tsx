import React, { useEffect, useState } from 'react';
import {
  Ban,
  FlaskConical,
  Undo2,
  Wrench,
  XCircle
} from 'lucide-react';
import type {
  CancelacionCotizacionOptions,
  ConsumoRealProduccion,
  Cotizacion,
  OrdenTrabajo,
  TratamientoAbonoOT
} from '../../types';
import {
  WjgAlertBanner,
  WjgButton,
  WjgModal,
  WjgSelect,
  WjgSwitch,
  WjgTextArea
} from '../ui';

export interface ModalCancelarCotizacionProps {
  isOpen: boolean;
  cotizacion: Cotizacion | null;
  ordenes?: OrdenTrabajo[];
  consumosReales?: ConsumoRealProduccion[];
  onClose: () => void;
  onConfirmar: (cotId: string, opciones: CancelacionCotizacionOptions) => void;
}

const MOTIVOS_COTIZACION = [
  { value: 'Cliente no aceptó / fuera de presupuesto', label: '🙅 Cliente no aceptó / fuera de presupuesto' },
  { value: 'Cliente eligió otra opción o proveedor', label: '🔄 Eligió otra opción o referencia' },
  { value: 'Vigencia expirada sin respuesta del cliente', label: '⏳ Sin respuesta / vigencia expirada' },
  { value: 'Cancelada por solicitud del cliente en curso', label: '🚫 Cancelada por el cliente' },
  { value: 'Error de cálculo o cotización reemplazada', label: '⚠️ Error o reemplazada por otra cotización' }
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
    title: 'Retener abono (ya estaba en producción / diseño)',
    desc: 'Mantiene el monto recibido en caja como Retenido por Cancelación.',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.45)',
    icon: <Ban size={15} color="#fbbf24" />
  },
  {
    id: 'devolver_abono',
    title: 'Devolver dinero al cliente (anular pago y registrar egreso)',
    desc: 'Crea egreso automático (DEVOLUCION_CLIENTE) y deja el pago neto de la cotización en $0.',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.45)',
    icon: <Undo2 size={15} color="#38bdf8" />
  },
  {
    id: 'purgar_prueba',
    title: 'Anular abono a $0 y purgar registro contable',
    desc: 'Deja el abono en $0 y elimina los abonos asociados en abonos_pagos.',
    color: '#f87171',
    bg: 'rgba(239, 68, 68, 0.12)',
    border: 'rgba(239, 68, 68, 0.45)',
    icon: <FlaskConical size={15} color="#f87171" />
  }
];

export const ModalCancelarCotizacion: React.FC<ModalCancelarCotizacionProps> = ({
  isOpen,
  cotizacion,
  ordenes = [],
  consumosReales = [],
  onClose,
  onConfirmar
}) => {
  const [estadoDestino, setEstadoDestino] = useState<'Rechazada' | 'Cancelada'>('Rechazada');
  const [motivo, setMotivo] = useState(MOTIVOS_COTIZACION[0].value);
  const [notaExtra, setNotaExtra] = useState('');
  const [cancelarOTs, setCancelarOTs] = useState(true);
  const [devolverMaterialesOT, setDevolverMaterialesOT] = useState(false);
  const [tratamientoAbono, setTratamientoAbono] = useState<TratamientoAbonoOT>('purgar_prueba');

  const otsVinculadas = cotizacion
    ? ordenes.filter(
        o =>
          (cotizacion.id && o.cotizacion_id === cotizacion.id) ||
          (cotizacion.numero_cot && o.cotizacion_numero === cotizacion.numero_cot)
      )
    : [];

  const hayOTEnProduccion = otsVinculadas.some(o =>
    ['Imprimiendo', 'Curado', 'Pintura y Armado', 'Control de Calidad', 'Listo para Entrega', 'Entregado'].includes(o.estado)
  );
  const otIdsSet = new Set(otsVinculadas.map(o => o.id));
  const tieneMaterialesDescontados =
    otsVinculadas.some(o => Boolean(o.inventario_descontado)) ||
    consumosReales.some(c => otIdsSet.has(c.orden_trabajo_id) && Boolean(c.descontado_de_inventario));

  useEffect(() => {
    if (!isOpen || !cotizacion) return;
    const estaAceptada = cotizacion.estado === 'Aceptada' || cotizacion.estado === 'Facturada';
    setEstadoDestino(estaAceptada ? 'Cancelada' : 'Rechazada');
    setMotivo(estaAceptada ? MOTIVOS_COTIZACION[3].value : MOTIVOS_COTIZACION[0].value);
    setNotaExtra('');
    setCancelarOTs(true);
    setDevolverMaterialesOT(tieneMaterialesDescontados && !hayOTEnProduccion);
    setTratamientoAbono((cotizacion.abono || 0) > 0 ? (hayOTEnProduccion ? 'retener_abono' : 'devolver_abono') : 'purgar_prueba');
  }, [isOpen, cotizacion?.id, tieneMaterialesDescontados, hayOTEnProduccion]);

  if (!isOpen || !cotizacion) return null;

  const tieneAbono = Number(cotizacion.abono || 0) > 0;

  const handleConfirm = () => {
    const motivoFinal = notaExtra.trim() ? `${motivo}: ${notaExtra.trim()}` : motivo;
    onConfirmar(cotizacion.id, {
      estadoDestino,
      motivo: motivoFinal,
      cancelarOTs: otsVinculadas.length > 0 ? cancelarOTs : false,
      devolverMaterialesOT: cancelarOTs && tieneMaterialesDescontados ? devolverMaterialesOT : false,
      tratamientoAbono: tieneAbono ? tratamientoAbono : 'purgar_prueba'
    });
    onClose();
  };

  return (
    <WjgModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Archivar Cotización ${cotizacion.numero_cot}`}
      subtitle={`${cotizacion.cliente?.nombre || 'Cliente'} • Total: $${Number(cotizacion.total || 0).toLocaleString('es-CO')} COP`}
      icon={<XCircle size={18} color="#f59e0b" />}
      maxWidth="560px"
      borderColor="rgba(245, 158, 11, 0.45)"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
          <WjgButton variant="secondary" size="sm" onClick={onClose}>
            Volver
          </WjgButton>
          <WjgButton
            variant="warning"
            size="sm"
            leftIcon={<XCircle size={14} />}
            onClick={handleConfirm}
          >
            {estadoDestino === 'Rechazada' ? 'Marcar como No Aceptada' : 'Confirmar Cancelación'}
          </WjgButton>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Selector No Aceptada vs Cancelada */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setEstadoDestino('Rechazada')}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: '10px',
              cursor: 'pointer',
              background: estadoDestino === 'Rechazada' ? 'var(--wjg-tone-warning-bg)' : 'var(--bg-elevated)',
              border: `1px solid ${estadoDestino === 'Rechazada' ? 'var(--wjg-tone-warning-border)' : 'var(--border-subtle)'}`,
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: estadoDestino === 'Rechazada' ? 'var(--wjg-tone-warning-text)' : 'var(--text-main)' }}>
              ❌ No Aceptada
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              El cliente no aprobó el presupuesto; conserva historial.
            </div>
          </button>

          <button
            type="button"
            onClick={() => setEstadoDestino('Cancelada')}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: '10px',
              cursor: 'pointer',
              background: estadoDestino === 'Cancelada' ? 'var(--wjg-tone-danger-bg)' : 'var(--bg-elevated)',
              border: `1px solid ${estadoDestino === 'Cancelada' ? 'var(--wjg-tone-danger-border)' : 'var(--border-subtle)'}`,
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: estadoDestino === 'Cancelada' ? 'var(--wjg-tone-danger-text)' : 'var(--text-main)' }}>
              🚫 Cancelada
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Se detuvo el pedido ya iniciado; se mueve a Entregados y Cancelados.
            </div>
          </button>
        </div>

        {/* OTs vinculadas */}
        {otsVinculadas.length > 0 && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.3)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#38bdf8' }}>
                <Wrench size={15} />
                <span>Cancelar {otsVinculadas.length} OT(s) vinculadas en Taller</span>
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
                    ⚠️ Esta cotización ya tiene avance en Taller: desactiva si el material ya fue consumido.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Decisión sobre abonos */}
        {tieneAbono && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {hayOTEnProduccion && (
              <WjgAlertBanner tone="warning" title="Producción en curso detectada">
                Decide si retienes el abono por costos de taller o si realizas devolución al cliente.
              </WjgAlertBanner>
            )}
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fbbf24' }}>
              Decisión sobre el dinero abonado (${Number(cotizacion.abono || 0).toLocaleString('es-CO')} COP):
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

        <div>
          <label className="form-label">Motivo</label>
          <WjgSelect value={motivo} onChange={setMotivo} options={MOTIVOS_COTIZACION} />
        </div>

        <WjgTextArea
          label="Observación adicional (opcional)"
          value={notaExtra}
          onChange={setNotaExtra}
          placeholder="Ej: El cliente pidió pausa o prefirió otro tamaño..."
          rows={2}
        />
      </div>
    </WjgModal>
  );
};
