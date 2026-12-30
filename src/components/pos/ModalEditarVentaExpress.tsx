import React, { useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  DollarSign,
  Edit3,
  Save,
  Sparkles,
  Tag,
  Trash2,
  User,
  Wrench
} from 'lucide-react';
import {
  Cliente,
  ConfiguracionTaller,
  Insumo,
  ProductoStock,
  TarifaTamano,
  TarifarioCategoria
} from '../../types';
import {
  EstadoPagoExpress,
  ModoDescuentoStockPOS,
  VentaExpress,
  VentaExpressItem
} from '../../types/pos';
import {
  normalizeVentaItems,
  resolveEstadoPagoPOS,
  summarizeVentaItems
} from '../../utils/posItemsHelper';
import { POSItemsCartEditor } from './POSItemsCartEditor';
import {
  TEMATICAS_SUGERIDAS,
  TarifaSelectionPayload,
  TarifarioPickerModal
} from '../../features/tarifario';
import { LEYENDA_IVA_CERO } from '../../features/cotizador/utils/pricingCalculator';
import { calcularAlertaCobro } from '../../services/posService';
import { resolveModoDescuentoStockPOS, ventaTieneStockDescontado } from '../../services/inventoryDeductionHelper';
import { normalizarCorreo, normalizarNitCc } from '../../utils/customerClassification';
import { getAssignableOwners, normalizeOwnerName } from '../../utils/salesOwnership';
import {
  WjgBadge,
  WjgButton,
  WjgConfirmModal,
  WjgModal,
  WjgNumberInput,
  WjgSelect,
  WjgSwitch,
  WjgTextArea,
  WjgTextInput,
  toast
} from '../ui';

export interface ModalEditarVentaExpressProps {
  isOpen: boolean;
  venta: VentaExpress | null;
  clientes?: Cliente[];
  productosStock?: ProductoStock[];
  tarifasTamanos?: TarifaTamano[];
  tarifarioCategorias?: TarifarioCategoria[];
  insumos?: Insumo[];
  config?: ConfiguracionTaller;
  onClose: () => void;
  onGuardarCambios: (ventaActualizada: VentaExpress) => void;
  onEliminarVenta?: (ventaId: string) => void;
}

const METODOS_PAGO = [
  { value: 'Bre-B', label: '⚡ Bre-B / Llave (0090778625)' },
  { value: 'Nequi', label: '📱 Nequi' },
  { value: 'Efectivo', label: '💵 Efectivo' },
  { value: 'Transferencia', label: '🏦 Transferencia Bancaria' },
  { value: 'Tarjeta / Datáfono', label: '💳 Tarjeta / Datáfono' }
];

export const ModalEditarVentaExpress: React.FC<ModalEditarVentaExpressProps> = ({
  isOpen,
  venta,
  clientes = [],
  productosStock = [],
  tarifasTamanos = [],
  tarifarioCategorias = [],
  insumos = [],
  config,
  onClose,
  onGuardarCambios,
  onEliminarVenta
}) => {
  const [itemsForm, setItemsForm] = useState<VentaExpressItem[]>([]);
  const [tematicaOcasion, setTematicaOcasion] = useState('');
  const [tarifarioTargetIndex, setTarifarioTargetIndex] = useState(0);

  const [clienteId, setClienteId] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteNitCc, setClienteNitCc] = useState('');
  const [clienteCorreo, setClienteCorreo] = useState('');

  const [modoDescuentoStock, setModoDescuentoStock] = useState<ModoDescuentoStockPOS>('ninguno');

  const [total, setTotal] = useState<number>(0);
  const [abono, setAbono] = useState<number>(0);
  const [esFiado, setEsFiado] = useState<boolean>(false);
  const [ivaPorcentaje, setIvaPorcentaje] = useState<number>(0);
  const [fechaVenta, setFechaVenta] = useState(new Date().toISOString().slice(0, 10));
  const [fechaPrometida, setFechaPrometida] = useState('');
  const [metodoPago, setMetodoPago] = useState('Bre-B');
  const [creadoPor, setCreadoPor] = useState('');
  const [notas, setNotas] = useState('');

  const [showTarifarioPicker, setShowTarifarioPicker] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!venta) return;
    setItemsForm(normalizeVentaItems(venta));
    setTematicaOcasion(venta.tematica_ocasion || '');
    setTarifarioTargetIndex(0);

    setClienteId(venta.cliente_id || '');
    setClienteNombre(venta.cliente_nombre || '');
    setClienteTelefono(venta.cliente_telefono || '');
    setClienteNitCc(venta.cliente_nit_cc || '');
    setClienteCorreo(venta.cliente_correo || '');

    setModoDescuentoStock(resolveModoDescuentoStockPOS(venta));

    setTotal(Number(venta.total) || 0);
    setAbono(Number(venta.abono) || 0);
    setEsFiado(Boolean(venta.es_fiado || venta.estado_pago === 'Fiado / Crédito'));
    setIvaPorcentaje(Number(venta.iva_porcentaje) || 0);
    setFechaVenta(venta.fecha_venta || new Date().toISOString().slice(0, 10));
    setFechaPrometida(venta.fecha_prometida_pago || '');
    setMetodoPago(venta.metodo_pago || 'Bre-B');
    setCreadoPor(normalizeOwnerName(venta.creado_por) || '');
    setNotas(venta.notas || '');

    setConfirmDeleteOpen(false);
  }, [venta, isOpen]);

  const clienteOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Escribir o mantener manualmente', subtitle: 'Sin vínculo automático al directorio' }];
    clientes
      .slice()
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
      .forEach(c => {
        opts.push({
          value: c.id,
          label: c.nombre,
          subtitle: `${c.telefono || 'Sin tel'}${c.nit_cc ? ` • ${c.nit_cc}` : ''}`
        });
      });
    return opts;
  }, [clientes]);

  const itemsSummary = useMemo(() => summarizeVentaItems(itemsForm), [itemsForm]);

  if (!isOpen || !venta) return null;

  const totalNum = Math.max(0, Number(total) || 0);
  const abonoNum = Math.min(totalNum, Math.max(0, Number(abono) || 0));
  const saldoPendiente = Math.max(0, totalNum - abonoNum);
  const subtotalCalc = ivaPorcentaje > 0 ? Math.round(totalNum / (1 + ivaPorcentaje / 100)) : totalNum;
  const ivaMontoCalc = totalNum - subtotalCalc;
  const estadoPagoCalculado: EstadoPagoExpress = resolveEstadoPagoPOS({
    total: totalNum,
    abono: abonoNum,
    esFiado
  });

  const alerta = calcularAlertaCobro(fechaPrometida, saldoPendiente);
  const stockYaDescontado = ventaTieneStockDescontado(venta);

  const handleSelectCliente = (idSeleccionado: string) => {
    setClienteId(idSeleccionado);
    if (!idSeleccionado) return;
    const cli = clientes.find(c => c.id === idSeleccionado);
    if (cli) {
      setClienteNombre(cli.nombre);
      setClienteTelefono(cli.telefono || '');
      setClienteNitCc(cli.nit_cc || '');
      setClienteCorreo(cli.correo || '');
    }
  };

  const handleItemsChange = (nextItems: VentaExpressItem[]) => {
    setItemsForm(nextItems);
    const sum = summarizeVentaItems(nextItems);
    if (sum.totalBruto > 0) {
      setTotal(sum.totalBruto);
      if (abono > sum.totalBruto) setAbono(sum.totalBruto);
    }
  };

  const handleAplicarTarifa = (tarifa: TarifaTamano, extras?: TarifaSelectionPayload) => {
    const nombreBase = extras?.nombreFinal?.trim() || tarifa.nombre || `Producto ${tarifa.altura_cm ?? ''} cm`;
    const unitPrice = Math.max(0, Number(tarifa.precio_sugerido) || 0);
    const next = [...itemsForm];
    const target = next[tarifarioTargetIndex];
    if (target) {
      const unitFinal = unitPrice > 0 ? unitPrice : target.precio_unitario;
      next[tarifarioTargetIndex] = {
        ...target,
        nombre_producto: nombreBase,
        tarifa_id: tarifa.id,
        foto_url: target.foto_url || tarifa.imagen_url || undefined,
        precio_unitario: unitFinal,
        subtotal: unitFinal * Math.max(1, target.cantidad)
      };
      handleItemsChange(next);
    }
    if (extras?.tematicaOcasion || tarifa.tematica_sugerida) {
      setTematicaOcasion(extras?.tematicaOcasion ?? tarifa.tematica_sugerida ?? '');
    }
    toast.success(`Tarifa aplicada: ${nombreBase}`);
  };

  const setDiasFechaPrometida = (dias: number) => {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    setFechaPrometida(d.toISOString().slice(0, 10));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (itemsForm.length === 0 || itemsForm.some(it => !it.nombre_producto.trim())) {
      toast.warning('Todos los productos del carrito deben tener nombre.');
      return;
    }
    if (!clienteNombre.trim() || totalNum <= 0) {
      toast.warning('Completa el cliente y un valor total mayor a $0.');
      return;
    }
    if (esFiado && saldoPendiente > 0 && !fechaPrometida) {
      toast.warning('En Fiado / Crédito debes definir la fecha pactada de pago.');
      return;
    }

    const itemsNorm = normalizeVentaItems({ items: itemsForm });
    const summary = summarizeVentaItems(itemsNorm);
    const primerItemOT = itemsNorm.find(it => it.requiere_ot);
    const singleStockItem = itemsNorm.length === 1 ? itemsNorm.find(it => Boolean(it.producto_stock_id)) : undefined;
    const modoFinal: ModoDescuentoStockPOS = singleStockItem
      ? (modoDescuentoStock === 'parcial_al_liquidar' ? 'parcial_al_liquidar' : 'inmediato')
      : itemsNorm.some(it => Boolean(it.producto_stock_id))
        ? 'inmediato'
        : 'ninguno';

    const ventaActualizada: VentaExpress = {
      ...venta,
      nombre_producto: summary.nombreResumen,
      tematica_ocasion: tematicaOcasion.trim() || undefined,
      tarifa_id: itemsNorm.length === 1 ? itemsNorm[0].tarifa_id : undefined,
      foto_url: summary.primeraFoto,
      items: itemsNorm,
      estado_entrega: summary.estadoEntregaGlobal,
      cantidad_entregada_total: summary.cantidadEntregadaTotal,
      cantidad_pendiente_total: summary.cantidadPendienteTotal,
      es_fiado: esFiado && saldoPendiente > 0,
      cliente_id: clienteId || venta.cliente_id || undefined,
      cliente_nombre: clienteNombre.trim(),
      cliente_telefono: clienteTelefono.trim(),
      cliente_nit_cc: normalizarNitCc(clienteNitCc) || undefined,
      cliente_correo: normalizarCorreo(clienteCorreo) || undefined,
      producto_stock_id: singleStockItem?.producto_stock_id || itemsNorm.find(it => it.producto_stock_id)?.producto_stock_id || undefined,
      cantidad_vendida: summary.cantidadTotal,
      modo_descuento_stock: modoFinal,
      descontar_stock: modoFinal !== 'ninguno',
      subtotal: subtotalCalc,
      iva_porcentaje: ivaPorcentaje,
      iva_monto: ivaMontoCalc,
      iva_regimen_nota: ivaPorcentaje === 0 ? LEYENDA_IVA_CERO : undefined,
      total: totalNum,
      abono: abonoNum,
      saldo_pendiente: saldoPendiente,
      estado_pago: estadoPagoCalculado,
      fecha_venta: fechaVenta,
      fecha_prometida_pago: saldoPendiente > 0 ? (fechaPrometida || undefined) : undefined,
      metodo_pago: metodoPago,
      creado_por: normalizeOwnerName(creadoPor) || '',
      notas: notas.trim(),
      requiere_ot: summary.requiereOT,
      estado_diseno: primerItemOT?.estado_diseno,
      enlace_diseno: primerItemOT?.enlace_diseno,
      notas_diseno: primerItemOT?.notas_diseno
    };

    onGuardarCambios(ventaActualizada);
    onClose();
  };

  return (
    <>
      <WjgModal
        isOpen={isOpen}
        onClose={onClose}
        title={`Editar Venta ${venta.numero_venta}`}
        subtitle="Al guardar cambios se recalculan automáticamente subtotal, IVA, saldo pendiente y estado de stock."
        icon={<Edit3 size={18} />}
        maxWidth="660px"
        expandable
        expandedMaxWidth="1040px"
        borderColor="rgba(56, 189, 248, 0.35)"
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: '100%' }}>
            <div>
              {onEliminarVenta && (
                <WjgButton
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 size={14} />}
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  Eliminar Venta
                </WjgButton>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <WjgButton variant="secondary" size="sm" onClick={onClose}>
                Cancelar
              </WjgButton>
              <WjgButton type="submit" form="pos-edit-form" variant="save" size="sm" leftIcon={<Save size={14} />}>
                Guardar y Recalcular
              </WjgButton>
            </div>
          </div>
        }
      >
        <form id="pos-edit-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          {/* SECCIÓN 1 & 2: PRODUCTOS DEL PEDIDO POS 2.0, ENTREGAS Y STOCK */}
          <div
            style={{
              padding: '12px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.5)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              minWidth: 0
            }}
          >
            <POSItemsCartEditor
              items={itemsForm}
              onChange={handleItemsChange}
              productosStock={productosStock}
              tarifasTamanos={tarifasTamanos}
              config={config}
              onOpenTarifarioForIndex={(idx) => {
                setTarifarioTargetIndex(idx);
                setShowTarifarioPicker(true);
              }}
            />

            {itemsForm.length === 1 && itemsForm[0]?.producto_stock_id && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '8px', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.05)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                <div style={{ minWidth: '200px', flex: 1 }}>
                  <label className="form-label">Modalidad de Descuento de Stock (Vitrina)</label>
                  <WjgSelect
                    value={modoDescuentoStock}
                    onChange={(val) => setModoDescuentoStock(val as ModoDescuentoStockPOS)}
                    options={[
                      { value: 'inmediato', label: 'Descontar unidades entregadas (Inmediato)', subtitle: 'Ajusta productos_stock según entrega' },
                      { value: 'parcial_al_liquidar', label: 'Crédito / Al liquidar 100%', subtitle: 'Descuenta stock cuando saldo llegue a $0' },
                      { value: 'ninguno', label: 'Sin descuento automático', subtitle: 'Solo registro contable POS' }
                    ]}
                  />
                </div>
                <WjgBadge variant={stockYaDescontado ? 'success' : modoDescuentoStock === 'parcial_al_liquidar' ? 'warning' : 'neutral'}>
                  {stockYaDescontado
                    ? 'Stock descontado en bodega'
                    : modoDescuentoStock === 'parcial_al_liquidar'
                      ? 'En crédito — descuenta al liquidar 100%'
                      : 'Ajuste automático según entrega'}
                </WjgBadge>
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <WjgTextInput
                label="Temática / Ocasión (opcional)"
                value={tematicaOcasion}
                onChange={setTematicaOcasion}
                placeholder="Ej: Navidad, Halloween, Aniversario, Anime..."
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '6px' }}>
                {TEMATICAS_SUGERIDAS.slice(0, 7).map(tema => {
                  const active = tematicaOcasion.trim().toLowerCase() === tema.toLowerCase();
                  return (
                    <button
                      key={tema}
                      type="button"
                      onClick={() => setTematicaOcasion(active ? '' : tema)}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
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
            </div>
          </div>

          {/* SECCIÓN 3: CLIENTE / COMPRADOR */}
          <div
            style={{
              padding: '12px',
              borderRadius: '10px',
              background: 'rgba(56, 189, 248, 0.04)',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              minWidth: 0
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <User size={14} />
              DATOS DEL CLIENTE
            </span>

            {clientes.length > 0 && (
              <div style={{ minWidth: 0 }}>
                <label className="form-label">Vincular cliente existente (opcional)</label>
                <WjgSelect
                  value={clienteId}
                  onChange={handleSelectCliente}
                  options={clienteOptions}
                  searchPlaceholder="Buscar por nombre o teléfono..."
                />
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
              <div style={{ minWidth: 0 }}>
                <WjgTextInput
                  label="Nombre Completo *"
                  value={clienteNombre}
                  onChange={setClienteNombre}
                  required
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <WjgTextInput
                  label="Teléfono (WhatsApp)"
                  type="tel"
                  value={clienteTelefono}
                  onChange={setClienteTelefono}
                  placeholder="Ej: 3202796115"
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <WjgTextInput
                  label="NIT / Cédula"
                  value={clienteNitCc}
                  onChange={setClienteNitCc}
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <WjgTextInput
                  label="Correo Electrónico"
                  type="email"
                  value={clienteCorreo}
                  onChange={setClienteCorreo}
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 4: FINANCIERO, IVA Y FECHAS */}
          <div
            style={{
              padding: '12px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.5)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              minWidth: 0
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <DollarSign size={14} />
                VALORES, IVA Y RECALCULO AUTOMÁTICO
              </span>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  background: alerta.badgeBg,
                  color: alerta.color
                }}
              >
                {alerta.texto}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
              <div style={{ minWidth: 0 }}>
                <WjgNumberInput
                  label="Valor Total (COP) *"
                  value={total}
                  onChange={(v) => setTotal(Math.max(0, v))}
                  min={0}
                  step="any"
                  unit="COP"
                  required
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <WjgNumberInput
                  label="Abonado a la Fecha (COP)"
                  value={abono}
                  onChange={(v) => setAbono(Math.max(0, v))}
                  min={0}
                  step="any"
                  unit="COP"
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, marginRight: '4px' }}>IVA:</span>
              {[
                { pct: 0, label: '0% (Sin IVA)' },
                { pct: 19, label: '19% (General)' },
                { pct: 5, label: '5%' }
              ].map(opt => (
                <WjgButton
                  key={opt.pct}
                  type="button"
                  size="sm"
                  variant={ivaPorcentaje === opt.pct ? 'cyan' : 'secondary'}
                  onClick={() => setIvaPorcentaje(opt.pct)}
                >
                  {opt.label}
                </WjgButton>
              ))}
              {totalNum > 0 && (
                <div style={{ marginLeft: 'auto', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Sub: <strong>${subtotalCalc.toLocaleString('es-CO')}</strong>
                  {ivaMontoCalc > 0 && <> • IVA: <strong>${ivaMontoCalc.toLocaleString('es-CO')}</strong></>} •{' '}
                  Saldo:{' '}
                  <strong style={{ color: saldoPendiente > 0 ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-success-text)' }}>
                    ${saldoPendiente.toLocaleString('es-CO')}
                  </strong>
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
              <div style={{ minWidth: 0 }}>
                <label className="form-label">Método de Pago</label>
                <WjgSelect
                  value={metodoPago}
                  onChange={setMetodoPago}
                  options={METODOS_PAGO}
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <WjgTextInput
                  label="Fecha de Venta"
                  type="date"
                  value={fechaVenta}
                  onChange={setFechaVenta}
                  required
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <label className="form-label">Responsable de la Venta</label>
                <WjgSelect
                  value={creadoPor}
                  onChange={setCreadoPor}
                  options={[
                    { value: '', label: '⚠️ Sin asignar (Histórico)' },
                    ...getAssignableOwners().map(o => ({ value: o.name, label: `👤 ${o.name}` }))
                  ]}
                />
              </div>
            </div>

            {saldoPendiente > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
                <WjgSwitch
                  checked={esFiado}
                  onChange={setEsFiado}
                  label="Venta Fiada / a Crédito"
                  description="Identifica este saldo como Fiado / Crédito con fecha pactada de pago en POS y Cartera."
                />
                <WjgTextInput
                  label={esFiado ? 'Fecha Pactada de Pago (Fiado / Crédito) *' : 'Fecha Prometida de Pago (Saldo Pendiente)'}
                  type="date"
                  value={fechaPrometida}
                  onChange={setFechaPrometida}
                  required={esFiado}
                />
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {[3, 5, 7, 15].map(dias => (
                    <WjgButton
                      key={dias}
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setDiasFechaPrometida(dias)}
                    >
                      +{dias} días
                    </WjgButton>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* SECCIÓN 5: RESUMEN AUTOMÁTICO DE OTs Y NOTAS */}
          <div
            style={{
              padding: '12px',
              borderRadius: '10px',
              background: itemsSummary.requiereOT ? 'rgba(56, 189, 248, 0.05)' : 'rgba(15, 23, 42, 0.45)',
              border: itemsSummary.requiereOT ? '1px solid rgba(56, 189, 248, 0.25)' : '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              minWidth: 0
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: itemsSummary.requiereOT ? '#38bdf8' : '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Wrench size={14} />
                {itemsSummary.requiereOT
                  ? `TALLER: ${itemsSummary.cantidadPendienteTotal} UND. EN PRODUCCIÓN`
                  : 'ENTREGA COMPLETA (SIN PENDIENTES EN TALLER)'}
              </span>
              {(venta.ot_numeros?.length ? venta.ot_numeros : venta.ot_numero ? [venta.ot_numero] : []).map(otNum => (
                <WjgBadge key={otNum} variant="cyan" icon={<Wrench size={11} />}>
                  {otNum}
                </WjgBadge>
              ))}
            </div>

            <WjgTextArea
              label="Notas Generales de la Venta"
              value={notas}
              onChange={setNotas}
              rows={2}
              placeholder="Ej: Cliente de confianza, entrega parcial a crédito..."
            />
          </div>
        </form>
      </WjgModal>

      {/* PICKER DE TARIFARIO DESDE EDICIÓN POS */}
      <TarifarioPickerModal
        isOpen={showTarifarioPicker}
        onClose={() => setShowTarifarioPicker(false)}
        tarifas={tarifasTamanos}
        categorias={tarifarioCategorias}
        insumos={insumos}
        config={config}
        initialTematica={tematicaOcasion}
        onSelectTarifa={handleAplicarTarifa}
      />

      {/* CONFIRMACIÓN DE ELIMINACIÓN */}
      <WjgConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          if (onEliminarVenta) {
            onEliminarVenta(venta.id);
            setConfirmDeleteOpen(false);
            onClose();
          }
        }}
        title={`Eliminar Venta ${venta.numero_venta}`}
        message="Esta acción eliminará la venta POS de la base local, Supabase y repondrá el stock si aplica. No se puede deshacer."
        confirmText="Sí, eliminar venta"
        variant="danger"
      />
    </>
  );
};
