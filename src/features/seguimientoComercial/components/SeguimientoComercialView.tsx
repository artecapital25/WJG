import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Radar,
  Truck
} from 'lucide-react';
import type { Cotizacion, OrdenTrabajo, TabType, VentaExpress } from '../../../types';
import type { UsuarioTaller } from '../../../types/usuarios.types';
import { formatWhatsAppPhone, openWhatsApp } from '../../../services/whatsappService';
import {
  WjgAlertBanner,
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgEmptyState,
  WjgSearchInput,
  WjgSectionHeader,
  WjgSelect,
  WjgStatCard,
  WjgSwitch,
  toast
} from '../../../components/ui';
import {
  buildMensajeSeguimientoComercial,
  buildSeguimientoComercial,
  formatearTiempoSinMovimiento,
  type RegistroComercialUnificado
} from '../utils/seguimientoComercialHelper';

export interface SeguimientoComercialViewProps {
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  usuarios: UsuarioTaller[];
  onEditarCotizacion: (cot: Cotizacion) => void;
  onRegistrarContactoHoy: (tipo: 'cotizacion' | 'pos', id: string) => Promise<void> | void;
  onNavigateTab: (tab: TabType) => void;
}

export const SeguimientoComercialView: React.FC<SeguimientoComercialViewProps> = ({
  cotizaciones,
  ventasExpress,
  ordenes,
  usuarios,
  onEditarCotizacion,
  onRegistrarContactoHoy,
  onNavigateTab
}) => {
  const [search, setSearch] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'cotizacion' | 'pos'>('todos');
  const [filtroNivel, setFiltroNivel] = useState<'todos' | 'critico' | 'atencion' | 'ok'>('todos');
  const [filtroResponsable, setFiltroResponsable] = useState<string>('todos');
  const [incluirCerrados, setIncluirCerrados] = useState(false);

  const { items, resumen } = useMemo(
    () =>
      buildSeguimientoComercial({
        cotizaciones,
        ventasExpress,
        ordenes,
        incluirCerrados
      }),
    [cotizaciones, ventasExpress, ordenes, incluirCerrados]
  );

  const responsablesOptions = useMemo(() => {
    const names = new Set<string>();
    items.forEach(i => names.add(i.responsable));
    usuarios.forEach(u => {
      if (u.nombre) names.add(u.nombre);
    });
    return [
      { value: 'todos', label: 'Todos los responsables' },
      ...Array.from(names)
        .sort()
        .map(n => ({ value: n, label: n }))
    ];
  }, [items, usuarios]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(it => {
      if (filtroTipo !== 'todos' && it.tipo !== filtroTipo) return false;
      if (filtroNivel !== 'todos' && it.nivelInactividad !== filtroNivel) return false;
      if (filtroResponsable !== 'todos' && it.responsable !== filtroResponsable) return false;
      if (!q) return true;
      return (
        it.codigo.toLowerCase().includes(q) ||
        it.clienteNombre.toLowerCase().includes(q) ||
        it.resumen.toLowerCase().includes(q) ||
        it.responsable.toLowerCase().includes(q)
      );
    });
  }, [items, search, filtroTipo, filtroNivel, filtroResponsable]);

  const handleSeguimientoWA = async (item: RegistroComercialUnificado) => {
    const tel = formatWhatsAppPhone(item.clienteTelefono || '');
    if (!tel) {
      toast.warning(`${item.codigo} no tiene teléfono registrado para WhatsApp.`);
      return;
    }
    const msg = buildMensajeSeguimientoComercial(item);
    const url = `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`;
    void openWhatsApp(url, item.clienteTelefono, msg);
    await onRegistrarContactoHoy(item.tipo, item.id);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <WjgSectionHeader
        title="Seguimiento Comercial Unificado"
        subtitle="Cotizaciones y ventas POS Express en una sola vista con alertas de tiempo sin movimiento."
        icon={<Radar size={20} color="var(--brand-cyan)" />}
        actions={
          <WjgButton
            variant="secondary"
            size="sm"
            leftIcon={<Truck size={14} />}
            onClick={() => onNavigateTab('envios')}
          >
            Ir a Envíos Nacionales
          </WjgButton>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
        <WjgStatCard
          label="Activos (Cot + POS)"
          value={resumen.totalActivos}
          subtitle={`${resumen.cotizacionesActivas} cot. · ${resumen.posActivos} POS`}
          accentColor="var(--brand-cyan)"
        />
        <WjgStatCard
          label="Críticos sin movimiento"
          value={resumen.criticos}
          subtitle="Cot ≥ 4d · POS ≥ 6d"
          accentColor="var(--wjg-tone-danger-text)"
          icon={<AlertTriangle size={16} />}
        />
        <WjgStatCard
          label="En atención"
          value={resumen.atencion}
          subtitle="Cot ≥ 2d · POS ≥ 3d"
          accentColor="var(--wjg-tone-warning-text)"
          icon={<Clock size={16} />}
        />
        <WjgStatCard
          label="Cotizaciones en riesgo"
          value={`$${resumen.valorEnRiesgoCotizaciones.toLocaleString('es-CO')}`}
          subtitle={`${resumen.cotizacionesSinMovimiento} sin movimiento`}
          accentColor="var(--wjg-tone-warning-text)"
        />
      </div>

      {(resumen.criticos > 0 || resumen.atencion > 0) && (
        <WjgAlertBanner
          tone={resumen.criticos > 0 ? 'danger' : 'warning'}
          title={`Seguimiento pendiente: ${resumen.criticos} crítico(s) y ${resumen.atencion} en atención`}
        >
          {resumen.cotizacionesSinMovimiento > 0
            ? `Hay ${resumen.cotizacionesSinMovimiento} cotización(es) detenida(s) (${`$${resumen.valorEnRiesgoCotizaciones.toLocaleString('es-CO')} COP`} sin aprobar en riesgo). Envía seguimiento rápido por WhatsApp para reiniciar su contador.`
            : 'Hay ventas POS activas con varios días sin actualización o saldo pendiente.'}
        </WjgAlertBanner>
      )}

      <WjgCard padding="14px">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', alignItems: 'end' }}>
          <WjgSearchInput
            label="Buscar pedido o cliente"
            value={search}
            onChange={setSearch}
            placeholder="26-090, POS-105, cliente..."
          />
          <div>
            <label className="form-label">Canal</label>
            <WjgSelect
              value={filtroTipo}
              onChange={val => setFiltroTipo(val as 'todos' | 'cotizacion' | 'pos')}
              options={[
                { value: 'todos', label: 'Todos (Cot + POS)' },
                { value: 'cotizacion', label: '📄 Solo Cotizaciones' },
                { value: 'pos', label: '⚡ Solo POS Express' }
              ]}
            />
          </div>
          <div>
            <label className="form-label">Alerta de inactividad</label>
            <WjgSelect
              value={filtroNivel}
              onChange={val => setFiltroNivel(val as 'todos' | 'critico' | 'atencion' | 'ok')}
              options={[
                { value: 'todos', label: 'Todos los niveles' },
                { value: 'critico', label: '🔴 Crítico' },
                { value: 'atencion', label: '🟡 Atención' },
                { value: 'ok', label: '🟢 Al día' }
              ]}
            />
          </div>
          <div>
            <label className="form-label">Responsable</label>
            <WjgSelect
              value={filtroResponsable}
              onChange={setFiltroResponsable}
              options={responsablesOptions}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '6px' }}>
            <WjgSwitch
              checked={incluirCerrados}
              onChange={setIncluirCerrados}
              label="Mostrar cerrados"
            />
          </div>
        </div>
      </WjgCard>

      {filtrados.length === 0 ? (
        <WjgEmptyState
          title="Sin registros para este filtro"
          description="Todos los pedidos filtrados están al día o cerrados."
          icon={<CheckCircle2 size={36} />}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '12px' }}>
          {filtrados.map(item => {
            const alertTone =
              item.esCerrado || item.esCancelado
                ? undefined
                : item.nivelInactividad === 'critico'
                  ? 'danger'
                  : item.nivelInactividad === 'atencion'
                    ? 'warning'
                    : undefined;

            const timeBadgeVariant =
              item.esCerrado || item.esCancelado
                ? 'neutral'
                : item.nivelInactividad === 'critico'
                  ? 'danger'
                  : item.nivelInactividad === 'atencion'
                    ? 'warning'
                    : 'success';

            return (
              <WjgCard
                key={`${item.tipo}-${item.id}`}
                padding="14px"
                alertTone={alertTone}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: 0 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <WjgBadge variant={item.tipo === 'cotizacion' ? 'info' : 'purple'}>
                        {item.tipo === 'cotizacion' ? 'Cotización' : 'POS Express'}
                      </WjgBadge>
                      <strong style={{ color: 'var(--text-main)', fontSize: '0.92rem' }}>{item.codigo}</strong>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)', marginTop: '3px' }}>
                      {item.clienteNombre}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {item.resumen}
                    </div>
                  </div>
                  <WjgBadge variant={timeBadgeVariant}>
                    {item.esCerrado
                      ? 'Cerrado'
                      : item.esCancelado
                        ? 'Cancelado'
                        : formatearTiempoSinMovimiento(item.horasSinMovimiento)}
                  </WjgBadge>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', fontSize: '0.74rem' }}>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.66rem' }}>Total</div>
                    <strong className="tabular-nums">${item.total.toLocaleString('es-CO')}</strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.66rem' }}>Abono</div>
                    <strong className="tabular-nums" style={{ color: 'var(--wjg-tone-success-text)' }}>
                      ${item.abono.toLocaleString('es-CO')}
                    </strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.66rem' }}>Saldo</div>
                    <strong className="tabular-nums" style={{ color: item.saldoPendiente > 0 ? 'var(--wjg-tone-warning-text)' : 'var(--text-muted)' }}>
                      ${item.saldoPendiente.toLocaleString('es-CO')}
                    </strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  <WjgBadge variant="neutral">{item.estadoLabel}</WjgBadge>
                  <WjgBadge variant="neutral">{item.estadoPago}</WjgBadge>
                  <span style={{ alignSelf: 'center' }}>👤 {item.responsable}</span>
                </div>

                {item.otsVinculadas.length > 0 && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    🛠️ OTs: {item.otsVinculadas.join(', ')}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                  <WjgButton
                    variant="whatsapp"
                    size="sm"
                    leftIcon={<MessageCircle size={13} />}
                    onClick={() => void handleSeguimientoWA(item)}
                  >
                    Seguimiento WA
                  </WjgButton>
                  {!item.esCerrado && !item.esCancelado && (
                    <WjgButton
                      variant="secondary"
                      size="sm"
                      leftIcon={<CheckCircle2 size={13} />}
                      onClick={() => void onRegistrarContactoHoy(item.tipo, item.id)}
                    >
                      Contactado hoy
                    </WjgButton>
                  )}
                  <WjgButton
                    variant="ghost"
                    size="sm"
                    leftIcon={<ExternalLink size={13} />}
                    onClick={() => {
                      if (item.tipo === 'cotizacion' && item.cotizacionRef) {
                        onEditarCotizacion(item.cotizacionRef);
                      } else {
                        onNavigateTab(item.tipo === 'cotizacion' ? 'cotizaciones' : 'pos');
                      }
                    }}
                  >
                    Abrir
                  </WjgButton>
                </div>
              </WjgCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
