import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Edit3,
  ExternalLink,
  FileDown,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  Truck
} from 'lucide-react';
import type {
  Cliente,
  ConfiguracionTaller,
  Cotizacion,
  OrdenTrabajo,
  TabType,
  VentaExpress
} from '../../../types';
import { ensureValidUuid } from '../../../services/cloudSync/syncShared';
import { formatWhatsAppPhone, openWhatsApp } from '../../../services/whatsappService';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgConfirmModal,
  WjgEmptyState,
  WjgModal,
  WjgNumberInput,
  WjgSearchInput,
  WjgSectionHeader,
  WjgSelect,
  WjgStatCard,
  WjgSwitch,
  WjgTextArea,
  WjgTextInput,
  toast
} from '../../../components/ui';
import type {
  EnvioNacional,
  EstadoEnvioNacional,
  OrigenEnvioTipo,
  QuienPagaFlete
} from '../types/envios.types';
import {
  buildTrackingUrl,
  buildWhatsAppGuiaMessage,
  deleteEnvioCloud,
  ESTADOS_ENVIO_NACIONAL,
  fetchEnviosCloud,
  getNextEstadoEnvio,
  loadEnviosLocal,
  QUIEN_PAGA_FLETE_OPTIONS,
  saveEnvioCloud,
  saveEnviosLocal,
  TRANSPORTADORAS_NACIONALES
} from '../services/enviosService';
import { descargarRotuloFragilPDF } from '../services/rotuloFragilPdfService';

export interface EnviosNacionalesViewProps {
  clientes: Cliente[];
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  config: ConfiguracionTaller;
  activeOperator?: string;
  onNavigateTab?: (tab: TabType) => void;
}

const createEmptyEnvio = (activeOperator?: string): EnvioNacional => ({
  id: ensureValidUuid(),
  origen_tipo: 'manual',
  referencia_doc: '',
  destinatario_nombre: '',
  destinatario_telefono: '',
  destinatario_nit_cc: '',
  ciudad_destino: '',
  departamento_destino: '',
  direccion_destino: '',
  transportadora: 'Interrapidísimo',
  numero_guia: '',
  url_rastreo: '',
  estado: 'Por Empacar',
  costo_flete: 0,
  quien_paga_flete: 'Contraentrega',
  es_fragil: true,
  peso_kg: undefined,
  dimensiones_cm: '',
  contenido_resumen: 'Figuras impresas en 3D — Material delicado',
  notas: '',
  creado_por: activeOperator || 'Equipo'
});

function getEstadoBadgeVariant(estado: EstadoEnvioNacional): 'warning' | 'info' | 'success' | 'danger' | 'neutral' {
  if (estado === 'Entregado') return 'success';
  if (estado === 'Novedad') return 'danger';
  if (estado === 'Por Empacar') return 'warning';
  if (estado === 'Despachado' || estado === 'En Tránsito') return 'info';
  return 'neutral';
}

export const EnviosNacionalesView: React.FC<EnviosNacionalesViewProps> = ({
  clientes,
  cotizaciones,
  ventasExpress,
  ordenes,
  config,
  activeOperator
}) => {
  const [envios, setEnvios] = useState<EnvioNacional[]>(() => loadEnviosLocal());
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroTransportadora, setFiltroTransportadora] = useState<string>('todas');

  const [modalOpen, setModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<EnvioNacional>(() => createEmptyEnvio(activeOperator));
  const [envioAEliminar, setEnvioAEliminar] = useState<EnvioNacional | null>(null);

  const syncFromCloud = async (silent = false) => {
    setSyncing(true);
    try {
      const remotos = await fetchEnviosCloud();
      if (remotos !== null) {
        setEnvios(remotos);
        saveEnviosLocal(remotos);
        if (!silent) toast.success('Envíos sincronizados desde Supabase.');
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    void syncFromCloud(true);
  }, []);

  const pedidosVinculables = useMemo(() => {
    const opts: Array<{ value: string; label: string; tipo: OrigenEnvioTipo; id: string }> = [
      { value: '', label: '— Sin vincular (envío manual) —', tipo: 'manual', id: '' }
    ];
    ventasExpress.slice(0, 40).forEach(v => {
      opts.push({
        value: `pos:${v.id}`,
        label: `POS ${v.numero_venta} • ${v.cliente_nombre} • ${v.nombre_producto}`,
        tipo: 'pos',
        id: v.id
      });
    });
    cotizaciones.slice(0, 40).forEach(c => {
      opts.push({
        value: `cotizacion:${c.id}`,
        label: `COT ${c.numero_cot} • ${c.cliente?.nombre || 'Cliente'}`,
        tipo: 'cotizacion',
        id: c.id
      });
    });
    ordenes.slice(0, 40).forEach(o => {
      opts.push({
        value: `ot:${o.id}`,
        label: `${o.numero_ot} • ${o.cliente_nombre} • ${o.item_nombre}`,
        tipo: 'ot',
        id: o.id
      });
    });
    return opts;
  }, [ventasExpress, cotizaciones, ordenes]);

  const handleVincularPedido = (key: string) => {
    if (!key) {
      setDraft(prev => ({ ...prev, origen_tipo: 'manual', origen_id: undefined }));
      return;
    }
    const [tipo, id] = key.split(':');
    if (tipo === 'pos') {
      const v = ventasExpress.find(x => x.id === id);
      if (!v) return;
      setDraft(prev => ({
        ...prev,
        origen_tipo: 'pos',
        origen_id: v.id,
        referencia_doc: v.numero_venta,
        cliente_id: v.cliente_id,
        destinatario_nombre: v.cliente_nombre,
        destinatario_telefono: v.cliente_telefono || '',
        destinatario_nit_cc: v.cliente_nit_cc || '',
        contenido_resumen: `${v.nombre_producto} (Empaque frágil 3D)`
      }));
    } else if (tipo === 'cotizacion') {
      const c = cotizaciones.find(x => x.id === id);
      if (!c) return;
      const itemsTxt = (c.items || []).map(i => `${i.nombre_item} x${i.cantidad}`).join(', ');
      setDraft(prev => ({
        ...prev,
        origen_tipo: 'cotizacion',
        origen_id: c.id,
        referencia_doc: c.numero_cot,
        cliente_id: c.cliente?.id,
        destinatario_nombre: c.cliente?.nombre || '',
        destinatario_telefono: c.cliente?.telefono || '',
        destinatario_nit_cc: c.cliente?.nit_cc || '',
        contenido_resumen: itemsTxt || 'Piezas impresas en 3D — Material delicado'
      }));
    } else if (tipo === 'ot') {
      const o = ordenes.find(x => x.id === id);
      if (!o) return;
      const cli = clientes.find(cl => cl.id === o.cliente_id);
      setDraft(prev => ({
        ...prev,
        origen_tipo: 'ot',
        origen_id: o.id,
        referencia_doc: o.numero_ot,
        cliente_id: o.cliente_id,
        destinatario_nombre: o.cliente_nombre,
        destinatario_telefono: o.cliente_telefono || cli?.telefono || '',
        destinatario_nit_cc: cli?.nit_cc || '',
        contenido_resumen: `${o.item_nombre} (x${o.cantidad})`
      }));
    }
  };

  const kpis = useMemo(() => {
    const porEmpacar = envios.filter(e => e.estado === 'Por Empacar').length;
    const enCamino = envios.filter(e => e.estado === 'Despachado' || e.estado === 'En Tránsito').length;
    const novedad = envios.filter(e => e.estado === 'Novedad').length;
    const entregados = envios.filter(e => e.estado === 'Entregado').length;
    return { porEmpacar, enCamino, novedad, entregados };
  }, [envios]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return envios.filter(e => {
      if (filtroEstado !== 'todos' && e.estado !== filtroEstado) return false;
      if (filtroTransportadora !== 'todas' && e.transportadora !== filtroTransportadora) return false;
      if (!q) return true;
      return (
        e.destinatario_nombre.toLowerCase().includes(q) ||
        (e.numero_guia || '').toLowerCase().includes(q) ||
        (e.referencia_doc || '').toLowerCase().includes(q) ||
        (e.ciudad_destino || '').toLowerCase().includes(q) ||
        (e.transportadora || '').toLowerCase().includes(q)
      );
    });
  }, [envios, search, filtroEstado, filtroTransportadora]);

  const handleOpenNuevo = () => {
    setDraft(createEmptyEnvio(activeOperator));
    setIsEditing(false);
    setModalOpen(true);
  };

  const handleOpenEditar = (envio: EnvioNacional) => {
    setDraft({ ...envio });
    setIsEditing(true);
    setModalOpen(true);
  };

  const handleGuardar = async () => {
    if (!draft.destinatario_nombre.trim()) {
      toast.warning('Ingresa el nombre del destinatario.');
      return;
    }
    if (!draft.ciudad_destino.trim()) {
      toast.warning('Ingresa la ciudad de destino.');
      return;
    }
    if (!draft.direccion_destino.trim()) {
      toast.warning('Ingresa la dirección de entrega.');
      return;
    }

    const res = await saveEnvioCloud({
      ...draft,
      destinatario_nombre: draft.destinatario_nombre.trim(),
      ciudad_destino: draft.ciudad_destino.trim(),
      direccion_destino: draft.direccion_destino.trim(),
      numero_guia: draft.numero_guia.trim(),
      referencia_doc: draft.referencia_doc.trim(),
      creado_por: draft.creado_por || activeOperator || 'Equipo'
    });

    const nextList = isEditing
      ? envios.map(e => (e.id === res.envio.id ? res.envio : e))
      : [res.envio, ...envios];
    setEnvios(nextList);
    saveEnviosLocal(nextList);
    setModalOpen(false);

    if (res.success) {
      toast.success(`Envío a ${res.envio.ciudad_destino} guardado en Supabase.`);
    } else {
      toast.warning(`Envío guardado localmente (pendiente en nube: ${res.error}).`);
    }
  };

  const handleAvanzarEstado = async (envio: EnvioNacional) => {
    const nextEstado = getNextEstadoEnvio(envio.estado);
    if (!nextEstado) return;
    const today = new Date().toISOString().slice(0, 10);
    const updated: EnvioNacional = {
      ...envio,
      estado: nextEstado,
      fecha_despacho: nextEstado === 'Despachado' ? (envio.fecha_despacho || today) : envio.fecha_despacho,
      fecha_entrega: nextEstado === 'Entregado' ? today : envio.fecha_entrega
    };
    const res = await saveEnvioCloud(updated);
    const nextList = envios.map(e => (e.id === updated.id ? res.envio : e));
    setEnvios(nextList);
    saveEnviosLocal(nextList);
    toast.success(`Envío actualizado a "${nextEstado}".`);
  };

  const handleEliminar = async (envio: EnvioNacional) => {
    const nextList = envios.filter(e => e.id !== envio.id);
    setEnvios(nextList);
    saveEnviosLocal(nextList);
    const ok = await deleteEnvioCloud(envio.id);
    setEnvioAEliminar(null);
    if (ok) {
      toast.success(`Envío de ${envio.destinatario_nombre} eliminado.`);
    } else {
      toast.info(`Envío eliminado localmente.`);
    }
  };

  const handleWhatsAppGuia = (envio: EnvioNacional) => {
    const tel = formatWhatsAppPhone(envio.destinatario_telefono || '');
    if (!tel) {
      toast.warning('Este envío no tiene teléfono de destinatario.');
      return;
    }
    const msg = buildWhatsAppGuiaMessage(envio, config);
    const url = `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`;
    void openWhatsApp(url, envio.destinatario_telefono, msg);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <WjgSectionHeader
        title="Envíos Nacionales y Rótulos Frágil"
        subtitle="Gestión de guías (Interrapidísimo, Envía, Servientrega, Coordinadora), rastreo y rótulos PDF A6."
        icon={<Truck size={20} color="var(--brand-cyan)" />}
        actions={
          <>
            <WjgButton
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              onClick={() => void syncFromCloud(false)}
              disabled={syncing}
            >
              {syncing ? 'Sincronizando...' : 'Actualizar'}
            </WjgButton>
            <WjgButton
              variant="primary"
              size="sm"
              leftIcon={<Plus size={14} />}
              onClick={handleOpenNuevo}
            >
              Nuevo Envío
            </WjgButton>
          </>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        <WjgStatCard label="Por Empacar" value={kpis.porEmpacar} accentColor="var(--wjg-tone-warning-text)" icon={<Package size={16} />} />
        <WjgStatCard label="En Camino" value={kpis.enCamino} accentColor="var(--brand-cyan)" icon={<Truck size={16} />} />
        <WjgStatCard label="Con Novedad" value={kpis.novedad} accentColor="var(--wjg-tone-danger-text)" />
        <WjgStatCard label="Entregados" value={kpis.entregados} accentColor="var(--wjg-tone-success-text)" />
      </div>

      <WjgCard padding="14px">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', alignItems: 'end' }}>
          <WjgSearchInput
            label="Buscar envío"
            value={search}
            onChange={setSearch}
            placeholder="Cliente, guía, referencia o ciudad..."
          />
          <div>
            <label className="form-label">Estado</label>
            <WjgSelect
              value={filtroEstado}
              onChange={setFiltroEstado}
              options={[
                { value: 'todos', label: 'Todos los estados' },
                ...ESTADOS_ENVIO_NACIONAL
              ]}
            />
          </div>
          <div>
            <label className="form-label">Transportadora</label>
            <WjgSelect
              value={filtroTransportadora}
              onChange={setFiltroTransportadora}
              options={[
                { value: 'todas', label: 'Todas' },
                ...TRANSPORTADORAS_NACIONALES
              ]}
            />
          </div>
        </div>
      </WjgCard>

      {filtrados.length === 0 ? (
        <WjgEmptyState
          title={envios.length === 0 ? 'Sin envíos registrados' : 'No hay envíos con este filtro'}
          description="Crea un despacho vinculado a una venta POS, cotización u OT para generar su rótulo PDF frágil y compartir la guía."
          icon={<Truck size={36} />}
          action={
            <WjgButton variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={handleOpenNuevo}>
              Registrar Primer Envío
            </WjgButton>
          }
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '12px' }}>
          {filtrados.map(envio => {
            const trackUrl = buildTrackingUrl(envio.transportadora, envio.numero_guia, envio.url_rastreo);
            const nextEstado = getNextEstadoEnvio(envio.estado);
            return (
              <WjgCard
                key={envio.id}
                padding="14px"
                alertTone={envio.estado === 'Novedad' ? 'danger' : envio.estado === 'Por Empacar' ? 'warning' : undefined}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: 0 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.96rem' }}>
                        {envio.destinatario_nombre}
                      </span>
                      {envio.referencia_doc && <WjgBadge variant="info">{envio.referencia_doc}</WjgBadge>}
                      {envio.es_fragil && <WjgBadge variant="danger">FRÁGIL</WjgBadge>}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {envio.ciudad_destino}{envio.departamento_destino ? `, ${envio.departamento_destino}` : ''} • {envio.direccion_destino}
                    </div>
                  </div>
                  <WjgBadge variant={getEstadoBadgeVariant(envio.estado)}>{envio.estado}</WjgBadge>
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Transportadora</div>
                    <strong>{envio.transportadora}</strong>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>N.º de Guía</div>
                    <strong className="tabular-nums">{envio.numero_guia || 'Sin asignar'}</strong>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Flete</div>
                    <span className="tabular-nums">
                      {envio.costo_flete > 0 ? `$${envio.costo_flete.toLocaleString('es-CO')}` : 'Por definir'} · {envio.quien_paga_flete}
                    </span>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Teléfono</div>
                    <span>{envio.destinatario_telefono || 'N/A'}</span>
                  </div>
                </div>

                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  📦 {envio.contenido_resumen}
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                  {nextEstado && (
                    <WjgButton
                      variant="cyan"
                      size="sm"
                      rightIcon={<ArrowRight size={13} />}
                      onClick={() => void handleAvanzarEstado(envio)}
                    >
                      {nextEstado}
                    </WjgButton>
                  )}
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<FileDown size={13} />}
                    onClick={() => {
                      descargarRotuloFragilPDF(envio, config);
                      toast.success('Rótulo PDF frágil descargado (formato A6).');
                    }}
                  >
                    Rótulo PDF
                  </WjgButton>
                  <WjgButton
                    variant="whatsapp"
                    size="sm"
                    leftIcon={<MessageCircle size={13} />}
                    onClick={() => handleWhatsAppGuia(envio)}
                  >
                    Guía WA
                  </WjgButton>
                  {trackUrl && (
                    <WjgButton
                      variant="ghost"
                      size="sm"
                      leftIcon={<ExternalLink size={13} />}
                      onClick={() => window.open(trackUrl, '_blank', 'noopener,noreferrer')}
                    >
                      Rastrear
                    </WjgButton>
                  )}
                  <WjgButton
                    variant="ghost"
                    size="sm"
                    leftIcon={<Edit3 size={13} />}
                    onClick={() => handleOpenEditar(envio)}
                  >
                    Editar
                  </WjgButton>
                  <WjgButton
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 size={13} />}
                    onClick={() => setEnvioAEliminar(envio)}
                  >
                    Eliminar
                  </WjgButton>
                </div>
              </WjgCard>
            );
          })}
        </div>
      )}

      <WjgModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEditing ? 'Editar Envío Nacional' : 'Registrar Nuevo Envío Nacional'}
        subtitle="Vincula una venta POS, cotización u OT o ingresa los datos manualmente."
        icon={<Truck size={18} color="var(--brand-cyan)" />}
        maxWidth="660px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
            <WjgButton variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancelar
            </WjgButton>
            <WjgButton variant="primary" size="sm" onClick={() => void handleGuardar()}>
              {isEditing ? 'Guardar Cambios' : 'Crear Envío'}
            </WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {!isEditing && (
            <div>
              <label className="form-label">Vincular pedido existente (opcional)</label>
              <WjgSelect
                value={draft.origen_id ? `${draft.origen_tipo}:${draft.origen_id}` : ''}
                onChange={handleVincularPedido}
                options={pedidosVinculables.map(o => ({ value: o.value, label: o.label }))}
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
            <WjgTextInput
              label="Destinatario *"
              value={draft.destinatario_nombre}
              onChange={val => setDraft(prev => ({ ...prev, destinatario_nombre: val }))}
              placeholder="Nombre completo"
              required
            />
            <WjgTextInput
              label="Teléfono / WhatsApp"
              value={draft.destinatario_telefono}
              onChange={val => setDraft(prev => ({ ...prev, destinatario_telefono: val }))}
              placeholder="300 000 0000"
            />
            <WjgTextInput
              label="CC / NIT"
              value={draft.destinatario_nit_cc || ''}
              onChange={val => setDraft(prev => ({ ...prev, destinatario_nit_cc: val }))}
              placeholder="Opcional"
            />
            <WjgTextInput
              label="Referencia (POS / COT / OT)"
              value={draft.referencia_doc}
              onChange={val => setDraft(prev => ({ ...prev, referencia_doc: val }))}
              placeholder="Ej: POS-105"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
            <WjgTextInput
              label="Ciudad destino *"
              value={draft.ciudad_destino}
              onChange={val => setDraft(prev => ({ ...prev, ciudad_destino: val }))}
              placeholder="Ej: Medellín"
              required
            />
            <WjgTextInput
              label="Departamento"
              value={draft.departamento_destino || ''}
              onChange={val => setDraft(prev => ({ ...prev, departamento_destino: val }))}
              placeholder="Ej: Antioquia"
            />
            <div style={{ gridColumn: '1 / -1' }}>
              <WjgTextInput
                label="Dirección de entrega *"
                value={draft.direccion_destino}
                onChange={val => setDraft(prev => ({ ...prev, direccion_destino: val }))}
                placeholder="Carrera / Calle, barrio, apto o punto de oficina"
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div>
              <label className="form-label">Transportadora</label>
              <WjgSelect
                value={draft.transportadora}
                onChange={val => setDraft(prev => ({ ...prev, transportadora: val }))}
                options={TRANSPORTADORAS_NACIONALES}
              />
            </div>
            <WjgTextInput
              label="N.º de Guía"
              value={draft.numero_guia}
              onChange={val => setDraft(prev => ({ ...prev, numero_guia: val }))}
              placeholder="Ej: 700123456789"
            />
            <div>
              <label className="form-label">Estado del Envío</label>
              <WjgSelect
                value={draft.estado}
                onChange={val => setDraft(prev => ({ ...prev, estado: val as EstadoEnvioNacional }))}
                options={ESTADOS_ENVIO_NACIONAL}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
            <WjgNumberInput
              label="Valor flete (COP)"
              value={draft.costo_flete}
              onChange={val => setDraft(prev => ({ ...prev, costo_flete: Math.max(0, val) }))}
              baseValue={0}
              min={0}
              allowZeroSubmit
            />
            <div>
              <label className="form-label">¿Quién paga el flete?</label>
              <WjgSelect
                value={draft.quien_paga_flete}
                onChange={val => setDraft(prev => ({ ...prev, quien_paga_flete: val as QuienPagaFlete }))}
                options={QUIEN_PAGA_FLETE_OPTIONS}
              />
            </div>
            <WjgNumberInput
              label="Peso (kg)"
              value={draft.peso_kg || 0}
              onChange={val => setDraft(prev => ({ ...prev, peso_kg: val > 0 ? val : undefined }))}
              baseValue={0}
              min={0}
              step={0.1}
              unit="kg"
            />
            <WjgTextInput
              label="Dimensiones (cm)"
              value={draft.dimensiones_cm || ''}
              onChange={val => setDraft(prev => ({ ...prev, dimensiones_cm: val }))}
              placeholder="20x15x15"
            />
          </div>

          <WjgTextInput
            label="URL de rastreo personalizada (opcional)"
            value={draft.url_rastreo || ''}
            onChange={val => setDraft(prev => ({ ...prev, url_rastreo: val }))}
            placeholder="Se genera automáticamente para Interrapidísimo, Envía, Servientrega y Coordinadora"
          />

          <WjgTextInput
            label="Contenido del paquete"
            value={draft.contenido_resumen}
            onChange={val => setDraft(prev => ({ ...prev, contenido_resumen: val }))}
          />

          <WjgTextArea
            label="Notas internas / instrucciones"
            value={draft.notas || ''}
            onChange={val => setDraft(prev => ({ ...prev, notas: val }))}
            rows={2}
            placeholder="Ej: Incluir tarjeta de cuidado, reclamar en oficina principal..."
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#f87171' }}>
                Empaque FRÁGIL (imprime advertencia roja en el rótulo PDF)
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Recomendado para figuras en resina, miniaturas pintadas y dioramas.
              </div>
            </div>
            <WjgSwitch
              checked={draft.es_fragil}
              onChange={val => setDraft(prev => ({ ...prev, es_fragil: val }))}
              label="Frágil"
            />
          </div>
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={Boolean(envioAEliminar)}
        onClose={() => setEnvioAEliminar(null)}
        onConfirm={() => {
          if (envioAEliminar) void handleEliminar(envioAEliminar);
        }}
        title="Eliminar Envío"
        message={
          envioAEliminar
            ? `¿Eliminar definitivamente el envío de ${envioAEliminar.destinatario_nombre} (${envioAEliminar.ciudad_destino}) de localStorage y Supabase?`
            : ''
        }
        confirmText="Eliminar Envío"
        cancelText="Cancelar"
        variant="danger"
      />
    </div>
  );
};
