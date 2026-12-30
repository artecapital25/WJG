import React from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import {
  type ItemDeudaConsolidado,
  otMatchesVenta,
  otMatchesCuenta,
  ventaMatchesCuenta
} from '../../components/cuentasCobro/cuentasCobroUtils';
import { resolveEstadoPagoPOS } from '../../utils/posItemsHelper';
import { resolveCotizacionEstadoTrasPago } from '../../components/payments/paymentModalState';
import { distributeParentPaymentToOTs, reconcileParentPaymentFromOT } from '../../utils/paymentSyncHelper';
import { isEstadoPagoFiado, resolveFiadoFechaPrometida } from '../../services/operationalRulesService';
import type {
  Cliente,
  ConfiguracionTaller,
  Cotizacion,
  CuentaCobro,
  DatosPagoRegistro,
  EstadoCotizacion,
  EstadoPago,
  OrdenTrabajo,
  TabType,
  TratamientoAbonoOT,
  VentaExpress
} from '../../types';

export interface UseFinanzasHandlersParams {
  activeOperator: string;
  config: ConfiguracionTaller;
  cuentas: CuentaCobro[];
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
  ventasExpress: VentaExpress[];
  clientes: Cliente[];
  setCuentas: React.Dispatch<React.SetStateAction<CuentaCobro[]>>;
  setCotizaciones: React.Dispatch<React.SetStateAction<Cotizacion[]>>;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setVentasExpress: React.Dispatch<React.SetStateAction<VentaExpress[]>>;
  setActiveTab: React.Dispatch<React.SetStateAction<TabType>>;
  setSavingCloudLabel: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingOutboxCount: React.Dispatch<React.SetStateAction<number>>;
  markLocalMutation: (entity?: string) => void;
  handleAddCliente: (nuevo: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente;
  runAlertAutoCloseReconciliation: (overrides?: {
    cotizaciones?: Cotizacion[];
    ventasExpress?: VentaExpress[];
    cuentas?: CuentaCobro[];
    ordenes?: OrdenTrabajo[];
  }) => Promise<void>;
}

export function useFinanzasHandlers({
  activeOperator,
  config,
  cuentas,
  cotizaciones,
  ordenes,
  ventasExpress,
  clientes,
  setCuentas,
  setCotizaciones,
  setOrdenes,
  setVentasExpress,
  setActiveTab,
  setSavingCloudLabel,
  setPendingOutboxCount,
  markLocalMutation,
  handleAddCliente,
  runAlertAutoCloseReconciliation
}: UseFinanzasHandlersParams) {
  // Generar Cuenta de Cobro a partir de una OT terminada (sin duplicaciones ni abonos inventados)
  const handleGenerarCuentaCobro = (ot: OrdenTrabajo) => {
    // 1. Verificar si ya existe una Cuenta de Cobro para esta OT o Cotización
    const existingCC = cuentas.find(c =>
      (ot.cotizacion_id && c.cotizacion_id === ot.cotizacion_id) ||
      (ot.cotizacion_numero && c.cotizacion_numero === ot.cotizacion_numero) ||
      c.id === ot.id ||
      c.numero_cc === ot.numero_ot ||
      (c.items_resumen && c.items_resumen.includes(ot.numero_ot))
    );

    const cotOriginal = cotizaciones.find(c => c.id === ot.cotizacion_id);
    const totalMonto = ot.precio_cobrado && ot.precio_cobrado > 0
      ? ot.precio_cobrado
      : (cotOriginal ? cotOriginal.total : ((ot.abono || 0) + (ot.saldo_pendiente || 0) || 50000));
    const abonoMonto = ot.abono || 0; // Usar el abono real registrado en taller, nunca inventar 50%
    const saldo = Math.max(0, totalMonto - abonoMonto);

    if (existingCC) {
      // Actualizar la existente sin duplicar
      const updated = cuentas.map(c => {
        if (c.id === existingCC.id) {
          return {
            ...c,
            total: totalMonto,
            abono: abonoMonto,
            saldo_pendiente: saldo,
            estado_pago: saldo <= 0 && totalMonto > 0
              ? ('Pagado Total' as const)
              : (isEstadoPagoFiado(ot.estado_pago) ? ('Fiado / Crédito' as const) : (abonoMonto > 0 ? ('Abono Parcial' as const) : ('Pendiente' as const))),
            items_resumen: c.items_resumen || `${ot.numero_ot}: ${ot.item_nombre} (x${ot.cantidad})`
          };
        }
        return c;
      });
      setCuentas(updated);
      StorageService.saveCuentas(updated);
      const target = updated.find(c => c.id === existingCC.id);
      if (target) CloudSyncService.saveCuentaCobro(target);
      toast.info(`Cuenta ${existingCC.numero_cc} sincronizada con orden ${ot.numero_ot}.`);
      setActiveTab('cuentas');
      return;
    }

    const nuevaCC: CuentaCobro = {
      id: `cc-${Date.now()}`,
      numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
      cotizacion_id: ot.cotizacion_id,
      cotizacion_numero: ot.cotizacion_numero,
      cliente: cotOriginal ? cotOriginal.cliente : {
        id: 'cli-temp',
        codigo: 99,
        nombre: ot.cliente_nombre,
        telefono: ot.cliente_telefono,
        nit_cc: '',
        correo: ''
      },
      fecha_emision: new Date().toISOString().slice(0, 10),
      items_resumen: `${ot.numero_ot}: ${ot.item_nombre} (x${ot.cantidad})`,
      total: totalMonto,
      abono: abonoMonto,
      saldo_pendiente: saldo,
      estado_pago: saldo <= 0 && totalMonto > 0
        ? 'Pagado Total'
        : (isEstadoPagoFiado(ot.estado_pago) ? 'Fiado / Crédito' : (abonoMonto > 0 ? 'Abono Parcial' : 'Pendiente'))
    };

    const updated = [nuevaCC, ...cuentas];
    setCuentas(updated);
    StorageService.saveCuentas(updated);
    setActiveTab('cuentas');

    // Sincronizar cuenta de cobro en Supabase
    CloudSyncService.saveCuentaCobro(nuevaCC);
    toast.success(`Cuenta de cobro ${nuevaCC.numero_cc} generada para ${ot.item_nombre}.`);
  };

  // Actualizar Pago en Cuenta de Cobro y sincronizar multi-módulo
  const handleUpdatePago = (cuentaId: string, nuevoAbono: number) => {
    markLocalMutation();
    const cuentaPrevia = cuentas.find(c => c.id === cuentaId);
    if (!cuentaPrevia) return;

    const saldo = Math.max(0, cuentaPrevia.total - nuevoAbono);
    const eraFiadoCC = isEstadoPagoFiado(cuentaPrevia.estado_pago);
    const estadoPago = saldo <= 0 && cuentaPrevia.total > 0
      ? ('Pagado Total' as const)
      : (eraFiadoCC ? ('Fiado / Crédito' as const) : (nuevoAbono > 0 ? ('Abono Parcial' as const) : ('Pendiente' as const)));

    const updated = cuentas.map(c => {
      if (c.id === cuentaId) {
        return {
          ...c,
          abono: nuevoAbono,
          saldo_pendiente: saldo,
          estado_pago: estadoPago
        };
      }
      return c;
    });
    setCuentas(updated);
    StorageService.saveCuentas(updated);

    const targetCC = updated.find(c => c.id === cuentaId);
    if (targetCC) {
      StorageService.markEntityMutated('cuenta', targetCC.id, targetCC);
      // Sincronizar Cotización vinculada
      if (targetCC.cotizacion_id || targetCC.cotizacion_numero) {
        const updatedCots = cotizaciones.map(cot => {
          if ((targetCC.cotizacion_id && cot.id === targetCC.cotizacion_id) ||
            (targetCC.cotizacion_numero && cot.numero_cot === targetCC.cotizacion_numero)) {
            return {
              ...cot,
              abono: targetCC.abono,
              saldo_pendiente: targetCC.saldo_pendiente,
              estado_pago: targetCC.estado_pago,
              metodo_pago: targetCC.metodo_pago || cot.metodo_pago
            };
          }
          return cot;
        });
        setCotizaciones(updatedCots);
        StorageService.saveCotizaciones(updatedCots);
        const cotAfectada = updatedCots.find(c =>
          (targetCC.cotizacion_id && c.id === targetCC.cotizacion_id) ||
          (targetCC.cotizacion_numero && c.numero_cot === targetCC.cotizacion_numero)
        );
        if (cotAfectada) {
          StorageService.markEntityMutated('cotizacion', cotAfectada.numero_cot, cotAfectada);
          CloudSyncService.saveCotizacion(cotAfectada);
        }
      }

      // Sincronizar Venta Express POS vinculada (si existe)
      const matchingVentaCC = ventasExpress.find(v => ventaMatchesCuenta(v, targetCC));
      const matchingOTs = ordenes.filter(o =>
        otMatchesCuenta(o, targetCC) || (matchingVentaCC ? otMatchesVenta(o, matchingVentaCC) : false)
      );

      let updatedVentaFromCC: VentaExpress | undefined;
      if (matchingVentaCC) {
        const esPagoPadrePOS = matchingOTs.length <= 1 || targetCC.total >= matchingVentaCC.total;
        if (esPagoPadrePOS) {
          const esFiadoVentaCC = saldo > 0 && Boolean(matchingVentaCC.es_fiado || eraFiadoCC);
          updatedVentaFromCC = {
            ...matchingVentaCC,
            abono: nuevoAbono,
            saldo_pendiente: saldo,
            es_fiado: esFiadoVentaCC,
            estado_pago: resolveEstadoPagoPOS({ total: matchingVentaCC.total, abono: nuevoAbono, esFiado: esFiadoVentaCC }),
            metodo_pago: targetCC.metodo_pago || matchingVentaCC.metodo_pago
          };
        } else {
          const otBaseCC = ordenes.find(o => o.id === targetCC.id);
          if (otBaseCC) {
            const otUpdCC: OrdenTrabajo = {
              ...otBaseCC,
              abono: nuevoAbono,
              saldo_pendiente: Math.max(0, (otBaseCC.precio_cobrado || targetCC.total) - nuevoAbono),
              estado_pago: estadoPago
            };
            const recVenta = reconcileParentPaymentFromOT({
              updatedOT: otUpdCC,
              prevOT: otBaseCC,
              siblingOTs: matchingOTs,
              parentTotal: matchingVentaCC.total,
              parentPrevAbono: matchingVentaCC.abono || 0,
              parentEsFiado: matchingVentaCC.es_fiado,
              parentEstadoPago: matchingVentaCC.estado_pago
            });
            updatedVentaFromCC = {
              ...matchingVentaCC,
              abono: recVenta.abono,
              saldo_pendiente: recVenta.saldo_pendiente,
              es_fiado: recVenta.es_fiado,
              estado_pago: recVenta.estado_pago,
              metodo_pago: targetCC.metodo_pago || matchingVentaCC.metodo_pago
            };
          }
        }
        if (updatedVentaFromCC) {
          const nextVentasCC = ventasExpress.map(v => v.id === updatedVentaFromCC!.id ? updatedVentaFromCC! : v);
          setVentasExpress(nextVentasCC);
          StorageService.saveVentasExpress(nextVentasCC);
          StorageService.markEntityMutated('venta', updatedVentaFromCC.id, updatedVentaFromCC);
          CloudSyncService.saveVentaExpress(updatedVentaFromCC);
        }
      }

      if (matchingOTs.length > 0) {
        const esPagoNivelPadreCC = matchingOTs.length === 1 || !matchingVentaCC || targetCC.total >= matchingVentaCC.total;
        let updatedOTs: OrdenTrabajo[];
        const otsToPersist: OrdenTrabajo[] = [];
        if (esPagoNivelPadreCC) {
          const distMapCC = distributeParentPaymentToOTs({
            parentTotal: updatedVentaFromCC?.total ?? targetCC.total,
            parentAbono: updatedVentaFromCC?.abono ?? nuevoAbono,
            parentSaldo: updatedVentaFromCC?.saldo_pendiente ?? saldo,
            parentEstadoPago: updatedVentaFromCC?.estado_pago ?? estadoPago,
            esFiado: eraFiadoCC || Boolean(updatedVentaFromCC?.es_fiado),
            metodoPago: targetCC.metodo_pago,
            linkedOTs: matchingOTs
          });
          updatedOTs = ordenes.map(o => {
            const u = distMapCC.get(o.id);
            if (u) {
              otsToPersist.push(u);
              return u;
            }
            return o;
          });
        } else {
          updatedOTs = ordenes.map(o => {
            if (o.id !== targetCC.id) return o;
            const otSaldo = Math.max(0, (o.precio_cobrado || targetCC.total) - nuevoAbono);
            const u: OrdenTrabajo = {
              ...o,
              abono: nuevoAbono,
              saldo_pendiente: otSaldo,
              estado_pago: otSaldo <= 0 ? 'Pagado Total' : (eraFiadoCC || isEstadoPagoFiado(o.estado_pago) ? 'Fiado / Crédito' : (nuevoAbono > 0 ? 'Abono Parcial' : 'Pendiente')),
              metodo_pago: targetCC.metodo_pago || o.metodo_pago
            };
            otsToPersist.push(u);
            return u;
          });
        }
        setOrdenes(updatedOTs);
        StorageService.saveOrdenes(updatedOTs);
        otsToPersist.forEach(u => {
          StorageService.markEntityMutated('orden', u.numero_ot, u);
          CloudSyncService.saveOrdenTrabajo(u);
        });
      }

      // Reconciliar en Ledger Central tanto si el abono subió como si bajó o pasó a 0
      const abonoLedgerCC = updatedVentaFromCC ? updatedVentaFromCC.abono : nuevoAbono;
      setSavingCloudLabel(`Guardando pago ${targetCC.numero_cc}...`);
      if (Math.round(nuevoAbono) !== Math.round(cuentaPrevia.abono || 0)) {
        CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: targetCC.cotizacion_id,
          numero_cot: targetCC.cotizacion_numero,
          cuenta_cobro_id: targetCC.id,
          orden_trabajo_id: matchingOTs[0]?.id,
          numero_ot: matchingOTs[0]?.numero_ot,
          pos_venta_id: updatedVentaFromCC?.id,
          numero_venta: updatedVentaFromCC?.numero_venta,
          nuevoAbonoTotal: abonoLedgerCC,
          metodo_pago: targetCC.metodo_pago || 'Bre-B',
          comprobante_url: targetCC.comprobante_url,
          nota: `Pago actualizado a $${abonoLedgerCC.toLocaleString('es-CO')} en Cuenta de Cobro ${targetCC.numero_cc}`
        })
          .then(async ledgerRes => {
            const ccOk = await CloudSyncService.saveCuentaCobro(targetCC);
            markLocalMutation();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
            }
            if (!ledgerRes.success || !ccOk) {
              toast.warning(`Pago en ${targetCC.numero_cc} guardado localmente. Sincronización pendiente (usa "Reintentar").`);
            }
          })
          .finally(() => {
            setSavingCloudLabel(null);
            setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
          });
      } else {
        CloudSyncService.saveCuentaCobro(targetCC)
          .then(ccOk => {
            markLocalMutation();
            if (!ccOk) {
              toast.warning(`Cuenta ${targetCC.numero_cc} guardada localmente; pendiente en nube.`);
            }
          })
          .finally(() => {
            setSavingCloudLabel(null);
            setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
          });
      }
      runAlertAutoCloseReconciliation({ cuentas: updated });
      requestScrollToPageTop('smooth');
    }
  };

  // Handler para crear una nueva Cuenta de Cobro / Deuda Manual
  const handleCrearCuentaCobro = (nuevaCC: CuentaCobro) => {
    const updated = [nuevaCC, ...cuentas];
    setCuentas(updated);
    StorageService.saveCuentas(updated);
    CloudSyncService.saveCuentaCobro(nuevaCC);

    // Si el cliente no existe en el catálogo de clientes, registrarlo automáticamente
    if (nuevaCC.cliente?.nombre) {
      const existeCliente = clientes.some(c =>
        c.nombre.toLowerCase().trim() === nuevaCC.cliente.nombre.toLowerCase().trim() ||
        (nuevaCC.cliente.telefono && c.telefono && c.telefono === nuevaCC.cliente.telefono)
      );
      if (!existeCliente) {
        handleAddCliente(nuevaCC.cliente);
      }
    }
    requestScrollToPageTop('smooth');
  };


  const handleEliminarCuentaCobro = (cuentaId: string) => {
    const cuentaAEliminar = cuentas.find(c => c.id === cuentaId);
    const updated = cuentas.filter(c => c.id !== cuentaId);
    setCuentas(updated);
    StorageService.saveCuentas(updated);
    CloudSyncService.deleteCuentaCobro(cuentaId, cuentaAEliminar?.numero_cc);
  };


  // Handler Central Unificado de Pagos desde Cobranzas (Ledger Único Inmutable en abonos_pagos)
  const handleRegistrarPagoConsolidado = async (
    item: ItemDeudaConsolidado,
    datos: DatosPagoRegistro
  ) => {
    markLocalMutation();
    // 0. Encontrar y vincular bidireccionalmente todas las entidades relacionadas
    const targetVenta = item.rawVenta || ventasExpress.find(v =>
      (item.rawOT && otMatchesVenta(item.rawOT, v)) ||
      (item.rawCuenta && ventaMatchesCuenta(v, item.rawCuenta)) ||
      (v.id === item.id.replace(/^pos-/, '') || v.numero_venta === item.codigo)
    );

    const targetOT = item.rawOT || ordenes.find(o =>
      (targetVenta && otMatchesVenta(o, targetVenta)) ||
      (item.rawCuenta && otMatchesCuenta(o, item.rawCuenta)) ||
      (o.id === item.id.replace(/^ot-/, '') || o.numero_ot === item.codigo)
    );

    const targetCuenta = item.rawCuenta || cuentas.find(c =>
      (targetOT && otMatchesCuenta(targetOT, c)) ||
      (targetVenta && ventaMatchesCuenta(targetVenta, c)) ||
      (c.id === item.id.replace(/^cc-/, '') || c.numero_cc === item.codigo)
    );

    // Si el usuario liquidó completamente o el saldo es 0, asegurar 100% pagado sin remanente
    const isTotalmentePagado = datos.saldo_pendiente <= 0 || datos.estado_pago === 'Pagado Total';
    const abonoFinal = isTotalmentePagado ? item.total : datos.abono;
    const saldoPendienteFinal = isTotalmentePagado ? 0 : Math.max(0, item.total - abonoFinal);
    const esFiadoConsolidado = saldoPendienteFinal > 0 && Boolean(targetVenta?.es_fiado || datos.estado_pago === 'Fiado / Crédito' || targetVenta?.estado_pago === 'Fiado / Crédito' || targetOT?.estado_pago === 'Fiado / Crédito');
    const estadoPagoFinal: EstadoPago = isTotalmentePagado
      ? 'Pagado Total'
      : esFiadoConsolidado
        ? 'Fiado / Crédito'
        : (abonoFinal > 0 ? 'Abono Parcial' : 'Pendiente');

    const prevAbonoItem = item.abono || targetOT?.abono || targetVenta?.abono || targetCuenta?.abono || 0;
    const deltaAbono = Math.max(0, abonoFinal - prevAbonoItem);
    const refFinalCons =
      datos.referencia_pago !== undefined
        ? datos.referencia_pago
        : (targetOT?.referencia_pago || targetVenta?.referencia_pago || targetCuenta?.referencia_pago);
    const compUrlFinalCons =
      datos.comprobante_url === null
        ? undefined
        : (datos.comprobante_url ?? targetOT?.comprobante_url ?? targetVenta?.comprobante_url ?? targetCuenta?.comprobante_url);
    const compLegacyCons = refFinalCons || datos.comprobante_pago || compUrlFinalCons;
    const debeReconciliarCons =
      Math.round(abonoFinal) !== Math.round(prevAbonoItem) || Boolean(datos.soporte_modificado);

    // Determinar si el pago se registró a nivel padre (POS / Cotización / única OT)
    // o sobre una OT individual dentro de un lote multi-OT.
    const siblingPosOTs = targetVenta
      ? ordenes.filter(o => otMatchesVenta(o, targetVenta))
      : [];
    const targetCotId = (!targetVenta && targetOT && !targetOT.pos_venta_id ? targetOT.cotizacion_id : undefined) || targetCuenta?.cotizacion_id;
    const targetCotNum = (!targetVenta && targetOT && !targetOT.pos_venta_id ? targetOT.cotizacion_numero : undefined) || targetCuenta?.cotizacion_numero;
    const targetCot = (targetCotId || targetCotNum)
      ? cotizaciones.find(c => (targetCotId && c.id === targetCotId) || (targetCotNum && c.numero_cot === targetCotNum))
      : undefined;
    const siblingCotOTs = targetCot
      ? ordenes.filter(o => !o.pos_venta_id && (o.cotizacion_id === targetCot.id || (targetCot.numero_cot && o.cotizacion_numero === targetCot.numero_cot)))
      : [];
    const siblingOTs = targetVenta ? siblingPosOTs : siblingCotOTs;
    const parentTotalRef = targetVenta?.total ?? targetCot?.total ?? item.total;
    const esPagoNivelPadre =
      item.tipo === 'pos' ||
      siblingOTs.length <= 1 ||
      (item.tipo === 'cuenta' && item.total >= parentTotalRef) ||
      item.total >= parentTotalRef;

    let abonoPadreFinal = abonoFinal;
    let saldoPadreFinal = saldoPendienteFinal;
    let estadoPagoPadreFinal: EstadoPago = estadoPagoFinal;
    let esFiadoPadreFinal = esFiadoConsolidado;

    setSavingCloudLabel(`Guardando pago ${item.codigo}...`);
    try {
      let cloudSyncWarning: string | null = null;
      let ledgerRes: { success: boolean; error?: string; isBusinessError?: boolean } = { success: true };

      // 1. Sincronizar en las Órdenes de Trabajo de taller (SIN saltar etapas de Taller)
      let otsSyncGuardar: OrdenTrabajo[] = [];
      let nextOrdenesState = ordenes;

      if (esPagoNivelPadre && siblingOTs.length > 0) {
        const distMap = distributeParentPaymentToOTs({
          parentTotal: parentTotalRef,
          parentAbono: abonoFinal,
          parentSaldo: saldoPendienteFinal,
          parentEstadoPago: estadoPagoFinal,
          esFiado: esFiadoConsolidado,
          metodoPago: datos.metodo_pago || targetVenta?.metodo_pago || targetCot?.metodo_pago,
          referenciaPago: refFinalCons,
          comprobanteUrl: datos.comprobante_url === null ? null : compUrlFinalCons,
          comprobantePago: compLegacyCons,
          linkedOTs: siblingOTs
        });
        nextOrdenesState = ordenes.map(o => {
          const upd = distMap.get(o.id);
          if (upd) {
            otsSyncGuardar.push(upd);
            return upd;
          }
          return o;
        });
      } else if (targetOT) {
        const updatedOT: OrdenTrabajo = {
          ...targetOT,
          estado_pago: estadoPagoFinal,
          abono: abonoFinal,
          saldo_pendiente: saldoPendienteFinal,
          metodo_pago: datos.metodo_pago || targetOT.metodo_pago,
          referencia_pago: refFinalCons !== undefined ? refFinalCons : targetOT.referencia_pago,
          comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || targetOT.comprobante_url),
          comprobante_pago: compLegacyCons || targetOT.comprobante_pago,
          // Preservar siempre la etapa actual en Taller
          estado: targetOT.estado
        };
        otsSyncGuardar = [updatedOT];
        nextOrdenesState = ordenes.map(o => (o.id === updatedOT.id ? updatedOT : o));

        if (targetVenta) {
          const rec = reconcileParentPaymentFromOT({
            updatedOT,
            prevOT: targetOT,
            siblingOTs,
            parentTotal: targetVenta.total,
            parentPrevAbono: targetVenta.abono || 0,
            parentEsFiado: targetVenta.es_fiado,
            parentEstadoPago: targetVenta.estado_pago
          });
          abonoPadreFinal = rec.abono;
          saldoPadreFinal = rec.saldo_pendiente;
          estadoPagoPadreFinal = rec.estado_pago;
          esFiadoPadreFinal = rec.es_fiado;
        } else if (targetCot) {
          const rec = reconcileParentPaymentFromOT({
            updatedOT,
            prevOT: targetOT,
            siblingOTs,
            parentTotal: targetCot.total,
            parentPrevAbono: targetCot.abono || 0,
            parentEsFiado: isEstadoPagoFiado(targetCot.estado_pago),
            parentEstadoPago: targetCot.estado_pago
          });
          abonoPadreFinal = rec.abono;
          saldoPadreFinal = rec.saldo_pendiente;
          estadoPagoPadreFinal = rec.estado_pago;
          esFiadoPadreFinal = rec.es_fiado;
        }
      }

      // 2. Reconciliar Ledger Central (abonos_pagos) con el total consolidado del padre
      if (debeReconciliarCons) {
        ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: targetCot?.id || targetCuenta?.cotizacion_id,
          numero_cot: targetCot?.numero_cot || targetCuenta?.cotizacion_numero,
          cuenta_cobro_id: targetCuenta?.id,
          orden_trabajo_id: targetOT?.id || targetOT?.numero_ot,
          numero_ot: targetOT?.numero_ot,
          pos_venta_id: targetVenta?.id,
          numero_venta: targetVenta?.numero_venta,
          nuevoAbonoTotal: abonoPadreFinal,
          metodo_pago: datos.metodo_pago || 'Bre-B',
          referencia_pago: refFinalCons,
          comprobante_url: datos.comprobante_url === null ? null : (compUrlFinalCons ?? null),
          actualizar_soporte: Boolean(datos.soporte_modificado),
          es_fiado: esFiadoPadreFinal,
          cliente_id: targetVenta?.cliente_id || targetOT?.cliente_id || targetCuenta?.cliente?.id,
          cliente_nombre: item.cliente_nombre,
          origen_modulo: targetVenta ? 'pos' : targetCuenta ? 'cuenta_cobro' : (targetCot ? 'cotizacion' : 'taller'),
          nota: `Pago actualizado a $${abonoPadreFinal.toLocaleString('es-CO')} en Cobranzas para ${item.codigo} (${datos.metodo_pago || 'Bre-B'})`
        });
        if (!ledgerRes.success) {
          cloudSyncWarning = ledgerRes.error || 'No se pudo confirmar abono en Supabase';
        }
      }

      if (otsSyncGuardar.length > 0) {
        setOrdenes(nextOrdenesState);
        StorageService.saveOrdenes(nextOrdenesState);
        for (const otUpd of otsSyncGuardar) {
          StorageService.markEntityMutated('orden', otUpd.numero_ot, otUpd);
          const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otUpd);
          if (!otRes.success) cloudSyncWarning = cloudSyncWarning || otRes.error || `Pendiente OT ${otUpd.numero_ot}`;
        }
      }

      // 3. Sincronizar en las Cuentas de Cobro vinculadas
      if (targetCuenta) {
        const updatedCC: CuentaCobro = {
          ...targetCuenta,
          estado_pago: esPagoNivelPadre ? estadoPagoPadreFinal : estadoPagoFinal,
          abono: esPagoNivelPadre ? abonoPadreFinal : abonoFinal,
          saldo_pendiente: esPagoNivelPadre ? saldoPadreFinal : saldoPendienteFinal,
          metodo_pago: datos.metodo_pago || targetCuenta.metodo_pago,
          referencia_pago: refFinalCons !== undefined ? refFinalCons : targetCuenta.referencia_pago,
          comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || targetCuenta.comprobante_url)
        };
        const updatedCCs = cuentas.map(c => c.id === updatedCC.id ? updatedCC : c);
        setCuentas(updatedCCs);
        StorageService.saveCuentas(updatedCCs);
        StorageService.markEntityMutated('cuenta', updatedCC.id, updatedCC);
        const ccOk = await CloudSyncService.saveCuentaCobro(updatedCC);
        if (!ccOk) cloudSyncWarning = cloudSyncWarning || 'Cuenta de cobro pendiente en nube';
      }

      // 4. Sincronizar en la Venta Express de POS (si existe o coincide)
      if (targetVenta) {
        const updatedVenta: VentaExpress = {
          ...targetVenta,
          estado_pago: estadoPagoPadreFinal as any,
          es_fiado: esFiadoPadreFinal,
          fecha_prometida_pago: esFiadoPadreFinal
            ? resolveFiadoFechaPrometida(datos.fecha_prometida_pago || targetVenta.fecha_prometida_pago)
            : (saldoPadreFinal > 0 ? (datos.fecha_prometida_pago || targetVenta.fecha_prometida_pago) : undefined),
          abono: abonoPadreFinal,
          saldo_pendiente: saldoPadreFinal,
          metodo_pago: datos.metodo_pago || targetVenta.metodo_pago,
          referencia_pago: refFinalCons !== undefined ? refFinalCons : targetVenta.referencia_pago,
          comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || targetVenta.comprobante_url)
        };
        const updatedVentas = ventasExpress.map(v => v.id === updatedVenta.id ? updatedVenta : v);
        setVentasExpress(updatedVentas);
        StorageService.saveVentasExpress(updatedVentas);
        StorageService.markEntityMutated('venta', updatedVenta.id, updatedVenta);
        const vRes = await CloudSyncService.saveVentaExpress(updatedVenta);
        if (!vRes?.success) cloudSyncWarning = cloudSyncWarning || vRes?.error || 'Venta POS pendiente en nube';
      }

      // 5. Sincronizar en Cotización vinculada si existe
      if (targetCot) {
        const updatedCots = cotizaciones.map(c => {
          if (c.id === targetCot.id) {
            return {
              ...c,
              estado: resolveCotizacionEstadoTrasPago(c.estado, c.total, saldoPadreFinal, false),
              abono: abonoPadreFinal,
              saldo_pendiente: saldoPadreFinal,
              estado_pago: estadoPagoPadreFinal,
              metodo_pago: datos.metodo_pago || c.metodo_pago,
              referencia_pago: refFinalCons !== undefined ? refFinalCons : c.referencia_pago,
              comprobante_url: datos.comprobante_url === null ? undefined : (compUrlFinalCons || c.comprobante_url),
              comprobante_pago: compLegacyCons || c.comprobante_pago
            };
          }
          return c;
        });
        setCotizaciones(updatedCots);
        StorageService.saveCotizaciones(updatedCots);
        const cotAfectada = updatedCots.find(c => c.id === targetCot.id);
        if (cotAfectada) {
          StorageService.markEntityMutated('cotizacion', cotAfectada.numero_cot, cotAfectada);
          const cotOk = await CloudSyncService.saveCotizacion(cotAfectada);
          if (!cotOk) cloudSyncWarning = cloudSyncWarning || 'Cotización pendiente en nube';
        }
      }

      markLocalMutation();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation();
      if (ledgerRes.isBusinessError) {
        toast.error(`⛔ Pago rechazado por regla de negocio: ${ledgerRes.error}`);
      } else if (cloudSyncWarning) {
        toast.warning(`⚠️ Pago guardado localmente. Pendiente sincronizar en la nube (usa "Reintentar"): ${cloudSyncWarning}`);
      } else {
        toast.success(`Pago actualizado ($${abonoFinal.toLocaleString('es-CO')} COP abonados${deltaAbono > 0 ? ` • +$${deltaAbono.toLocaleString('es-CO')}` : ''}) y confirmado en la nube.`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };


  return {
    handleGenerarCuentaCobro,
    handleUpdatePago,
    handleCrearCuentaCobro,
    handleEliminarCuentaCobro,
    handleRegistrarPagoConsolidado
  };
}
