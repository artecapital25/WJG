import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Calculator, LayoutDashboard, RefreshCw, Wallet } from 'lucide-react';
import type {
  Cliente,
  ConsumoRealProduccion,
  Cotizacion,
  CuponDescuento,
  CuentaCobro,
  EgresoTaller,
  Filamento,
  OrdenTrabajo,
  PaymentRecord,
  ProductoStock,
  Resina,
  TabType,
  TarifaTamano,
} from '../../../types';
import type { VentaExpress } from '../../../types/pos';
import type { UsuarioTaller } from '../../../types/usuarios.types';
import { CloudSyncService } from '../../../services/cloudSyncService';
import { normalizeVentaItems } from '../../../utils/posItemsHelper';
import { WjgButton, WjgTabs, type WjgTabOption } from '../../../components/ui';
import { FinanceBiAnalyticsTab } from '../../../components/reports/FinanceBiAnalyticsTab';
import { ExecutiveDashboardTab } from './ExecutiveDashboardTab';
import { RentabilidadSimulatorTab } from './RentabilidadSimulatorTab';

interface AnalyticsHubViewProps {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  resinas: Resina[];
  filamentos: Filamento[];
  productosStock: ProductoStock[];
  tarifasTamanos: TarifaTamano[];
  clientes: Cliente[];
  cupones: CuponDescuento[];
  consumosReales: ConsumoRealProduccion[];
  usuarios: UsuarioTaller[];
  activeOperator?: string;
  onActualizarPrecioTarifa?: (tarifa: TarifaTamano) => void;
  onActualizarPrecioVitrina?: (producto: ProductoStock) => void;
  onNavigateTab?: (tab: TabType) => void;
}

type AnalyticsSubTab = 'dashboard' | 'bi' | 'rentabilidad';

export const AnalyticsHubView: React.FC<AnalyticsHubViewProps> = ({
  cotizaciones,
  ventasExpress,
  ordenes,
  cuentas,
  resinas,
  filamentos,
  productosStock,
  tarifasTamanos,
  clientes,
  cupones,
  consumosReales,
  usuarios,
  activeOperator = 'Taller',
  onActualizarPrecioTarifa,
  onActualizarPrecioVitrina,
  onNavigateTab,
}) => {
  const [subTab, setSubTab] = useState<AnalyticsSubTab>('dashboard');
  const [abonos, setAbonos] = useState<PaymentRecord[]>([]);
  const [egresos, setEgresos] = useState<EgresoTaller[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [abonosList, egresosList] = await Promise.all([
        CloudSyncService.fetchAbonosDetallado(1000),
        CloudSyncService.fetchEgresos(),
      ]);
      setAbonos(abonosList);
      setEgresos(egresosList);
    } catch {
      // fallback silencioso
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [cotizaciones, ventasExpress, ordenes, cuentas, refreshData]);

  useEffect(() => {
    const handleLedgerUpdate = () => {
      refreshData();
    };
    window.addEventListener('wjg:ledger-updated', handleLedgerUpdate);
    return () => window.removeEventListener('wjg:ledger-updated', handleLedgerUpdate);
  }, [refreshData]);

  const mesesDisponibles = useMemo(() => {
    const setMeses = new Set<string>();
    cotizaciones.forEach(c => {
      if (c.fecha && c.fecha.length >= 7) setMeses.add(c.fecha.slice(0, 7));
    });
    ventasExpress.forEach(v => {
      if (v.fecha_venta && v.fecha_venta.length >= 7) setMeses.add(v.fecha_venta.slice(0, 7));
    });
    return Array.from(setMeses).sort().reverse();
  }, [cotizaciones, ventasExpress]);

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

  const tabs: WjgTabOption<AnalyticsSubTab>[] = [
    { id: 'dashboard', label: 'Resumen General & Gráficos', icon: <LayoutDashboard size={15} /> },
    { id: 'bi', label: 'Analítica Dinámica BI', icon: <BarChart3 size={15} /> },
    { id: 'rentabilidad', label: 'Rentabilidad & Simulador', icon: <Calculator size={15} /> },
  ];

  return (
    <div style={{ maxWidth: '1200px', width: '100%', minWidth: 0, overflowX: 'clip', margin: '0 auto', paddingBottom: '60px' }}>
      <div className="section-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="section-title">
            <BarChart3 size={22} color="var(--brand-cyan)" />
            KPIs, Gráficas &amp; Analítica Ejecutiva
          </h2>
          <p className="section-subtitle">
            Visión en tiempo real de ventas facturadas, pipeline por consolidar, horas pico, taller, VIP y simulador de rentabilidad
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <WjgButton
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw size={14} className={loading ? 'spin' : ''} />}
            onClick={refreshData}
          >
            Refrescar Datos
          </WjgButton>
          {onNavigateTab && (
            <WjgButton
              variant="cyan"
              size="sm"
              leftIcon={<Wallet size={14} />}
              onClick={() => onNavigateTab('finanzas')}
            >
              Ir a Libro &amp; Cerrados
            </WjgButton>
          )}
        </div>
      </div>

      <WjgTabs tabs={tabs} activeId={subTab} onChange={setSubTab} />

      {subTab === 'dashboard' && (
        <ExecutiveDashboardTab
          cotizaciones={cotizaciones}
          ventasExpress={ventasExpress}
          ordenes={ordenes}
          cuentasCobro={cuentas}
          abonos={abonos}
          egresos={egresos}
          consumosReales={consumosReales}
          clientes={clientes}
          productosStock={productosStock}
          resinas={resinas}
          filamentos={filamentos}
          cupones={cupones}
        />
      )}

      {subTab === 'bi' && (
        <FinanceBiAnalyticsTab
          cotizaciones={cotizaciones}
          ventasExpress={ventasExpress}
          ordenes={ordenes}
          egresos={egresos}
          consumosReales={consumosReales}
          usuarios={usuarios}
          activeOperator={activeOperator}
          mesesDisponibles={mesesDisponibles}
          productosSugeridos={productosSugeridos}
          onRefresh={refreshData}
        />
      )}

      {subTab === 'rentabilidad' && (
        <RentabilidadSimulatorTab
          cotizaciones={cotizaciones}
          ventasExpress={ventasExpress}
          productosStock={productosStock}
          tarifasTamanos={tarifasTamanos}
          onActualizarPrecioTarifa={onActualizarPrecioTarifa}
          onActualizarPrecioVitrina={onActualizarPrecioVitrina}
        />
      )}
    </div>
  );
};
