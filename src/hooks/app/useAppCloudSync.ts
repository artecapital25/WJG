import React, { useEffect } from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { GoogleCalendarService } from '../../services/googleCalendarService';
import { mergeRemoteWithLocalEntities } from '../../utils/realtimeMerge';
import { WhatsAppGatewayService } from '../../services/whatsappGatewayService';
import { DEFAULT_MESSAGE_TEMPLATES, mergeTemplatesWithDefaults } from '../../features/messagingTemplates';
import { otMatchesVenta } from '../../components/cuentasCobro/cuentasCobroUtils';
import type {
  CalendarEvent,
  Cliente,
  ConfiguracionTaller,
  ConsumoRealProduccion,
  Cotizacion,
  CuentaCobro,
  CuponDescuento,
  EstadoPago,
  Filamento,
  GoogleCalendarStatus,
  HerramientaLink,
  Insumo,
  Maquina,
  OrdenTrabajo,
  Personal,
  PlantillaMensaje,
  ProductoStock,
  Proveedor,
  RegistroProduccionInterna,
  Resina,
  SolicitudInsumo,
  TareaEquipo,
  TarifaTamano,
  TarifarioCategoria,
  VentaExpress
} from '../../types';

export interface UseAppCloudSyncParams {
  canLoadStaffData: boolean;
  isUuidStrict: (str?: string) => boolean;
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  maquinas: Maquina[];
  config: ConfiguracionTaller;
  syncCloudDataRef: React.MutableRefObject<(() => Promise<void>) | null>;
  isSyncingCloudRef: React.MutableRefObject<boolean>;
  lastFullSyncAtRef: React.MutableRefObject<number>;
  lastLocalMutationRef: React.MutableRefObject<number>;
  lastEntityMutationRef: React.MutableRefObject<Record<string, number>>;
  lastActivityToastRef: React.MutableRefObject<Record<string, number>>;
  realtimeStatusRef: React.MutableRefObject<'live' | 'reconnecting' | 'offline'>;
  rescuedLocalCotsRef: React.MutableRefObject<Set<string>>;
  recalcularCotizacionesNoAceptadasRef: React.MutableRefObject<
    (
      nextResinas: Resina[],
      nextFilamentos: Filamento[],
      nextInsumos: Insumo[],
      nextMaquinas: Maquina[],
      nextPersonal: Personal[],
      nextConfig: ConfiguracionTaller
    ) => void
  >;
  setResinas: React.Dispatch<React.SetStateAction<Resina[]>>;
  setFilamentos: React.Dispatch<React.SetStateAction<Filamento[]>>;
  setProduccionesInternas: React.Dispatch<React.SetStateAction<RegistroProduccionInterna[]>>;
  setInsumos: React.Dispatch<React.SetStateAction<Insumo[]>>;
  setMaquinas: React.Dispatch<React.SetStateAction<Maquina[]>>;
  setPersonal: React.Dispatch<React.SetStateAction<Personal[]>>;
  setClientes: React.Dispatch<React.SetStateAction<Cliente[]>>;
  setProveedores: React.Dispatch<React.SetStateAction<Proveedor[]>>;
  setConfig: React.Dispatch<React.SetStateAction<ConfiguracionTaller>>;
  setTarifarioCategorias: React.Dispatch<React.SetStateAction<TarifarioCategoria[]>>;
  setTarifasTamanos: React.Dispatch<React.SetStateAction<TarifaTamano[]>>;
  setProductosStock: React.Dispatch<React.SetStateAction<ProductoStock[]>>;
  setCotizaciones: React.Dispatch<React.SetStateAction<Cotizacion[]>>;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setCuentas: React.Dispatch<React.SetStateAction<CuentaCobro[]>>;
  setVentasExpress: React.Dispatch<React.SetStateAction<VentaExpress[]>>;
  setTareas: React.Dispatch<React.SetStateAction<TareaEquipo[]>>;
  setSolicitudesInsumos: React.Dispatch<React.SetStateAction<SolicitudInsumo[]>>;
  setConsumosReales: React.Dispatch<React.SetStateAction<ConsumoRealProduccion[]>>;
  setHerramientas: React.Dispatch<React.SetStateAction<HerramientaLink[]>>;
  setCalendarEvents: React.Dispatch<React.SetStateAction<CalendarEvent[]>>;
  setPlantillasMensajes: React.Dispatch<React.SetStateAction<PlantillaMensaje[]>>;
  setCupones: React.Dispatch<React.SetStateAction<CuponDescuento[]>>;
  setGoogleCalendarStatus: React.Dispatch<React.SetStateAction<GoogleCalendarStatus | null>>;
  setCloudSyncStatus: React.Dispatch<React.SetStateAction<'connected' | 'syncing' | 'offline'>>;
  setRealtimeStatus: React.Dispatch<React.SetStateAction<'live' | 'reconnecting' | 'offline'>>;
  setPendingOutboxCount: React.Dispatch<React.SetStateAction<number>>;
  setLastSyncAt: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useAppCloudSync({
  canLoadStaffData,
  isUuidStrict,
  resinas,
  filamentos,
  insumos,
  maquinas,
  config,
  syncCloudDataRef,
  isSyncingCloudRef,
  lastFullSyncAtRef,
  lastLocalMutationRef,
  lastEntityMutationRef,
  lastActivityToastRef,
  realtimeStatusRef,
  rescuedLocalCotsRef,
  recalcularCotizacionesNoAceptadasRef,
  setResinas,
  setFilamentos,
  setProduccionesInternas,
  setInsumos,
  setMaquinas,
  setPersonal,
  setClientes,
  setProveedores,
  setConfig,
  setTarifarioCategorias,
  setTarifasTamanos,
  setProductosStock,
  setCotizaciones,
  setOrdenes,
  setCuentas,
  setVentasExpress,
  setTareas,
  setSolicitudesInsumos,
  setConsumosReales,
  setHerramientas,
  setCalendarEvents,
  setPlantillasMensajes,
  setCupones,
  setGoogleCalendarStatus,
  setCloudSyncStatus,
  setRealtimeStatus,
  setPendingOutboxCount,
  setLastSyncAt
}: UseAppCloudSyncParams): void {
  useEffect(() => {
    if (!canLoadStaffData) return;

    // 1. Carga local inmediata para rapidez y soporte offline
    setResinas(StorageService.getResinas());
    setFilamentos(StorageService.getFilamentos());
    setProduccionesInternas(StorageService.getProduccionesInternas());
    setInsumos(StorageService.getInsumos());
    setMaquinas(StorageService.getMaquinas());
    setPersonal(StorageService.getPersonal());
    setClientes(StorageService.getClientes());
    setProveedores(StorageService.getProveedores());
    setConfig(StorageService.getConfig());
    setTarifarioCategorias(StorageService.getTarifarioCategorias());
    setTarifasTamanos(StorageService.getTarifasTamanos());
    setProductosStock(StorageService.getProductosStock());
    setCotizaciones(StorageService.getCotizaciones());
    setOrdenes(StorageService.getOrdenes());
    setCuentas(StorageService.getCuentas());
    setVentasExpress(StorageService.getVentasExpress());
    setTareas(StorageService.getTareas());
    setSolicitudesInsumos(StorageService.getSolicitudesInsumos());
    setConsumosReales(StorageService.getConsumosReales());
    setCalendarEvents(StorageService.getCalendarEvents());
    setPlantillasMensajes(StorageService.getPlantillasMensajes());

    if (!CloudSyncService.isAvailable()) {
      setCloudSyncStatus('offline');
      return;
    }

    setCloudSyncStatus('syncing');

    // 2. Traer datos frescos de Supabase en segundo plano como Fuente Única de la Verdad (Single Source of Truth)
    const syncCloudData = async () => {
      if (isSyncingCloudRef.current) return;
      isSyncingCloudRef.current = true;
      try {
        // Primero vaciar cualquier mutación pendiente en outbox local antes de descargar
        const preFlush = await CloudSyncService.flushOutboxQueue();
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
        if (preFlush.synced > 0) {
          toast.success(`☁️ ${preFlush.synced} registro(s) pendiente(s) de este dispositivo sincronizados con la nube.`);
        }

        const [
          cloudCots,
          cloudClis,
          cloudOTs,
          cloudVentas,
          cloudTareas,
          cloudSolicitudes,
          cloudStock,
          cloudPayments,
          cloudMaquinas,
          cloudInsumos,
          cloudResinas,
          cloudFilamentos,
          cloudProducciones,
          cloudConfig,
          cloudPersonal,
          cloudProveedores,
          cloudTarifarioCategorias,
          cloudTarifasTamanos,
          cloudConsumosReales,
          cloudHerramientas,
          cloudCalendarEvents,
          cloudPlantillas,
          cloudCupones,
          gcalStatus
        ] = await Promise.all([
          CloudSyncService.fetchCotizaciones(),
          CloudSyncService.fetchClientes(),
          CloudSyncService.fetchOrdenes(),
          CloudSyncService.fetchVentasExpress(),
          CloudSyncService.fetchTareasEquipo(),
          CloudSyncService.fetchSolicitudesInsumos(),
          CloudSyncService.fetchProductosStock(),
          CloudSyncService.fetchPayments(),
          CloudSyncService.fetchMaquinas(),
          CloudSyncService.fetchInsumos(),
          CloudSyncService.fetchResinas(),
          CloudSyncService.fetchFilamentos(),
          CloudSyncService.fetchProduccionInterna(),
          CloudSyncService.fetchConfiguracion(),
          CloudSyncService.fetchTarifasPersonal(),
          CloudSyncService.fetchProveedores(),
          CloudSyncService.fetchTarifarioCategorias(),
          CloudSyncService.fetchTarifasTamanos(),
          CloudSyncService.fetchConsumosReales(),
          CloudSyncService.fetchHerramientas(),
          CloudSyncService.fetchCalendarEvents(),
          CloudSyncService.fetchPlantillasMensajes(),
          CloudSyncService.fetchCupones(),
          GoogleCalendarService.getStatus()
        ]);
        // Derivar cuentas de cobro desde ordenes_trabajo sin duplicar consulta de red
        const cloudCCs = cloudOTs !== null ? CloudSyncService.mapOrdenesToCuentas(cloudOTs) : null;

        const pagosLedger = cloudPayments || [];
        const outbox = CloudSyncService.getOutboxQueue();
        const pendingCotNums = new Set(outbox.filter(t => t.type === 'cotizacion').map(t => t.payload?.numero_cot).filter(Boolean));
        const pendingVentaIds = new Set(outbox.filter(t => t.type === 'venta_express').map(t => t.payload?.id).filter(Boolean));
        const pendingOTNums = new Set(outbox.filter(t => t.type === 'orden').map(t => t.payload?.numero_ot).filter(Boolean));

        if (cloudCots !== null) {
          const cloudCotNumsSet = new Set(cloudCots.map(c => c.numero_cot));
          const cotLocalesSinSubir = StorageService.getCotizaciones().filter(
            c => !isUuidStrict(c.id) && !cloudCotNumsSet.has(c.numero_cot)
          );

          // Rescate automático silencioso de cotizaciones locales que fallaron al subir en versiones previas
          const porRescatar = cotLocalesSinSubir.filter(
            c => !rescuedLocalCotsRef.current.has(c.numero_cot) && !pendingCotNums.has(c.numero_cot)
          );
          if (porRescatar.length > 0) {
            porRescatar.forEach(c => rescuedLocalCotsRef.current.add(c.numero_cot));
            Promise.all(porRescatar.map(c => CloudSyncService.saveCotizacion(c, true)))
              .then(async results => {
                const subidas = results.filter(Boolean).length;
                if (subidas > 0) {
                  toast.success(`☁️ ${subidas} cotización(es) rescatada(s) desde este dispositivo y subida(s) a Supabase.`);
                  const reloaded = await CloudSyncService.fetchCotizaciones();
                  if (reloaded !== null) {
                    setCotizaciones(reloaded);
                    StorageService.saveCotizaciones(reloaded);
                  }
                }
              })
              .catch(() => {});
          }

          setCotizaciones(prev => {
            const mergedList = mergeRemoteWithLocalEntities<Cotizacion>({
              fresh: cloudCots,
              prev,
              getKeys: c => [c.numero_cot, c.id],
              isInOutbox: c =>
                pendingCotNums.has(c.numero_cot) ||
                (!isUuidStrict(c.id) && !cloudCotNumsSet.has(c.numero_cot)),
              getRecentLocal: c =>
                StorageService.getRecentMutation<Cotizacion>('cotizacion', c.numero_cot) ||
                StorageService.getRecentMutation<Cotizacion>('cotizacion', c.id),
              sortFn: (a, b) => b.numero_cot.localeCompare(a.numero_cot)
            });
            StorageService.saveCotizaciones(mergedList);
            return mergedList;
          });
        }

        if (cloudClis !== null) {
          setClientes(cloudClis);
          StorageService.saveClientes(cloudClis);
        }

        if (cloudOTs !== null) {
          // Respetar los valores guardados en ordenes_trabajo (y usar abonos_pagos solo si el registro no tiene datos de pago definidos)
          const reconciledOTs = cloudOTs.map(ot => {
            if (ot.abono !== undefined && ot.estado_pago !== undefined) {
              return ot;
            }
            const pagosDeOT = pagosLedger.filter(p =>
              (p.orden_trabajo_id && (p.orden_trabajo_id === ot.id || p.orden_trabajo_id === ot.numero_ot)) ||
              (ot.pos_venta_id && p.pos_venta_id === ot.pos_venta_id) ||
              (p.nota && (p.nota.includes(ot.numero_ot) || (ot.pos_venta_id && p.nota.includes(ot.pos_venta_id))))
            );
            const sumPagos = pagosDeOT.reduce((sum, p) => sum + (Number(p.monto) || 0), 0);
            const totalRef = ot.precio_cobrado || (ot.abono || 0) + (ot.saldo_pendiente || 0);

            if (sumPagos > 0 && totalRef > 0) {
              const abonoCalc = Math.min(totalRef, sumPagos);
              const nuevoSaldo = Math.max(0, totalRef - abonoCalc);
              return {
                ...ot,
                abono: abonoCalc,
                saldo_pendiente: nuevoSaldo,
                estado_pago: (nuevoSaldo <= 0 ? 'Pagado Total' : 'Abono Parcial') as EstadoPago
              };
            }
            return ot;
          });

          setOrdenes(prev => {
            const merged = mergeRemoteWithLocalEntities<OrdenTrabajo>({
              fresh: reconciledOTs,
              prev,
              getKeys: ot => [ot.numero_ot, ot.id],
              isInOutbox: ot => pendingOTNums.has(ot.numero_ot),
              getRecentLocal: ot =>
                StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.numero_ot) ||
                StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.id)
            });
            StorageService.saveOrdenes(merged);
            return merged;
          });
        }

        if (cloudVentas !== null) {
          // Respetar el abono/saldo guardado en ventas_express (nunca pisar correcciones de pago con historial viejo)
          const reconciledVentas = cloudVentas.map(v => {
            if (v.abono !== undefined && v.estado_pago !== undefined) {
              return v;
            }
            const pagosDeVenta = pagosLedger.filter(p =>
              (p.pos_venta_id && (p.pos_venta_id === v.id || p.pos_venta_id === v.numero_venta)) ||
              (v.ot_id && p.orden_trabajo_id === v.ot_id) ||
              (v.ot_numero && p.orden_trabajo_id === v.ot_numero) ||
              (p.nota && (p.nota.includes(v.numero_venta) || p.nota.includes(v.id)))
            );
            const sumPagos = pagosDeVenta.reduce((sum, p) => sum + (Number(p.monto) || 0), 0);

            if (sumPagos > 0 && v.total > 0) {
              const abonoCalc = Math.min(v.total, sumPagos);
              const nuevoSaldo = Math.max(0, v.total - abonoCalc);
              return {
                ...v,
                abono: abonoCalc,
                saldo_pendiente: nuevoSaldo,
                estado_pago: (nuevoSaldo <= 0 ? 'Pagado Total' : 'Abono Parcial') as any
              };
            }
            return v;
          });

          setVentasExpress(prev => {
            const merged = mergeRemoteWithLocalEntities<VentaExpress>({
              fresh: reconciledVentas,
              prev,
              getKeys: v => [v.id, v.numero_venta],
              isInOutbox: v => pendingVentaIds.has(v.id),
              getRecentLocal: v =>
                StorageService.getRecentMutation<VentaExpress>('venta', v.id) ||
                StorageService.getRecentMutation<VentaExpress>('venta', v.numero_venta)
            });
            StorageService.saveVentasExpress(merged);
            return merged;
          });
        }

        if (cloudCCs !== null) {
          const reconciledCCs = cloudCCs.map(cc => {
            if (cc.abono !== undefined && cc.estado_pago !== undefined) {
              return cc;
            }
            const pagosDeCC = pagosLedger.filter(p =>
              (p.cuenta_cobro_id && p.cuenta_cobro_id === cc.id) ||
              (cc.cotizacion_numero && p.nota && p.nota.includes(cc.cotizacion_numero)) ||
              (p.nota && p.nota.includes(cc.numero_cc))
            );
            const sumPagos = pagosDeCC.reduce((sum, p) => sum + (Number(p.monto) || 0), 0);

            if (sumPagos > 0 && cc.total > 0) {
              const abonoCalc = Math.min(cc.total, sumPagos);
              const nuevoSaldo = Math.max(0, cc.total - abonoCalc);
              return {
                ...cc,
                abono: abonoCalc,
                saldo_pendiente: nuevoSaldo,
                estado_pago: (nuevoSaldo <= 0 ? 'Pagado Total' : 'Abono Parcial') as EstadoPago
              };
            }
            return cc;
          });

          const pendingCCIds = new Set(outbox.filter(t => t.type === 'cuenta').map(t => t.payload?.id).filter(Boolean));
          setCuentas(prev => {
            const merged = mergeRemoteWithLocalEntities<CuentaCobro>({
              fresh: reconciledCCs,
              prev,
              getKeys: cc => [cc.id, cc.numero_cc],
              isInOutbox: cc => pendingCCIds.has(cc.id),
              getRecentLocal: cc =>
                StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.id) ||
                StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.numero_cc)
            });
            StorageService.saveCuentas(merged);
            return merged;
          });
        }

        if (cloudTareas !== null) {
          setTareas(cloudTareas);
          StorageService.saveTareas(cloudTareas);
        }

        if (cloudSolicitudes !== null) {
          setSolicitudesInsumos(cloudSolicitudes);
          StorageService.saveSolicitudesInsumos(cloudSolicitudes);
        }

        // Sincronización Canónica (SSOT): Supabase es la única fuente oficial de verdad
        if (cloudMaquinas !== null) {
          const localMaquinas = StorageService.getMaquinas();
          const localMap = new Map(localMaquinas.map(m => [m.id, m]));
          const mergedMaquinas = cloudMaquinas.map(serverM => {
            const localM = localMap.get(serverM.id);
            if ((!serverM.repuestos || serverM.repuestos.length === 0) && localM && Array.isArray(localM.repuestos) && localM.repuestos.length > 0) {
              return { ...serverM, repuestos: localM.repuestos };
            }
            return serverM;
          });
          setMaquinas(mergedMaquinas);
          StorageService.saveMaquinas(mergedMaquinas);
        }

        if (cloudInsumos !== null) {
          const localInsumos = StorageService.getInsumos();
          const localInsMap = new Map(localInsumos.map(i => [i.id, i]));
          const mergedInsumos = cloudInsumos.map(serverI => {
            const localI = localInsMap.get(serverI.id) || localInsumos.find(li => li.nombre.toLowerCase() === serverI.nombre.toLowerCase());
            return {
              ...serverI,
              stock_actual: serverI.stock_actual !== undefined ? serverI.stock_actual : (localI?.stock_actual ?? serverI.presentacion ?? 1),
              permite_fraccion: serverI.permite_fraccion !== undefined ? serverI.permite_fraccion : (localI?.permite_fraccion ?? true),
              unidad_medida: serverI.unidad_medida || localI?.unidad_medida
            };
          });
          setInsumos(mergedInsumos);
          StorageService.saveInsumos(mergedInsumos);
        }

        if (cloudResinas !== null) {
          setResinas(cloudResinas);
          StorageService.saveResinas(cloudResinas);
        }

        if (cloudFilamentos !== null) {
          setFilamentos(cloudFilamentos);
          StorageService.saveFilamentos(cloudFilamentos);
        }

        if (cloudProducciones !== null) {
          setProduccionesInternas(cloudProducciones);
          StorageService.saveProduccionesInternas(cloudProducciones);
        }

        // Sincronización de Configuración de Taller (Tarifa Eléctrica / Luz, Medios de Pago)
        if (cloudConfig !== null) {
          setConfig(cloudConfig);
          StorageService.saveConfig(cloudConfig);
          WhatsAppGatewayService.syncFromTallerConfig(cloudConfig);
        }

        // Sincronización de Tarifas de Personal
        if (cloudPersonal !== null && cloudPersonal.length > 0) {
          setPersonal(cloudPersonal);
          StorageService.savePersonal(cloudPersonal);
        }

        // Sincronización de Proveedores
        if (cloudProveedores !== null && cloudProveedores.length > 0) {
          setProveedores(cloudProveedores);
          StorageService.saveProveedores(cloudProveedores);
        }

        // Sincronización de Categorías y Tarifas de Tamaños / Kits
        if (cloudTarifarioCategorias !== null && cloudTarifarioCategorias.length > 0) {
          setTarifarioCategorias(cloudTarifarioCategorias);
          StorageService.saveTarifarioCategorias(cloudTarifarioCategorias);
        }

        if (cloudTarifasTamanos !== null && cloudTarifasTamanos.length > 0) {
          setTarifasTamanos(cloudTarifasTamanos);
          StorageService.saveTarifasTamanos(cloudTarifasTamanos);
        }

        if (cloudStock !== null) {
          setProductosStock(cloudStock);
          StorageService.saveProductosStock(cloudStock);
        }

        if (cloudConsumosReales !== null) {
          setConsumosReales(cloudConsumosReales);
          StorageService.saveConsumosReales(cloudConsumosReales);
        }

        if (cloudHerramientas !== null) {
          setHerramientas(cloudHerramientas);
          StorageService.saveHerramientas(cloudHerramientas);
        }

        if (cloudCalendarEvents !== null) {
          setCalendarEvents(cloudCalendarEvents);
          StorageService.saveCalendarEvents(cloudCalendarEvents);
        }

        if (cloudPlantillas !== null) {
          if (cloudPlantillas.length === 0) {
            const seeded = await CloudSyncService.savePlantillasMensajesBatch(DEFAULT_MESSAGE_TEMPLATES);
            const merged = mergeTemplatesWithDefaults(seeded || DEFAULT_MESSAGE_TEMPLATES);
            setPlantillasMensajes(merged);
            StorageService.savePlantillasMensajes(merged);
          } else {
            const merged = mergeTemplatesWithDefaults(cloudPlantillas);
            setPlantillasMensajes(merged);
            StorageService.savePlantillasMensajes(merged);
          }
        }

        if (cloudCupones !== null) {
          setCupones(cloudCupones);
          StorageService.saveCupones(cloudCupones);
        }

        if (gcalStatus) {
          setGoogleCalendarStatus(gcalStatus);
        }

        setCloudSyncStatus('connected');
        setLastSyncAt(
          new Date().toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          })
        );
      } catch (err) {
        console.warn('Error sincronizando con Supabase:', err);
        setCloudSyncStatus('offline');
      } finally {
        isSyncingCloudRef.current = false;
        lastFullSyncAtRef.current = Date.now();
        setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
      }
    };

    syncCloudDataRef.current = syncCloudData;

    // Saneamiento proactivo de memoria en localStorage para evitar errores de cuota en móviles
    StorageService.sanitizeLocalStorage();

    syncCloudData();

    // 3. Suscripción reactiva en tiempo real a cambios de taller entre todos los dispositivos (con ventana de gracia por entidad de 1.5s)
    const isEntityInGracePeriod = (entity: string = 'global') =>
      Date.now() - (lastEntityMutationRef.current[entity] || 0) < 1500;
    const isInMutationGracePeriod = () =>
      Date.now() - lastLocalMutationRef.current < 1500;

    const mergeCotizacionesConLocales = (freshCots: Cotizacion[]) => {
      const pendingCotNums = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'cotizacion')
          .map(t => t.payload?.numero_cot)
          .filter(Boolean)
      );
      setCotizaciones(prev => {
        const mergedList = mergeRemoteWithLocalEntities<Cotizacion>({
          fresh: freshCots,
          prev,
          getKeys: c => [c.numero_cot, c.id],
          isInOutbox: c => pendingCotNums.has(c.numero_cot),
          getRecentLocal: c =>
            StorageService.getRecentMutation<Cotizacion>('cotizacion', c.numero_cot) ||
            StorageService.getRecentMutation<Cotizacion>('cotizacion', c.id),
          sortFn: (a, b) => b.numero_cot.localeCompare(a.numero_cot)
        });
        StorageService.saveCotizaciones(mergedList);
        return mergedList;
      });
    };

    const mergeOrdenesConLocales = (freshOTs: OrdenTrabajo[]) => {
      const pendingOTNums = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'orden')
          .map(t => t.payload?.numero_ot)
          .filter(Boolean)
      );
      setOrdenes(prev => {
        const merged = mergeRemoteWithLocalEntities<OrdenTrabajo>({
          fresh: freshOTs,
          prev,
          getKeys: ot => [ot.numero_ot, ot.id],
          isInOutbox: ot => pendingOTNums.has(ot.numero_ot),
          getRecentLocal: ot =>
            StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.numero_ot) ||
            StorageService.getRecentMutation<OrdenTrabajo>('orden', ot.id)
        });
        StorageService.saveOrdenes(merged);
        return merged;
      });
    };

    const mergeCuentasConLocales = (freshCCs: CuentaCobro[]) => {
      const pendingCCIds = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'cuenta')
          .map(t => t.payload?.id)
          .filter(Boolean)
      );
      setCuentas(prev => {
        const merged = mergeRemoteWithLocalEntities<CuentaCobro>({
          fresh: freshCCs,
          prev,
          getKeys: cc => [cc.id, cc.numero_cc],
          isInOutbox: cc => pendingCCIds.has(cc.id),
          getRecentLocal: cc =>
            StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.id) ||
            StorageService.getRecentMutation<CuentaCobro>('cuenta', cc.numero_cc)
        });
        StorageService.saveCuentas(merged);
        return merged;
      });
    };

    const mergeVentasConLocales = (freshVentas: VentaExpress[]) => {
      const pendingVentaIds = new Set(
        CloudSyncService.getOutboxQueue()
          .filter(t => t.type === 'venta_express')
          .map(t => t.payload?.id)
          .filter(Boolean)
      );
      setVentasExpress(prev => {
        const merged = mergeRemoteWithLocalEntities<VentaExpress>({
          fresh: freshVentas,
          prev,
          getKeys: v => [v.id, v.numero_venta],
          isInOutbox: v => pendingVentaIds.has(v.id),
          getRecentLocal: v =>
            StorageService.getRecentMutation<VentaExpress>('venta', v.id) ||
            StorageService.getRecentMutation<VentaExpress>('venta', v.numero_venta)
        });
        StorageService.saveVentasExpress(merged);
        return merged;
      });
    };

    const touchSyncTime = () => {
      setLastSyncAt(
        new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      );
    };

    const channel = CloudSyncService.subscribeRealtime(
      async () => {
        if (isEntityInGracePeriod('cotizacion')) return;
        const freshCots = await CloudSyncService.fetchCotizaciones();
        if (freshCots !== null) {
          mergeCotizacionesConLocales(freshCots);
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('orden')) return;
        const freshOTs = await CloudSyncService.fetchOrdenes();
        if (freshOTs !== null) {
          mergeOrdenesConLocales(freshOTs);
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('cuenta') && isEntityInGracePeriod('orden')) return;
        const freshOTs = await CloudSyncService.fetchOrdenes();
        if (freshOTs !== null) {
          mergeCuentasConLocales(CloudSyncService.mapOrdenesToCuentas(freshOTs));
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('venta_express')) return;
        const freshVentas = await CloudSyncService.fetchVentasExpress();
        if (freshVentas !== null) {
          mergeVentasConLocales(freshVentas);
          touchSyncTime();
        }
      },
      async () => {
        const freshTareas = await CloudSyncService.fetchTareasEquipo();
        if (freshTareas !== null) {
          setTareas(freshTareas);
          StorageService.saveTareas(freshTareas);
          touchSyncTime();
        }
      },
      async () => {
        const freshSols = await CloudSyncService.fetchSolicitudesInsumos();
        if (freshSols !== null) {
          setSolicitudesInsumos(freshSols);
          StorageService.saveSolicitudesInsumos(freshSols);
          touchSyncTime();
        }
      },
      async () => {
        if (isEntityInGracePeriod('payment') && isEntityInGracePeriod('orden') && isEntityInGracePeriod('venta_express')) return;
        const [cots, ots, vts] = await Promise.all([
          CloudSyncService.fetchCotizaciones(),
          CloudSyncService.fetchOrdenes(),
          CloudSyncService.fetchVentasExpress()
        ]);
        if (cots) mergeCotizacionesConLocales(cots);
        if (ots) {
          mergeOrdenesConLocales(ots);
          mergeCuentasConLocales(CloudSyncService.mapOrdenesToCuentas(ots));
        }
        if (vts) mergeVentasConLocales(vts);
        touchSyncTime();
      },
      async () => {
        // Sincronización en tiempo real de productos_stock
        if (isEntityInGracePeriod('stock')) return;
        const freshStock = await CloudSyncService.fetchProductosStock();
        if (freshStock !== null) {
          setProductosStock(freshStock);
          StorageService.saveProductosStock(freshStock);
          touchSyncTime();
        }
      },
      async () => {
        // Sincronización en tiempo real de maquinas (ej. Bambulab P2S)
        const freshMaq = await CloudSyncService.fetchMaquinas();
        if (freshMaq !== null) {
          setMaquinas(freshMaq);
          StorageService.saveMaquinas(freshMaq);
          touchSyncTime();
        }
      },
      async () => {
        // Sincronización en tiempo real de todos los catálogos maestros e insumos entre colaboradores
        if (isEntityInGracePeriod('catalogo')) return;
        const [freshMaq, freshIns, freshRes, freshFil, freshProd, freshCfg, freshPer, freshProv, freshCatTar, freshTar] = await Promise.all([
          CloudSyncService.fetchMaquinas(),
          CloudSyncService.fetchInsumos(),
          CloudSyncService.fetchResinas(),
          CloudSyncService.fetchFilamentos(),
          CloudSyncService.fetchProduccionInterna(),
          CloudSyncService.fetchConfiguracion(),
          CloudSyncService.fetchTarifasPersonal(),
          CloudSyncService.fetchProveedores(),
          CloudSyncService.fetchTarifarioCategorias(),
          CloudSyncService.fetchTarifasTamanos()
        ]);
        if (freshMaq !== null) { setMaquinas(freshMaq); StorageService.saveMaquinas(freshMaq); }
        if (freshIns !== null) { setInsumos(freshIns); StorageService.saveInsumos(freshIns); }
        if (freshRes !== null) { setResinas(freshRes); StorageService.saveResinas(freshRes); }
        if (freshFil !== null) { setFilamentos(freshFil); StorageService.saveFilamentos(freshFil); }
        if (freshProd !== null) { setProduccionesInternas(freshProd); StorageService.saveProduccionesInternas(freshProd); }
        if (freshCfg !== null) { setConfig(freshCfg); StorageService.saveConfig(freshCfg); }
        if (freshPer !== null && freshPer.length > 0) { setPersonal(freshPer); StorageService.savePersonal(freshPer); }
        if (freshProv !== null) { setProveedores(freshProv); StorageService.saveProveedores(freshProv); }
        if (freshCatTar !== null && freshCatTar.length > 0) { setTarifarioCategorias(freshCatTar); StorageService.saveTarifarioCategorias(freshCatTar); }
        if (freshTar !== null && freshTar.length > 0) { setTarifasTamanos(freshTar); StorageService.saveTarifasTamanos(freshTar); }
        touchSyncTime();
      },
      async () => {
        if (isEntityInGracePeriod('cliente')) return;
        const freshClis = await CloudSyncService.fetchClientes();
        if (freshClis !== null) {
          setClientes(freshClis);
          StorageService.saveClientes(freshClis);
          touchSyncTime();
        }
      },
      undefined,
      async () => {
        if (isEntityInGracePeriod('consumo_real')) return;
        const freshConsumos = await CloudSyncService.fetchConsumosReales();
        if (freshConsumos !== null) {
          setConsumosReales(freshConsumos);
          StorageService.saveConsumosReales(freshConsumos);
          touchSyncTime();
        }
      },
      async () => {
        const freshHerramientas = await CloudSyncService.fetchHerramientas();
        if (freshHerramientas !== null) {
          setHerramientas(freshHerramientas);
          StorageService.saveHerramientas(freshHerramientas);
          touchSyncTime();
        }
      },
      async () => {
        const freshCalEvents = await CloudSyncService.fetchCalendarEvents();
        if (freshCalEvents !== null) {
          setCalendarEvents(freshCalEvents);
          StorageService.saveCalendarEvents(freshCalEvents);
          touchSyncTime();
        }
      },
      async () => {
        const freshPlantillas = await CloudSyncService.fetchPlantillasMensajes();
        if (freshPlantillas !== null) {
          const merged = mergeTemplatesWithDefaults(freshPlantillas);
          setPlantillasMensajes(merged);
          StorageService.savePlantillasMensajes(merged);
          touchSyncTime();
        }
      },
      {
        onStatusChange: (status) => {
          setRealtimeStatus(status);
        },
        onFinanceLedgerChange: () => {
          touchSyncTime();
        },
        onRemoteActivity: ({ entity, actor }) => {
          if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
          if (isEntityInGracePeriod(entity) || isEntityInGracePeriod('global')) return;
          const now = Date.now();
          const lastAt = lastActivityToastRef.current[entity] || 0;
          if (now - lastAt < 4000) return;
          const labels: Record<string, string> = {
            orden: 'Órdenes de Trabajo',
            cotizacion: 'Cotizaciones',
            venta_express: 'POS Express',
            payment: 'Pagos / Abonos',
            egreso: 'Egresos',
            insumo: 'Insumos',
            resina: 'Resinas',
            filamento: 'Filamentos',
            stock: 'Stock',
            bi_chart: 'Gráficas BI',
            consumo_real: 'Consumos Reales',
            tarea: 'Tareas',
            solicitud: 'Solicitudes S.O.S',
            cliente: 'Clientes',
          };
          const label = labels[entity];
          if (!label) return;
          lastActivityToastRef.current[entity] = now;
          toast.info(`🔄 ${actor || 'Equipo'} actualizó ${label}`);
        }
      }
    );

    // Sincronización Inmediata al Reconectar a Internet: vacía la cola outbox y actualiza la UI
    const unbindReconnection = CloudSyncService.initReconnectionListener(async () => {
      await syncCloudData();
    });

    const handleOutboxFlushed = () => {
      syncCloudData();
    };
    window.addEventListener('wjg:outbox-flushed', handleOutboxFlushed);

    const handlePersonalUpdated = async () => {
      try {
        const freshPer = await CloudSyncService.fetchTarifasPersonal();
        if (freshPer && freshPer.length > 0) {
          setPersonal(freshPer);
          StorageService.savePersonal(freshPer);
          recalcularCotizacionesNoAceptadasRef.current(resinas, filamentos, insumos, maquinas, freshPer, config);
          return;
        }
        // Fallback local offline
        const cachedRaw = localStorage.getItem('wjg_usuarios_taller_cache');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const localPer: Personal[] = parsed
              .filter((u: any) => u.activo !== false)
              .map((u: any) => ({
                id: u.id,
                nombre: u.nombre,
                rol: u.rol || u.nombre || 'ADMIN_COBRANZAS',
                area_responsabilidad: u.area_responsabilidad,
                aplica_mano_obra: u.aplica_mano_obra !== undefined ? Boolean(u.aplica_mano_obra) : true,
                costo_hora: Number(u.costo_hora) > 0 ? Number(u.costo_hora) : 10000,
                costo_minuto: Number(u.costo_minuto) > 0 ? Number(u.costo_minuto) : 166.67
              }));
            setPersonal(localPer);
            StorageService.savePersonal(localPer);
            recalcularCotizacionesNoAceptadasRef.current(resinas, filamentos, insumos, maquinas, localPer, config);
          }
        }
      } catch {}
    };
    window.addEventListener('wjg:personal-updated', handlePersonalUpdated);

    const handleLedgerResyncEntities = async (e: Event) => {
      if (!(e as CustomEvent)?.detail?.resyncEntities) return;
      try {
        const [freshOTs, freshVentas, freshCots] = await Promise.all([
          CloudSyncService.fetchOrdenes(),
          CloudSyncService.fetchVentasExpress(),
          CloudSyncService.fetchCotizaciones(),
        ]);
        if (freshOTs !== null) {
          setOrdenes(freshOTs);
          StorageService.saveOrdenes(freshOTs);
        }
        if (freshVentas !== null) {
          setVentasExpress(freshVentas);
          StorageService.saveVentasExpress(freshVentas);
        }
        if (freshCots !== null) {
          setCotizaciones(freshCots);
          StorageService.saveCotizaciones(freshCots);
        }
      } catch (_) {}
    };
    window.addEventListener('wjg:ledger-updated', handleLedgerResyncEntities);

    // Detección de visibilidad y foco: sincronizar datos al regresar a la app si han pasado al menos 15s desde el último sync completo
    const handleVisibilityOrFocus = () => {
      if (Date.now() - lastLocalMutationRef.current < 5000) return;
      if (Date.now() - lastFullSyncAtRef.current < 15000) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && CloudSyncService.isAvailable()) {
        syncCloudData();
      }
    };
    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    // Respaldo periódico conservador: cada 60s cuando Realtime está LIVE, o cada 30s cuando está reconectando
    let pollingTick = 0;
    const pollingIntervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (isInMutationGracePeriod()) return;
      pollingTick += 1;
      const shouldPoll = realtimeStatusRef.current !== 'live' || pollingTick % 2 === 0;
      if (shouldPoll && CloudSyncService.isAvailable()) {
        syncCloudData();
      }
    }, 30000);

    return () => {
      clearInterval(pollingIntervalId);
      if (channel) channel.unsubscribe();
      unbindReconnection();
      window.removeEventListener('wjg:outbox-flushed', handleOutboxFlushed);
      window.removeEventListener('wjg:personal-updated', handlePersonalUpdated);
      window.removeEventListener('wjg:ledger-updated', handleLedgerResyncEntities);
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [canLoadStaffData]);
}
