import React from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { calcularAjusteStockEdicionPOS, debeDescontarStockDefinitivo, resolveModoDescuentoStockPOS } from '../../services/inventoryDeductionHelper';
import { normalizeVentaItems, summarizeVentaItems, resolveEstadoPagoPOS, distribuirPagoEntreItemsOT } from '../../utils/posItemsHelper';
import { distributeParentPaymentToOTs } from '../../utils/paymentSyncHelper';
import { otMatchesVenta, otMatchesCuenta, ventaMatchesCuenta } from '../../components/cuentasCobro/cuentasCobroUtils';
import { DEFAULT_WORKSHOP_OPERATOR, normalizeOwnerName, resolveOwnerId } from '../../utils/salesOwnership';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { ConfiguracionTaller, OrdenTrabajo, CuentaCobro, EstadoPago, ProductoStock, VentaExpress } from '../../types';

export interface UsePosUpdateHandlerParams {
  activeOperator: string;
  currentUser: { id: string; nombre: string; rol: string };
  usuariosTaller: UsuarioTaller[];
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
  runAlertAutoCloseReconciliation: (overrides?: {
    ventasExpress?: VentaExpress[];
    ordenes?: OrdenTrabajo[];
    productosStock?: ProductoStock[];
  }) => Promise<void>;
}

export function usePosUpdateHandler({
  activeOperator,
  currentUser,
  usuariosTaller,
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
  runAlertAutoCloseReconciliation
}: UsePosUpdateHandlerParams) {
  const handleActualizarVentaExpress = async (
    ventaActualizada: VentaExpress,
    opciones?: { origen?: 'edicion' | 'abono' | 'revision' }
  ) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const origen = opciones?.origen || 'edicion';
    const prevVenta = ventasExpress.find(v => v.id === ventaActualizada.id);
    let ventaFinal: VentaExpress = { ...ventaActualizada };
    const otsParaGuardarEnNube: OrdenTrabajo[] = [];

    // Caso 1: Solo actualización de estado de revisión interna (sin tocar valores financieros ni stock)
    if (origen === 'revision' && prevVenta) {
      ventaFinal = {
        ...prevVenta,
        estado_revision: ventaActualizada.estado_revision || prevVenta.estado_revision || 'pendiente',
        revisado_por: ventaActualizada.revisado_por ?? prevVenta.revisado_por,
        revisado_at: ventaActualizada.revisado_at ?? prevVenta.revisado_at
      };
      const updatedRev = ventasExpress.map(v => (v.id === ventaFinal.id ? ventaFinal : v));
      setVentasExpress(updatedRev);
      StorageService.saveVentasExpress(updatedRev);
      StorageService.markEntityMutated('venta', ventaFinal.id, ventaFinal);
      setSavingCloudLabel(`Guardando revisión ${ventaFinal.numero_venta}...`);
      try {
        const revRes = await CloudSyncService.saveVentaExpress(ventaFinal);
        markLocalMutation('venta_express');
        if (!revRes?.success) {
          toast.warning(`Revisión de ${ventaFinal.numero_venta} guardada localmente; pendiente en nube (usa "Reintentar").`);
        }
      } finally {
        setSavingCloudLabel(null);
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
      }
      return;
    }

    // Caso 2: Abono / corrección de pago -> NO recalcula total, IVA, producto, tarifa ni cantidad
    if (origen === 'abono' && prevVenta) {
      const nuevoAbonoVal = Math.max(0, Number(ventaActualizada.abono) || 0);
      const totalFijo = Number(prevVenta.total) || 0;
      const saldoNuevo = Math.max(0, totalFijo - nuevoAbonoVal);
      const esFiadoFinal = saldoNuevo > 0 && Boolean(ventaActualizada.es_fiado ?? (ventaActualizada.estado_pago === 'Fiado / Crédito' || prevVenta.es_fiado));
      const estadoPagoNuevo = resolveEstadoPagoPOS({
        total: totalFijo,
        abono: nuevoAbonoVal,
        esFiado: esFiadoFinal
      });

      ventaFinal = {
        ...prevVenta,
        abono: nuevoAbonoVal,
        saldo_pendiente: saldoNuevo,
        estado_pago: estadoPagoNuevo,
        es_fiado: esFiadoFinal,
        ultima_actividad_at: nowIso,
        metodo_pago: ventaActualizada.metodo_pago || prevVenta.metodo_pago,
        referencia_pago:
          ventaActualizada.referencia_pago !== undefined
            ? ventaActualizada.referencia_pago
            : prevVenta.referencia_pago,
        comprobante_url:
          ventaActualizada.comprobante_url !== undefined
            ? ventaActualizada.comprobante_url
            : prevVenta.comprobante_url,
        fecha_prometida_pago: saldoNuevo > 0 ? (ventaActualizada.fecha_prometida_pago ?? prevVenta.fecha_prometida_pago) : undefined
      };
    } else {
      // Caso 3: Edición completa -> recalcula ítems, subtotal, IVA, saldo y estado de pago
      const itemsNorm = normalizeVentaItems(ventaFinal);
      const summary = summarizeVentaItems(itemsNorm);
      const totalNum = Math.max(0, Number(ventaFinal.total) || summary.totalBruto);
      const abonoNum = Math.max(0, Number(ventaFinal.abono) || 0);
      const ivaPct = Math.max(0, Number(ventaFinal.iva_porcentaje) || 0);
      const subtotalCalc = ivaPct > 0 ? Math.round(totalNum / (1 + ivaPct / 100)) : totalNum;
      const ivaMontoCalc = totalNum - subtotalCalc;
      const saldoCalc = Math.max(0, totalNum - abonoNum);
      const esFiadoFinal = saldoCalc > 0 && Boolean(ventaFinal.es_fiado || ventaFinal.estado_pago === 'Fiado / Crédito');
      const estadoCalc = resolveEstadoPagoPOS({
        total: totalNum,
        abono: abonoNum,
        esFiado: esFiadoFinal
      });
      const primerItemOT = itemsNorm.find(it => it.requiere_ot);

      ventaFinal = {
        ...ventaFinal,
        foto_url: summary.primeraFoto || ventaFinal.foto_url,
        nombre_producto: summary.nombreResumen || ventaFinal.nombre_producto,
        items: itemsNorm,
        estado_entrega: summary.estadoEntregaGlobal,
        cantidad_entregada_total: summary.cantidadEntregadaTotal,
        cantidad_pendiente_total: summary.cantidadPendienteTotal,
        cantidad_vendida: summary.cantidadTotal,
        requiere_ot: summary.requiereOT,
        estado_diseno: primerItemOT?.estado_diseno || ventaFinal.estado_diseno,
        enlace_diseno: primerItemOT?.enlace_diseno || ventaFinal.enlace_diseno,
        notas_diseno: primerItemOT?.notas_diseno || ventaFinal.notas_diseno,
        creado_por: normalizeOwnerName(ventaFinal.creado_por) ?? (normalizeOwnerName(prevVenta?.creado_por) || ''),
        creado_por_id: ventaFinal.creado_por_id ?? resolveOwnerId(ventaFinal.creado_por, usuariosTaller) ?? prevVenta?.creado_por_id,
        ultima_actividad_at: nowIso,
        total: totalNum,
        abono: abonoNum,
        subtotal: subtotalCalc,
        iva_porcentaje: ivaPct,
        iva_monto: ivaMontoCalc,
        saldo_pendiente: saldoCalc,
        estado_pago: estadoCalc,
        es_fiado: esFiadoFinal
      };
    }

    const modoStock = resolveModoDescuentoStockPOS(ventaFinal);
    const stockDescontadoAhora = debeDescontarStockDefinitivo({ ...ventaFinal, modo_descuento_stock: modoStock });
    ventaFinal = {
      ...ventaFinal,
      modo_descuento_stock: modoStock,
      descontar_stock: modoStock !== 'ninguno' || (ventaFinal.items || []).some(it => Boolean(it.producto_stock_id)),
      stock_descontado_definitivo: stockDescontadoAhora || (ventaFinal.items || []).some(it => Boolean(it.producto_stock_id) && it.cantidad_entregada > 0)
    };

    // Conciliación estricta de productos_stock (soporta inmediato, parcial_al_liquidar, multi-item y edición)
    const ajustesStock = calcularAjusteStockEdicionPOS(prevVenta, ventaFinal);
    if (ajustesStock.length > 0) {
      const ajustesMap = new Map<string, number>();
      ajustesStock.forEach(aj => {
        ajustesMap.set(aj.productoId, (ajustesMap.get(aj.productoId) || 0) + aj.deltaStock);
      });
      const updatedStock = productosStock.map(p => {
        const delta = ajustesMap.get(p.id);
        if (!delta) return p;
        return {
          ...p,
          stock_actual: Math.max(0, (p.stock_actual || 0) + delta),
          fecha_actualizacion: nowIso,
        };
      });
      setProductosStock(updatedStock);
      StorageService.saveProductosStock(updatedStock);
      ajustesMap.forEach((_, prodId) => {
        const prodAfectado = updatedStock.find(p => p.id === prodId);
        if (prodAfectado) CloudSyncService.saveProductoStock(prodAfectado);
      });
    }

    // Sincronizar / generar OTs enlazadas por cada ítem pendiente del POS (incluye armonía de pagos con OTs ya entregadas)
    const itemsFinalNorm = normalizeVentaItems(ventaFinal);
    const itemsPendientes = itemsFinalNorm.filter(it => it.requiere_ot && Math.max(0, it.cantidad - it.cantidad_entregada) > 0);
    const existingSiblingOTs = ordenes.filter(o => otMatchesVenta(o, ventaFinal));

    if (itemsPendientes.length > 0 || existingSiblingOTs.length > 0) {
      const runningOrders = [...StorageService.getOrdenes()];
      const newlyCreatedOTs: OrdenTrabajo[] = [];
      const pagoAllocs = distribuirPagoEntreItemsOT(itemsPendientes, ventaFinal.total, ventaFinal.abono);
      const grupoTotal = Math.max(itemsPendientes.length, existingSiblingOTs.length);
      const itemsUpdated = [...itemsFinalNorm];

      itemsPendientes.forEach((itemPend, idx) => {
        const matchExisting = existingSiblingOTs.find(o =>
          (itemPend.ot_id && o.id === itemPend.ot_id) ||
          (o.pos_item_id && o.pos_item_id === itemPend.id) ||
          (existingSiblingOTs.length === 1 && !o.pos_item_id && itemsPendientes.length === 1)
        );
        if (!matchExisting) {
          const numOT = StorageService.getNextOTNumber(runningOrders);
          const otId = `ot-pos-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
          const cantFaltante = Math.max(1, itemPend.cantidad - itemPend.cantidad_entregada);
          const alloc = pagoAllocs[idx] || { precioOT: itemPend.subtotal, abonoOT: 0, saldoOT: itemPend.subtotal, estadoPagoOT: 'Pendiente' as const };
          const estadoPagoOT: EstadoPago = ventaFinal.es_fiado && alloc.saldoOT > 0 ? 'Fiado / Crédito' : alloc.estadoPagoOT;

          const nuevaOT: OrdenTrabajo = {
            id: otId,
            numero_ot: numOT,
            cotizacion_id: '',
            cotizacion_numero: ventaFinal.numero_venta,
            pos_venta_id: ventaFinal.id,
            pos_item_id: itemPend.id,
            grupo_vinculado_id: ventaFinal.id,
            grupo_vinculado_indice: idx + 1,
            grupo_vinculado_total: grupoTotal,
            cliente_id: ventaFinal.cliente_id,
            cliente_nombre: ventaFinal.cliente_nombre,
            cliente_telefono: ventaFinal.cliente_telefono,
            item_nombre: itemPend.nombre_producto,
            cantidad: cantFaltante,
            estado: 'En Cola',
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: normalizeOwnerName(ventaFinal.creado_por) || undefined,
            vendedor_responsable_id: ventaFinal.creado_por_id || resolveOwnerId(ventaFinal.creado_por, usuariosTaller),
            ultima_actividad_at: nowIso,
            fecha_creacion: nowIso,
            tiempo_impresion_min: 120,
            tiempo_armado_min: 15,
            tiempo_pintura_min: 30,
            resina_nombre: 'Anycubic Standard Grey',
            maquina_nombre: 'Anycubic MONO 4',
            va_pintado: true,
            tiene_empaque: true,
            detalles_tecnicos: `Venta POS Express ${ventaFinal.numero_venta} (Lote ${idx + 1}/${grupoTotal})${ventaFinal.notas ? ` | Notas: ${ventaFinal.notas}` : ''}${itemPend.notas_diseno ? ` | Req. Diseño: ${itemPend.notas_diseno}` : ''}`,
            imagen_url: itemPend.foto_url || ventaFinal.foto_url || undefined,
            precio_cobrado: alloc.precioOT,
            es_proyecto_rapido: true,
            stl_estado: itemPend.estado_diseno === 'requiere_nuevo' ? 'Modelado Pendiente' : 'Diseñado por Germán',
            stl_modelador: 'Germán',
            stl_operador: 'Juan',
            stl_url: itemPend.enlace_diseno || ventaFinal.enlace_diseno || undefined,
            stl_notas: itemPend.notas_diseno || ventaFinal.notas_diseno || undefined,
            estado_pago: estadoPagoOT,
            abono: alloc.abonoOT,
            saldo_pendiente: alloc.saldoOT,
            metodo_pago: ventaFinal.metodo_pago,
            referencia_pago: ventaFinal.referencia_pago,
            comprobante_url: ventaFinal.comprobante_url,
            comprobante_pago: ventaFinal.referencia_pago || ventaFinal.comprobante_url
          };
          runningOrders.unshift(nuevaOT);
          newlyCreatedOTs.push(nuevaOT);
          otsParaGuardarEnNube.push(nuevaOT);
          const itemIdx = itemsUpdated.findIndex(x => x.id === itemPend.id);
          if (itemIdx !== -1) {
            itemsUpdated[itemIdx] = { ...itemsUpdated[itemIdx], ot_id: otId, ot_numero: numOT };
          }
        }
      });

      // Preparar TODAS las OTs del pedido (existentes + nuevas) y distribuir el pago de forma armónica
      const allPosSiblingsBase: OrdenTrabajo[] = [
        ...existingSiblingOTs.map(o => {
          const itemIdx = itemsPendientes.findIndex(it =>
            (it.ot_id && it.ot_id === o.id) ||
            (o.pos_item_id && o.pos_item_id === it.id) ||
            (existingSiblingOTs.length === 1 && itemsPendientes.length === 1)
          );
          const itemMatch = itemIdx !== -1 ? itemsPendientes[itemIdx] : undefined;
          const alloc = itemIdx !== -1 ? pagoAllocs[itemIdx] : undefined;
          return {
            ...o,
            precio_cobrado: alloc ? alloc.precioOT : (existingSiblingOTs.length === 1 ? ventaFinal.total : o.precio_cobrado),
            pos_venta_id: ventaFinal.id,
            pos_item_id: o.pos_item_id || itemMatch?.id,
            grupo_vinculado_id: o.grupo_vinculado_id || ventaFinal.id,
            grupo_vinculado_indice: itemIdx !== -1 ? itemIdx + 1 : o.grupo_vinculado_indice,
            grupo_vinculado_total: grupoTotal,
            cliente_nombre: ventaFinal.cliente_nombre,
            cliente_telefono: ventaFinal.cliente_telefono,
            item_nombre: itemMatch ? itemMatch.nombre_producto : (existingSiblingOTs.length === 1 ? ventaFinal.nombre_producto : o.item_nombre),
            cantidad: itemMatch ? Math.max(1, itemMatch.cantidad - itemMatch.cantidad_entregada) : o.cantidad,
            imagen_url: itemMatch?.foto_url || ventaFinal.foto_url || o.imagen_url,
            stl_estado: (itemMatch?.estado_diseno || ventaFinal.estado_diseno) === 'requiere_nuevo' ? 'Modelado Pendiente' : 'Diseñado por Germán',
            stl_url: itemMatch?.enlace_diseno || ventaFinal.enlace_diseno || o.stl_url,
            stl_notas: itemMatch?.notas_diseno || ventaFinal.notas_diseno || o.stl_notas,
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: normalizeOwnerName(ventaFinal.creado_por) || o.vendedor_responsable,
            vendedor_responsable_id: ventaFinal.creado_por_id || o.vendedor_responsable_id,
            ultima_actividad_at: nowIso
          } as OrdenTrabajo;
        }),
        ...newlyCreatedOTs
      ];

      const distributedPosMap = distributeParentPaymentToOTs({
        parentTotal: ventaFinal.total,
        parentAbono: ventaFinal.abono,
        parentSaldo: ventaFinal.saldo_pendiente,
        parentEstadoPago: ventaFinal.estado_pago,
        esFiado: ventaFinal.es_fiado,
        metodoPago: ventaFinal.metodo_pago,
        referenciaPago: ventaFinal.referencia_pago,
        comprobanteUrl: ventaFinal.comprobante_url,
        comprobantePago: ventaFinal.referencia_pago || ventaFinal.comprobante_url,
        linkedOTs: allPosSiblingsBase,
        nowIso
      });

      const updatedNewOTs = newlyCreatedOTs.map(ot => distributedPosMap.get(ot.id) || ot);
      otsParaGuardarEnNube.length = 0;
      updatedNewOTs.forEach(ot => otsParaGuardarEnNube.push(ot));

      const updatedExistingOTs = ordenes.map(o => {
        const modif = distributedPosMap.get(o.id);
        if (!modif) return o;
        otsParaGuardarEnNube.push(modif);
        return modif;
      });

      const allFinalOTs = [...updatedNewOTs, ...updatedExistingOTs];
      const allSiblingIds = allFinalOTs
        .filter(o => o.pos_venta_id === ventaFinal.id)
        .map(o => ({ id: o.id, numero: o.numero_ot }));
      if (allSiblingIds.length > 0) {
        ventaFinal = {
          ...ventaFinal,
          items: itemsUpdated,
          ot_ids: allSiblingIds.map(x => x.id),
          ot_numeros: allSiblingIds.map(x => x.numero),
          ot_id: allSiblingIds[0].id,
          ot_numero: allSiblingIds[0].numero
        };
      }

      setOrdenes(allFinalOTs);
      StorageService.saveOrdenes(allFinalOTs);
      otsParaGuardarEnNube.forEach(otItem => StorageService.markEntityMutated('orden', otItem.numero_ot, otItem));
    }

    // Sincronizar también TODAS las Cuentas de Cobro vinculadas a la venta o a sus OTs
    const otsDelPedidoActual = otsParaGuardarEnNube.length > 0 ? otsParaGuardarEnNube : existingSiblingOTs;
    const matchingCCs = cuentas.filter(
      c => ventaMatchesCuenta(ventaFinal, c) || otsDelPedidoActual.some(o => otMatchesCuenta(o, c))
    );
    const matchingCC = matchingCCs[0];
    if (matchingCCs.length > 0) {
      const updatedCCs = cuentas.map(c => {
        if (!matchingCCs.some(m => m.id === c.id)) return c;
        const matchedOt = otsDelPedidoActual.find(o => o.id === c.id || otMatchesCuenta(o, c));
        const totalCC = matchedOt && otsDelPedidoActual.length > 1 ? (matchedOt.precio_cobrado || c.total) : ventaFinal.total;
        const abonoCC = matchedOt && otsDelPedidoActual.length > 1 ? (matchedOt.abono ?? 0) : ventaFinal.abono;
        const saldoCC = matchedOt && otsDelPedidoActual.length > 1 ? (matchedOt.saldo_pendiente ?? Math.max(0, totalCC - abonoCC)) : ventaFinal.saldo_pendiente;
        const estadoCC: EstadoPago = matchedOt && otsDelPedidoActual.length > 1
          ? (matchedOt.estado_pago || (saldoCC <= 0 && totalCC > 0 ? 'Pagado Total' : abonoCC > 0 ? 'Abono Parcial' : 'Pendiente'))
          : (ventaFinal.estado_pago as EstadoPago);
        const ccActualizada: CuentaCobro = {
          ...c,
          total: totalCC,
          abono: abonoCC,
          saldo_pendiente: saldoCC,
          estado_pago: estadoCC,
          metodo_pago: ventaFinal.metodo_pago || c.metodo_pago,
          referencia_pago: ventaFinal.referencia_pago !== undefined ? ventaFinal.referencia_pago : c.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url !== undefined ? ventaFinal.comprobante_url : c.comprobante_url
        };
        StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
        return ccActualizada;
      });
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
    }

    const updated = ventasExpress.map(v => v.id === ventaFinal.id ? ventaFinal : v);
    setVentasExpress(updated);
    StorageService.saveVentasExpress(updated);
    StorageService.markEntityMutated('venta', ventaFinal.id, ventaFinal);

    setSavingCloudLabel(`Guardando cambios ${ventaFinal.numero_venta}...`);
    try {
      // 1. Reconciliar Ledger Central (abonos_pagos) tanto si el abono sube, baja, pasa a $0 o cambia soporte/referencia
      const nuevoAbono = Number(ventaFinal.abono) || 0;
      const prevAbono = Number(prevVenta?.abono) || 0;
      const soporteCambioPOS =
        (ventaFinal.referencia_pago || '') !== (prevVenta?.referencia_pago || '') ||
        (ventaFinal.comprobante_url || '') !== (prevVenta?.comprobante_url || '');
      let ledgerRes: { success: boolean; error?: string; isBusinessError?: boolean } = { success: true };
      if (Math.round(nuevoAbono) !== Math.round(prevAbono) || soporteCambioPOS) {
        ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          pos_venta_id: ventaFinal.id,
          numero_venta: ventaFinal.numero_venta,
          orden_trabajo_id: ventaFinal.ot_id || ventaFinal.ot_numero,
          numero_ot: ventaFinal.ot_numero,
          cuenta_cobro_id: matchingCC?.id,
          nuevoAbonoTotal: nuevoAbono,
          metodo_pago: ventaFinal.metodo_pago || 'Bre-B',
          referencia_pago: ventaFinal.referencia_pago,
          comprobante_url: ventaFinal.comprobante_url ?? null,
          actualizar_soporte: soporteCambioPOS,
          es_fiado: ventaFinal.es_fiado,
          cliente_id: ventaFinal.cliente_id,
          cliente_nombre: ventaFinal.cliente_nombre,
          origen_modulo: 'pos',
          nota: `Pago actualizado a $${nuevoAbono.toLocaleString('es-CO')} en POS Express ${ventaFinal.numero_venta} (${ventaFinal.nombre_producto})`
        });
      }

      // 2. Persistir Venta Express y todas las OTs vinculadas después de reconciliar el ledger
      let otFailed = false;
      for (const otMod of otsParaGuardarEnNube) {
        const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otMod);
        if (!otRes.success) otFailed = true;
      }
      const res = await CloudSyncService.saveVentaExpress(ventaFinal);
      markLocalMutation('venta_express');
      if (ledgerRes.isBusinessError) {
        toast.error(`⛔ Regla contable en ${ventaFinal.numero_venta}: ${ledgerRes.error}`);
      } else if (!res?.success || !ledgerRes.success || otFailed) {
        const detalleErr = (!res?.success && res?.error) || ledgerRes.error || 'Sincronización pendiente';
        toast.warning(`Cambios en ${ventaFinal.numero_venta} guardados localmente. Pendiente (usa "Reintentar"): ${detalleErr}`);
      } else {
        StorageService.clearEntityMutation('venta', ventaFinal.id);
        StorageService.clearEntityMutation('venta', ventaFinal.numero_venta);
        toast.success(`Venta ${ventaFinal.numero_venta} actualizada y sincronizada.`);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation({ ventasExpress: updated });
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  return {
    handleActualizarVentaExpress
  };
}
