import React, { useState, useMemo } from 'react';
import { WjgBadge, WjgButton, WjgLinkButton, WjgNumberInput, WjgSearchInput, WjgSelect, WjgStatCard, toast } from '../ui';
import { Users, Plus, Trash2, Edit3, ExternalLink, ClipboardList, AlertTriangle, Crown, MessageCircle } from 'lucide-react';
import type { Personal, Cliente, Proveedor, Cotizacion, VentaExpress, OrdenTrabajo } from '../../types';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { CatalogoClientesStats, FiltroTipoCliente, obtenerHistorialCliente, coincideBusquedaCliente, buscarCoincidenciasCliente, enriquecerClienteExistente, normalizarNitCc, normalizarCorreo } from '../../utils/customerClassification';
import type { ConfirmActionRequest } from './catalogosTypes';
import { ClienteHistorial360Modal } from './ClienteHistorial360Modal';

interface DirectorioCatalogoTabProps {
  subTab: 'personal' | 'clientes' | 'proveedores';
  personal: Personal[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onUpsertCliente?: (c: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente | void;
  onUpdatePersonal: (p: Personal[]) => void;
  onUpdateClientes: (c: Cliente[]) => void;
  onUpdateProveedores: (pr: Proveedor[]) => void;
  onNavigateToPersonal?: () => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export const DirectorioCatalogoTab: React.FC<DirectorioCatalogoTabProps> = ({
  subTab,
  personal,
  clientes,
  proveedores,
  cotizaciones,
  ventasExpress,
  ordenes,
  searchQuery,
  onSearchChange,
  onUpsertCliente,
  onUpdatePersonal,
  onUpdateClientes,
  onUpdateProveedores,
  onNavigateToPersonal,
  onRequestConfirm
}) => {
  const [modalType, setModalType] = useState<'personal' | 'cliente' | 'proveedor' | null>(null);
  const [itemEnEdicion, setItemEnEdicion] = useState<any>(null);
  const [clienteHistorialModal, setClienteHistorialModal] = useState<Cliente | null>(null);
  const [filtroSegmentoCliente, setFiltroSegmentoCliente] = useState<FiltroTipoCliente>('todos');

  const sortedClientes = useMemo(() => {
    return [...clientes].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [clientes]);

  const sortedProveedores = useMemo(() => {
    return [...proveedores].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [proveedores]);

  const sortedPersonal = useMemo(() => {
    return [...personal].sort((a, b) => a.rol.localeCompare(b.rol));
  }, [personal]);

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
    onRequestConfirm({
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

    onRequestConfirm({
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
    onRequestConfirm({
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

  const onClose = () => setModalType(null);

  return (
    <>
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
                <WjgButton
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Users size={14} />}
                  onClick={onNavigateToPersonal}
                >
                  Gestionar Personal y Tarifas
                </WjgButton>
              )}
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Edit3 size={14} />}
                onClick={() => handleOpenModalPersonal()}
                title="Ajuste rápido de tarifa de un integrante existente"
              >
                Ajuste Rápido
              </WjgButton>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
            {sortedPersonal.map(p => (
              <div key={p.id} style={{ background: 'var(--bg-elevated)', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.98rem', color: 'var(--text-main)' }}>
                      {p.nombre || p.rol}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--brand-cyan)', fontWeight: 700, marginTop: '2px' }}>
                      {p.rol === 'ADMIN_COBRANZAS' ? '🛡️ Administrador' : p.rol}
                    </div>
                    {p.area_responsabilidad && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        📌 {p.area_responsabilidad}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <WjgButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      style={{ padding: '4px 8px', minHeight: 'auto' }}
                      onClick={() => handleOpenModalPersonal(p)}
                      title="Editar tarifa horaria"
                    >
                      <Edit3 size={13} />
                    </WjgButton>
                  </div>
                </div>

                <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)', fontSize: '0.84rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
                onChange={onSearchChange}
                style={{ width: '250px' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '14px' }}>
            <WjgStatCard
              label="Total Clientes"
              value={clientes.length}
              accentColor="var(--brand-cyan)"
              icon={<Users size={15} />}
            />
            <WjgStatCard
              label="Clientes VIP"
              value={crmClientesMeta.vipCount}
              subtitle="> 3 pedidos confirmados"
              accentColor="var(--wjg-tone-warning-text)"
              icon={<Crown size={15} />}
            />
            <WjgStatCard
              label="Recurrentes"
              value={crmClientesMeta.recurrentesCount}
              subtitle="2 a 3 pedidos"
              accentColor="var(--wjg-tone-success-text)"
            />
            <WjgStatCard
              label="LTV Promedio"
              value={`$${crmClientesMeta.ltvPromedio.toLocaleString('es-CO')}`}
              subtitle="Facturado por cliente"
              accentColor="var(--wjg-tone-purple-text)"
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
                  <div key={c.id} style={{ background: 'var(--bg-elevated)', padding: '12px', borderRadius: '10px', border: esVip ? '1px solid var(--wjg-tone-warning-border)' : '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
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
                          <WjgLinkButton
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            variant="secondary"
                            size="sm"
                            style={{ padding: '3px 6px', minHeight: 'auto', color: 'var(--wjg-tone-success-text)', borderColor: 'var(--wjg-tone-success-border)' }}
                            title="Escribir por WhatsApp"
                            aria-label="Escribir por WhatsApp"
                          >
                            <MessageCircle size={13} />
                          </WjgLinkButton>
                        )}
                        <WjgButton
                          variant="secondary"
                          size="sm"
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleOpenModalCliente(c)}
                          title="Editar cliente"
                        >
                          <Edit3 size={13} />
                        </WjgButton>
                        <WjgButton
                          variant="danger"
                          size="sm"
                          style={{ padding: '3px 6px', minHeight: 'auto' }}
                          onClick={() => handleDeleteCliente(c.id)}
                          title="Eliminar cliente"
                        >
                          <Trash2 size={13} />
                        </WjgButton>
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
                      <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'var(--wjg-tone-cyan-bg)', color: 'var(--wjg-tone-cyan-text)', fontWeight: 700 }}>
                        📄 {hist.cotizaciones.length} Cot.
                      </span>
                      <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'var(--wjg-tone-success-bg)', color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>
                        🛍️ {hist.ventas.length} POS
                      </span>
                      <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'var(--wjg-tone-purple-bg)', color: 'var(--wjg-tone-purple-text)', fontWeight: 700 }}>
                        🛠️ {hist.ordenes.length} OT
                      </span>
                      {hist.resumen.totalOperado > 0 && (
                        <span className="tabular-nums" style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'var(--wjg-tone-success-bg)', color: 'var(--wjg-tone-success-text)', fontWeight: 800 }}>
                          LTV ${hist.resumen.totalOperado.toLocaleString('es-CO')}
                        </span>
                      )}
                      {hist.resumen.saldoPendiente > 0 && (
                        <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '5px', background: 'var(--wjg-tone-warning-bg)', color: 'var(--wjg-tone-warning-text)', fontWeight: 800 }}>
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
              <WjgButton variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalProveedor()}>
                Agregar Proveedor
              </WjgButton>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedProveedores.map(p => (
              <div key={p.id} style={{ background: 'var(--bg-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-main)' }}>
                    {p.nombre}
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <WjgButton
                      variant="secondary"
                      size="sm"
                      style={{ padding: '3px 6px', minHeight: 'auto' }}
                      onClick={() => handleOpenModalProveedor(p)}
                    >
                      <Edit3 size={13} />
                    </WjgButton>
                    <WjgButton
                      variant="danger"
                      size="sm"
                      style={{ padding: '3px 6px', minHeight: 'auto' }}
                      onClick={() => handleDeleteProveedor(p.id)}
                    >
                      <Trash2 size={13} />
                    </WjgButton>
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

      {modalType && itemEnEdicion && (
        <div className="modal-overlay" onClick={onClose}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>
              {itemEnEdicion.isEdit ? 'Editar' : 'Agregar'} {modalType.toUpperCase()}
            </h3>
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
                  <WjgButton type="submit" variant="primary" style={{ flex: 1 }}>Guardar Tarifa</WjgButton>
                  <WjgButton type="button" variant="secondary" onClick={() => onClose()}>Cancelar</WjgButton>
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
                      <div style={{ background: 'var(--wjg-tone-warning-bg)', border: '1px solid var(--wjg-tone-warning-border)', borderRadius: '8px', padding: '8px 10px', fontSize: '0.76rem', color: 'var(--wjg-tone-warning-text)', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <AlertTriangle size={15} />
                        <span>Coincide con cliente existente <strong>{candMatch.exactMatch.nombre}</strong>. Al guardar se unificará sin duplicar.</span>
                      </div>
                    );
                  }
                  return null;
                })()}
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <WjgButton type="submit" variant="primary" style={{ flex: 1 }}>Guardar Cliente</WjgButton>
                  <WjgButton type="button" variant="secondary" onClick={() => onClose()}>Cancelar</WjgButton>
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
                  <WjgButton type="submit" variant="primary" style={{ flex: 1 }}>Guardar Proveedor</WjgButton>
                  <WjgButton type="button" variant="secondary" onClick={() => onClose()}>Cancelar</WjgButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ClienteHistorial360Modal
        cliente={clienteHistorialModal}
        cotizaciones={cotizaciones}
        ventasExpress={ventasExpress}
        ordenes={ordenes}
        onClose={() => setClienteHistorialModal(null)}
      />
    </>
  );
};
