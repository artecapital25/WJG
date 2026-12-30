import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileText,
  History,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ConfiguracionTaller,
  Cotizacion,
  CuentaCobro,
  OrdenTrabajo,
} from '../../../types';
import { VentaExpress } from '../../../types/pos';
import { UsuarioTaller } from '../../../types/usuarios.types';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgConfirmModal,
  WjgEmptyState,
  WjgSearchInput,
  WjgSectionHeader,
  WjgSelect,
  WjgStatCard,
  WjgTabs,
} from '../../../components/ui';
import { ensureValidUuid } from '../../../services/cloudSyncService';
import { MODULOS_ACTIVIDAD_META } from '../data/defaultTemplates';
import {
  PlantillaMensaje,
  TemplateAccentTone,
  TemplateModuloActividad,
} from '../types/templates.types';
import { getDefaultTemplateByKey } from '../utils/templateEngine';
import { EnviosAuditPanel } from './EnviosAuditPanel';
import { PlantillaEditorModal } from './PlantillaEditorModal';

interface PlantillasManagerViewProps {
  plantillas: PlantillaMensaje[];
  config: ConfiguracionTaller;
  usuarios?: UsuarioTaller[];
  cotizaciones?: Cotizacion[];
  ventasExpress?: VentaExpress[];
  ordenes?: OrdenTrabajo[];
  cuentas?: CuentaCobro[];
  activeOperator?: string;
  onSavePlantilla: (plantilla: PlantillaMensaje) => Promise<void> | void;
  onDeletePlantilla: (plantilla: PlantillaMensaje) => Promise<void> | void;
  onRestoreDefaultPlantilla: (clave: string) => Promise<void> | void;
}

type ManagerTab = 'clientes' | 'equipo' | 'personalizadas' | 'bitacora';

const TONE_BORDER_COLOR: Record<TemplateAccentTone, string> = {
  cyan: '#38bdf8',
  emerald: '#10b981',
  amber: '#f59e0b',
  danger: '#ef4444',
  purple: '#8b5cf6',
};

const TONE_BADGE_VARIANT: Record<TemplateAccentTone, 'cyan' | 'success' | 'warning' | 'danger' | 'purple'> = {
  cyan: 'cyan',
  emerald: 'success',
  amber: 'warning',
  danger: 'danger',
  purple: 'purple',
};

const CONDICION_PAGO_LABEL: Record<string, string> = {
  cualquiera: 'Todo estado',
  pagado_total: 'Pagado 100%',
  abono_parcial: 'Abono Parcial',
  sin_pago: 'Sin Pago ($0)',
};

export const PlantillasManagerView: React.FC<PlantillasManagerViewProps> = ({
  plantillas,
  config,
  usuarios = [],
  cotizaciones = [],
  ventasExpress = [],
  ordenes = [],
  cuentas = [],
  activeOperator = 'Equipo WJGEEKS',
  onSavePlantilla,
  onDeletePlantilla,
  onRestoreDefaultPlantilla,
}) => {
  const [activeTab, setActiveTab] = useState<ManagerTab>('clientes');
  const [search, setSearch] = useState('');
  const [moduloFilter, setModuloFilter] = useState<string>('todos');
  const [editingItem, setEditingItem] = useState<{ plantilla: PlantillaMensaje; isNew: boolean } | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<PlantillaMensaje | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlantillaMensaje | null>(null);

  const stats = useMemo(() => {
    const clientesCount = plantillas.filter(p => p.audiencia === 'cliente').length;
    const equipoCount = plantillas.filter(p => p.audiencia === 'equipo').length;
    const customCount = plantillas.filter(p => !p.es_sistema).length;
    return {
      total: plantillas.length,
      clientesCount,
      equipoCount,
      customCount,
    };
  }, [plantillas]);

  const filteredPlantillas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plantillas.filter(p => {
      if (activeTab === 'clientes' && p.audiencia !== 'cliente') return false;
      if (activeTab === 'equipo' && p.audiencia !== 'equipo') return false;
      if (activeTab === 'personalizadas' && p.es_sistema) return false;

      if (moduloFilter !== 'todos') {
        const mod = moduloFilter as TemplateModuloActividad;
        const matchMod =
          p.modulo_actividad === mod ||
          (Array.isArray(p.modulos_adicionales) && p.modulos_adicionales.includes(mod));
        if (!matchMod) return false;
      }

      if (q) {
        const hay = `${p.nombre} ${p.clave} ${p.descripcion} ${p.whatsapp_body} ${p.email_subject}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [plantillas, activeTab, moduloFilter, search]);

  const handleOpenNewPlantilla = () => {
    const uniqueSuffix = Date.now().toString(36).slice(-5);
    const nueva: PlantillaMensaje = {
      id: ensureValidUuid(),
      clave: `custom_${uniqueSuffix}`,
      nombre: 'Nueva Plantilla Personalizada',
      descripcion: 'Mensaje personalizado disponible en el selector del módulo elegido.',
      audiencia: 'cliente',
      modulo_actividad: 'taller_ot',
      modulos_adicionales: ['pos'],
      condicion_pago: 'cualquiera',
      email_tipo: 'alerta_equipo',
      accent_tone: 'cyan',
      whatsapp_body:
`👋 ¡Hola *{{cliente_nombre}}*! Un saludo desde *WJGEEKS 3D* 🚀

Te compartimos información sobre tu pedido *{{numero_doc}}* (*{{item_nombre}}*):

💰 *Total:* {{total}}
💵 *Abonado:* {{abono}}
⏳ *Saldo pendiente:* *{{saldo_pendiente}}*

_¡Quedamos muy atentos a cualquier inquietud!_ ✨`,
      email_subject: '📦 Información de tu Pedido {{numero_doc}} — WJGEEKS 3D',
      email_badge: '📦 WJGEEKS 3D PRO',
      email_title: 'Actualización de Pedido {{numero_doc}}',
      email_body:
`¡Hola *{{cliente_nombre}}*! 👋

Te compartimos información sobre tu pedido *{{numero_doc}}* (*{{item_nombre}}*).`,
      email_cta_label: '🔍 Ver Detalle en WJGEEKS 3D',
      variables_sugeridas: ['cliente_nombre', 'numero_doc', 'item_nombre', 'total', 'abono', 'saldo_pendiente'],
      variables_criticas: [],
      es_sistema: false,
      activo: true,
      orden: 500,
      updated_by: activeOperator,
    };
    setEditingItem({ plantilla: nueva, isNew: true });
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '75px' }}>
      <WjgSectionHeader
        title="Centro de Plantillas (WhatsApp & Correo)"
        subtitle="Visualiza, edita y prueba las bases oficiales de cada mensaje con diferenciación estricta entre entregas y pagos."
        icon={<MessageSquare size={22} color="var(--brand-cyan)" />}
        actions={
          <WjgButton
            variant="quote"
            size="sm"
            leftIcon={<Plus size={16} />}
            onClick={handleOpenNewPlantilla}
          >
            Nueva Plantilla
          </WjgButton>
        }
      />

      <WjgAlertBanner
        tone="info"
        icon={<ShieldCheck size={17} />}
        title="Protección Activa Anti-Errores de Pago en Entregas"
        style={{ marginBottom: '16px' }}
      >
        Las entregas ahora seleccionan automáticamente entre <strong>Entrega Pagada (100%)</strong>,{' '}
        <strong>Entrega con Saldo Pendiente</strong> o <strong>Entrega Sin Pago ($0)</strong> tanto en WhatsApp como en Correo HTML, eliminando envíos falsos de pago confirmado.
      </WjgAlertBanner>

      {/* KPIs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <WjgStatCard
          label="Total Plantillas"
          value={stats.total}
          subtitle="Sincronizadas en Supabase"
          icon={<FileText size={18} />}
          accentColor="var(--brand-cyan)"
        />
        <WjgStatCard
          label="Para Clientes"
          value={stats.clientesCount}
          subtitle="Cotizaciones, POS, Entregas, Cobros"
          icon={<Users size={18} />}
          accentColor="var(--wjg-tone-success-text)"
        />
        <WjgStatCard
          label="Equipo Interno"
          value={stats.equipoCount}
          subtitle="Pases OT, Tareas, S.O.S, Agenda"
          icon={<Sparkles size={18} />}
          accentColor="var(--wjg-tone-purple-text)"
        />
        <WjgStatCard
          label="Personalizadas"
          value={stats.customCount}
          subtitle="Creadas por Germán, Juan o Wendy"
          icon={<Edit3 size={18} />}
          accentColor="var(--wjg-tone-warning-text)"
        />
      </div>

      {/* Pestañas principales */}
      <WjgTabs
        variant="grid"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'clientes', label: 'Clientes', icon: <Users size={15} />, badge: stats.clientesCount },
          { id: 'equipo', label: 'Equipo Interno', icon: <Sparkles size={15} />, badge: stats.equipoCount },
          { id: 'personalizadas', label: 'Personalizadas', icon: <Plus size={15} />, badge: stats.customCount },
          { id: 'bitacora', label: 'Bitácora de Envíos', icon: <History size={15} /> },
        ]}
      />

      {activeTab === 'bitacora' ? (
        <EnviosAuditPanel />
      ) : (
        <>
          {/* Filtros */}
          <div
            className="glass-card"
            style={{
              margin: '0 0 16px 0',
              padding: '14px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
              alignItems: 'end',
            }}
          >
            <WjgSearchInput
              label="Buscar plantilla"
              compact
              value={search}
              onChange={setSearch}
              placeholder="Ej: entrega, saldo, abono, cotización..."
            />
            <div>
              <label className="form-label">Filtrar por Actividad / Módulo</label>
              <WjgSelect
                compact
                value={moduloFilter}
                onChange={setModuloFilter}
                options={[
                  { value: 'todos', label: 'Todas las actividades' },
                  ...(Object.keys(MODULOS_ACTIVIDAD_META) as TemplateModuloActividad[]).map(k => ({
                    value: k,
                    label: MODULOS_ACTIVIDAD_META[k].label,
                    subtitle: MODULOS_ACTIVIDAD_META[k].descripcion,
                  })),
                ]}
              />
            </div>
          </div>

          {/* Listado de Plantillas */}
          {filteredPlantillas.length === 0 ? (
            <WjgEmptyState
              title={
                activeTab === 'personalizadas'
                  ? 'Aún no has creado plantillas personalizadas'
                  : 'No hay plantillas que coincidan con el filtro'
              }
              description={
                activeTab === 'personalizadas'
                  ? 'Crea una nueva plantilla para avisos especiales (ej. número de guía de envío o cuidados de resina) y asóciala a cualquier actividad.'
                  : 'Prueba limpiando el buscador o seleccionando otra actividad.'
              }
              action={
                activeTab === 'personalizadas' ? (
                  <WjgButton variant="quote" size="sm" leftIcon={<Plus size={15} />} onClick={handleOpenNewPlantilla}>
                    Crear Primera Plantilla
                  </WjgButton>
                ) : undefined
              }
            />
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
                gap: '14px',
              }}
            >
              {filteredPlantillas.map(p => {
                const borderLeftColor = TONE_BORDER_COLOR[p.accent_tone] || '#38bdf8';
                const moduloInfo = MODULOS_ACTIVIDAD_META[p.modulo_actividad] || MODULOS_ACTIVIDAD_META.general;
                const hasDefault = Boolean(p.es_sistema && getDefaultTemplateByKey(p.clave));

                return (
                  <div
                    key={p.clave}
                    className="glass-card"
                    style={{
                      margin: 0,
                      padding: '16px',
                      borderLeft: `4px solid ${borderLeftColor}`,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '12px',
                      opacity: p.activo === false ? 0.65 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <h3
                            style={{
                              margin: 0,
                              fontSize: '0.98rem',
                              fontWeight: 800,
                              color: 'var(--text-main)',
                              fontFamily: 'var(--font-display)',
                            }}
                          >
                            {p.nombre}
                          </h3>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '2px' }}>
                            Clave: <code>{p.clave}</code>
                          </div>
                        </div>

                        <WjgBadge variant={TONE_BADGE_VARIANT[p.accent_tone] || 'cyan'}>
                          {moduloInfo.badge}
                        </WjgBadge>
                      </div>

                      <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                        {p.descripcion}
                      </p>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <WjgBadge variant={p.es_sistema ? 'info' : 'purple'}>
                          {p.es_sistema ? 'Base Oficial' : 'Personalizada'}
                        </WjgBadge>
                        {p.condicion_pago !== 'cualquiera' && (
                          <WjgBadge
                            variant={
                              p.condicion_pago === 'pagado_total'
                                ? 'success'
                                : p.condicion_pago === 'abono_parcial'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {CONDICION_PAGO_LABEL[p.condicion_pago]}
                          </WjgBadge>
                        )}
                        {p.modulos_adicionales.length > 0 && (
                          <WjgBadge variant="neutral">
                            +{p.modulos_adicionales.length} actividad(es)
                          </WjgBadge>
                        )}
                        {p.activo === false && <WjgBadge variant="danger">Inactiva</WjgBadge>}
                      </div>

                      {/* Mini vista rápida de canales */}
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>
                          <MessageCircle size={13} />
                          <span>WhatsApp:</span>
                          <span style={{ color: 'var(--text-muted)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.whatsapp_body.split('\n').filter(Boolean)[0] || ''}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: 'var(--brand-cyan)', fontWeight: 700 }}>
                          <Mail size={13} />
                          <span>Correo:</span>
                          <span style={{ color: 'var(--text-muted)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.email_subject}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                        {p.updated_by
                          ? `Editada por ${p.updated_by}${p.updated_at ? ` (${p.updated_at.slice(0, 10)})` : ''}`
                          : 'Edición disponible para Germán, Juan y Wendy'}
                      </span>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {hasDefault && (
                          <WjgButton
                            variant="ghost"
                            size="sm"
                            leftIcon={<RotateCcw size={13} />}
                            onClick={() => setRestoreTarget(p)}
                            title="Restaurar texto oficial de fábrica"
                          >
                            Restaurar
                          </WjgButton>
                        )}
                        {!p.es_sistema && (
                          <WjgButton
                            variant="danger"
                            size="sm"
                            leftIcon={<Trash2 size={13} />}
                            onClick={() => setDeleteTarget(p)}
                            title="Eliminar plantilla personalizada"
                          >
                            Eliminar
                          </WjgButton>
                        )}
                        <WjgButton
                          variant="primary"
                          size="sm"
                          leftIcon={<Edit3 size={14} />}
                          onClick={() => setEditingItem({ plantilla: p, isNew: false })}
                        >
                          Editar / Probar
                        </WjgButton>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Editor Modal */}
      <PlantillaEditorModal
        isOpen={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        plantilla={editingItem?.plantilla || null}
        isNew={Boolean(editingItem?.isNew)}
        config={config}
        usuarios={usuarios}
        cotizaciones={cotizaciones}
        ventasExpress={ventasExpress}
        ordenes={ordenes}
        cuentas={cuentas}
        activeOperator={activeOperator}
        onSave={onSavePlantilla}
        onDelete={onDeletePlantilla}
        onRestoreDefault={onRestoreDefaultPlantilla}
      />

      <WjgConfirmModal
        isOpen={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={async () => {
          if (restoreTarget) {
            await onRestoreDefaultPlantilla(restoreTarget.clave);
          }
        }}
        title="Restaurar Base Oficial"
        message={`¿Restaurar la plantilla "${restoreTarget?.nombre || ''}" a su texto oficial de fábrica?`}
        confirmText="Sí, Restaurar"
        variant="warning"
      />

      <WjgConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeletePlantilla(deleteTarget);
          }
        }}
        title="Eliminar Plantilla Personalizada"
        message={`¿Eliminar definitivamente "${deleteTarget?.nombre || ''}" de este dispositivo y de Supabase?`}
        confirmText="Sí, Eliminar"
        variant="danger"
      />
    </div>
  );
};
