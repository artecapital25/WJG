import React from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { generarConsecutivoPOS } from '../../services/posService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { calcularAjusteStockEdicionPOS, ETAPAS_OT_EN_PRODUCCION, evaluarPoliticaCancelacionOT } from '../../services/inventoryDeductionHelper';
import { registrarHorasEnMaquina } from '../../services/printerHorometerService';
import { descontarMaterialesDeOTsHelper } from './revertirMaterialesDeOTs';
import { isEstadoPagoFiado, resolveFiadoFechaPrometida } from '../../services/operationalRulesService';
import { syncVentaDeliveryFromDeliveredOTs } from '../../utils/posItemsHelper';
import { reconcileParentPaymentFromOT } from '../../utils/paymentSyncHelper';
import { otMatchesVenta } from '../../components/cuentasCobro/cuentasCobroUtils';
import { DEFAULT_WORKSHOP_OPERATOR, normalizeOwnerName, resolveOwnerId } from '../../utils/salesOwnership';
import { resolveCotizacionEstadoTrasPago } from '../../components/payments/paymentModalState';
import { isCotizacionClosed, isVentaExpressClosed } from '../../utils/orderClosureHelper';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { ProductoStock, Resina, Filamento, Insumo, Maquina, ConfiguracionTaller, Cotizacion, OrdenTrabajo, CuentaCobro, EstadoOT, EstadoCotizacion, EstadoPago, VentaExpress, TratamientoAbonoOT } from '../../types';

export interface UseTallerHandlersParams {
  activeOperator: string;
  currentUser: { id: string; nombre: string; rol: string };
  usuariosTaller: UsuarioTaller[];
  ordenes: OrdenTrabajo[];
  cotizaciones: Cotizacion[];
  cuentas: CuentaCobro[];
  ventasExpress: VentaExpress[];
  productosStock: ProductoStock[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  maquinas: Maquina[];
  config: ConfiguracionTaller;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setCotizaciones: React.Dispatch<React.SetStateAction<Cotizacion[]>>;
  setCuentas: React.Dispatch<React.SetStateAction<CuentaCobro[]>>;
  setVentasExpress: React.Dispatch<React.SetStateAction<VentaExpress[]>>;
  setProductosStock: React.Dispatch<React.SetStateAction<ProductoStock[]>>;
  setResinas: React.Dispatch<React.SetStateAction<Resina[]>>;
  setFilamentos: React.Dispatch<React.SetStateAction<Filamento[]>>;
  setInsumos: React.Dispatch<React.SetStateAction<Insumo[]>>;
  setMaquinas: React.Dispatch<React.SetStateAction<Maquina[]>>;
  setSavingCloudLabel: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingOutboxCount: React.Dispatch<React.SetStateAction<number>>;
  markLocalMutation: (entity?: string) => void;
  dispararAlertasStockBajo: (afectados: {
    resinasAfectadas?: Resina[];
    filamentosAfectados?: Filamento[];
    insumosAfectados?: Insumo[];
    origenNota?: string;
  }) => void;
  runAlertAutoCloseReconciliation: (overrides?: {
    cotizaciones?: Cotizacion[];
    ventasExpress?: VentaExpress[];
    cuentas?: CuentaCobro[];
    ordenes?: OrdenTrabajo[];
  }) => Promise<void>;
}

export function useTallerHandlers({
  activeOperator,
  currentUser,
  usuariosTaller,
  ordenes,
  cotizaciones,
  cuentas,
  ventasExpress,
  productosStock,
  resinas,
  filamentos,
  insumos,
  maquinas,
  config,
  setOrdenes,
  setCotizaciones,
  setCuentas,
  setVentasExpress,
  setProductosStock,
  setResinas,
  setFilamentos,
  setInsumos,
  setMaquinas,
  setSavingCloudLabel,
  setPendingOutboxCount,
  markLocalMutation,
  dispararAlertasStockBajo,
  runAlertAutoCloseReconciliation
}: UseTallerHandlersParams) {
  // Actualizar Estado de OT con Descuento Automático de Inventario y Rollback ante rechazo DB
  const handleUpdateEstadoOT = (
    otId: string,
    nuevoEstado: EstadoOT,
    extraUpdates?: Partial<OrdenTrabajo>,
    options?: { fechaPrometidaFiado?: string }
  ) => {
    markLocalMutation('orden');
    const prevOrdenes = ordenes;
    const targetOT = ordenes.find(o => o.id === otId);
    if (!targetOT) return;

    const shouldDeductStock = ETAPAS_OT_EN_PRODUCCION.includes(nuevoEstado) && !targetOT.inventario_descontado;
    const etapasPostImpresion: readonly EstadoOT[] = ['Curado', 'Pintura y Armado', 'Control de Calidad', 'Listo para Entrega', 'Entregado'];
    const shouldRegisterHorometer =
      etapasPostImpresion.includes(nuevoEstado) &&
      !targetOT.horometro_registrado &&
      (Number(targetOT.tiempo_impresion_min) > 0 || (targetOT.maquinas_involucradas?.length ?? 0) > 0);

    const aplicarDescuentoInventarioOT = (otRef: OrdenTrabajo) => {
      descontarMaterialesDeOTsHelper([otRef], {
        resinas,
        filamentos,
        insumos,
        setResinas,
        setFilamentos,
        setInsumos,
        dispararAlertasStockBajo,
        origenNota: otRef.numero_ot
      });
    };

    const pasaAFiado = isEstadoPagoFiado(extraUpdates?.estado_pago);
    const updated = ordenes.map(o => {
      if (o.id === otId) {
        return {
          ...o,
          ...(extraUpdates || {}),
          estado: nuevoEstado,
          operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
          ultima_actividad_at: new Date().toISOString(),
          inventario_descontado: o.inventario_descontado || shouldDeductStock,
          horometro_registrado: o.horometro_registrado || shouldRegisterHorometer
        };
      }
      if (pasaAFiado) {
        const esHermana =
          (targetOT.pos_venta_id && o.pos_venta_id === targetOT.pos_venta_id) ||
          (targetOT.grupo_vinculado_id && o.grupo_vinculado_id === targetOT.grupo_vinculado_id) ||
          (targetOT.cotizacion_id && o.cotizacion_id === targetOT.cotizacion_id) ||
          (targetOT.cotizacion_numero && !targetOT.cotizacion_numero.startsWith('RAPIDA-') && o.cotizacion_numero === targetOT.cotizacion_numero);
        const saldoHermana = o.saldo_pendiente ?? Math.max(0, (o.precio_cobrado || 0) - (o.abono || 0));
        if (esHermana && o.estado_pago !== 'Pagado Total' && saldoHermana > 0 && !isEstadoPagoFiado(o.estado_pago)) {
          return {
            ...o,
            estado_pago: 'Fiado / Crédito' as EstadoPago,
            ultima_actividad_at: new Date().toISOString()
          };
        }
      }
      return o;
    });

    setOrdenes(updated);
    StorageService.saveOrdenes(updated);

    const updatedTargetOT = updated.find(o => o.id === otId);
    if (updatedTargetOT) {
      StorageService.markEntityMutated('orden', updatedTargetOT.numero_ot, updatedTargetOT);

      // Si se autorizó paso a Fiado / Crédito desde Taller, propagarlo a todas las OTs hermanas, cotización, cuenta y venta POS vinculadas
      if (pasaAFiado) {
        const otsHermanasPropagadas = updated.filter(o => {
          if (o.id === otId) return false;
          const esHermana =
            (updatedTargetOT.pos_venta_id && o.pos_venta_id === updatedTargetOT.pos_venta_id) ||
            (updatedTargetOT.grupo_vinculado_id && o.grupo_vinculado_id === updatedTargetOT.grupo_vinculado_id) ||
            (updatedTargetOT.cotizacion_id && o.cotizacion_id === updatedTargetOT.cotizacion_id) ||
            (updatedTargetOT.cotizacion_numero && !updatedTargetOT.cotizacion_numero.startsWith('RAPIDA-') && o.cotizacion_numero === updatedTargetOT.cotizacion_numero);
          return esHermana && isEstadoPagoFiado(o.estado_pago);
        });
        otsHermanasPropagadas.forEach(h => {
          StorageService.markEntityMutated('orden', h.numero_ot, h);
          CloudSyncService.saveOrdenTrabajo(h);
        });

        if (updatedTargetOT.cotizacion_id || updatedTargetOT.cotizacion_numero) {
          const cotMatch = cotizaciones.find(
            c =>
              (updatedTargetOT.cotizacion_id && c.id === updatedTargetOT.cotizacion_id) ||
              (updatedTargetOT.cotizacion_numero && c.numero_cot === updatedTargetOT.cotizacion_numero)
          );
          if (cotMatch && cotMatch.estado_pago !== 'Pagado Total' && !isEstadoPagoFiado(cotMatch.estado_pago)) {
            const cotUpd: Cotizacion = {
              ...cotMatch,
              estado_pago: 'Fiado / Crédito',
              ultima_actividad_at: new Date().toISOString()
            };
            const nextCots = cotizaciones.map(c => (c.id === cotMatch.id ? cotUpd : c));
            setCotizaciones(nextCots);
            StorageService.saveCotizaciones(nextCots);
            StorageService.markEntityMutated('cotizacion', cotUpd.numero_cot, cotUpd);
            CloudSyncService.saveCotizacion(cotUpd);
          }
        }

        const ccMatch = cuentas.find(
          cc =>
            cc.id === updatedTargetOT.id ||
            (updatedTargetOT.cotizacion_id && cc.cotizacion_id === updatedTargetOT.cotizacion_id) ||
            (updatedTargetOT.cotizacion_numero && cc.cotizacion_numero === updatedTargetOT.cotizacion_numero)
        );
        if (ccMatch && ccMatch.estado_pago !== 'Pagado Total' && !isEstadoPagoFiado(ccMatch.estado_pago)) {
          const ccUpd: CuentaCobro = { ...ccMatch, estado_pago: 'Fiado / Crédito' };
          const nextCCs = cuentas.map(c => (c.id === ccMatch.id ? ccUpd : c));
          setCuentas(nextCCs);
          StorageService.saveCuentas(nextCCs);
          StorageService.markEntityMutated('cuenta', ccUpd.id, ccUpd);
          CloudSyncService.saveCuentaCobro(ccUpd);
        }

        const posMatch = ventasExpress.find(v => otMatchesVenta(updatedTargetOT, v));
        if (posMatch && posMatch.estado_pago !== 'Pagado Total' && (!isEstadoPagoFiado(posMatch.estado_pago, posMatch.es_fiado) || !posMatch.fecha_prometida_pago)) {
          const fechaFiado = resolveFiadoFechaPrometida(
            options?.fechaPrometidaFiado || posMatch.fecha_prometida_pago
          );
          const posUpd: VentaExpress = {
            ...posMatch,
            es_fiado: true,
            estado_pago: 'Fiado / Crédito',
            fecha_prometida_pago: posMatch.saldo_pendiente > 0 ? fechaFiado : posMatch.fecha_prometida_pago,
            ultima_actividad_at: new Date().toISOString()
          };
          const nextVentas = ventasExpress.map(v => (v.id === posMatch.id ? posUpd : v));
          setVentasExpress(nextVentas);
          StorageService.saveVentasExpress(nextVentas);
          StorageService.markEntityMutated('venta', posUpd.id, posUpd);
          CloudSyncService.saveVentaExpress(posUpd);
        }
      }

      setSavingCloudLabel(`Guardando ${updatedTargetOT.numero_ot}...`);
      CloudSyncService.saveOrdenTrabajoDetailed(updatedTargetOT)
        .then(res => {
          if (res.success) {
            // Descontar inventario físico SOLO cuando Supabase confirma la transición de etapa
            if (shouldDeductStock) {
              aplicarDescuentoInventarioOT(updatedTargetOT);
            }
            // Registrar horas en horómetro de impresoras (y alertas preventivas FEP / LCD / Boquillas)
            if (shouldRegisterHorometer) {
              const baseMaquinas = StorageService.getMaquinas().length > 0 ? StorageService.getMaquinas() : maquinas;
              const { maquinasActualizadas, afectadas, alertasNuevas } = registrarHorasEnMaquina(baseMaquinas, {
                maquinaNombre: updatedTargetOT.maquina_nombre,
                maquinasInvolucradas: updatedTargetOT.maquinas_involucradas?.map(mi => ({
                  nombre: mi.maquina_nombre,
                  tiempo_min: mi.tiempo_min
                })),
                tiempoMinutos: updatedTargetOT.tiempo_impresion_min || 0,
                cantidad: updatedTargetOT.cantidad || 1
              });
              if (afectadas.length > 0) {
                setMaquinas(maquinasActualizadas);
                StorageService.saveMaquinas(maquinasActualizadas);
                afectadas.forEach(m => {
                  void CloudSyncService.saveMaquina(m);
                });
                alertasNuevas.forEach(al => {
                  toast.warning(
                    `⚠️ Mantenimiento en ${al.maquinaNombre}: ${al.repuestoNombre} al ${al.porcentajeUso}% (${al.horasUsadas}/${al.vidaUtil} h).`
                  );
                });
              }
            }
            StorageService.clearEntityMutation('orden', updatedTargetOT.numero_ot);
            StorageService.clearEntityMutation('orden', updatedTargetOT.id);
            markLocalMutation('orden');
            if (nuevoEstado === 'Entregado') {
              toast.success(`🎉 Orden ${updatedTargetOT.numero_ot} entregada y archivada en el historial.`);
              runAlertAutoCloseReconciliation({ ordenes: updated });

              // Sincronizar entrega en Venta POS Express vinculada (si existe)
              const posMatch = ventasExpress.find(v => otMatchesVenta(updatedTargetOT, v));
              if (posMatch) {
                const { updatedVenta, changed } = syncVentaDeliveryFromDeliveredOTs(posMatch, updated);
                if (changed) {
                  const ajustesStockSync = calcularAjusteStockEdicionPOS(posMatch, updatedVenta);
                  if (ajustesStockSync.length > 0) {
                    const ajMap = new Map<string, number>();
                    ajustesStockSync.forEach(a => ajMap.set(a.productoId, (ajMap.get(a.productoId) || 0) + a.deltaStock));
                    const nowIsoSync = new Date().toISOString();
                    const nextStock = productosStock.map(p => {
                      const d = ajMap.get(p.id);
                      return d ? { ...p, stock_actual: Math.max(0, (p.stock_actual || 0) + d), fecha_actualizacion: nowIsoSync } : p;
                    });
                    setProductosStock(nextStock);
                    StorageService.saveProductosStock(nextStock);
                    ajMap.forEach((_, pid) => {
                      const prodUpd = nextStock.find(p => p.id === pid);
                      if (prodUpd) CloudSyncService.saveProductoStock(prodUpd);
                    });
                  }

                  const nextVentas = ventasExpress.map(v => (v.id === updatedVenta.id ? updatedVenta : v));
                  setVentasExpress(nextVentas);
                  StorageService.saveVentasExpress(nextVentas);
                  StorageService.markEntityMutated('venta', updatedVenta.id, updatedVenta);
                  CloudSyncService.saveVentaExpress(updatedVenta).then(saveRes => {
                    if (saveRes?.success) {
                      StorageService.clearEntityMutation('venta', updatedVenta.id);
                      StorageService.clearEntityMutation('venta', updatedVenta.numero_venta);
                    }
                  });

                  if (isVentaExpressClosed(updatedVenta, updated)) {
                    toast.success(`📦 Venta ${updatedVenta.numero_venta} pagada y entregada al 100% — movida a Entregados y Cancelados.`);
                  } else if ((updatedVenta.saldo_pendiente || 0) > 0) {
                    toast.info(`📦 Entrega actualizada en ${updatedVenta.numero_venta} (permanece en POS por saldo pendiente de $${Number(updatedVenta.saldo_pendiente).toLocaleString('es-CO')} COP).`);
                  } else {
                    const otsPend = updated
                      .filter(o => otMatchesVenta(o, updatedVenta) && o.estado !== 'Entregado')
                      .map(o => `${o.numero_ot} (${o.estado})`);
                    toast.info(
                      otsPend.length > 0
                        ? `📦 Entrega actualizada en ${updatedVenta.numero_venta} (pagada 100%, permanece activa mientras finalizan en Taller: ${otsPend.join(', ')}).`
                        : `📦 Entrega actualizada en ${updatedVenta.numero_venta}.`
                    );
                  }
                }
              }

              // Notificar si una Cotización vinculada quedó 100% entregada y pagada
              if (updatedTargetOT.cotizacion_id || updatedTargetOT.cotizacion_numero) {
                const cotMatch = cotizaciones.find(
                  c =>
                    (updatedTargetOT.cotizacion_id && c.id === updatedTargetOT.cotizacion_id) ||
                    (updatedTargetOT.cotizacion_numero && c.numero_cot === updatedTargetOT.cotizacion_numero)
                );
                if (cotMatch && isCotizacionClosed(cotMatch, updated)) {
                  toast.success(`📦 Cotización ${cotMatch.numero_cot} completada 100% — movida a Entregados y Cancelados.`);
                }
              }
            }
          } else if (res.isBusinessError) {
            setOrdenes(prevOrdenes);
            StorageService.saveOrdenes(prevOrdenes);
            StorageService.clearEntityMutation('orden', updatedTargetOT.numero_ot);
            StorageService.clearEntityMutation('orden', updatedTargetOT.id);
            toast.error(`⛔ No se pudo avanzar ${updatedTargetOT.numero_ot}: ${res.error || 'Bloqueado por regla de pago'}`);
          } else {
            markLocalMutation('orden');
            toast.warning(`⚠️ ${updatedTargetOT.numero_ot} guardada localmente; usa "Reintentar" al recuperar señal.`);
          }
        })
        .finally(() => {
          setSavingCloudLabel(null);
          setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
        });
    }
  };

  // Handler para Crear Orden Rápida desde Tarifario Express (vinculación bidireccional inmediata sin contaminar cotizacion_id)
  const handleCrearOrdenRapida = (nuevaOT: OrdenTrabajo, crearCobroPOS?: boolean) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const ownerCanonico = normalizeOwnerName(nuevaOT.vendedor_responsable) || normalizeOwnerName(activeOperator) || '';
    const ownerId = nuevaOT.vendedor_responsable_id || resolveOwnerId(ownerCanonico, usuariosTaller) || currentUser?.id;
    let otFinal: OrdenTrabajo = {
      ...nuevaOT,
      operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
      vendedor_responsable: ownerCanonico || undefined,
      vendedor_responsable_id: ownerId,
      ultima_actividad_at: nowIso
    };
    let nuevaVenta: VentaExpress | null = null;

    if (crearCobroPOS) {
      const precioEstimado = otFinal.altura_cm_tarifario ? (otFinal.altura_cm_tarifario * 10000) : (otFinal.precio_cobrado || 80000);
      const ventaId = `pos-${Date.now()}`;
      const numVenta = generarConsecutivoPOS(ventasExpress, ordenes);

      nuevaVenta = {
        id: ventaId,
        numero_venta: numVenta,
        ot_id: otFinal.id,
        ot_numero: otFinal.numero_ot,
        nombre_producto: otFinal.item_nombre,
        cliente_nombre: otFinal.cliente_nombre,
        cliente_telefono: otFinal.cliente_telefono,
        total: precioEstimado,
        abono: otFinal.abono || 0,
        saldo_pendiente: Math.max(0, precioEstimado - (otFinal.abono || 0)),
        estado_pago: otFinal.estado_pago || 'Pendiente',
        fecha_venta: new Date().toISOString().slice(0, 10),
        foto_url: otFinal.imagen_url || '',
        notas: `Proyecto Rápido ${otFinal.numero_ot}`,
        creado_por: ownerCanonico,
        creado_por_id: ownerId,
        ultima_actividad_at: nowIso
      };

      otFinal.pos_venta_id = ventaId;
      otFinal.cotizacion_numero = numVenta;
    }

    const updatedOTs = [otFinal, ...ordenes];
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    StorageService.markEntityMutated('orden', otFinal.numero_ot, otFinal);
    CloudSyncService.saveOrdenTrabajo(otFinal).then(() => markLocalMutation());

    if (nuevaVenta) {
      const updatedVentas = [nuevaVenta, ...ventasExpress];
      setVentasExpress(updatedVentas);
      StorageService.saveVentasExpress(updatedVentas);
      StorageService.markEntityMutated('venta', nuevaVenta.id, nuevaVenta);
      CloudSyncService.saveVentaExpress(nuevaVenta).then(() => markLocalMutation());
    }
  };


  const handleActualizarOT = async (otActualizadaInput: OrdenTrabajo) => {
    markLocalMutation();
    const prevOT = ordenes.find(o => o.id === otActualizadaInput.id);
    const otActualizada: OrdenTrabajo = {
      ...otActualizadaInput,
      operador_asignado: !otActualizadaInput.operador_asignado || ['Operador 3D', 'Juan (Taller)'].includes(otActualizadaInput.operador_asignado)
        ? DEFAULT_WORKSHOP_OPERATOR
        : otActualizadaInput.operador_asignado,
      ultima_actividad_at: new Date().toISOString()
    };

    // 1. Actualizar únicamente esta OT (en lotes multi-OT cada OT conserva su propio abono;
    //    el consolidado total se propaga automáticamente a su Cotización o POS padre).
    const updated = ordenes.map(o => (o.id === otActualizada.id ? otActualizada : o));
    setOrdenes(updated);
    StorageService.saveOrdenes(updated);
    StorageService.markEntityMutated('orden', otActualizada.numero_ot, otActualizada);

    // 2. Sincronizar en la cotización padre (SOLO si la OT NO pertenece a un POS Express)
    let cotMatchActualizada: Cotizacion | null = null;
    if (!otActualizada.pos_venta_id && (otActualizada.cotizacion_numero || otActualizada.cotizacion_id)) {
      const cotMatch = cotizaciones.find(
        c =>
          (otActualizada.cotizacion_id && c.id === otActualizada.cotizacion_id) ||
          (otActualizada.cotizacion_numero && c.numero_cot === otActualizada.cotizacion_numero)
      );
      if (cotMatch) {
        const siblingCotOTs = updated.filter(
          o => !o.pos_venta_id && (o.cotizacion_id === cotMatch.id || (cotMatch.numero_cot && o.cotizacion_numero === cotMatch.numero_cot))
        );
        const recCot = otActualizada.estado_pago
          ? reconcileParentPaymentFromOT({
              updatedOT: otActualizada,
              prevOT,
              siblingOTs: siblingCotOTs,
              parentTotal: cotMatch.total,
              parentPrevAbono: cotMatch.abono || 0,
              parentEsFiado: isEstadoPagoFiado(cotMatch.estado_pago),
              parentEstadoPago: cotMatch.estado_pago
            })
          : null;

        let updatedItems = cotMatch.items;
        if (otActualizada.enlaces_compra) {
          updatedItems = cotMatch.items.map(it => {
            if (it.nombre_item?.toLowerCase().trim() === otActualizada.item_nombre?.toLowerCase().trim()) {
              return { ...it, enlaces_compra: otActualizada.enlaces_compra };
            }
            return it;
          });
        }

        const cotUpd: Cotizacion = {
          ...cotMatch,
          items: updatedItems,
          estado: recCot
            ? resolveCotizacionEstadoTrasPago(cotMatch.estado, cotMatch.total, recCot.saldo_pendiente, false)
            : cotMatch.estado,
          estado_pago: recCot ? recCot.estado_pago : cotMatch.estado_pago,
          abono: recCot ? recCot.abono : cotMatch.abono,
          saldo_pendiente: recCot ? recCot.saldo_pendiente : cotMatch.saldo_pendiente,
          metodo_pago: otActualizada.metodo_pago || cotMatch.metodo_pago,
          referencia_pago: otActualizada.referencia_pago !== undefined ? otActualizada.referencia_pago : cotMatch.referencia_pago,
          comprobante_url: otActualizada.comprobante_url !== undefined ? otActualizada.comprobante_url : cotMatch.comprobante_url,
          comprobante_pago: otActualizada.comprobante_pago || cotMatch.comprobante_pago
        };
        cotMatchActualizada = cotUpd;
        const updatedCots = cotizaciones.map(c => (c.id === cotMatch.id ? cotUpd : c));
        setCotizaciones(updatedCots);
        StorageService.saveCotizaciones(updatedCots);
        StorageService.markEntityMutated('cotizacion', cotUpd.numero_cot, cotUpd);
        CloudSyncService.saveCotizacion(cotUpd);

        // 3. Sincronizar Cuenta de Cobro de la cotización
        if (recCot) {
          const ccMatch = cuentas.find(
            cc =>
              cc.id === otActualizada.id ||
              (cotMatch.id && cc.cotizacion_id === cotMatch.id) ||
              (cotMatch.numero_cot && cc.cotizacion_numero === cotMatch.numero_cot)
          );
          if (ccMatch) {
            const esCCIndividual = ccMatch.id === otActualizada.id && siblingCotOTs.length > 1;
            const ccActualizada: CuentaCobro = {
              ...ccMatch,
              abono: esCCIndividual ? (otActualizada.abono ?? ccMatch.abono) : recCot.abono,
              saldo_pendiente: esCCIndividual ? (otActualizada.saldo_pendiente ?? ccMatch.saldo_pendiente) : recCot.saldo_pendiente,
              estado_pago: esCCIndividual ? (otActualizada.estado_pago || ccMatch.estado_pago) : recCot.estado_pago,
              metodo_pago: otActualizada.metodo_pago || ccMatch.metodo_pago,
              referencia_pago: otActualizada.referencia_pago !== undefined ? otActualizada.referencia_pago : ccMatch.referencia_pago,
              comprobante_url: otActualizada.comprobante_url !== undefined ? otActualizada.comprobante_url : ccMatch.comprobante_url
            };
            const updatedCCs = cuentas.map(cc => (cc.id === ccMatch.id ? ccActualizada : cc));
            setCuentas(updatedCCs);
            StorageService.saveCuentas(updatedCCs);
            StorageService.markEntityMutated('cuenta', ccActualizada.id, ccActualizada);
            CloudSyncService.saveCuentaCobro(ccActualizada);
          }
        }
      }
    }

    // 4. Sincronizar en la Venta Express de POS vinculada (si la OT proviene de POS)
    let ventaMatchActualizada: VentaExpress | null = null;
    if (otActualizada.pos_venta_id || otActualizada.numero_ot) {
      const ventaMatch = ventasExpress.find(v => otMatchesVenta(otActualizada, v));

      if (ventaMatch && otActualizada.estado_pago) {
        const siblingPosOTs = updated.filter(o => otMatchesVenta(o, ventaMatch));
        const recPos = reconcileParentPaymentFromOT({
          updatedOT: otActualizada,
          prevOT,
          siblingOTs: siblingPosOTs,
          parentTotal: ventaMatch.total,
          parentPrevAbono: ventaMatch.abono || 0,
          parentEsFiado: ventaMatch.es_fiado,
          parentEstadoPago: ventaMatch.estado_pago
        });
        const vUpd: VentaExpress = {
          ...ventaMatch,
          abono: recPos.abono,
          saldo_pendiente: recPos.saldo_pendiente,
          es_fiado: recPos.es_fiado,
          estado_pago: recPos.estado_pago,
          fecha_prometida_pago: recPos.es_fiado
            ? resolveFiadoFechaPrometida(ventaMatch.fecha_prometida_pago)
            : (recPos.saldo_pendiente > 0 ? ventaMatch.fecha_prometida_pago : undefined),
          metodo_pago: otActualizada.metodo_pago || ventaMatch.metodo_pago,
          referencia_pago: otActualizada.referencia_pago !== undefined ? otActualizada.referencia_pago : ventaMatch.referencia_pago,
          comprobante_url: otActualizada.comprobante_url !== undefined ? otActualizada.comprobante_url : ventaMatch.comprobante_url
        };
        ventaMatchActualizada = vUpd;
        const updatedVentas = ventasExpress.map(v => (v.id === ventaMatch.id ? vUpd : v));
        setVentasExpress(updatedVentas);
        StorageService.saveVentasExpress(updatedVentas);
        StorageService.markEntityMutated('venta', vUpd.id, vUpd);
      }
    }

    setSavingCloudLabel(`Guardando ${otActualizada.numero_ot}...`);
    try {
      // 5. Reconciliar Ledger Central (abonos_pagos) si el abono cambió o cambió el soporte/referencia
      const nuevoAbonoOT = Number(otActualizada.abono) || 0;
      const prevAbonoOT = Number(prevOT?.abono) || 0;
      const soporteCambioOT =
        (otActualizada.referencia_pago || '') !== (prevOT?.referencia_pago || '') ||
        (otActualizada.comprobante_url || '') !== (prevOT?.comprobante_url || '');
      let ledgerOk = true;
      if (Math.round(nuevoAbonoOT) !== Math.round(prevAbonoOT) || soporteCambioOT) {
        const nuevoAbonoLedger = ventaMatchActualizada
          ? (Number(ventaMatchActualizada.abono) || 0)
          : cotMatchActualizada
            ? (Number(cotMatchActualizada.abono) || 0)
            : nuevoAbonoOT;
        const ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: cotMatchActualizada?.id || otActualizada.cotizacion_id,
          numero_cot: cotMatchActualizada?.numero_cot || otActualizada.cotizacion_numero,
          orden_trabajo_id: otActualizada.id,
          numero_ot: otActualizada.numero_ot,
          pos_venta_id: ventaMatchActualizada?.id || otActualizada.pos_venta_id,
          numero_venta: ventaMatchActualizada?.numero_venta,
          nuevoAbonoTotal: nuevoAbonoLedger,
          metodo_pago: otActualizada.metodo_pago || 'Bre-B',
          referencia_pago: otActualizada.referencia_pago,
          comprobante_url: otActualizada.comprobante_url ?? null,
          actualizar_soporte: soporteCambioOT,
          cliente_id: otActualizada.cliente_id,
          cliente_nombre: otActualizada.cliente_nombre,
          origen_modulo: ventaMatchActualizada ? 'pos' : (cotMatchActualizada ? 'cotizacion' : 'taller'),
          nota: ventaMatchActualizada
            ? `Pago actualizado a $${nuevoAbonoLedger.toLocaleString('es-CO')} desde Taller OT ${otActualizada.numero_ot} (${ventaMatchActualizada.numero_venta})`
            : cotMatchActualizada
              ? `Pago actualizado a $${nuevoAbonoLedger.toLocaleString('es-CO')} desde Taller OT ${otActualizada.numero_ot} (Cot. ${cotMatchActualizada.numero_cot})`
              : `Pago actualizado a $${nuevoAbonoOT.toLocaleString('es-CO')} desde Taller OT ${otActualizada.numero_ot}`
        });
        ledgerOk = ledgerRes.success;
      }

      const otRes = await CloudSyncService.saveOrdenTrabajoDetailed(otActualizada);
      let ventaOk = true;
      if (ventaMatchActualizada) {
        const vRes = await CloudSyncService.saveVentaExpress(ventaMatchActualizada);
        ventaOk = Boolean(vRes?.success);
      }
      markLocalMutation('orden');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      }
      runAlertAutoCloseReconciliation({
        ordenes: updated,
        ...(ventaMatchActualizada ? { ventasExpress: ventasExpress.map(v => (v.id === ventaMatchActualizada!.id ? ventaMatchActualizada! : v)) } : {}),
        ...(cotMatchActualizada ? { cotizaciones: cotizaciones.map(c => (c.id === cotMatchActualizada!.id ? cotMatchActualizada! : c)) } : {})
      });
      if (!ledgerOk || !otRes.success || !ventaOk) {
        toast.warning(`Cambios en ${otActualizada.numero_ot} guardados localmente. Pendiente en nube (usa "Reintentar").`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
    requestScrollToPageTop('smooth');
  };

  // Handler para Eliminar o Cancelar una Orden de Trabajo (OT)
  const handleEliminarOT = (
    otId: string,
    motivo: string,
    revertirCotizacion?: boolean,
    nuevoEstadoCot?: EstadoCotizacion,
    tratamientoAbono?: TratamientoAbonoOT
  ) => {
    const otAEliminar = ordenes.find(o => o.id === otId);
    if (!otAEliminar) return;

    const tratamiento: TratamientoAbonoOT =
      tratamientoAbono ||
      (motivo.includes('Registro de prueba')
        ? 'purgar_prueba'
        : (otAEliminar.abono || 0) > 0
        ? 'retener_abono'
        : 'purgar_prueba');

    const montoAbonado =
      Number(
        otAEliminar.abono ||
          (otAEliminar.estado_pago === 'Pagado Total' ? otAEliminar.precio_cobrado || 0 : 0)
      ) || 0;

    // Regla operativa: si la OT ya entró en producción (Imprimiendo o posterior) y se cancela
    // antes de entregarse (salvo purga de prueba), se mantiene o ejecuta el descuento del material consumido.
    if (tratamiento !== 'purgar_prueba') {
      const consumosLocales = StorageService.getConsumosReales();
      const tieneConsumoDesc = consumosLocales.some(
        c => c.orden_trabajo_id === otAEliminar.id && c.descontado_de_inventario
      );
      const politica = evaluarPoliticaCancelacionOT(otAEliminar, tieneConsumoDesc);
      if (politica.debeDescontarAlCancelar) {
        descontarMaterialesDeOTsHelper([otAEliminar], {
          consumosReales: consumosLocales,
          resinas,
          filamentos,
          insumos,
          setResinas,
          setFilamentos,
          setInsumos,
          dispararAlertasStockBajo,
          origenNota: `Cancelación en producción ${otAEliminar.numero_ot}`
        });
        toast.info(
          `📦 ${otAEliminar.numero_ot} ya estaba en producción (${otAEliminar.estado}): el material consumido se descontó de bodega.`
        );
      }
    }

    // 1. Filtrar lista de órdenes de trabajo
    const updatedOTs = ordenes.filter(o => o.id !== otId);
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);

    // 2. Si es purga de prueba/duplicado, limpiar cuentas locales vinculadas
    if (tratamiento === 'purgar_prueba') {
      const updatedCuentas = cuentas.filter(cc => {
        const matchCotId = Boolean(otAEliminar.cotizacion_id && cc.cotizacion_id === otAEliminar.cotizacion_id);
        const matchCotNum = Boolean(otAEliminar.cotizacion_numero && cc.cotizacion_numero === otAEliminar.cotizacion_numero);
        const matchOtText = Boolean(otAEliminar.numero_ot && cc.items_resumen?.includes(otAEliminar.numero_ot));
        return !(matchCotId || matchCotNum || matchOtText);
      });
      if (updatedCuentas.length !== cuentas.length) {
        setCuentas(updatedCuentas);
        StorageService.saveCuentas(updatedCuentas);
      }
    }

    // 3. Ejecutar política contable de 3 vías en Supabase antes de eliminar la OT
    void (async () => {
      try {
        if (tratamiento === 'retener_abono') {
          const abonosOT = await CloudSyncService.fetchPayments({
            orden_trabajo_id: otAEliminar.id,
          });
          for (const ab of abonosOT) {
            await CloudSyncService.updateAbono(ab.id, {
              tipo_movimiento: 'RETENIDO_CANCELACION',
              nota: `[RETENIDO POR CANCELACIÓN ${otAEliminar.numero_ot}] ${motivo}`,
            });
          }
          if (abonosOT.length > 0) {
            toast.warning(`Abono retenido en caja para ${otAEliminar.numero_ot} y documentado en Libro de Recaudos.`);
          }
        } else if (tratamiento === 'devolver_abono' && montoAbonado > 0) {
          await CloudSyncService.saveEgreso({
            id:
              typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `egr_dev_${Date.now()}`,
            fecha: new Date().toISOString().slice(0, 10),
            categoria: 'DEVOLUCION_CLIENTE',
            concepto: `Devolución abono por cancelación ${otAEliminar.numero_ot} (${otAEliminar.cliente_nombre})`,
            monto: Math.round(montoAbonado),
            metodo_pago: otAEliminar.metodo_pago || 'Efectivo',
            proveedor_o_beneficiario: otAEliminar.cliente_nombre,
            registrado_por: activeOperator,
            notas: motivo,
          });
          toast.info(`Devolución de $${montoAbonado.toLocaleString('es-CO')} registrada en Egresos.`);
        } else if (tratamiento === 'purgar_prueba') {
          const purgeRes = await CloudSyncService.reconciliarPagoEnLedger({
            orden_trabajo_id: otAEliminar.id,
            numero_ot: otAEliminar.numero_ot,
            cotizacion_id: otAEliminar.cotizacion_id,
            numero_cot: otAEliminar.cotizacion_numero,
            pos_venta_id: otAEliminar.pos_venta_id,
            nuevoAbonoTotal: 0,
            nota: `Purga por eliminación de OT (${motivo})`,
          });
          if (purgeRes.success) {
            toast.info(`Registros contables asociados a ${otAEliminar.numero_ot} depurados.`);
          } else {
            toast.warning(`Purga contable de ${otAEliminar.numero_ot} en cola local (usa "Reintentar").`);
          }
        }

        await CloudSyncService.deleteOrdenTrabajo(otAEliminar.id, otAEliminar.numero_ot);
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
        window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
      } catch (err) {
        console.warn('Error ejecutando política contable al eliminar OT:', err);
      }
    })();

    // 4. Si se solicitó actualizar la cotización vinculada (ej: rechazada por cliente)
    if (revertirCotizacion && (otAEliminar.cotizacion_id || otAEliminar.cotizacion_numero)) {
      const estadoDestino = nuevoEstadoCot || 'Rechazada';
      const updatedCots = cotizaciones.map(c => {
        const matches = (otAEliminar.cotizacion_id && c.id === otAEliminar.cotizacion_id) ||
          (otAEliminar.cotizacion_numero && c.numero_cot === otAEliminar.cotizacion_numero);
        if (!matches) return c;

        const timestamp = new Date().toISOString().slice(0, 10);
        const notaCancelacion = `[${timestamp}] OT ${otAEliminar.numero_ot} cancelada (${motivo})`;
        const notasFinales = c.notas ? `${c.notas}\n${notaCancelacion}` : notaCancelacion;

        return {
          ...c,
          estado: estadoDestino,
          notas: notasFinales
        };
      });
      setCotizaciones(updatedCots);
      StorageService.saveCotizaciones(updatedCots);

      const cotAfectada = updatedCots.find(c =>
        (otAEliminar.cotizacion_id && c.id === otAEliminar.cotizacion_id) ||
        (otAEliminar.cotizacion_numero && c.numero_cot === otAEliminar.cotizacion_numero)
      );
      if (cotAfectada) {
        CloudSyncService.saveCotizacion(cotAfectada);
      }
    }
  };






  return {
    handleUpdateEstadoOT,
    handleCrearOrdenRapida,
    handleActualizarOT,
    handleEliminarOT
  };
}
