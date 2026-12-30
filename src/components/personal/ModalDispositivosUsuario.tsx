import React from 'react';
import { 
  X, 
  Smartphone, 
  Laptop, 
  Tablet, 
  ShieldCheck, 
  AlertTriangle, 
  Clock, 
  Check, 
  Trash2, 
  Fingerprint,
  Monitor
} from 'lucide-react';
import { UsuarioTaller, parseDispositivoInfo } from '../../types/usuarios.types';
import { WjgButton } from '../ui';

interface ModalDispositivosUsuarioProps {
  isOpen: boolean;
  onClose: () => void;
  usuario: UsuarioTaller | null;
  onMarcarSeguro: (usuarioId: string, fingerprint: string) => Promise<boolean>;
  onRevocarSeguro: (usuarioId: string, fingerprint: string) => Promise<boolean>;
}

export const ModalDispositivosUsuario: React.FC<ModalDispositivosUsuarioProps> = ({
  isOpen,
  onClose,
  usuario,
  onMarcarSeguro,
  onRevocarSeguro
}) => {
  if (!isOpen || !usuario) return null;

  const consolidado = parseDispositivoInfo(usuario.dispositivo_info);
  const dispositivos = consolidado?.historial_dispositivos || [];

  const formatFecha = (iso?: string) => {
    if (!iso) return 'Sin fecha registrada';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return iso;
    }
  };

  const getDeviceIcon = (tipo?: string) => {
    switch (tipo) {
      case 'movil':
        return <Smartphone size={20} color="var(--brand-cyan)" />;
      case 'tablet':
        return <Tablet size={20} color="var(--wjg-tone-purple-text)" />;
      default:
        return <Laptop size={20} color="var(--brand-cyan)" />;
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 1000,
        fontFamily: 'var(--font-sans)'
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderRadius: '16px',
          border: '1px solid var(--wjg-tone-cyan-border)',
          maxWidth: '560px',
          width: '100%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-elevated)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              backgroundColor: 'var(--wjg-tone-cyan-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Monitor size={18} color="var(--brand-cyan)" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Dispositivos de Conexión
              </h3>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Colaborador: <strong style={{ color: 'var(--brand-cyan)' }}>{usuario.nombre}</strong> ({usuario.rol})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '4px'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Resumen de Último Acceso */}
        <div style={{
          padding: '12px 20px',
          background: 'var(--wjg-tone-cyan-bg)',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.8rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
            <Clock size={14} color="var(--brand-cyan)" />
            <span>Última conexión registrada:</span>
          </div>
          <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
            {formatFecha(usuario.ultimo_acceso || undefined)}
          </span>
        </div>

        {/* Lista de Dispositivos */}
        <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {dispositivos.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-subtle)' }}>
              <Monitor size={40} style={{ opacity: 0.4, margin: '0 auto 10px' }} />
              <p style={{ fontWeight: 700, color: 'var(--text-muted)', margin: '0 0 4px' }}>Sin dispositivos registrados aún</p>
              <p style={{ fontSize: '0.78rem', margin: 0 }}>
                El registro se creará automáticamente cuando este colaborador inicie sesión con su PIN o contraseña.
              </p>
            </div>
          ) : (
            dispositivos.map((dev, idx) => {
              const isLatest = idx === 0;

              return (
                <div
                  key={dev.id || dev.fingerprint || idx}
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderRadius: '12px',
                    border: `1px solid ${dev.es_seguro ? 'var(--wjg-tone-success-border)' : 'var(--wjg-tone-warning-border)'}`,
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-surface)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid var(--border-subtle)'
                      }}>
                        {getDeviceIcon(dev.tipo)}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)' }}>
                            {dev.nombre}
                          </span>
                          {isLatest && (
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              backgroundColor: 'var(--wjg-tone-cyan-bg)',
                              color: 'var(--wjg-tone-cyan-text)'
                            }}>
                              Actual / Más reciente
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {dev.so} • {dev.navegador} {dev.resolucion ? `• ${dev.resolucion}` : ''}
                        </span>
                      </div>
                    </div>

                    {/* Badge Estado de Confianza */}
                    {dev.es_seguro ? (
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--wjg-tone-success-bg)',
                        color: 'var(--wjg-tone-success-text)',
                        border: '1px solid var(--wjg-tone-success-border)',
                        fontSize: '0.72rem',
                        fontWeight: 800
                      }}>
                        <ShieldCheck size={13} />
                        <span>Dispositivo Seguro</span>
                      </span>
                    ) : (
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--wjg-tone-warning-bg)',
                        color: 'var(--wjg-tone-warning-text)',
                        border: '1px solid var(--wjg-tone-warning-border)',
                        fontSize: '0.72rem',
                        fontWeight: 800
                      }}>
                        <AlertTriangle size={13} />
                        <span>Nuevo / No Verificado</span>
                      </span>
                    )}
                  </div>

                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '8px',
                    fontSize: '0.72rem',
                    color: 'var(--text-muted)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                      <Fingerprint size={12} color="var(--text-subtle)" />
                      <span>Huella: <code style={{ color: 'var(--text-main)' }}>{dev.fingerprint || dev.id}</code></span>
                      <span style={{ margin: '0 4px' }}>•</span>
                      <span>Conectado: {formatFecha(dev.fecha_conexion)}</span>
                    </div>

                    {/* Acciones de Confianza */}
                    <div>
                      {dev.es_seguro ? (
                        <button
                          type="button"
                          onClick={() => onRevocarSeguro(usuario.id, dev.fingerprint || dev.id)}
                          style={{
                            background: 'var(--wjg-tone-danger-bg)',
                            border: '1px solid var(--wjg-tone-danger-border)',
                            borderRadius: '6px',
                            color: 'var(--wjg-tone-danger-text)',
                            padding: '3px 8px',
                            fontSize: '0.7rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title="Revocar confianza de este dispositivo"
                        >
                          <Trash2 size={11} /> Revocar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onMarcarSeguro(usuario.id, dev.fingerprint || dev.id)}
                          style={{
                            background: 'var(--wjg-tone-success-bg)',
                            border: '1px solid var(--wjg-tone-success-border)',
                            borderRadius: '6px',
                            color: 'var(--wjg-tone-success-text)',
                            padding: '3px 8px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title="Marcar como dispositivo de confianza para este usuario"
                        >
                          <Check size={11} /> Marcar como Seguro
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '14px 20px',
          borderTop: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-elevated)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>
            Total registrados: <strong>{dispositivos.length}</strong> dispositivo(s)
          </span>
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
          >
            Cerrar
          </WjgButton>
        </div>
      </div>
    </div>
  );
};
