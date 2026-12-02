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
  EstadoDisenoPOS,
  EstadoPagoExpress,
  ModoDescuentoStockPOS,
  VentaExpress
} from '../../types/pos';
import {
  TEMATICAS_SUGERIDAS,
  TarifaSelectionPayload,
  TarifarioPickerModal
} from '../../features/tarifario';
import { LEYENDA_IVA_CERO } from '../../features/cotizador/utils/pricingCalculator';
import { calcularAlertaCobro } from '../../services/posService';
import { resolveModoDescuentoStockPOS, ventaTieneStockDescontado } from '../../services/inventoryDeductionHelper';
import { normalizarCorreo, normalizarNitCc } from '../../utils/customerClassification';
import { ImageUploadField } from '../common/ImageUploadField';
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
  // Todos los hooks SIEMPRE arriba (cumplimiento estricto de Rules of Hooks)
  const [nombreProducto, setNombreProducto] = useState('');
  const [tematicaOcasion, setTematicaOcasion] = useState('');
  const [tarifaId, setTarifaId] = useState<string>('');
  const [fotoUrl, setFotoUrl] = useState('');

  const [clienteId, setClienteId] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteNitCc, setClienteNitCc] = useState('');
  const [clienteCorreo, setClienteCorreo] = useState('');

  const [productoStockId, setProductoStockId] = useState('');
  const [cantidadVendida, setCantidadVendida] = useState<number>(1);
  const [modoDescuentoStock, setModoDescuentoStock] = useState<ModoDescuentoStockPOS>('ninguno');

  const [total, setTotal] = useState<number>(0);
  const [abono, setAbono] = useState<number>(0);
  const [ivaPorcentaje, setIvaPorcentaje] = useState<number>(0);
  const [fechaVenta, setFechaVenta] = useState(new Date().toISOString().slice(0, 10));
  const [fechaPrometida, setFechaPrometida] = useState('');
  const [metodoPago, setMetodoPago] = useState('Bre-B');
  const [notas, setNotas] = useState('');

  const [requiereOT, setRequiereOT] = useState(false);
  const [estadoDiseno, setEstadoDiseno] = useState<EstadoDisenoPOS>('ya_realizado');
  const [enlaceDiseno, setEnlaceDiseno] = useState('');
  const [notasDiseno, setNotasDiseno] = useState('');

  const [showTarifarioPicker, setShowTarifarioPicker] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!venta) return;
    setNombreProducto(venta.nombre_producto || '');
    setTematicaOcasion(venta.tematica_ocasion || '');
    setTarifaId(venta.tarifa_id || '');
    setFotoUrl(venta.foto_url || '');

    setClienteId(venta.cliente_id || '');
    setClienteNombre(venta.cliente_nombre || '');
    setClienteTelefono(venta.cliente_telefono || '');
    setClienteNitCc(venta.cliente_nit_cc || '');
    setClienteCorreo(venta.cliente_correo || '');

    setProductoStockId(venta.producto_stock_id || '');
    setCantidadVendida(Math.max(1, Number(venta.cantidad_vendida) || 1));
    setModoDescuentoStock(resolveModoDescuentoStockPOS(venta));

    setTotal(Number(venta.total) || 0);
    setAbono(Number(venta.abono) || 0);
    setIvaPorcentaje(Number(venta.iva_porcentaje) || 0);
    setFechaVenta(venta.fecha_venta || new Date().toISOString().slice(0, 10));
    setFechaPrometida(venta.fecha_prometida_pago || '');
    setMetodoPago(venta.metodo_pago || 'Bre-B');
    setNotas(venta.notas || '');

    setRequiereOT(Boolean(venta.requiere_ot));
    setEstadoDiseno(venta.estado_diseno || 'ya_realizado');
    setEnlaceDiseno(venta.enlace_diseno || '');
    setNotasDiseno(venta.notas_diseno || '');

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

  const stockOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Personalizado / Sin vínculo a vitrina', subtitle: 'No afecta productos_stock' }];
    productosStock.forEach(p => {
      opts.push({
        value: p.id,
        label: p.nombre,
        subtitle: `Stock: ${p.stock_actual ?? 0} ud(s) • $${Number(p.precio_unitario || 0).toLocaleString('es-CO')}`
      });
    });
    return opts;
  }, [productosStock]);

  if (!isOpen || !venta) return null;

  const totalNum = Math.max(0, Number(total) || 0);
  const abonoNum = Math.min(totalNum, Math.max(0, Number(abono) || 0));
  const saldoPendiente = Math.max(0, totalNum - abonoNum);
  const subtotalCalc = ivaPorcentaje > 0 ? Math.round(totalNum / (1 + ivaPorcentaje / 100)) : totalNum;
  const ivaMontoCalc = totalNum - subtotalCalc;
  const estadoPagoCalculado: EstadoPagoExpress =
    saldoPendiente <= 0 && totalNum > 0
      ? 'Pagado Total'
      : abonoNum > 0
        ? 'Abono Parcial'
        : 'Pendiente';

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

  const handleSelectStock = (prodId: string) => {
    setProductoStockId(prodId);
    if (!prodId) {
      setModoDescuentoStock('ninguno');
      return;
    }
    const prod = productosStock.find(p => p.id === prodId);
    if (prod) {
      if (!nombreProducto.trim()) setNombreProducto(prod.nombre);
      if (!fotoUrl && prod.imagen_url) setFotoUrl(prod.imagen_url);
      if (modoDescuentoStock === 'ninguno') {
        setModoDescuentoStock(saldoPendiente > 0 ? 'parcial_al_liquidar' : 'inmediato');
      }
    }
  };

  const handleAplicarTarifa = (tarifa: TarifaTamano, extras?: TarifaSelectionPayload) => {
    const nombreBase = extras?.nombreFinal?.trim() || tarifa.nombre || `Producto ${tarifa.altura_cm ?? ''} cm`;
    setNombreProducto(nombreBase);
    setTematicaOcasion(extras?.tematicaOcasion ?? tarifa.tematica_sugerida ?? '');
    setTarifaId(tarifa.id);
    if (!fotoUrl && tarifa.imagen_url) {
      setFotoUrl(tarifa.imagen_url);
    }
    const nuevoTotal = Math.max(0, Number(tarifa.precio_sugerido) || 0) * Math.max(1, cantidadVendida);
    if (nuevoTotal > 0) {
      setTotal(nuevoTotal);
      if (abono > nuevoTotal) setAbono(nuevoTotal);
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
    if (!nombreProducto.trim() || !clienteNombre.trim() || totalNum <= 0) {
      toast.warning('Completa el nombre del artículo, el cliente y un valor total mayor a $0.');
      return;
    }
    if (requiereOT && !estadoDiseno) {
      toast.warning('Selecciona el estado del diseño 3D antes de guardar.');
      return;
    }

    const modoFinal: ModoDescuentoStockPOS = productoStockId ? modoDescuentoStock : 'ninguno';
    const ventaActualizada: VentaExpress = {
      ...venta,
      nombre_producto: nombreProducto.trim(),
      tematica_ocasion: tematicaOcasion.trim() || undefined,
      tarifa_id: tarifaId || undefined,
      foto_url: fotoUrl || undefined,
      cliente_id: clienteId || venta.cliente_id || undefined,
      cliente_nombre: clienteNombre.trim(),
      cliente_telefono: clienteTelefono.trim(),
      cliente_nit_cc: normalizarNitCc(clienteNitCc) || undefined,
      cliente_correo: normalizarCorreo(clienteCorreo) || undefined,
      producto_stock_id: productoStockId || undefined,
      cantidad_vendida: Math.max(1, Number(cantidadVendida) || 1),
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
      notas: notas.trim(),
      requiere_ot: requiereOT,
      estado_diseno: requiereOT ? estadoDiseno : undefined,
      enlace_diseno: requiereOT && enlaceDiseno.trim() ? enlaceDiseno.trim() : undefined,
      notas_diseno: requiereOT && notasDiseno.trim() ? notasDiseno.trim() : undefined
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
          {/* SECCIÓN 1: PRODUCTO, FOTO Y TARIFARIO */}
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
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Tag size={14} />
                ARTÍCULO, FOTO Y TEMÁTICA
              </span>
              {tarifasTamanos.length > 0 && (
                <WjgButton
                  type="button"
                  variant="cyan"
                  size="sm"
                  leftIcon={<Sparkles size={13} />}
                  onClick={() => setShowTarifarioPicker(true)}
                >
                  Cambiar desde Tarifario
                </WjgButton>
              )}
            </div>

            <ImageUploadField
              label="Fotografía del Producto / Kit"
              helperText="Se incluirá en el comprobante PDF y WhatsApp."
              value={fotoUrl}
              onChange={setFotoUrl}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
              <div style={{ minWidth: 0 }}>
                <WjgTextInput
                  label="Nombre de la Figura / Kit *"
                  value={nombreProducto}
                  onChange={setNombreProducto}
                  placeholder="Ej: Kit de Pintura 5 cm — Navidad"
                  required
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <WjgNumberInput
                  label="Cantidad Vendida"
                  value={cantidadVendida}
                  onChange={(v) => setCantidadVendida(Math.max(1, Math.round(v || 1)))}
                  min={1}
                  step="1"
                  unit="und"
                  required
                />
              </div>
            </div>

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

          {/* SECCIÓN 2: STOCK FÍSICO Y ENTREGA A CRÉDITO */}
          {productosStock.length > 0 && (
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
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Boxes size={14} />
                  INVENTARIO DE VITRINA Y CRÉDITO
                </span>
                {productoStockId && (
                  <WjgBadge variant={stockYaDescontado ? 'success' : modoDescuentoStock === 'parcial_al_liquidar' ? 'warning' : 'neutral'}>
                    {stockYaDescontado
                      ? 'Stock descontado en bodega'
                      : modoDescuentoStock === 'parcial_al_liquidar'
                        ? 'En crédito — descuenta al liquidar 100%'
                        : 'No descuenta vitrina'}
                  </WjgBadge>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                <div style={{ minWidth: 0 }}>
                  <label className="form-label">Producto en Vitrina (opcional)</label>
                  <WjgSelect
                    value={productoStockId}
                    onChange={handleSelectStock}
                    options={stockOptions}
                    searchPlaceholder="Buscar en stock físico..."
                  />
                </div>
                {productoStockId && (
                  <div style={{ minWidth: 0 }}>
                    <label className="form-label">Modalidad de Descuento de Stock</label>
                    <WjgSelect
                      value={modoDescuentoStock}
                      onChange={(val) => setModoDescuentoStock(val as ModoDescuentoStockPOS)}
                      options={[
                        { value: 'ninguno', label: 'Sin descuento automático', subtitle: 'Solo registro contable POS' },
                        { value: 'inmediato', label: 'Descontar ahora (Inmediato)', subtitle: 'Resta de productos_stock al guardar' },
                        { value: 'parcial_al_liquidar', label: 'Crédito / Al liquidar 100%', subtitle: 'Descuenta stock cuando saldo llegue a $0' }
                      ]}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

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
                <div style={{ marginLeft: 'auto', fontSize: '0.76rem', color: '#cbd5e1' }}>
                  Sub: <strong>${subtotalCalc.toLocaleString('es-CO')}</strong>
                  {ivaMontoCalc > 0 && <> • IVA: <strong>${ivaMontoCalc.toLocaleString('es-CO')}</strong></>} •{' '}
                  Saldo:{' '}
                  <strong style={{ color: saldoPendiente > 0 ? '#fbbf24' : '#34d399' }}>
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
            </div>

            {saldoPendiente > 0 && (
              <div style={{ minWidth: 0 }}>
                <WjgTextInput
                  label="Fecha Prometida de Pago (Saldo Pendiente)"
                  type="date"
                  value={fechaPrometida}
                  onChange={setFechaPrometida}
                />
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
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

          {/* SECCIÓN 5: ORDEN DE TRABAJO Y DISEÑO */}
          <div
            style={{
              padding: '12px',
              borderRadius: '10px',
              background: requiereOT ? 'rgba(56, 189, 248, 0.05)' : 'rgba(15, 23, 42, 0.45)',
              border: requiereOT ? '1px solid rgba(56, 189, 248, 0.25)' : '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              minWidth: 0
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <WjgSwitch
                checked={requiereOT}
                onChange={setRequiereOT}
                label="Vincular con Orden de Trabajo (Taller)"
                description="Actívalo si esta venta requiere fabricación o diseño 3D."
              />
              {venta.ot_numero && (
                <WjgBadge variant="cyan" icon={<Wrench size={11} />}>
                  {venta.ot_numero}
                </WjgBadge>
              )}
            </div>

            {requiereOT && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                  <div style={{ minWidth: 0 }}>
                    <label className="form-label">Estado del Diseño 3D</label>
                    <WjgSelect
                      value={estadoDiseno}
                      onChange={(val) => setEstadoDiseno(val as EstadoDisenoPOS)}
                      options={[
                        { value: 'ya_realizado', label: 'Diseño Listo / En Catálogo', subtitle: 'Pasa directo a cola de impresión' },
                        { value: 'requiere_nuevo', label: 'Requiere Diseño / Modelado (Germán)', subtitle: 'Pasa a etapa de diseño 3D' }
                      ]}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <WjgTextInput
                      label="Enlace de Archivo / Referencia"
                      value={enlaceDiseno}
                      onChange={setEnlaceDiseno}
                      placeholder="https://drive.google.com/..."
                    />
                  </div>
                </div>
                <WjgTextArea
                  label="Observaciones Técnicas / Acabado"
                  value={notasDiseno}
                  onChange={setNotasDiseno}
                  rows={2}
                  placeholder="Indicaciones de escala, colores, caja o pintura..."
                />
              </div>
            )}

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
