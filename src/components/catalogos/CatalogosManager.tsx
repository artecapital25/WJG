import React, { useState, useEffect, useMemo } from 'react';
import { WjgBadge, WjgButton, WjgConfirmModal, WjgNumberInput, WjgProgressBar, WjgSearchInput, WjgSelect, WjgStatCard, WjgSwitch, WjgTextArea, WjgTextInput, getAlertSurfaceClassName, resolveStockAlert, toast } from '../ui';
import { LegalDocumentsModal, LegalDocTab } from '../../features/legal';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { 
  Settings, 
  Layers, 
  Wrench, 
  Package, 
  Users, 
  Briefcase, 
  CreditCard, 
  Save, 
  Plus, 
  Trash2, 
  Edit3,
  ExternalLink,
  Database,
  Truck,
  X,
  Cloud,
  CheckCircle2,
  Sparkles,
  Camera,
  Zap,
  ClipboardList,
  AlertTriangle,
  Scale,
  FileText,
  Crown,
  MessageCircle
} from 'lucide-react';
import { 
  Resina, 
  Filamento, 
  Insumo, 
  Maquina, 
  Personal, 
  Cliente, 
  Proveedor,
  ConfiguracionTaller,
  TarifaTamano,
  TarifarioCategoria,
  RepuestoMaquina,
  Cotizacion,
  OrdenTrabajo,
  VentaExpress
} from '../../types';
import { TARIFARIO_CATEGORIAS_INICIALES } from '../../data/initialData';
import { TarifarioManagerView } from '../../features/tarifario';
import { StorageService } from '../../services/storageService';
import { CloudSyncService, ensureValidUuid } from '../../services/cloudSyncService';
import { ImageUploadField } from '../common/ImageUploadField';
import {
  CatalogoClientesStats,
  FiltroTipoCliente,
  obtenerHistorialCliente,
  coincideBusquedaCliente,
  buscarCoincidenciasCliente,
  enriquecerClienteExistente,
  normalizarNitCc,
  normalizarCorreo
} from '../../utils/customerClassification';

export type CatalogCategory = 'materiales' | 'directorio' | 'ajustes';
export type SubTab = 'resinas' | 'filamentos' | 'insumos' | 'maquinaria' | 'personal' | 'clientes' | 'proveedores' | 'configuracion' | 'tarifas';

interface CatalogosManagerProps {
  initialCategory?: CatalogCategory;
  initialSubTab?: SubTab;
  resinas: Resina[];
  filamentos?: Filamento[];
  insumos: Insumo[];
  maquinas: Maquina[];
  personal: Personal[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  config: ConfiguracionTaller;
  tarifasTamanos?: TarifaTamano[];
  tarifarioCategorias?: TarifarioCategoria[];
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  onUpsertCliente?: (c: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente | void;
  onUpdateResinas: (r: Resina[]) => void;
  onDeleteResina?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateFilamentos?: (f: Filamento[]) => void;
  onDeleteFilamento?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateInsumos: (i: Insumo[]) => void;
  onDeleteInsumo?: (id: string, nombre?: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateMaquinas: (m: Maquina[]) => void;
  onUpdatePersonal: (p: Personal[]) => void;
  onUpdateClientes: (c: Cliente[]) => void;
  onUpdateProveedores: (pr: Proveedor[]) => void;
  onUpdateConfig: (cfg: ConfiguracionTaller) => void;
  onUpdateTarifasTamanos?: (t: TarifaTamano[]) => void;
  onSaveTarifaTamano?: (tarifa: TarifaTamano, isEdit: boolean) => void;
  onDeleteTarifaTamano?: (tarifaId: string) => void;
  onSaveTarifarioCategoria?: (categoria: TarifarioCategoria, isEdit: boolean) => void;
  onDeleteTarifarioCategoria?: (categoriaId: string) => void;
  onOpenBackup?: () => void;
  onRefreshCatalogos?: () => Promise<void>;
  onNavigateToPersonal?: () => void;
}

export const CatalogosManager: React.FC<CatalogosManagerProps> = ({
  initialCategory,
  initialSubTab,
  resinas,
  filamentos = [],
  insumos,
  maquinas,
  personal,
  clientes,
  proveedores,
  config,
  tarifasTamanos = [],
  tarifarioCategorias = TARIFARIO_CATEGORIAS_INICIALES,
  cotizaciones = [],
  ventasExpress = [],
  ordenes = [],
  onUpsertCliente,
  onUpdateResinas,
  onDeleteResina,
  onUpdateFilamentos,
  onDeleteFilamento,
  onUpdateInsumos,
  onDeleteInsumo,
  onUpdateMaquinas,
  onUpdatePersonal,
  onUpdateClientes,
  onUpdateProveedores,
  onUpdateConfig,
  onUpdateTarifasTamanos,
  onSaveTarifaTamano,
  onDeleteTarifaTamano,
  onSaveTarifarioCategoria,
  onDeleteTarifarioCategoria,
  onOpenBackup,
  onRefreshCatalogos,
  onNavigateToPersonal
}) => {
  const determineDefaultSubTab = (cat?: CatalogCategory, explicitSub?: SubTab): SubTab => {
    if (explicitSub) return explicitSub;
    if (cat === 'materiales') return 'filamentos';
    if (cat === 'directorio') return 'clientes';
    return 'maquinaria';
  };

  const determineCategoryFromSubTab = (sub: SubTab): CatalogCategory => {
    if (sub === 'filamentos' || sub === 'resinas' || sub === 'insumos') return 'materiales';
    if (sub === 'clientes' || sub === 'proveedores' || sub === 'personal') return 'directorio';
    return 'ajustes';
  };

  const [activeCategory, setActiveCategory] = useState<CatalogCategory>(
    initialCategory || (initialSubTab ? determineCategoryFromSubTab(initialSubTab) : 'materiales')
  );

  const [subTab, setSubTab] = useState<SubTab>(
    determineDefaultSubTab(initialCategory, initialSubTab)
  );

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
      setSubTab(determineDefaultSubTab(initialCategory, initialSubTab));
    } else if (initialSubTab) {
      setActiveCategory(determineCategoryFromSubTab(initialSubTab));
      setSubTab(initialSubTab);
    }
  }, [initialCategory, initialSubTab]);

  // Listas ordenadas alfabéticamente A-Z de forma universal
  const sortedResinas = useMemo(() => {
    return [...resinas].sort((a, b) => `${a.tipo} ${a.color}`.localeCompare(`${b.tipo} ${b.color}`));
  }, [resinas]);

  const sortedFilamentos = useMemo(() => {
    return [...filamentos].sort((a, b) => `${a.marca} ${a.tipo} ${a.color}`.localeCompare(`${b.marca} ${b.tipo} ${b.color}`));
  }, [filamentos]);

  const sortedInsumos = useMemo(() => {
    return [...insumos].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [insumos]);

  const sortedMaquinas = useMemo(() => {
    return [...maquinas].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [maquinas]);

  const sortedClientes = useMemo(() => {
    return [...clientes].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [clientes]);

  const sortedProveedores = useMemo(() => {
    return [...proveedores].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [proveedores]);

  const sortedPersonal = useMemo(() => {
    return [...personal].sort((a, b) => a.rol.localeCompare(b.rol));
  }, [personal]);

  const [searchQuery, setSearchQuery] = useState('');
  const [filtroSegmentoCliente, setFiltroSegmentoCliente] = useState<FiltroTipoCliente>('todos');

  const crmClientesMeta = useMemo(() => {
    const cotsList = cotizaciones.length > 0 ? cotizaciones : StorageService.getCotizaciones();
    const ventasList = ventasExpress.length > 0 ? ventasExpress : StorageService.getVentasExpress();
    const ordenesList = ordenes.length > 0 ? ordenes : StorageService.getOrdenes();
    const stats = new CatalogoClientesStats(cotsList, ventasList);

    let vipCount = 0;
    let recurrentesCount = 0;
    let sumaGastado = 0;

    const rows = sortedClientes.map(c => {
      const hist = obtenerHistorialCliente(c, cotsList, ventasList, ordenesList);
      const totalPedidos = Math.max(stats.getTransaccionesCount(c), hist.cotizaciones.length + hist.ventas.length);
      const esVip = stats.esClienteVIP(c) || totalPedidos > 3;
      const esRecurrente = !esVip && (stats.esClienteRecurrente(c) || totalPedidos >= 2);
      if (esVip) vipCount++;
      else if (esRecurrente) recurrentesCount++;
      sumaGastado += hist.resumen.totalOperado;
      return { cliente: c, hist, esVip, esRecurrente, totalPedidos };
    });

    const ltvPromedio = clientes.length > 0 ? Math.round(sumaGastado / clientes.length) : 0;
    return { rows, vipCount, recurrentesCount, ltvPromedio };
  }, [sortedClientes, clientes.length, cotizaciones, ventasExpress, ordenes]);

  // Modales de Edición / Creación
  const [modalType, setModalType] = useState<string | null>(null);
  const [itemEnEdicion, setItemEnEdicion] = useState<any>(null);
  const [clienteHistorialModal, setClienteHistorialModal] = useState<Cliente | null>(null);
  const [zoomModalImg, setZoomModalImg] = useState<{ url: string; title: string } | null>(null);
  const [nuevoRepuesto, setNuevoRepuesto] = useState({ nombre: '', costo_compra: '', vida_util_horas: '' });
  const [unidadPotencia, setUnidadPotencia] = useState<'W' | 'kW'>('W');

  // Estados de Configuración
  const [tarifaKwh, setTarifaKwh] = useState(config.tarifa_kwh);
  const [margenMerma, setMargenMerma] = useState(config.margen_merma_resina);
  const [margenMermaFdm, setMargenMermaFdm] = useState(config.margen_merma_fdm ?? 1.15);
  const [tasaFalloSlaPct, setTasaFalloSlaPct] = useState(config.tasa_fallo_sla_pct ?? 8);
  const [tasaFalloFdmPct, setTasaFalloFdmPct] = useState(config.tasa_fallo_fdm_pct ?? 5);
  const [gastosFijosMensuales, setGastosFijosMensuales] = useState(config.gastos_fijos_mensuales ?? 0);
  const [horasFacturablesMes, setHorasFacturablesMes] = useState(config.horas_facturables_mes ?? 160);
  const [consumiblesSlaPorImpresion, setConsumiblesSlaPorImpresion] = useState(config.consumibles_sla_por_impresion ?? 0);
  const [precioMinimoTrabajo, setPrecioMinimoTrabajo] = useState(config.precio_minimo_trabajo ?? 15000);
  const [comisionPasarelaDefaultPct, setComisionPasarelaDefaultPct] = useState(config.comision_pasarela_default_pct ?? 0);
  const [modoMargenDefault, setModoMargenDefault] = useState<'margen_bruto' | 'markup'>(config.modo_margen_default || 'margen_bruto');
  const [pisoMargenAlertaPct, setPisoMargenAlertaPct] = useState(config.piso_margen_alerta_pct ?? 20);
  const [nequi, setNequi] = useState(config.nequi);
  const [breB, setBreB] = useState(config.bre_b || '0090778625');
  const [instagram, setInstagram] = useState(config.instagram);
  const [telefonoContacto, setTelefonoContacto] = useState(config.telefono_contacto || '3202796115');
  const [correoTaller, setCorreoTaller] = useState(config.correo || 'wjgeeks3d@gmail.com');
  const [titularCuenta, setTitularCuenta] = useState(config.titular_cuenta || 'WJGEEKS 3D PRO');
  const [razonSocial, setRazonSocial] = useState(config.razon_social || config.titular_cuenta || 'WJGEEKS 3D PRO');
  const [nitCc, setNitCc] = useState(config.nit_cc || '');
  const [regimenTributario, setRegimenTributario] = useState(config.regimen_tributario || 'Régimen Simple / No Responsable de IVA');
  const [ciudadLegal, setCiudadLegal] = useState(config.ciudad || 'Bogotá D.C., Colombia');
  const [direccionNotif, setDireccionNotif] = useState(config.direccion_notificaciones || '');
  const [correoHabeasData, setCorreoHabeasData] = useState(config.correo_habeas_data || config.correo || 'wjgeeks3d@gmail.com');
  const [sitioWebLegal, setSitioWebLegal] = useState(config.sitio_web || '');
  const [diasGarantiaFabrica, setDiasGarantiaFabrica] = useState(config.dias_garantia_fabrica ?? 15);
  const [diasValidezCotizacion, setDiasValidezCotizacion] = useState(config.dias_validez_cotizacion ?? 15);
  const [notasLegalesAdicionales, setNotasLegalesAdicionales] = useState(config.notas_legales_adicionales || '');
  const [posDescuentoStockDefault, setPosDescuentoStockDefault] = useState<'inmediato' | 'parcial_al_liquidar' | 'ninguno'>(
    config.pos_descuento_stock_default || 'inmediato'
  );
  const [posBloquearSinDescuento, setPosBloquearSinDescuento] = useState(Boolean(config.pos_bloquear_sin_descuento));
  const [otReglaAnticipo50, setOtReglaAnticipo50] = useState<'flexible' | 'estricto'>(
    config.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible'
  );
  const [legalPreviewModal, setLegalPreviewModal] = useState<LegalDocTab | null>(null);

  useEffect(() => {
    setTelefonoContacto(config.telefono_contacto || '3202796115');
    setCorreoTaller(config.correo || 'wjgeeks3d@gmail.com');
    setTitularCuenta(config.titular_cuenta || 'WJGEEKS 3D PRO');
    setRazonSocial(config.razon_social || config.titular_cuenta || 'WJGEEKS 3D PRO');
    setNitCc(config.nit_cc || '');
    setRegimenTributario(config.regimen_tributario || 'Régimen Simple / No Responsable de IVA');
    setCiudadLegal(config.ciudad || 'Bogotá D.C., Colombia');
    setDireccionNotif(config.direccion_notificaciones || '');
    setCorreoHabeasData(config.correo_habeas_data || config.correo || 'wjgeeks3d@gmail.com');
    setSitioWebLegal(config.sitio_web || '');
    setDiasGarantiaFabrica(config.dias_garantia_fabrica ?? 15);
    setDiasValidezCotizacion(config.dias_validez_cotizacion ?? 15);
    setNotasLegalesAdicionales(config.notas_legales_adicionales || '');
    setPosDescuentoStockDefault(config.pos_descuento_stock_default || 'inmediato');
    setPosBloquearSinDescuento(Boolean(config.pos_bloquear_sin_descuento));
    setOtReglaAnticipo50(config.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible');
  }, [config]);

  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [isCloudLoading, setIsCloudLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmText?: string;
    variant?: 'danger' | 'warning' | 'primary';
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  const handleTestCloud = async () => {
    setIsCloudLoading(true);
    const res = await CloudSyncService.checkConnection();
    setCloudStatus(res.message);
    setIsCloudLoading(false);
  };

  const handleSeedCloud = () => {
    setConfirmAction({
      title: 'Subir Datos Maestros a Supabase',
      message: '¿Deseas subir todos los datos maestros del Excel (resinas, insumos, clientes, maquinaria) a tu base de datos Supabase en la nube?',
      confirmText: 'Subir a la Nube',
      variant: 'warning',
      onConfirm: async () => {
        setIsCloudLoading(true);
        const res = await CloudSyncService.seedInitialData();
        setCloudStatus(res.message);
        setIsCloudLoading(false);
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS RESINAS
  // -----------------------------------------------------------------
  const handleOpenModalResina = (res?: Resina) => {
    if (res) {
      setItemEnEdicion({ ...res, isEdit: true, imagen_url: res.imagen_url || '' });
    } else {
      setItemEnEdicion({
        id: ensureValidUuid(),
        tipo: 'Resina Standar',
        marca: 'Anycubic',
        color: 'Negro',
        volumen_l: 1.0,
        densidad_g_cm3: 1.13,
        peso_g: 1130,
        precio_compra: 89000,
        velocidad_impresion_mm_h: 20.0,
        imagen_url: '',
        isEdit: false
      });
    }
    setModalType('resina');
  };

  const handleSaveResina = (e: React.FormEvent) => {
    e.preventDefault();
    const peso = itemEnEdicion.peso_g || (itemEnEdicion.densidad_g_cm3 * (itemEnEdicion.volumen_l * 1000));
    const costo_gramo = peso > 0 ? (itemEnEdicion.precio_compra / peso) : 0;
    const resumen = `${itemEnEdicion.tipo} Color ${itemEnEdicion.color}`;

    const resinaGuardada: Resina = {
      id: itemEnEdicion.id,
      tipo: itemEnEdicion.tipo,
      marca: itemEnEdicion.marca,
      color: itemEnEdicion.color,
      volumen_l: Number(itemEnEdicion.volumen_l),
      densidad_g_cm3: Number(itemEnEdicion.densidad_g_cm3),
      peso_g: Number(peso),
      precio_compra: Number(itemEnEdicion.precio_compra),
      costo_gramo: Number(costo_gramo.toFixed(4)),
      velocidad_impresion_mm_h: Number(itemEnEdicion.velocidad_impresion_mm_h),
      resumen,
      imagen_url: itemEnEdicion.imagen_url || ''
    };

    let updated: Resina[];
    if (itemEnEdicion.isEdit) {
      updated = resinas.map(r => r.id === resinaGuardada.id ? resinaGuardada : r);
    } else {
      updated = [resinaGuardada, ...resinas];
    }

    onUpdateResinas(updated);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteResina = (id: string) => {
    const resinaABorrar = resinas.find(r => r.id === id);
    if (!resinaABorrar) return;

    setConfirmAction({
      title: 'Eliminar Resina',
      message: `¿Eliminar definitivamente la resina "${resinaABorrar.tipo} (${resinaABorrar.color})"?\n\nEsta acción borrará el registro de Supabase y del inventario local de forma permanente.`,
      confirmText: 'Eliminar Resina',
      variant: 'danger',
      onConfirm: async () => {
        if (onDeleteResina) {
          const res = await onDeleteResina(id, resinaABorrar.tipo);
          if (res.success) {
            toast.success(`Resina "${resinaABorrar.tipo}" eliminada del catálogo`);
          } else {
            toast.error(res.error || 'No se pudo eliminar la resina en Supabase; se restauró el registro.');
          }
          return;
        }
        const updated = resinas.filter(r => r.id !== id);
        onUpdateResinas(updated);
        StorageService.saveResinas(updated);
        const ok = await CloudSyncService.deleteResina(id);
        if (ok) {
          toast.success(`Resina "${resinaABorrar.tipo}" eliminada del catálogo`);
        } else {
          toast.error('No se pudo eliminar la resina en Supabase.');
        }
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS FILAMENTOS
  // -----------------------------------------------------------------
  const handleOpenModalFilamento = (fil?: Filamento) => {
    if (fil) {
      setItemEnEdicion({ ...fil, isEdit: true, imagen_url: fil.imagen_url || '' });
    } else {
      setItemEnEdicion({
        id: ensureValidUuid(),
        marca: 'eSun',
        tipo: 'PLA+',
        color: 'Negro',
        peso_bobina_g: 1000,
        precio_compra: 85000,
        costo_gramo: 85,
        stock_actual_g: 1000,
        temperatura_nozzle: 215,
        temperatura_bed: 60,
        densidad_g_cm3: 1.24,
        enlace_compra: '',
        imagen_url: '',
        activo: true,
        isEdit: false
      });
    }
    setModalType('filamento');
  };

  const handleSaveFilamento = (e: React.FormEvent) => {
    e.preventDefault();
    const peso = Number(itemEnEdicion.peso_bobina_g) || 1000;
    const precio = Number(itemEnEdicion.precio_compra) || 85000;
    const costo_gramo = peso > 0 ? Number((precio / peso).toFixed(2)) : 85;

    const filamentoGuardado: Filamento = {
      id: itemEnEdicion.id || ensureValidUuid(),
      marca: itemEnEdicion.marca || 'Genérico',
      tipo: itemEnEdicion.tipo || 'PLA',
      color: itemEnEdicion.color || 'Negro',
      peso_bobina_g: peso,
      precio_compra: precio,
      costo_gramo: costo_gramo,
      stock_actual_g: Number(itemEnEdicion.stock_actual_g) || peso,
      temperatura_nozzle: Number(itemEnEdicion.temperatura_nozzle) || 215,
      temperatura_bed: Number(itemEnEdicion.temperatura_bed) || 60,
      densidad_g_cm3: Number(itemEnEdicion.densidad_g_cm3) || 1.24,
      enlace_compra: itemEnEdicion.enlace_compra || '',
      imagen_url: itemEnEdicion.imagen_url || '',
      activo: itemEnEdicion.activo !== false
    };

    let updated: Filamento[];
    if (itemEnEdicion.isEdit) {
      updated = filamentos.map(f => f.id === filamentoGuardado.id ? filamentoGuardado : f);
    } else {
      updated = [filamentoGuardado, ...filamentos];
    }

    if (onUpdateFilamentos) {
      onUpdateFilamentos(updated);
    } else {
      StorageService.saveFilamentos(updated);
      CloudSyncService.saveFilamento(filamentoGuardado);
    }
    toast.success(`Filamento "${filamentoGuardado.marca} ${filamentoGuardado.tipo} (${filamentoGuardado.color})" guardado`);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteFilamento = (id: string) => {
    const fil = filamentos.find(f => f.id === id);
    if (!fil) return;
    setConfirmAction({
      title: 'Eliminar Filamento',
      message: `¿Eliminar definitivamente el filamento "${fil.marca} ${fil.tipo} (${fil.color})"?\n\nEsta acción borrará el registro de Supabase y del taller de forma permanente.`,
      confirmText: 'Eliminar Filamento',
      variant: 'danger',
      onConfirm: async () => {
        if (onDeleteFilamento) {
          const res = await onDeleteFilamento(id, fil.tipo);
          if (res.success) {
            toast.success('Filamento eliminado del taller');
          } else {
            toast.error(res.error || 'No se pudo eliminar el filamento en Supabase; se restauró el registro.');
          }
          return;
        }
        const updated = filamentos.filter(f => f.id !== id);
        StorageService.saveFilamentos(updated);
        const ok = await CloudSyncService.deleteFilamento(id);
        if (ok) {
          toast.success('Filamento eliminado del taller');
        } else {
          toast.error('No se pudo eliminar el filamento en Supabase.');
        }
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS INSUMOS
  // -----------------------------------------------------------------
  const handleOpenModalInsumo = (ins?: Insumo) => {
    if (ins) {
      setItemEnEdicion({ 
        ...ins, 
        isEdit: true, 
        imagen_url: ins.imagen_url || '',
        stock_actual: ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion,
        permite_fraccion: ins.permite_fraccion ?? ((ins.nombre || '').toLowerCase().includes('cinta') || (ins.nombre || '').toLowerCase().includes('velcro'))
      });
    } else {
      setItemEnEdicion({
        id: ensureValidUuid(),
        codigo: insumos.length + 1,
        nombre: '',
        marca: 'Genérico',
        categoria: 'Ferretería',
        presentacion: 1,
        stock_actual: 1,
        permite_fraccion: true,
        costo_total: 12000,
        enlace_compra: '',
        imagen_url: '',
        isEdit: false
      });
    }
    setModalType('insumo');
  };

  const handleSaveInsumo = (e: React.FormEvent) => {
    e.preventDefault();
    const presentacionNum = Number(itemEnEdicion.presentacion) || 1;
    const costoTotalNum = Number(itemEnEdicion.costo_total) || 0;
    const costo_unitario = presentacionNum > 0 
      ? (costoTotalNum / presentacionNum) 
      : costoTotalNum;

    const insumoGuardado: Insumo = {
      id: itemEnEdicion.id,
      codigo: itemEnEdicion.codigo || insumos.length + 1,
      nombre: itemEnEdicion.nombre,
      marca: itemEnEdicion.marca,
      categoria: itemEnEdicion.categoria,
      presentacion: Number(presentacionNum.toFixed(2)),
      stock_actual: itemEnEdicion.stock_actual !== undefined ? Number(Number(itemEnEdicion.stock_actual).toFixed(2)) : Number(presentacionNum.toFixed(2)),
      permite_fraccion: Boolean(itemEnEdicion.permite_fraccion),
      costo_total: costoTotalNum,
      costo_unitario: Number(costo_unitario.toFixed(2)),
      enlace_compra: itemEnEdicion.enlace_compra,
      imagen_url: itemEnEdicion.imagen_url || ''
    };

    let updated: Insumo[];
    if (itemEnEdicion.isEdit) {
      updated = insumos.map(i => i.id === insumoGuardado.id ? insumoGuardado : i);
    } else {
      updated = [insumoGuardado, ...insumos];
    }

    onUpdateInsumos(updated);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteInsumo = (id: string) => {
    const insumoABorrar = insumos.find(i => i.id === id);
    if (!insumoABorrar) return;

    setConfirmAction({
      title: 'Eliminar Insumo',
      message: `¿Eliminar definitivamente el insumo "${insumoABorrar.nombre}"?\n\nEsta acción borrará el registro de Supabase y del taller de forma permanente.`,
      confirmText: 'Eliminar Insumo',
      variant: 'danger',
      onConfirm: async () => {
        if (onDeleteInsumo) {
          const res = await onDeleteInsumo(id, insumoABorrar.nombre);
          if (res.success) {
            toast.success(`Insumo "${insumoABorrar.nombre}" eliminado`);
          } else {
            toast.error(res.error || 'No se pudo eliminar el insumo en Supabase; se restauró el registro.');
          }
          return;
        }
        const updated = insumos.filter(i => i.id !== id);
        onUpdateInsumos(updated);
        StorageService.saveInsumos(updated);
        const ok = await CloudSyncService.deleteInsumo(id);
        if (ok) {
          toast.success(`Insumo "${insumoABorrar.nombre}" eliminado`);
        } else {
          toast.error('No se pudo eliminar el insumo en Supabase.');
        }
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS MAQUINARIA
  // -----------------------------------------------------------------
  const handleOpenModalMaquina = (maq?: Maquina) => {
    if (maq) {
      setItemEnEdicion({ 
        ...maq, 
        tecnologia: maq.tecnologia || (maq.tipo?.toLowerCase().includes('filamento') || maq.tipo?.toLowerCase().includes('fdm') ? 'FDM_FILAMENTO' : 'SLA_RESINA'),
        isEdit: true, 
        imagen_url: maq.imagen_url || '',
        repuestos: Array.isArray(maq.repuestos) ? maq.repuestos.map(r => ({ ...r })) : []
      });
    } else {
      setItemEnEdicion({
        id: ensureValidUuid(),
        nombre: 'Bambulab P1S / P2S',
        tipo: 'Impresora 3D Filamento (FDM)',
        tecnologia: 'FDM_FILAMENTO',
        consumo_kwh: 0.13,
        repuestos: [],
        estado: 'Disponible',
        imagen_url: '',
        isEdit: false
      });
    }
    setNuevoRepuesto({ nombre: '', costo_compra: '', vida_util_horas: '' });
    setModalType('maquina');
  };

  const handleAddRepuesto = (preset?: { nombre: string; costo_compra: number; vida_util_horas: number }) => {
    const nombre = preset ? preset.nombre : nuevoRepuesto.nombre.trim();
    const costo = preset ? preset.costo_compra : Number(nuevoRepuesto.costo_compra);
    const horas = preset ? preset.vida_util_horas : Number(nuevoRepuesto.vida_util_horas);

    if (!nombre) {
      toast.error('Indica el nombre del repuesto o componente');
      return;
    }
    if (!costo || costo <= 0) {
      toast.error('Indica el costo de compra del repuesto');
      return;
    }
    if (!horas || horas <= 0) {
      toast.error('Indica la vida útil estimada en horas de impresión');
      return;
    }

    const costo_hora = Number((costo / horas).toFixed(2));
    const costo_minuto = Number((costo / (horas * 60)).toFixed(4));

    const item: RepuestoMaquina = {
      id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      nombre,
      costo_compra: costo,
      vida_util_horas: horas,
      costo_hora,
      costo_minuto,
      activo: true
    };

    const currentRepuestos = Array.isArray(itemEnEdicion?.repuestos) ? itemEnEdicion.repuestos : [];
    setItemEnEdicion({
      ...itemEnEdicion,
      repuestos: [...currentRepuestos, item]
    });
    setNuevoRepuesto({ nombre: '', costo_compra: '', vida_util_horas: '' });
    toast.success(`Repuesto "${nombre}" añadido`);
  };

  const handleRemoveRepuesto = (id: string) => {
    const currentRepuestos = Array.isArray(itemEnEdicion?.repuestos) ? itemEnEdicion.repuestos : [];
    setItemEnEdicion({
      ...itemEnEdicion,
      repuestos: currentRepuestos.filter((r: RepuestoMaquina) => r.id !== id)
    });
  };

  const handleToggleRepuesto = (id: string) => {
    const currentRepuestos = Array.isArray(itemEnEdicion?.repuestos) ? itemEnEdicion.repuestos : [];
    setItemEnEdicion({
      ...itemEnEdicion,
      repuestos: currentRepuestos.map((r: RepuestoMaquina) => r.id === id ? { ...r, activo: !r.activo } : r)
    });
  };

  const handleSaveMaquina = (e: React.FormEvent) => {
    e.preventDefault();
    const consumoKwh = Number(itemEnEdicion.consumo_kwh) || 0.05;
    const tarifa = config.tarifa_kwh || 834.0;
    const costo_minuto_energia = (consumoKwh * tarifa) / 60;

    const repuestos: RepuestoMaquina[] = Array.isArray(itemEnEdicion.repuestos) ? itemEnEdicion.repuestos : [];
    const costo_minuto_repuestos = repuestos
      .filter(r => r.activo !== false)
      .reduce((sum, r) => sum + (Number(r.costo_minuto) || 0), 0);

    const costo_total_min = costo_minuto_energia + costo_minuto_repuestos;

    const maquinaGuardada: Maquina = {
      id: itemEnEdicion.id,
      nombre: itemEnEdicion.nombre,
      tipo: itemEnEdicion.tipo,
      tecnologia: itemEnEdicion.tecnologia || (itemEnEdicion.tipo?.toLowerCase().includes('filamento') || itemEnEdicion.tipo?.toLowerCase().includes('fdm') ? 'FDM_FILAMENTO' : 'SLA_RESINA'),
      consumo_kwh: consumoKwh,
      costo_minuto_energia: Number(costo_minuto_energia.toFixed(4)),
      costo_minuto_repuestos: Number(costo_minuto_repuestos.toFixed(4)),
      costo_minuto: Number(costo_total_min.toFixed(4)),
      repuestos,
      precio_compra: Number(itemEnEdicion.precio_compra) || 0,
      vida_util_horas: Number(itemEnEdicion.vida_util_horas) || 0,
      mantenimiento_mensual: Number(itemEnEdicion.mantenimiento_mensual) || 0,
      estado: itemEnEdicion.estado || 'Disponible',
      imagen_url: itemEnEdicion.imagen_url || ''
    };

    let updated: Maquina[];
    if (itemEnEdicion.isEdit) {
      updated = maquinas.map(m => m.id === maquinaGuardada.id ? maquinaGuardada : m);
    } else {
      updated = [maquinaGuardada, ...maquinas];
    }

    onUpdateMaquinas(updated);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleCalibrarPotencias = () => {
    setConfirmAction({
      title: 'Calibrar Potencias de Fábrica',
      message: '¿Deseas calibrar automáticamente todas las máquinas con sus potencias reales de fábrica (50W para Anycubic Mono 4, 60W para Mono X 6Ks, 130W para Bambulab P1S/P2S)? Esto corregirá el consumo antiguo del Excel (450W), limpiará repuestos incompatibles y sincronizará con todos los colaboradores.',
      confirmText: 'Calibrar Máquinas',
      variant: 'warning',
      onConfirm: () => {
        const tarifa = config.tarifa_kwh || 834.0;
        const updated = maquinas.map(m => {
          let nuevoConsumo = m.consumo_kwh;
          let nuevosRepuestos = Array.isArray(m.repuestos) && m.repuestos.length > 0 ? [...m.repuestos] : [];

          const nom = m.nombre.toLowerCase();
          const tipo = (m.tipo || '').toLowerCase();
          const esResina = nom.includes('mono') || nom.includes('photon') || tipo.includes('resina');
          const esFdm = nom.includes('bambu') || nom.includes('p1s') || nom.includes('p2s') || nom.includes('x1') || nom.includes('kobra') || nom.includes('ender') || tipo.includes('filamento') || tipo.includes('fdm');

          // Limpieza de repuestos incompatibles (ej. quitar boquilla FDM de impresora de resina)
          if (esResina) {
            nuevosRepuestos = nuevosRepuestos.filter(r => !/nozzle|boquilla|cama|pei|hotend/i.test(r.nombre));
          } else if (esFdm) {
            nuevosRepuestos = nuevosRepuestos.filter(r => !/fep|lcd|pantalla/i.test(r.nombre));
          }

          if (nom.includes('mono 4') || nom.includes('mono 2') || nom.includes('photon mono')) {
            nuevoConsumo = 0.05; // 50W
            const tieneFep = nuevosRepuestos.some(r => /fep/i.test(r.nombre));
            const tieneLcd = nuevosRepuestos.some(r => /lcd|pantalla/i.test(r.nombre));
            if (!tieneFep) {
              nuevosRepuestos.push({ id: `rep-${m.id}-fep`, nombre: 'Film FEP / Release Film', costo_compra: 75000, vida_util_horas: 300, costo_hora: 250, costo_minuto: 4.167, activo: true });
            }
            if (!tieneLcd) {
              nuevosRepuestos.push({ id: `rep-${m.id}-lcd`, nombre: 'Pantalla LCD 4K Monocromática', costo_compra: 180000, vida_util_horas: 2000, costo_hora: 90, costo_minuto: 1.5, activo: true });
            }
          } else if (nom.includes('6k') || nom.includes('mono x')) {
            nuevoConsumo = 0.06; // 60W
            const tieneFep = nuevosRepuestos.some(r => /fep/i.test(r.nombre));
            const tieneLcd = nuevosRepuestos.some(r => /lcd|pantalla/i.test(r.nombre));
            if (!tieneFep) {
              nuevosRepuestos.push({ id: `rep-${m.id}-fep6k`, nombre: 'Film FEP Gran Formato', costo_compra: 85000, vida_util_horas: 300, costo_hora: 283.33, costo_minuto: 4.722, activo: true });
            }
            if (!tieneLcd) {
              nuevosRepuestos.push({ id: `rep-${m.id}-lcd6k`, nombre: 'Pantalla LCD 6Ks 9.1 pulgadas', costo_compra: 220000, vida_util_horas: 2000, costo_hora: 110, costo_minuto: 1.833, activo: true });
            }
          } else if (nom.includes('bambu') || nom.includes('p1s') || nom.includes('p2s') || nom.includes('x1')) {
            nuevoConsumo = 0.13; // 130W
            const tieneNozzle = nuevosRepuestos.some(r => /nozzle|boquilla|hotend/i.test(r.nombre));
            const tieneBed = nuevosRepuestos.some(r => /pei|placa|cama/i.test(r.nombre));
            if (!tieneNozzle) {
              nuevosRepuestos.push({ id: `rep-${m.id}-nozzle`, nombre: 'Hotend & Boquilla Endurecida', costo_compra: 45000, vida_util_horas: 600, costo_hora: 75, costo_minuto: 1.25, activo: true });
            }
            if (!tieneBed) {
              nuevosRepuestos.push({ id: `rep-${m.id}-bed`, nombre: 'Placa Texturada PEI & Lubricación', costo_compra: 40000, vida_util_horas: 1000, costo_hora: 40, costo_minuto: 0.667, activo: true });
            }
          } else if (nom.includes('kobra') || nom.includes('ender') || nom.includes('fdm') || nom.includes('filamento')) {
            nuevoConsumo = 0.15; // 150W
            const tieneNozzle = nuevosRepuestos.some(r => /nozzle|boquilla/i.test(r.nombre));
            if (!tieneNozzle) {
              nuevosRepuestos.push({ id: `rep-${m.id}-nozzle`, nombre: 'Boquilla Latón 0.4mm', costo_compra: 25000, vida_util_horas: 500, costo_hora: 50, costo_minuto: 0.833, activo: true });
            }
          } else if (nom.includes('wash') || nom.includes('cure') || nom.includes('curado')) {
            nuevoConsumo = 0.048; // 48W
          } else if (nom.includes('compresor') || nom.includes('paasche') || nom.includes('aerograf')) {
            nuevoConsumo = 0.15; // 150W
          } else if (nom.includes('dremel') || nom.includes('pulidora')) {
            nuevoConsumo = 0.13; // 130W
          }

          const costo_energia_min = (nuevoConsumo * tarifa) / 60;
          const costo_repuestos_min = nuevosRepuestos
            .filter(r => r.activo !== false)
            .reduce((sum, r) => sum + (Number(r.costo_minuto) || 0), 0);
          const costo_total_min = costo_energia_min + costo_repuestos_min;

          const maquinaCalibrada: Maquina = {
            ...m,
            consumo_kwh: nuevoConsumo,
            costo_minuto_energia: Number(costo_energia_min.toFixed(4)),
            costo_minuto_repuestos: Number(costo_repuestos_min.toFixed(4)),
            costo_minuto: Number(costo_total_min.toFixed(4)),
            repuestos: nuevosRepuestos
          };

          // Sincronizar con Supabase para replicación universal
          CloudSyncService.saveMaquina(maquinaCalibrada);

          return maquinaCalibrada;
        });

        onUpdateMaquinas(updated);
        toast.success('¡Maquinaria calibrada a potencias reales de fábrica con repuestos filtrados y sincronizados!');
      }
    });
  };

  const handleDeleteMaquina = (id: string) => {
    const maquinaABorrar = maquinas.find(m => m.id === id);
    if (!maquinaABorrar) return;

    setConfirmAction({
      title: 'Eliminar Máquina',
      message: `¿Eliminar definitivamente la máquina "${maquinaABorrar.nombre}"?\n\nEsta acción borrará el registro de Supabase y del taller de forma permanente.`,
      confirmText: 'Eliminar Máquina',
      variant: 'danger',
      onConfirm: () => {
        const updated = maquinas.filter(m => m.id !== id);
        onUpdateMaquinas(updated);
        StorageService.saveMaquinas(updated);
        CloudSyncService.deleteMaquina(id, maquinaABorrar.nombre);
        toast.success(`Máquina "${maquinaABorrar.nombre}" eliminada del taller`);
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS PERSONAL
  // -----------------------------------------------------------------
  const handleOpenModalPersonal = (per?: Personal) => {
    if (per) {
      setItemEnEdicion({ ...per, isEdit: true });
    } else {
      setItemEnEdicion({
        id: `per-${Date.now()}`,
        rol: '',
        costo_hora: 10000,
        isEdit: false
      });
    }
    setModalType('personal');
  };

  const handleSavePersonal = (e: React.FormEvent) => {
    e.preventDefault();
    const costo_minuto = Number(itemEnEdicion.costo_hora) / 60;

    const personalGuardado: Personal = {
      id: itemEnEdicion.id,
      nombre: itemEnEdicion.nombre || itemEnEdicion.rol,
      rol: itemEnEdicion.rol || 'ADMIN_COBRANZAS',
      area_responsabilidad: itemEnEdicion.area_responsabilidad,
      aplica_mano_obra: itemEnEdicion.aplica_mano_obra ?? true,
      costo_hora: Number(itemEnEdicion.costo_hora),
      costo_minuto: Number(costo_minuto.toFixed(2))
    };

    let updated: Personal[];
    if (itemEnEdicion.isEdit) {
      updated = personal.map(p => p.id === personalGuardado.id ? personalGuardado : p);
    } else {
      updated = [...personal, personalGuardado];
    }

    onUpdatePersonal(updated);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeletePersonal = (id: string) => {
    setConfirmAction({
      title: 'Eliminar Rol de Tarifa',
      message: '¿Eliminar este rol de tarifa del catálogo?',
      confirmText: 'Eliminar',
      variant: 'danger',
      onConfirm: () => {
        const updated = personal.filter(p => p.id !== id);
        onUpdatePersonal(updated);
        CloudSyncService.deleteTarifaPersonal(id);
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS CLIENTES
  // -----------------------------------------------------------------
  const handleOpenModalCliente = (cli?: Cliente) => {
    if (cli) {
      setItemEnEdicion({ ...cli, isEdit: true });
    } else {
      setItemEnEdicion({
        id: `cli-${Date.now()}`,
        codigo: clientes.length + 1,
        nombre: '',
        nit_cc: '',
        telefono: '',
        correo: '',
        isEdit: false
      });
    }
    setModalType('cliente');
  };

  const handleSaveCliente = (e: React.FormEvent) => {
    e.preventDefault();
    const clienteGuardado: Cliente = {
      id: itemEnEdicion.id,
      codigo: itemEnEdicion.codigo || clientes.length + 1,
      nombre: itemEnEdicion.nombre.trim(),
      nit_cc: normalizarNitCc(itemEnEdicion.nit_cc),
      telefono: (itemEnEdicion.telefono || '').trim(),
      correo: normalizarCorreo(itemEnEdicion.correo)
    };

    if (onUpsertCliente) {
      onUpsertCliente(clienteGuardado, { allowShorterName: true });
      toast.success(`Cliente "${clienteGuardado.nombre}" guardado y sincronizado.`);
      setModalType(null);
      setItemEnEdicion(null);
      requestScrollToPageTop('smooth');
      return;
    }

    const { exactMatch } = buscarCoincidenciasCliente(clienteGuardado, clientes);
    let updated: Cliente[];
    if (exactMatch) {
      const { clienteActualizado } = enriquecerClienteExistente(exactMatch, clienteGuardado, { allowShorterName: true });
      updated = clientes.map(c => c.id === exactMatch.id ? clienteActualizado : c);
      CloudSyncService.saveCliente(clienteActualizado, { allowShorterName: true });
    } else if (itemEnEdicion.isEdit) {
      updated = clientes.map(c => c.id === clienteGuardado.id ? clienteGuardado : c);
      CloudSyncService.saveCliente(clienteGuardado, { allowShorterName: true });
    } else {
      updated = [clienteGuardado, ...clientes];
      CloudSyncService.saveCliente(clienteGuardado, { allowShorterName: true });
    }

    onUpdateClientes(updated);
    toast.success(`Cliente "${clienteGuardado.nombre}" guardado.`);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteCliente = (id: string) => {
    const cotsList = cotizaciones.length > 0 ? cotizaciones : StorageService.getCotizaciones();
    const ventasList = ventasExpress.length > 0 ? ventasExpress : StorageService.getVentasExpress();
    const ordenesList = ordenes.length > 0 ? ordenes : StorageService.getOrdenes();
    const cuentas = StorageService.getCuentas();
    const cliente = clientes.find(c => c.id === id);

    const historial = cliente
      ? obtenerHistorialCliente(cliente, cotsList, ventasList, ordenesList)
      : { cotizaciones: [], ventas: [], ordenes: [], resumen: { totalRegistros: 0 } };
    const cuentasAsociadas = cuentas.filter(c => c.cliente?.id === id || c.cliente?.nombre === cliente?.nombre);
    const tieneDeudas = cuentasAsociadas.some(c => c.saldo_pendiente > 0);

    const message = tieneDeudas
      ? `⚠️ ADVERTENCIA: ${cliente?.nombre || 'Este cliente'} tiene saldo pendiente en Cuentas de Cobro.\n¿Deseas forzar su eliminación definitiva del catálogo?`
      : historial.resumen.totalRegistros > 0
        ? `El cliente "${cliente?.nombre}" tiene ${historial.cotizaciones.length} cotización(es), ${historial.ventas.length} venta(s) POS y ${historial.ordenes.length} orden(es) OT.\n¿Deseas eliminarlo definitivamente del directorio? (Sus registros históricos conservarán el nombre de respaldo)`
        : `¿Eliminar al cliente "${cliente?.nombre || 'seleccionado'}" del catálogo?`;

    setConfirmAction({
      title: tieneDeudas ? 'Eliminar Cliente con Saldo Pendiente' : 'Eliminar Cliente',
      message,
      confirmText: 'Eliminar Definitivamente',
      variant: 'danger',
      onConfirm: async () => {
        const updated = clientes.filter(c => c.id !== id);
        onUpdateClientes(updated);
        StorageService.saveClientes(updated);
        const ok = await CloudSyncService.deleteCliente(id, cliente?.nombre);
        if (ok) {
          toast.success('Cliente eliminado y desvinculado en base de datos Supabase');
        } else {
          toast.warning('Cliente eliminado localmente (verifica conexión con Supabase)');
        }
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS PROVEEDORES
  // -----------------------------------------------------------------
  const handleOpenModalProveedor = (prov?: Proveedor) => {
    if (prov) {
      setItemEnEdicion({ ...prov, isEdit: true });
    } else {
      setItemEnEdicion({
        id: `prov-${Date.now()}`,
        nombre: '',
        contacto: '',
        telefono: '',
        rubro: 'Insumos 3D',
        enlace_web: '',
        isEdit: false
      });
    }
    setModalType('proveedor');
  };

  const handleSaveProveedor = (e: React.FormEvent) => {
    e.preventDefault();
    const provGuardado: Proveedor = {
      id: itemEnEdicion.id,
      nombre: itemEnEdicion.nombre,
      contacto: itemEnEdicion.contacto || '',
      telefono: itemEnEdicion.telefono,
      rubro: itemEnEdicion.rubro,
      enlace_web: itemEnEdicion.enlace_web || ''
    };

    let updated: Proveedor[];
    if (itemEnEdicion.isEdit) {
      updated = proveedores.map(p => p.id === provGuardado.id ? provGuardado : p);
    } else {
      updated = [provGuardado, ...proveedores];
    }

    onUpdateProveedores(updated);
    setModalType(null);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleDeleteProveedor = (id: string) => {
    setConfirmAction({
      title: 'Eliminar Proveedor',
      message: '¿Eliminar este proveedor del catálogo?',
      confirmText: 'Eliminar',
      variant: 'danger',
      onConfirm: () => {
        const updated = proveedores.filter(p => p.id !== id);
        onUpdateProveedores(updated);
        CloudSyncService.deleteProveedor(id);
      }
    });
  };

  // (El módulo TarifarioManagerView encapsula el CRUD completo de categorías, tamaños 1-20cm y recetas)

  // -----------------------------------------------------------------
  // GUARDAR CONFIGURACIÓN
  // -----------------------------------------------------------------
  const handleGuardarConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: ConfiguracionTaller = {
      ...config,
      tarifa_kwh: Number(tarifaKwh),
      margen_merma_resina: Number(margenMerma),
      margen_merma_fdm: Number(margenMermaFdm) || 1.15,
      tasa_fallo_sla_pct: Math.max(0, Number(tasaFalloSlaPct) || 0),
      tasa_fallo_fdm_pct: Math.max(0, Number(tasaFalloFdmPct) || 0),
      gastos_fijos_mensuales: Math.max(0, Number(gastosFijosMensuales) || 0),
      horas_facturables_mes: Math.max(1, Number(horasFacturablesMes) || 160),
      consumibles_sla_por_impresion: Math.max(0, Number(consumiblesSlaPorImpresion) || 0),
      precio_minimo_trabajo: Math.max(0, Number(precioMinimoTrabajo) || 0),
      comision_pasarela_default_pct: Math.max(0, Number(comisionPasarelaDefaultPct) || 0),
      modo_margen_default: modoMargenDefault,
      piso_margen_alerta_pct: Math.max(0, Number(pisoMargenAlertaPct) || 20),
      nequi,
      bre_b: breB,
      instagram,
      telefono_contacto: telefonoContacto.trim() || config.telefono_contacto,
      correo: correoTaller.trim() || config.correo,
      titular_cuenta: titularCuenta.trim() || razonSocial.trim() || config.titular_cuenta,
      razon_social: razonSocial.trim() || titularCuenta.trim() || 'WJGEEKS 3D PRO',
      nit_cc: nitCc.trim(),
      regimen_tributario: regimenTributario.trim() || 'Régimen Simple / No Responsable de IVA',
      ciudad: ciudadLegal.trim() || 'Bogotá D.C., Colombia',
      direccion_notificaciones: direccionNotif.trim(),
      correo_habeas_data: correoHabeasData.trim() || correoTaller.trim() || 'wjgeeks3d@gmail.com',
      sitio_web: sitioWebLegal.trim(),
      dias_garantia_fabrica: Math.max(1, Math.round(Number(diasGarantiaFabrica) || 15)),
      dias_validez_cotizacion: Math.max(1, Math.round(Number(diasValidezCotizacion) || 15)),
      notas_legales_adicionales: notasLegalesAdicionales.trim(),
      pos_descuento_stock_default: posDescuentoStockDefault,
      pos_bloquear_sin_descuento: posBloquearSinDescuento,
      ot_regla_anticipo_50: otReglaAnticipo50
    };
    onUpdateConfig(updated);
    
    // Recalcular en cascada las tarifas de maquinaria ante el cambio de tarifa eléctrica
    const newTarifa = Number(tarifaKwh) || 834.0;
    if (maquinas && maquinas.length > 0) {
      const updatedMaquinas = maquinas.map(m => {
        const consumo = typeof m.consumo_kwh === 'number' && m.consumo_kwh > 0 ? m.consumo_kwh : 0.05;
        const costo_energia_min = (consumo * newTarifa) / 60;
        const repuestos = Array.isArray(m.repuestos) ? m.repuestos : [];
        const costo_repuestos_min = repuestos
          .filter(r => r.activo !== false)
          .reduce((sum, r) => sum + (Number(r.costo_minuto) || 0), 0);
        
        let costo_total_min = costo_energia_min + costo_repuestos_min;
        if (costo_repuestos_min === 0 && typeof m.costo_minuto === 'number' && m.costo_minuto > 0) {
          costo_total_min = m.costo_minuto;
        }

        return {
          ...m,
          costo_minuto_energia: Number(costo_energia_min.toFixed(4)),
          costo_minuto_repuestos: Number(costo_repuestos_min.toFixed(4)),
          costo_minuto: Number(costo_total_min.toFixed(4)),
          repuestos
        };
      });
      onUpdateMaquinas(updatedMaquinas);
    }

    toast.success('Configuración guardada y tarifas de maquinaria actualizadas en cascada');
    requestScrollToPageTop('smooth');
  };

  return (
    <div>
      <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 className="section-title">
            {initialCategory === 'materiales' ? (
              <>
                <Package size={22} color="var(--brand-cyan)" />
                Materiales & Bodega
              </>
            ) : initialCategory === 'directorio' ? (
              <>
                <Users size={22} color="var(--brand-cyan)" />
                Directorio Comercial
              </>
            ) : (
              <>
                <Settings size={22} color="var(--brand-cyan)" />
                Ajustes & Maquinaria de Taller
              </>
            )}
          </h2>
          <p className="section-subtitle">
            {initialCategory === 'materiales'
              ? 'Gestión de stock de filamentos FDM, resinas SLA e insumos de acabados'
              : initialCategory === 'directorio'
              ? 'Directorio unificado de clientes, proveedores y tarifas horarias de personal'
              : 'Parámetros de maquinaria, tarifario estándar por alturas y cuentas bancarias'}
          </p>
        </div>
        {onRefreshCatalogos && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              toast.info('Sincronizando catálogos con la nube...');
              await onRefreshCatalogos();
              toast.success('¡Catálogos sincronizados con la nube (Supabase)!');
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--brand-cyan)', borderColor: 'rgba(56, 189, 248, 0.4)' }}
            title="Trae las impresoras, insumos y tarifas creadas por compañeros desde Supabase"
          >
            <Cloud size={15} />
            <span>Sincronizar Catálogos Ahora</span>
          </button>
        )}
      </div>

      {/* Selector de Categorías Principales (Solo si no viene predeterminada por la navegación) */}
      {!initialCategory && (
        <div style={{
          display: 'flex',
          gap: '8px',
          overflowX: 'auto',
          padding: '6px',
          marginBottom: '14px',
          background: 'rgba(15, 23, 42, 0.65)',
          borderRadius: '12px',
          border: '1px solid var(--border-subtle)'
        }}>
          <button
            type="button"
            className={`btn btn-sm ${activeCategory === 'materiales' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              setActiveCategory('materiales');
              setSubTab('filamentos');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            <Package size={15} />
            <span>📦 Materiales ({filamentos.length + resinas.length + insumos.length})</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${activeCategory === 'directorio' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              setActiveCategory('directorio');
              setSubTab('clientes');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            <Users size={15} />
            <span>👥 Directorio ({clientes.length + proveedores.length})</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${activeCategory === 'ajustes' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              setActiveCategory('ajustes');
              setSubTab('maquinaria');
            }}
            style={{ flex: 1, minWidth: '170px', justifyContent: 'center', fontWeight: 600 }}
          >
            <Wrench size={15} />
            <span>⚙️ Maquinaria & Taller ({maquinas.length})</span>
          </button>
        </div>
      )}

      {/* Subpestañas contextuales por Categoría Especializada (Opción B) */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {activeCategory === 'materiales' && (
          <>
            <button 
              className={`btn btn-sm ${subTab === 'filamentos' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('filamentos')}
            >
              <Zap size={14} />
              <span>🧵 Filamentos FDM ({filamentos.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'resinas' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('resinas')}
            >
              <Layers size={14} />
              <span>💧 Resinas SLA ({resinas.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'insumos' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('insumos')}
            >
              <Package size={14} />
              <span>📦 Insumos & Auxiliares ({insumos.length})</span>
            </button>
          </>
        )}

        {activeCategory === 'directorio' && (
          <>
            <button 
              className={`btn btn-sm ${subTab === 'clientes' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('clientes')}
            >
              <Users size={14} />
              <span>🏢 Clientes ({clientes.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'proveedores' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('proveedores')}
            >
              <Truck size={14} />
              <span>🚚 Proveedores ({proveedores.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'personal' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('personal')}
            >
              <Briefcase size={14} />
              <span>💼 Tarifas Personal ({personal.length})</span>
            </button>
          </>
        )}

        {activeCategory === 'ajustes' && (
          <>
            <button 
              className={`btn btn-sm ${subTab === 'maquinaria' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('maquinaria')}
            >
              <Wrench size={14} />
              <span>🖨️ Maquinaria ({maquinas.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'tarifas' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('tarifas')}
            >
              <Sparkles size={14} />
              <span>📐 Tarifario Tamaños ({tarifasTamanos.length})</span>
            </button>

            <button 
              className={`btn btn-sm ${subTab === 'configuracion' ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setSubTab('configuracion')}
            >
              <CreditCard size={14} />
              <span>🏛️ Bancos & Taller</span>
            </button>
          </>
        )}
      </div>

      {/* VISTA 1: RESINAS */}
      {subTab === 'resinas' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Catálogo de Resinas 3D</h3>
            <button className="btn btn-primary btn-sm" onClick={() => handleOpenModalResina()}>
              <Plus size={14} />
              <span>Agregar Resina</span>
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedResinas.map(res => {
              const pesoActual = Number(res.peso_g) || 0;
              const stockAlert = resolveStockAlert({
                actual: pesoActual,
                tipo: 'resina',
                capacidadMaxima: 1000,
                cancelado: res.activo === false,
              });
              return (
              <div
                key={res.id}
                className={getAlertSurfaceClassName(stockAlert.tone)}
                style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      {/* Miniatura de Resina */}
                      {res.imagen_url ? (
                        <div 
                          onClick={() => setZoomModalImg({ url: res.imagen_url!, title: `${res.tipo} - ${res.color}` })}
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            flexShrink: 0,
                            cursor: 'pointer',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            background: '#050508'
                          }}
                          title="Clic para ampliar foto"
                        >
                          <img src={res.imagen_url} alt={res.tipo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ) : (
                        <div 
                          onClick={() => handleOpenModalResina(res)}
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            background: 'rgba(56, 189, 248, 0.08)',
                            border: '1px dashed rgba(56, 189, 248, 0.3)',
                            cursor: 'pointer',
                            color: 'var(--brand-cyan)'
                          }}
                          title="Agregar foto a esta resina"
                        >
                          <Camera size={18} />
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {res.tipo}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--brand-cyan)', fontWeight: 600 }}>
                          Color: {res.color}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                      <button 
                        className="btn btn-secondary btn-sm" 
                        style={{ padding: '4px 8px', minHeight: 'auto' }} 
                        onClick={() => handleOpenModalResina(res)}
                        title="Editar resina y foto"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button 
                        className="btn btn-danger btn-sm" 
                        style={{ padding: '4px 8px', minHeight: 'auto' }} 
                        onClick={() => handleDeleteResina(res.id)}
                        title="Eliminar resina"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' }}>
                      <span>Marca: {res.marca} • {res.densidad_g_cm3} g/cm³</span>
                      <WjgBadge variant={stockAlert.badgeVariant}>
                        {stockAlert.label}: {pesoActual}g
                      </WjgBadge>
                    </div>
                    <WjgProgressBar percent={stockAlert.percent ?? 0} size="sm" showPercent={false} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', fontSize: '0.85rem', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  <span style={{ color: 'var(--brand-cyan)', fontWeight: 600 }}>
                    ${res.costo_gramo.toFixed(1)} / g (${res.precio_compra.toLocaleString('es-CO')}/bote)
                  </span>
                  <span style={{ color: 'var(--text-subtle)' }}>
                    {res.velocidad_impresion_mm_h} mm/h
                  </span>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VISTA FILAMENTOS (FDM) */}
      {subTab === 'filamentos' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Catálogo de Filamentos 3D (FDM)</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                Bobinas de PLA, PETG, ABS, TPU con control de costo por gramo y stock en bodega
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <WjgSearchInput
                compact
                placeholder="Buscar filamento..."
                value={searchQuery}
                onChange={setSearchQuery}
                style={{ width: '210px' }}
              />
              <WjgButton variant="save" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalFilamento()}>
                Agregar Filamento
              </WjgButton>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedFilamentos
              .filter(f => 
                f.marca.toLowerCase().includes(searchQuery.toLowerCase()) || 
                f.tipo.toLowerCase().includes(searchQuery.toLowerCase()) || 
                f.color.toLowerCase().includes(searchQuery.toLowerCase())
              )
              .map(fil => {
                const gramosFil = Number(fil.stock_actual_g) || 0;
                const pesoBobina = fil.peso_bobina_g || 1000;
                const stockAlert = resolveStockAlert({
                  actual: gramosFil,
                  tipo: 'filamento',
                  capacidadMaxima: pesoBobina,
                  cancelado: fil.activo === false,
                });
                return (
                <div
                  key={fil.id}
                  className={getAlertSurfaceClassName(stockAlert.tone)}
                  style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ 
                            display: 'inline-block', 
                            width: '12px', 
                            height: '12px', 
                            borderRadius: '50%', 
                            background: fil.color.toLowerCase().includes('negro') ? '#1e293b' :
                              fil.color.toLowerCase().includes('blanco') ? '#f8fafc' :
                              fil.color.toLowerCase().includes('rojo') ? '#ef4444' :
                              fil.color.toLowerCase().includes('azul') ? '#3b82f6' :
                              fil.color.toLowerCase().includes('gris') ? '#94a3b8' :
                              fil.color.toLowerCase().includes('verde') ? '#22c55e' :
                              fil.color.toLowerCase().includes('amarillo') ? '#eab308' : 'var(--brand-cyan)',
                            border: '1px solid rgba(255,255,255,0.3)'
                          }} />
                          <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#f8fafc' }}>
                            {fil.marca} {fil.tipo}
                          </h4>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--brand-cyan)', fontWeight: 600, marginTop: '2px' }}>
                          Color: {fil.color}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '4px' }}>
                        {fil.enlace_compra && (
                          <a href={fil.enlace_compra} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-cyan)', padding: '3px 4px' }} title="Ver enlace">
                            <ExternalLink size={13} />
                          </a>
                        )}
                        <button 
                          className="btn btn-secondary btn-sm" 
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleOpenModalFilamento(fil)}
                          title="Editar filamento"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button 
                          className="btn btn-danger btn-sm" 
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleDeleteFilamento(fil.id)}
                          title="Eliminar filamento"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>🌡️ Nozzle: {fil.temperatura_nozzle || 215}°C • Bed: {fil.temperatura_bed || 60}°C</span>
                        <span>{fil.densidad_g_cm3 || 1.24} g/cm³</span>
                      </div>
                      
                      {/* Barra de Stock con Escala 0% -> 100% */}
                      <div style={{ marginTop: '6px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', marginBottom: '4px', gap: '6px' }}>
                          <WjgBadge variant={stockAlert.badgeVariant}>
                            {stockAlert.label}: {gramosFil}g
                          </WjgBadge>
                          <span className="tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                            {stockAlert.percent ?? 0}% de bobina ({pesoBobina}g)
                          </span>
                        </div>
                        <WjgProgressBar percent={stockAlert.percent ?? 0} size="sm" showPercent={false} />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '0.85rem', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ color: 'var(--brand-cyan)', fontWeight: 700 }}>
                      ${fil.costo_gramo.toFixed(2)} COP / gramo
                    </span>
                    <span style={{ color: 'var(--text-subtle)', fontSize: '0.75rem' }}>
                      ${fil.precio_compra.toLocaleString('es-CO')} / {fil.peso_bobina_g}g
                    </span>
                  </div>
                </div>
                );
              })}
          </div>
        </div>
      )}

      {/* VISTA 2: INSUMOS */}
      {subTab === 'insumos' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Insumos de Acabados & Taller</h3>
              <WjgButton variant="save" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalInsumo()}>
                Agregar Insumo
              </WjgButton>
            </div>
            <WjgSearchInput
              compact
              placeholder="Buscar insumo (pescadores, tornillos, imanes...)..."
              value={searchQuery}
              onChange={setSearchQuery}
              style={{ width: '250px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedInsumos
              .filter(i => i.nombre.toLowerCase().includes(searchQuery.toLowerCase()) || i.categoria.toLowerCase().includes(searchQuery.toLowerCase()))
              .map(ins => {
                const stockActual = ins.stock_actual !== undefined ? Number(ins.stock_actual) : Number(ins.presentacion) || 0;
                const stockAlert = resolveStockAlert({
                  actual: stockActual,
                  tipo: 'insumo',
                  capacidadMaxima: Math.max(Number(ins.presentacion) || 6, 6),
                  cancelado: ins.activo === false,
                });
                return (
                <div
                  key={ins.id}
                  className={getAlertSurfaceClassName(stockAlert.tone)}
                  style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.72rem', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--brand-cyan)', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                          {ins.categoria}
                        </span>
                        <WjgBadge variant={stockAlert.badgeVariant}>
                          {stockAlert.label} ({Number(stockActual.toFixed(2))} {ins.unidad_medida || 'und'})
                        </WjgBadge>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                        {ins.enlace_compra && (
                          <a href={ins.enlace_compra} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-cyan)', padding: '2px 4px' }} title="Ver enlace de compra">
                            <ExternalLink size={14} />
                          </a>
                        )}
                        <button 
                          className="btn btn-secondary btn-sm" 
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleOpenModalInsumo(ins)}
                          title="Editar insumo y foto"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button 
                          className="btn btn-danger btn-sm" 
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleDeleteInsumo(ins.id)}
                          title="Eliminar insumo"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                      {/* Miniatura de Foto del Insumo (pescador, tornillo, imán, etc.) */}
                      {ins.imagen_url ? (
                        <div
                          onClick={() => setZoomModalImg({ url: ins.imagen_url!, title: ins.nombre })}
                          style={{
                            width: '54px',
                            height: '54px',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            flexShrink: 0,
                            cursor: 'pointer',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            background: '#050508'
                          }}
                          title="Clic para ampliar foto"
                        >
                          <img src={ins.imagen_url} alt={ins.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ) : (
                        <div
                          onClick={() => handleOpenModalInsumo(ins)}
                          style={{
                            width: '54px',
                            height: '54px',
                            borderRadius: '8px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px dashed rgba(255, 255, 255, 0.18)',
                            cursor: 'pointer',
                            color: 'var(--text-muted)',
                            gap: '2px'
                          }}
                          title="Tomar o agregar foto"
                        >
                          <Camera size={16} />
                          <span style={{ fontSize: '0.62rem' }}>+ Foto</span>
                        </div>
                      )}

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#f8fafc', lineHeight: '1.25', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span>{ins.nombre}</span>
                          {(ins.permite_fraccion || (ins.nombre || '').toLowerCase().includes('cinta')) && (
                            <span style={{ fontSize: '0.65rem', background: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.35)', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                              Fraccionable / %
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Marca: {ins.marca} | Presentación: {ins.presentacion} {ins.stock_actual !== undefined ? `| Stock Bodega: ${Number(ins.stock_actual).toFixed(2)}` : ''}
                        </div>
                        <div style={{ marginTop: '6px' }}>
                          <WjgProgressBar percent={stockAlert.percent ?? 0} size="sm" showPercent={false} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '10px', fontWeight: 700, color: 'var(--accent-success)', fontSize: '0.88rem', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    ${ins.costo_unitario.toLocaleString('es-CO')} / unidad <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>(Total: ${ins.costo_total.toLocaleString('es-CO')} • 10%: ${Math.round(ins.costo_total * 0.1).toLocaleString('es-CO')})</span>
                  </div>
                </div>
                );
              })}
          </div>
        </div>
      )}

      {/* VISTA 3: MAQUINARIA */}
      {subTab === 'maquinaria' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wrench size={18} color="var(--brand-cyan)" />
                Maquinaria & Equipos de Producción
              </h3>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Tarifas por minuto calculadas según potencia real en Watts y amortización de repuestos
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button 
                type="button" 
                className="btn btn-secondary btn-sm" 
                onClick={handleCalibrarPotencias}
                title="Ajusta todas las máquinas a sus consumos reales de fabricante (50W resina, 130W Bambulab) y activa los repuestos recomendados"
                style={{ borderColor: 'rgba(56, 189, 248, 0.4)', color: 'var(--brand-cyan)' }}
              >
                <Zap size={14} />
                <span>Calibrar Potencias Reales (50W / 130W)</span>
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => handleOpenModalMaquina()}>
                <Plus size={14} />
                <span>Agregar Máquina</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedMaquinas.map(m => {
              const watts = Math.round((m.consumo_kwh || 0.05) * 1000);
              const costoEnergiaMin = m.costo_minuto_energia !== undefined ? m.costo_minuto_energia : (m.consumo_kwh * (config.tarifa_kwh || 834)) / 60;
              const repuestosActivos = Array.isArray(m.repuestos) ? m.repuestos.filter(r => r.activo !== false) : [];
              const costoRepuestosMin = repuestosActivos.reduce((s, r) => s + (Number(r.costo_minuto) || 0), 0);
              const costoTotalMin = (costoEnergiaMin + costoRepuestosMin) > 0 ? (costoEnergiaMin + costoRepuestosMin) : (m.costo_minuto || 0);
              
              const nomLower = m.nombre.toLowerCase();
              const tipoLower = (m.tipo || '').toLowerCase();
              const esResinaMaq = nomLower.includes('mono') || nomLower.includes('photon') || tipoLower.includes('resina');
              const esFdmMaq = nomLower.includes('bambu') || nomLower.includes('p1s') || nomLower.includes('p2s') || nomLower.includes('x1') || nomLower.includes('kobra') || nomLower.includes('ender') || tipoLower.includes('filamento') || tipoLower.includes('fdm');
              const esConsumoInflado = m.consumo_kwh >= 0.35 && esResinaMaq;
              const tieneIncompatibles = (
                esResinaMaq && repuestosActivos.some(r => /nozzle|boquilla|cama|pei|hotend/i.test(r.nombre))
              ) || (
                esFdmMaq && repuestosActivos.some(r => /fep|lcd|pantalla/i.test(r.nombre))
              );

              const machineAlertTone = (esConsumoInflado || tieneIncompatibles)
                ? 'danger'
                : m.estado === 'Disponible'
                  ? 'success'
                  : m.estado === 'En Uso'
                    ? 'warning'
                    : 'muted';

              return (
                <div 
                  key={m.id}
                  className={getAlertSurfaceClassName(machineAlertTone)}
                  style={{ 
                    padding: '16px', 
                    borderRadius: '12px', 
                    border: '1px solid var(--border-subtle)',
                    display: 'flex', 
                    flexDirection: 'column', 
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                  }}
                >
                  <div>
                    {/* Encabezado */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        {m.imagen_url ? (
                          <div 
                            onClick={() => setZoomModalImg({ url: m.imagen_url!, title: m.nombre })}
                            style={{
                              width: '52px',
                              height: '52px',
                              borderRadius: '8px',
                              overflow: 'hidden',
                              flexShrink: 0,
                              cursor: 'pointer',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              background: '#050508'
                            }}
                            title="Clic para ampliar foto"
                          >
                            <img src={m.imagen_url} alt={m.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>
                        ) : (
                          <div 
                            onClick={() => handleOpenModalMaquina(m)}
                            style={{
                              width: '52px',
                              height: '52px',
                              borderRadius: '8px',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              background: 'rgba(255, 255, 255, 0.03)',
                              border: '1px dashed rgba(255, 255, 255, 0.18)',
                              cursor: 'pointer',
                              color: 'var(--text-muted)',
                              gap: '2px'
                            }}
                            title="Agregar foto a la máquina"
                          >
                            <Camera size={16} />
                            <span style={{ fontSize: '0.62rem' }}>+ Foto</span>
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#fff', lineHeight: 1.25 }}>
                            {m.nombre}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                            <span style={{ fontSize: '0.72rem', color: m.estado === 'Disponible' ? 'var(--accent-success)' : m.estado === 'En Uso' ? '#fde047' : '#f87171', fontWeight: 600 }}>
                              ● {m.estado}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.05)', padding: '1px 6px', borderRadius: '4px' }}>
                              {m.tipo}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                        <button 
                          className="btn btn-secondary btn-sm" 
                          style={{ padding: '4px 8px', minHeight: 'auto' }} 
                          onClick={() => handleOpenModalMaquina(m)}
                          title="Editar máquina y repuestos"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button 
                          className="btn btn-danger btn-sm" 
                          style={{ padding: '4px 8px', minHeight: 'auto' }} 
                          onClick={() => handleDeleteMaquina(m.id)}
                          title="Eliminar máquina"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Alerta de Consumo Inflado o Repuestos Incompatibles */}
                    {(esConsumoInflado || tieneIncompatibles) && (
                      <div style={{ marginTop: '10px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '6px 10px', borderRadius: '6px', fontSize: '0.72rem', color: '#fca5a5', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span>⚠️ {tieneIncompatibles ? 'Repuestos incompatibles detectados' : `Potencia (${watts}W) inflada del Excel`}.</span>
                        <button 
                          type="button" 
                          className="btn btn-xs btn-cyan" 
                          style={{ padding: '2px 6px', fontSize: '0.65rem' }}
                          onClick={handleCalibrarPotencias}
                        >
                          Calibrar Taller
                        </button>
                      </div>
                    )}

                    {/* Bloque 1: Consumo Eléctrico Puro */}
                    <div style={{ marginTop: '12px', background: 'rgba(56, 189, 248, 0.06)', border: '1px solid rgba(56, 189, 248, 0.18)', borderRadius: '8px', padding: '8px 10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                        <span style={{ color: '#38bdf8', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Zap size={12} />
                          Energía Eléctrica
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {watts} Watts ({m.consumo_kwh} kW)
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '2px' }}>
                        <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#f8fafc' }}>
                          ${costoEnergiaMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP/min
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                          ${Math.round(costoEnergiaMin * 60).toLocaleString('es-CO')} COP/h
                        </span>
                      </div>
                    </div>

                    {/* Bloque 2: Fondo de Repuestos & Mantenimiento */}
                    <div style={{ marginTop: '8px', background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.18)', borderRadius: '8px', padding: '8px 10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                        <span style={{ color: '#f59e0b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Wrench size={12} />
                          Fondo Repuestos & Desgaste
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {repuestosActivos.length} componente(s)
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '2px' }}>
                        <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#f59e0b' }}>
                          {costoRepuestosMin > 0 ? `+$${costoRepuestosMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP/min` : '$0,00 COP/min'}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                          ${Math.round(costoRepuestosMin * 60).toLocaleString('es-CO')} COP/h
                        </span>
                      </div>
                      {repuestosActivos.length > 0 ? (
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          Piezas: {repuestosActivos.map(r => r.nombre).join(', ')}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)', fontStyle: 'italic', marginTop: '4px' }}>
                          Sin repuestos específicos (Cobro solo energía)
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bloque 3: Tarifa Total Consolidada */}
                  <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed rgba(255,255,255,0.12)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Tarifa Total Taller
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', fontWeight: 600 }}>
                        ${Math.round(costoTotalMin * 60).toLocaleString('es-CO')} COP/hora
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>
                        ${costoTotalMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--brand-cyan)', marginLeft: '3px' }}>
                        COP/min
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* GUÍA TÉCNICA VISUAL DE TARIFAS Y POTENCIAS */}
          <div style={{ marginTop: '24px', background: 'rgba(15, 23, 42, 0.65)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '12px', padding: '18px 20px', boxShadow: '0 4px 16px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <div style={{ background: 'rgba(56, 189, 248, 0.15)', color: 'var(--brand-cyan)', padding: '8px', borderRadius: '8px', display: 'flex' }}>
                <Sparkles size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.02rem', color: '#f8fafc' }}>
                  ¿Cómo se calcula la tarifa por minuto de cada máquina y por qué es importante?
                </h3>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Metodología de costos de taller: Energía eléctrica real + fondo de reposición de componentes
                </span>
              </div>
            </div>

            <div style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: '1.6' }}>
              <p style={{ margin: '0 0 10px 0' }}>
                La <strong>Tarifa por Minuto</strong> es el cobro técnico aplicado por cada minuto que una máquina está operando en un pedido. Para que el precio al cliente sea justo y el taller no pierda dinero, se divide en <strong>dos componentes transparentes</strong>:
              </p>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                <div style={{ background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '8px', borderLeft: '4px solid #38bdf8' }}>
                  <div style={{ color: '#38bdf8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Zap size={14} /> 1. Consumo Eléctrico Puro
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Calculado con la potencia real en Watts de la máquina y la tarifa del recibo (actualmente <strong>${config.tarifa_kwh || 834} COP/kWh</strong>).<br/>
                    <em>Fórmula:</em> (Watts ÷ 1000) × Tarifa kWh ÷ 60 min.<br/>
                    <em>Ejemplo:</em> 50 Watts = <strong>$0.70 COP/min</strong> ($41.70 COP/hora).
                  </div>
                </div>

                <div style={{ background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '8px', borderLeft: '4px solid #f59e0b' }}>
                  <div style={{ color: '#f59e0b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Wrench size={14} /> 2. Fondo de Repuestos & Mantenimiento
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Recupera el desgaste de piezas que deben reemplazarse periódicamente (Film FEP, pantalla LCD mono, boquillas, placas PEI).<br/>
                    <em>Fórmula:</em> (Costo del repuesto) ÷ (Horas vida útil × 60 min).<br/>
                    <em>Ejemplo:</em> FEP ($75k/300h = $4.17/min) + LCD ($180k/2000h = $1.50/min).
                  </div>
                </div>
              </div>

              <div style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '10px 14px', borderRadius: '8px', marginBottom: '14px' }}>
                <div style={{ color: '#f87171', fontWeight: 700, fontSize: '0.82rem' }}>
                  📌 ¿Por qué antes aparecía un costo alto de $6.255/min o más en la Anycubic Mono 4?
                </div>
                <div style={{ fontSize: '0.78rem', color: '#e2e8f0', marginTop: '4px' }}>
                  En el archivo Excel histórico de WJGEEKS, se le asignaba a la impresora de resina un consumo inflado de <strong>0.45 kW (450 Watts)</strong> para que la energía por sí sola cobrara <strong>$6.255 COP/min</strong> y así cubrir la pantalla sin desglosarla. Si hoy se mantenía en 450W y además se le agregaban repuestos, la tarifa saltaba al doble (~$12.00 COP/min). Con la calibración actual, la máquina queda en sus <strong>50 Watts reales</strong> ($0.70/min) y los repuestos suman ~$5.67/min, logrando la tarifa exacta (~$6.36 COP/min) con total claridad contable.
                </div>
              </div>

              {/* Tabla de Referencia Típica */}
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse', textAlign: 'left', background: 'rgba(0,0,0,0.25)', borderRadius: '8px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--brand-cyan)' }}>
                      <th style={{ padding: '8px 10px' }}>Equipo / Máquina</th>
                      <th style={{ padding: '8px 10px' }}>Potencia Real</th>
                      <th style={{ padding: '8px 10px' }}>Luz / hora</th>
                      <th style={{ padding: '8px 10px' }}>Luz / min</th>
                      <th style={{ padding: '8px 10px' }}>Repuestos Amortizados</th>
                      <th style={{ padding: '8px 10px' }}>Tarifa Total Sugerida</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>Anycubic MONO 4 (Resina 4K)</td>
                      <td style={{ padding: '8px 10px' }}>50 W (0.05 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$41.70</td>
                      <td style={{ padding: '8px 10px', color: '#38bdf8' }}>$0.70/min</td>
                      <td style={{ padding: '8px 10px', color: '#f59e0b' }}>+$5.67/min (FEP + LCD)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$6.36 COP/min</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>Anycubic Mono X 6Ks (Resina 6K)</td>
                      <td style={{ padding: '8px 10px' }}>60 W (0.06 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$50.04</td>
                      <td style={{ padding: '8px 10px', color: '#38bdf8' }}>$0.83/min</td>
                      <td style={{ padding: '8px 10px', color: '#f59e0b' }}>+$6.56/min (FEP 6K + LCD)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$7.39 COP/min</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>Bambulab P1S / P2S (Filamento FDM)</td>
                      <td style={{ padding: '8px 10px' }}>130 W (0.13 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$108.42</td>
                      <td style={{ padding: '8px 10px', color: '#38bdf8' }}>$1.81/min</td>
                      <td style={{ padding: '8px 10px', color: '#f59e0b' }}>+$1.92/min (Nozzle + Cama)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$3.72 COP/min</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>Anycubic Wash & Cure 3</td>
                      <td style={{ padding: '8px 10px' }}>48 W (0.048 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$40.03</td>
                      <td style={{ padding: '8px 10px', color: '#38bdf8' }}>$0.67/min</td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>$0 (Sin repuestos)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$0.67 COP/min</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>Compresor Paasche S220R</td>
                      <td style={{ padding: '8px 10px' }}>150 W (0.15 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$125.10</td>
                      <td style={{ padding: '8px 10px', color: '#38bdf8' }}>$2.09/min</td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>$0 (Solo energía)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$2.09 COP/min</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VISTA 4: TARIFAS DE PERSONAL (UNIFICADAS CON MÓDULO PERSONAL) */}
      {subTab === 'personal' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Tarifas de Mano de Obra por Integrante</h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Conectadas directamente con el módulo <strong>Personal</strong> de Gestión (cada colaborador activo actualiza automáticamente el Cotizador).
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {onNavigateToPersonal && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onNavigateToPersonal}
                >
                  <Users size={14} />
                  <span>Gestionar Personal y Tarifas</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleOpenModalPersonal()}
                title="Ajuste rápido de tarifa de un integrante existente"
              >
                <Edit3 size={14} />
                <span>Ajuste Rápido</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
            {sortedPersonal.map(p => (
              <div key={p.id} style={{ background: 'rgba(0,0,0,0.25)', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#fff' }}>
                      {p.nombre || p.rol}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#38bdf8', fontWeight: 700, marginTop: '2px' }}>
                      {p.rol === 'ADMIN_COBRANZAS' ? '🛡️ Administrador' : p.rol}
                    </div>
                    {p.area_responsabilidad && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        📌 {p.area_responsabilidad}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 8px', minHeight: 'auto' }}
                      onClick={() => handleOpenModalPersonal(p)}
                      title="Editar tarifa horaria"
                    >
                      <Edit3 size={13} />
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '0.84rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Hora: <strong>${p.costo_hora.toLocaleString('es-CO')} COP</strong></span>
                  <span style={{ color: 'var(--brand-cyan)', fontWeight: 700 }}>
                    ${p.costo_minuto.toFixed(2)}/min
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VISTA 5: CLIENTES */}
      {subTab === 'clientes' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>CRM & Directorio de Clientes ({clientes.length})</h3>
              <WjgButton variant="save" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalCliente()}>
                Agregar Cliente
              </WjgButton>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <WjgSelect
                compact
                value={filtroSegmentoCliente}
                onChange={v => setFiltroSegmentoCliente(v as FiltroTipoCliente)}
                options={[
                  { value: 'todos', label: 'Todos los segmentos' },
                  { value: 'vip', label: '👑 Solo VIP (> 3 pedidos)' },
                  { value: 'recurrentes', label: 'Recurrentes (2+ pedidos)' },
                  { value: 'nuevos', label: 'Nuevos (<= 1 pedido)' }
                ]}
                style={{ minWidth: '185px' }}
              />
              <WjgSearchInput
                compact
                placeholder="Buscar por nombre, tel, NIT o correo..."
                value={searchQuery}
                onChange={setSearchQuery}
                style={{ width: '250px' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '14px' }}>
            <WjgStatCard
              label="Total Clientes"
              value={clientes.length}
              accentColor="#38bdf8"
              icon={<Users size={15} />}
            />
            <WjgStatCard
              label="Clientes VIP"
              value={crmClientesMeta.vipCount}
              subtitle="> 3 pedidos confirmados"
              accentColor="#fbbf24"
              icon={<Crown size={15} />}
            />
            <WjgStatCard
              label="Recurrentes"
              value={crmClientesMeta.recurrentesCount}
              subtitle="2 a 3 pedidos"
              accentColor="#34d399"
            />
            <WjgStatCard
              label="LTV Promedio"
              value={`$${crmClientesMeta.ltvPromedio.toLocaleString('es-CO')}`}
              subtitle="Facturado por cliente"
              accentColor="#a855f7"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '12px' }}>
            {crmClientesMeta.rows
              .filter(({ cliente, esVip, esRecurrente }) => {
                if (!coincideBusquedaCliente(cliente, searchQuery)) return false;
                if (filtroSegmentoCliente === 'vip') return esVip;
                if (filtroSegmentoCliente === 'recurrentes') return esVip || esRecurrente;
                if (filtroSegmentoCliente === 'nuevos') return !esVip && !esRecurrente;
                return true;
              })
              .map(({ cliente: c, hist, esVip, esRecurrente }) => {
                const digitsTel = (c.telefono || '').replace(/\D/g, '');
                const waPhone = digitsTel.length === 10 && digitsTel.startsWith('3') ? `57${digitsTel}` : digitsTel;
                const waUrl = waPhone.length >= 10
                  ? `https://wa.me/${waPhone}?text=${encodeURIComponent(`Hola ${c.nombre}, te saludamos de WJGEEKS 3D PRO. ¿En qué proyecto podemos ayudarte hoy?`)}`
                  : null;

                return (
                  <div key={c.id} style={{ background: 'rgba(0,0,0,0.25)', padding: '12px', borderRadius: '10px', border: esVip ? '1px solid rgba(251, 191, 36, 0.35)' : '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}>
                          {c.nombre}
                        </div>
                        <div>
                          {esVip ? (
                            <WjgBadge variant="warning">👑 VIP (&gt;3 pedidos)</WjgBadge>
                          ) : esRecurrente ? (
                            <WjgBadge variant="success">Recurrente</WjgBadge>
                          ) : (
                            <WjgBadge variant="info">Nuevo</WjgBadge>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '3px 6px', minHeight: 'auto', color: '#34d399', borderColor: 'rgba(52,211,153,0.35)' }}
                            title="Escribir por WhatsApp"
                          >
                            <MessageCircle size={13} />
                          </a>
                        )}
                        <button 
                          className="btn btn-secondary btn-sm" 
                          style={{ padding: '3px 6px', minHeight: 'auto' }} 
                          onClick={() => handleOpenModalCliente(c)}
                          title="Editar cliente"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button 
                          className="btn btn-danger btn-sm" 
                          style={{ padding: '3px 6px', minHeight: 'auto' }} 
                          onClick={() => handleDeleteCliente(c.id)}
                          title="Eliminar cliente"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      📱 {c.telefono || 'Sin tel'} | 🆔 {c.nit_cc || 'Sin NIT/CC'}
                    </div>
                    {c.correo && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                        ✉️ {c.correo}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginTop: '2px' }}>
                      <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8', fontWeight: 700 }}>
                        📄 {hist.cotizaciones.length} Cot.
                      </span>
                      <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'rgba(16, 185, 129, 0.12)', color: '#34d399', fontWeight: 700 }}>
                        🛍️ {hist.ventas.length} POS
                      </span>
                      <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'rgba(168, 85, 247, 0.12)', color: '#c084fc', fontWeight: 700 }}>
                        🛠️ {hist.ordenes.length} OT
                      </span>
                      {hist.resumen.totalOperado > 0 && (
                        <span className="tabular-nums" style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'rgba(52, 211, 153, 0.14)', color: '#34d399', fontWeight: 800 }}>
                          LTV ${hist.resumen.totalOperado.toLocaleString('es-CO')}
                        </span>
                      )}
                      {hist.resumen.saldoPendiente > 0 && (
                        <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', fontWeight: 800 }}>
                          Debe ${hist.resumen.saldoPendiente.toLocaleString('es-CO')}
                        </span>
                      )}
                    </div>
                    <WjgButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setClienteHistorialModal(c)}
                      leftIcon={<ClipboardList size={13} />}
                      style={{
                        marginTop: 'auto',
                        width: '100%',
                        justifyContent: 'center',
                      }}
                    >
                      Ver Historial / Pedidos ({hist.resumen.totalRegistros})
                    </WjgButton>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* VISTA 6: PROVEEDORES */}
      {subTab === 'proveedores' && (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Directorio de Proveedores ({proveedores.length})</h3>
              <button className="btn btn-primary btn-sm" onClick={() => handleOpenModalProveedor()}>
                <Plus size={14} />
                <span>Agregar Proveedor</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedProveedores.map(p => (
              <div key={p.id} style={{ background: 'rgba(0,0,0,0.25)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem', color: '#fff' }}>
                    {p.nombre}
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button 
                      className="btn btn-secondary btn-sm" 
                      style={{ padding: '3px 6px', minHeight: 'auto' }} 
                      onClick={() => handleOpenModalProveedor(p)}
                    >
                      <Edit3 size={13} />
                    </button>
                    <button 
                      className="btn btn-danger btn-sm" 
                      style={{ padding: '3px 6px', minHeight: 'auto' }} 
                      onClick={() => handleDeleteProveedor(p.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: '0.75rem', color: 'var(--brand-cyan)', marginTop: '2px' }}>
                  Rubro: {p.rubro}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Contacto: {p.contacto || 'N/A'} | 📱 {p.telefono}
                </div>
                {p.enlace_web && (
                  <a href={p.enlace_web} target="_blank" rel="noreferrer" style={{ fontSize: '0.72rem', color: 'var(--brand-cyan)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '6px' }}>
                    <span>Visitar Tienda / Catálogo</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VISTA 7: CONFIGURACIÓN DE TALLER & BANCOS */}
      {subTab === 'configuracion' && (
        <div className="glass-card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: '14px' }}>Parámetros de Taller y Medios de Pago</h3>
          <form onSubmit={handleGuardarConfig}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tarifa de Energía Eléctrica (COP / kWh)</span>
                  <span style={{ fontSize: '0.72rem', color: '#38bdf8' }}>⚡ Actualiza toda la maquinaria</span>
                </label>
                <WjgNumberInput
                  value={tarifaKwh}
                  onChange={setTarifaKwh}
                  baseValue={0}
                  min={0}
                  title="Costo de la energía del taller (ej. $834 COP/kWh)"
                  required
                />
              </div>

              <div className="form-group">
                <WjgNumberInput
                  label="Factor de Merma / Soportes de Resina"
                  value={margenMerma}
                  onChange={setMargenMerma}
                  baseValue={1.4}
                  min={1}
                  step={0.05}
                  title="1.4 equivale al 40% de merma"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Número Nequi</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={nequi}
                  onChange={e => setNequi(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#06b6d4', fontWeight: 800 }}>
                  🔑 Llave Bre-B Oficial (Identificador Único Interoperable)
                </label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={breB}
                  onChange={e => setBreB(e.target.value)}
                  placeholder="0090778625"
                  style={{ borderColor: 'rgba(6, 182, 212, 0.4)', fontWeight: 700 }}
                />
                <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                  Sistema nacional de pagos inmediatos interoperable. Reemplaza transferencias tradicionales.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Instagram Oficial</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={instagram}
                  onChange={e => setInstagram(e.target.value)}
                />
              </div>
            </div>

            {/* Parámetros Avanzados Cotizador 2.0 */}
            <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <h4 style={{ fontSize: '0.92rem', color: '#38bdf8', marginBottom: '12px', fontWeight: 700 }}>
                Parámetros Cotizador 2.0 (Merma, Riesgo, Overhead y Margen Default)
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                <div className="form-group">
                  <WjgNumberInput
                    label="Factor Merma Filamento FDM (ej: 1.15 = +15%)"
                    value={margenMermaFdm}
                    onChange={setMargenMermaFdm}
                    baseValue={1.15}
                    min={1}
                    step={0.01}
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Tasa Fallo / Reimpresión SLA (%)"
                    value={tasaFalloSlaPct}
                    onChange={setTasaFalloSlaPct}
                    baseValue={0}
                    min={0}
                    placeholder="8"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Tasa Fallo / Reimpresión FDM (%)"
                    value={tasaFalloFdmPct}
                    onChange={setTasaFalloFdmPct}
                    baseValue={0}
                    min={0}
                    placeholder="5"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Gastos Fijos / Overhead Mensual (COP)"
                    value={gastosFijosMensuales}
                    onChange={setGastosFijosMensuales}
                    baseValue={0}
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Horas Facturables por Mes"
                    value={horasFacturablesMes}
                    onChange={setHorasFacturablesMes}
                    baseValue={160}
                    min={1}
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Consumibles SLA Base por Impresión (COP)"
                    value={consumiblesSlaPorImpresion}
                    onChange={setConsumiblesSlaPorImpresion}
                    baseValue={0}
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Precio Mínimo por Trabajo (COP)"
                    value={precioMinimoTrabajo}
                    onChange={setPrecioMinimoTrabajo}
                    baseValue={0}
                    min={0}
                    placeholder="15000"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Comisión Pasarela Default (%)"
                    value={comisionPasarelaDefaultPct}
                    onChange={setComisionPasarelaDefaultPct}
                    baseValue={0}
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Piso de Alerta Margen Real (%)"
                    value={pisoMargenAlertaPct}
                    onChange={setPisoMargenAlertaPct}
                    baseValue={0}
                    min={0}
                    placeholder="20"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Modo de Margen por Defecto</label>
                  <WjgSelect
                    value={modoMargenDefault}
                    onChange={val => setModoMargenDefault(val === 'markup' ? 'markup' : 'margen_bruto')}
                    options={[
                      { value: 'margen_bruto', label: 'Margen Bruto sobre Venta: C / (1 - m)' },
                      { value: 'markup', label: 'Markup sobre Costo: C × (1 + m)' }
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* Identidad Legal, Habeas Data (Ley 1581) y Garantías (Ley 1480) */}
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
                <h4 style={{ fontSize: '0.94rem', color: '#38bdf8', margin: 0, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Scale size={16} />
                  <span>Identidad Legal, Habeas Data (Ley 1581) y Políticas Comerciales</span>
                </h4>
                <WjgButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileText size={14} />}
                  onClick={() => setLegalPreviewModal('privacidad')}
                >
                  Ver Políticas Publicadas
                </WjgButton>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 0, marginBottom: '12px' }}>
                Estos datos alimentan automáticamente tus PDFs (Cotizaciones y Cuentas de Cobro), correos transaccionales y el pie legal del Portal de Seguimiento del Cliente.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <WjgTextInput
                  label="Razón Social / Nombre Comercial"
                  value={razonSocial}
                  onChange={setRazonSocial}
                  placeholder="WJGEEKS 3D PRO"
                />
                <WjgTextInput
                  label="NIT o Cédula de Ciudadanía"
                  value={nitCc}
                  onChange={setNitCc}
                  placeholder="Ej. 901.234.567-8"
                />
                <WjgTextInput
                  label="Titular de Cuentas (Nequi / Bre-B)"
                  value={titularCuenta}
                  onChange={setTitularCuenta}
                  placeholder="WJGEEKS 3D PRO"
                />
                <WjgTextInput
                  label="Régimen Tributario"
                  value={regimenTributario}
                  onChange={setRegimenTributario}
                  placeholder="Régimen Simple / No Responsable de IVA"
                />
                <WjgTextInput
                  label="Ciudad y País"
                  value={ciudadLegal}
                  onChange={setCiudadLegal}
                  placeholder="Bogotá D.C., Colombia"
                />
                <WjgTextInput
                  label="Dirección de Notificaciones"
                  value={direccionNotif}
                  onChange={setDireccionNotif}
                  placeholder="Dirección física o taller (opcional)"
                />
                <WjgTextInput
                  label="WhatsApp Oficial de Atención"
                  value={telefonoContacto}
                  onChange={setTelefonoContacto}
                  placeholder="3202796115"
                />
                <WjgTextInput
                  label="Correo General del Taller"
                  value={correoTaller}
                  onChange={setCorreoTaller}
                  placeholder="wjgeeks3d@gmail.com"
                />
                <WjgTextInput
                  label="Correo Habeas Data / PQR (Ley 1581)"
                  value={correoHabeasData}
                  onChange={setCorreoHabeasData}
                  placeholder="wjgeeks3d@gmail.com"
                />
                <WjgTextInput
                  label="Sitio Web o Dominio Público"
                  value={sitioWebLegal}
                  onChange={setSitioWebLegal}
                  placeholder="https://wjgeeks3d.com (opcional)"
                />
                <WjgNumberInput
                  label="Días de Garantía de Fabricación"
                  value={diasGarantiaFabrica}
                  onChange={setDiasGarantiaFabrica}
                  min={1}
                  step={1}
                  unit="días"
                />
                <WjgNumberInput
                  label="Días de Validez de Cotización"
                  value={diasValidezCotizacion}
                  onChange={setDiasValidezCotizacion}
                  min={1}
                  step={1}
                  unit="días"
                />
              </div>

              <div style={{ marginTop: '12px' }}>
                <WjgTextArea
                  label="Notas Legales Adicionales (PDFs y Términos)"
                  value={notasLegalesAdicionales}
                  onChange={setNotasLegalesAdicionales}
                  rows={2}
                  placeholder="Ej. Condiciones especiales de envíos nacionales o tiempos en temporadas altas..."
                />
              </div>
            </div>

            {/* Reglas Operativas (POS Stock Automático & Anticipo 50% en Taller) */}
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <h4 style={{ fontSize: '0.94rem', color: '#38bdf8', margin: '0 0 6px 0', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={16} />
                <span>Reglas Operativas (POS Stock Automático &amp; Anticipo 50% en Taller)</span>
              </h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 0, marginBottom: '12px' }}>
                Controla el nivel de exigencia del inventario en vitrina POS y del anticipo del 50% antes de iniciar impresión 3D. Puedes operar flexible ahora y volverlo estricto más adelante.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Descuento Automático por Defecto en POS</label>
                  <WjgSelect
                    value={posDescuentoStockDefault}
                    onChange={val => setPosDescuentoStockDefault(val as 'inmediato' | 'parcial_al_liquidar' | 'ninguno')}
                    options={[
                      { value: 'inmediato', label: 'Descontar ahora (Inmediato)', subtitle: 'Recomendado: descuenta vitrina al registrar venta' },
                      { value: 'parcial_al_liquidar', label: 'Al liquidar 100% (Crédito)', subtitle: 'Reserva hasta pagar todo el saldo' },
                      { value: 'ninguno', label: 'Sin descuento automático', subtitle: 'Solo registro contable' }
                    ]}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Regla de Anticipo 50% al pasar a Imprimiendo</label>
                  <WjgSelect
                    value={otReglaAnticipo50}
                    onChange={val => setOtReglaAnticipo50(val === 'estricto' ? 'estricto' : 'flexible')}
                    options={[
                      { value: 'flexible', label: 'Flexible (Aviso preventivo sin bloqueo)', subtitle: 'Alerta si lleva menos del 50% pero permite avanzar' },
                      { value: 'estricto', label: 'Estricto (Bloquear sin 50% de anticipo)', subtitle: 'Norma exigente: impide imprimir sin 50% abonado' }
                    ]}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <WjgSwitch
                    checked={posBloquearSinDescuento}
                    onChange={setPosBloquearSinDescuento}
                    accentColor="#38bdf8"
                    label="Exigir siempre descuento de stock en POS"
                    description="Si está activo, oculta la opción 'Sin descuento automático' al vender productos de vitrina."
                  />
                </div>
              </div>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary">
                <Save size={16} />
                <span>Guardar Cambios</span>
              </button>

              {onOpenBackup && (
                <button 
                  type="button" 
                  className="btn btn-primary"
                  onClick={onOpenBackup}
                  style={{ background: 'linear-gradient(135deg, #0ea5e9, #10b981)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Cloud size={16} />
                  <span>Base de Datos Google Drive (3:00 AM) & Respaldos</span>
                </button>
              )}

              <button 
                type="button" 
                className="btn btn-secondary"
                onClick={() => StorageService.exportBackup()}
              >
                <Database size={16} />
                <span>Exportar Copia de Seguridad JSON</span>
              </button>
            </div>
          </form>

          {/* TARJETA SUPABASE CLOUD & SINCRONIZACIÓN */}
          <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <Cloud size={20} color="var(--brand-cyan)" />
              <h4 style={{ fontSize: '1rem', margin: 0 }}>Base de Datos en la Nube (Supabase)</h4>
              <span className={`status-pill ${CloudSyncService.isAvailable() ? 'status-terminado' : 'status-curado'}`}>
                {CloudSyncService.isAvailable() ? 'Conectado a la Nube' : 'Modo Local / Offline'}
              </span>
            </div>
            
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Para que todo el equipo (vendedores, cotizadores e impresores) comparta la misma base de datos en tiempo real desde cualquier celular, vincula tu proyecto de Supabase.
            </p>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button 
                type="button" 
                className="btn btn-secondary btn-sm"
                onClick={handleTestCloud}
                disabled={isCloudLoading}
              >
                <CheckCircle2 size={14} />
                <span>Probar Conexión Supabase</span>
              </button>

              <button 
                type="button" 
                className="btn btn-cyan btn-sm"
                onClick={handleSeedCloud}
                disabled={isCloudLoading}
              >
                <Cloud size={14} />
                <span>Subir Datos del Excel a Supabase</span>
              </button>
            </div>

            {cloudStatus && (
              <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '8px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-subtle)', fontSize: '0.82rem', color: 'var(--brand-cyan)' }}>
                ℹ️ {cloudStatus}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VISTA 8: TARIFARIO MODULAR DE TAMAÑOS, KITS Y PRECIOS OFICIALES */}
      {subTab === 'tarifas' && (
        <TarifarioManagerView
          categorias={tarifarioCategorias}
          tarifas={tarifasTamanos}
          insumos={insumos}
          resinas={resinas}
          filamentos={filamentos}
          config={config}
          onSaveCategoria={(cat, isEdit) => {
            if (onSaveTarifarioCategoria) {
              onSaveTarifarioCategoria(cat, isEdit);
            }
          }}
          onDeleteCategoria={(catId) => {
            if (onDeleteTarifarioCategoria) {
              onDeleteTarifarioCategoria(catId);
            }
          }}
          onSaveTarifa={(tarifa, isEdit) => {
            if (onSaveTarifaTamano) {
              onSaveTarifaTamano(tarifa, isEdit);
              return;
            }
            if (onUpdateTarifasTamanos) {
              const updated = isEdit
                ? tarifasTamanos.map(t => (t.id === tarifa.id ? tarifa : t))
                : [...tarifasTamanos, tarifa];
              onUpdateTarifasTamanos(updated);
            }
          }}
          onDeleteTarifa={(tarifaId) => {
            if (onDeleteTarifaTamano) {
              onDeleteTarifaTamano(tarifaId);
              return;
            }
            if (onUpdateTarifasTamanos) {
              onUpdateTarifasTamanos(tarifasTamanos.filter(t => t.id !== tarifaId));
              CloudSyncService.deleteTarifaTamano(tarifaId);
            }
          }}
        />
      )}

      {/* MODAL GENERATIVO PARA CREAR / EDITAR CUALQUIER ELEMENTO */}
      {modalType && itemEnEdicion && (
        <div className="modal-overlay" onClick={() => setModalType(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>
              {itemEnEdicion.isEdit ? 'Editar' : 'Agregar'} {modalType.toUpperCase()}
            </h3>

            {/* FORMULARIO RESINA */}
            {modalType === 'resina' && (
              <form onSubmit={handleSaveResina}>
                <ImageUploadField
                  label="Fotografía del Bote o Muestra de Resina"
                  helperText="Sube foto del envase o tómala con la cámara del celular en el taller."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div className="form-group">
                  <label className="form-label">Tipo de Resina (Línea)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.tipo}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, tipo: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Marca</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.marca}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, marca: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Color</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.color}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, color: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Precio Compra Envase ($)"
                      value={itemEnEdicion.precio_compra}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, precio_compra: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Peso del Bote (Gramos)"
                      value={itemEnEdicion.peso_g}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, peso_g: val })}
                      baseValue={1000}
                      min={1}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Densidad (g/cm³)"
                      value={itemEnEdicion.densidad_g_cm3}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, densidad_g_cm3: val })}
                      baseValue={1.13}
                      min={0}
                      step={0.01}
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Velocidad (mm/h)"
                      value={itemEnEdicion.velocidad_impresion_mm_h}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, velocidad_impresion_mm_h: val })}
                      baseValue={20}
                      min={1}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Resina</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>Cancelar</button>
                </div>
              </form>
            )}

            {/* FORMULARIO FILAMENTO */}
            {modalType === 'filamento' && (
              <form onSubmit={handleSaveFilamento}>
                <ImageUploadField
                  label="Fotografía de la Bobina o Muestra"
                  helperText="Sube foto del carrete o tómala con la cámara en el taller."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Marca *</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.marca}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, marca: e.target.value })}
                      placeholder="eSun, Bambu Lab, Polymaker..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tipo de Filamento *</label>
                    <input 
                      type="text" 
                      list="tipos-filamento-list"
                      className="form-input" 
                      value={itemEnEdicion.tipo}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, tipo: e.target.value })}
                      placeholder="PLA+, PETG, ABS, TPU..."
                      required
                    />
                    <datalist id="tipos-filamento-list">
                      <option value="PLA" />
                      <option value="PLA+" />
                      <option value="PETG" />
                      <option value="ABS" />
                      <option value="TPU 95A" />
                      <option value="ASA" />
                      <option value="NYLON" />
                      <option value="FIBRA_CARBONO" />
                    </datalist>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Color / Tono *</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.color}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, color: e.target.value })}
                      placeholder="Negro, Blanco Frío, Rojo Ferrari..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Stock en Bodega (g)"
                      value={itemEnEdicion.stock_actual_g}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, stock_actual_g: val })}
                      baseValue={0}
                      min={0}
                      unit="g"
                      placeholder="Gramos"
                      allowZeroSubmit
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Precio Compra Rollo (COP) *"
                      value={itemEnEdicion.precio_compra}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, precio_compra: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Peso Total Rollo (g)"
                      value={itemEnEdicion.peso_bobina_g}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, peso_bobina_g: val })}
                      baseValue={1000}
                      min={1}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Temp. Boquilla (°C)"
                      value={itemEnEdicion.temperatura_nozzle}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, temperatura_nozzle: val })}
                      baseValue={215}
                      min={0}
                      integer
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Temp. Cama (°C)"
                      value={itemEnEdicion.temperatura_bed}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, temperatura_bed: val })}
                      baseValue={60}
                      min={0}
                      integer
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Densidad (g/cm³)"
                      value={itemEnEdicion.densidad_g_cm3}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, densidad_g_cm3: val })}
                      baseValue={1.24}
                      min={0}
                      step={0.01}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Enlace de Compra / Reposición</label>
                  <input 
                    type="url" 
                    className="form-input" 
                    value={itemEnEdicion.enlace_compra || ''}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, enlace_compra: e.target.value })}
                    placeholder="https://..."
                  />
                </div>

                <div style={{ padding: '8px 12px', background: 'rgba(56, 189, 248, 0.08)', borderRadius: '6px', border: '1px solid rgba(56, 189, 248, 0.25)', fontSize: '0.8rem', color: '#38bdf8', marginBottom: '12px' }}>
                  💰 <strong>Costo Calculado:</strong> ${(Number(itemEnEdicion.precio_compra || 0) / (Number(itemEnEdicion.peso_bobina_g) || 1000)).toFixed(2)} COP por gramo
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Filamento</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>Cancelar</button>
                </div>
              </form>
            )}

            {/* FORMULARIO INSUMO */}
            {modalType === 'insumo' && (
              <form onSubmit={handleSaveInsumo}>
                <ImageUploadField
                  label="Fotografía del Insumo (Pescador, Tornillo, Imán, Empaque, etc.)"
                  helperText="Toma foto directa del insumo físico con la cámara del celular o sube una imagen."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div className="form-group">
                  <label className="form-label">Nombre del Insumo</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.nombre}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, nombre: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Categoría</label>
                    <WjgSelect
                      value={itemEnEdicion.categoria}
                      onChange={(val) => setItemEnEdicion({ ...itemEnEdicion, categoria: val })}
                      options={[
                        { value: 'Pintura', label: 'Pintura' },
                        { value: 'Químicos', label: 'Químicos' },
                        { value: 'Bisutería', label: 'Bisutería' },
                        { value: 'Ferretería', label: 'Ferretería' },
                        { value: 'Empaque', label: 'Empaque' },
                        { value: 'Electrónica', label: 'Electrónica' },
                        { value: 'General', label: 'General' },
                      ]}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Marca</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.marca}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, marca: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Costo Total ($ COP)"
                      value={itemEnEdicion.costo_total}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, costo_total: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Presentación (ml, g, rollo, und)"
                      value={itemEnEdicion.presentacion}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, presentacion: val })}
                      baseValue={0.01}
                      min={0.01}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <WjgNumberInput
                      label="Stock Bodega (Decimal)"
                      value={itemEnEdicion.stock_actual ?? itemEnEdicion.presentacion}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, stock_actual: val })}
                      baseValue={0}
                      min={0}
                      allowZeroSubmit
                      placeholder="Ej: 4.8"
                    />
                  </div>
                </div>

                {/* Configuración de Porcionado / Porcentaje (Uso Interno Taller) */}
                <div style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700, color: '#fbbf24' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(itemEnEdicion.permite_fraccion)}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, permite_fraccion: e.target.checked })}
                    />
                    <span>Permitir consumo porcionado o por porcentaje (ej: 5% o 0.2 de Cinta / Pegante / Rollo)</span>
                  </label>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '6px', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    <span>• <strong>5%:</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.05).toLocaleString('es-CO')} COP</span>
                    <span>• <strong>10%:</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.10).toLocaleString('es-CO')} COP</span>
                    <span>• <strong>20% (0.2):</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.20).toLocaleString('es-CO')} COP</span>
                    <span>• <strong>50% (0.5):</strong> ${Math.round((Number(itemEnEdicion.costo_total) || 0) * 0.50).toLocaleString('es-CO')} COP</span>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Enlace de Compra (URL)</label>
                  <input 
                    type="url" 
                    className="form-input" 
                    value={itemEnEdicion.enlace_compra || ''}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, enlace_compra: e.target.value })}
                    placeholder="https://mercadolibre.com..."
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Insumo</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>Cancelar</button>
                </div>
              </form>
            )}

            {/* FORMULARIO MAQUINARIA */}
            {modalType === 'maquina' && (
              <form onSubmit={handleSaveMaquina}>
                <ImageUploadField
                  label="Fotografía de la Máquina / Impresora 3D"
                  helperText="Foto de la máquina en el taller para control visual e inventario."
                  value={itemEnEdicion.imagen_url || ''}
                  onChange={(url) => setItemEnEdicion({ ...itemEnEdicion, imagen_url: url })}
                />
                <div className="form-group">
                  <label className="form-label">Nombre de la Máquina</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.nombre}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, nombre: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Tipo de Equipo</label>
                    <input 
                      type="text" 
                      list="tipos-maquina-list"
                      className="form-input"
                      value={itemEnEdicion.tipo}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, tipo: e.target.value })}
                      placeholder="Selecciona o escribe el tipo..."
                      required
                    />
                    <datalist id="tipos-maquina-list">
                      <option value="Impresora 3D Resina" />
                      <option value="Impresora 3D Filamento (FDM)" />
                      <option value="Estación de Curado" />
                      <option value="Aerógrafo / Pintura" />
                      <option value="Herramienta Eléctrica" />
                      <option value="Cortadora / Grabadora Láser" />
                      <option value="Horno / Cámara Térmica" />
                      <option value="Pulidora / Desbaste" />
                    </datalist>
                  </div>
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label className="form-label" style={{ margin: 0 }}>
                        Potencia / Consumo
                      </label>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          className={`btn btn-xs ${unidadPotencia === 'W' ? 'btn-cyan' : 'btn-secondary'}`}
                          style={{ padding: '2px 8px', fontSize: '0.68rem' }}
                          onClick={() => setUnidadPotencia('W')}
                        >
                          Watts (W)
                        </button>
                        <button
                          type="button"
                          className={`btn btn-xs ${unidadPotencia === 'kW' ? 'btn-cyan' : 'btn-secondary'}`}
                          style={{ padding: '2px 8px', fontSize: '0.68rem' }}
                          onClick={() => setUnidadPotencia('kW')}
                        >
                          kW
                        </button>
                      </div>
                    </div>
                    <WjgNumberInput
                      value={unidadPotencia === 'W' ? Math.round((Number(itemEnEdicion.consumo_kwh) || 0) * 1000) : itemEnEdicion.consumo_kwh}
                      onChange={val => {
                        const kwh = unidadPotencia === 'W' ? val / 1000 : val;
                        setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: kwh });
                      }}
                      baseValue={0}
                      min={0}
                      step={unidadPotencia === 'W' ? 1 : 0.001}
                      allowZeroSubmit
                      required
                      unit={unidadPotencia === 'W' ? 'W' : 'kW'}
                      unitStyle={{ color: '#38bdf8', fontWeight: 700 }}
                    />
                    <span style={{ fontSize: '0.7rem', color: '#38bdf8', display: 'block', marginTop: '2px' }}>
                      ⚡ {Math.round((Number(itemEnEdicion.consumo_kwh) || 0) * 1000)}W = ${(((Number(itemEnEdicion.consumo_kwh) || 0) * (config.tarifa_kwh || 834)) / 60).toFixed(2)}/min luz
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.64rem', padding: '1px 5px' }}
                        onClick={() => setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: 0.05 })}
                      >
                        50W (Resina 4K)
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.64rem', padding: '1px 5px' }}
                        onClick={() => setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: 0.06 })}
                      >
                        60W (Resina 6K)
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.64rem', padding: '1px 5px' }}
                        onClick={() => setItemEnEdicion({ ...itemEnEdicion, consumo_kwh: 0.13 })}
                      >
                        130W (Bambulab)
                      </button>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 600 }}>Tecnología de Fabricación</label>
                    <WjgSelect
                      value={itemEnEdicion.tecnologia || 'SLA_RESINA'}
                      onChange={(val) => setItemEnEdicion({ ...itemEnEdicion, tecnologia: val })}
                      style={{ borderColor: '#38bdf8' }}
                      options={[
                        { value: 'SLA_RESINA', label: '🧪 Impresión 3D Resina (SLA / MSLA)' },
                        { value: 'FDM_FILAMENTO', label: '🧵 Impresión 3D Filamento (FDM / FFF)' },
                        { value: 'CORTE_LASER', label: '⚡ Corte / Grabado Láser' },
                        { value: 'CNC_ROUTER', label: '⚙️ CNC Router / Mecanizado' },
                      ]}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Estado de la Máquina</label>
                    <WjgSelect
                      value={itemEnEdicion.estado || 'Disponible'}
                      onChange={(val) => setItemEnEdicion({ ...itemEnEdicion, estado: val })}
                      options={[
                        { value: 'Disponible', label: '🟢 Disponible para Producción' },
                        { value: 'En Uso', label: '🟡 En Uso' },
                        { value: 'Mantenimiento', label: '🔴 En Mantenimiento' },
                      ]}
                    />
                  </div>
                </div>

                {/* Depreciación y Amortización del Equipo */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginTop: '10px', background: 'rgba(15, 23, 42, 0.55)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <WjgNumberInput
                      label={<span style={{ fontSize: '0.74rem' }}>Precio Compra Máquina (COP)</span>}
                      value={itemEnEdicion.precio_compra || 0}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, precio_compra: val })}
                      baseValue={0}
                      min={0}
                      placeholder="Ej: 1800000"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <WjgNumberInput
                      label={<span style={{ fontSize: '0.74rem' }}>Vida Útil Estimada (Horas)</span>}
                      value={itemEnEdicion.vida_util_horas || 0}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, vida_util_horas: val })}
                      baseValue={0}
                      min={0}
                      placeholder="Ej: 4000"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <WjgNumberInput
                      label={<span style={{ fontSize: '0.74rem' }}>Mantenimiento Mensual (COP)</span>}
                      value={itemEnEdicion.mantenimiento_mensual || 0}
                      onChange={val => setItemEnEdicion({ ...itemEnEdicion, mantenimiento_mensual: val })}
                      baseValue={0}
                      min={0}
                      placeholder="Ej: 35000"
                    />
                  </div>
                  {(Number(itemEnEdicion.precio_compra) > 0 && Number(itemEnEdicion.vida_util_horas) > 0) && (
                    <div style={{ gridColumn: '1 / -1', fontSize: '0.73rem', color: '#38bdf8' }}>
                      Depreciación amortizada: <strong>${Math.round(Number(itemEnEdicion.precio_compra) / Number(itemEnEdicion.vida_util_horas)).toLocaleString('es-CO')} COP/h</strong> (${(Number(itemEnEdicion.precio_compra) / (Number(itemEnEdicion.vida_util_horas) * 60)).toFixed(2)}/min)
                    </div>
                  )}
                </div>

                {/* MODULO DE REPUESTOS Y MANTENIMIENTO DENTRO DEL MODAL */}
                {(() => {
                  const consumoKwh = Number(itemEnEdicion.consumo_kwh) || 0.05;
                  const tarifa = config.tarifa_kwh || 834.0;
                  const energiaMin = (consumoKwh * tarifa) / 60;
                  const repuestosList: RepuestoMaquina[] = Array.isArray(itemEnEdicion.repuestos) ? itemEnEdicion.repuestos : [];
                  const repuestosMin = repuestosList
                    .filter(r => r.activo !== false)
                    .reduce((sum, r) => sum + (Number(r.costo_minuto) || 0), 0);
                  const totalMin = energiaMin + repuestosMin;

                  const nomModal = (itemEnEdicion.nombre || '').toLowerCase();
                  const tipoModal = (itemEnEdicion.tipo || '').toLowerCase();
                  const esResinaModal = tipoModal.includes('resina') || nomModal.includes('mono') || nomModal.includes('photon');
                  const esFdmModal = tipoModal.includes('filamento') || tipoModal.includes('fdm') || nomModal.includes('bambu') || nomModal.includes('ender') || nomModal.includes('kobra');

                  return (
                    <div style={{ marginTop: '16px', background: 'rgba(0,0,0,0.35)', padding: '14px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Wrench size={15} />
                            Repuestos, Desgaste y Mantenimiento
                          </h4>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Amortización por horas de vida útil sumada a la tarifa de impresión
                          </span>
                        </div>
                      </div>

                      {/* Presets Rápidos Filtrados por Tecnología */}
                      <div style={{ marginBottom: '12px' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
                          PRESETS SUGERIDOS ({esResinaModal ? 'TECNOLOGÍA RESINA' : esFdmModal ? 'TECNOLOGÍA FILAMENTO FDM' : 'GENERAL'}):
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {esResinaModal && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Film FEP / Release Film', costo_compra: 75000, vida_util_horas: 300 })}
                              >
                                + Film FEP ($75k/300h)
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Pantalla LCD Mono 4K/8K', costo_compra: 180000, vida_util_horas: 2000 })}
                              >
                                + Pantalla LCD ($180k/2000h)
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Lubricación & Grasa Eje Z', costo_compra: 20000, vida_util_horas: 400 })}
                              >
                                + Grasa Eje Z ($20k/400h)
                              </button>
                            </>
                          )}
                          {esFdmModal && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Boquilla / Nozzle Endurecido', costo_compra: 45000, vida_util_horas: 600 })}
                              >
                                + Nozzle FDM ($45k/600h)
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Placa Texturada PEI & Lubricación', costo_compra: 40000, vida_util_horas: 1000 })}
                              >
                                + Placa PEI ($40k/1000h)
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Lubricación & Grasa Eje Z', costo_compra: 20000, vida_util_horas: 400 })}
                              >
                                + Grasa Eje Z ($20k/400h)
                              </button>
                            </>
                          )}
                          {!esResinaModal && !esFdmModal && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Lámpara UV / Consumible', costo_compra: 40000, vida_util_horas: 1000 })}
                              >
                                + Consumible UV ($40k/1000h)
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                                onClick={() => handleAddRepuesto({ nombre: 'Mantenimiento & Filtros', costo_compra: 20000, vida_util_horas: 400 })}
                              >
                                + Filtros ($20k/400h)
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Lista de Repuestos */}
                      {repuestosList.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                          {repuestosList.map((r, idx) => (
                            <div 
                              key={r.id || idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '8px 10px',
                                background: r.activo !== false ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.01)',
                                border: '1px solid rgba(255,255,255,0.06)',
                                borderRadius: '6px',
                                opacity: r.activo !== false ? 1 : 0.5
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                <input 
                                  type="checkbox"
                                  checked={r.activo !== false}
                                  onChange={() => handleToggleRepuesto(r.id)}
                                  title="Activar o desactivar este repuesto de la tarifa"
                                  style={{ accentColor: '#f59e0b', cursor: 'pointer' }}
                                />
                                <div>
                                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#f8fafc' }}>
                                    {r.nombre}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                    ${Number(r.costo_compra || 0).toLocaleString('es-CO')} COP / {r.vida_util_horas} horas
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontSize: '0.78rem', color: '#f59e0b', fontWeight: 700 }}>
                                    +${(Number(r.costo_minuto) || 0).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/min
                                  </div>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                                    ${Math.round((Number(r.costo_hora) || (Number(r.costo_minuto) || 0) * 60)).toLocaleString('es-CO')}/h
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  style={{ padding: '3px 6px', minHeight: 'auto' }}
                                  onClick={() => handleRemoveRepuesto(r.id)}
                                  title="Eliminar repuesto"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontStyle: 'italic', marginBottom: '10px' }}>
                          Sin repuestos específicos configurados aún. La máquina cobrará únicamente energía eléctrica pura más cualquier tarifa base configurada.
                        </div>
                      )}

                      {/* Mini Formulario */}
                      <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '6px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
                          + Agregar Repuesto Personalizado
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '6px', alignItems: 'center' }}>
                          <input 
                            type="text"
                            className="form-input"
                            style={{ fontSize: '0.75rem', padding: '6px 8px' }}
                            placeholder="Nombre componente..."
                            value={nuevoRepuesto.nombre}
                            onChange={e => setNuevoRepuesto({ ...nuevoRepuesto, nombre: e.target.value })}
                          />
                          <WjgNumberInput
                            value={nuevoRepuesto.costo_compra === '' ? 0 : Number(nuevoRepuesto.costo_compra)}
                            onChange={val => setNuevoRepuesto({ ...nuevoRepuesto, costo_compra: val === 0 ? '' : String(val) })}
                            baseValue={0}
                            min={0}
                            compact
                            placeholder="Costo COP"
                            inputStyle={{ fontSize: '0.75rem' }}
                          />
                          <WjgNumberInput
                            value={nuevoRepuesto.vida_util_horas === '' ? 0 : Number(nuevoRepuesto.vida_util_horas)}
                            onChange={val => setNuevoRepuesto({ ...nuevoRepuesto, vida_util_horas: val === 0 ? '' : String(val) })}
                            baseValue={0}
                            min={0}
                            compact
                            placeholder="Horas uso"
                            inputStyle={{ fontSize: '0.75rem' }}
                          />
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem', padding: '6px 10px', whiteSpace: 'nowrap' }}
                            onClick={() => handleAddRepuesto()}
                          >
                            <Plus size={12} /> Agregar
                          </button>
                        </div>
                      </div>

                      {/* Resumen Total */}
                      <div style={{ marginTop: '12px', padding: '10px 12px', background: 'rgba(6, 182, 212, 0.08)', borderRadius: '6px', border: '1px solid rgba(6, 182, 212, 0.25)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            ⚡ Energía: <strong style={{ color: '#38bdf8' }}>${energiaMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/min</strong> + 🛠️ Repuestos: <strong style={{ color: '#f59e0b' }}>${repuestosMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/min</strong>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '2px' }}>
                            Tarifa por hora: <strong style={{ color: '#f8fafc' }}>${Math.round(totalMin * 60).toLocaleString('es-CO')} COP/hora</strong>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Tarifa Minuto Total:</div>
                          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>
                            ${totalMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP/min
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Máquina</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>Cancelar</button>
                </div>
              </form>
            )}

            {/* FORMULARIO PERSONAL (TARIFA HORARIA) */}
            {modalType === 'personal' && (
              <form onSubmit={handleSavePersonal}>
                <div className="form-group">
                  <label className="form-label">Integrante / Rol</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.nombre || itemEnEdicion.rol}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, nombre: e.target.value, rol: itemEnEdicion.rol || e.target.value })}
                    placeholder="Ej: Wendy / Pintura"
                    required
                  />
                </div>
                <div className="form-group">
                  <WjgNumberInput
                    label="Costo por Hora (COP)"
                    value={itemEnEdicion.costo_hora}
                    onChange={val => setItemEnEdicion({ ...itemEnEdicion, costo_hora: val })}
                    baseValue={0}
                    min={0}
                    allowZeroSubmit
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Tarifa</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>Cancelar</button>
                </div>
              </form>
            )}

            {/* FORMULARIO CLIENTE */}
            {modalType === 'cliente' && (
              <form onSubmit={handleSaveCliente}>
                <div className="form-group">
                  <label className="form-label">Nombre del Cliente *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.nombre}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, nombre: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Teléfono / WhatsApp *</label>
                  <input 
                    type="tel" 
                    className="form-input" 
                    value={itemEnEdicion.telefono}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, telefono: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">NIT / CC</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.nit_cc || ''}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, nit_cc: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Correo Electrónico</label>
                    <input 
                      type="email" 
                      className="form-input" 
                      value={itemEnEdicion.correo || ''}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, correo: e.target.value })}
                    />
                  </div>
                </div>
                {(() => {
                  const candMatch = buscarCoincidenciasCliente(
                    {
                      id: itemEnEdicion.isEdit ? itemEnEdicion.id : undefined,
                      nombre: itemEnEdicion.nombre,
                      telefono: itemEnEdicion.telefono,
                      nit_cc: itemEnEdicion.nit_cc,
                      correo: itemEnEdicion.correo
                    },
                    clientes.filter(cl => !itemEnEdicion.isEdit || cl.id !== itemEnEdicion.id)
                  );
                  if (candMatch.exactMatch) {
                    return (
                      <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.45)', borderRadius: '8px', padding: '8px 10px', fontSize: '0.76rem', color: '#fcd34d', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <AlertTriangle size={15} />
                        <span>Coincide con cliente existente <strong>{candMatch.exactMatch.nombre}</strong>. Al guardar se unificará sin duplicar.</span>
                      </div>
                    );
                  }
                  return null;
                })()}
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Cliente</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>Cancelar</button>
                </div>
              </form>
            )}

            {/* FORMULARIO PROVEEDOR */}
            {modalType === 'proveedor' && (
              <form onSubmit={handleSaveProveedor}>
                <div className="form-group">
                  <label className="form-label">Nombre Empresa / Proveedor *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={itemEnEdicion.nombre}
                    onChange={e => setItemEnEdicion({ ...itemEnEdicion, nombre: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Rubro</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.rubro}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, rubro: e.target.value })}
                      placeholder="Resinas, Pinturas, Ferretería..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Teléfono / WhatsApp *</label>
                    <input 
                      type="tel" 
                      className="form-input" 
                      value={itemEnEdicion.telefono}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, telefono: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Persona de Contacto</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={itemEnEdicion.contacto || ''}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, contacto: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Página Web / Catálogo</label>
                    <input 
                      type="url" 
                      className="form-input" 
                      value={itemEnEdicion.enlace_web || ''}
                      onChange={e => setItemEnEdicion({ ...itemEnEdicion, enlace_web: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Proveedor</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalType(null)}>Cancelar</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL EXPEDIENTE 360° DEL CLIENTE (POS, COTIZACIONES Y ÓRDENES DE TRABAJO) */}
      {clienteHistorialModal && (() => {
        const cotsList = cotizaciones.length > 0 ? cotizaciones : StorageService.getCotizaciones();
        const ventasList = ventasExpress.length > 0 ? ventasExpress : StorageService.getVentasExpress();
        const ordenesList = ordenes.length > 0 ? ordenes : StorageService.getOrdenes();
        const hist = obtenerHistorialCliente(clienteHistorialModal, cotsList, ventasList, ordenesList);

        return (
          <div
            className="modal-overlay"
            onClick={() => setClienteHistorialModal(null)}
            style={{ zIndex: 99995 }}
          >
            <div
              className="modal-content"
              onClick={e => e.stopPropagation()}
              style={{ maxWidth: '760px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClipboardList size={20} color="var(--brand-cyan)" />
                    <span>Historial 360° • {clienteHistorialModal.nombre}</span>
                  </h3>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <span>📱 {clienteHistorialModal.telefono || 'Sin tel'}</span>
                    <span>🆔 NIT/CC: {clienteHistorialModal.nit_cc || 'N/A'}</span>
                    {clienteHistorialModal.correo && <span>✉️ {clienteHistorialModal.correo}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setClienteHistorialModal(null)}
                  style={{ padding: '4px 8px' }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Resumen Financiero */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '18px' }}>
                <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TOTAL OPERADO</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#38bdf8' }}>${hist.resumen.totalOperado.toLocaleString('es-CO')}</div>
                </div>
                <div style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TOTAL ABONADO</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#34d399' }}>${hist.resumen.totalAbonado.toLocaleString('es-CO')}</div>
                </div>
                <div style={{ background: hist.resumen.saldoPendiente > 0 ? 'rgba(245, 158, 11, 0.1)' : 'rgba(255,255,255,0.04)', border: `1px solid ${hist.resumen.saldoPendiente > 0 ? 'rgba(245, 158, 11, 0.35)' : 'var(--border-subtle)'}`, borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SALDO PENDIENTE</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: hist.resumen.saldoPendiente > 0 ? '#fbbf24' : '#94a3b8' }}>
                    ${hist.resumen.saldoPendiente.toLocaleString('es-CO')}
                  </div>
                </div>
              </div>

              {/* Ventas POS Express */}
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.88rem', color: '#34d399', margin: '0 0 8px 0' }}>
                  🛍️ Ventas POS Express ({hist.ventas.length})
                </h4>
                {hist.ventas.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', margin: 0 }}>Sin ventas POS registradas.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {hist.ventas.map(v => (
                      <div key={v.id} style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff' }}>
                            {v.numero_venta} • {v.nombre_producto}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            📅 {v.fecha_venta} {v.ot_numero ? `• 🛠️ ${v.ot_numero}` : ''} • {v.estado_pago}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                          <div style={{ fontWeight: 800, color: '#fff' }}>${v.total.toLocaleString('es-CO')}</div>
                          {v.saldo_pendiente > 0 && <div style={{ fontSize: '0.7rem', color: '#fbbf24' }}>Saldo: ${v.saldo_pendiente.toLocaleString('es-CO')}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cotizaciones */}
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.88rem', color: '#38bdf8', margin: '0 0 8px 0' }}>
                  📄 Cotizaciones ({hist.cotizaciones.length})
                </h4>
                {hist.cotizaciones.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', margin: 0 }}>Sin cotizaciones registradas.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {hist.cotizaciones.map(cot => (
                      <div key={cot.id} style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff' }}>
                            N° {cot.numero_cot} • {cot.estado}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            📅 {cot.fecha} • {cot.items?.length || 0} pieza(s): {(cot.items || []).map(i => i.nombre_item).slice(0, 2).join(', ')}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                          <div style={{ fontWeight: 800, color: '#fff' }}>${cot.total.toLocaleString('es-CO')}</div>
                          <div style={{ fontSize: '0.7rem', color: (cot.saldo_pendiente || 0) > 0 ? '#fbbf24' : '#34d399' }}>
                            {cot.estado_pago || 'Pendiente'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Órdenes de Trabajo */}
              <div>
                <h4 style={{ fontSize: '0.88rem', color: '#c084fc', margin: '0 0 8px 0' }}>
                  🛠️ Pedidos en Taller / Órdenes de Trabajo ({hist.ordenes.length})
                </h4>
                {hist.ordenes.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', margin: 0 }}>Sin órdenes de trabajo en taller.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {hist.ordenes.map(ot => (
                      <div key={ot.id} style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff' }}>
                            {ot.numero_ot} • {ot.item_nombre} (x{ot.cantidad})
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Estado: <strong style={{ color: '#c084fc' }}>{ot.estado}</strong> {ot.cotizacion_numero ? `• Ref: ${ot.cotizacion_numero}` : ''}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.78rem', color: '#cbd5e1' }}>
                          {ot.precio_cobrado ? `$${ot.precio_cobrado.toLocaleString('es-CO')}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL ZOOM DE FOTO EN ALTA DEFINICIÓN */}
      {zoomModalImg && (
        <div 
          onClick={() => setZoomModalImg(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.9)',
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '90vw',
              maxHeight: '90vh',
              background: '#0a0a0f',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              borderRadius: '16px',
              padding: '16px',
              boxShadow: '0 25px 60px rgba(0,0,0,0.8)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}
          >
            <button
              type="button"
              onClick={() => setZoomModalImg(null)}
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                color: '#fff',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--brand-cyan)', marginBottom: '12px' }}>
              {zoomModalImg.title}
            </div>
            <img
              src={zoomModalImg.url}
              alt={zoomModalImg.title}
              style={{
                maxWidth: '85vw',
                maxHeight: '75vh',
                objectFit: 'contain',
                borderRadius: '8px'
              }}
            />
          </div>
        </div>
      )}

      <WjgConfirmModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (confirmAction) {
            await confirmAction.onConfirm();
          }
        }}
        title={confirmAction?.title || 'Confirmar Acción'}
        message={confirmAction?.message || ''}
        confirmText={confirmAction?.confirmText || 'Confirmar'}
        variant={confirmAction?.variant || 'danger'}
      />

      <LegalDocumentsModal
        isOpen={Boolean(legalPreviewModal)}
        onClose={() => setLegalPreviewModal(null)}
        initialTab={legalPreviewModal || 'privacidad'}
        config={{
          ...config,
          telefono_contacto: telefonoContacto,
          correo: correoTaller,
          titular_cuenta: titularCuenta,
          razon_social: razonSocial,
          nit_cc: nitCc,
          regimen_tributario: regimenTributario,
          ciudad: ciudadLegal,
          direccion_notificaciones: direccionNotif,
          correo_habeas_data: correoHabeasData,
          sitio_web: sitioWebLegal,
          dias_garantia_fabrica: diasGarantiaFabrica,
          dias_validez_cotizacion: diasValidezCotizacion,
          notas_legales_adicionales: notasLegalesAdicionales
        }}
      />
    </div>
  );
};
