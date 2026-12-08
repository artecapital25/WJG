import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  Boxes,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  FileDown,
  GitBranch,
  Printer,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react';
import type {
  ConfiguracionTaller,
  Cotizacion,
  CuentaCobro,
  Filamento,
  Insumo,
  OrdenTrabajo,
  ProductoStock,
  Resina,
  SolicitudInsumo,
  TabType
} from '../../types';
import type { VentaExpress } from '../../types/pos';
import { buildExecutiveKpiReport } from '../../utils/executiveKpiHelper';
import { generarPDFManualGerencialKPI } from '../../services/pdfService';
import { WjgBadge, WjgButton, WjgProgressBar, toast } from '../../components/ui';
import {
  AREA_COLORS,
  KPI_DICTIONARY,
  ROLES_PLAYBOOK,
  WORKFLOW_DIAGRAMS,
  WorkflowDiagramSpec,
  WorkflowNode,
  buildCanvaOutlineText,
  buildPortableManualHtml
} from './data/manualWorkflowsData';

export interface ManagerialManualViewProps {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  cuentas: CuentaCobro[];
  productosStock: ProductoStock[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  solicitudesInsumos: SolicitudInsumo[];
  config: ConfiguracionTaller;
  onNavigateTab?: (tab: TabType) => void;
}

export const ManagerialManualView: React.FC<ManagerialManualViewProps> = ({
  cotizaciones,
  ventasExpress,
  ordenes,
  cuentas,
  productosStock,
  resinas,
  filamentos,
  insumos,
  solicitudesInsumos,
  config,
  onNavigateTab
}) => {
  const [subTab, setSubTab] = useState<'flujos' | 'kpis' | 'guia'>('flujos');
  const [selectedFlowId, setSelectedFlowId] = useState<WorkflowDiagramSpec['id']>('cotizacion_a_caja');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('cot-1');
  const [copiedCanva, setCopiedCanva] = useState(false);

  const kpi = useMemo(
    () =>
      buildExecutiveKpiReport({
        cotizaciones,
        ventasExpress,
        ordenes,
        cuentas,
        productosStock,
        resinas,
        filamentos,
        insumos,
        solicitudesInsumos
      }),
    [cotizaciones, ventasExpress, ordenes, cuentas, productosStock, resinas, filamentos, insumos, solicitudesInsumos]
  );

  const activeFlow = useMemo(
    () => WORKFLOW_DIAGRAMS.find(w => w.id === selectedFlowId) || WORKFLOW_DIAGRAMS[0],
    [selectedFlowId]
  );

  const activeNode: WorkflowNode = useMemo(
    () => activeFlow.nodos.find(n => n.id === selectedNodeId) || activeFlow.nodos[0],
    [activeFlow, selectedNodeId]
  );

  const handleSelectFlow = (flow: WorkflowDiagramSpec) => {
    setSelectedFlowId(flow.id);
    setSelectedNodeId(flow.nodos[0].id);
  };

  const handleDescargarPDF = async () => {
    try {
      await generarPDFManualGerencialKPI(kpi, config);
      toast.success('Manual Gerencial y KPIs descargado en PDF.');
    } catch (e) {
      console.error('Error generando PDF gerencial:', e);
      toast.error('No se pudo exportar el PDF gerencial.');
    }
  };

  const handleDescargarHtmlPortable = () => {
    try {
      const html = buildPortableManualHtml(kpi, config);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Manual_Gerencial_WJGEEKS_${kpi.fechaCorte}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Manual HTML portable descargado.');
    } catch (e) {
      console.error('Error descargando HTML portable:', e);
      toast.error('Error generando el manual HTML.');
    }
  };

  const handleCopiarGuionCanva = () => {
    const texto = buildCanvaOutlineText(kpi);
    navigator.clipboard.writeText(texto);
    setCopiedCanva(true);
    toast.success('Estructura y KPIs copiados para pegar en Canva.');
    setTimeout(() => setCopiedCanva(false), 3000);
  };

  return (
    <div style={{ paddingBottom: '80px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Encabezado Principal */}
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="section-title">
            <BookOpen size={22} color="var(--brand-cyan)" />
            Manual Gerencial, Flujos Dinámicos &amp; KPIs
          </h2>
          <p className="section-subtitle">
            Guía interactiva de procesos por colores, estrategia de cartera a favor de la empresa e indicadores en tiempo real.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <WjgButton variant="cyan" size="sm" leftIcon={<FileDown size={15} />} onClick={handleDescargarPDF}>
            PDF Gerencial
          </WjgButton>
          <WjgButton variant="secondary" size="sm" leftIcon={<Download size={15} />} onClick={handleDescargarHtmlPortable}>
            Manual HTML Portable
          </WjgButton>
          <WjgButton variant="primary" size="sm" leftIcon={<Copy size={14} />} onClick={handleCopiarGuionCanva}>
            {copiedCanva ? '¡Guion Copiado!' : 'Copiar para Canva'}
          </WjgButton>
        </div>
      </div>

      {/* Selector de Subpestañas */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <WjgButton
          variant={subTab === 'flujos' ? 'cyan' : 'secondary'}
          size="sm"
          leftIcon={<GitBranch size={15} />}
          onClick={() => setSubTab('flujos')}
        >
          Flujos Dinámicos (4 Rutas)
        </WjgButton>
        <WjgButton
          variant={subTab === 'kpis' ? 'cyan' : 'secondary'}
          size="sm"
          leftIcon={<BarChart3 size={15} />}
          onClick={() => setSubTab('kpis')}
        >
          KPIs Gerenciales en Vivo
        </WjgButton>
        <WjgButton
          variant={subTab === 'guia' ? 'cyan' : 'secondary'}
          size="sm"
          leftIcon={<ShieldCheck size={15} />}
          onClick={() => setSubTab('guia')}
        >
          Roles, Cartera &amp; Diccionario KPI
        </WjgButton>
      </div>

      {/* SUBPESTAÑA 1: DIAGRAMAS DE FLUJO DINÁMICOS CON COLORES Y FLECHAS */}
      {subTab === 'flujos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Selector de los 4 Flujos */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            {WORKFLOW_DIAGRAMS.map(flow => {
              const active = flow.id === activeFlow.id;
              return (
                <button
                  key={flow.id}
                  type="button"
                  onClick={() => handleSelectFlow(flow)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    background: active ? 'rgba(56, 189, 248, 0.14)' : 'rgba(13, 19, 31, 0.85)',
                    border: active ? '1.5px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: active ? '#38bdf8' : '#fff', marginBottom: '3px' }}>
                    {flow.titulo}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                    {flow.subtitulo}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Leyenda de colores */}
          <div className="glass-card" style={{ margin: 0, padding: '12px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <div>
                <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#fff' }}>{activeFlow.titulo}</div>
                <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                  🎯 <strong>Objetivo Gerencial:</strong> {activeFlow.objetivoGerencial}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {Object.entries(AREA_COLORS).map(([k, meta]) => (
                  <span
                    key={k}
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: meta.bg,
                      color: meta.color,
                      border: `1px solid ${meta.border}`
                    }}
                  >
                    ● {meta.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Lienzo Dinámico de Nodos y Flechas */}
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                gap: '10px',
                overflowX: 'auto',
                padding: '12px 4px'
              }}
            >
              {activeFlow.nodos.map((node, idx) => {
                const isSelected = node.id === activeNode.id;
                return (
                  <React.Fragment key={node.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedNodeId(node.id)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedNodeId(node.id);
                      }}
                      style={{
                        minWidth: '215px',
                        maxWidth: '240px',
                        flex: '1 0 215px',
                        padding: '12px',
                        borderRadius: '12px',
                        background: isSelected ? node.bg : 'rgba(19, 28, 46, 0.92)',
                        border: `${isSelected ? '2px' : '1px'} solid ${node.color}`,
                        boxShadow: isSelected ? `0 0 18px ${node.color}44` : 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '8px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <span style={{ fontSize: '0.69rem', fontWeight: 900, color: node.color }}>{node.paso}</span>
                          <span
                            style={{
                              fontSize: '0.66rem',
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: '6px',
                              background: 'rgba(15, 23, 42, 0.7)',
                              color: '#e2e8f0',
                              border: `1px solid ${node.border}`
                            }}
                          >
                            👤 {node.rol}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#fff', marginBottom: '4px' }}>
                          {node.titulo}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: '#cbd5e1', lineHeight: 1.35 }}>
                          {node.subtitulo}
                        </div>
                      </div>

                      {node.decisionBifurcacion && (
                        <div
                          style={{
                            padding: '6px 8px',
                            borderRadius: '8px',
                            background: 'rgba(15, 23, 42, 0.7)',
                            border: '1px dashed rgba(56, 189, 248, 0.4)',
                            fontSize: '0.68rem',
                            color: '#e2e8f0'
                          }}
                        >
                          <div style={{ fontWeight: 800, color: '#38bdf8' }}>🔀 {node.decisionBifurcacion.condicion}</div>
                          <div>✅ {node.decisionBifurcacion.rutaSi}</div>
                          <div style={{ color: '#fca5a5' }}>⚠️ {node.decisionBifurcacion.rutaNo}</div>
                        </div>
                      )}

                      <div style={{ fontSize: '0.68rem', fontWeight: 700, color: node.color }}>
                        📊 {node.kpiImpactado}
                      </div>
                    </div>

                    {idx < activeFlow.nodos.length - 1 && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38bdf8', flexShrink: 0 }}>
                        <ArrowRight size={22} />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Inspector Gerencial del Paso Seleccionado */}
            <div
              style={{
                marginTop: '10px',
                padding: '14px 16px',
                borderRadius: '12px',
                background: 'rgba(7, 10, 16, 0.85)',
                border: `1px solid ${activeNode.border}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '14px',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ flex: 1, minWidth: '250px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 900, color: activeNode.color }}>
                    {activeNode.paso} • RESPONSABLE: {activeNode.rol.toUpperCase()}
                  </span>
                  <WjgBadge variant="info">📊 KPI: {activeNode.kpiImpactado}</WjgBadge>
                </div>
                <h4 style={{ margin: '0 0 6px 0', color: '#fff', fontSize: '1rem', fontWeight: 800 }}>
                  {activeNode.titulo}
                </h4>
                <p style={{ margin: '0 0 8px 0', fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                  {activeNode.descripcionGerencial}
                </p>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                  🗄️ Tablas Supabase sincronizadas: <strong style={{ color: '#e2e8f0' }}>{activeNode.tablasSupabase.join(', ')}</strong>
                </div>
              </div>

              {activeNode.tabDestino && onNavigateTab && (
                <WjgButton
                  variant="cyan"
                  size="sm"
                  rightIcon={<ExternalLink size={14} />}
                  onClick={() => onNavigateTab(activeNode.tabDestino!)}
                >
                  Ir al módulo en vivo
                </WjgButton>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBPESTAÑA 2: KPIS GERENCIALES COMPLETOS EN VIVO */}
      {subTab === 'kpis' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Fila 1: KPIs Financieros y Cartera */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div className="glass-card" style={{ margin: 0, padding: '16px', borderColor: 'rgba(56, 189, 248, 0.35)' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <DollarSign size={15} />
                <span>INGRESOS FACTURADOS</span>
              </div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: 900, color: '#fff', margin: '6px 0' }}>
                ${kpi.ingresosPagos.totalFacturado.toLocaleString('es-CO')} COP
              </div>
              <WjgProgressBar
                percent={kpi.ingresosPagos.tasaRecaudoPct}
                label="Tasa de Recaudo"
                rightText={`${kpi.ingresosPagos.tasaRecaudoPct}% ($${kpi.ingresosPagos.totalRecaudado.toLocaleString('es-CO')})`}
                size="sm"
              />
            </div>

            <div className="glass-card" style={{ margin: 0, padding: '16px', borderColor: 'rgba(245, 158, 11, 0.35)' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={15} />
                <span>CARTERA &amp; FIADOS</span>
              </div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: 900, color: '#fbbf24', margin: '6px 0' }}>
                ${kpi.ingresosPagos.totalPorCobrar.toLocaleString('es-CO')} COP
              </div>
              <div style={{ fontSize: '0.74rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                • Fiado / Crédito: <strong style={{ color: '#d8b4fe' }}>${kpi.ingresosPagos.totalFiadosCOP.toLocaleString('es-CO')}</strong> ({kpi.ingresosPagos.cantidadFiados})<br />
                • Vencidos / Hoy: <strong style={{ color: '#f87171' }}>{kpi.ingresosPagos.cobrosVencidosCount}</strong> (${kpi.ingresosPagos.cobrosVencidosCOP.toLocaleString('es-CO')})
              </div>
            </div>

            <div className="glass-card" style={{ margin: 0, padding: '16px', borderColor: 'rgba(168, 85, 247, 0.35)' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#c084fc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Printer size={15} />
                <span>TALLER, FALTANTES &amp; RADAR</span>
              </div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: 900, color: '#fff', margin: '6px 0' }}>
                {kpi.produccionFaltantes.colaImpresionJuan} en Cola
              </div>
              <div style={{ fontSize: '0.74rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                • Faltantes entrega POS: <strong>{kpi.produccionFaltantes.unidadesFaltantesEntregaPOS} und.</strong> ({kpi.produccionFaltantes.entregasParcialesActivas} parciales)<br />
                • Modelados Germán: <strong>{kpi.produccionFaltantes.modeladosPendientesGerman}</strong> • Detenidos &gt;3d: <strong style={{ color: '#f87171' }}>{kpi.produccionFaltantes.otsEstancadas3d + kpi.produccionFaltantes.cotizacionesHuerfanas3d + kpi.produccionFaltantes.posEstancadas3d}</strong>
              </div>
            </div>

            <div className="glass-card" style={{ margin: 0, padding: '16px', borderColor: 'rgba(16, 185, 129, 0.35)' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Boxes size={15} />
                <span>INVENTARIO &amp; BODEGA</span>
              </div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: 900, color: '#34d399', margin: '6px 0' }}>
                ${kpi.inventario.valorInventarioVitrinaCOP.toLocaleString('es-CO')} COP
              </div>
              <div style={{ fontSize: '0.74rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                • Vitrina agotados: <strong style={{ color: kpi.inventario.productosAgotados > 0 ? '#f87171' : '#34d399' }}>{kpi.inventario.productosAgotados}</strong> • Bajos: <strong>{kpi.inventario.productosStockBajo}</strong><br />
                • Resinas/Filam &lt;=200g: <strong>{kpi.inventario.resinasCriticas + kpi.inventario.filamentosCriticos}</strong> • S.O.S abiertas: <strong>{kpi.inventario.solicitudesSOSAbiertas}</strong>
              </div>
            </div>
          </div>

          {/* Fila 2: Recaudo por Métodos de Pago y Comparativa por Responsable */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
            <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
              <h3 style={{ margin: '0 0 10px 0', fontSize: '0.95rem', fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Users size={16} color="var(--brand-cyan)" />
                <span>Desempeño por Responsable Comercial</span>
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8' }}>
                      <th style={{ textAlign: 'left', padding: '6px' }}>Responsable</th>
                      <th style={{ textAlign: 'center', padding: '6px' }}>Cot / POS</th>
                      <th style={{ textAlign: 'right', padding: '6px' }}>Facturado</th>
                      <th style={{ textAlign: 'right', padding: '6px' }}>Por Cobrar</th>
                      <th style={{ textAlign: 'center', padding: '6px' }}>&gt;3d</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(['Germán', 'Wendy', 'Juan', 'Sin asignar'] as const).map(k => {
                      const r = kpi.porResponsable[k];
                      return (
                        <tr key={k} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <td style={{ padding: '7px 6px', fontWeight: 700, color: '#fff' }}>{r.nombre}</td>
                          <td style={{ padding: '7px 6px', textAlign: 'center', color: '#cbd5e1' }}>{r.cotizacionesCount} / {r.posCount}</td>
                          <td style={{ padding: '7px 6px', textAlign: 'right', color: '#38bdf8' }}>${r.facturadoCOP.toLocaleString('es-CO')}</td>
                          <td style={{ padding: '7px 6px', textAlign: 'right', color: r.porCobrarCOP > 0 ? '#fbbf24' : '#34d399' }}>
                            ${r.porCobrarCOP.toLocaleString('es-CO')}
                          </td>
                          <td style={{ padding: '7px 6px', textAlign: 'center', fontWeight: 800, color: r.estancados3d > 0 ? '#f87171' : '#34d399' }}>
                            {r.estancados3d}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
              <h3 style={{ margin: '0 0 10px 0', fontSize: '0.95rem', fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={16} color="#34d399" />
                <span>Top Productos &amp; Faltantes de Entrega</span>
              </h3>
              {kpi.productos.topProductos.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Aún no hay productos facturados o vendidos.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8' }}>
                        <th style={{ textAlign: 'left', padding: '6px' }}>Producto</th>
                        <th style={{ textAlign: 'center', padding: '6px' }}>Und.</th>
                        <th style={{ textAlign: 'center', padding: '6px' }}>Faltan</th>
                        <th style={{ textAlign: 'right', padding: '6px' }}>Ingresos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {kpi.productos.topProductos.map(p => (
                        <tr key={p.nombre} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <td style={{ padding: '7px 6px', fontWeight: 700, color: '#fff' }}>
                            {p.nombre} <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>({p.origen})</span>
                          </td>
                          <td style={{ padding: '7px 6px', textAlign: 'center', color: '#cbd5e1' }}>{p.unidades}</td>
                          <td style={{ padding: '7px 6px', textAlign: 'center', color: p.pendientes > 0 ? '#fbbf24' : '#34d399', fontWeight: 700 }}>
                            {p.pendientes}
                          </td>
                          <td style={{ padding: '7px 6px', textAlign: 'right', color: '#34d399', fontWeight: 700 }}>
                            ${p.ingresosCOP.toLocaleString('es-CO')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Fila 3: Top Deudores y Medios de Pago */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
            <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
              <h3 style={{ margin: '0 0 10px 0', fontSize: '0.95rem', fontWeight: 800, color: '#fbbf24' }}>
                💰 Cartera Prioritaria (Top Deudores)
              </h3>
              {kpi.cartera.topDeudores.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: '#34d399' }}>✅ Cartera 100% al día sin saldos pendientes.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {kpi.cartera.topDeudores.map(d => (
                    <div
                      key={d.cliente + d.documentos.join(',')}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: 'rgba(15, 23, 42, 0.55)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        fontSize: '0.78rem'
                      }}
                    >
                      <div>
                        <strong style={{ color: '#fff' }}>{d.cliente}</strong>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {d.documentos.join(', ')} {d.fechaMasProxima ? `• Paga: ${d.fechaMasProxima}` : ''}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <strong style={{ color: d.esFiado ? '#d8b4fe' : '#fbbf24' }}>
                          ${d.saldoPendienteCOP.toLocaleString('es-CO')}
                        </strong>
                        {d.esFiado && <div style={{ fontSize: '0.66rem', color: '#d8b4fe' }}>🤝 Fiado</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
              <h3 style={{ margin: '0 0 10px 0', fontSize: '0.95rem', fontWeight: 800, color: '#38bdf8' }}>
                📲 Recaudo por Medio de Pago
              </h3>
              {kpi.ingresosPagos.metodosPago.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Sin abonos registrados aún.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {kpi.ingresosPagos.metodosPago.map(m => (
                    <div
                      key={m.metodo}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: 'rgba(15, 23, 42, 0.55)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        fontSize: '0.8rem'
                      }}
                    >
                      <span style={{ color: '#e2e8f0', fontWeight: 700 }}>
                        {m.metodo} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({m.transacciones} mov.)</span>
                      </span>
                      <strong style={{ color: '#34d399' }}>${m.recaudadoCOP.toLocaleString('es-CO')} COP</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBPESTAÑA 3: GUÍA GERENCIAL, PLAYBOOK DE ROLES Y DICCIONARIO KPI */}
      {subTab === 'guia' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Playbook Roles */}
          <div className="glass-card" style={{ margin: 0, padding: '18px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '1.02rem', fontWeight: 800, color: '#fff' }}>
              👥 Manual Operativo por Integrante (Germán, Wendy y Juan)
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {ROLES_PLAYBOOK.map(rol => (
                <div
                  key={rol.nombre}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'rgba(15, 23, 42, 0.6)',
                    borderLeft: `4px solid ${rol.color}`,
                    borderTop: '1px solid rgba(255,255,255,0.07)',
                    borderRight: '1px solid rgba(255,255,255,0.07)',
                    borderBottom: '1px solid rgba(255,255,255,0.07)'
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: rol.color, marginBottom: '8px' }}>
                    {rol.nombre}
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.79rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                    {rol.responsabilidades.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Diccionario KPI */}
          <div className="glass-card" style={{ margin: 0, padding: '18px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '1.02rem', fontWeight: 800, color: '#38bdf8' }}>
              📊 Diccionario Gerencial de KPIs — Cómo leer cada indicador para decidir
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '12px' }}>
              {KPI_DICTIONARY.map(item => (
                <div
                  key={item.nombre}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(19, 28, 46, 0.85)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                    fontSize: '0.78rem'
                  }}
                >
                  <strong style={{ color: '#fff', fontSize: '0.88rem' }}>{item.nombre}</strong>
                  <div style={{ color: '#94a3b8' }}>
                    <strong>Fórmula:</strong> {item.formula}
                  </div>
                  <div style={{ color: '#34d399', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle2 size={13} />
                    <span>Meta: {item.meta}</span>
                  </div>
                  <div style={{ color: '#fca5a5' }}>
                    🚨 Alerta: {item.alerta}
                  </div>
                  <div style={{ color: '#38bdf8', display: 'flex', alignItems: 'flex-start', gap: '4px' }}>
                    <ArrowDown size={13} style={{ marginTop: '2px', flexShrink: 0 }} />
                    <span><strong>Acción:</strong> {item.decision}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagerialManualView;
