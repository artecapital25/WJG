import React, { useState, useMemo } from 'react';
import { getAlertSurfaceClassName, WjgAlertBanner, WjgBadge, WjgButton, WjgProgressBar, toast } from '../ui';
import { Wrench, Plus, Trash2, Edit3, X, Sparkles, Camera, Zap, Gauge, RotateCcw } from 'lucide-react';
import type { ConfiguracionTaller, Maquina, RepuestoMaquina } from '../../types';
import { StorageService } from '../../services/storageService';
import { CloudSyncService, ensureValidUuid } from '../../services/cloudSyncService';
import {
  ajustarHorasManualMaquina,
  evaluarHorometroFlota,
  evaluarHorometroMaquina,
  reiniciarContadorRepuesto
} from '../../services/printerHorometerService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import type { ConfirmActionRequest, ZoomImageRequest } from './catalogosTypes';
import { MaquinaModal } from './MaquinaModal';

interface MaquinariaCatalogoTabProps {
  maquinas: Maquina[];
  config: ConfiguracionTaller;
  onUpdateMaquinas: (m: Maquina[]) => void;
  onOpenZoom: (img: ZoomImageRequest) => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export const MaquinariaCatalogoTab: React.FC<MaquinariaCatalogoTabProps> = ({
  maquinas,
  config,
  onUpdateMaquinas,
  onOpenZoom,
  onRequestConfirm
}) => {
  const [showMaquinaModal, setShowMaquinaModal] = useState(false);
  const [itemEnEdicion, setItemEnEdicion] = useState<any>(null);

  const sortedMaquinas = useMemo(() => {
    return [...maquinas].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [maquinas]);

  const flotaHorometro = useMemo(() => evaluarHorometroFlota(maquinas), [maquinas]);

  const handleSumarHorasManual = (maq: Maquina, horasDelta: number) => {
    const actualizada = ajustarHorasManualMaquina(maq, horasDelta);
    const updated = maquinas.map(m => (m.id === maq.id ? actualizada : m));
    onUpdateMaquinas(updated);
    StorageService.saveMaquinas(updated);
    void CloudSyncService.saveMaquina(actualizada);
    toast.success(`+${horasDelta} h registradas en ${maq.nombre} (Total: ${actualizada.horas_acumuladas || 0} h)`);
  };

  const handleReiniciarRepuesto = (maq: Maquina, rep: RepuestoMaquina) => {
    onRequestConfirm({
      title: `Cambiar / Reiniciar ${rep.nombre}`,
      message: `¿Confirmas que ya se reemplazó "${rep.nombre}" en ${maq.nombre}? Su contador volverá a 0 h (el horómetro total de la máquina se conserva).`,
      confirmText: 'Reiniciar a 0 h',
      variant: 'warning',
      onConfirm: () => {
        const actualizada = reiniciarContadorRepuesto(maq, rep.id);
        const updated = maquinas.map(m => (m.id === maq.id ? actualizada : m));
        onUpdateMaquinas(updated);
        StorageService.saveMaquinas(updated);
        void CloudSyncService.saveMaquina(actualizada);
        toast.success(`${rep.nombre} reiniciado a 0 h en ${maq.nombre}.`);
      }
    });
  };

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
    setShowMaquinaModal(true);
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
      horas_acumuladas: Math.max(0, Number(itemEnEdicion.horas_acumuladas) || 0),
      ultimo_mantenimiento_at: itemEnEdicion.ultimo_mantenimiento_at || undefined,
      notas_mantenimiento: itemEnEdicion.notas_mantenimiento || undefined,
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
    setShowMaquinaModal(false);
    setItemEnEdicion(null);
    requestScrollToPageTop('smooth');
  };

  const handleCalibrarPotencias = () => {
    onRequestConfirm({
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
            repuestos: nuevosRepuestos,
            horas_acumuladas: Math.max(0, Number(m.horas_acumuladas) || 0),
            ultimo_mantenimiento_at: m.ultimo_mantenimiento_at,
            notas_mantenimiento: m.notas_mantenimiento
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

    onRequestConfirm({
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

  return (
    <>
      {/* VISTA 3: MAQUINARIA */}
      {(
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
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Zap size={14} />}
                onClick={handleCalibrarPotencias}
                title="Ajusta todas las máquinas a sus consumos reales de fabricante (50W resina, 130W Bambulab) y activa los repuestos recomendados"
                style={{ borderColor: 'var(--wjg-tone-cyan-border)', color: 'var(--brand-cyan)' }}
              >
                Calibrar Potencias Reales (50W / 130W)
              </WjgButton>
              <WjgButton variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={() => handleOpenModalMaquina()}>
                Agregar Máquina
              </WjgButton>
            </div>
          </div>

          {flotaHorometro.alertasComponentes.length > 0 && (
            <div style={{ marginBottom: '14px' }}>
              <WjgAlertBanner
                tone={flotaHorometro.alertasComponentes.some(a => a.severidad === 'danger') ? 'danger' : 'warning'}
                title={`Alertas de mantenimiento preventivo (${flotaHorometro.alertasComponentes.length})`}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                  {flotaHorometro.alertasComponentes.map(al => (
                    <div key={`${al.maquinaId}-${al.repuestoId}`} style={{ fontSize: '0.78rem' }}>
                      <strong>{al.maquinaNombre}</strong> — {al.repuestoNombre}:{' '}
                      <span className="tabular-nums">
                        {al.porcentajeUso}% ({al.horasUsadas} / {al.vidaUtil} h · restan {al.horasRestantes} h)
                      </span>
                    </div>
                  ))}
                </div>
              </WjgAlertBanner>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {sortedMaquinas.map(m => {
              const horometro = evaluarHorometroMaquina(m);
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
                            onClick={() => onOpenZoom({ url: m.imagen_url!, title: m.nombre })}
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
                              background: 'var(--bg-elevated)',
                              border: '1px dashed var(--border-specular)',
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
                          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-main)', lineHeight: 1.25 }}>
                            {m.nombre}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', color: m.estado === 'Disponible' ? 'var(--wjg-tone-success-text)' : m.estado === 'En Uso' ? 'var(--wjg-tone-warning-text)' : 'var(--wjg-tone-danger-text)', fontWeight: 600 }}>
                              ● {m.estado}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', background: 'var(--bg-elevated)', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                              {m.tipo}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                        <WjgButton
                          variant="secondary"
                          size="sm"
                          style={{ padding: '4px 8px', minHeight: 'auto' }}
                          onClick={() => handleOpenModalMaquina(m)}
                          title="Editar máquina y repuestos"
                        >
                          <Edit3 size={13} />
                        </WjgButton>
                        <WjgButton
                          variant="danger"
                          size="sm"
                          style={{ padding: '4px 8px', minHeight: 'auto' }}
                          onClick={() => handleDeleteMaquina(m.id)}
                          title="Eliminar máquina"
                        >
                          <Trash2 size={13} />
                        </WjgButton>
                      </div>
                    </div>

                    {/* Alerta de Consumo Inflado o Repuestos Incompatibles */}
                    {(esConsumoInflado || tieneIncompatibles) && (
                      <div style={{ marginTop: '10px', background: 'var(--wjg-tone-danger-bg)', border: '1px solid var(--wjg-tone-danger-border)', padding: '6px 10px', borderRadius: '6px', fontSize: '0.72rem', color: 'var(--wjg-tone-danger-text)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span>⚠️ {tieneIncompatibles ? 'Repuestos incompatibles detectados' : `Potencia (${watts}W) inflada del Excel`}.</span>
                        <WjgButton
                          type="button"
                          variant="cyan"
                          size="sm"
                          style={{ padding: '2px 8px', minHeight: '24px', fontSize: '0.66rem' }}
                          onClick={handleCalibrarPotencias}
                        >
                          Calibrar Taller
                        </WjgButton>
                      </div>
                    )}

                    {/* Bloque 1: Consumo Eléctrico Puro */}
                    <div style={{ marginTop: '12px', background: 'var(--wjg-tone-cyan-bg)', border: '1px solid var(--wjg-tone-cyan-border)', borderRadius: '8px', padding: '8px 10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                        <span style={{ color: 'var(--brand-cyan)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Zap size={12} />
                          Energía Eléctrica
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {watts} Watts ({m.consumo_kwh} kW)
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '2px' }}>
                        <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)' }}>
                          ${costoEnergiaMin.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP/min
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                          ${Math.round(costoEnergiaMin * 60).toLocaleString('es-CO')} COP/h
                        </span>
                      </div>
                    </div>

                    {/* Bloque 2: Fondo de Repuestos & Mantenimiento */}
                    <div style={{ marginTop: '8px', background: 'var(--wjg-tone-warning-bg)', border: '1px solid var(--wjg-tone-warning-border)', borderRadius: '8px', padding: '8px 10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                        <span style={{ color: 'var(--wjg-tone-warning-text)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Wrench size={12} />
                          Fondo Repuestos & Desgaste
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {repuestosActivos.length} componente(s)
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '2px' }}>
                        <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--wjg-tone-warning-text)' }}>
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

                    {/* Bloque 2.5: Horómetro & Vida Útil de Componentes (FEP / LCD / Boquillas) */}
                    <div style={{ marginTop: '8px', background: 'var(--bg-elevated)', border: `1px solid ${horometro.peorSeveridad === 'danger' ? 'var(--wjg-tone-danger-border)' : horometro.peorSeveridad === 'warning' ? 'var(--wjg-tone-warning-border)' : 'var(--border-subtle)'}`, borderRadius: '8px', padding: '9px 10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ color: 'var(--text-main)', fontSize: '0.74rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Gauge size={13} color="var(--brand-cyan)" />
                          Horómetro & Vida Útil
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                            {horometro.horasAcumuladas} / {horometro.vidaUtilMaquina} h
                          </span>
                          <WjgButton
                            type="button"
                            variant="ghost"
                            size="sm"
                            style={{ padding: '1px 6px', minHeight: '22px', fontSize: '0.66rem' }}
                            onClick={() => handleSumarHorasManual(m, 1)}
                            title="Sumar 1 hora manual (prueba fuera de OT)"
                          >
                            +1h
                          </WjgButton>
                          <WjgButton
                            type="button"
                            variant="ghost"
                            size="sm"
                            style={{ padding: '1px 6px', minHeight: '22px', fontSize: '0.66rem' }}
                            onClick={() => handleSumarHorasManual(m, 5)}
                            title="Sumar 5 horas manuales (prueba fuera de OT)"
                          >
                            +5h
                          </WjgButton>
                        </div>
                      </div>
                      {m.ultimo_mantenimiento_at && (
                        <div style={{ fontSize: '0.65rem', color: 'var(--text-subtle)', marginTop: '2px' }}>
                          Último cambio/mtto: {String(m.ultimo_mantenimiento_at).slice(0, 10)}
                        </div>
                      )}
                      {horometro.componentes.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                          {horometro.componentes.map(comp => {
                            const badgeVariant = comp.severidad === 'danger' ? 'danger' : comp.severidad === 'warning' ? 'warning' : 'success';
                            const toneBar = comp.severidad === 'danger' ? 'danger' : comp.severidad === 'warning' ? 'warning' : 'success';
                            return (
                              <div key={comp.repuesto.id} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-main)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {comp.repuesto.nombre}
                                  </span>
                                  <WjgBadge variant={badgeVariant}>{comp.etiqueta}</WjgBadge>
                                </div>
                                <WjgProgressBar
                                  percent={Math.min(100, comp.porcentajeUso)}
                                  size="sm"
                                  toneOverride={toneBar}
                                  label={`${comp.horasUsadas} / ${comp.vidaUtil} h (restan ${comp.horasRestantes} h)`}
                                  rightText={`${comp.porcentajeUso}%`}
                                />
                                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                  <WjgButton
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    leftIcon={<RotateCcw size={11} />}
                                    style={{ padding: '2px 7px', minHeight: '22px', fontSize: '0.65rem' }}
                                    onClick={() => handleReiniciarRepuesto(m, comp.repuesto)}
                                  >
                                    Cambiar / Reiniciar
                                  </WjgButton>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bloque 3: Tarifa Total Consolidada */}
                  <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
          <div style={{ marginTop: '24px', background: 'var(--bg-elevated)', border: '1px solid var(--wjg-tone-cyan-border)', borderRadius: '12px', padding: '18px 20px', boxShadow: 'var(--shadow-sm)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <div style={{ background: 'var(--wjg-tone-cyan-bg)', color: 'var(--brand-cyan)', padding: '8px', borderRadius: '8px', display: 'flex' }}>
                <Sparkles size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.02rem', color: 'var(--text-main)' }}>
                  ¿Cómo se calcula la tarifa por minuto de cada máquina y por qué es importante?
                </h3>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Metodología de costos de taller: Energía eléctrica real + fondo de reposición de componentes
                </span>
              </div>
            </div>

            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: '1.6' }}>
              <p style={{ margin: '0 0 10px 0' }}>
                La <strong>Tarifa por Minuto</strong> es el cobro técnico aplicado por cada minuto que una máquina está operando en un pedido. Para que el precio al cliente sea justo y el taller no pierda dinero, se divide en <strong>dos componentes transparentes</strong>:
              </p>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                <div style={{ background: 'var(--bg-surface)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', borderLeft: '4px solid var(--brand-cyan)' }}>
                  <div style={{ color: 'var(--brand-cyan)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Zap size={14} /> 1. Consumo Eléctrico Puro
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Calculado con la potencia real en Watts de la máquina y la tarifa del recibo (actualmente <strong>${config.tarifa_kwh || 834} COP/kWh</strong>).<br/>
                    <em>Fórmula:</em> (Watts ÷ 1000) × Tarifa kWh ÷ 60 min.<br/>
                    <em>Ejemplo:</em> 50 Watts = <strong>$0.70 COP/min</strong> ($41.70 COP/hora).
                  </div>
                </div>

                <div style={{ background: 'var(--bg-surface)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', borderLeft: '4px solid var(--wjg-tone-warning-accent)' }}>
                  <div style={{ color: 'var(--wjg-tone-warning-text)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Wrench size={14} /> 2. Fondo de Repuestos & Mantenimiento
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Recupera el desgaste de piezas que deben reemplazarse periódicamente (Film FEP, pantalla LCD mono, boquillas, placas PEI).<br/>
                    <em>Fórmula:</em> (Costo del repuesto) ÷ (Horas vida útil × 60 min).<br/>
                    <em>Ejemplo:</em> FEP ($75k/300h = $4.17/min) + LCD ($180k/2000h = $1.50/min).
                  </div>
                </div>
              </div>

              <div style={{ background: 'var(--wjg-tone-danger-bg)', border: '1px solid var(--wjg-tone-danger-border)', padding: '10px 14px', borderRadius: '8px', marginBottom: '14px' }}>
                <div style={{ color: 'var(--wjg-tone-danger-text)', fontWeight: 700, fontSize: '0.82rem' }}>
                  📌 ¿Por qué antes aparecía un costo alto de $6.255/min o más en la Anycubic Mono 4?
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', marginTop: '4px' }}>
                  En el archivo Excel histórico de WJGEEKS, se le asignaba a la impresora de resina un consumo inflado de <strong>0.45 kW (450 Watts)</strong> para que la energía por sí sola cobrara <strong>$6.255 COP/min</strong> y así cubrir la pantalla sin desglosarla. Si hoy se mantenía en 450W y además se le agregaban repuestos, la tarifa saltaba al doble (~$12.00 COP/min). Con la calibración actual, la máquina queda en sus <strong>50 Watts reales</strong> ($0.70/min) y los repuestos suman ~$5.67/min, logrando la tarifa exacta (~$6.36 COP/min) con total claridad contable.
                </div>
              </div>

              {/* Tabla de Referencia Típica */}
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse', textAlign: 'left', background: 'var(--bg-surface)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--brand-cyan)' }}>
                      <th style={{ padding: '8px 10px' }}>Equipo / Máquina</th>
                      <th style={{ padding: '8px 10px' }}>Potencia Real</th>
                      <th style={{ padding: '8px 10px' }}>Luz / hora</th>
                      <th style={{ padding: '8px 10px' }}>Luz / min</th>
                      <th style={{ padding: '8px 10px' }}>Repuestos Amortizados</th>
                      <th style={{ padding: '8px 10px' }}>Tarifa Total Sugerida</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--text-main)' }}>Anycubic MONO 4 (Resina 4K)</td>
                      <td style={{ padding: '8px 10px' }}>50 W (0.05 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$41.70</td>
                      <td style={{ padding: '8px 10px', color: 'var(--brand-cyan)' }}>$0.70/min</td>
                      <td style={{ padding: '8px 10px', color: 'var(--wjg-tone-warning-text)' }}>+$5.67/min (FEP + LCD)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$6.36 COP/min</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--text-main)' }}>Anycubic Mono X 6Ks (Resina 6K)</td>
                      <td style={{ padding: '8px 10px' }}>60 W (0.06 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$50.04</td>
                      <td style={{ padding: '8px 10px', color: 'var(--brand-cyan)' }}>$0.83/min</td>
                      <td style={{ padding: '8px 10px', color: 'var(--wjg-tone-warning-text)' }}>+$6.56/min (FEP 6K + LCD)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$7.39 COP/min</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--text-main)' }}>Bambulab P1S / P2S (Filamento FDM)</td>
                      <td style={{ padding: '8px 10px' }}>130 W (0.13 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$108.42</td>
                      <td style={{ padding: '8px 10px', color: 'var(--brand-cyan)' }}>$1.81/min</td>
                      <td style={{ padding: '8px 10px', color: 'var(--wjg-tone-warning-text)' }}>+$1.92/min (Nozzle + Cama)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$3.72 COP/min</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--text-main)' }}>Anycubic Wash & Cure 3</td>
                      <td style={{ padding: '8px 10px' }}>48 W (0.048 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$40.03</td>
                      <td style={{ padding: '8px 10px', color: 'var(--brand-cyan)' }}>$0.67/min</td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>$0 (Sin repuestos)</td>
                      <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--brand-cyan)' }}>$0.67 COP/min</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--text-main)' }}>Compresor Paasche S220R</td>
                      <td style={{ padding: '8px 10px' }}>150 W (0.15 kW)</td>
                      <td style={{ padding: '8px 10px' }}>$125.10</td>
                      <td style={{ padding: '8px 10px', color: 'var(--brand-cyan)' }}>$2.09/min</td>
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


      {showMaquinaModal && itemEnEdicion && (
        <MaquinaModal
          itemEnEdicion={itemEnEdicion}
          setItemEnEdicion={setItemEnEdicion}
          config={config}
          onSave={handleSaveMaquina}
          onClose={() => setShowMaquinaModal(false)}
        />
      )}
    </>
  );
};
