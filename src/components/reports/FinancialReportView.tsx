import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  TrendingUp,
  Calendar,
  FileSpreadsheet,
  Filter,
  Sun,
  Layers,
  RefreshCw,
  Store,
  FileText,
  Database,
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  BookOpen,
  Receipt,
  Users,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Archive,
  Tag
} from 'lucide-react';
import {
  Cotizacion,
  OrdenTrabajo,
  CuentaCobro,
  Resina,
  Filamento,
  ProductoStock,
  TarifaTamano,
  Cliente,
  CuponDescuento,
  ConfiguracionTaller,
  PaymentRecord,
  EgresoTaller,
  SolicitudInsumo,
  ConsumoRealProduccion,
  DatosPagoRegistro,
  TabType
} from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';
import { VentaExpress } from '../../types/pos';
import { StorageService } from '../../services/storageService';
import { buildClosedOrdersArchive, isVentaExpressCanceled } from '../../utils/orderClosureHelper';
import { OwnerBadgeSelector } from '../common/OwnerBadgeSelector';
import {
  getAssignableOwners,
  getOwnerFilterOptions,
  matchesOwnerFilter,
  normalizeOwnerName,
  resolveOwnerMeta,
  resolveSaleOwnerForOT,
  UNASSIGNED_OWNER_LABEL
} from '../../utils/salesOwnership';
import { CloudSyncService, BalanceTaller } from '../../services/cloudSyncService';
import {
  calcularFlujoCajaResumen,
  detectarDuplicadosAbonos
} from '../../services/inventoryDeductionHelper';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgLinkButton,
  WjgProgressBar,
  WjgSearchInput,
  WjgSelect,
  WjgTabs,
  getAlertSurfaceClassName,
  resolvePaymentAlert,
  toast,
  type WjgTabOption
} from '../ui';
import { ModalRegistrarPago } from '../common/ModalRegistrarPago';
import { AbonosLedgerTab } from './AbonosLedgerTab';
import { EgresosCashflowTab } from './EgresosCashflowTab';
import { ClosedOrdersArchiveTab } from './ClosedOrdersArchiveTab';
import { CouponsManagerTab } from '../../features/coupons/components/CouponsManagerTab';
import {
  buildTrueCarteraAuditItems,
  classifyPipelinePendingQuotes,
  isConfirmedSaleEstado,
  type CarteraAuditItem
} from '../../utils/financeAnalyticsHelper';
import { normalizeVentaItems } from '../../utils/posItemsHelper';
import {
  buildLastPaymentDateMap,
  computeLedgerCashflowForFilters,
  detectPosLedgerDiscrepancies,
  extractBogotaMonthKey
} from '../../utils/financeReconciliationHelper';

interface FinancialReportViewProps {
  cotizaciones: Cotizacion[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  resinas: Resina[];
  config?: ConfiguracionTaller;
  filamentos?: Filamento[];
  productosStock?: ProductoStock[];
  tarifasTamanos?: TarifaTamano[];
  clientes?: Cliente[];
  cupones?: CuponDescuento[];
  ventasExpress?: VentaExpress[];
  solicitudesInsumos?: SolicitudInsumo[];
  consumosReales?: ConsumoRealProduccion[];
  usuarios?: UsuarioTaller[];
  activeOperator?: string;
  onOpenDailyBriefing?: () => void;
  onOpenBackup?: () => void;
  onActualizarVenta?: (venta: VentaExpress, opciones?: { origen?: 'edicion' | 'abono' | 'revision' }) => Promise<void> | void;
  onActualizarPagoCotizacion?: (cotId: string, datosPago: DatosPagoRegistro) => Promise<void> | void;
  onNavigateTab?: (tab: TabType) => void;
  onSaveCupon?: (cupon: CuponDescuento) => Promise<void> | void;
  onDeleteCupon?: (id: string) => Promise<void> | void;
  onActualizarPrecioTarifa?: (tarifa: TarifaTamano) => void;
  onActualizarPrecioVitrina?: (producto: ProductoStock) => void;
  whatsappStatus?: 'operativo' | 'alerta_critica' | 'desconocido';
  canManagePayments?: boolean;
  canReversePayments?: boolean;
  initialSubTab?: FinanceSubTab | null;
  onConsumeInitialSubTab?: () => void;
}

export interface ItemPedidoUnificado {
  id: string;
  origen: 'COTIZACION' | 'POS';
  numeroDoc: string;
  otAsociada?: string;
  fecha: string;
  fechaUltimoPago?: string;
  clienteNombre: string;
  clienteTelefono: string;
  descripcion: string;
  total: number;
  abono: number;
  saldo: number;
  confirmada: boolean;
  estadoPago: string;
  estadoComercial: string;
  metodoPago?: string;
  costoEstimado: number;
  margenEstimado: number;
  gramosResina: number;
  responsable: string;
}

export type FinanceSubTab =
  | 'resumen'
  | 'abonos'
  | 'egresos'
  | 'cerrados'
  | 'cupones';

export const FinancialReportView: React.FC<FinancialReportViewProps> = ({
  cotizaciones,
  ordenes,
  cuentas,
  config,
  cupones = [],
  ventasExpress = [],
  solicitudesInsumos = [],
  usuarios = [],
  activeOperator = 'Taller',
  onOpenDailyBriefing,
  onOpenBackup,
  onActualizarVenta,
  onActualizarPagoCotizacion,
  onNavigateTab,
  onSaveCupon,
  onDeleteCupon,
  whatsappStatus = 'operativo',
  canManagePayments = true,
  canReversePayments = true,
  initialSubTab = null,
  onConsumeInitialSubTab
}) => {
  const [activeSubTab, setActiveSubTab] = useState<FinanceSubTab>(initialSubTab || 'resumen');

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
      onConsumeInitialSubTab?.();
    }
  }, [initialSubTab, onConsumeInitialSubTab]);
  const resolvedConfig = useMemo(() => config || StorageService.getConfig(), [config]);
  const [balanceTaller, setBalanceTaller] = useState<BalanceTaller | null>(null);
  const [abonosDetallado, setAbonosDetallado] = useState<PaymentRecord[]>([]);
  const [egresos, setEgresos] = useState<EgresoTaller[]>([]);
  const [cargandoBalance, setCargandoBalance] = useState<boolean>(true);
  const [showCarteraAudit, setShowCarteraAudit] = useState<boolean>(false);
  const [showPipelineMes, setShowPipelineMes] = useState<boolean>(true);
  const [auditModalItem, setAuditModalItem] = useState<CarteraAuditItem | null>(null);
  const [searchOperaciones, setSearchOperaciones] = useState<string>('');
  const [reconcilingPos, setReconcilingPos] = useState<boolean>(false);

  const refreshAccountingData = useCallback(async () => {
    setCargandoBalance(true);
    try {
      const [bal, abonosList, egresosList] = await Promise.all([
        CloudSyncService.fetchBalanceTaller(),
        CloudSyncService.fetchAbonosDetallado(1000),
        CloudSyncService.fetchEgresos(),
      ]);
      if (bal) setBalanceTaller(bal);
      setAbonosDetallado(abonosList);
      setEgresos(egresosList);
    } catch {
      // Fallback silencioso a cálculos locales cuando Supabase no responde
    } finally {
      setCargandoBalance(false);
    }
  }, []);

  useEffect(() => {
    refreshAccountingData();
  }, [cotizaciones, ordenes, cuentas, ventasExpress, refreshAccountingData]);

  useEffect(() => {
    const handleLedgerUpdate = () => {
      refreshAccountingData();
    };
    window.addEventListener('wjg:ledger-updated', handleLedgerUpdate);
    return () => window.removeEventListener('wjg:ledger-updated', handleLedgerUpdate);
  }, [refreshAccountingData]);

  // Filtros
  const [selectedMonth, setSelectedMonth] = useState<string>('todos');
  const [filterCanal, setFilterCanal] = useState<'todos' | 'cotizaciones' | 'pos'>('todos');
  const [filterEstado, setFilterEstado] = useState<string>('todas');
  const [filterResponsable, setFilterResponsable] = useState<string>('todos');

  const lastPaymentDates = useMemo(
    () => buildLastPaymentDateMap(abonosDetallado),
    [abonosDetallado]
  );

  // 1. Unificar todos los pedidos (Cotizaciones + Ventas Express / POS + OTs sueltas)
  const todosLosPedidos = useMemo<ItemPedidoUnificado[]>(() => {
    const items: ItemPedidoUnificado[] = [];

    cotizaciones.forEach(c => {
      const cuentaAsoc = cuentas.find(
        cc =>
          cc.cotizacion_id === c.id ||
          (cc.cotizacion_numero && cc.cotizacion_numero === c.numero_cot)
      );
      const otAsoc = ordenes.find(
        o =>
          o.cotizacion_id === c.id ||
          (o.cotizacion_numero && o.cotizacion_numero === c.numero_cot)
      );

      const total = Number(c.total) || 0;
      const confirmada = isConfirmedSaleEstado(c.estado);
      const abono =
        c.abono !== undefined
          ? Number(c.abono)
          : cuentaAsoc
          ? Number(cuentaAsoc.abono)
          : c.estado === 'Facturada'
          ? total
          : otAsoc
          ? Number(otAsoc.abono ?? 0)
          : 0;
      const saldo = !confirmada
        ? 0
        : c.saldo_pendiente !== undefined
        ? Number(c.saldo_pendiente)
        : cuentaAsoc
        ? Number(cuentaAsoc.saldo_pendiente)
        : Math.max(0, total - abono);

      const costoItems = (c.items || []).reduce(
        (s, it) => s + (Number(it.costo_base_produccion) || 0),
        0
      );
      const gResina = (c.items || []).reduce(
        (s, it) => s + (Number(it.peso_estimado_g) || 0) * (Number(it.cantidad) || 1),
        0
      );
      const fechaUltimoPago =
        lastPaymentDates.byCotId.get(c.id) ||
        (otAsoc ? lastPaymentDates.byOtId.get(otAsoc.id) : undefined);

      items.push({
        id: `cot-${c.id}`,
        origen: 'COTIZACION',
        numeroDoc: c.numero_cot || 'COT-S/N',
        otAsociada: otAsoc?.numero_ot,
        fecha: c.fecha ? c.fecha.slice(0, 10) : new Date().toISOString().slice(0, 10),
        fechaUltimoPago,
        clienteNombre: c.cliente?.nombre || 'Cliente General',
        clienteTelefono: c.cliente?.telefono || '',
        descripcion:
          (c.items || []).map(it => `${it.nombre_item} (x${it.cantidad})`).join(', ') ||
          'Servicio de Impresión 3D',
        total,
        abono,
        saldo,
        confirmada,
        estadoPago:
          !confirmada
            ? 'Por Confirmar'
            : saldo <= 0 && total > 0
            ? 'Pagado Total'
            : abono > 0
            ? 'Abono Parcial'
            : 'Pendiente',
        estadoComercial: c.estado || 'Borrador',
        metodoPago: c.metodo_pago || otAsoc?.metodo_pago || 'Bre-B',
        costoEstimado: costoItems,
        margenEstimado: Math.max(0, total - costoItems),
        gramosResina: gResina,
        responsable: normalizeOwnerName(c.vendedor) || UNASSIGNED_OWNER_LABEL,
      });
    });

    ventasExpress.forEach(v => {
      if (isVentaExpressCanceled(v)) return;
      const otAsoc = ordenes.find(
        o =>
          (v.ot_id && (o.id === v.ot_id || o.numero_ot === v.ot_id)) ||
          (v.ot_numero && (o.numero_ot === v.ot_numero || o.id === v.ot_numero)) ||
          (o.pos_venta_id && o.pos_venta_id === v.id)
      );

      const total = Number(v.total) || 0;
      const abono = Math.max(0, Number(v.abono) || 0);
      const saldo =
        v.saldo_pendiente !== undefined
          ? Math.max(0, Number(v.saldo_pendiente))
          : Math.max(0, total - abono);
      const costoEstimado = Math.round(total * 0.45);

      const fechaUltimoPago =
        lastPaymentDates.byPosId.get(v.id) ||
        lastPaymentDates.byPosId.get(v.numero_venta) ||
        (otAsoc ? lastPaymentDates.byOtId.get(otAsoc.id) : undefined);

      items.push({
        id: `pos-${v.id}`,
        origen: 'POS',
        numeroDoc: v.numero_venta || 'POS-S/N',
        otAsociada: v.ot_numero || otAsoc?.numero_ot,
        fecha: v.fecha_venta ? v.fecha_venta.slice(0, 10) : new Date().toISOString().slice(0, 10),
        fechaUltimoPago,
        clienteNombre: v.cliente_nombre || 'Cliente Mostrador',
        clienteTelefono: v.cliente_telefono || '',
        descripcion: `${v.nombre_producto}${v.cantidad_vendida && v.cantidad_vendida > 1 ? ` (x${v.cantidad_vendida})` : ''}`,
        total,
        abono,
        saldo,
        confirmada: true,
        estadoPago:
          saldo <= 0
            ? 'Pagado Total'
            : v.estado_pago || (abono > 0 ? 'Abono Parcial' : 'Pendiente'),
        estadoComercial:
          saldo <= 0
            ? 'Completada / Entregada'
            : abono > 0
            ? 'Abono Registrado'
            : 'Pendiente',
        metodoPago: v.metodo_pago || 'Bre-B',
        costoEstimado,
        margenEstimado: Math.max(0, total - costoEstimado),
        gramosResina: v.requiere_ot ? 35 : 0,
        responsable: normalizeOwnerName(v.creado_por) || (otAsoc ? resolveSaleOwnerForOT(otAsoc, cotizaciones, ventasExpress) || UNASSIGNED_OWNER_LABEL : UNASSIGNED_OWNER_LABEL),
      });
    });

    const cotDocNumeros = new Set(cotizaciones.map(c => c.numero_cot));
    const cotDocIds = new Set(cotizaciones.map(c => c.id));
    const posDocIds = new Set(ventasExpress.map(v => v.id));
    const posOtNumeros = new Set(ventasExpress.map(v => v.ot_numero).filter(Boolean));
    const posOtIds = new Set(ventasExpress.map(v => v.ot_id).filter(Boolean));

    ordenes.forEach(o => {
      const vieneDeCot =
        (o.cotizacion_id && cotDocIds.has(o.cotizacion_id)) ||
        (o.cotizacion_numero && cotDocNumeros.has(o.cotizacion_numero));
      const vieneDePos =
        (o.pos_venta_id && posDocIds.has(o.pos_venta_id)) ||
        (o.numero_ot && posOtNumeros.has(o.numero_ot)) ||
        (o.id && posOtIds.has(o.id));
      if (vieneDeCot || vieneDePos) return;

      const total = Number(o.precio_cobrado || (o.abono || 0) + (o.saldo_pendiente || 0)) || 0;
      const abono = Number(o.abono || 0);
      const saldo =
        o.saldo_pendiente !== undefined ? Number(o.saldo_pendiente) : Math.max(0, total - abono);
      const costoEstimado = Math.round(total * 0.4);

      items.push({
        id: `ot-${o.id}`,
        origen: 'COTIZACION',
        numeroDoc: o.numero_ot || 'OT-S/N',
        otAsociada: o.numero_ot,
        fecha: o.fecha_creacion
          ? o.fecha_creacion.slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        fechaUltimoPago: lastPaymentDates.byOtId.get(o.id),
        clienteNombre: o.cliente_nombre || 'Cliente Taller',
        clienteTelefono: o.cliente_telefono || '',
        descripcion: o.item_nombre || 'Orden Directa de Taller',
        total,
        abono,
        saldo,
        confirmada: true,
        estadoPago:
          saldo <= 0 ? 'Pagado Total' : abono > 0 ? 'Abono Parcial' : 'Pendiente',
        estadoComercial: o.estado || 'En Producción',
        metodoPago: o.metodo_pago || 'Bre-B',
        costoEstimado,
        margenEstimado: Math.max(0, total - costoEstimado),
        gramosResina: 35,
        responsable: resolveSaleOwnerForOT(o, cotizaciones, ventasExpress) || UNASSIGNED_OWNER_LABEL,
      });
    });

    return items.sort((a, b) => {
      const refA = a.fechaUltimoPago && a.fechaUltimoPago > a.fecha ? a.fechaUltimoPago : a.fecha;
      const refB = b.fechaUltimoPago && b.fechaUltimoPago > b.fecha ? b.fechaUltimoPago : b.fecha;
      return refB.localeCompare(refA);
    });
  }, [cotizaciones, ventasExpress, cuentas, ordenes, lastPaymentDates]);

  const mesesDisponibles = useMemo(() => {
    const setMeses = new Set<string>();
    todosLosPedidos.forEach(p => {
      if (p.fecha && p.fecha.length >= 7) setMeses.add(p.fecha.slice(0, 7));
      if (p.fechaUltimoPago && p.fechaUltimoPago.length >= 7) {
        setMeses.add(p.fechaUltimoPago.slice(0, 7));
      }
    });
    abonosDetallado.forEach(ab => {
      const m = extractBogotaMonthKey(ab.fecha_pago || ab.created_at);
      if (m) setMeses.add(m);
    });
    return Array.from(setMeses).sort().reverse();
  }, [todosLosPedidos, abonosDetallado]);

  const pedidosFiltrados = useMemo(() => {
    const q = searchOperaciones.trim().toLowerCase();
    return todosLosPedidos.filter(p => {
      const matchMes =
        selectedMonth === 'todos' ||
        p.fecha.startsWith(selectedMonth) ||
        Boolean(p.fechaUltimoPago && p.fechaUltimoPago.startsWith(selectedMonth));
      const matchCanal =
        filterCanal === 'todos' ||
        (filterCanal === 'cotizaciones' && p.origen === 'COTIZACION') ||
        (filterCanal === 'pos' && p.origen === 'POS');

      let matchEstado = true;
      if (filterEstado === 'pagadas') matchEstado = p.saldo <= 0;
      else if (filterEstado === 'pendientes') matchEstado = p.saldo > 0;
      else if (filterEstado === 'confirmadas') {
        matchEstado =
          p.estadoComercial === 'Facturada' ||
          p.estadoComercial === 'Aceptada' ||
          p.origen === 'POS';
      }

      const matchResponsable =
        filterResponsable === 'todos' ||
        matchesOwnerFilter(
          p.responsable === UNASSIGNED_OWNER_LABEL ? null : p.responsable,
          filterResponsable,
          activeOperator
        );

      const matchSearch =
        !q ||
        p.numeroDoc.toLowerCase().includes(q) ||
        (p.otAsociada || '').toLowerCase().includes(q) ||
        p.clienteNombre.toLowerCase().includes(q) ||
        p.descripcion.toLowerCase().includes(q) ||
        p.responsable.toLowerCase().includes(q);

      return matchMes && matchCanal && matchEstado && matchResponsable && matchSearch;
    });
  }, [
    todosLosPedidos,
    selectedMonth,
    filterCanal,
    filterEstado,
    filterResponsable,
    activeOperator,
    searchOperaciones,
  ]);

  const resumenPorResponsable = useMemo(() => {
    const base = todosLosPedidos.filter(p => {
      const matchMes = selectedMonth === 'todos' || p.fecha.startsWith(selectedMonth);
      const matchCanal =
        filterCanal === 'todos' ||
        (filterCanal === 'cotizaciones' && p.origen === 'COTIZACION') ||
        (filterCanal === 'pos' && p.origen === 'POS');
      return matchMes && matchCanal;
    });

    const ordenInicial = [
      ...getAssignableOwners(usuarios).map(o => o.name),
      UNASSIGNED_OWNER_LABEL,
    ];
    const map = new Map<
      string,
      {
        nombre: string;
        cantidad: number;
        facturado: number;
        recaudado: number;
        porCobrar: number;
      }
    >();

    ordenInicial.forEach(nombre => {
      map.set(nombre, { nombre, cantidad: 0, facturado: 0, recaudado: 0, porCobrar: 0 });
    });

    base.forEach(p => {
      const key = p.responsable || UNASSIGNED_OWNER_LABEL;
      const entry = map.get(key) || { nombre: key, cantidad: 0, facturado: 0, recaudado: 0, porCobrar: 0 };
      entry.cantidad += 1;
      if (p.confirmada) {
        entry.facturado += p.total;
        entry.porCobrar += p.saldo;
      }
      entry.recaudado += p.abono;
      map.set(key, entry);
    });

    return Array.from(map.values()).filter(
      r => r.cantidad > 0 || r.nombre !== UNASSIGNED_OWNER_LABEL
    );
  }, [todosLosPedidos, selectedMonth, filterCanal, usuarios]);

  const totalFacturado = useMemo(() => {
    return pedidosFiltrados
      .filter(
        p =>
          p.origen === 'POS' ||
          p.estadoComercial === 'Facturada' ||
          p.estadoComercial === 'Aceptada'
      )
      .reduce((sum, p) => sum + p.total, 0);
  }, [pedidosFiltrados]);

  const costoTotalProduccion = useMemo(() => {
    return pedidosFiltrados
      .filter(
        p =>
          p.origen === 'POS' ||
          p.estadoComercial === 'Facturada' ||
          p.estadoComercial === 'Aceptada'
      )
      .reduce((sum, p) => sum + p.costoEstimado, 0);
  }, [pedidosFiltrados]);

  const margenNetoEstimado = Math.max(0, totalFacturado - costoTotalProduccion);
  const porcentajeMargenPromedio =
    totalFacturado > 0 ? Math.round((margenNetoEstimado / totalFacturado) * 100) : 45;

  const gramosResinaConsumidos = useMemo(() => {
    return pedidosFiltrados
      .filter(
        p =>
          p.origen === 'POS' ||
          p.estadoComercial === 'Facturada' ||
          p.estadoComercial === 'Aceptada'
      )
      .reduce((sum, p) => sum + p.gramosResina, 0);
  }, [pedidosFiltrados]);

  const usarVistaCanon =
    selectedMonth === 'todos' &&
    filterCanal === 'todos' &&
    filterResponsable === 'todos' &&
    filterEstado === 'todas' &&
    searchOperaciones.trim() === '';

  const ledgerPeriodCashflow = useMemo(
    () =>
      computeLedgerCashflowForFilters({
        abonos: abonosDetallado,
        ventasExpress,
        cotizaciones,
        ordenes,
        selectedMonth,
        filterCanal,
        filterResponsable,
        activeOperator,
      }),
    [
      abonosDetallado,
      ventasExpress,
      cotizaciones,
      ordenes,
      selectedMonth,
      filterCanal,
      filterResponsable,
      activeOperator,
    ]
  );

  const usarLedgerDirecto =
    !usarVistaCanon &&
    abonosDetallado.length > 0 &&
    filterEstado === 'todas' &&
    searchOperaciones.trim() === '';

  const totalAbonado =
    balanceTaller && usarVistaCanon
      ? balanceTaller.total_ingresos_recaudados
      : usarLedgerDirecto
      ? ledgerPeriodCashflow.totalIngresos
      : pedidosFiltrados.reduce((sum, p) => sum + p.abono, 0);

  const posLedgerAudit = useMemo(
    () =>
      detectPosLedgerDiscrepancies({
        ventasExpress,
        abonos: abonosDetallado,
        ordenes,
      }),
    [ventasExpress, abonosDetallado, ordenes]
  );

  const handleReconciliarDiscrepanciasPOS = async () => {
    if (posLedgerAudit.discrepancies.length === 0 || reconcilingPos) return;
    setReconcilingPos(true);
    try {
      let okCount = 0;
      for (const item of posLedgerAudit.discrepancies) {
        const res = await CloudSyncService.reconciliarPagoEnLedger({
          pos_venta_id: item.venta.id,
          numero_venta: item.venta.numero_venta,
          orden_trabajo_id: item.venta.ot_id || item.venta.ot_numero,
          numero_ot: item.venta.ot_numero,
          nuevoAbonoTotal: item.posAbono,
          metodo_pago: item.venta.metodo_pago || 'Bre-B',
          referencia_pago: item.venta.referencia_pago,
          comprobante_url: item.venta.comprobante_url ?? null,
          es_fiado: item.venta.es_fiado,
          cliente_id: item.venta.cliente_id,
          cliente_nombre: item.venta.cliente_nombre,
          origen_modulo: 'pos',
          nota: `Conciliación automática POS ${item.venta.numero_venta} ($${item.posAbono.toLocaleString('es-CO')})`,
        });
        if (res.success) okCount += 1;
      }
      await refreshAccountingData();
      if (okCount > 0) {
        toast.success(`✅ ${okCount} venta(s) POS reconciliada(s) en Libro de Recaudos.`);
      } else {
        toast.warning('No se pudieron reconciliar todas las diferencias POS.');
      }
    } finally {
      setReconcilingPos(false);
    }
  };

  const carteraAuditItems = useMemo(
    () => buildTrueCarteraAuditItems({ ventasExpress, cotizaciones, cuentas }),
    [ventasExpress, cotizaciones, cuentas]
  );

  const pipelinePendientes = useMemo(
    () => classifyPipelinePendingQuotes(cotizaciones),
    [cotizaciones]
  );

  const productosSugeridos = useMemo(() => {
    const set = new Set<string>();
    ventasExpress.forEach(v => {
      normalizeVentaItems(v).forEach(it => {
        if (it.nombre_producto.trim()) set.add(it.nombre_producto.trim());
      });
    });
    cotizaciones.forEach(c => {
      (c.items || []).forEach(it => {
        if (it.nombre_item?.trim()) set.add(it.nombre_item.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [ventasExpress, cotizaciones]);

  const totalCarteraRealLocal = useMemo(
    () => carteraAuditItems.reduce((sum, item) => sum + item.saldo, 0),
    [carteraAuditItems]
  );

  const totalSaldoPendiente =
    balanceTaller && usarVistaCanon
      ? balanceTaller.total_por_cobrar
      : filterEstado === 'todas' && selectedMonth === 'todos' && filterCanal === 'todos' && filterResponsable === 'todos'
      ? totalCarteraRealLocal
      : pedidosFiltrados.filter(p => p.confirmada).reduce((sum, p) => sum + p.saldo, 0);

  const openAuditModal = (item: CarteraAuditItem) => {
    setAuditModalItem(item);
  };

  const handleLiquidarItem100 = async (item: CarteraAuditItem) => {
    if (item.tipo === 'POS' && item.sourcePos && onActualizarVenta) {
      await onActualizarVenta(
        {
          ...item.sourcePos,
          abono: item.sourcePos.total,
          saldo_pendiente: 0,
          estado_pago: 'Pagado Total',
          es_fiado: false,
          metodo_pago: item.sourcePos.metodo_pago || 'Bre-B'
        },
        { origen: 'abono' }
      );
      toast.success(`${item.codigo} liquidado 100% en Cartera y Libro.`);
      await refreshAccountingData();
      return;
    }
    if (item.tipo === 'COTIZACION' && item.sourceCot && onActualizarPagoCotizacion) {
      await onActualizarPagoCotizacion(item.sourceCot.id, {
        estado_pago: 'Pagado Total',
        abono: item.sourceCot.total,
        saldo_pendiente: 0,
        metodo_pago: item.sourceCot.metodo_pago || 'Bre-B'
      });
      toast.success(`Cotización ${item.codigo} liquidada 100%.`);
      await refreshAccountingData();
      return;
    }
    toast.info('Abre Cuentas de Cobro para liquidar cuentas manuales.');
  };

  const egresosFiltradosMes = useMemo(() => {
    if (selectedMonth === 'todos') return egresos;
    return egresos.filter(e => (e.fecha || '').startsWith(selectedMonth));
  }, [egresos, selectedMonth]);

  const resumenCaja = useMemo(() => {
    const recBreB =
      balanceTaller && usarVistaCanon
        ? balanceTaller.recaudado_bre_b
        : usarLedgerDirecto
        ? ledgerPeriodCashflow.recaudadoBreB
        : pedidosFiltrados
            .filter(p => (p.metodoPago || '').toLowerCase().includes('bre'))
            .reduce((s, p) => s + p.abono, 0);
    const recNequi =
      balanceTaller && usarVistaCanon
        ? balanceTaller.recaudado_nequi
        : usarLedgerDirecto
        ? ledgerPeriodCashflow.recaudadoNequi
        : pedidosFiltrados
            .filter(p => (p.metodoPago || '').toLowerCase().includes('nequi'))
            .reduce((s, p) => s + p.abono, 0);
    const recEfectivo =
      balanceTaller && usarVistaCanon
        ? balanceTaller.recaudado_efectivo
        : usarLedgerDirecto
        ? ledgerPeriodCashflow.recaudadoEfectivo
        : pedidosFiltrados
            .filter(p => (p.metodoPago || '').toLowerCase().includes('efect'))
            .reduce((s, p) => s + p.abono, 0);

    return calcularFlujoCajaResumen({
      recaudadoBreB: recBreB,
      recaudadoNequi: recNequi,
      recaudadoEfectivo: recEfectivo,
      recaudadoTotal: totalAbonado,
      egresos: egresosFiltradosMes,
    });
  }, [
    balanceTaller,
    usarVistaCanon,
    usarLedgerDirecto,
    ledgerPeriodCashflow,
    pedidosFiltrados,
    totalAbonado,
    egresosFiltradosMes,
  ]);

  const facturadoCotizaciones = useMemo(
    () =>
      pedidosFiltrados
        .filter(
          p =>
            p.origen === 'COTIZACION' &&
            (p.estadoComercial === 'Facturada' || p.estadoComercial === 'Aceptada')
        )
        .reduce((sum, p) => sum + p.total, 0),
    [pedidosFiltrados]
  );

  const facturadoPOS = useMemo(
    () => pedidosFiltrados.filter(p => p.origen === 'POS').reduce((sum, p) => sum + p.total, 0),
    [pedidosFiltrados]
  );

  const recaudoCotizaciones = useMemo(() => {
    if ((usarVistaCanon || usarLedgerDirecto) && abonosDetallado.length > 0) {
      return ledgerPeriodCashflow.recaudoCotizaciones;
    }
    return pedidosFiltrados
      .filter(p => p.origen === 'COTIZACION')
      .reduce((sum, p) => sum + p.abono, 0);
  }, [usarVistaCanon, usarLedgerDirecto, abonosDetallado.length, ledgerPeriodCashflow.recaudoCotizaciones, pedidosFiltrados]);

  const recaudoPOS = useMemo(() => {
    if ((usarVistaCanon || usarLedgerDirecto) && abonosDetallado.length > 0) {
      return ledgerPeriodCashflow.recaudoPOS;
    }
    return pedidosFiltrados.filter(p => p.origen === 'POS').reduce((sum, p) => sum + p.abono, 0);
  }, [usarVistaCanon, usarLedgerDirecto, abonosDetallado.length, ledgerPeriodCashflow.recaudoPOS, pedidosFiltrados]);

  const tasaRecaudoPct =
    totalAbonado + totalSaldoPendiente > 0
      ? Math.round((totalAbonado / (totalAbonado + totalSaldoPendiente)) * 100)
      : 100;

  const ticketPromedio =
    pedidosFiltrados.length > 0 ? Math.round(totalFacturado / pedidosFiltrados.length) : 0;

  const { groups: duplicateGroups } = useMemo(
    () => detectarDuplicadosAbonos(abonosDetallado),
    [abonosDetallado]
  );

  const cerradosCount = useMemo(
    () => buildClosedOrdersArchive({ ventasExpress, cotizaciones, ordenes }).length,
    [ventasExpress, cotizaciones, ordenes]
  );

  const financeTabs: WjgTabOption<FinanceSubTab>[] = [
    { id: 'resumen', label: 'Balance Ejecutivo & Caja', icon: <Wallet size={15} /> },
    {
      id: 'abonos',
      label: 'Libro de Recaudos',
      icon: <BookOpen size={15} />,
      badge: duplicateGroups.length > 0 ? `${duplicateGroups.length}⚠` : abonosDetallado.length,
    },
    {
      id: 'egresos',
      label: 'Egresos & Flujo de Caja',
      icon: <Receipt size={15} />,
      badge: egresos.length || undefined,
    },
    {
      id: 'cerrados',
      label: 'Entregados y Cancelados',
      icon: <Archive size={15} />,
      badge: cerradosCount || undefined,
    },
    {
      id: 'cupones',
      label: 'Cupones & Descuentos',
      icon: <Tag size={15} />,
      badge: cupones.filter(c => c.activo).length || undefined,
    },
  ];

  // Exportar a Excel (.xls estructurado con HTML/XML incluyendo Egresos y Caja Real)
  const handleExportExcel = () => {
    const filename = `Balance_Contable_Unificado_WJGEEKS_${selectedMonth}_${Date.now()}.xls`;

    let html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
        <style>
          table { border-collapse: collapse; font-family: Arial, sans-serif; }
          th { background-color: #0b1120; color: #38bdf8; font-weight: bold; border: 1px solid #cccccc; padding: 6px; }
          td { border: 1px solid #e2e8f0; padding: 5px; font-size: 11px; }
          .header-title { font-size: 16px; font-weight: bold; color: #0284c7; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .highlight { background-color: #f0fdf4; font-weight: bold; }
          .danger { background-color: #fef2f2; color: #b91c1c; font-weight: bold; }
          .badge-pos { background-color: #fef3c7; color: #92400e; font-weight: bold; }
          .badge-cot { background-color: #e0f2fe; color: #0369a1; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header-title">WJGEEKS 3D PRO - BALANCE CONTABLE, EGRESOS Y FLUJO DE CAJA</div>
        <p>Periodo: <b>${selectedMonth === 'todos' ? 'Histórico Consolidado' : selectedMonth}</b> | Fecha de emisión: ${new Date().toLocaleDateString('es-CO')}</p>

        <h3>1. RESUMEN DE FLUJO DE CAJA E INDICADORES</h3>
        <table style="width: 680px; margin-bottom: 20px;">
          <tr><th>Métrica</th><th>Valor (COP / %)</th></tr>
          <tr><td>Total Facturado / Confirmado:</td><td class="text-right"><b>$${totalFacturado.toLocaleString('es-CO')}</b></td></tr>
          <tr><td>Ingresos Recaudados en Libro (abonos_pagos):</td><td class="text-right"><b>$${resumenCaja.totalIngresos.toLocaleString('es-CO')}</b> (Tasa cobro: ${tasaRecaudoPct}%)</td></tr>
          <tr class="danger"><td>Total Egresos y Devoluciones (egresos_taller):</td><td class="text-right">-$${resumenCaja.totalEgresos.toLocaleString('es-CO')}</td></tr>
          <tr class="highlight"><td>FLUJO DE CAJA NETO DISPONIBLE:</td><td class="text-right"><b>$${resumenCaja.flujoCajaNeto.toLocaleString('es-CO')}</b></td></tr>
          <tr><td>Saldo Pendiente de Cobro (Cartera):</td><td class="text-right" style="color: #ef4444;"><b>$${totalSaldoPendiente.toLocaleString('es-CO')}</b></td></tr>
          <tr><td>Margen Neto Estimado de Taller:</td><td class="text-right">$${margenNetoEstimado.toLocaleString('es-CO')} (~${porcentajeMargenPromedio}%)</td></tr>
        </table>

        <h3>2. CAJA DISCRIMINADA POR MEDIO DE PAGO</h3>
        <table style="width: 680px; margin-bottom: 20px;">
          <thead><tr><th>Medio / Caja</th><th>Ingresos (+)</th><th>Egresos (-)</th><th>Saldo Neto en Caja</th></tr></thead>
          <tbody>
            ${resumenCaja.porMetodo
              .map(
                m => `<tr><td>${m.etiqueta}</td><td class="text-right">$${m.ingresos.toLocaleString('es-CO')}</td><td class="text-right">$${m.egresos.toLocaleString('es-CO')}</td><td class="text-right"><b>$${m.neto.toLocaleString('es-CO')}</b></td></tr>`
              )
              .join('')}
          </tbody>
        </table>

        <h3>3. DETALLE UNIFICADO DE OPERACIONES (${pedidosFiltrados.length} Registros)</h3>
        <table>
          <thead>
            <tr>
              <th>Canal</th><th># Documento</th><th>OT Asociada</th><th>Fecha</th><th>Responsable</th><th>Cliente</th>
              <th>Teléfono</th><th>Descripción</th><th>Total Venta</th><th>Abono</th><th>Saldo</th><th>Estado Pago</th><th>Método</th>
            </tr>
          </thead>
          <tbody>
    `;

    pedidosFiltrados.forEach(p => {
      html += `
        <tr>
          <td class="text-center ${p.origen === 'POS' ? 'badge-pos' : 'badge-cot'}">${p.origen === 'POS' ? 'VENTA POS' : 'COTIZACIÓN'}</td>
          <td class="text-center"><b>${p.numeroDoc}</b></td>
          <td class="text-center">${p.otAsociada || 'N/A'}</td>
          <td class="text-center">${p.fecha}</td>
          <td>${p.responsable}</td>
          <td>${p.clienteNombre}</td>
          <td class="text-center">${p.clienteTelefono || 'N/A'}</td>
          <td>${p.descripcion}</td>
          <td class="text-right"><b>$${p.total.toLocaleString('es-CO')}</b></td>
          <td class="text-right">$${p.abono.toLocaleString('es-CO')}</td>
          <td class="text-right" style="color: ${p.saldo > 0 ? '#ef4444' : '#10b981'};">$${p.saldo.toLocaleString('es-CO')}</td>
          <td class="text-center">${p.estadoPago}</td>
          <td class="text-center">${p.metodoPago || 'Bre-B'}</td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>
        <h3>4. EGRESOS DEL TALLER (${egresosFiltradosMes.length} Registros)</h3>
        <table>
          <thead><tr><th>Fecha</th><th>Categoría</th><th>Concepto</th><th>Proveedor/Beneficiario</th><th>Medio</th><th>Monto</th></tr></thead>
          <tbody>
            ${egresosFiltradosMes
              .map(
                e => `<tr><td>${e.fecha}</td><td>${e.categoria}</td><td>${e.concepto}</td><td>${e.proveedor_o_beneficiario || '—'}</td><td>${e.metodo_pago}</td><td class="text-right">-$${Number(e.monto || 0).toLocaleString('es-CO')}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ maxWidth: '1200px', width: '100%', minWidth: 0, overflowX: 'clip', margin: '0 auto', paddingBottom: '50px' }}>
      {/* Header */}
      <div className="section-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="section-title">
            <TrendingUp size={22} color="var(--brand-cyan)" />
            Contabilidad Ejecutiva, Recaudos & Flujo de Caja
          </h2>
          <p className="section-subtitle">
            Balance bidireccional con Supabase: cartera real auditada, libro editable móvil, egresos y gráficas BI
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {onNavigateTab && (
            <WjgButton
              variant="cyan"
              size="sm"
              leftIcon={<BarChart3 size={14} />}
              onClick={() => onNavigateTab('analitica')}
              title="Abrir vista dedicada de KPIs, gráficas y rentabilidad"
            >
              Ver KPIs &amp; Analítica
            </WjgButton>
          )}
          <WjgButton
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw size={14} className={cargandoBalance ? 'spin' : ''} />}
            onClick={refreshAccountingData}
            title="Refrescar balance, recaudos y egresos desde Supabase"
          >
            Refrescar
          </WjgButton>

          <WjgButton
            variant="save"
            size="sm"
            leftIcon={<FileSpreadsheet size={15} />}
            onClick={handleExportExcel}
            title="Descargar balance contable completo en Excel (.xls)"
          >
            Exportar a Excel (.xls)
          </WjgButton>
        </div>
      </div>

      {/* Sub-pestañas contables */}
      <WjgTabs tabs={financeTabs} activeId={activeSubTab} onChange={setActiveSubTab} />

      {activeSubTab === 'cerrados' && (
        <ClosedOrdersArchiveTab
          ventasExpress={ventasExpress}
          cotizaciones={cotizaciones}
          ordenes={ordenes}
          config={resolvedConfig}
          usuarios={usuarios}
          activeOperator={activeOperator}
        />
      )}

      {activeSubTab === 'cupones' && (
        <CouponsManagerTab
          cupones={cupones}
          onSaveCupon={onSaveCupon || (() => {})}
          onDeleteCupon={onDeleteCupon || (() => {})}
        />
      )}

      {activeSubTab === 'abonos' && (
        <AbonosLedgerTab
          abonos={abonosDetallado}
          activeOperator={activeOperator}
          loading={cargandoBalance}
          onRefresh={refreshAccountingData}
          canManagePayments={canManagePayments}
          canReversePayments={canReversePayments}
        />
      )}

      {activeSubTab === 'egresos' && (
        <EgresosCashflowTab
          egresos={egresos}
          solicitudesInsumos={solicitudesInsumos}
          ordenes={ordenes}
          productosSugeridos={productosSugeridos}
          activeOperator={activeOperator}
          loading={cargandoBalance}
          onRefresh={refreshAccountingData}
        />
      )}

      {activeSubTab === 'resumen' && (
        <>
          {/* Widget Ejecutivo: Monitor de WhatsApp y Daily Briefing 7:00 AM */}
          <div
            className={getAlertSurfaceClassName(whatsappStatus === 'alerta_critica' ? 'danger' : 'success')}
            style={{
              borderRadius: '16px',
              padding: '16px 20px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(0, 240, 255, 0.2))',
                  border: '1px solid rgba(0, 240, 255, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f59e0b',
                }}
              >
                <Sun size={22} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    Monitor de Salud WhatsApp & Daily Briefing (7:00 AM)
                  </h3>
                  <WjgBadge variant={whatsappStatus === 'alerta_critica' ? 'danger' : 'success'}>
                    {whatsappStatus === 'alerta_critica' ? '🚨 ALERTA DE ENVÍOS' : '✅ WHATSAPP OPERATIVO'}
                  </WjgBadge>
                </div>
                <p style={{ margin: '3px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Línea Oficial: <strong style={{ color: 'var(--brand-cyan)' }}>+57 320 2796115</strong> | Notificaciones automáticas de pedidos y cobros.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              {onOpenBackup && (
                <WjgButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<Database size={15} color="#38bdf8" />}
                  onClick={onOpenBackup}
                  style={{ borderColor: 'rgba(56, 189, 248, 0.4)' }}
                  title="Copia de Seguridad y Google Drive (3:00 AM)"
                >
                  Respaldos & Drive
                </WjgButton>
              )}

              {onOpenDailyBriefing && (
                <WjgButton
                  variant="cyan"
                  size="sm"
                  leftIcon={<Sun size={15} />}
                  onClick={onOpenDailyBriefing}
                >
                  Ver Daily Briefing
                </WjgButton>
              )}
            </div>
          </div>

          {/* Barra de Filtros */}
          <div
            style={{
              background: 'var(--bg-card)',
              padding: '14px 18px',
              borderRadius: '14px',
              border: '1px solid var(--border-subtle)',
              marginBottom: '20px',
              display: 'flex',
              gap: '14px',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ minWidth: '185px', flex: '1 1 185px' }}>
                <label
                  style={{
                    fontSize: '0.70rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginBottom: '3px',
                  }}
                >
                  <Calendar size={12} color="var(--brand-cyan)" />
                  PERIODO / MES
                </label>
                <WjgSelect
                  compact
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  options={[
                    { value: 'todos', label: `Todo el Histórico (${todosLosPedidos.length} pedidos)` },
                    ...mesesDisponibles.map(m => ({ value: m, label: m })),
                  ]}
                />
              </div>

              <div>
                <label
                  style={{
                    fontSize: '0.70rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginBottom: '3px',
                  }}
                >
                  <Layers size={12} color="#a855f7" />
                  CANAL DE ORIGEN
                </label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <WjgButton
                    size="sm"
                    variant={filterCanal === 'todos' ? 'primary' : 'secondary'}
                    onClick={() => setFilterCanal('todos')}
                  >
                    Todos ({todosLosPedidos.length})
                  </WjgButton>
                  <WjgButton
                    size="sm"
                    variant={filterCanal === 'cotizaciones' ? 'cyan' : 'secondary'}
                    onClick={() => setFilterCanal('cotizaciones')}
                  >
                    Cotizaciones ({cotizaciones.length})
                  </WjgButton>
                  <WjgButton
                    size="sm"
                    variant={filterCanal === 'pos' ? 'warning' : 'secondary'}
                    onClick={() => setFilterCanal('pos')}
                  >
                    Ventas POS ({ventasExpress.length})
                  </WjgButton>
                </div>
              </div>

              <div style={{ minWidth: '185px', flex: '1 1 185px' }}>
                <label
                  style={{
                    fontSize: '0.70rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginBottom: '3px',
                  }}
                >
                  <Filter size={12} color="var(--brand-blue)" />
                  ESTADO DE PAGO
                </label>
                <WjgSelect
                  compact
                  value={filterEstado}
                  onChange={setFilterEstado}
                  options={[
                    { value: 'todas', label: 'Todos los cobros' },
                    { value: 'pagadas', label: 'Completamente Pagadas ($0 saldo)' },
                    { value: 'pendientes', label: 'Con Saldo Pendiente' },
                    { value: 'confirmadas', label: 'Ventas Confirmadas' },
                  ]}
                />
              </div>

              <div style={{ minWidth: '185px', flex: '1 1 185px' }}>
                <label
                  style={{
                    fontSize: '0.70rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginBottom: '3px',
                  }}
                >
                  <Users size={12} color="#c084fc" />
                  RESPONSABLE
                </label>
                <WjgSelect
                  compact
                  value={filterResponsable}
                  onChange={setFilterResponsable}
                  options={getOwnerFilterOptions(usuarios, activeOperator)}
                />
              </div>
            </div>

            <div style={{ fontSize: '0.80rem', color: 'var(--text-muted)' }}>
              Mostrando <strong>{pedidosFiltrados.length}</strong> operaciones · Ticket prom:{' '}
              <strong style={{ color: '#38bdf8' }}>${ticketPromedio.toLocaleString('es-CO')}</strong>
            </div>
          </div>

          {/* Tarjetas KPI Ejecutivas de Flujo de Caja */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '14px',
              marginBottom: '20px',
            }}
          >
            {/* Flujo de Caja Neto */}
            <div
              style={{
                background: 'var(--wjg-tone-success-bg)',
                padding: '18px',
                borderRadius: '14px',
                border:
                  resumenCaja.flujoCajaNeto >= 0
                    ? '1px solid var(--wjg-tone-success-border)'
                    : '1px solid var(--wjg-tone-danger-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <span style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--wjg-tone-success-text)', textTransform: 'uppercase' }}>
                  Flujo de Caja Neto Real
                </span>
                <Wallet size={16} color="var(--wjg-tone-success-text)" />
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontSize: '1.65rem',
                  fontWeight: 900,
                  color: resumenCaja.flujoCajaNeto >= 0 ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-danger-text)',
                  fontFamily: 'var(--font-display)',
                }}
              >
                ${resumenCaja.flujoCajaNeto.toLocaleString('es-CO')}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                Ingresos reales menos egresos operativos y devoluciones
              </div>
            </div>

            {/* Ingresos Recaudados + Tasa Recaudo */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '18px',
                borderRadius: '14px',
                border: '1px solid var(--wjg-tone-cyan-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--brand-cyan)', textTransform: 'uppercase' }}>
                  Ingresos Recaudados (Ledger)
                </span>
                <ArrowUpCircle size={16} color="var(--brand-cyan)" />
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'var(--font-display)' }}
              >
                ${resumenCaja.totalIngresos.toLocaleString('es-CO')}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <WjgProgressBar percent={tasaRecaudoPct} label="Tasa de cobro efectiva" size="sm" />
                <span>
                  Cotiz: <strong style={{ color: 'var(--brand-cyan)' }}>${recaudoCotizaciones.toLocaleString('es-CO')}</strong> · POS:{' '}
                  <strong style={{ color: 'var(--wjg-tone-warning-text)' }}>${recaudoPOS.toLocaleString('es-CO')}</strong>
                </span>
              </div>
            </div>

            {/* Total Egresos */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '18px',
                borderRadius: '14px',
                border: '1px solid var(--wjg-tone-danger-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--wjg-tone-danger-text)', textTransform: 'uppercase' }}>
                  Total Egresos / Salidas
                </span>
                <ArrowDownCircle size={16} color="var(--wjg-tone-danger-text)" />
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--wjg-tone-danger-text)', fontFamily: 'var(--font-display)' }}
              >
                -${resumenCaja.totalEgresos.toLocaleString('es-CO')}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{egresosFiltradosMes.length} registro(s) de gasto</span>
                <WjgButton size="sm" variant="ghost" onClick={() => setActiveSubTab('egresos')}>
                  Ver / Registrar
                </WjgButton>
              </div>
            </div>

            {/* Bloque 1 — Cartera Real por Cobrar (clickable para auditar) */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '18px',
                borderRadius: '14px',
                border: '1px solid var(--wjg-tone-warning-border)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '6px'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--wjg-tone-warning-text)', textTransform: 'uppercase' }}>
                    Cartera Real por Cobrar
                  </span>
                  {balanceTaller && <WjgBadge variant="success">PostgreSQL Core</WjgBadge>}
                </div>
                <div
                  className="tabular-nums"
                  style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--wjg-tone-warning-text)', fontFamily: 'var(--font-display)' }}
                >
                  ${totalSaldoPendiente.toLocaleString('es-CO')}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span>Solo pedidos confirmados ({carteraAuditItems.length} doc.)</span>
                  <span>Facturado: <strong style={{ color: 'var(--text-main)' }}>${totalFacturado.toLocaleString('es-CO')}</strong></span>
                </div>
              </div>
              <WjgButton
                size="sm"
                variant={showCarteraAudit ? 'warning' : 'secondary'}
                leftIcon={showCarteraAudit ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                onClick={() => setShowCarteraAudit(prev => !prev)}
                style={{ width: '100%', marginTop: '4px' }}
              >
                {showCarteraAudit ? 'Ocultar Auditoría Cartera' : `Auditar ${carteraAuditItems.length} Cobro(s)`}
              </WjgButton>
            </div>

            {/* Margen & Resina */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '18px',
                borderRadius: '14px',
                border: '1px solid var(--wjg-tone-purple-border)',
              }}
            >
              <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--wjg-tone-purple-text)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Margen Taller & Material Est.
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--wjg-tone-success-text)', fontFamily: 'var(--font-display)' }}
              >
                ${margenNetoEstimado.toLocaleString('es-CO')} ({porcentajeMargenPromedio}%)
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                Resina/Filamento estimado: <strong style={{ color: 'var(--wjg-tone-purple-text)' }}>{Math.round(gramosResinaConsumidos)} g</strong> ({(gramosResinaConsumidos / 1000).toFixed(2)} kg/L)
              </div>
            </div>
          </div>

          {/* Alerta Inteligente de Conciliación POS ↔ Libro de Recaudos */}
          {!cargandoBalance && abonosDetallado.length > 0 && posLedgerAudit.discrepancies.length > 0 && (
            <WjgCard
              alertTone="warning"
              style={{ marginBottom: '20px', width: '100%', boxSizing: 'border-box' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--wjg-tone-warning-text)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <AlertTriangle size={17} color="var(--wjg-tone-warning-accent)" />
                    <span>Conciliación POS ↔ Libro de Recaudos ({posLedgerAudit.discrepancies.length} diferencia(s))</span>
                    <WjgBadge variant="warning">
                      Diferencia: ${posLedgerAudit.totalDeltaCOP.toLocaleString('es-CO')} COP
                    </WjgBadge>
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Detectamos ventas POS cuyo abono aún no cuadra con la suma en <code style={{ color: 'var(--wjg-tone-warning-text)' }}>abonos_pagos</code>:{' '}
                    {posLedgerAudit.discrepancies
                      .slice(0, 4)
                      .map(d => `${d.venta.numero_venta} (${d.venta.cliente_nombre}: POS $${d.posAbono.toLocaleString('es-CO')} vs Libro $${d.ledgerSum.toLocaleString('es-CO')})`)
                      .join(' · ')}
                  </p>
                </div>
                <WjgButton
                  size="sm"
                  variant="warning"
                  leftIcon={<RefreshCw size={13} className={reconcilingPos ? 'spin' : ''} />}
                  onClick={handleReconciliarDiscrepanciasPOS}
                  disabled={reconcilingPos}
                >
                  {reconcilingPos ? 'Reconciliando...' : 'Reconciliar ahora'}
                </WjgButton>
              </div>
            </WjgCard>
          )}

          {/* Asistente de Auditoría & Conciliación de Cartera Real */}
          {showCarteraAudit && (
            <WjgCard
              alertTone="warning"
              style={{ marginBottom: '20px', width: '100%', boxSizing: 'border-box' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: 'var(--wjg-tone-warning-text)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle size={17} color="var(--wjg-tone-warning-accent)" />
                    <span>Asistente de Auditoría & Conciliación de Cartera ({carteraAuditItems.length})</span>
                  </h3>
                  <p style={{ margin: '3px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Desglose exacto de cada saldo real pendiente ({`$${totalCarteraRealLocal.toLocaleString('es-CO')}`}). Marca como pagado o corrige abonos/fiados aquí mismo.
                  </p>
                </div>
                <WjgBadge variant="warning">
                  POS: ${carteraAuditItems.filter(i => i.tipo === 'POS').reduce((s, i) => s + i.saldo, 0).toLocaleString('es-CO')} · Cotiz: ${carteraAuditItems.filter(i => i.tipo === 'COTIZACION').reduce((s, i) => s + i.saldo, 0).toLocaleString('es-CO')}
                </WjgBadge>
              </div>

              {carteraAuditItems.length === 0 ? (
                <div style={{ padding: '16px', textAlign: 'center', color: '#34d399', fontWeight: 700 }}>
                  ✅ ¡Cartera limpia! No hay saldos pendientes por cobrar.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {carteraAuditItems.map(item => (
                    <div
                      key={item.id}
                      style={{
                        padding: '12px',
                        borderRadius: '12px',
                        background: 'var(--bg-elevated)',
                        border: `1px solid ${item.alertaNivel === 'vencido' || item.alertaNivel === 'hoy' ? 'var(--wjg-tone-danger-border)' : 'var(--wjg-tone-warning-border)'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        minWidth: 0
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                        <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <WjgBadge variant={item.tipo === 'POS' ? 'cyan' : item.tipo === 'COTIZACION' ? 'info' : 'purple'}>
                              {item.codigo}
                            </WjgBadge>
                            {item.esFiado && <WjgBadge variant="purple">🤝 Fiado</WjgBadge>}
                            <WjgBadge variant={item.alertaNivel === 'vencido' || item.alertaNivel === 'hoy' ? 'danger' : 'warning'}>
                              {item.alertaTexto}
                            </WjgBadge>
                          </div>
                          <div style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.9rem', marginTop: '4px', overflowWrap: 'anywhere' }}>
                            {item.cliente} {item.telefono ? `· 📱 ${item.telefono}` : ''}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflowWrap: 'anywhere' }}>
                            {item.descripcion} ({item.responsable} · {item.fecha})
                          </div>
                        </div>

                        <div style={{ textAlign: 'left', flexShrink: 0 }}>
                          <div className="tabular-nums" style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--wjg-tone-warning-text)' }}>
                            Debe: ${item.saldo.toLocaleString('es-CO')}
                          </div>
                          <div className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Total: ${item.total.toLocaleString('es-CO')} · Abono: ${item.abono.toLocaleString('es-CO')}
                          </div>
                        </div>
                      </div>

                      <div className="btn-group-mobile">
                        {item.tipo !== 'CUENTA_COBRO' && (
                          <WjgButton
                            size="sm"
                            variant="save"
                            leftIcon={<CheckCircle2 size={13} />}
                            onClick={() => handleLiquidarItem100(item)}
                          >
                            Liquidar 100%
                          </WjgButton>
                        )}
                        {item.tipo !== 'CUENTA_COBRO' && (
                          <WjgButton
                            size="sm"
                            variant="secondary"
                            onClick={() => openAuditModal(item)}
                          >
                            Ajustar Abono / Fiado
                          </WjgButton>
                        )}
                        {onNavigateTab && (
                          <WjgButton
                            size="sm"
                            variant="ghost"
                            onClick={() => onNavigateTab(item.tipo === 'POS' ? 'pos' : item.tipo === 'COTIZACION' ? 'cotizaciones' : 'cuentas')}
                          >
                            Ver en módulo →
                          </WjgButton>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </WjgCard>
          )}

          {/* Apartado Separado: Pipeline Comercial (Pendientes por Confirmar del Mes + Alerta >=3d) */}
          <WjgCard
            style={{
              marginBottom: '20px',
              borderColor: pipelinePendientes.conAlerta3d.length > 0 ? 'rgba(239, 68, 68, 0.35)' : 'rgba(56, 189, 248, 0.25)',
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <FileText size={16} color="var(--brand-cyan)" />
                  <span>Pipeline Comercial: Cotizaciones Pendientes por Confirmar</span>
                  <WjgBadge variant="info">
                    Mes ({pipelinePendientes.delMes.length}): ${pipelinePendientes.totalMesCOP.toLocaleString('es-CO')}
                  </WjgBadge>
                  {pipelinePendientes.conAlerta3d.length > 0 && (
                    <WjgBadge variant="danger">
                      🔴 {pipelinePendientes.conAlerta3d.length} con &gt;= 3d sin actividad
                    </WjgBadge>
                  )}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Separadas de Cartera Real porque aún no han sido aprobadas ({pipelinePendientes.todas.length} cotizaciones por ${pipelinePendientes.totalPipelineCOP.toLocaleString('es-CO')}).
                </p>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <WjgButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowPipelineMes(prev => !prev)}
                >
                  {showPipelineMes ? 'Ocultar detalle' : `Ver ${pipelinePendientes.todas.length}`}
                </WjgButton>
                {onNavigateTab && (
                  <WjgButton size="sm" variant="cyan" onClick={() => onNavigateTab('cotizaciones')}>
                    Ir a Cotizaciones
                  </WjgButton>
                )}
              </div>
            </div>

            {showPipelineMes && pipelinePendientes.todas.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '8px', marginTop: '12px' }}>
                {pipelinePendientes.todas.slice(0, 8).map(it => {
                  const phoneClean = (it.cliente_telefono || '').replace(/\D/g, '');
                  const waHref = phoneClean
                    ? `https://wa.me/${phoneClean.length === 10 ? `57${phoneClean}` : phoneClean}?text=${encodeURIComponent(`Hola ${it.cliente_nombre}, te saludamos de WJGEEKS 3D PRO sobre tu cotización ${it.numero_cot}. ¿Deseas confirmarla para agendar producción?`)}`
                    : '';
                  return (
                    <div
                      key={it.cotizacion.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: it.alerta3d ? 'var(--wjg-tone-danger-bg)' : 'var(--bg-elevated)',
                        border: `1px solid ${it.alerta3d ? 'var(--wjg-tone-danger-border)' : 'var(--border-subtle)'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        minWidth: 0
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, color: 'var(--brand-cyan)', fontSize: '0.84rem' }}>
                          {it.numero_cot} · {it.estado}
                        </span>
                        <WjgBadge variant={it.alerta3d ? 'danger' : 'neutral'}>
                          {it.alerta3d ? `🔴 ${it.diasSinActividad}d sin mov.` : `${it.diasSinActividad}d`}
                        </WjgBadge>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-main)', overflowWrap: 'anywhere' }}>
                        {it.cliente_nombre}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        <span>{it.responsable} · {it.esMesActual ? 'Este mes' : it.fecha}</span>
                        <strong className="tabular-nums" style={{ color: 'var(--text-main)' }}>${it.total.toLocaleString('es-CO')}</strong>
                      </div>
                      {waHref && (
                        <WjgLinkButton
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          variant="secondary"
                          size="sm"
                          leftIcon={<MessageSquare size={12} />}
                          style={{ fontSize: '0.72rem', padding: '4px 8px', color: 'var(--wjg-tone-success-text)', borderColor: 'var(--wjg-tone-success-border)' }}
                        >
                          Seguimiento WhatsApp
                        </WjgLinkButton>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </WjgCard>

          {/* Bloque 3 — Resumen Comercial y Cartera por Responsable */}
          <WjgCard style={{ marginBottom: '20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={16} color="var(--brand-cyan)" />
                  <span>Resumen Comercial & Cartera por Responsable</span>
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Seguimiento individual de ventas confirmadas, recaudo y cartera real por cobrar (clic para filtrar)
                </p>
              </div>
              {filterResponsable !== 'todos' && (
                <WjgButton size="sm" variant="secondary" onClick={() => setFilterResponsable('todos')}>
                  Ver todos
                </WjgButton>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 195px), 1fr))', gap: '10px' }}>
              {resumenPorResponsable.map(rep => {
                const meta = resolveOwnerMeta(rep.nombre === UNASSIGNED_OWNER_LABEL ? null : rep.nombre);
                const isSelected =
                  (rep.nombre === UNASSIGNED_OWNER_LABEL && filterResponsable === '__SIN_ASIGNAR__') ||
                  filterResponsable === rep.nombre;
                return (
                  <button
                    key={rep.nombre}
                    type="button"
                    onClick={() =>
                      setFilterResponsable(
                        isSelected
                          ? 'todos'
                          : rep.nombre === UNASSIGNED_OWNER_LABEL
                          ? '__SIN_ASIGNAR__'
                          : rep.nombre
                      )
                    }
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: '12px',
                      background: isSelected ? meta.bg : 'var(--bg-elevated)',
                      border: `1px solid ${isSelected ? meta.color : meta.border}`,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.86rem', color: meta.color }}>
                        {rep.nombre}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                        {rep.cantidad} op(s)
                      </span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>Facturado:</span>
                      <strong style={{ color: 'var(--text-main)' }}>${rep.facturado.toLocaleString('es-CO')}</strong>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>Recaudado:</span>
                      <strong style={{ color: 'var(--wjg-tone-success-text)' }}>${rep.recaudado.toLocaleString('es-CO')}</strong>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>Por Cobrar:</span>
                      <strong style={{ color: rep.porCobrar > 0 ? 'var(--wjg-tone-warning-text)' : 'var(--text-subtle)' }}>
                        ${rep.porCobrar.toLocaleString('es-CO')}
                      </strong>
                    </div>
                  </button>
                );
              })}
            </div>
          </WjgCard>

          {/* Bloque 2 — Arqueo Visual por Medio de Pago (Mobile Cards + Desktop Table) */}
          <WjgCard style={{ marginBottom: '20px', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#fff' }}>
                  Arqueo de Cajas por Medio de Pago (Bre-B · Nequi · Efectivo)
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Comparativo exacto entre ingresos en abonos y egresos desde cada cuenta
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <WjgButton size="sm" variant="secondary" onClick={() => setActiveSubTab('abonos')}>
                  Libro Recaudos ({abonosDetallado.length})
                </WjgButton>
                {onNavigateTab && (
                  <WjgButton size="sm" variant="cyan" leftIcon={<BarChart3 size={13} />} onClick={() => onNavigateTab('analitica')}>
                    Ver KPIs &amp; Gráficas BI
                  </WjgButton>
                )}
              </div>
            </div>

            <div className="wjg-desktop-table-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cuenta / Medio de Pago</th>
                    <th style={{ textAlign: 'right' }}>Ingresos Recaudados (+)</th>
                    <th style={{ textAlign: 'right' }}>Egresos Pagados (-)</th>
                    <th style={{ textAlign: 'right' }}>Saldo Neto Disponible</th>
                  </tr>
                </thead>
                <tbody>
                  {resumenCaja.porMetodo
                    .filter(m => m.ingresos > 0 || m.egresos > 0 || m.metodo !== 'OTROS')
                    .map(m => (
                      <tr key={m.metodo}>
                        <td style={{ fontWeight: 700 }}>{m.etiqueta}</td>
                        <td className="tabular-nums" style={{ textAlign: 'right', color: '#34d399', fontWeight: 700 }}>
                          +${m.ingresos.toLocaleString('es-CO')}
                        </td>
                        <td className="tabular-nums" style={{ textAlign: 'right', color: m.egresos > 0 ? '#fb7185' : 'var(--text-muted)', fontWeight: 700 }}>
                          -${m.egresos.toLocaleString('es-CO')}
                        </td>
                        <td
                          className="tabular-nums"
                          style={{
                            textAlign: 'right',
                            fontWeight: 900,
                            color: m.neto >= 0 ? '#38bdf8' : '#f87171',
                          }}
                        >
                          ${m.neto.toLocaleString('es-CO')}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="wjg-mobile-cards-only">
              {resumenCaja.porMetodo
                .filter(m => m.ingresos > 0 || m.egresos > 0 || m.metodo !== 'OTROS')
                .map(m => (
                  <div
                    key={`mob-caja-${m.metodo}`}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--wjg-tone-cyan-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ color: 'var(--text-main)', fontSize: '0.88rem' }}>{m.etiqueta}</strong>
                      <span className="tabular-nums" style={{ fontWeight: 900, fontSize: '1rem', color: m.neto >= 0 ? 'var(--brand-cyan)' : 'var(--wjg-tone-danger-text)' }}>
                        ${m.neto.toLocaleString('es-CO')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                      <span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>+${m.ingresos.toLocaleString('es-CO')} ing.</span>
                      <span style={{ color: m.egresos > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--text-muted)', fontWeight: 700 }}>-${m.egresos.toLocaleString('es-CO')} egr.</span>
                    </div>
                  </div>
                ))}
            </div>
          </WjgCard>

          {/* Detalle Consolidado Unificado (Mobile Cards + Desktop Table) */}
          <div style={{ background: 'var(--bg-card)', borderRadius: '14px', border: '1px solid var(--border-subtle)', overflow: 'hidden', width: '100%' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Layers size={16} color="var(--brand-cyan)" />
                  <span>Detalle Consolidado de Pedidos, Cotizaciones y Ventas POS</span>
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Trazabilidad transparente por fecha de venta y fecha real de cobro
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: '1 1 280px', justifyContent: 'flex-end' }}>
                <div style={{ minWidth: '210px', flex: '0 1 260px' }}>
                  <WjgSearchInput
                    compact
                    value={searchOperaciones}
                    onChange={setSearchOperaciones}
                    placeholder="Buscar cliente, POS-021, OT..."
                  />
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {pedidosFiltrados.length} operaciones listadas
                </span>
              </div>
            </div>

            <div className="wjg-desktop-table-only">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '10px 14px' }}>Canal</th>
                    <th style={{ padding: '10px 14px' }}># Doc</th>
                    <th style={{ padding: '10px 14px' }}>OT</th>
                    <th style={{ padding: '10px 14px' }}>Fecha</th>
                    <th style={{ padding: '10px 14px' }}>Responsable</th>
                    <th style={{ padding: '10px 14px' }}>Cliente</th>
                    <th style={{ padding: '10px 14px' }}>Descripción del Pedido</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Total Venta</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Abono</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Saldo</th>
                    <th style={{ padding: '10px 14px', textAlign: 'center' }}>Estado Pago</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        No hay operaciones que coincidan con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    pedidosFiltrados.map((p, idx) => {
                      const payAlert = resolvePaymentAlert({
                        total: p.total,
                        abono: p.abono,
                        saldoPendiente: p.saldo,
                        estadoPago: p.estadoPago,
                      });
                      return (
                      <tr
                        key={p.id || idx}
                        style={{
                          borderBottom: '1px solid rgba(255,255,255,0.04)',
                          borderLeft: `3px solid ${payAlert.tokens.accentColor}`,
                          background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                        }}
                      >
                        <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '6px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              background: p.origen === 'POS' ? 'var(--wjg-tone-warning-bg)' : 'var(--wjg-tone-cyan-bg)',
                              color: p.origen === 'POS' ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-cyan-text)',
                              border: `1px solid ${p.origen === 'POS' ? 'var(--wjg-tone-warning-border)' : 'var(--wjg-tone-cyan-border)'}`,
                            }}
                          >
                            {p.origen === 'POS' ? <Store size={10} /> : <FileText size={10} />}
                            {p.origen === 'POS' ? 'VENTA POS' : 'COTIZACIÓN'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
                          {p.numeroDoc}
                        </td>
                        <td style={{ padding: '10px 14px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {p.otAsociada ? (
                            <span style={{ color: 'var(--brand-cyan)', fontWeight: 600 }}>{p.otAsociada}</span>
                          ) : (
                            <span style={{ opacity: 0.4 }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '10px 14px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          <div>{p.fecha}</div>
                          {p.fechaUltimoPago && p.fechaUltimoPago !== p.fecha && (
                            <div style={{ fontSize: '0.68rem', color: 'var(--wjg-tone-success-text)', fontWeight: 700, marginTop: '2px' }}>
                              Cobrado: {p.fechaUltimoPago}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                          <OwnerBadgeSelector
                            owner={p.responsable === UNASSIGNED_OWNER_LABEL ? null : p.responsable}
                            prefix=""
                            readOnly
                            compact
                          />
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 600 }}>
                          <div>{p.clienteNombre}</div>
                          {p.clienteTelefono && (
                            <span style={{ fontSize: '0.70rem', color: 'var(--text-muted)' }}>
                              {p.clienteTelefono}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '10px 14px', color: 'var(--text-muted)', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.descripcion}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
                          ${p.total.toLocaleString('es-CO')}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--wjg-tone-success-text)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                          ${p.abono.toLocaleString('es-CO')}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap', color: p.saldo > 0 ? 'var(--wjg-tone-danger-text)' : 'var(--text-subtle)' }}>
                          ${p.saldo.toLocaleString('es-CO')}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <WjgBadge variant={!p.confirmada ? 'neutral' : payAlert.badgeVariant}>
                            {!p.confirmada ? `Por Confirmar (${p.estadoComercial})` : `${p.estadoPago} (${payAlert.percent ?? 0}%)`}
                          </WjgBadge>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="wjg-mobile-cards-only" style={{ padding: '12px' }}>
              {pedidosFiltrados.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No hay operaciones que coincidan con los filtros seleccionados.
                </div>
              ) : (
                pedidosFiltrados.map((p, idx) => {
                  const payAlert = resolvePaymentAlert({
                    total: p.total,
                    abono: p.abono,
                    saldoPendiente: p.saldo,
                    estadoPago: p.estadoPago,
                  });
                  return (
                    <div
                      key={`mob-op-${p.id || idx}`}
                      style={{
                        padding: '12px',
                        borderRadius: '12px',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderLeft: `4px solid ${!p.confirmada ? 'var(--text-subtle)' : payAlert.tokens.accentColor}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                          <WjgBadge variant={p.origen === 'POS' ? 'warning' : 'info'}>
                            {p.origen === 'POS' ? 'VENTA POS' : 'COTIZACIÓN'}
                          </WjgBadge>
                          <strong style={{ color: 'var(--text-main)', fontSize: '0.86rem' }}>{p.numeroDoc}</strong>
                          {p.otAsociada && <span style={{ color: 'var(--brand-cyan)', fontSize: '0.74rem', fontWeight: 700 }}>{p.otAsociada}</span>}
                        </div>
                        <WjgBadge variant={!p.confirmada ? 'neutral' : payAlert.badgeVariant}>
                          {!p.confirmada ? 'Por Confirmar' : `${p.estadoPago} (${payAlert.percent ?? 0}%)`}
                        </WjgBadge>
                      </div>

                      <div style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.88rem', overflowWrap: 'anywhere' }}>
                        👤 {p.clienteNombre}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflowWrap: 'anywhere' }}>
                        {p.descripcion}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>
                          📅 {p.fecha}
                          {p.fechaUltimoPago && p.fechaUltimoPago !== p.fecha ? (
                            <span style={{ color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}> · 💳 Cobrado: {p.fechaUltimoPago}</span>
                          ) : null}{' '}
                          · {p.responsable}
                        </span>
                        <div className="tabular-nums" style={{ fontWeight: 800 }}>
                          <span style={{ color: 'var(--text-main)' }}>${p.total.toLocaleString('es-CO')}</span>
                          <span style={{ color: 'var(--wjg-tone-success-text)', marginLeft: '6px' }}>Ab: ${p.abono.toLocaleString('es-CO')}</span>
                          {p.saldo > 0 && <span style={{ color: 'var(--wjg-tone-warning-text)', marginLeft: '6px' }}>Deb: ${p.saldo.toLocaleString('es-CO')}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Modal Unificado de Conciliación de Cartera */}
          {auditModalItem && (
            <ModalRegistrarPago
              isOpen={Boolean(auditModalItem)}
              onClose={() => setAuditModalItem(null)}
              entityKey={`audit-${auditModalItem.tipo}-${auditModalItem.id}`}
              contextoEntidad={
                auditModalItem.tipo === 'POS'
                  ? {
                      tipo: 'pos',
                      pos_venta_id: auditModalItem.sourcePos?.id || auditModalItem.id,
                      numero_doc: auditModalItem.codigo,
                    }
                  : auditModalItem.tipo === 'COTIZACION'
                  ? {
                      tipo: 'cotizacion',
                      cotizacion_id: auditModalItem.sourceCot?.id || auditModalItem.id,
                      numero_doc: auditModalItem.codigo,
                    }
                  : {
                      tipo: 'cuenta',
                      cuenta_cobro_id: auditModalItem.id,
                      numero_doc: auditModalItem.codigo,
                    }
              }
              titulo={`Conciliar Saldo • ${auditModalItem.codigo}`}
              subtitulo={`${auditModalItem.cliente} — Total: $${auditModalItem.total.toLocaleString('es-CO')}`}
              referenciaDoc={auditModalItem.codigo}
              clienteNombre={auditModalItem.cliente}
              clienteTelefono={auditModalItem.telefono}
              montoTotal={auditModalItem.total}
              pagoActual={{
                estado_pago: (auditModalItem.sourcePos?.estado_pago || auditModalItem.sourceCot?.estado_pago) as any,
                abono: auditModalItem.abono,
                saldo_pendiente: auditModalItem.saldo,
                metodo_pago: auditModalItem.sourcePos?.metodo_pago || auditModalItem.sourceCot?.metodo_pago || 'Bre-B',
                referencia_pago: auditModalItem.sourcePos?.referencia_pago || auditModalItem.sourceCot?.referencia_pago,
                comprobante_url: auditModalItem.sourcePos?.comprobante_url || auditModalItem.sourceCot?.comprobante_url,
                comprobante_pago: auditModalItem.sourcePos?.comprobante_url || auditModalItem.sourceCot?.comprobante_url,
                fecha_prometida_pago: auditModalItem.sourcePos?.fecha_prometida_pago || auditModalItem.fechaPrometida,
              }}
              esAprobacionCotizacion={false}
              mostrarFechaPrometida={auditModalItem.tipo === 'POS'}
              canManagePayments={canManagePayments}
              canReversePayments={canReversePayments}
              onConfirmarPago={async (datos) => {
                if (auditModalItem.tipo === 'POS' && auditModalItem.sourcePos && onActualizarVenta) {
                  await onActualizarVenta(
                    {
                      ...auditModalItem.sourcePos,
                      abono: datos.abono,
                      saldo_pendiente: datos.saldo_pendiente,
                      estado_pago: datos.estado_pago as any,
                      es_fiado: datos.estado_pago === 'Fiado / Crédito' && datos.saldo_pendiente > 0,
                      fecha_prometida_pago:
                        datos.saldo_pendiente > 0
                          ? datos.fecha_prometida_pago || auditModalItem.sourcePos.fecha_prometida_pago
                          : undefined,
                      metodo_pago: datos.metodo_pago,
                      referencia_pago: datos.referencia_pago,
                      comprobante_url: datos.comprobante_url || undefined,
                    },
                    { origen: 'abono' }
                  );
                  toast.success(`Conciliación guardada en ${auditModalItem.codigo}.`);
                  setAuditModalItem(null);
                  await refreshAccountingData();
                  return;
                }
                if (auditModalItem.tipo === 'COTIZACION' && auditModalItem.sourceCot && onActualizarPagoCotizacion) {
                  await onActualizarPagoCotizacion(auditModalItem.sourceCot.id, datos);
                  toast.success(`Pago actualizado en cotización ${auditModalItem.codigo}.`);
                  setAuditModalItem(null);
                  await refreshAccountingData();
                  return;
                }
                toast.info('Abre Cuentas de Cobro para conciliar cuentas manuales.');
              }}
            />
          )}
        </>
      )}
    </div>
  );
};
