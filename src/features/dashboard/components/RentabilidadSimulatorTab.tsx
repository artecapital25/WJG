import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, DollarSign, Layers, Sparkles, TrendingUp } from 'lucide-react';
import {
  WjgBadge,
  WjgButton,
  WjgNumberInput,
  WjgSearchInput,
  WjgSelect,
  WjgStatCard,
  toast,
} from '../../../components/ui';
import type { Cotizacion, ProductoStock, TarifaTamano } from '../../../types';
import type { VentaExpress } from '../../../types/pos';
import { isConfirmedSaleEstado } from '../../../utils/financeAnalyticsHelper';
import { normalizeVentaItems } from '../../../utils/posItemsHelper';
import { getBogotaDateString } from '../../../utils/processRadarHelper';

interface RentabilidadSimulatorTabProps {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  productosStock: ProductoStock[];
  tarifasTamanos: TarifaTamano[];
  onActualizarPrecioTarifa?: (tarifa: TarifaTamano) => void;
  onActualizarPrecioVitrina?: (producto: ProductoStock) => void;
}

interface CatalogSimItem {
  id: string;
  source: 'tarifa' | 'vitrina';
  nombre: string;
  categoria: string;
  precioActual: number;
  costoEstimado: number;
  rawTarifa?: TarifaTamano;
  rawProducto?: ProductoStock;
}

export const RentabilidadSimulatorTab: React.FC<RentabilidadSimulatorTabProps> = ({
  cotizaciones,
  ventasExpress,
  productosStock,
  tarifasTamanos,
  onActualizarPrecioTarifa,
  onActualizarPrecioVitrina,
}) => {
  const defaultMonth = getBogotaDateString(new Date()).slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [margenObjetivoPct, setMargenObjetivoPct] = useState<number>(45);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<'todos' | 'tarifa' | 'vitrina'>('todos');
  const [editableCostos, setEditableCostos] = useState<Record<string, number>>({});

  // Opciones de mes disponibles (últimos 12 meses + meses con ventas/cotizaciones)
  const monthOptions = useMemo(() => {
    const months = new Set<string>([defaultMonth]);
    ventasExpress.forEach(v => {
      if (v.fecha_venta) months.add(v.fecha_venta.slice(0, 7));
    });
    cotizaciones.forEach(c => {
      if (c.fecha) months.add(c.fecha.slice(0, 7));
    });
    return Array.from(months)
      .sort((a, b) => b.localeCompare(a))
      .map(m => ({ value: m, label: m === defaultMonth ? `${m} (Mes actual)` : m }));
  }, [defaultMonth, ventasExpress, cotizaciones]);

  // Ventas reales y rentabilidad por producto en el mes seleccionado
  const monthlyStats = useMemo(() => {
    let ingresosMes = 0;
    let costosMes = 0;
    const itemStats = new Map<string, { nombre: string; origen: string; qty: number; ingresos: number; costos: number }>();

    for (const v of ventasExpress) {
      if (!(v.fecha_venta || '').startsWith(selectedMonth)) continue;
      if (String(v.estado_pago || '').toLowerCase().includes('cancel')) continue;
      const totalV = Math.max(0, Number(v.total) || 0);
      ingresosMes += totalV;

      const items = normalizeVentaItems(v);
      for (const it of items) {
        const key = (it.nombre_producto || v.nombre_producto || 'POS').trim().toLowerCase();
        const prev = itemStats.get(key) || {
          nombre: it.nombre_producto || v.nombre_producto || 'POS',
          origen: 'POS Express',
          qty: 0,
          ingresos: 0,
          costos: 0,
        };
        const sub = Number(it.subtotal) || totalV;
        const estimatedCost = Math.round(sub * 0.45);
        costosMes += estimatedCost;
        prev.qty += Number(it.cantidad) || 1;
        prev.ingresos += sub;
        prev.costos += estimatedCost;
        itemStats.set(key, prev);
      }
    }

    for (const c of cotizaciones) {
      if (!(c.fecha || '').startsWith(selectedMonth)) continue;
      if (!isConfirmedSaleEstado(c.estado)) continue;
      const totalC = Math.max(0, Number(c.total) || 0);
      const costoTaller = Math.max(0, Number(c.costo_total_taller) || 0);
      ingresosMes += totalC;
      costosMes += costoTaller;

      const items = c.items || [];
      const sumPrices = items.reduce((s, i) => s + (Number(i.precio_total) || 0), 0);
      for (const it of items) {
        const key = (it.nombre_item || 'Pieza 3D').trim().toLowerCase();
        const prev = itemStats.get(key) || {
          nombre: it.nombre_item || 'Pieza 3D',
          origen: 'Cotización 3D',
          qty: 0,
          ingresos: 0,
          costos: 0,
        };
        const rev = Number(it.precio_total) || 0;
        const unitBase = Number(it.costo_base_produccion) || 0;
        const qty = Number(it.cantidad) || 1;
        const itemCost = unitBase > 0
          ? unitBase * qty
          : (sumPrices > 0 ? Math.round((rev / sumPrices) * costoTaller) : 0);
        prev.qty += qty;
        prev.ingresos += rev;
        prev.costos += itemCost;
        itemStats.set(key, prev);
      }
    }

    const utilidadMes = ingresosMes - costosMes;
    const margenMesPct = ingresosMes > 0 ? (utilidadMes / ingresosMes) * 100 : 0;
    const ranking = Array.from(itemStats.values()).sort((a, b) => (b.ingresos - b.costos) - (a.ingresos - a.costos));

    return {
      ingresosMes: Math.round(ingresosMes),
      costosMes: Math.round(costosMes),
      utilidadMes: Math.round(utilidadMes),
      margenMesPct,
      ranking,
    };
  }, [cotizaciones, ventasExpress, selectedMonth]);

  // Catálogo unificado para simulación de precios (Tarifario + Vitrina Stock)
  const catalogSimItems = useMemo<CatalogSimItem[]>(() => {
    const out: CatalogSimItem[] = [];

    tarifasTamanos.forEach(t => {
      const precio = Number(t.precio_sugerido ?? t.precio_cop ?? 0);
      const nombre = t.nombre || (t.altura_cm ? `Figura ${t.altura_cm} cm` : t.descripcion || 'Tarifa 3D');
      const costoBase = editableCostos[`tarifa_${t.id}`] ?? Math.round(precio * 0.42);
      out.push({
        id: `tarifa_${t.id}`,
        source: 'tarifa',
        nombre,
        categoria: t.categoria_slug || 'Tarifario 3D',
        precioActual: precio,
        costoEstimado: costoBase,
        rawTarifa: t,
      });
    });

    productosStock.forEach(p => {
      const precio = Number(p.precio_unitario) || 0;
      const costoBase = editableCostos[`vitrina_${p.id}`] ?? Math.round(precio * 0.45);
      out.push({
        id: `vitrina_${p.id}`,
        source: 'vitrina',
        nombre: p.nombre,
        categoria: p.categoria || 'Vitrina Stock',
        precioActual: precio,
        costoEstimado: costoBase,
        rawProducto: p,
      });
    });

    return out.filter(it => {
      if (sourceFilter !== 'todos' && it.source !== sourceFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return it.nombre.toLowerCase().includes(q) || it.categoria.toLowerCase().includes(q);
      }
      return true;
    });
  }, [tarifasTamanos, productosStock, editableCostos, sourceFilter, searchQuery]);

  const safeMarginRatio = Math.min(0.95, Math.max(0.05, (Number(margenObjetivoPct) || 40) / 100));

  const handleApplySuggestedPrice = (item: CatalogSimItem, suggestedPrice: number) => {
    if (item.source === 'tarifa' && item.rawTarifa && onActualizarPrecioTarifa) {
      onActualizarPrecioTarifa({
        ...item.rawTarifa,
        precio_sugerido: suggestedPrice,
        precio_cop: suggestedPrice,
      });
      toast.success(`Tarifa "${item.nombre}" actualizada a $${suggestedPrice.toLocaleString('es-CO')}`);
      return;
    }
    if (item.source === 'vitrina' && item.rawProducto && onActualizarPrecioVitrina) {
      onActualizarPrecioVitrina({
        ...item.rawProducto,
        precio_unitario: suggestedPrice,
      });
      toast.success(`Producto "${item.nombre}" actualizado a $${suggestedPrice.toLocaleString('es-CO')}`);
      return;
    }
    toast.info('Actualización de catálogo disponible para administradores en sesión activa.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Controles y KPIs Mensuales */}
      <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={18} color="#34d399" />
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Rentabilidad Real &amp; Simulador de Márgenes
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Analiza margen bruto por mes y recalcula precios sugeridos sobre costo real (estilo LimpiezaRR)
              </p>
            </div>
          </div>
          <div style={{ minWidth: '180px' }}>
            <WjgSelect
              compact
              value={selectedMonth}
              onChange={setSelectedMonth}
              options={monthOptions}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
          <WjgStatCard
            label={`Facturado (${selectedMonth})`}
            value={`$${monthlyStats.ingresosMes.toLocaleString('es-CO')}`}
            accentColor="#38bdf8"
            icon={<DollarSign size={15} />}
          />
          <WjgStatCard
            label="Costo Taller / Base"
            value={`$${monthlyStats.costosMes.toLocaleString('es-CO')}`}
            accentColor="#fbbf24"
            icon={<Layers size={15} />}
          />
          <WjgStatCard
            label="Utilidad Operativa"
            value={`$${monthlyStats.utilidadMes.toLocaleString('es-CO')}`}
            accentColor={monthlyStats.utilidadMes >= 0 ? '#34d399' : '#f87171'}
            icon={<TrendingUp size={15} />}
          />
          <WjgStatCard
            label="Margen Bruto Promedio"
            value={`${monthlyStats.margenMesPct.toFixed(1)}%`}
            subtitle={monthlyStats.margenMesPct >= 40 ? 'Saludable (>= 40%)' : 'Revisar precios'}
            accentColor={monthlyStats.margenMesPct >= 40 ? '#10b981' : '#f59e0b'}
            icon={<Sparkles size={15} />}
          />
        </div>
      </div>

      {/* Tabla de Rentabilidad por Producto del Mes */}
      <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
        <h4 style={{ margin: '0 0 10px 0', fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-main)' }}>
          Rentabilidad Facturada por Producto — {selectedMonth} ({monthlyStats.ranking.length})
        </h4>
        {monthlyStats.ranking.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '0.82rem' }}>
            No hay ventas confirmadas registradas para {selectedMonth}.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>Producto / Pieza</th>
                  <th style={{ padding: '8px' }}>Origen</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Uds</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Ingresos</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Costo Est.</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Utilidad</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Margen %</th>
                </tr>
              </thead>
              <tbody>
                {monthlyStats.ranking.slice(0, 20).map((row, idx) => {
                  const util = row.ingresos - row.costos;
                  const pct = row.ingresos > 0 ? (util / row.ingresos) * 100 : 0;
                  return (
                    <tr key={`${row.nombre}-${idx}`} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>{row.nombre}</td>
                      <td style={{ padding: '8px', color: 'var(--text-muted)' }}>{row.origen}</td>
                      <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right' }}>{row.qty}</td>
                      <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right', color: '#38bdf8', fontWeight: 700 }}>
                        ${Math.round(row.ingresos).toLocaleString('es-CO')}
                      </td>
                      <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right', color: '#fbbf24' }}>
                        ${Math.round(row.costos).toLocaleString('es-CO')}
                      </td>
                      <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right', color: util >= 0 ? '#34d399' : '#f87171', fontWeight: 800 }}>
                        ${Math.round(util).toLocaleString('es-CO')}
                      </td>
                      <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right' }}>
                        <WjgBadge variant={pct >= 40 ? 'success' : pct >= 25 ? 'warning' : 'danger'}>
                          {pct.toFixed(1)}%
                        </WjgBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Simulador Interactivo de Precios sobre Catálogo y Vitrina */}
      <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calculator size={18} color="#38bdf8" />
            <div>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Simulador de Márgenes sobre Catálogo ({catalogSimItems.length} ítems)
              </h4>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Ajusta el costo estimado en vivo y aplica en 1 clic el precio sugerido para cumplir tu margen objetivo
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>Margen objetivo (%):</span>
              <WjgNumberInput
                value={margenObjetivoPct}
                onChange={v => setMargenObjetivoPct(Math.max(5, Math.min(90, v)))}
                min={5}
                max={90}
                style={{ width: '90px' }}
              />
            </div>
            <WjgSelect
              compact
              value={sourceFilter}
              onChange={v => setSourceFilter(v as 'todos' | 'tarifa' | 'vitrina')}
              options={[
                { value: 'todos', label: 'Todo el catálogo' },
                { value: 'tarifa', label: 'Solo Tarifario 3D' },
                { value: 'vitrina', label: 'Solo Vitrina Stock' },
              ]}
            />
            <WjgSearchInput
              compact
              placeholder="Buscar ítem..."
              value={searchQuery}
              onChange={setSearchQuery}
              style={{ width: '200px' }}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', textAlign: 'left' }}>
                <th style={{ padding: '8px' }}>Ítem</th>
                <th style={{ padding: '8px' }}>Origen</th>
                <th style={{ padding: '8px', width: '150px' }}>Costo Est. (COP)</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Precio Actual</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Margen Actual</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Sugerido ({margenObjetivoPct}%)</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {catalogSimItems.slice(0, 30).map(item => {
                const suggestedPrice = Math.ceil((item.costoEstimado / (1 - safeMarginRatio)) / 500) * 500;
                const currentMargin = item.precioActual > 0 ? ((item.precioActual - item.costoEstimado) / item.precioActual) * 100 : 0;
                const needsRaise = suggestedPrice > item.precioActual;

                return (
                  <tr key={item.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>
                      <div>{item.nombre}</div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>{item.categoria}</div>
                    </td>
                    <td style={{ padding: '8px' }}>
                      <WjgBadge variant={item.source === 'tarifa' ? 'info' : 'purple'}>
                        {item.source === 'tarifa' ? 'Tarifario' : 'Vitrina'}
                      </WjgBadge>
                    </td>
                    <td style={{ padding: '6px 8px' }}>
                      <WjgNumberInput
                        value={item.costoEstimado}
                        onChange={val => setEditableCostos(prev => ({ ...prev, [item.id]: Math.max(0, val) }))}
                        min={0}
                      />
                    </td>
                    <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right', fontWeight: 700 }}>
                      ${item.precioActual.toLocaleString('es-CO')}
                    </td>
                    <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right' }}>
                      <WjgBadge variant={currentMargin >= margenObjetivoPct ? 'success' : currentMargin >= 25 ? 'warning' : 'danger'}>
                        {currentMargin.toFixed(1)}%
                      </WjgBadge>
                    </td>
                    <td className="tabular-nums" style={{ padding: '8px', textAlign: 'right', fontWeight: 800, color: needsRaise ? '#fbbf24' : '#34d399' }}>
                      ${suggestedPrice.toLocaleString('es-CO')}
                    </td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>
                      {needsRaise ? (
                        <WjgButton
                          size="sm"
                          variant="cyan"
                          onClick={() => handleApplySuggestedPrice(item, suggestedPrice)}
                        >
                          Aplicar ${suggestedPrice.toLocaleString('es-CO')}
                        </WjgButton>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#34d399', fontWeight: 700 }}>
                          <CheckCircle2 size={13} /> Óptimo
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
