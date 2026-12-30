import React from 'react';
import { Camera, DollarSign, UserPlus, UserCheck, Send, Trash2, RotateCcw, Edit3, Wrench, FileText, PackageCheck, Eye, ShieldCheck, XCircle } from 'lucide-react';
import { WjgActionMenu, WjgBadge, WjgButton, WjgProgressBar, getAlertSurfaceClassName, resolvePaymentAlert, toast, type WjgActionMenuItem } from '../ui';
import type { VentaExpress } from '../../types/pos';
import type { ConfiguracionTaller, OrdenTrabajo, TabType } from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { CatalogoClientesStats } from '../../utils/customerClassification';
import { isVentaExpressCanceled, isVentaExpressDelivered100 } from '../../utils/orderClosureHelper';
import { normalizeVentaItems, summarizeVentaItems } from '../../utils/posItemsHelper';
import { resolveModoDescuentoStockPOS, ventaTieneStockDescontado } from '../../services/inventoryDeductionHelper';
import { isImageProofRef } from '../../services/paymentProofStorageService';
import { otMatchesVenta } from '../cuentasCobro/cuentasCobroUtils';
import { calcularAlertaCobro } from '../../services/posService';
import { OwnerBadgeSelector } from '../common/OwnerBadgeSelector';

interface POSSaleCardProps {
  venta: VentaExpress;
  config: ConfiguracionTaller;
  clientesStats: CatalogoClientesStats;
  ordenes: OrdenTrabajo[];
  usuarios: UsuarioTaller[];
  activeOperator?: string;
  onReasignarResponsable?: (ventaId: string, nuevoResponsable: string | null) => void;
  onMarcarEntregada?: (venta: VentaExpress) => Promise<void> | void;
  onNavigateTab?: (tab: TabType) => void;
  onActualizarVenta: (ventaActualizada: VentaExpress, opciones?: { origen?: 'edicion' | 'abono' | 'revision' }) => void;
  onEliminarVenta?: (ventaId: string) => void;
  onAbrirGestionPago: (venta: VentaExpress) => void;
  onSolicitarEntregar: (venta: VentaExpress) => void;
  onEditar: (venta: VentaExpress) => void;
  onAbrirVisor: (venta: VentaExpress, formato?: 'ticket80mm' | 'reciboCarta') => void;
  onNotificar: (req: { venta: VentaExpress; modo: 'comprobante' | 'cobro' | 'revision' }) => void;
  onConfirmarEnvio: (venta: VentaExpress) => void;
  onVerSoporte: (venta: VentaExpress) => void;
  onSolicitarEliminar: (venta: VentaExpress) => void;
}

export const POSSaleCard: React.FC<POSSaleCardProps> = ({
  venta,
  config,
  clientesStats,
  ordenes,
  usuarios,
  activeOperator,
  onReasignarResponsable,
  onMarcarEntregada,
  onNavigateTab,
  onActualizarVenta,
  onEliminarVenta,
  onAbrirGestionPago,
  onSolicitarEntregar,
  onEditar,
  onAbrirVisor,
  onNotificar,
  onConfirmarEnvio,
  onVerSoporte,
  onSolicitarEliminar
}) => {
    const esCancelada = isVentaExpressCanceled(venta);
    const alerta = calcularAlertaCobro(venta.fecha_prometida_pago, venta.saldo_pendiente);
    const esPagado = !esCancelada && venta.saldo_pendiente <= 0;
    const esEntregado100 = !esCancelada && isVentaExpressDelivered100(venta, ordenes);
    const payAlert = resolvePaymentAlert({
      total: venta.total,
      abono: venta.abono,
      saldoPendiente: venta.saldo_pendiente,
      estadoPago: venta.estado_pago,
      vencido: alerta.nivel === 'vencido' || alerta.nivel === 'hoy',
      porVencer: alerta.nivel === 'proximo',
      cancelado: esCancelada,
    });
    const itemsNorm = normalizeVentaItems(venta);
    const itemSummary = summarizeVentaItems(itemsNorm);
    const otsVinculadas = ordenes.filter(o => otMatchesVenta(o, venta));
    const otsPendientesTaller = otsVinculadas.filter(o => o.estado !== 'Entregado').length;
    const esFiadoVenta = !esCancelada && (Boolean(venta.es_fiado) || venta.estado_pago === 'Fiado / Crédito') && venta.saldo_pendiente > 0;
    const esRevisionAprobada = venta.estado_revision === 'aprobada';

    const handleSolicitarEnvioCliente = () => {
      if (esRevisionAprobada) {
        onNotificar({ venta, modo: esPagado ? 'comprobante' : 'cobro' });
      } else {
        onConfirmarEnvio(venta);
      }
    };

    const menuItems: WjgActionMenuItem[] = [
      ...(!esCancelada && !esEntregado100 && onMarcarEntregada
        ? [
            {
              id: 'entregar',
              label: 'Marcar Entregado',
              subtitle: esPagado ? 'Pasa directo a Entregados y Cancelados' : 'Descuenta stock y deja saldo pendiente',
              icon: <PackageCheck size={14} />,
              tone: 'cyan' as const,
              onClick: () => onSolicitarEntregar(venta),
            },
          ]
        : []),
      ...(!esCancelada
        ? [
            {
              id: 'pago',
              label: esPagado ? 'Cambiar / Corregir Pago' : 'Registrar Abono',
              icon: esPagado ? <RotateCcw size={14} /> : <DollarSign size={14} />,
              tone: (esPagado ? 'warning' : 'success') as 'warning' | 'success',
              onClick: () => onAbrirGestionPago(venta),
            },
          ]
        : []),
      {
        id: 'editar',
        label: 'Editar Venta',
        icon: <Edit3 size={14} />,
        tone: 'cyan',
        onClick: () => onEditar(venta),
      },
      {
        id: 'pdf',
        label: 'Recibo PDF / WhatsApp',
        icon: <FileText size={14} />,
        tone: 'cyan',
        onClick: () => onAbrirVisor(venta, 'ticket80mm'),
      },
      {
        id: 'revisar',
        label: 'Revisar (Grupo WA)',
        icon: <Eye size={14} />,
        dividerBefore: true,
        onClick: () => onNotificar({ venta, modo: 'revision' }),
      },
      ...(!esRevisionAprobada
        ? [
            {
              id: 'aprobar-rev',
              label: 'Aprobar Revisión Interna',
              icon: <ShieldCheck size={14} />,
              tone: 'success' as const,
              onClick: () => {
                onActualizarVenta(
                  {
                    ...venta,
                    estado_revision: 'aprobada',
                    revisado_por: activeOperator || 'Equipo WJGEEKS',
                    revisado_at: new Date().toISOString(),
                  },
                  { origen: 'revision' }
                );
                toast.success(`Venta ${venta.numero_venta} aprobada para envío al cliente.`);
              },
            },
          ]
        : []),
      ...(!esCancelada
        ? [
            {
              id: 'enviar-cli',
              label: esPagado ? 'Enviar Comprobante al Cliente' : 'Cobrar / Enviar al Cliente',
              icon: <Send size={14} />,
              tone: 'success' as const,
              onClick: handleSolicitarEnvioCliente,
            },
          ]
        : []),
      ...(onEliminarVenta
        ? [
            {
              id: 'cancelar',
              label: esCancelada ? 'Eliminar Definitivamente' : 'Cancelar Venta / Eliminar',
              subtitle: esCancelada ? 'Purgar registro de la base de datos' : 'Archivar como cancelada o eliminar',
              icon: esCancelada ? <Trash2 size={14} /> : <XCircle size={14} />,
              tone: 'danger' as const,
              dividerBefore: true,
              onClick: () => onSolicitarEliminar(venta),
            },
          ]
        : []),
    ];

    return (
      <div
        key={venta.id}
        className={getAlertSurfaceClassName(payAlert.tone, 'glass-card')}
        style={{ margin: 0, padding: '14px', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box', overflow: 'hidden' }}
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flexWrap: 'wrap', width: '100%', minWidth: 0 }}>
          {/* Miniatura Foto */}
          {venta.foto_url ? (
            <img
              src={venta.foto_url}
              alt={venta.nombre_producto}
              style={{ width: '64px', height: '64px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border-subtle)' }}
            />
          ) : (
            <div style={{ width: '64px', height: '64px', borderRadius: '10px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-subtle)' }}>
              <Camera size={22} color="var(--text-muted)" />
            </div>
          )}

          {/* Información Principal */}
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--brand-cyan)' }}>
                    {venta.numero_venta}
                  </span>
                  {esCancelada ? (
                    <WjgBadge variant="neutral">🚫 Cancelada</WjgBadge>
                  ) : (
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '6px',
                      background: alerta.badgeBg,
                      color: alerta.color,
                      maxWidth: '100%',
                      wordBreak: 'break-word'
                    }}>
                      {alerta.texto}
                    </span>
                  )}
                  {!esCancelada && (
                    <WjgBadge variant={esRevisionAprobada ? 'success' : venta.estado_revision === 'en_revision' ? 'warning' : 'neutral'}>
                      {esRevisionAprobada ? '✓ Rev. Aprobada' : venta.estado_revision === 'en_revision' ? 'En revisión' : 'Sin revisión'}
                    </WjgBadge>
                  )}
                </div>

                <h4 style={{ margin: '3px 0 2px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', overflowWrap: 'anywhere' }}>
                  {venta.nombre_producto}
                </h4>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '4px 0', width: '100%', minWidth: 0 }}>
                  {esCancelada ? (
                    <WjgBadge variant="neutral">
                      {venta.cancelada_motivo ? `Motivo: ${venta.cancelada_motivo}` : 'Pedido cancelado y archivado'}
                    </WjgBadge>
                  ) : (
                    <WjgBadge variant={
                      esEntregado100
                        ? (esPagado ? 'success' : 'warning')
                        : itemSummary.estadoEntregaGlobal === 'parcial'
                          ? 'warning'
                          : 'info'
                    }>
                      {esEntregado100
                        ? (esPagado ? '✅ Entregado · Pagado 100%' : '📦 Entregado · Saldo pendiente')
                        : itemSummary.estadoEntregaGlobal === 'parcial'
                          ? `📦 Entrega Parcial (${itemSummary.cantidadEntregadaTotal}/${itemSummary.cantidadTotal})`
                          : itemSummary.cantidadPendienteTotal > 0
                            ? `🛠️ En Producción (${itemSummary.cantidadPendienteTotal} pend.)`
                            : `🛠️ En Taller (${otsPendientesTaller} OT pend.)`}
                    </WjgBadge>
                  )}
                  {esFiadoVenta && (
                    <WjgBadge variant="purple">
                      🤝 Fiado / Crédito{venta.fecha_prometida_pago ? ` • Paga: ${venta.fecha_prometida_pago}` : ''}
                    </WjgBadge>
                  )}
                  {venta.tematica_ocasion && (
                    <WjgBadge variant="purple">🎨 {venta.tematica_ocasion}</WjgBadge>
                  )}
                  {!esCancelada && resolveModoDescuentoStockPOS(venta) === 'parcial_al_liquidar' && venta.producto_stock_id && !ventaTieneStockDescontado(venta) && (
                    <WjgBadge variant="warning">📦 En crédito (descuenta al liquidar)</WjgBadge>
                  )}
                </div>

                {otsVinculadas.length > 0 && (
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '4px' }}>
                    {otsVinculadas.map(ot => (
                      <span key={ot.id} style={{ fontSize: '0.68rem', fontWeight: 700, padding: '1px 6px', borderRadius: '5px', background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                        {ot.numero_ot} ({ot.estado})
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '4px', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 700, overflowWrap: 'anywhere' }}>
                    👤 {venta.cliente_nombre}
                  </span>
                  {clientesStats.esClienteNuevo({ nombre: venta.cliente_nombre, telefono: venta.cliente_telefono }) ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: '9999px',
                        background: 'rgba(16, 185, 129, 0.15)',
                        color: '#34d399',
                        border: '1px solid rgba(16, 185, 129, 0.35)'
                      }}
                      title="Primera cotización o compra registrada"
                    >
                      <UserPlus size={10} />
                      Nuevo
                    </span>
                  ) : (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: '9999px',
                        background: 'rgba(59, 130, 246, 0.15)',
                        color: '#60a5fa',
                        border: '1px solid rgba(59, 130, 246, 0.35)'
                      }}
                      title={`Cliente frecuente (${clientesStats.getTransaccionesCount({ nombre: venta.cliente_nombre, telefono: venta.cliente_telefono })} transacciones)`}
                    >
                      <UserCheck size={10} />
                      Frecuente
                    </span>
                  )}
                  {venta.cliente_telefono && (
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      • 📱 {venta.cliente_telefono}
                    </span>
                  )}
                  <OwnerBadgeSelector
                    owner={venta.creado_por}
                    usuarios={usuarios}
                    prefix="Venta"
                    compact
                    onReassign={onReasignarResponsable ? (val) => onReasignarResponsable(venta.id, val) : undefined}
                  />
                </div>

                {venta.requiere_ot && !esCancelada && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '6px',
                      background: 'rgba(56, 189, 248, 0.15)',
                      color: 'var(--brand-cyan)',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      maxWidth: '100%',
                      wordBreak: 'break-word'
                    }}>
                      <Wrench size={11} />
                      <span>{venta.ot_numeros?.length ? venta.ot_numeros.join(' · ') : (venta.ot_numero || 'OT en Taller')}</span>
                    </span>

                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '6px',
                      background: venta.estado_diseno === 'requiere_nuevo' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                      color: venta.estado_diseno === 'requiere_nuevo' ? '#fbbf24' : '#34d399',
                      border: `1px solid ${venta.estado_diseno === 'requiere_nuevo' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      {venta.estado_diseno === 'requiere_nuevo' ? '🎨 Req. Diseño Nuevo' : '🟢 Diseño Listo'}
                    </span>

                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('workflow')}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--brand-cyan)',
                          fontSize: '0.7rem',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          fontWeight: 700,
                          padding: '0 2px'
                        }}
                        title="Ir al Pipeline de Taller para ver esta OT"
                      >
                        Ver en Taller →
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Valores */}
              <div style={{ textAlign: 'left', flexShrink: 0, maxWidth: '100%' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: esCancelada ? 'var(--text-muted)' : esPagado ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-warning-text)' }}>
                  {esCancelada
                    ? 'CANCELADA'
                    : esPagado
                      ? 'PAGADO COMPLETO'
                      : `Debe: $${venta.saldo_pendiente.toLocaleString('es-CO')}`}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  Total: ${venta.total.toLocaleString('es-CO')} • Abono: ${venta.abono.toLocaleString('es-CO')}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Desglose multi-ítem */}
        {itemsNorm.length > 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '10px', padding: '8px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.45)', border: '1px solid rgba(255,255,255,0.06)', width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
            {itemsNorm.map(it => {
              const pend = Math.max(0, it.cantidad - it.cantidad_entregada);
              return (
                <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontSize: '0.72rem', flexWrap: 'wrap', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: '1 1 140px' }}>
                    {it.foto_url && (
                      <img src={it.foto_url} alt={it.nombre_producto} style={{ width: '22px', height: '22px', borderRadius: '4px', objectFit: 'cover', flexShrink: 0 }} />
                    )}
                    <span style={{ color: 'var(--text-main)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {it.cantidad}x {it.nombre_producto}
                    </span>
                  </div>
                  <span style={{ color: pend > 0 && !esEntregado100 ? '#fbbf24' : '#34d399', fontWeight: 700, flexShrink: 0 }}>
                    ${it.subtotal.toLocaleString('es-CO')} • {pend > 0 && !esEntregado100 ? `Entr ${it.cantidad_entregada}/${it.cantidad}` : 'Entregado'}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Barra de progreso */}
        {!esCancelada && (
          <div style={{ marginTop: '10px', width: '100%', minWidth: 0 }}>
            <WjgProgressBar
              percent={payAlert.percent ?? 0}
              label="Pago"
              rightText={`${payAlert.percent ?? 0}% ($${venta.abono.toLocaleString('es-CO')} / $${venta.total.toLocaleString('es-CO')})`}
              size="sm"
              showPercent={false}
            />
          </div>
        )}

        {/* Pie simplificado: máximo 2-3 botones primarios + menú Más (⋯) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap', gap: '8px', width: '100%', minWidth: 0 }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>📅 Venta: {venta.fecha_venta} {venta.metodo_pago && `• 💳 ${venta.metodo_pago}`}</span>
            {venta.referencia_pago && (
              <span style={{ color: '#7dd3fc', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '5px', padding: '1px 6px', fontWeight: 700 }}>
                Ref: {venta.referencia_pago}
              </span>
            )}
            {isImageProofRef(venta.comprobante_url) && (
              <button
                type="button"
                onClick={() => onVerSoporte(venta)}
                style={{ fontSize: '0.7rem', color: '#34d399', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '5px', padding: '1px 7px', fontWeight: 700, cursor: 'pointer' }}
              >
                📎 Ver soporte
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginLeft: 'auto' }}>
            {!esCancelada && !esPagado && (
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<DollarSign size={13} color="#4ade80" />}
                onClick={() => onAbrirGestionPago(venta)}
                style={{ borderColor: 'rgba(74, 222, 128, 0.45)', color: '#4ade80' }}
                title="Registrar abono o liquidar saldo"
              >
                Abonar
              </WjgButton>
            )}

            {!esCancelada && !esEntregado100 && onMarcarEntregada && (
              <WjgButton
                type="button"
                variant="cyan"
                size="sm"
                leftIcon={<PackageCheck size={13} />}
                onClick={() => onSolicitarEntregar(venta)}
                title="Marcar entrega al 100%"
              >
                Entregar
              </WjgButton>
            )}

            {!esCancelada ? (
              <WjgButton
                type="button"
                variant="whatsapp"
                size="sm"
                leftIcon={<Send size={13} />}
                onClick={handleSolicitarEnvioCliente}
                title={esPagado ? 'Enviar comprobante al cliente' : 'Cobrar / Enviar al cliente'}
              >
                Enviar
              </WjgButton>
            ) : (
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<FileText size={13} />}
                onClick={() => onAbrirVisor(venta, 'ticket80mm')}
              >
                Recibo PDF
              </WjgButton>
            )}

            <WjgActionMenu items={menuItems} triggerLabel="Más" />
          </div>
        </div>
      </div>
  );
};
