import React from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { calcularCotizacionIntegral, recalcularPiezaPorModoMargen, ParametrosPiezaInput } from '../../services/calculationEngine';
import { calcularDescuentoVolumenSugerido, calcularTotalesCotizacion } from '../../features/cotizador/utils/pricingCalculator';
import { isEstadoPagoFiado } from '../../services/operationalRulesService';
import {
  extractExtraMachineProcesses,
  sanitizeMaquinasInvolucradas
} from '../../services/machineProcessesHelper';
import { DEFAULT_WORKSHOP_OPERATOR, normalizeOwnerName, resolveOwnerId } from '../../utils/salesOwnership';
import type { UsuarioTaller } from '../../types/usuarios.types';
import type { TabType, Resina, Filamento, Insumo, Maquina, Personal, Cliente, ConfiguracionTaller, PiezaCotizada, Cotizacion, OrdenTrabajo, CuentaCobro, EstadoPago, EstadoRevisionDocumento, ProductoStock, VentaExpress, ModoMargen, CancelacionCotizacionOptions } from '../../types';

export interface UseCotizacionesHandlersParams {
  activeOperator: string;
  currentUser: { id: string; nombre: string; rol: string };
  usuariosTaller: UsuarioTaller[];
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  maquinas: Maquina[];
  personal: Personal[];
  config: ConfiguracionTaller;
  draftPieces: PiezaCotizada[];
  editingCotizacion: Cotizacion | null;
  pieceToEditInCalculator: PiezaCotizada | null;
  setCotizaciones: React.Dispatch<React.SetStateAction<Cotizacion[]>>;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setCuentas: React.Dispatch<React.SetStateAction<CuentaCobro[]>>;
  setDraftPieces: React.Dispatch<React.SetStateAction<PiezaCotizada[]>>;
  setEditingCotizacion: React.Dispatch<React.SetStateAction<Cotizacion | null>>;
  setPieceToEditInCalculator: React.Dispatch<React.SetStateAction<PiezaCotizada | null>>;
  setStlAppliedData: React.Dispatch<React.SetStateAction<any>>;
  syncCloudDataRef: React.MutableRefObject<(() => Promise<void>) | null>;
  revertirMaterialesDeOTs: (otsTarget: OrdenTrabajo[]) => void;
  setActiveTab: React.Dispatch<React.SetStateAction<TabType>>;
  setSavingCloudLabel: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingOutboxCount: React.Dispatch<React.SetStateAction<number>>;
  markLocalMutation: (entity?: string) => void;
  isUuidStrict: (str?: string) => boolean;
  runAlertAutoCloseReconciliation: (overrides?: {
    cotizaciones?: Cotizacion[];
    ventasExpress?: VentaExpress[];
    cuentas?: CuentaCobro[];
    ordenes?: OrdenTrabajo[];
    productosStock?: ProductoStock[];
  }) => Promise<void>;
}

export function useCotizacionesHandlers({
  activeOperator,
  currentUser,
  usuariosTaller,
  cotizaciones,
  ordenes,
  cuentas,
  resinas,
  filamentos,
  insumos,
  maquinas,
  personal,
  config,
  draftPieces,
  editingCotizacion,
  pieceToEditInCalculator,
  setCotizaciones,
  setOrdenes,
  setCuentas,
  setDraftPieces,
  setEditingCotizacion,
  setPieceToEditInCalculator,
  setStlAppliedData,
  syncCloudDataRef,
  revertirMaterialesDeOTs,
  setActiveTab,
  setSavingCloudLabel,
  setPendingOutboxCount,
  markLocalMutation,
  isUuidStrict,
  runAlertAutoCloseReconciliation
}: UseCotizacionesHandlersParams) {
  // Helper para persistir de inmediato cualquier edición de pieza dentro de una cotización activa (en cualquier estado)
  const sincronizarPiezasEnCotizacionActiva = (nuevasPiezas: PiezaCotizada[]) => {
    if (!editingCotizacion) return;
    markLocalMutation();

    const subtotal = nuevasPiezas.reduce((sum, it) => sum + it.precio_total, 0);
    const descuentoMonto = editingCotizacion.descuento_porcentaje
      ? Math.round(subtotal * (editingCotizacion.descuento_porcentaje / 100))
      : (editingCotizacion.descuento_monto || 0);
    const subtotalConDescuento = Math.max(0, subtotal - descuentoMonto);
    const ivaMonto = editingCotizacion.iva_porcentaje
      ? Math.round(subtotalConDescuento * (editingCotizacion.iva_porcentaje / 100))
      : 0;
    const nuevoTotal = Math.ceil((subtotalConDescuento + ivaMonto) / 100) * 100;
    const abonoActual = editingCotizacion.abono || 0;
    const nuevoSaldo = Math.max(0, nuevoTotal - abonoActual);

    const cotActualizada: Cotizacion = {
      ...editingCotizacion,
      items: nuevasPiezas,
      subtotal,
      descuento_monto: descuentoMonto,
      iva_monto: ivaMonto,
      total: nuevoTotal,
      saldo_pendiente: nuevoSaldo
    };

    setEditingCotizacion(cotActualizada);
    setCotizaciones(prev => {
      const updated = prev.map(c => c.id === cotActualizada.id ? cotActualizada : c);
      StorageService.saveCotizaciones(updated);
      return updated;
    });
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
    CloudSyncService.saveCotizacion(cotActualizada).then(() => markLocalMutation());
  };

  // Recalcular automáticamente las cotizaciones NO aceptadas cuando cambian tarifas/costos de insumos o materiales
  const recalcularCotizacionesNoAceptadas = (
    nextResinas: Resina[],
    nextFilamentos: Filamento[],
    nextInsumos: Insumo[],
    nextMaquinas: Maquina[],
    nextPersonal: Personal[],
    nextConfig: ConfiguracionTaller
  ) => {
    let cotizacionesRecalculadasCount = 0;

    const recalcularListaPiezas = (piezas: PiezaCotizada[]): { nuevas: PiezaCotizada[]; huboCambio: boolean } => {
      let huboCambio = false;
      const nuevas = piezas.map(it => {
        const esFDM = it.tecnologia === 'FDM_FILAMENTO' || !!it.filamento_id;
        const resina = (nextResinas || []).find(r => r.id === it.resina_id || r.tipo.toLowerCase() === it.resina_nombre?.toLowerCase()) || (nextResinas || [])[0];
        const filamento = (nextFilamentos || []).find(f => f.id === it.filamento_id || `${f.marca} ${f.tipo} ${f.color}`.toLowerCase() === (it.filamento_nombre || '').toLowerCase()) || (nextFilamentos || [])[0];
        const impresora = (nextMaquinas || []).find(m => m.id === it.maquina_id || m.nombre.toLowerCase() === it.maquina_nombre?.toLowerCase()) || (nextMaquinas || [])[0];

        if (!impresora || (!esFDM && !resina) || (esFDM && !filamento && !resina)) return it;

        const pinturas = (it.lista_pinturas || []).map(p => {
          const ins = (nextInsumos || []).find(i => (p.insumo_id && i.id === p.insumo_id) || i.nombre.toLowerCase() === p.nombre.toLowerCase()) || {
            id: p.insumo_id || 'ins-p', nombre: p.nombre, costo_unitario: p.cantidad_ml > 0 ? p.costo / p.cantidad_ml : 0, categoria: 'Pintura'
          };
          return { insumo: ins as any, cantidad_ml: p.cantidad_ml };
        });

        const accesorios = (it.lista_accesorios || []).map(a => {
          const ins = (nextInsumos || []).find(i => (a.insumo_id && i.id === a.insumo_id) || i.nombre.toLowerCase() === a.nombre.toLowerCase()) || {
            id: a.insumo_id || 'ins-a', nombre: a.nombre, costo_unitario: a.cantidad > 0 ? a.costo / a.cantidad : 0, categoria: 'Accesorio'
          };
          return {
            insumo: ins as any,
            cantidad: a.cantidad,
            modo_consumo: a.modo_consumo || 'unidad',
            valor_entrada: a.valor_entrada ?? (a.modo_consumo === 'porcentaje' ? Math.round(a.cantidad * 10000) / 100 : a.cantidad)
          };
        });

        const empaques = (it.lista_empaques || []).map(e => {
          const ins = (nextInsumos || []).find(i => (e.insumo_id && i.id === e.insumo_id) || i.nombre.toLowerCase() === e.nombre.toLowerCase()) || {
            id: e.insumo_id || 'ins-e', nombre: e.nombre, costo_unitario: e.cantidad > 0 ? e.costo / e.cantidad : 0, categoria: 'Empaque'
          };
          return { insumo: ins as any, cantidad: e.cantidad };
        });

        const estacionCurado = it.curado_maquina_id ? (nextMaquinas || []).find(m => m.id === it.curado_maquina_id) : undefined;
        const maquinaPintura = it.compresor_maquina_id ? (nextMaquinas || []).find(m => m.id === it.compresor_maquina_id) : undefined;

        const inputRecalc: ParametrosPiezaInput = {
          nombre_item: it.nombre_item,
          cantidad: it.cantidad,
          alto_mm: it.alto_mm,
          ancho_mm: it.ancho_mm,
          profundidad_mm: it.profundidad_mm,
          tecnologia: esFDM ? 'FDM_FILAMENTO' : 'SLA_RESINA',
          resina,
          filamentoSeleccionado: filamento,
          materialFilamento: it.material_filamento || filamento?.tipo,
          pesoFilamentoG: it.peso_filamento_g ?? it.peso_estimado_g,
          costoRolloKg: filamento ? Math.round(filamento.costo_gramo * 1000) : it.costo_filamento_kg,
          tiempoFDMMin: it.tiempo_impresion_min,
          impresora,
          tiempoImpresionManualMin: it.tiempo_impresion_min,
          tiempoImpresionModo: it.tiempo_impresion_modo || 'manual',
          modoCalculoResina: it.modo_calculo_resina,
          pesoResinaManualG: it.gramos_resina_manual,
          mermaPorcentajeResina: it.merma_porcentaje,
          mermaPorcentajeFdm: it.merma_porcentaje,
          tipoEstructura: it.tipo_estructura,
          porcentajeRelleno: it.porcentaje_relleno,
          requiereCurado: it.requiere_curado ?? ((it.costo_curado || 0) > 0),
          estacionCurado,
          tiempoCuradoMin: it.tiempo_curado_min || 10,
          tiempoCuradoPersonalizado: it.tiempo_curado_personalizado,
          requiereCompresorPintura: it.requiere_compresor_pintura,
          maquinaPintura,
          tiempoCompresorMin: it.tiempo_compresor_min,
          tiempoCompresorSincronizado: it.tiempo_compresor_sincronizado,
          tiempoDesarrolloMin: it.tiempo_desarrollo_min || 0,
          tiempoArmadoMin: it.tiempo_armado_min || 0,
          tiempoPinturaMin: it.tiempo_pintura_min || 0,
          operadorPinturaId: it.operador_pintura_id,
          operadorArmadoId: it.operador_armado_id,
          operadorDisenoId: it.operador_diseno_id,
          costoModeloComprado: it.costo_modelo_comprado || 0,
          margenGanancia: it.margen_ganancia || 0.40,
          precioUnitarioManual: it.precio_fijado_tarifa ? it.precio_unitario : undefined,
          precioFijadoTarifa: it.precio_fijado_tarifa,
          tarifaTamanoAplicada: it.tarifa_tamano_aplicada,
          aplicaDescuentoVolumen: it.aplica_descuento_volumen,
          descuentoVolumenPorcentaje: it.descuento_volumen_porcentaje,
          modoMargen: it.modo_margen || nextConfig.modo_margen_default || 'margen_bruto',
          tipoObjetivoPrecio: it.tipo_objetivo_precio,
          gananciaDeseadaCop: it.ganancia_deseada_cop,
          prorratearArchivo3D: it.prorratear_archivo_3d,
          prorratearDiseno3D: it.prorratear_diseno_3d,
          tasaFalloPct: it.tasa_fallo_pct ?? 0,
          nivelComplejidad: it.nivel_complejidad,
          comisionPasarelaPct: it.comision_pasarela_pct ?? 0,
          costoEnvio: it.costo_envio ?? 0,
          amsActivo: it.ams_activo,
          amsColores: it.ams_colores,
          amsPurgaPct: it.ams_purga_pct,
          amsPurgaGramosManual: it.ams_purga_gramos,
          consumiblesSlaPorImpresion: it.costo_consumibles_sla_extra ?? 0,
          accesorios,
          pinturas,
          empaques,
          enlacesCompra: it.enlaces_compra,
          imagen_url: it.imagen_url,
          datosPendientes: it.datos_pendientes,
          maquinasAdicionales: extractExtraMachineProcesses(it.maquinas_involucradas)
            .map(m => {
              const maqActual = (nextMaquinas || []).find(maq => maq.id === m.maquina_id || maq.nombre.toLowerCase() === m.maquina_nombre.toLowerCase()) || {
                id: m.maquina_id, nombre: m.maquina_nombre, tipo: m.tipo, consumo_kwh: 0.1, costo_minuto: m.costo_minuto
              };
              return {
                maquina: maqActual as any,
                proceso: m.proceso,
                tiempo_min: m.tiempo_min,
                mostrar_en_cliente: m.mostrar_en_cliente
              };
            })
        };

        const piezaNueva = calcularCotizacionIntegral(inputRecalc, nextPersonal || [], nextConfig);
        if (
          piezaNueva.precio_total !== it.precio_total ||
          piezaNueva.costo_base_produccion !== it.costo_base_produccion ||
          piezaNueva.costo_insumos !== it.costo_insumos
        ) {
          huboCambio = true;
        }
        return {
          ...piezaNueva,
          id: it.id
        };
      });
      return { nuevas, huboCambio };
    };

    const nuevasCotizaciones = cotizaciones.map(cot => {
      const estadoLower = (cot.estado || '').toLowerCase();
      const esAceptada = estadoLower.includes('acept') || estadoLower.includes('aprob') || estadoLower.includes('factur');
      if (esAceptada || !cot.items || cot.items.length === 0) {
        return cot; // Las cotizaciones aceptadas continúan igual con su precio pactado
      }

      const { nuevas, huboCambio } = recalcularListaPiezas(cot.items);
      if (!huboCambio) return cot;

      const subtotal = nuevas.reduce((sum, it) => sum + it.precio_total, 0);
      const descuentoMonto = cot.descuento_porcentaje
        ? Math.round(subtotal * (cot.descuento_porcentaje / 100))
        : (cot.descuento_monto || 0);
      const subtotalConDescuento = Math.max(0, subtotal - descuentoMonto);
      const ivaMonto = cot.iva_porcentaje
        ? Math.round(subtotalConDescuento * (cot.iva_porcentaje / 100))
        : 0;
      const nuevoTotal = Math.ceil((subtotalConDescuento + ivaMonto) / 100) * 100;
      const nuevoSaldo = Math.max(0, nuevoTotal - (cot.abono || 0));
      const costoTotalTaller = Math.round(
        nuevas.reduce((s, it) => s + (it.costo_base_produccion || 0) * (it.cantidad || 1), 0)
      );
      const comisionTotal = nuevas.reduce(
        (s, it) => s + (it.costo_comision_pasarela || 0) * (it.cantidad || 1),
        0
      );
      const utilidadNeta = Math.round(subtotalConDescuento - costoTotalTaller - comisionTotal);

      cotizacionesRecalculadasCount++;
      const cotRecalculada: Cotizacion = {
        ...cot,
        items: nuevas,
        subtotal,
        descuento_monto: descuentoMonto,
        iva_monto: ivaMonto,
        total: nuevoTotal,
        saldo_pendiente: nuevoSaldo,
        costo_total_taller: costoTotalTaller,
        utilidad_neta_estimada: utilidadNeta
      };
      CloudSyncService.saveCotizacion(cotRecalculada);
      return cotRecalculada;
    });

    if (cotizacionesRecalculadasCount > 0) {
      setCotizaciones(nuevasCotizaciones);
      StorageService.saveCotizaciones(nuevasCotizaciones);
      toast.info(`🔄 Se recalcularon automáticamente ${cotizacionesRecalculadasCount} cotización(es) pendiente(s) con las nuevas tarifas. Las aprobadas permanecen intactas.`);
    }

    if (draftPieces.length > 0) {
      const { nuevas } = recalcularListaPiezas(draftPieces);
      setDraftPieces(nuevas);
    }
  };


  const handleToggleModoMargenCotizacion = (cot: Cotizacion, nuevoModo: ModoMargen) => {
    markLocalMutation();
    const itemsActualizados = (cot.items || []).map(it => recalcularPiezaPorModoMargen(it, nuevoModo));
    const totales = calcularTotalesCotizacion(
      itemsActualizados,
      cot.descuento_porcentaje || 0,
      cot.iva_porcentaje || 0
    );
    const costoTotalTaller = Math.round(
      itemsActualizados.reduce((s, it) => s + (it.costo_base_produccion || 0) * (it.cantidad || 1), 0)
    );
    const comisionTotal = itemsActualizados.reduce(
      (s, it) => s + (it.costo_comision_pasarela || 0) * (it.cantidad || 1),
      0
    );
    const utilidadNeta = Math.round(totales.subtotalConDescuento - costoTotalTaller - comisionTotal);
    const cotActualizada: Cotizacion = {
      ...cot,
      items: itemsActualizados,
      subtotal: totales.subtotal,
      descuento_monto: totales.descuentoMonto,
      iva_monto: totales.ivaMonto,
      total: totales.total,
      saldo_pendiente: Math.max(0, totales.total - (cot.abono || 0)),
      modo_margen: nuevoModo,
      costo_total_taller: costoTotalTaller,
      utilidad_neta_estimada: utilidadNeta
    };
    const nextCots = cotizaciones.map(c => (c.id === cot.id ? cotActualizada : c));
    setCotizaciones(nextCots);
    StorageService.saveCotizaciones(nextCots);
    StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
    CloudSyncService.saveCotizacion(cotActualizada).then(() => markLocalMutation());
    toast.info(
      nuevoModo === 'margen_bruto'
        ? `Cotización #${cot.numero_cot} cambiada a Margen Bruto ($${totales.total.toLocaleString('es-CO')})`
        : `Cotización #${cot.numero_cot} cambiada a Markup ($${totales.total.toLocaleString('es-CO')})`
    );
  };

  // Handlers para Piezas en Borrador / Cotización en Edición
  const programarSincronizacionPiezas = (next: PiezaCotizada[]) => {
    queueMicrotask(() => {
      if (editingCotizacion) {
        sincronizarPiezasEnCotizacionActiva(next);
      } else {
        StorageService.saveDraftPieces(next);
      }
    });
  };

  const handleAgregarPieza = (pieza: PiezaCotizada) => {
    setDraftPieces(prev => {
      const exists = prev.some(p => p.id === pieza.id);
      const next = exists
        ? prev.map(p => p.id === pieza.id ? pieza : p)
        : [...prev, pieza];
      programarSincronizacionPiezas(next);
      return next;
    });
    setPieceToEditInCalculator(null);
  };

  const handleLoadPieceToCalculator = (pieza: PiezaCotizada) => {
    setActiveTab('cotizador');
    setPieceToEditInCalculator(pieza);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.info(`Cargando "${pieza.nombre_item}" en el calculador principal...`);
  };

  const handleRemoveDraftPiece = (id: string) => {
    setDraftPieces(prev => {
      const next = prev.filter(p => p.id !== id);
      programarSincronizacionPiezas(next);
      return next;
    });
    if (pieceToEditInCalculator?.id === id) {
      setPieceToEditInCalculator(null);
    }
  };

  const handleUpdateDraftPiece = (updatedPiece: PiezaCotizada) => {
    setDraftPieces(prev => {
      const next = prev.map(p => p.id === updatedPiece.id ? updatedPiece : p);
      programarSincronizacionPiezas(next);
      return next;
    });
  };

  const handleUpdateDraftPieceQuantity = (id: string, newCantidad: number) => {
    if (newCantidad < 1) return;
    setDraftPieces(prev => {
      const next = prev.map(p => {
        if (p.id === id) {
          let precioUnitario = p.precio_unitario;
          let precioOriginal = p.precio_unitario_original || p.precio_unitario;
          let descVolumenPct = p.descuento_volumen_porcentaje || 0;
          let descVolumenMonto = p.descuento_volumen_monto || 0;

          // Si la pieza tiene activado el descuento por volumen (o por defecto activo)
          if (p.aplica_descuento_volumen !== false) {
            descVolumenPct = calcularDescuentoVolumenSugerido(newCantidad);
            descVolumenMonto = Math.round(precioOriginal * (descVolumenPct / 100));
            precioUnitario = precioOriginal - descVolumenMonto;
          }

          const precio_total = Math.ceil((precioUnitario * newCantidad) / 100) * 100;
          return {
            ...p,
            cantidad: newCantidad,
            precio_unitario: precioUnitario,
            precio_unitario_original: precioOriginal,
            descuento_volumen_porcentaje: descVolumenPct,
            descuento_volumen_monto: descVolumenMonto,
            precio_total
          };
        }
        return p;
      });
      programarSincronizacionPiezas(next);
      return next;
    });
  };

  const handleUpdateDraftPieceImage = (id: string, imagenUrl: string) => {
    setDraftPieces(prev => {
      const next = prev.map(p => p.id === id ? { ...p, imagen_url: imagenUrl } : p);
      programarSincronizacionPiezas(next);
      return next;
    });
  };

  const handleEditarCotizacion = (cot: Cotizacion) => {
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    const itemsSaneados = (cot.items || []).map(item =>
      item.maquinas_involucradas
        ? { ...item, maquinas_involucradas: sanitizeMaquinasInvolucradas(item.maquinas_involucradas) }
        : item
    );
    setEditingCotizacion(cot);
    setDraftPieces(itemsSaneados);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizador');
    requestScrollToPageTop('smooth');
  };

  const handleCancelarEdicion = () => {
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    setEditingCotizacion(null);
    setDraftPieces([]);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizaciones');
  };

  const handleNuevaCotizacion = () => {
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    setEditingCotizacion(null);
    setDraftPieces([]);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizador');
    requestScrollToPageTop('smooth');
  };

  // Guardar Cotización (nueva o modificada con Reconciliación Transaccional de OTs, Cuentas y Ledger)
  const handleSaveCotizacion = async (cotizacionInput: Cotizacion) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const vendedorCanonico = normalizeOwnerName(cotizacionInput.vendedor) || normalizeOwnerName(activeOperator) || '';
    const creadorId = cotizacionInput.creado_por_id || resolveOwnerId(vendedorCanonico, usuariosTaller) || currentUser?.id;
    const cotizacion: Cotizacion = {
      ...cotizacionInput,
      vendedor: vendedorCanonico,
      creado_por_id: creadorId,
      ultima_actividad_at: nowIso
    };
    const prevCot = editingCotizacion && editingCotizacion.id === cotizacion.id
      ? editingCotizacion
      : cotizaciones.find(c => c.id === cotizacion.id || c.numero_cot === cotizacion.numero_cot);

    let updated: Cotizacion[];
    if (editingCotizacion && editingCotizacion.id === cotizacion.id) {
      if (editingCotizacion.total !== cotizacion.total) {
        toast.info(`Total de cotización recalculado de $${editingCotizacion.total.toLocaleString('es-CO')} a $${cotizacion.total.toLocaleString('es-CO')}. Saldos y notas contables actualizados.`);
      }
      updated = cotizaciones.map(c => c.id === cotizacion.id ? cotizacion : c);
    } else {
      updated = [cotizacion, ...cotizaciones.filter(c => c.id !== cotizacion.id && c.numero_cot !== cotizacion.numero_cot)];
    }
    setCotizaciones(updated);
    StorageService.saveCotizaciones(updated);
    StorageService.markEntityMutated('cotizacion', cotizacion.numero_cot, cotizacion);
    StorageService.clearDraftPieces();
    StorageService.clearDraftBuilderMeta();
    StorageService.saveEditingCotizacion(null);
    setDraftPieces([]); // Limpiar borrador
    setEditingCotizacion(null);
    setPieceToEditInCalculator(null);
    setStlAppliedData(null);
    setActiveTab('cotizaciones');

    setSavingCloudLabel(`Guardando ${cotizacion.numero_cot}...`);
    try {
      // Sincronizar abono en abonos_pagos si cambió o es nuevo abono
      const nuevoAbonoCot = Number(cotizacion.abono) || 0;
      const prevAbonoCot = Number(prevCot?.abono) || 0;
      let ledgerOk = true;
      if (nuevoAbonoCot !== prevAbonoCot || (nuevoAbonoCot > 0 && !prevCot)) {
        const ledgerRes = await CloudSyncService.reconciliarPagoEnLedger({
          cotizacion_id: cotizacion.id,
          numero_cot: cotizacion.numero_cot,
          nuevoAbonoTotal: nuevoAbonoCot,
          metodo_pago: cotizacion.metodo_pago || 'Bre-B',
          comprobante_url: cotizacion.comprobante_pago,
          nota: `Pago en Cotización ${cotizacion.numero_cot}: $${nuevoAbonoCot.toLocaleString('es-CO')} COP`
        });
        ledgerOk = ledgerRes.success;
      }

      // Sincronizar en la nube Supabase con notificación operativa
      const ok = await CloudSyncService.saveCotizacion(cotizacion);
      markLocalMutation('cotizacion');
      if (!ok || !ledgerOk) {
        toast.warning(`Cotización ${cotizacion.numero_cot} guardada localmente. Sincronización pendiente en la nube (usa "Reintentar").`);
      } else {
        StorageService.clearEntityMutation('cotizacion', cotizacion.numero_cot);
        StorageService.clearEntityMutation('cotizacion', cotizacion.id);
        toast.success(`Cotización ${cotizacion.numero_cot} guardada y sincronizada.`);
      }
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }

    // Reconciliación Transaccional con Órdenes de Trabajo (OT) del Taller si la cotización ya tiene OTs
    const currentOrders = StorageService.getOrdenes();
    const otsAsociadas = currentOrders.filter(o =>
      o.cotizacion_id === cotizacion.id || o.cotizacion_numero === cotizacion.numero_cot
    );

    if (otsAsociadas.length > 0) {
      let maxConsecutive = StorageService.getNextOTConsecutive(currentOrders);
      const items = cotizacion.items || [];
      const itemNombresSet = new Set(items.map(it => it.nombre_item?.trim().toLowerCase()).filter(Boolean));

      // Eliminar OTs de piezas removidas de la cotización
      const otsAEliminar = otsAsociadas.filter(o =>
        o.item_nombre && !itemNombresSet.has(o.item_nombre.trim().toLowerCase())
      );
      let otsActualizadas = currentOrders.filter(o => !otsAEliminar.some(del => del.id === o.id));
      otsAEliminar.forEach(del => CloudSyncService.deleteOrdenTrabajo(del.id, del.numero_ot));

      const totalAbonoCot = Number(cotizacion.abono) || 0;
      let abonoRestanteOT = totalAbonoCot;

      items.forEach((item, idx) => {
        const indexExistente = otsActualizadas.findIndex(o =>
          (o.cotizacion_id === cotizacion.id || o.cotizacion_numero === cotizacion.numero_cot) &&
          o.item_nombre?.trim().toLowerCase() === item.nombre_item?.trim().toLowerCase()
        );

        const itemPrecio = item.precio_total || (items.length === 1 ? cotizacion.total : 0);
        let itemAbono = 0;
        if (items.length <= 1) {
          itemAbono = Math.min(itemPrecio, totalAbonoCot);
        } else if (cotizacion.total > 0) {
          if (idx === items.length - 1) {
            itemAbono = Math.min(itemPrecio, Math.max(0, abonoRestanteOT));
          } else {
            itemAbono = Math.min(itemPrecio, Math.round(totalAbonoCot * (itemPrecio / cotizacion.total)));
            abonoRestanteOT = Math.max(0, abonoRestanteOT - itemAbono);
          }
        }
        const itemSaldo = Math.max(0, itemPrecio - itemAbono);
        const itemEstadoPago: EstadoPago = itemSaldo <= 0 && itemPrecio > 0
          ? 'Pagado Total'
          : (isEstadoPagoFiado(cotizacion.estado_pago) ? 'Fiado / Crédito' : (itemAbono > 0 ? 'Abono Parcial' : 'Pendiente'));

        if (indexExistente !== -1) {
          // Actualizar OT existente con nuevos parámetros y montos recalculados
          const otActual = otsActualizadas[indexExistente];
          const otModificada: OrdenTrabajo = {
            ...otActual,
            cliente_nombre: cotizacion.cliente.nombre,
            cliente_telefono: cotizacion.cliente.telefono,
            cantidad: item.cantidad || 1,
            tiempo_impresion_min: item.tiempo_impresion_min || otActual.tiempo_impresion_min,
            tiempo_armado_min: item.tiempo_armado_min || otActual.tiempo_armado_min,
            tiempo_pintura_min: item.tiempo_pintura_min || otActual.tiempo_pintura_min,
            peso_estimado_g: item.peso_estimado_g || otActual.peso_estimado_g,
            detalles_tecnicos: item.descripcion_tecnica || otActual.detalles_tecnicos,
            lista_accesorios: item.lista_accesorios || otActual.lista_accesorios,
            lista_pinturas: item.lista_pinturas || otActual.lista_pinturas,
            lista_empaques: item.lista_empaques || otActual.lista_empaques,
            precio_cobrado: itemPrecio,
            abono: itemAbono,
            saldo_pendiente: itemSaldo,
            estado_pago: itemEstadoPago,
            metodo_pago: cotizacion.metodo_pago || otActual.metodo_pago,
            comprobante_pago: cotizacion.comprobante_pago || otActual.comprobante_pago,
            imagen_url: item.imagen_url || otActual.imagen_url,
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: vendedorCanonico || otActual.vendedor_responsable,
            vendedor_responsable_id: creadorId || otActual.vendedor_responsable_id,
            ultima_actividad_at: nowIso
          };
          otsActualizadas[indexExistente] = otModificada;
          CloudSyncService.saveOrdenTrabajo(otModificada);
        } else {
          // Nueva pieza agregada a la cotización: crear su OT
          maxConsecutive++;
          const numOT = `OT-${maxConsecutive.toString().padStart(4, '0')}`;
          const nuevaOT: OrdenTrabajo = {
            id: `ot-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
            numero_ot: numOT,
            cotizacion_id: cotizacion.id,
            cotizacion_numero: cotizacion.numero_cot,
            cliente_nombre: cotizacion.cliente.nombre,
            cliente_telefono: cotizacion.cliente.telefono,
            item_nombre: item.nombre_item,
            cantidad: item.cantidad || 1,
            estado: 'En Cola',
            operador_asignado: DEFAULT_WORKSHOP_OPERATOR,
            vendedor_responsable: vendedorCanonico || undefined,
            vendedor_responsable_id: creadorId || undefined,
            ultima_actividad_at: nowIso,
            fecha_creacion: nowIso,
            tiempo_impresion_min: item.tiempo_impresion_min || 0,
            tiempo_armado_min: item.tiempo_armado_min || 0,
            tiempo_pintura_min: item.tiempo_pintura_min || 0,
            peso_estimado_g: item.peso_estimado_g || 0,
            resina_id: item.resina_id,
            inventario_descontado: false,
            resina_nombre: item.resina_nombre,
            maquina_nombre: item.maquina_nombre,
            lista_accesorios: item.lista_accesorios,
            lista_pinturas: item.lista_pinturas,
            lista_empaques: item.lista_empaques,
            detalles_tecnicos: item.descripcion_tecnica,
            imagen_url: item.imagen_url,
            precio_cobrado: itemPrecio,
            abono: itemAbono,
            saldo_pendiente: itemSaldo,
            estado_pago: itemEstadoPago,
            metodo_pago: cotizacion.metodo_pago,
            comprobante_pago: cotizacion.comprobante_pago
          };
          otsActualizadas = [nuevaOT, ...otsActualizadas];
          CloudSyncService.saveOrdenTrabajo(nuevaOT);
        }
      });

      setOrdenes(otsActualizadas);
      StorageService.saveOrdenes(otsActualizadas);
      toast.info(`Se sincronizaron las órdenes de trabajo asociadas en el taller`);
    }

    // Actualizar siempre la Cuenta de Cobro existente o crear una nueva si hay abono/pago registrado
    const ccExistente = cuentas.find(c =>
      c.cotizacion_id === cotizacion.id || c.cotizacion_numero === cotizacion.numero_cot
    );
    if (ccExistente) {
      const abonoCC = cotizacion.abono || 0;
      const saldoCC = cotizacion.saldo_pendiente ?? Math.max(0, cotizacion.total - abonoCC);
      const estadoPagoCC: EstadoPago = cotizacion.estado_pago || (saldoCC <= 0 && cotizacion.total > 0 ? 'Pagado Total' : abonoCC > 0 ? 'Abono Parcial' : 'Pendiente');
      const updatedCCs = cuentas.map(c =>
        c.id === ccExistente.id ? {
          ...c,
          cliente: cotizacion.cliente,
          items_resumen: cotizacion.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || c.items_resumen,
          total: cotizacion.total,
          abono: abonoCC,
          saldo_pendiente: saldoCC,
          estado_pago: estadoPagoCC,
          metodo_pago: cotizacion.metodo_pago || c.metodo_pago,
          comprobante_url: cotizacion.comprobante_pago || c.comprobante_url
        } : c
      );
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      const ccActualizada = updatedCCs.find(c => c.id === ccExistente.id);
      if (ccActualizada) CloudSyncService.saveCuentaCobro(ccActualizada);
    } else if (cotizacion.estado_pago && cotizacion.estado_pago !== 'Pendiente') {
      const nuevaCC: CuentaCobro = {
        id: `cc-${Date.now()}`,
        numero_cc: `CC-${(cuentas.length + 1).toString().padStart(3, '0')}`,
        cotizacion_id: cotizacion.id,
        cotizacion_numero: cotizacion.numero_cot,
        cliente: cotizacion.cliente,
        fecha_emision: cotizacion.fecha || new Date().toISOString().slice(0, 10),
        items_resumen: cotizacion.items?.map(i => `${i.nombre_item} (x${i.cantidad})`).join(', ') || 'Piezas 3D',
        total: cotizacion.total,
        abono: cotizacion.abono || 0,
        saldo_pendiente: cotizacion.saldo_pendiente ?? Math.max(0, cotizacion.total - (cotizacion.abono || 0)),
        estado_pago: cotizacion.estado_pago,
        metodo_pago: cotizacion.metodo_pago,
        comprobante_url: cotizacion.comprobante_pago
      };
      const updatedCCs = [nuevaCC, ...cuentas];
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
      CloudSyncService.saveCuentaCobro(nuevaCC);
    }
    requestScrollToPageTop('smooth');
  };

  const handleActualizarRevisionCotizacion = async (
    cotId: string,
    patch: { estado_revision: EstadoRevisionDocumento; revisado_por?: string; revisado_at?: string }
  ) => {
    markLocalMutation();
    let cotActualizada: Cotizacion | undefined;
    const updatedCots = cotizaciones.map(c => {
      if (c.id === cotId) {
        cotActualizada = { ...c, ...patch };
        return cotActualizada;
      }
      return c;
    });
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);
    if (cotActualizada) {
      StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
      await CloudSyncService.saveCotizacion(cotActualizada);
      markLocalMutation();
    }
  };

  const handleCancelarCotizacion = async (cotId: string, opciones: CancelacionCotizacionOptions) => {
    markLocalMutation('cotizacion');
    const targetCot = cotizaciones.find(c => c.id === cotId);
    if (!targetCot) return;

    const nowIso = new Date().toISOString();
    const otsVinculadas = ordenes.filter(
      o =>
        o.cotizacion_id === cotId ||
        (targetCot.numero_cot && o.cotizacion_numero === targetCot.numero_cot)
    );

    if (opciones.cancelarOTs && otsVinculadas.length > 0) {
      if (opciones.devolverMaterialesOT) {
        revertirMaterialesDeOTs(otsVinculadas);
      }
      const otIdSet = new Set(otsVinculadas.map(o => o.id));
      const updatedOTs = ordenes.filter(o => !otIdSet.has(o.id));
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);

      const updatedCCs = cuentas.filter(
        c =>
          c.cotizacion_id !== cotId &&
          (!targetCot.numero_cot || c.cotizacion_numero !== targetCot.numero_cot) &&
          !otIdSet.has(c.id)
      );
      if (updatedCCs.length !== cuentas.length) {
        setCuentas(updatedCCs);
        StorageService.saveCuentas(updatedCCs);
      }
    }

    const montoAbonado = Number(targetCot.abono || 0);
    if (opciones.tratamientoAbono === 'devolver_abono' && montoAbonado > 0) {
      void CloudSyncService.saveEgreso({
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `egr_dev_cot_${Date.now()}`,
        fecha: new Date().toISOString().slice(0, 10),
        categoria: 'DEVOLUCION_CLIENTE',
        concepto: `Devolución abono por cancelación Cot. ${targetCot.numero_cot} (${targetCot.cliente?.nombre || 'Cliente'})`,
        monto: Math.round(montoAbonado),
        metodo_pago: targetCot.metodo_pago || 'Efectivo',
        proveedor_o_beneficiario: targetCot.cliente?.nombre,
        registrado_por: activeOperator,
        notas: opciones.motivo
      });
    }

    const abonoArchivado = opciones.tratamientoAbono === 'retener_abono' ? montoAbonado : 0;
    const cotArchivada: Cotizacion = {
      ...targetCot,
      estado: opciones.estadoDestino,
      abono: abonoArchivado,
      saldo_pendiente: 0,
      estado_pago: abonoArchivado > 0 ? targetCot.estado_pago : 'Pendiente',
      cancelada_motivo: opciones.motivo,
      cancelada_at: nowIso,
      cancelada_por: activeOperator,
      ultima_actividad_at: nowIso
    };

    const updatedCots = cotizaciones.map(c => (c.id === cotId ? cotArchivada : c));
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);
    StorageService.markEntityMutated('cotizacion', cotArchivada.numero_cot, cotArchivada);
    runAlertAutoCloseReconciliation({ cotizaciones: updatedCots });

    setSavingCloudLabel(`Archivando ${cotArchivada.numero_cot}...`);
    try {
      await CloudSyncService.reconciliarCancelacionCotizacion({
        id: cotArchivada.id,
        numero_cot: cotArchivada.numero_cot,
        cancelarOTs: opciones.cancelarOTs,
        tratamientoAbono: opciones.tratamientoAbono
      });
      const ok = await CloudSyncService.saveCotizacion(cotArchivada);
      markLocalMutation('cotizacion');
      if (ok) {
        StorageService.clearEntityMutation('cotizacion', cotArchivada.numero_cot);
        toast.success(
          opciones.estadoDestino === 'Rechazada'
            ? `❌ Cotización ${cotArchivada.numero_cot} marcada como No Aceptada y movida a Entregados y Cancelados.`
            : `🚫 Cotización ${cotArchivada.numero_cot} cancelada y movida a Entregados y Cancelados.`
        );
      } else {
        toast.warning(`Cotización ${cotArchivada.numero_cot} archivada localmente; pendiente en nube.`);
      }
      window.dispatchEvent(new CustomEvent('wjg:ledger-updated'));
    } finally {
      setSavingCloudLabel(null);
      setPendingOutboxCount(CloudSyncService.getOutboxQueue().length);
    }
  };

  const handleEliminarCotizacion = (cotId: string, numeroCot?: string) => {
    markLocalMutation();
    const cotAEliminar = cotizaciones.find(c => c.id === cotId || (numeroCot && c.numero_cot === numeroCot));

    // GUARDIA: Una cotización aprobada o facturada no puede eliminarse por trazabilidad contable
    if (cotAEliminar) {
      const esAprobada = (cotAEliminar.estado || '').toLowerCase().includes('aprob') || (cotAEliminar.estado || '').toLowerCase().includes('factur');
      if (esAprobada) {
        toast.error(`La cotización ${cotAEliminar.numero_cot} está aprobada/facturada. No puede eliminarse para proteger la trazabilidad contable.`);
        return;
      }
    }

    // 1. Remover de cotizaciones
    const updatedCots = cotizaciones.filter(c => c.id !== cotId && (!numeroCot || c.numero_cot !== numeroCot));
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);

    // 2. Si tenía OTs generadas en taller, removerlas para no dejar órdenes huérfanas
    const numCotRef = numeroCot || cotAEliminar?.numero_cot;
    const updatedOTs = ordenes.filter(o =>
      o.cotizacion_id !== cotId &&
      (!numCotRef || o.cotizacion_numero !== numCotRef)
    );
    if (updatedOTs.length !== ordenes.length) {
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);
    }

    const updatedCCs = cuentas.filter(c =>
      c.cotizacion_id !== cotId &&
      (!numCotRef || c.cotizacion_numero !== numCotRef)
    );
    if (updatedCCs.length !== cuentas.length) {
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);
    }

    // 3. Purgar en Supabase (cotización, ítems, abonos contables en abonos_pagos y OTs)
    CloudSyncService.deleteCotizacion(cotId, numCotRef).then(res => {
      if (res && !res.success && res.error) {
        toast.warning(`Cotización eliminada localmente. Pendiente en nube: ${res.error}`);
      } else {
        toast.success(`Cotización ${numCotRef || ''} y registros contables eliminados correctamente.`);
      }
    });
  };



  const pendingCotSyncCount = React.useMemo(() => {
    const outboxNums = new Set(
      CloudSyncService.getOutboxQueue()
        .filter(t => t.type === 'cotizacion')
        .map(t => t.payload?.numero_cot)
        .filter(Boolean)
    );
    return cotizaciones.filter(c => !isUuidStrict(c.id) || outboxNums.has(c.numero_cot)).length;
  }, [cotizaciones]);

  const handleForceSyncLocalCotizaciones = async () => {
    if (!CloudSyncService.isAvailable()) {
      toast.warning('Sin conexión a Supabase.');
      return;
    }
    const flushRes = await CloudSyncService.flushOutboxQueue();
    const localesPendientes = cotizaciones.filter(c => !isUuidStrict(c.id));
    let rescatadas = 0;
    for (const cot of localesPendientes) {
      const ok = await CloudSyncService.saveCotizacion(cot, true);
      if (ok) rescatadas++;
    }
    if (syncCloudDataRef.current) {
      await syncCloudDataRef.current();
    }
    const totalSubidas = flushRes.synced + rescatadas;
    if (totalSubidas > 0) {
      toast.success(`☁️ ${totalSubidas} cotización(es) sincronizada(s) con Supabase.`);
    } else {
      toast.info('Sincronización completada.');
    }
  };

  // Reasignar responsable comercial en Cotización y propagar a OTs/Cuentas vinculadas
  const handleReasignarResponsableCotizacion = async (cotId: string, nuevoResponsable: string | null) => {
    markLocalMutation();
    const nowIso = new Date().toISOString();
    const ownerCanonico = normalizeOwnerName(nuevoResponsable) || '';
    const ownerId = resolveOwnerId(ownerCanonico, usuariosTaller);
    let cotActualizada: Cotizacion | undefined;

    const updatedCots = cotizaciones.map(c => {
      if (c.id === cotId) {
        cotActualizada = {
          ...c,
          vendedor: ownerCanonico,
          creado_por_id: ownerId,
          ultima_actividad_at: nowIso
        };
        return cotActualizada;
      }
      return c;
    });
    setCotizaciones(updatedCots);
    StorageService.saveCotizaciones(updatedCots);

    if (cotActualizada) {
      StorageService.markEntityMutated('cotizacion', cotActualizada.numero_cot, cotActualizada);
      const otsAfectadas: OrdenTrabajo[] = [];
      const updatedOTs = ordenes.map(o => {
        if (o.cotizacion_id === cotActualizada!.id || o.cotizacion_numero === cotActualizada!.numero_cot) {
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

      const updatedCCs = cuentas.map(cc => {
        if (cc.cotizacion_id === cotActualizada!.id || cc.cotizacion_numero === cotActualizada!.numero_cot) {
          return { ...cc, vendedor_responsable: ownerCanonico || undefined, ultima_actividad_at: nowIso };
        }
        return cc;
      });
      setCuentas(updatedCCs);
      StorageService.saveCuentas(updatedCCs);

      await CloudSyncService.saveCotizacion(cotActualizada);
      markLocalMutation();
      toast.success(
        ownerCanonico
          ? `Cotización ${cotActualizada.numero_cot} asignada a ${ownerCanonico}.`
          : `Cotización ${cotActualizada.numero_cot} marcada como Sin asignar.`
      );
    }
  };

  return {
    sincronizarPiezasEnCotizacionActiva,
    recalcularCotizacionesNoAceptadas,
    handleToggleModoMargenCotizacion,
    handleAgregarPieza,
    handleLoadPieceToCalculator,
    handleRemoveDraftPiece,
    handleUpdateDraftPiece,
    handleUpdateDraftPieceQuantity,
    handleUpdateDraftPieceImage,
    handleEditarCotizacion,
    handleCancelarEdicion,
    handleNuevaCotizacion,
    handleSaveCotizacion,
    handleActualizarRevisionCotizacion,
    handleCancelarCotizacion,
    handleEliminarCotizacion,
    pendingCotSyncCount,
    handleForceSyncLocalCotizaciones,
    handleReasignarResponsableCotizacion
  };
}
