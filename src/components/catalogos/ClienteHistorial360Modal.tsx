import React from 'react';
import { X, ClipboardList } from 'lucide-react';
import { WjgButton } from '../ui';
import type { Cliente, Cotizacion, VentaExpress, OrdenTrabajo } from '../../types';
import { StorageService } from '../../services/storageService';
import { obtenerHistorialCliente } from '../../utils/customerClassification';

interface ClienteHistorial360ModalProps {
  cliente: Cliente | null;
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  onClose: () => void;
}

export const ClienteHistorial360Modal: React.FC<ClienteHistorial360ModalProps> = ({
  cliente,
  cotizaciones,
  ventasExpress,
  ordenes,
  onClose
}) => {
  if (!cliente) return null;

  return (
    <>
      {/* MODAL EXPEDIENTE 360° DEL CLIENTE (POS, COTIZACIONES Y ÓRDENES DE TRABAJO) */}
      {cliente && (() => {
        const cotsList = cotizaciones.length > 0 ? cotizaciones : StorageService.getCotizaciones();
        const ventasList = ventasExpress.length > 0 ? ventasExpress : StorageService.getVentasExpress();
        const ordenesList = ordenes.length > 0 ? ordenes : StorageService.getOrdenes();
        const hist = obtenerHistorialCliente(cliente, cotsList, ventasList, ordenesList);

        return (
          <div
            className="modal-overlay"
            onClick={() => onClose()}
            style={{ zIndex: 99995 }}
          >
            <div
              className="modal-content"
              onClick={e => e.stopPropagation()}
              style={{ maxWidth: '760px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClipboardList size={20} color="var(--brand-cyan)" />
                    <span>Historial 360° • {cliente.nombre}</span>
                  </h3>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <span>📱 {cliente.telefono || 'Sin tel'}</span>
                    <span>🆔 NIT/CC: {cliente.nit_cc || 'N/A'}</span>
                    {cliente.correo && <span>✉️ {cliente.correo}</span>}
                  </div>
                </div>
                <WjgButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onClose()}
                  style={{ padding: '4px 8px' }}
                >
                  <X size={16} />
                </WjgButton>
              </div>

              {/* Resumen Financiero */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '18px' }}>
                <div style={{ background: 'var(--wjg-tone-cyan-bg)', border: '1px solid var(--wjg-tone-cyan-border)', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TOTAL OPERADO</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>${hist.resumen.totalOperado.toLocaleString('es-CO')}</div>
                </div>
                <div style={{ background: 'var(--wjg-tone-success-bg)', border: '1px solid var(--wjg-tone-success-border)', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TOTAL ABONADO</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--wjg-tone-success-text)' }}>${hist.resumen.totalAbonado.toLocaleString('es-CO')}</div>
                </div>
                <div style={{ background: hist.resumen.saldoPendiente > 0 ? 'var(--wjg-tone-warning-bg)' : 'var(--bg-elevated)', border: `1px solid ${hist.resumen.saldoPendiente > 0 ? 'var(--wjg-tone-warning-border)' : 'var(--border-subtle)'}`, borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SALDO PENDIENTE</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: hist.resumen.saldoPendiente > 0 ? 'var(--wjg-tone-warning-text)' : 'var(--text-subtle)' }}>
                    ${hist.resumen.saldoPendiente.toLocaleString('es-CO')}
                  </div>
                </div>
              </div>

              {/* Ventas POS Express */}
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.88rem', color: 'var(--wjg-tone-success-text)', margin: '0 0 8px 0' }}>
                  🛍️ Ventas POS Express ({hist.ventas.length})
                </h4>
                {hist.ventas.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', margin: 0 }}>Sin ventas POS registradas.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {hist.ventas.map(v => (
                      <div key={v.id} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                            {v.numero_venta} • {v.nombre_producto}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            📅 {v.fecha_venta} {v.ot_numero ? `• 🛠️ ${v.ot_numero}` : ''} • {v.estado_pago}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                          <div style={{ fontWeight: 800, color: 'var(--text-main)' }}>${v.total.toLocaleString('es-CO')}</div>
                          {v.saldo_pendiente > 0 && <div style={{ fontSize: '0.7rem', color: 'var(--wjg-tone-warning-text)' }}>Saldo: ${v.saldo_pendiente.toLocaleString('es-CO')}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cotizaciones */}
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.88rem', color: 'var(--brand-cyan)', margin: '0 0 8px 0' }}>
                  📄 Cotizaciones ({hist.cotizaciones.length})
                </h4>
                {hist.cotizaciones.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', margin: 0 }}>Sin cotizaciones registradas.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {hist.cotizaciones.map(cot => (
                      <div key={cot.id} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                            N° {cot.numero_cot} • {cot.estado}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            📅 {cot.fecha} • {cot.items?.length || 0} pieza(s): {(cot.items || []).map(i => i.nombre_item).slice(0, 2).join(', ')}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                          <div style={{ fontWeight: 800, color: 'var(--text-main)' }}>${cot.total.toLocaleString('es-CO')}</div>
                          <div style={{ fontSize: '0.7rem', color: (cot.saldo_pendiente || 0) > 0 ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-success-text)' }}>
                            {cot.estado_pago || 'Pendiente'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Órdenes de Trabajo */}
              <div>
                <h4 style={{ fontSize: '0.88rem', color: 'var(--wjg-tone-purple-text)', margin: '0 0 8px 0' }}>
                  🛠️ Pedidos en Taller / Órdenes de Trabajo ({hist.ordenes.length})
                </h4>
                {hist.ordenes.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', margin: 0 }}>Sin órdenes de trabajo en taller.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {hist.ordenes.map(ot => (
                      <div key={ot.id} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                            {ot.numero_ot} • {ot.item_nombre} (x{ot.cantidad})
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Estado: <strong style={{ color: 'var(--wjg-tone-purple-text)' }}>{ot.estado}</strong> {ot.cotizacion_numero ? `• Ref: ${ot.cotizacion_numero}` : ''}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {ot.precio_cobrado ? `$${ot.precio_cobrado.toLocaleString('es-CO')}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
