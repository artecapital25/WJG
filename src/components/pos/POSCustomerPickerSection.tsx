import React from 'react';
import { Users, Link2, X } from 'lucide-react';
import type { Cliente } from '../../types';
import type { buscarCoincidenciasCliente } from '../../utils/customerClassification';

type CoincidenciaClienteResult = ReturnType<typeof buscarCoincidenciasCliente>;

interface POSCustomerPickerSectionProps {
  clientes: Cliente[];
  clienteIdSeleccionado: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteNitCc: string;
  clienteCorreo: string;
  mostrarSugerenciasCliente: boolean;
  homonimoIgnorado: boolean;
  coincidenciaCliente: CoincidenciaClienteResult;
  sugerenciasAutocompletar: Cliente[];
  onNombreChange: (v: string) => void;
  onTelefonoChange: (v: string) => void;
  onNitCcChange: (v: string) => void;
  onCorreoChange: (v: string) => void;
  onMostrarSugerenciasChange: (v: boolean) => void;
  onIgnorarHomonimo: (v: boolean) => void;
  onSelectCliente: (cli: Cliente) => void;
  onLimpiarCliente: () => void;
}

export const POSCustomerPickerSection: React.FC<POSCustomerPickerSectionProps> = ({
  clientes,
  clienteIdSeleccionado,
  clienteNombre,
  clienteTelefono,
  clienteNitCc,
  clienteCorreo,
  mostrarSugerenciasCliente,
  homonimoIgnorado,
  coincidenciaCliente,
  sugerenciasAutocompletar,
  onNombreChange,
  onTelefonoChange,
  onNitCcChange,
  onCorreoChange,
  onMostrarSugerenciasChange,
  onIgnorarHomonimo,
  onSelectCliente,
  onLimpiarCliente
}) => {
  return (
            <div style={{ background: 'rgba(56, 189, 248, 0.04)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '10px', padding: '12px', marginBottom: '14px', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Users size={14} />
                  <span>CLIENTE / COMPRADOR (Directorio Único: {clientes.length})</span>
                </span>
                {(clienteIdSeleccionado || clienteNombre || clienteTelefono || clienteNitCc || clienteCorreo) && (
                  <button
                    type="button"
                    onClick={onLimpiarCliente}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '0.7rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                  >
                    <X size={12} />
                    <span>Limpiar cliente</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 155px), 1fr))', gap: '10px', marginBottom: '10px', minWidth: 0 }}>
                <div style={{ position: 'relative' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    NOMBRE COMPLETO / BUSCAR *:
                  </label>
                  <input 
                    type="text" 
                    className="form-input"
                    placeholder="Buscar o escribir nombre..."
                    value={clienteNombre}
                    onFocus={() => onMostrarSugerenciasChange(true)}
                    onBlur={() => setTimeout(() => onMostrarSugerenciasChange(false), 200)}
                    onChange={e => {
                      onNombreChange(e.target.value);
                      onMostrarSugerenciasChange(true);
                      onIgnorarHomonimo(false);
                    }}
                    required
                  />
                  {mostrarSugerenciasCliente && sugerenciasAutocompletar.length > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      zIndex: 60,
                      marginTop: '4px',
                      background: 'var(--bg-popover)',
                      border: '1px solid var(--border-active)',
                      borderRadius: '10px',
                      boxShadow: 'var(--shadow-popover)',
                      maxHeight: '210px',
                      overflowY: 'auto'
                    }}>
                      {sugerenciasAutocompletar.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={e => {
                            e.preventDefault();
                            onSelectCliente(c);
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '8px 10px',
                            background: clienteIdSeleccionado === c.id ? 'var(--wjg-tone-info-bg)' : 'transparent',
                            border: 'none',
                            borderBottom: '1px solid var(--border-subtle)',
                            color: 'var(--text-main)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '2px'
                          }}
                        >
                          <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{c.nombre}</span>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                            📱 {c.telefono || 'Sin tel'} {c.nit_cc ? `• 🆔 ${c.nit_cc}` : ''} {c.correo ? `• ✉️ ${c.correo}` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    TELÉFONO (WHATSAPP):
                  </label>
                  <input 
                    type="tel" 
                    className="form-input"
                    placeholder="Ej: 3202796115"
                    value={clienteTelefono}
                    onChange={e => onTelefonoChange(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 155px), 1fr))', gap: '10px', marginBottom: '10px', minWidth: 0 }}>
                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    CÉDULA / NIT (OPCIONAL):
                  </label>
                  <input 
                    type="text" 
                    className="form-input"
                    placeholder="Ej: 1018480904"
                    value={clienteNitCc}
                    onChange={e => onNitCcChange(e.target.value)}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    CORREO ELECTRÓNICO (OPCIONAL):
                  </label>
                  <input 
                    type="email" 
                    className="form-input"
                    placeholder="cliente@correo.com"
                    value={clienteCorreo}
                    onChange={e => onCorreoChange(e.target.value)}
                  />
                </div>
              </div>

              {/* Aviso de Cliente Existente Vinculado Automáticamente */}
              {coincidenciaCliente.exactMatch && (
                <div style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  borderRadius: '8px',
                  padding: '8px 10px',
                  marginBottom: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}>
                  <div style={{ fontSize: '0.74rem', color: '#86efac', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Link2 size={14} color="#34d399" />
                    <span>
                      <strong>Vinculado a {coincidenciaCliente.exactMatch.nombre}</strong>
                      {' '}({coincidenciaCliente.matchReason === 'nit_cc' ? 'por Cédula/NIT' : coincidenciaCliente.matchReason === 'telefono' ? 'por Teléfono' : coincidenciaCliente.matchReason === 'correo' ? 'por Correo' : 'del Directorio'}). Los cambios actualizarán su ficha.
                    </span>
                  </div>
                  {(
                    (!clienteTelefono.trim() && coincidenciaCliente.exactMatch.telefono) ||
                    (!clienteNitCc.trim() && coincidenciaCliente.exactMatch.nit_cc) ||
                    (!clienteCorreo.trim() && coincidenciaCliente.exactMatch.correo) ||
                    clienteIdSeleccionado !== coincidenciaCliente.exactMatch.id
                  ) && (
                    <button
                      type="button"
                      onClick={() => onSelectCliente(coincidenciaCliente.exactMatch!)}
                      style={{
                        background: 'rgba(16, 185, 129, 0.25)',
                        border: '1px solid rgba(16, 185, 129, 0.5)',
                        color: '#ecfdf5',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Cargar datos completos
                    </button>
                  )}
                </div>
              )}

              {/* Tarjeta de Cotejo cuando solo coincide por Nombre (previene duplicados al dar solo nombre) */}
              {!coincidenciaCliente.exactMatch && coincidenciaCliente.nameMatches.length > 0 && !homonimoIgnorado && (
                <div style={{
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  borderRadius: '8px',
                  padding: '10px',
                  marginBottom: '8px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#fbbf24' }}>
                      ⚠️ Encontramos {coincidenciaCliente.nameMatches.length} cliente(s) similar(es) en la base de datos:
                    </span>
                    <button
                      type="button"
                      onClick={() => onIgnorarHomonimo(true)}
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-muted)',
                        borderRadius: '6px',
                        padding: '2px 8px',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Es otra persona (Crear nuevo)
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {coincidenciaCliente.nameMatches.slice(0, 3).map(cand => (
                      <div key={cand.id} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'var(--bg-elevated)',
                        padding: '6px 8px',
                        borderRadius: '6px',
                        gap: '8px',
                        flexWrap: 'wrap'
                      }}>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-main)' }}>
                          <strong>{cand.nombre}</strong>
                          <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>
                            📱 {cand.telefono || 'Sin tel'} {cand.nit_cc ? `• 🆔 ${cand.nit_cc}` : ''} {cand.correo ? `• ✉️ ${cand.correo}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectCliente(cand)}
                          style={{
                            background: 'rgba(56, 189, 248, 0.2)',
                            border: '1px solid rgba(56, 189, 248, 0.45)',
                            color: '#7dd3fc',
                            borderRadius: '6px',
                            padding: '3px 8px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Vincular este cliente
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Clientes Recientes Chips */}
              {clientes.length > 0 && (
                <div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)', display: 'block', marginBottom: '4px' }}>
                    Acceso rápido directorio:
                  </span>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    {clientes.slice(0, 5).map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectCliente(c)}
                        style={{
                          background: clienteIdSeleccionado === c.id ? 'rgba(56, 189, 248, 0.25)' : 'rgba(56, 189, 248, 0.08)',
                          border: '1px solid rgba(56, 189, 248, 0.25)',
                          borderRadius: '6px',
                          padding: '2px 7px',
                          fontSize: '0.69rem',
                          color: 'var(--brand-cyan)',
                          cursor: 'pointer'
                        }}
                      >
                        {c.nombre.split(' ').slice(0, 2).join(' ')}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
  );
};
