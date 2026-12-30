import React from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { calcularAjusteStockEdicionPOS, debeDescontarStockDefinitivo, evaluarPoliticaCancelacionOT, resolveModoDescuentoStockPOS, ventaTieneStockDescontado } from '../../services/inventoryDeductionHelper';
import { resolveDefaultPosStockMode } from '../../services/operationalRulesService';
import { normalizeVentaItems, summarizeVentaItems, resolveEstadoPagoPOS, calcularStockEsperadoPorProductoPOS, calcularAjustesStockMultiItemPOS, distribuirPagoEntreItemsOT, markVentaFullyDelivered } from '../../utils/posItemsHelper';
import { otMatchesVenta } from '../../components/cuentasCobro/cuentasCobroUtils';
import { DEFAULT_WORKSHOP_OPERATOR, normalizeOwnerName, resolveOwnerId } from '../../utils/salesOwnership';
import { isVentaExpressClosed } from '../../utils/orderClosureHelper';
import type { CancelacionPOSOptions } from '../../types/pos';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { Cliente, ConfiguracionTaller, OrdenTrabajo, CuentaCobro, EstadoPago, ProductoStock, VentaExpress } from '../../types';

export interface UsePosHandlersParams {
  activeOperator: string;
  currentUser: { id: string; nombre: string; rol: string };
  usuariosTaller: UsuarioTaller[];
  clientes: Cliente[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  productosStock: ProductoStock[];
  config: ConfiguracionTaller;
  setVentasExpress: React.Dispatch<React.SetStateAction<VentaExpress[]>>;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setCuentas: React.Dispatch<React.SetStateAction<CuentaCobro[]>>;
  setProductosStock: React.Dispatch<React.SetStateAction<ProductoStock[]>>;
  setSavingCloudLabel: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingOutboxCount: React.Dispatch<React.SetStateAction<number>>;
  markLocalMutation: (entity?: string) => void;
  handleAddCliente: (nuevo: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente;
  revertirMaterialesDeOTs: (otsTarget: OrdenTrabajo[]) => void;
  descontarMaterialesDeOTs: (otsTarget: OrdenTrabajo[]) => void;
  runAlertAutoCloseReconciliation: (overrides?: {
    ventasExpress?: VentaExpress[];
    ordenes?: OrdenTrabajo[];
    productosStock?: ProductoStock[];
  }) => Promise<void>;
}

export function usePosHandlers({
  activeOperator,
  currentUser,
  usuariosTaller,
  clientes,
  ventasExpress,
  ordenes,
  cuentas,
  productosStock,
  config,
  setVentasExpress,
  setOrdenes,
  setCuentas,
  setProductosStock,
  setSavingCloudLabel,
  setPendingOutboxCount,
  markLocalMutation,
  handleAddCliente,
  revertirMaterialesDeOTs,
  descontarMaterialesDeOTs,
  runAlertAutoCloseReconciliation
}: UsePosHandlersParams) {
  const handleGuardarVentaExpress = async (nuevaVenta: VentaExpress) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const creadorCanonico = normalizeOwnerName(nuevaVenta.creado_por) || normalizeOwnerName(activeOperator) || '';
    const creadorId = nuevaVenta.creado_por_id || resolveOwnerId(creadorCanonico, usuariosTaller) || currentUser?.id;
    const itemsNorm = normalizeVentaItems(nuevaVenta);
    const summary = summarizeVentaItems(itemsNorm);
    const totalNum = Math.max(0, Number(nuevaVenta.total) || summary.totalBruto);
    const abonoNum = Math.max(0, Number(nuevaVenta.abono) || 0);
    const saldoCalc = Math.max(0, totalNum - abonoNum);
    const esFiadoFinal = Boolean(nuevaVenta.es_fiado || nuevaVenta.estado_pago === 'Fiado / Crédito') && saldoCalc > 0;
    const estadoPagoFinal = resolveEstadoPagoPOS({ total: totalNum, abono: abonoNum, esFiado: esFiadoFinal });

    const modoStock = resolveModoDescuentoStockPOS(nuevaVenta);
    const debeDescontarAhora = debeDescontarStockDefinitivo({
      ...nuevaVenta,
      total: totalNum,
      abono: abonoNum,
      saldo_pendiente: saldoCalc,
      estado_pago: estadoPagoFinal,
      modo_descuento_stock: modoStock
    });
    const primerItemOT = itemsNorm.find(it => it.requiere_ot);

    let ventaFinal: VentaExpress = {
      ...nuevaVenta,
      foto_url: summary.primeraFoto || nuevaVenta.foto_url,
      nombre_producto: summary.nombreResumen || nuevaVenta.nombre_producto,
      items: itemsNorm,
      estado_entrega: summary.estadoEntregaGlobal,
      cantidad_entregada_total: summary.cantidadEntregadaTotal,
      cantidad_pendiente_total: summary.cantidadPendienteTotal,
      cantidad_vendida: summary.cantidadTotal,
      total: totalNum,
      abono: abonoNum,
      saldo_pendiente: saldoCalc,
      estado_pago: estadoPagoFinal,
      es_fiado: esFiadoFinal,
      requiere_ot: summary.requiereOT,
      estado_diseno: primerItemOT?.estado_diseno || nuevaVenta.estado_diseno,
      enlace_diseno: primerItemOT?.enlace_diseno || nuevaVenta.enlace_diseno,
      notas_diseno: primerItemOT?.notas_diseno || nuevaVenta.notas_diseno,
      creado_por: creadorCanonico,
      creado_por_id: creadorId,
      ultima_actividad_at: nowIso,
      modo_descuento_stock: modoStock,
      descontar_stock: modoStock !== 'ninguno' || itemsNorm.some(it => Boolean(it.producto_stock_id)),
      stock_descontado_definitivo: debeDescontarAhora || itemsNorm.some(it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0),
      estado_revision: nuevaVenta.estado_revision || 'pendiente'
    };

    // Conciliación y descuento definitivo de stock físico exacto (soporta entrega parcial y multi-producto)
    const ajustesStock = modoStock === 'parcial_al_liquidar' && saldoCalc > 0
      ? []
      : calcularAjustesStockMultiItemPOS(undefined, ventaFinal);
    if (ajustesStock.length > 0) {
      const ajustesMap = new Map<string, number>();
      ajustesStock.forEach(aj => {
        ajustesMap.set(aj.productoId, (ajustesMap.get(aj.productoId) || 0) + aj.deltaStock);
      });
      const updatedStock = productosStock.map(p => {
        const delta = ajustesMap.get(p.id);
        if (!delta) return p;
        return { ...p, stock_actual: Math.max(0, (p.stock_actual || 0) + delta), fecha_actualizacion: nowIso };
      });
      setProductosStock(updatedStock);
      StorageService.saveProductosStock(updatedStock);
      ajustesMap.forEach((_, prodId) => {
        const prodAfectado = updatedStock.find(p => p.id === prodId);
        if (prodAfectado) CloudSyncService.saveProductoStock(prodAfectado);
      });
    }

    // Asegurar cliente vinculado sin duplicados antes de generar OTs o guardar venta
    if (ventaFinal.cliente_nombre?.trim()) {
      const cliCanonic = handleAddCliente({
        id: ventaFinal.cliente_id || `cli-${Date.now()}`,
        codigo: clientes.length + 1,
        nombre: ventaFinal.cliente_nombre.trim(),
        telefono: ventaFinal.cliente_telefono?.trim() || '',
        nit_cc: ventaFinal.cliente_nit_cc || '',
        correo: ventaFinal.cliente_correo || ''
      });
      ventaFinal.cliente_id = cliCanonic.id;
      ventaFinal.cliente_nombre = cliCanonic.nombre;
      if (cliCanonic.telefono) ventaFinal.cliente_telefono = cliCanonic.telefono;
      if (cliCanonic.nit_cc) ventaFinal.cliente_nit_cc = cliCanonic.nit_cc;
      if (cliCanonic.correo) ventaFinal.cliente_correo = cliCanonic.correo;
    }

    // Generar 1 OT separada y enlazada por cada producto pendiente de producción
    const itemsPendientesOT = itemsNorm.filter(it => it.requiere_ot && Math.max(0, it.cantidad - it.cantidad_entregada) > 0);
    const nuevasOTsGeneradas: OrdenTrabajo[] = [];
    if (itemsPendientesOT.length > 0) {
      const runningOrders = [...StorageService.getOrdenes()];
      const grupoId = ventaFinal.id;
      const pagoAllocations = distribuirPagoEntreItemsOT(itemsPendientesOT, ventaFinal.total, ventaFinal.abono);

      itemsPendientesOT.forEach((itemPend, idx) => {
        const numOT = StorageService.getNextOTNumber(runningOrders);
        const otId = `ot-pos-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
        const cantFaltante = Math.max(1, itemPend.cantidad - itemPend.cantidad_entregada);
        const pagoAlloc = pagoAllocations[idx] || {
          precioOT: itemPend.subtotal,
          abonoOT: 0,
          saldoOT: itemPend.subtotal,
          estadoPagoOT: 'Pendiente' as const
        };
        const estadoPagoOT: EstadoPago = esFiadoFinal && pagoAlloc.saldoOT > 0
          ? 'Fiado / Crédito'
          : pagoAlloc.estadoPagoOT;

        const nuevaOT: OrdenTrabajo = {
          id: otId,
          numero_ot: numOT,
          cotizacion_id: '',
          cotizacion_numero: ventaFinal.numero_venta,
          pos_venta_id: ventaFinal.id,
          pos_item_id: itemPend.id,
          grupo_vinculado_id: grupoId,
          grupo_vinculado_indice: idx + 1,
          grupo_vinculado_total: itemsPendientesOT.length,
          cliente_id: ventaFinal.cliente_id,
          cliente_nombre: ventaFinal.cliente_nombre,
          cliente_telefono: ventaFinal.cliente_telefono,
          item_nombre: itemPend.nombre_producto,
          cantidad: cantFaltante,
          estado: 'En Cola',
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          vendedor_responsable: creadorCanonico || undefined,
          vendedor_responsable_id: creadorId || undefined,
          ultima_actividad_at: nowIso,
          fecha_creacion: nowIso,
          tiempo_impresion_min: 120,
          tiempo_armado_min: 15,
          tiempo_pintura_min: 30,
          resina_nombre: 'Anycubic Standard Grey',
          maquina_nombre: 'Anycubic MONO 4',
          va_pintado: true,
          tiene_empaque: true,
          detalles_tecnicos: `Venta POS Express ${ventaFinal.numero_venta} (Lote ${idx + 1}/${itemsPendientesOT.length} • Entregado mostrador: ${itemPend.cantidad_entregada}/${itemPend.cantidad})${ventaFinal.notas ? ` | Notas: ${ventaFinal.notas}` : ''}${itemPend.notas_diseno ? ` | Req. Diseño: ${itemPend.notas_diseno}` : ''}`,
          imagen_url: itemPend.foto_url || ventaFinal.foto_url || undefined,
          precio_cobrado: pagoAlloc.precioOT,
          es_proyecto_rapido: true,
          stl_estado: itemPend.estado_diseno === 'requiere_nuevo' ? 'Modelado Pendiente' : 'Diseñado por Germán',
          stl_modelador: 'Germán',
          stl_operador: 'Juan',
          stl_url: itemPend.enlace_diseno || ventaFinal.enlace_diseno || undefined,
          stl_notas: itemPend.notas_diseno || ventaFinal.notas_diseno || undefined,
          estado_pago: estadoPagoOT,
          abono: pagoAlloc.abonoOT,
          saldo_pendiente: pagoAlloc.saldoOT,
          metodo_pago: ventaFinal.metodo_pago,
          referencia_pago: ventaFinal.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url,
          comprobante_pago: ventaFinal.referencia_pago || ventaFinal.comprobante_url
        };

        runningOrders.unshift(nuevaOT);
        nuevasOTsGeneradas.push(nuevaOT);
      });

      ventaFinal = {
        ...ventaFinal,
        ot_ids: nuevasOTsGeneradas.map(o => o.id),
        ot_numeros: nuevasOTsGeneradas.map(o => o.numero_ot),
        ot_id: nuevasOTsGeneradas[0]?.id,
        ot_numero: nuevasOTsGeneradas[0]?.numero_ot,
        items: itemsNorm.map(it => {
          const matchOT = nuevasOTsGeneradas.find(o => o.pos_item_id === it.id);
          return matchOT ? { ...it, ot_id: matchOT.id, ot_numero: matchOT.numero_ot } : it;
        })
      };

      const updatedOTs = [...nuevasOTsGeneradas, ...ordenes];
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);
      nuevasOTsGeneradas.forEach(otGen => StorageService.markEntityMutated('orden', otGen.numero_ot, otGen));
    }

    const updated = [ventaFinal, ...ventasExpress];
    setVentasExpress(updated);
    StorageService.saveVentasExpress(updated);
    StorageService.markEntityMutated('venta', ventaFinal.id, ventaFinal);

    // Secuencia síncrona estricta en nube: OTs -> Ledger -> Venta Express (evita race condition Realtime)
    setSavingCloudLabel(`Guardando ${ventaFinal.numero_venta}...`);
    try {
      let otFailed = false;
      for (const otGen of nuevasOTsGeneradas) {
        const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otGen);
        if (!otRes.success) otFailed = true;
      }

      let ledgerRes: { success: boolean; error?: string; isBusinessError?: boolean } = { success: true };
      if (Number(ventaFinal.abono) > 0) {
        ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          pos_venta_id: ventaFinal.id,
          numero_venta: ventaFinal.numero_venta,
          orden_trabajo_id: ventaFinal.ot_id || ventaFinal.ot_numero || undefined,
          numero_ot: ventaFinal.ot_numero,
          nuevoAbonoTotal: Number(ventaFinal.abono),
          metodo_pago: ventaFinal.metodo_pago || 'Bre-B',
          referencia_pago: ventaFinal.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url || null,
          cliente_id: ventaFinal.cliente_id,
          cliente_nombre: ventaFinal.cliente_nombre,
          origen_modulo: 'pos',
          nota: `Abono inicial de $${Number(ventaFinal.abono).toLocaleString('es-CO')} en Venta ${ventaFinal.numero_venta} (${ventaFinal.nombre_producto})`
        });
      }

      const res = await CloudSyncService.saveVentaExpress(ventaFinal);
      markLocalMutation('venta_express');
      if (ledgerRes.isBusinessError) {
        toast.error(`⛔ Regla contable en ${ventaFinal.numero_venta}: ${ledgerRes.error}`);
      } else if (!res?.success || !ledgerRes.success || otFailed) {
        const detalleErr = (!res?.success && res?.error) || ledgerRes.error || 'Cola pendiente en este dispositivo';
        toast.warning(`Venta ${ventaFinal.numero_venta} guardada localmente. Pendiente en nube (usa "Reintentar"): ${detalleErr}`);
      } else {
        StorageService.clearEntityMutation('venta', ventaFinal.id);
        StorageService.clearEntityMutation('venta', ventaFinal.numero_venta);
        toast.success(`Venta ${ventaFinal.numero_venta} registrada y sincronizada en la nube.`);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  const handleMarcarPOSEntregada = async (venta: VentaExpress) => {
    markLocalMutation('venta_express');
    const nowIso = new Date().toISOString();
    const defaultPosMode = resolveDefaultPosStockMode(config);
    const modoBaseActivo = defaultPosMode === 'ninguno' ? 'inmediato' : defaultPosMode;
    const ventaMarcada = markVentaFullyDelivered(venta, modoBaseActivo);
    const modoStockRaw = resolveModoDescuentoStockPOS(ventaMarcada);
    const tieneStockItems =
      (ventaMarcada.items || []).some(it => Boolean(it.producto_stock_id)) ||
      Boolean(ventaMarcada.producto_stock_id);
    const modoStock =
      tieneStockItems && modoStockRaw === 'ninguno' ? modoBaseActivo : modoStockRaw;
    let ventaEntregada: VentaExpress = {
      ...ventaMarcada,
      modo_descuento_stock: modoStock,
      descontar_stock: modoStock !== 'ninguno' || tieneStockItems,
    };
    const stockDescontadoAhora = debeDescontarStockDefinitivo({ ...ventaEntregada, modo_descuento_stock: modoStock });
    ventaEntregada = {
      ...ventaEntregada,
      stock_descontado_definitivo:
        Boolean(venta.stock_descontado_definitivo) ||
        stockDescontadoAhora ||
        (ventaEntregada.items || []).some(it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0),
    };

    // Ajustar inventario físico (sin doble descuento)
    const ajustesStock = calcularAjusteStockEdicionPOS(venta, ventaEntregada);
    if (ajustesStock.length > 0) {
      const ajMap = new Map<string, number>();
      ajustesStock.forEach(a => ajMap.set(a.productoId, (ajMap.get(a.productoId) || 0) + a.deltaStock));
      const nextStock = productosStock.map(p => {
        const d = ajMap.get(p.id);
        return d ? { ...p, stock_actual: Math.max(0, (p.stock_actual || 0) + d), fecha_actualizacion: nowIso } : p;
      });
      setProductosStock(nextStock);
      StorageService.saveProductosStock(nextStock);
      ajMap.forEach((_, pid) => {
        const prodUpd = nextStock.find(p => p.id === pid);
        if (prodUpd) CloudSyncService.saveProductoStock(prodUpd);
      });
    }

    // Sincronizar OTs vinculadas si están saldadas o fiadas
    let nextOrdenes = ordenes;
    const otsLinked = ordenes.filter(
      o =>
        (o.pos_venta_id && o.pos_venta_id === venta.id) ||
        (Array.isArray(venta.ot_ids) && venta.ot_ids.includes(o.id)) ||
        (venta.ot_id && o.id === venta.ot_id) ||
        (venta.ot_numero && o.numero_ot === venta.ot_numero)
    );
    const puedeCerrarOTs =
      ventaEntregada.saldo_pendiente <= 0 ||
      Boolean(ventaEntregada.es_fiado) ||
      ventaEntregada.estado_pago === 'Fiado / Crédito';

    if (otsLinked.length > 0 && puedeCerrarOTs) {
      const otsToSync: OrdenTrabajo[] = [];
      nextOrdenes = ordenes.map(o => {
        if (otsLinked.some(l => l.id === o.id) && o.estado !== 'Entregado') {
          const updOt: OrdenTrabajo = {
            ...o,
            estado: 'Entregado',
            fecha_finalizacion: nowIso,
            ultima_actividad_at: nowIso,
          };
          otsToSync.push(updOt);
          return updOt;
        }
        return o;
      });
      if (otsToSync.length > 0) {
        setOrdenes(nextOrdenes);
        StorageService.saveOrdenes(nextOrdenes);
        otsToSync.forEach(otItem => {
          StorageService.markEntityMutated('orden', otItem.numero_ot, otItem);
          void CloudSyncService.saveOrdenTrabajoDetailed(otItem);
        });
      }
    }

    const updatedVentas = ventasExpress.map(v => (v.id === ventaEntregada.id ? ventaEntregada : v));
    setVentasExpress(updatedVentas);
    StorageService.saveVentasExpress(updatedVentas);
    StorageService.markEntityMutated('venta', ventaEntregada.id, ventaEntregada);

    setSavingCloudLabel(`Marcando ${ventaEntregada.numero_venta} como entregada...`);
    try {
      const res = await CloudSyncService.saveVentaExpress(ventaEntregada);
      markLocalMutation('venta_express');
      if (res?.success) {
        StorageService.clearEntityMutation('venta', ventaEntregada.id);
        StorageService.clearEntityMutation('venta', ventaEntregada.numero_venta);
      }
      if (isVentaExpressClosed(ventaEntregada, nextOrdenes)) {
        toast.success(`📦 ${ventaEntregada.numero_venta} entregada y pagada al 100% — movida a Entregados y Cancelados.`);
      } else if ((ventaEntregada.saldo_pendiente || 0) > 0) {
        toast.info(`📦 ${ventaEntregada.numero_venta} marcada como entregada (permanece activa en POS por saldo pendiente de $${Number(ventaEntregada.saldo_pendiente).toLocaleString('es-CO')} COP).`);
      } else {
        const otsAbiertas = nextOrdenes
          .filter(o => otMatchesVenta(o, ventaEntregada) && o.estado !== 'Entregado')
          .map(o => `${o.numero_ot} (${o.estado})`);
        toast.info(
          otsAbiertas.length > 0
            ? `📦 ${ventaEntregada.numero_venta} ya está pagada al 100%, pero permanece activa por OT(s) pendiente(s) en Taller: ${otsAbiertas.join(', ')}.`
            : `📦 ${ventaEntregada.numero_venta} marcada como entregada.`
        );
      }
      runAlertAutoCloseReconciliation({ ventasExpress: updatedVentas, ordenes: nextOrdenes });
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
  };

  const handleEliminarVentaExpress = (ventaId: string, opciones?: CancelacionPOSOptions) => {
    markLocalMutation();
    const ventaAEliminar = ventasExpress.find(v => v.id === ventaId);
    const opts: CancelacionPOSOptions = opciones || {
      modo: 'eliminar',
      devolverStock: true,
      cancelarOTs: true,
      devolverMaterialesOT: false,
      tratamientoAbono: (ventaAEliminar?.abono || 0) > 0 ? 'retener_abono' : 'purgar_prueba',
      motivo: 'Cancelación / eliminación desde POS'
    };
    const modoCancel = opts.modo || 'eliminar';

    // 1. Reponer stock físico entregado si aplica (soporta multi-producto y entrega parcial)
    if (opts.devolverStock && ventaAEliminar) {
      const restitucionMap = calcularStockEsperadoPorProductoPOS(ventaAEliminar);
      if (restitucionMap.size === 0 && ventaTieneStockDescontado(ventaAEliminar) && ventaAEliminar.producto_stock_id) {
        restitucionMap.set(ventaAEliminar.producto_stock_id, ventaAEliminar.cantidad_vendida || 1);
      }
      if (restitucionMap.size > 0) {
        const nowIso = new Date().toISOString();
        const updatedStock = productosStock.map(p => {
          const cantDevuelta = restitucionMap.get(p.id);
          if (!cantDevuelta) return p;
          return { ...p, stock_actual: (p.stock_actual || 0) + cantDevuelta, fecha_actualizacion: nowIso };
        });
        setProductosStock(updatedStock);
        StorageService.saveProductosStock(updatedStock);
        restitucionMap.forEach((_, prodId) => {
          const prodAfectado = updatedStock.find(p => p.id === prodId);
          if (prodAfectado) CloudSyncService.saveProductoStock(prodAfectado);
        });
      }
    }

    // 2. Identificar y cancelar todas las OTs hermanas vinculadas a este POS
    const otsVinculadas = ordenes.filter(o =>
      o.pos_venta_id === ventaId ||
      (ventaAEliminar?.ot_ids && ventaAEliminar.ot_ids.includes(o.id)) ||
      (ventaAEliminar?.ot_id && o.id === ventaAEliminar.ot_id) ||
      (ventaAEliminar?.ot_numero && o.numero_ot === ventaAEliminar.ot_numero)
    );
    const otIds = otsVinculadas.map(o => o.id);
    const otNumeros = otsVinculadas.map(o => o.numero_ot);

    if (opts.cancelarOTs && otsVinculadas.length > 0) {
      if (opts.tratamientoAbono !== 'purgar_prueba') {
        const consumosLocales = StorageService.getConsumosReales();
        const otsEnProdSinDescuento = otsVinculadas.filter(ot => {
          const tieneConsumoDesc = consumosLocales.some(
            c => c.orden_trabajo_id === ot.id && c.descontado_de_inventario
          );
          return evaluarPoliticaCancelacionOT(ot, tieneConsumoDesc).debeDescontarAlCancelar;
        });
        if (otsEnProdSinDescuento.length > 0) {
          descontarMaterialesDeOTs(otsEnProdSinDescuento);
        }
      }
      if (opts.devolverMaterialesOT) {
        revertirMaterialesDeOTs(otsVinculadas);
      }
      const otIdSet = new Set(otIds);
      const updatedOTs = ordenes.filter(o => !otIdSet.has(o.id));
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);

      const updatedCCs = cuentas.filter(c =>
        !otIdSet.has(c.id) &&
        !otNumeros.some(num => c.numero_cc === `CC-${num.replace(/^OT-/, '')}`)
      );
      if (updatedCCs.length !== cuentas.length) {
        setCuentas(updatedCCs);
        StorageService.saveCuentas(updatedCCs);
      }
    }

    // 3. Registrar devolución en egresos si el usuario eligió devolver abono al cliente
    const montoAbonado = Number(ventaAEliminar?.abono || 0);
    if (opts.tratamientoAbono === 'devolver_abono' && montoAbonado > 0 && ventaAEliminar) {
      void CloudSyncService.saveEgreso({
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `egr_dev_pos_${Date.now()}`,
        fecha: new Date().toISOString().slice(0, 10),
        categoria: 'DEVOLUCION_CLIENTE',
        concepto: `Devolución abono por cancelación ${ventaAEliminar.numero_venta} (${ventaAEliminar.cliente_nombre})`,
        monto: Math.round(montoAbonado),
        metodo_pago: ventaAEliminar.metodo_pago || 'Efectivo',
        proveedor_o_beneficiario: ventaAEliminar.cliente_nombre,
        registrado_por: activeOperator,
        notas: opts.motivo || `Cancelación POS ${ventaAEliminar.numero_venta}`
      });
    }

    if (modoCancel === 'archivar' && ventaAEliminar) {
      const nowIso = new Date().toISOString();
      const abonoArchivado = opts.tratamientoAbono === 'retener_abono' ? montoAbonado : 0;
      const ventaCancelada: VentaExpress = {
        ...ventaAEliminar,
        estado_pago: 'Cancelada',
        abono: abonoArchivado,
        saldo_pendiente: 0,
        es_fiado: false,
        fecha_prometida_pago: undefined,
        requiere_ot: false,
        cancelada_motivo: opts.motivo,
        cancelada_at: nowIso,
        cancelada_por: activeOperator,
        tratamiento_abono_cancelacion: opts.tratamientoAbono,
        ultima_actividad_at: nowIso
      };

      const updated = ventasExpress.map(v => (v.id === ventaId ? ventaCancelada : v));
      setVentasExpress(updated);
      StorageService.saveVentasExpress(updated);
      StorageService.markEntityMutated('venta', ventaCancelada.id, ventaCancelada);
      runAlertAutoCloseReconciliation({ ventasExpress: updated });

      void (async () => {
        await CloudSyncService.reconciliarCancelacionVentaPOS({
          id: ventaId,
          numero_venta: ventaCancelada.numero_venta,
          ot_id: ventaCancelada.ot_id,
          ot_numero: ventaCancelada.ot_numero,
          cancelarOTs: opts.cancelarOTs,
          tratamientoAbono: opts.tratamientoAbono,
          otIds,
          otNumeros
        });
        const saveRes = await CloudSyncService.saveVentaExpress(ventaCancelada);
        if (saveRes?.success) {
          StorageService.clearEntityMutation('venta', ventaCancelada.id);
          StorageService.clearEntityMutation('venta', ventaCancelada.numero_venta);
          toast.success(`🚫 Venta ${ventaCancelada.numero_venta} cancelada y archivada en Entregados y Cancelados.`);
        } else {
          toast.warning(`Venta ${ventaCancelada.numero_venta} archivada localmente. Pendiente en nube.`);
        }
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      })();
      return;
    }

    // 4. Modo Eliminar Definitivamente: remover de lista local y purgar en Supabase
    const updated = ventasExpress.filter(v => v.id !== ventaId);
    setVentasExpress(updated);
    StorageService.saveVentasExpress(updated);

    CloudSyncService.deleteVentaExpress(
      ventaId,
      ventaAEliminar?.numero_venta,
      ventaAEliminar?.ot_id,
      ventaAEliminar?.ot_numero,
      {
        cancelarOTs: opts.cancelarOTs,
        tratamientoAbono: opts.tratamientoAbono,
        otIds,
        otNumeros
      }
    ).then(res => {
      if (res && !res.success && res.error) {
        toast.warning(`Venta eliminada localmente. Pendiente en nube: ${res.error}`);
      } else {
        toast.success(`Venta ${ventaAEliminar?.numero_venta || ''} eliminada definitivamente.`);
      }
      window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
    });
  };

  const handleReasignarResponsablePOS = async (ventaId: string, nuevoResponsable: string | null) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const ownerCanonico = normalizeOwnerName(nuevoResponsable) || '';
    const ownerId = resolveOwnerId(ownerCanonico, usuariosTaller);
    let ventaActualizada: VentaExpress | undefined;

    const updatedVentas = ventasExpress.map(v => {
      if (v.id === ventaId) {
        ventaActualizada = {
          ...v,
          creado_por: ownerCanonico,
          creado_por_id: ownerId,
          ultima_actividad_at: nowIso
        };
        return ventaActualizada;
      }
      return v;
    });
    setVentasExpress(updatedVentas);
    StorageService.saveVentasExpress(updatedVentas);

    if (ventaActualizada) {
      StorageService.markEntityMutated('venta', ventaActualizada.id, ventaActualizada);
      const otsAfectadas: OrdenTrabajo[] = [];
      const updatedOTs = ordenes.map(o => {
        if (
          o.pos_venta_id === ventaActualizada!.id ||
          (ventaActualizada!.ot_id && o.id === ventaActualizada!.ot_id) ||
          (ventaActualizada!.ot_numero && o.numero_ot === ventaActualizada!.ot_numero)
        ) {
          const otUpd: OrdenTrabajo = {
            ...o,
            vendedor_responsable: ownerCanonico || undefined,
            vendedor_responsable_id: ownerId,
            ultima_actividad_at: nowIso
          };
          otsAfectadas.push(otUpd);
          return otUpd;
        }
        return o;
      });
      if (otsAfectadas.length > 0) {
        setOrdenes(updatedOTs);
        StorageService.saveOrdenes(updatedOTs);
        otsAfectadas.forEach(ot => {
          StorageService.markEntityMutated('orden', ot.numero_ot, ot);
          CloudSyncService.saveOrdenTrabajo(ot);
        });
      }

      await CloudSyncService.saveVentaExpress(ventaActualizada);
      markLocalMutation();
      toast.success(
        ownerCanonico
          ? `Venta ${ventaActualizada.numero_venta} asignada a ${ownerCanonico}.`
          : `Venta ${ventaActualizada.numero_venta} marcada como Sin asignar.`
      );
    }
  };

  return {
    handleGuardarVentaExpress,
    handleMarcarPOSEntregada,
    handleEliminarVentaExpress,
    handleReasignarResponsablePOS
  };
}
