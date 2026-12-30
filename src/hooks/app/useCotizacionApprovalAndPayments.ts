import React from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { isEstadoPagoFiado, requiresFiadoConversionBy50Rule } from '../../services/operationalRulesService';
import { distributeParentPaymentToOTs } from '../../utils/paymentSyncHelper';
import { DEFAULT_WORKSHOP_OPERATOR, normalizeOwnerName, resolveOwnerId } from '../../utils/salesOwnership';
import { resolveCotizacionEstadoTrasPago } from '../../components/payments/paymentModalState';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { TabType, ConfiguracionTaller, Cotizacion, OrdenTrabajo, CuentaCobro, EstadoCotizacion, EstadoPago, DatosPagoRegistro } from '../../types';

export interface UseCotizacionApprovalAndPaymentsParams {
  activeOperator: string;
  currentUser: { id: string; nombre: string; rol: string };
  config: ConfiguracionTaller;
  usuariosTaller: UsuarioTaller[];
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  setCotizaciones: React.Dispatch<React.SetStateAction<Cotizacion[]>>;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setCuentas: React.Dispatch<React.SetStateAction<CuentaCobro[]>>;
  setActiveTab: React.Dispatch<React.SetStateAction<TabType>>;
  setSavingCloudLabel: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingOutboxCount: React.Dispatch<React.SetStateAction<number>>;
  markLocalMutation: (entity?: string) => void;
  runAlertAutoCloseReconciliation: (overrides?: {
    cotizaciones?: Cotizacion[];
    ordenes?: OrdenTrabajo[];
    cuentas?: CuentaCobro[];
  }) => Promise<void>;
}

export function useCotizacionApprovalAndPayments({
  activeOperator,
  currentUser,
  config,
  usuariosTaller,
  cotizaciones,
  ordenes,
  cuentas,
  setCotizaciones,
  setOrdenes,
  setCuentas,
  setActiveTab,
  setSavingCloudLabel,
  setPendingOutboxCount,
  markLocalMutation,
  runAlertAutoCloseReconciliation
}: UseCotizacionApprovalAndPaymentsParams) {
  const handleAprobarCotizacion = async (
    cot: Cotizacion,
    datosPago?: DatosPagoRegistro,
    redirigirTaller: boolean = true
  ) => {
    markLocalMutation();
    // 1. Obtener datos de pago (si no se pasan, tomar los de la cotización o 'Pendiente')
    const abonoFinal: number = datosPago?.abono !== undefined ? datosPago.abono : (cot.abono ?? 0);
    const saldoFinal: number = datosPago?.saldo_pendiente !== undefined ? datosPago.saldo_pendiente : (cot.saldo_pendiente ?? Math.max(0, cot.total - abonoFinal));
    let estadoPagoFinal: EstadoPago = datosPago?.estado_pago || cot.estado_pago || 'Pendiente';
    if (
      redirigirTaller &&
      saldoFinal > 0 &&
      requiresFiadoConversionBy50Rule({ total: cot.total, abono: abonoFinal, estadoPago: estadoPagoFinal })
    ) {
      estadoPagoFinal = 'Fiado / Crédito';
    }
    const metodoPagoFinal: string | undefined = datosPago?.metodo_pago || cot.metodo_pago;
    const referenciaFinal: string | undefined =
      datosPago?.referencia_pago !== undefined ? datosPago.referencia_pago : cot.referencia_pago;
    const comprobanteUrlFinal: string | undefined =
      datosPago?.comprobante_url === null
        ? undefined
        : (datosPago?.comprobante_url ?? cot.comprobante_url);
    const comprobanteFinal: string | undefined =
      referenciaFinal || datosPago?.comprobante_pago || comprobanteUrlFinal || cot.comprobante_pago;
    const estadoComercialFinal: EstadoCotizacion = resolveCotizacionEstadoTrasPago(
      cot.estado,
      cot.total,
      saldoFinal,
      true
    );

    // 2. Actualizar estado y pagos de la cotización
    const nowIso = new Date().toISOString();
    const vendedorCanonico = normalizeOwnerName(cot.vendedor) || normalizeOwnerName(activeOperator) || '';
    const vendedorId = cot.creado_por_id || resolveOwnerId(vendedorCanonico, usuariosTaller) || currentUser?.id;
    const cotActualizada: Cotizacion = {
      ...cot,
      vendedor: vendedorCanonico,
      creado_por_id: vendedorId,
      ultima_actividad_at: nowIso,
      estado: estadoComercialFinal,
      estado_pago: estadoPagoFinal,
      abono: abonoFinal,
      saldo_pendiente: saldoFinal,
      metodo_pago: metodoPagoFinal,
      referencia_pago: referenciaFinal,
      comprobante_url: comprobanteUrlFinal,
      comprobante_pago: comprobanteFinal
    };

    const updatedCots = cotizaciones.map(c =>
      c.id === cot.id ? cotActualizada : c
    );
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);

    // 3. Traer órdenes actuales frescas para calcular el consecutivo sin colisiones
    const currentOrders = StorageService.getOrdenes();
    let maxConsecutive = StorageService.getNextOTConsecutive(currentOrders);

    // 4. Generar OTs para piezas que no tengan OT aún en el taller
    const nuevasOTs: OrdenTrabajo[] = [];
    const items = cot.items || [];
    const totalItems = items.length;
    let abonoRestante = abonoFinal;

    items.forEach((item, index) => {
      // Verificar si ya existe una OT para esta pieza en esta cotización
      const yaExiste = currentOrders.some(o =>
        (o.cotizacion_id === cot.id || o.cotizacion_numero === cot.numero_cot) &&
        o.item_nombre?.trim().toLowerCase() === item.nombre_item?.trim().toLowerCase()
      );

      const itemPrecio = item.precio_total || (totalItems === 1 ? cot.total : 0);
      let itemAbono = 0;
      if (totalItems <= 1) {
        itemAbono = abonoFinal;
      } else if (cot.total > 0) {
        if (index === totalItems - 1) {
          itemAbono = Math.max(0, abonoRestante);
        } else {
          itemAbono = Math.min(itemPrecio, Math.round(abonoFinal * (itemPrecio / cot.total)));
          abonoRestante = Math.max(0, abonoRestante - itemAbono);
        }
      }
      const itemSaldo = Math.max(0, itemPrecio - itemAbono);
      const itemEstadoPago: EstadoPago = itemSaldo <= 0 && itemPrecio > 0
        ? 'Pagado Total'
        : (isEstadoPagoFiado(estadoPagoFinal) ? 'Fiado / Crédito' : (itemAbono > 0 ? 'Abono Parcial' : 'Pendiente'));

      if (!yaExiste) {
        maxConsecutive++;
        const numOT = `OT-${maxConsecutive.toString().padStart(4, '0')}`;

        nuevasOTs.push({
          id: `ot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          numero_ot: numOT,
          cotizacion_id: cot.id,
          cotizacion_numero: cot.numero_cot,
          cliente_nombre: cot.cliente.nombre,
          cliente_telefono: cot.cliente.telefono,
          item_nombre: item.nombre_item,
          cantidad: item.cantidad || 1,
          estado: 'En Cola',
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          vendedor_responsable: vendedorCanonico || undefined,
          vendedor_responsable_id: vendedorId || undefined,
          ultima_actividad_at: nowIso,
          fecha_creacion: nowIso,
          tiempo_impresion_min: item.tiempo_impresion_min || 0,
          tiempo_armado_min: item.tiempo_armado_min || 0,
          tiempo_pintura_min: item.tiempo_pintura_min || 0,
          peso_estimado_g: item.peso_estimado_g || (item.tecnologia === 'FDM_FILAMENTO' ? item.peso_filamento_g : 0) || 0,
          tecnologia: item.tecnologia || 'SLA_RESINA',
          resina_id: item.resina_id,
          filamento_id: item.filamento_id,
          filamento_nombre: item.filamento_nombre,
          inventario_descontado: false,
          resina_nombre: item.resina_nombre || (item.filamento_nombre ? item.filamento_nombre : ''),
          maquina_nombre: item.maquina_nombre,
          maquinas_involucradas: item.maquinas_involucradas,
          enlaces_compra: item.enlaces_compra,
          va_pintado: item.va_pintado,
          tiene_empaque: item.tiene_empaque,
          lista_accesorios: item.lista_accesorios,
          lista_pinturas: item.lista_pinturas,
          lista_empaques: item.lista_empaques,
          detalles_tecnicos: item.descripcion_tecnica,
          imagen_url: item.imagen_url,
          precio_cobrado: itemPrecio,
          estado_pago: itemEstadoPago,
          abono: itemAbono,
          saldo_pendiente: itemSaldo,
          metodo_pago: metodoPagoFinal,
          referencia_pago: referenciaFinal,
          comprobante_url: comprobanteUrlFinal,
          comprobante_pago: comprobanteFinal
        });
      }
    });

    // También actualizar OTs existentes asociadas con los datos de pago actualizados (sin saltar etapas de Taller)
    const existingMatching = currentOrders.filter(o => o.cotizacion_id === cot.id || o.cotizacion_numero === cot.numero_cot);
    const distributedApproveMap = distributeParentPaymentToOTs({
      parentTotal: cot.total,
      parentAbono: abonoFinal,
      parentSaldo: saldoFinal,
      parentEstadoPago: estadoPagoFinal,
      esFiado: isEstadoPagoFiado(estadoPagoFinal),
      metodoPago: metodoPagoFinal,
      referenciaPago: referenciaFinal,
      comprobanteUrl: datosPago?.comprobante_url === null ? null : comprobanteUrlFinal,
      comprobantePago: comprobanteFinal,
      linkedOTs: existingMatching,
      nowIso
    });

    let updatedOTs = currentOrders.map(o => {
      const dist = distributedApproveMap.get(o.id);
      if (dist) {
        return {
          ...dist,
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          vendedor_responsable: vendedorCanonico || o.vendedor_responsable,
          vendedor_responsable_id: vendedorId || o.vendedor_responsable_id,
          ultima_actividad_at: nowIso
        };
      }
      return o;
    });

    if (nuevasOTs.length > 0) {
      updatedOTs = [...nuevasOTs, ...updatedOTs];
    }
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
    updatedOTs
      .filter(o => o.cotizacion_id === cot.id || o.cotizacion_numero === cot.numero_cot)
      .forEach(ot => {
        StorageService.markEntityMutated('orden', ot.numero_ot, ot);
        CloudSyncService.saveOrdenTrabajo(ot);
      });

    // 5. Crear o Actualizar automáticamente la Cuenta de Cobro (CuentaCobro)
    const ccExistente = cuentas.find(c =>
      c.cotizacion_id === cot.id || c.cotizacion_numero === cot.numero_cot
    );

    let updatedCuentas = [...cuentas];
    if (ccExistente) {
      updatedCuentas = cuentas.map(c =>
        c.id === ccExistente.id ? {
          ...c,
          total: cot.total,
          abono: abonoFinal,
          saldo_pendiente: saldoFinal,
          estado_pago: estadoPagoFinal,
          metodo_pago: metodoPagoFinal || c.metodo_pago,
          referencia_pago: referenciaFinal !== undefined ? referenciaFinal : c.referencia_pago,
          comprobante_url: datosPago?.comprobante_url === null ? undefined : (comprobanteUrlFinal || c.comprobante_url)
        } : c
      );
      const ccActualizada = updatedCuentas.find(c => c.id === ccExistente.id);
      if (ccActualizada) {
        StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
        CloudSyncService.saveCuentaCobro(ccActualizada);
      }
    } else {
      const nuevaCC: CuentaCobro = {
        id: `cc-${Date.now()}`,
        numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
        cotizacion_id: cot.id,
        cotizacion_numero: cot.numero_cot,
        cliente: cot.cliente,
        fecha_emision: new Date().toISOString().slice(0, 10),
        items_resumen: cot.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || 'Piezas 3D',
        total: cot.total,
        abono: abonoFinal,
        saldo_pendiente: saldoFinal,
        estado_pago: estadoPagoFinal,
        metodo_pago: metodoPagoFinal,
        referencia_pago: referenciaFinal,
        comprobante_url: comprobanteUrlFinal
      };
      updatedCuentas = [nuevaCC, ...cuentas];
      StorageService.markEntityMutated('cuenta', nuevaCC.id, nuevaCC);
      CloudSyncService.saveCuentaCobro(nuevaCC);
    }
    setCuentas(updatedCuentas);
    StorageService.saveCuentas(updatedCuentas);

    // 6. Reconciliar pago en Ledger y sincronizar cotización aceptada en Supabase
    setSavingCloudLabel(`Aprobando ${cot.numero_cot}...`);
    try {
      let ledgerOk = true;
      if (abonoFinal !== (cot.abono || 0) || abonoFinal > 0 || Boolean(datosPago?.soporte_modificado)) {
        const ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: cot.id,
          numero_cot: cot.numero_cot,
          nuevoAbonoTotal: abonoFinal,
          metodo_pago: metodoPagoFinal || 'Bre-B',
          referencia_pago: referenciaFinal,
          comprobante_url: datosPago?.comprobante_url === null ? null : (comprobanteUrlFinal ?? null),
          actualizar_soporte: Boolean(datosPago?.soporte_modificado),
          cliente_id: cot.cliente?.id,
          cliente_nombre: cot.cliente?.nombre,
          origen_modulo: 'cotizacion',
          nota: `Pago en aprobación Cotización ${cot.numero_cot}: $${abonoFinal.toLocaleString('es-CO')} COP`
        });
        ledgerOk = ledgerRes.success;
      }
      const cotOk = await CloudSyncService.saveCotizacion(cotActualizada);
      markLocalMutation();
      if (!ledgerOk || !cotOk) {
        toast.warning(`Aprobación de ${cot.numero_cot} guardada localmente; pendiente de sincronizar (usa "Reintentar").`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }

    runAlertAutoCloseReconciliation({
      cotizaciones: updatedCots,
      ordenes: updatedOTs,
      cuentas: updatedCuentas
    });

    // 7. Redirigir a vista de taller si corresponde
    if (redirigirTaller) {
      setActiveTab('workflow');
    }
    requestScrollToPageTop('smooth');
  };

  // Actualizar solo el pago de una Cotización (reflejo inmediato en Facturada, Cobranzas y Libro)
  const handleActualizarPagoCotizacion = async (cotId: string, datosPago: DatosPagoRegistro) => {
    markLocalMutation();
    const targetCot = cotizaciones.find(c => c.id === cotId);
    if (!targetCot) return;

    const nowIso = new Date().toISOString();
    const referenciaFinal =
      datosPago.referencia_pago !== undefined ? datosPago.referencia_pago : targetCot.referencia_pago;
    const comprobanteUrlFinal =
      datosPago.comprobante_url === null
        ? undefined
        : (datosPago.comprobante_url ?? targetCot.comprobante_url);
    const comprobanteFinal =
      referenciaFinal || datosPago.comprobante_pago || comprobanteUrlFinal || targetCot.comprobante_pago;
    const nuevoEstadoComercial = resolveCotizacionEstadoTrasPago(
      targetCot.estado,
      targetCot.total,
      datosPago.saldo_pendiente,
      false
    );

    const cotActualizada: Cotizacion = {
      ...targetCot,
      ultima_actividad_at: nowIso,
      estado: nuevoEstadoComercial,
      estado_pago: datosPago.estado_pago,
      abono: datosPago.abono,
      saldo_pendiente: datosPago.saldo_pendiente,
      metodo_pago: datosPago.metodo_pago,
      referencia_pago: referenciaFinal,
      comprobante_url: comprobanteUrlFinal,
      comprobante_pago: comprobanteFinal
    };

    const updatedCots = cotizaciones.map(c => c.id === cotId ? cotActualizada : c);
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);

    // Actualizar OTs asociadas de forma armónica (sin saltar etapas de Taller) y sincronizar en nube
    const matchingCotOTs = ordenes.filter(
      o => !o.pos_venta_id && (o.cotizacion_id === targetCot.id || o.cotizacion_numero === targetCot.numero_cot)
    );
    const distributedCotMap = distributeParentPaymentToOTs({
      parentTotal: targetCot.total,
      parentAbono: datosPago.abono,
      parentSaldo: datosPago.saldo_pendiente,
      parentEstadoPago: datosPago.estado_pago,
      esFiado: isEstadoPagoFiado(datosPago.estado_pago),
      metodoPago: datosPago.metodo_pago,
      referenciaPago: referenciaFinal,
      comprobanteUrl: datosPago.comprobante_url === null ? null : comprobanteUrlFinal,
      comprobantePago: comprobanteFinal,
      linkedOTs: matchingCotOTs,
      nowIso
    });
    const otsModificadas: OrdenTrabajo[] = [];
    const updatedOTs = ordenes.map(o => {
      const otUpd = distributedCotMap.get(o.id);
      if (otUpd) {
        otsModificadas.push(otUpd);
        return otUpd;
      }
      return o;
    });
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    otsModificadas.forEach(ot => StorageService.markEntityMutated('orden', ot.numero_ot, ot));

    // Actualizar o crear Cuenta de Cobro
    const ccExistente = cuentas.find(c =>
      c.cotizacion_id === targetCot.id || c.cotizacion_numero === targetCot.numero_cot
    );
    if (ccExistente) {
      const updatedCCs = cuentas.map(c =>
        c.id === ccExistente.id ? {
          ...c,
          total: targetCot.total,
          abono: datosPago.abono,
          saldo_pendiente: datosPago.saldo_pendiente,
          estado_pago: datosPago.estado_pago,
          metodo_pago: datosPago.metodo_pago || c.metodo_pago,
          referencia_pago: referenciaFinal !== undefined ? referenciaFinal : c.referencia_pago,
          comprobante_url: datosPago.comprobante_url === null ? undefined : (comprobanteUrlFinal || c.comprobante_url)
        } : c
      );
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      const ccActualizada = updatedCCs.find(c => c.id === ccExistente.id);
      if (ccActualizada) {
        StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
        CloudSyncService.saveCuentaCobro(ccActualizada);
      }
    } else if (datosPago.estado_pago !== 'Pendiente') {
      const nuevaCC: CuentaCobro = {
        id: `cc-${Date.now()}`,
        numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
        cotizacion_id: targetCot.id,
        cotizacion_numero: targetCot.numero_cot,
        cliente: targetCot.cliente,
        fecha_emision: new Date().toISOString().slice(0, 10),
        items_resumen: targetCot.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || 'Piezas 3D',
        total: targetCot.total,
        abono: datosPago.abono,
        saldo_pendiente: datosPago.saldo_pendiente,
        estado_pago: datosPago.estado_pago,
        metodo_pago: datosPago.metodo_pago,
        referencia_pago: referenciaFinal,
        comprobante_url: comprobanteUrlFinal
      };
      const updatedCCs = [nuevaCC, ...cuentas];
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      StorageService.markEntityMutated('cuenta', nuevaCC.id, nuevaCC);
      CloudSyncService.saveCuentaCobro(nuevaCC);
    }

    const debeReconciliarLedger =
      Math.round(Number(datosPago.abono) || 0) !== Math.round(Number(targetCot.abono) || 0) ||
      Boolean(datosPago.soporte_modificado);

    setSavingCloudLabel(`Guardando pago ${targetCot.numero_cot}...`);
    try {
      const ledgerRes = debeReconciliarLedger
        ? await CloudSyncService.reconciliarPagoEnLedger({
            cotizacion_id: targetCot.id,
            numero_cot: targetCot.numero_cot,
            orden_trabajo_id: otsModificadas[0]?.id,
            numero_ot: otsModificadas[0]?.numero_ot,
            nuevoAbonoTotal: Number(datosPago.abono) || 0,
            metodo_pago: datosPago.metodo_pago || 'Bre-B',
            referencia_pago: referenciaFinal,
            comprobante_url: datosPago.comprobante_url === null ? null : (comprobanteUrlFinal ?? null),
            actualizar_soporte: Boolean(datosPago.soporte_modificado),
            cliente_id: targetCot.cliente?.id,
            cliente_nombre: targetCot.cliente?.nombre,
            origen_modulo: 'cotizacion',
            nota: `Actualización de pago en Cotización ${targetCot.numero_cot}: $${(Number(datosPago.abono) || 0).toLocaleString('es-CO')} COP`
          })
        : { success: true };
      const cotOk = await CloudSyncService.saveCotizacion(cotActualizada);
      const otResults = await Promise.all(otsModificadas.map(ot => CloudSyncService.saveOrdenTrabajoDetailed(ot)));
      const otFailed = otResults.some(r => !r.success);
      markLocalMutation();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation({ cotizaciones: updatedCots, ordenes: updatedOTs });
      if (!ledgerRes.success || !cotOk || otFailed) {
        toast.warning(`Pago de ${targetCot.numero_cot} guardado localmente. Sincronización pendiente (usa "Reintentar").`);
      } else {
        toast.success(
          nuevoEstadoComercial === 'Facturada'
            ? `Pago en ${targetCot.numero_cot} liquidado 100% y marcado como Facturada.`
            : `Pago en ${targetCot.numero_cot} actualizado y sincronizado.`
        );
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  return {
    handleAprobarCotizacion,
    handleActualizarPagoCotizacion
  };
}
