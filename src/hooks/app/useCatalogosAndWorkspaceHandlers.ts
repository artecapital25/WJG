import React, { useEffect } from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import {
  GoogleCalendarService,
  buildMeetingNotificationPayload,
  canUserCancelOrDeleteEvent
} from '../../services/googleCalendarService';
import { MessagingHubService } from '../../services/messaging';
import { getDefaultTemplateByKey, mergeTemplatesWithDefaults } from '../../features/messagingTemplates';
import {
  buscarCoincidenciasCliente,
  enriquecerClienteExistente,
  normalizarNitCc,
  normalizarCorreo
} from '../../utils/customerClassification';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import type { HubType } from '../../components/ui/BottomNavBar';
import { detectarYCrearSolicitudesStockBajo, calcularReabastecimientoAlRecibir } from '../../services/inventoryReplenishmentService';
import type {
  CalendarEvent,
  Cliente,
  ConfiguracionTaller,
  Cotizacion,
  CuponDescuento,
  Filamento,
  GoogleCalendarStatus,
  HerramientaLink,
  Insumo,
  Maquina,
  OrdenTrabajo,
  Personal,
  PlantillaMensaje,
  ProductoStock,
  RegistroProduccionInterna,
  Resina,
  SolicitudInsumo,
  TabType,
  TareaEquipo,
  TarifaTamano,
  TarifarioCategoria,
  VentaExpress
} from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';

export interface UseCatalogosAndWorkspaceParams {
  isStaffAuthenticated: boolean;
  activeOperator: string;
  currentUser: { id: string; nombre: string; rol: string };
  usuariosTaller: UsuarioTaller[];
  clientes: Cliente[];
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  maquinas: Maquina[];
  personal: Personal[];
  config: ConfiguracionTaller;
  produccionesInternas: RegistroProduccionInterna[];
  productosStock: ProductoStock[];
  tareas: TareaEquipo[];
  solicitudesInsumos: SolicitudInsumo[];
  herramientas: HerramientaLink[];
  calendarEvents: CalendarEvent[];
  plantillasMensajes: PlantillaMensaje[];
  googleCalendarStatus: GoogleCalendarStatus | null;
  setClientes: React.Dispatch<React.SetStateAction<Cliente[]>>;
  setCotizaciones: React.Dispatch<React.SetStateAction<Cotizacion[]>>;
  setVentasExpress: React.Dispatch<React.SetStateAction<VentaExpress[]>>;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setProduccionesInternas: React.Dispatch<React.SetStateAction<RegistroProduccionInterna[]>>;
  setFilamentos: React.Dispatch<React.SetStateAction<Filamento[]>>;
  setResinas: React.Dispatch<React.SetStateAction<Resina[]>>;
  setInsumos: React.Dispatch<React.SetStateAction<Insumo[]>>;
  setProductosStock: React.Dispatch<React.SetStateAction<ProductoStock[]>>;
  setTareas: React.Dispatch<React.SetStateAction<TareaEquipo[]>>;
  setSolicitudesInsumos: React.Dispatch<React.SetStateAction<SolicitudInsumo[]>>;
  setHerramientas: React.Dispatch<React.SetStateAction<HerramientaLink[]>>;
  setCalendarEvents: React.Dispatch<React.SetStateAction<CalendarEvent[]>>;
  setGoogleCalendarStatus: React.Dispatch<React.SetStateAction<GoogleCalendarStatus | null>>;
  setPlantillasMensajes: React.Dispatch<React.SetStateAction<PlantillaMensaje[]>>;
  setTarifarioCategorias: React.Dispatch<React.SetStateAction<TarifarioCategoria[]>>;
  setTarifasTamanos: React.Dispatch<React.SetStateAction<TarifaTamano[]>>;
  setCupones: React.Dispatch<React.SetStateAction<CuponDescuento[]>>;
  markLocalMutation: (entity?: string) => void;
  setActiveHub: React.Dispatch<React.SetStateAction<HubType>>;
  setActiveTab: React.Dispatch<React.SetStateAction<TabType>>;
  dispararAlertasStockBajo: (afectados: {
    resinasAfectadas?: Resina[];
    filamentosAfectados?: Filamento[];
    insumosAfectados?: Insumo[];
    origenNota?: string;
  }) => void;
  recalcularCotizacionesNoAceptadas: (
    nextResinas: Resina[],
    nextFilamentos: Filamento[],
    nextInsumos: Insumo[],
    nextMaquinas: Maquina[],
    nextPersonal: Personal[],
    nextConfig: ConfiguracionTaller
  ) => void;
  runAlertAutoCloseReconciliation: (overrides?: {
    cotizaciones?: Cotizacion[];
    ventasExpress?: VentaExpress[];
    ordenes?: OrdenTrabajo[];
    productosStock?: ProductoStock[];
  }) => Promise<void>;
}

export function useCatalogosAndWorkspaceHandlers({
  isStaffAuthenticated,
  activeOperator,
  currentUser,
  usuariosTaller,
  clientes,
  cotizaciones,
  ventasExpress,
  ordenes,
  resinas,
  filamentos,
  insumos,
  maquinas,
  personal,
  config,
  produccionesInternas,
  productosStock,
  tareas,
  solicitudesInsumos,
  herramientas,
  calendarEvents,
  plantillasMensajes,
  googleCalendarStatus,
  setClientes,
  setCotizaciones,
  setVentasExpress,
  setOrdenes,
  setProduccionesInternas,
  setFilamentos,
  setResinas,
  setInsumos,
  setProductosStock,
  setTareas,
  setSolicitudesInsumos,
  setHerramientas,
  setCalendarEvents,
  setGoogleCalendarStatus,
  setPlantillasMensajes,
  setTarifarioCategorias,
  setTarifasTamanos,
  setCupones,
  markLocalMutation,
  setActiveHub,
  setActiveTab,
  dispararAlertasStockBajo,
  recalcularCotizacionesNoAceptadas,
  runAlertAutoCloseReconciliation
}: UseCatalogosAndWorkspaceParams) {
  // Crear o Actualizar Cliente Inteligente (Anti-Duplicados por ID, NIT/CC, Teléfono 10d o Correo)
  const handleAddCliente = (nuevo: Cliente, opciones?: { allowShorterName?: boolean }): Cliente => {
    markLocalMutation();
    const { exactMatch } = buscarCoincidenciasCliente(nuevo, clientes);

    if (exactMatch) {
      const { clienteActualizado, huboCambios } = enriquecerClienteExistente(exactMatch, nuevo, opciones);
      if (huboCambios) {
        const updatedList = clientes.map(c => c.id === exactMatch.id ? clienteActualizado : c);
        setClientes(updatedList);
        StorageService.saveClientes(updatedList);

        // Propagar datos actualizados del cliente en cotizaciones en memoria
        setCotizaciones(prev => {
          const updatedCots = prev.map(cot =>
            cot.cliente?.id === exactMatch.id ? { ...cot, cliente: clienteActualizado } : cot
          );
          StorageService.saveCotizaciones(updatedCots);
          return updatedCots;
        });

        CloudSyncService.saveCliente(clienteActualizado, opciones).then(() => markLocalMutation());
      }
      return clienteActualizado;
    }

    const clienteLimpio: Cliente = {
      ...nuevo,
      nombre: (nuevo.nombre || 'Cliente General').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(),
      telefono: (nuevo.telefono || '').trim(),
      nit_cc: normalizarNitCc(nuevo.nit_cc),
      correo: normalizarCorreo(nuevo.correo)
    };

    const tempId = clienteLimpio.id;
    const updated = [clienteLimpio, ...clientes];
    setClientes(updated);
    StorageService.saveClientes(updated);

    CloudSyncService.saveCliente(clienteLimpio, opciones).then((realId) => {
      markLocalMutation();
      if (realId && realId !== tempId) {
        setClientes(prev => {
          const sinDuplicado = prev.filter(c => c.id !== tempId && c.id !== realId);
          const merged = [{ ...clienteLimpio, id: realId }, ...sinDuplicado];
          StorageService.saveClientes(merged);
          return merged;
        });
        setVentasExpress(prev => {
          const upd = prev.map(v => v.cliente_id === tempId ? { ...v, cliente_id: realId } : v);
          StorageService.saveVentasExpress(upd);
          return upd;
        });
        setCotizaciones(prev => {
          const upd = prev.map(c => c.cliente?.id === tempId ? { ...c, cliente: { ...c.cliente, id: realId } } : c);
          StorageService.saveCotizaciones(upd);
          return upd;
        });
      }
    });

    return clienteLimpio;
  };

  // Handlers para Producción Interna / Pruebas / Exhibición
  const handleGuardarProduccionInterna = (nuevoRegistro: RegistroProduccionInterna, descontarStock: boolean) => {
    const updated = [nuevoRegistro, ...produccionesInternas];
    setProduccionesInternas(updated);
    StorageService.saveProduccionesInternas(updated);
    CloudSyncService.saveProduccionInterna(nuevoRegistro);

    if (descontarStock && nuevoRegistro.material_id && nuevoRegistro.peso_consumido_g > 0) {
      if (nuevoRegistro.tecnologia === 'FDM_FILAMENTO') {
        const updatedFilamentos = filamentos.map(f => {
          if (f.id === nuevoRegistro.material_id) {
            const nuevoStock = Math.max(0, Math.round(((f.stock_actual_g || 1000) - nuevoRegistro.peso_consumido_g) * 10) / 10);
            return { ...f, stock_actual_g: nuevoStock };
          }
          return f;
        });
        setFilamentos(updatedFilamentos);
        StorageService.saveFilamentos(updatedFilamentos);
        const filAfectado = updatedFilamentos.find(f => f.id === nuevoRegistro.material_id);
        if (filAfectado) {
          CloudSyncService.saveFilamento(filAfectado);
          dispararAlertasStockBajo({
            filamentosAfectados: [filAfectado],
            origenNota: `Prod. Interna: ${nuevoRegistro.nombre_pieza}`
          });
        }
      } else {
        const updatedResinas = resinas.map(r => {
          if (r.id === nuevoRegistro.material_id) {
            const nuevoPeso = Math.max(0, Math.round(((r.peso_g || 1000) - nuevoRegistro.peso_consumido_g) * 10) / 10);
            return { ...r, peso_g: nuevoPeso };
          }
          return r;
        });
        setResinas(updatedResinas);
        StorageService.saveResinas(updatedResinas);
        const resAfectada = updatedResinas.find(r => r.id === nuevoRegistro.material_id);
        if (resAfectada) {
          CloudSyncService.saveResina(resAfectada);
          dispararAlertasStockBajo({
            resinasAfectadas: [resAfectada],
            origenNota: `Prod. Interna: ${nuevoRegistro.nombre_pieza}`
          });
        }
      }
    }
    toast.success(`Pieza "${nuevoRegistro.nombre_pieza}" registrada en producción interna.`);
    requestScrollToPageTop('smooth');
  };

  const handleEliminarProduccionInterna = (id: string) => {
    const updated = produccionesInternas.filter(p => p.id !== id);
    setProduccionesInternas(updated);
    StorageService.saveProduccionesInternas(updated);
    CloudSyncService.deleteProduccionInterna(id);
    toast.info('Registro de producción interna eliminado.');
  };

  const handleUpdateProductosStock = (items: ProductoStock[]) => {
    markLocalMutation('stock');
    const prevById = new Map(productosStock.map(p => [p.id, p]));
    const nextIds = new Set(items.map(p => p.id));
    const changedItems = items.filter(prod => {
      const prev = prevById.get(prod.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(prod);
    });
    const removedItems = productosStock.filter(p => !nextIds.has(p.id));

    setProductosStock(items);
    StorageService.saveProductosStock(items);
    runAlertAutoCloseReconciliation({ productosStock: items });

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changedItems.map(prod => CloudSyncService.saveProductoStock(prod)),
        ...removedItems.map(rem => CloudSyncService.deleteProductoStock(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('stock'));
      }
    }
    requestScrollToPageTop('smooth');
  };

  const handleDeleteProductoStock = async (id: string, _nombre?: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('stock');
    const prevStock = productosStock;
    const updated = productosStock.filter(p => p.id !== id);
    setProductosStock(updated);
    StorageService.saveProductosStock(updated);
    runAlertAutoCloseReconciliation({ productosStock: updated });

    if (!CloudSyncService.isAvailable()) {
      return { success: true };
    }

    const res = await CloudSyncService.deleteProductoStock(id);
    markLocalMutation('stock');
    if (!res.success) {
      // Rollback local si Supabase rechazó la eliminación
      setProductosStock(prevStock);
      StorageService.saveProductosStock(prevStock);
      runAlertAutoCloseReconciliation({ productosStock: prevStock });
      return { success: false, error: res.error || 'No se pudo eliminar el producto en Supabase.' };
    }

    return { success: true };
  };

  const handleUpdateResinas = (nextResinas: Resina[]) => {
    markLocalMutation('catalogo');
    const prevById = new Map(resinas.map(r => [r.id, r]));
    const nextIds = new Set(nextResinas.map(r => r.id));
    const changed = nextResinas.filter(r => {
      const prev = prevById.get(r.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(r);
    });
    const removed = resinas.filter(r => !nextIds.has(r.id));

    setResinas(nextResinas);
    StorageService.saveResinas(nextResinas);
    recalcularCotizacionesNoAceptadas(nextResinas, filamentos, insumos, maquinas, personal, config);

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changed.map(r => CloudSyncService.saveResina(r)),
        ...removed.map(rem => CloudSyncService.deleteResina(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('catalogo'));
      }
    }
  };

  const handleDeleteResina = async (id: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('catalogo');
    const prev = resinas;
    const updated = resinas.filter(r => r.id !== id);
    setResinas(updated);
    StorageService.saveResinas(updated);
    recalcularCotizacionesNoAceptadas(updated, filamentos, insumos, maquinas, personal, config);

    if (!CloudSyncService.isAvailable()) return { success: true };

    const ok = await CloudSyncService.deleteResina(id);
    markLocalMutation('catalogo');
    if (!ok) {
      setResinas(prev);
      StorageService.saveResinas(prev);
      recalcularCotizacionesNoAceptadas(prev, filamentos, insumos, maquinas, personal, config);
      return { success: false, error: 'No se pudo eliminar la resina en Supabase.' };
    }
    return { success: true };
  };

  const handleUpdateFilamentos = (nextFilamentos: Filamento[]) => {
    markLocalMutation('catalogo');
    const prevById = new Map(filamentos.map(f => [f.id, f]));
    const nextIds = new Set(nextFilamentos.map(f => f.id));
    const changed = nextFilamentos.filter(f => {
      const prev = prevById.get(f.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(f);
    });
    const removed = filamentos.filter(f => !nextIds.has(f.id));

    setFilamentos(nextFilamentos);
    StorageService.saveFilamentos(nextFilamentos);
    recalcularCotizacionesNoAceptadas(resinas, nextFilamentos, insumos, maquinas, personal, config);

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changed.map(f => CloudSyncService.saveFilamento(f)),
        ...removed.map(rem => CloudSyncService.deleteFilamento(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('catalogo'));
      }
    }
  };

  const handleDeleteFilamento = async (id: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('catalogo');
    const prev = filamentos;
    const updated = filamentos.filter(f => f.id !== id);
    setFilamentos(updated);
    StorageService.saveFilamentos(updated);
    recalcularCotizacionesNoAceptadas(resinas, updated, insumos, maquinas, personal, config);

    if (!CloudSyncService.isAvailable()) return { success: true };

    const ok = await CloudSyncService.deleteFilamento(id);
    markLocalMutation('catalogo');
    if (!ok) {
      setFilamentos(prev);
      StorageService.saveFilamentos(prev);
      recalcularCotizacionesNoAceptadas(resinas, prev, insumos, maquinas, personal, config);
      return { success: false, error: 'No se pudo eliminar el filamento en Supabase.' };
    }
    return { success: true };
  };

  const handleUpdateInsumos = (nextInsumos: Insumo[]) => {
    markLocalMutation('catalogo');
    const prevById = new Map(insumos.map(i => [i.id, i]));
    const nextIds = new Set(nextInsumos.map(i => i.id));
    const changed = nextInsumos.filter(i => {
      const prev = prevById.get(i.id);
      return !prev || JSON.stringify(prev) !== JSON.stringify(i);
    });
    const removed = insumos.filter(i => !nextIds.has(i.id));

    setInsumos(nextInsumos);
    StorageService.saveInsumos(nextInsumos);
    recalcularCotizacionesNoAceptadas(resinas, filamentos, nextInsumos, maquinas, personal, config);

    if (CloudSyncService.isAvailable()) {
      const tasks: Promise<unknown>[] = [
        ...changed.map(i => CloudSyncService.saveInsumo(i)),
        ...removed.map(rem => CloudSyncService.deleteInsumo(rem.id)),
      ];
      if (tasks.length > 0) {
        Promise.all(tasks).finally(() => markLocalMutation('catalogo'));
      }
    }
  };

  const handleDeleteInsumo = async (id: string): Promise<{ success: boolean; error?: string }> => {
    markLocalMutation('catalogo');
    const prev = insumos;
    const updated = insumos.filter(i => i.id !== id);
    setInsumos(updated);
    StorageService.saveInsumos(updated);
    recalcularCotizacionesNoAceptadas(resinas, filamentos, updated, maquinas, personal, config);

    if (!CloudSyncService.isAvailable()) return { success: true };

    const ok = await CloudSyncService.deleteInsumo(id);
    markLocalMutation('catalogo');
    if (!ok) {
      setInsumos(prev);
      StorageService.saveInsumos(prev);
      recalcularCotizacionesNoAceptadas(resinas, filamentos, prev, maquinas, personal, config);
      return { success: false, error: 'No se pudo eliminar el insumo en Supabase.' };
    }
    return { success: true };
  };

  const handleGuardarTarea = (nueva: TareaEquipo) => {
    const updated = [nueva, ...tareas];
    setTareas(updated);
    StorageService.saveTareas(updated);
    CloudSyncService.saveTareaEquipo(nueva);
  };

  const handleActualizarTarea = (tarea: TareaEquipo) => {
    const updated = tareas.map(t => t.id === tarea.id ? tarea : t);
    setTareas(updated);
    StorageService.saveTareas(updated);
    CloudSyncService.saveTareaEquipo(tarea);
  };

  const handleEliminarTarea = (id: string) => {
    const updated = tareas.filter(t => t.id !== id);
    setTareas(updated);
    StorageService.saveTareas(updated);
    CloudSyncService.deleteTareaEquipo(id);
  };

  // Handlers para Solicitudes S.O.S de Insumos (con Reabastecimiento Automático de Bodega y Eliminación CRUD)
  const handleCrearSolicitudInsumo = (solicitud: SolicitudInsumo) => {
    const updated = [solicitud, ...solicitudesInsumos];
    setSolicitudesInsumos(updated);
    StorageService.saveSolicitudesInsumos(updated);
    CloudSyncService.saveSolicitudInsumo(solicitud);
  };

  const handleActualizarSolicitudInsumo = (
    solicitud: SolicitudInsumo,
    opciones?: { sumarAlInventario?: boolean }
  ) => {
    let solicitudFinal: SolicitudInsumo = { ...solicitud };

    if (
      solicitudFinal.estado === 'recibido' &&
      opciones?.sumarAlInventario &&
      !solicitudFinal.stock_reabastecido
    ) {
      const reab = calcularReabastecimientoAlRecibir(solicitudFinal, {
        resinas,
        filamentos,
        insumos
      });

      if (reab.aplicado) {
        if (reab.resinaActualizada) {
          const updRes = resinas.map(r => (r.id === reab.resinaActualizada!.id ? reab.resinaActualizada! : r));
          setResinas(updRes);
          StorageService.saveResinas(updRes);
          CloudSyncService.saveResina(reab.resinaActualizada);
        } else if (reab.filamentoActualizado) {
          const updFil = filamentos.map(f => (f.id === reab.filamentoActualizado!.id ? reab.filamentoActualizado! : f));
          setFilamentos(updFil);
          StorageService.saveFilamentos(updFil);
          CloudSyncService.saveFilamento(reab.filamentoActualizado);
        } else if (reab.insumoActualizado) {
          const updIns = insumos.map(i => (i.id === reab.insumoActualizado!.id ? reab.insumoActualizado! : i));
          setInsumos(updIns);
          StorageService.saveInsumos(updIns);
          CloudSyncService.saveInsumo(reab.insumoActualizado);
        }
        solicitudFinal.stock_reabastecido = true;
        toast.success(`📦 Bodega reabastecida: ${reab.mensaje}`);
      } else {
        toast.info(`Orden marcada como recibida (${reab.mensaje}).`);
      }
    }

    const updated = solicitudesInsumos.map(s => (s.id === solicitudFinal.id ? solicitudFinal : s));
    setSolicitudesInsumos(updated);
    StorageService.saveSolicitudesInsumos(updated);
    CloudSyncService.saveSolicitudInsumo(solicitudFinal);
  };

  const handleEliminarSolicitudInsumo = (id: string) => {
    const updated = solicitudesInsumos.filter(s => s.id !== id);
    setSolicitudesInsumos(updated);
    StorageService.saveSolicitudesInsumos(updated);
    CloudSyncService.deleteSolicitudInsumo(id);
    toast.info('Orden de insumo eliminada.');
  };

  const handleSaveHerramienta = async (tool: HerramientaLink) => {
    markLocalMutation();
    setHerramientas(prev => {
      const exists = prev.some(t => t.id === tool.id);
      const updated = exists ? prev.map(t => (t.id === tool.id ? tool : t)) : [tool, ...prev];
      StorageService.saveHerramientas(updated);
      return updated;
    });
    await CloudSyncService.saveHerramienta(tool);
  };

  const handleDeleteHerramienta = async (id: string) => {
    markLocalMutation();
    setHerramientas(prev => {
      const updated = prev.filter(t => t.id !== id);
      StorageService.saveHerramientas(updated);
      return updated;
    });
    await CloudSyncService.deleteHerramienta(id);
  };

  const handleRestoreDefaultHerramientas = async () => {
    markLocalMutation();
    const merged = StorageService.mergeMissingDefaultHerramientas(herramientas);
    setHerramientas(merged);
    StorageService.saveHerramientas(merged);
    const ok = await CloudSyncService.saveHerramientasBatch(merged);
    toast.success(
      ok
        ? `Catálogo restaurado (${merged.length} herramientas sincronizadas con Supabase).`
        : `Catálogo restaurado localmente (${merged.length} herramientas).`
    );
  };

  // Integración Google Calendar OAuth Return (?code=...&state=wjg_gcal_oauth)
  const refreshGoogleCalendarStatus = async () => {
    const st = await GoogleCalendarService.getStatus();
    if (st) setGoogleCalendarStatus(st);
  };

  const handleSyncGoogleCalendar = async () => {
    const res = await GoogleCalendarService.pullEvents();
    if (!res.success) {
      toast.error(res.error || 'No se pudo sincronizar con Google Calendar.');
      return;
    }
    const freshEvents = await CloudSyncService.fetchCalendarEvents();
    if (freshEvents !== null) {
      setCalendarEvents(freshEvents);
      StorageService.saveCalendarEvents(freshEvents);
    }
    await refreshGoogleCalendarStatus();
    toast.success(`Google Calendar sincronizado (${res.synced_count ?? 0} eventos actualizados).`);
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !isStaffAuthenticated) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (!code || state !== 'wjg_gcal_oauth') return;

    const redirectUri = `${window.location.origin}/`;
    const teamEmails = usuariosTaller
      .filter(u => u.activo !== false && u.email)
      .map(u => u.email!);

    params.delete('code');
    params.delete('state');
    params.delete('scope');
    const nextQ = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${nextQ ? `?${nextQ}` : ''}${window.location.hash || ''}`);

    GoogleCalendarService.exchangeCode(code, redirectUri, activeOperator, teamEmails)
      .then(async res => {
        if (res.success) {
          toast.success(`Google Calendar conectado (${res.google_email}). Calendario compartido listo para el equipo.`);
          setActiveHub('taller');
          setActiveTab('calendario');
          await refreshGoogleCalendarStatus();
          await handleSyncGoogleCalendar();
        } else {
          toast.error(res.error || 'No se pudo completar la vinculación con Google Calendar.');
        }
      })
      .catch(() => {
        toast.error('Error conectando con Google Calendar.');
      });
  }, [isStaffAuthenticated]);

  const handleSaveCalendarEvent = async (
    event: CalendarEvent,
    options: { notifyTeam: boolean; syncGoogle: boolean }
  ) => {
    markLocalMutation();
    const exists = calendarEvents.some(e => e.id === event.id);
    let savedEvent: CalendarEvent = {
      ...event,
      sync_status: options.syncGoogle && googleCalendarStatus?.connected ? 'pending' : event.sync_status || 'local',
    };

    // 1. Optimista local + Supabase
    setCalendarEvents(prev => {
      const next = exists ? prev.map(e => (e.id === savedEvent.id ? savedEvent : e)) : [savedEvent, ...prev];
      StorageService.saveCalendarEvents(next);
      return next;
    });
    await CloudSyncService.saveCalendarEvent(savedEvent);

    // 2. Sincronización con Google Calendar + Google Meet
    if (options.syncGoogle && googleCalendarStatus?.connected) {
      const gRes = savedEvent.google_event_id
        ? await GoogleCalendarService.updateEvent(savedEvent.google_event_id, savedEvent, { localEventId: savedEvent.id })
        : await GoogleCalendarService.createEvent(savedEvent, savedEvent.id);

      if (gRes.success) {
        savedEvent = {
          ...savedEvent,
          google_event_id: gRes.google_event_id || savedEvent.google_event_id,
          google_calendar_id: gRes.google_calendar_id || savedEvent.google_calendar_id,
          google_html_link: gRes.google_html_link || savedEvent.google_html_link,
          meet_link: gRes.meet_link || savedEvent.meet_link,
          sync_status: 'synced',
          sync_error: undefined,
          last_synced_at: gRes.last_synced_at || new Date().toISOString(),
          es_evento_google: true,
        };
        setCalendarEvents(prev => {
          const next = prev.map(e => (e.id === savedEvent.id ? savedEvent : e));
          StorageService.saveCalendarEvents(next);
          return next;
        });
        await CloudSyncService.saveCalendarEvent(savedEvent);
      } else {
        toast.warning(`Evento guardado en la app, pero Google Calendar reportó: ${gRes.error}`);
      }
    }

    // 3. Notificación multicanal WhatsApp + Correo si aplica
    if (options.notifyTeam) {
      const req = buildMeetingNotificationPayload(
        savedEvent,
        exists ? 'updated' : 'created',
        usuariosTaller,
        config
      );
      MessagingHubService.dispatch(req).then(summary => {
        if (summary.success) {
          toast.success(`Evento guardado y notificado (${summary.summaryText})`);
        } else {
          toast.info(`Evento guardado. ${savedEvent.meet_link ? 'Meet listo.' : ''}`);
        }
      });
    } else {
      toast.success(exists ? 'Evento actualizado correctamente.' : 'Evento creado en la agenda.');
    }
  };

  const handleDeleteCalendarEvent = async (event: CalendarEvent) => {
    if (!canUserCancelOrDeleteEvent(event, currentUser)) {
      toast.error('Solo el creador o un Administrador puede cancelar o eliminar esta reunión.');
      return;
    }
    markLocalMutation();

    // 1. Eliminar estado local + StorageService + Supabase
    setCalendarEvents(prev => {
      const next = prev.filter(e => e.id !== event.id);
      StorageService.saveCalendarEvents(next);
      return next;
    });
    await CloudSyncService.deleteCalendarEvent(event.id);

    // 2. Cancelar en espejo en Google Calendar
    if (event.google_event_id && googleCalendarStatus?.connected) {
      const delRes = await GoogleCalendarService.deleteEvent(event.google_event_id, event.google_calendar_id);
      if (!delRes.success) {
        toast.warning(`Eliminado localmente, pero Google Calendar reportó: ${delRes.error}`);
      }
    }

    // 3. Notificar cancelación si tenía invitados / Meet
    if ((event.invitados && event.invitados.length > 0) || event.meet_link) {
      const req = buildMeetingNotificationPayload(event, 'cancelled', usuariosTaller, config);
      MessagingHubService.dispatch(req).catch(() => {});
    }

    toast.success(`Evento "${event.titulo}" cancelado y eliminado.`);
  };

  // Gestión Centralizada de Plantillas de Mensajería (WhatsApp + Correo HTML)
  const handleSavePlantilla = async (plantilla: PlantillaMensaje) => {
    markLocalMutation();
    const stamped: PlantillaMensaje = {
      ...plantilla,
      updated_by: activeOperator || 'Sistema',
      updated_at: new Date().toISOString()
    };

    setPlantillasMensajes(prev => {
      const exists = prev.some(p => p.clave === stamped.clave);
      const next = exists
        ? prev.map(p => (p.clave === stamped.clave ? stamped : p))
        : [stamped, ...prev];
      StorageService.savePlantillasMensajes(next);
      return next;
    });

    const saved = await CloudSyncService.savePlantillaMensaje(stamped);
    if (saved) {
      setPlantillasMensajes(prev => {
        const next = mergeTemplatesWithDefaults(
          prev.map(p => (p.clave === saved.clave ? saved : p))
        );
        StorageService.savePlantillasMensajes(next);
        return next;
      });
      toast.success(`Plantilla "${stamped.nombre}" guardada y sincronizada en Supabase.`);
    } else {
      toast.warning(`Plantilla "${stamped.nombre}" guardada localmente (pendiente de sincronización).`);
    }
  };

  const handleDeletePlantilla = async (plantilla: PlantillaMensaje) => {
    if (plantilla.es_sistema) {
      toast.warning('Las plantillas base del sistema no se eliminan; usa "Restaurar" o desactívala.');
      return;
    }
    markLocalMutation();

    setPlantillasMensajes(prev => {
      const next = prev.filter(p => p.clave !== plantilla.clave);
      StorageService.savePlantillasMensajes(next);
      return next;
    });

    const ok = await CloudSyncService.deletePlantillaMensaje(plantilla.id || plantilla.clave);
    toast.success(
      ok
        ? `Plantilla personalizada "${plantilla.nombre}" eliminada de la base de datos.`
        : `Plantilla personalizada "${plantilla.nombre}" eliminada localmente.`
    );
  };

  const handleRestoreDefaultPlantilla = async (clave: string) => {
    const base = getDefaultTemplateByKey(clave);
    if (!base) {
      toast.error(`No existe plantilla base oficial para la clave "${clave}".`);
      return;
    }
    const existing = plantillasMensajes.find(p => p.clave === clave);
    const restored: PlantillaMensaje = {
      ...base,
      id: existing?.id || base.id,
      updated_by: activeOperator || 'Sistema',
      updated_at: new Date().toISOString()
    };
    markLocalMutation();

    setPlantillasMensajes(prev => {
      const exists = prev.some(p => p.clave === clave);
      const next = exists
        ? prev.map(p => (p.clave === clave ? restored : p))
        : [...prev, restored];
      StorageService.savePlantillasMensajes(next);
      return next;
    });

    const saved = await CloudSyncService.savePlantillaMensaje(restored);
    toast.success(
      saved
        ? `Plantilla "${restored.nombre}" restaurada a su versión oficial y sincronizada.`
        : `Plantilla "${restored.nombre}" restaurada localmente.`
    );
  };

  const handleSaveTarifarioCategoria = (categoria: TarifarioCategoria, isEdit: boolean) => {
    markLocalMutation();
    setTarifarioCategorias(prev => {
      const next = isEdit
        ? prev.map(c => (c.id === categoria.id ? categoria : c))
        : [...prev, categoria];
      const sorted = [...next].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
      StorageService.saveTarifarioCategorias(sorted);
      return sorted;
    });
    CloudSyncService.saveTarifarioCategoria(categoria);
  };

  const handleDeleteTarifarioCategoria = (categoriaId: string) => {
    markLocalMutation();
    setTarifarioCategorias(prev => {
      const next = prev.filter(c => c.id !== categoriaId);
      StorageService.saveTarifarioCategorias(next);
      return next;
    });
    CloudSyncService.deleteTarifarioCategoria(categoriaId);
  };

  const handleSaveTarifaTamano = (tarifa: TarifaTamano, isEdit: boolean) => {
    markLocalMutation();
    setTarifasTamanos(prev => {
      const next = isEdit
        ? prev.map(t => (t.id === tarifa.id ? tarifa : t))
        : [...prev, tarifa];
      const sorted = [...next].sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999) || (a.altura_cm ?? 999) - (b.altura_cm ?? 999));
      StorageService.saveTarifasTamanos(sorted);
      return sorted;
    });
    CloudSyncService.saveTarifaTamano(tarifa);
  };

  const handleDeleteTarifaTamano = (tarifaId: string) => {
    markLocalMutation();
    setTarifasTamanos(prev => {
      const next = prev.filter(t => t.id !== tarifaId);
      StorageService.saveTarifasTamanos(next);
      return next;
    });
    CloudSyncService.deleteTarifaTamano(tarifaId);
  };

  const handleSaveCupon = async (cupon: CuponDescuento) => {
    markLocalMutation();
    setCupones(prev => {
      const exists = prev.some(c => c.id === cupon.id);
      const next = exists ? prev.map(c => (c.id === cupon.id ? cupon : c)) : [cupon, ...prev];
      StorageService.saveCupones(next);
      return next;
    });
    await CloudSyncService.saveCupon(cupon);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteCupon = async (id: string) => {
    markLocalMutation();
    setCupones(prev => {
      const next = prev.filter(c => c.id !== id);
      StorageService.saveCupones(next);
      return next;
    });
    await CloudSyncService.deleteCupon(id);
  };

  const handleRegistrarUsoCupon = (codigo: string) => {
    const clean = codigo.trim().toUpperCase();
    if (!clean) return;
    setCupones(prev => {
      const next = prev.map(c =>
        c.codigo.trim().toUpperCase() === clean
          ? { ...c, usos_actuales: (c.usos_actuales || 0) + 1 }
          : c
      );
      StorageService.saveCupones(next);
      return next;
    });
    CloudSyncService.incrementarUsoCupon(clean);
  };

  const handleActualizarPrecioVitrina = (producto: ProductoStock) => {
    markLocalMutation();
    setProductosStock(prev => {
      const next = prev.map(p => (p.id === producto.id ? producto : p));
      StorageService.saveProductosStock(next);
      return next;
    });
    CloudSyncService.saveProductoStock(producto);
  };

  return {
    handleAddCliente,
    handleGuardarProduccionInterna,
    handleEliminarProduccionInterna,
    handleUpdateProductosStock,
    handleDeleteProductoStock,
    handleUpdateResinas,
    handleDeleteResina,
    handleUpdateFilamentos,
    handleDeleteFilamento,
    handleUpdateInsumos,
    handleDeleteInsumo,
    handleGuardarTarea,
    handleActualizarTarea,
    handleEliminarTarea,
    handleCrearSolicitudInsumo,
    handleActualizarSolicitudInsumo,
    handleEliminarSolicitudInsumo,
    handleSaveHerramienta,
    handleDeleteHerramienta,
    handleRestoreDefaultHerramientas,
    refreshGoogleCalendarStatus,
    handleSyncGoogleCalendar,
    handleSaveCalendarEvent,
    handleDeleteCalendarEvent,
    handleSavePlantilla,
    handleDeletePlantilla,
    handleRestoreDefaultPlantilla,
    handleSaveTarifarioCategoria,
    handleDeleteTarifarioCategoria,
    handleSaveTarifaTamano,
    handleDeleteTarifaTamano,
    handleSaveCupon,
    handleDeleteCupon,
    handleRegistrarUsoCupon,
    handleActualizarPrecioVitrina
  };
}
