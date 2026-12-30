import React, { useState, useEffect } from 'react';
import { 
  Users, UserPlus, Shield, ShieldCheck, Smartphone, 
  KeyRound, RefreshCw, Power, MessageSquare, Edit3, 
  AlertCircle,
  Mail, Phone,
  Eye, EyeOff, Laptop, Tablet, Clock, AlertTriangle,
  Trash2, Briefcase, DollarSign
} from 'lucide-react';
import { useUsuariosTaller } from '../../hooks/useUsuariosTaller';
import { UsuarioTaller, HubAreaPermission, HUB_PERMISSIONS_CONFIG, parseDispositivoInfo } from '../../types/usuarios.types';
import { CambiarPinModal } from '../auth/CambiarPinModal';
import { ModalDispositivosUsuario } from './ModalDispositivosUsuario';
import { formatWhatsAppPhone, openWhatsApp } from '../../services/whatsappService';
import {
  WjgButton,
  WjgConfirmModal,
  WjgModal,
  WjgNumberInput,
  WjgSelect,
  toast,
} from '../ui';

const ROLES_PREDEFINIDOS = [
  { id: 'ADMIN_COBRANZAS', label: 'Administrador • Acceso Total', badgeColor: '#0ea5e9' },
  { id: 'PINTURA_ACABADOS', label: 'Pintura & Acabados', badgeColor: '#c084fc' },
  { id: 'IMPRESION_MANTENIMIENTO', label: 'Impresión & Mantenimiento', badgeColor: '#34d399' },
  { id: 'VENTAS_POS', label: 'Ventas & Caja POS', badgeColor: '#f59e0b' }
];

const AREAS_SUGERIDAS = [
  'Encargado del Taller (Impresión 3D y Mantenimiento)',
  'Pintura, Acabados y Redes',
  'Aplicación, Backoffice, Ventas y Redes',
  'Diseño 3D & Post-procesado'
];

export const PersonalView: React.FC = () => {
  const {
    usuarios,
    isLoading,
    isError,
    errorMessage,
    fetchUsuarios,
    verificarDuplicado,
    createUsuario,
    updateUsuario,
    deleteUsuario,
    toggleActivo,
    cambiarPin,
    recuperarPin,
    marcarDispositivoSeguro,
    revocarDispositivoSeguro
  } = useUsuariosTaller();

  // Modales
  const [showModalForm, setShowModalForm] = useState(false);
  const [editingUser, setEditingUser] = useState<UsuarioTaller | null>(null);

  const [showPinModal, setShowPinModal] = useState(false);
  const [pinTargetUser, setPinTargetUser] = useState<UsuarioTaller | null>(null);

  const [showDispositivosModal, setShowDispositivosModal] = useState(false);
  const [dispositivosTargetUser, setDispositivosTargetUser] = useState<UsuarioTaller | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<UsuarioTaller | null>(null);

  // Formulario
  const [nombre, setNombre] = useState('');
  const [rol, setRol] = useState<string>('ADMIN_COBRANZAS');
  const [areaResponsabilidad, setAreaResponsabilidad] = useState('');
  const [costoHora, setCostoHora] = useState<number>(10000);
  const [aplicaManoObra, setAplicaManoObra] = useState<boolean>(true);
  const [telefono, setTelefono] = useState('');
  const [telefonoNotif, setTelefonoNotif] = useState('');
  const [email, setEmail] = useState('');
  const [cedula, setCedula] = useState('');
  const [permisos, setPermisos] = useState<HubAreaPermission[]>(['ventas', 'taller', 'finanzas', 'gestion', 'herramientas']);
  const [pinInicial, setPinInicial] = useState('1234');
  const [showPinForm, setShowPinForm] = useState(false);

  // Validación de duplicados en tiempo real
  const [duplicadoWarn, setDuplicadoWarn] = useState<{ campo: string; nombre: string } | null>(null);
  const [, setIsCheckingDuplicado] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Debounced check para teléfono
  useEffect(() => {
    if (!telefono || telefono.length < 7) {
      if (duplicadoWarn?.campo === 'telefono') setDuplicadoWarn(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIsCheckingDuplicado(true);
      const res = await verificarDuplicado('telefono', telefono, editingUser?.id);
      setIsCheckingDuplicado(false);
      if (res.existe) {
        setDuplicadoWarn({ campo: 'telefono', nombre: res.nombreExistente || 'otro colaborador' });
      } else if (duplicadoWarn?.campo === 'telefono') {
        setDuplicadoWarn(null);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [telefono, editingUser?.id]);

  // Debounced check para cédula
  useEffect(() => {
    if (!cedula || cedula.length < 5) {
      if (duplicadoWarn?.campo === 'cedula') setDuplicadoWarn(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIsCheckingDuplicado(true);
      const res = await verificarDuplicado('cedula', cedula, editingUser?.id);
      setIsCheckingDuplicado(false);
      if (res.existe) {
        setDuplicadoWarn({ campo: 'cedula', nombre: res.nombreExistente || 'otro colaborador' });
      } else if (duplicadoWarn?.campo === 'cedula') {
        setDuplicadoWarn(null);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [cedula, editingUser?.id]);

  // Debounced check para email
  useEffect(() => {
    if (!email || !email.includes('@')) {
      if (duplicadoWarn?.campo === 'email') setDuplicadoWarn(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIsCheckingDuplicado(true);
      const res = await verificarDuplicado('email', email, editingUser?.id);
      setIsCheckingDuplicado(false);
      if (res.existe) {
        setDuplicadoWarn({ campo: 'email', nombre: res.nombreExistente || 'otro colaborador' });
      } else if (duplicadoWarn?.campo === 'email') {
        setDuplicadoWarn(null);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [email, editingUser?.id]);

  const handleOpenCrear = () => {
    setEditingUser(null);
    setNombre('');
    setRol('ADMIN_COBRANZAS');
    setAreaResponsabilidad('');
    setCostoHora(10000);
    setAplicaManoObra(true);
    setTelefono('');
    setTelefonoNotif('');
    setEmail('');
    setCedula('');
    setPermisos(['ventas', 'taller', 'finanzas', 'gestion', 'herramientas']);
    setPinInicial('1234');
    setDuplicadoWarn(null);
    setShowModalForm(true);
  };

  const handleOpenEditar = (user: UsuarioTaller) => {
    setEditingUser(user);
    setNombre(user.nombre);
    setRol(user.rol || 'ADMIN_COBRANZAS');
    setAreaResponsabilidad(user.area_responsabilidad || '');
    setCostoHora(Number(user.costo_hora) > 0 ? Number(user.costo_hora) : 10000);
    setAplicaManoObra(user.aplica_mano_obra !== undefined ? Boolean(user.aplica_mano_obra) : true);
    setTelefono(user.telefono);
    setTelefonoNotif(user.telefono_notificaciones);
    setEmail(user.email || '');
    setCedula(user.cedula || '');
    setPermisos(
      user.rol === 'ADMIN_COBRANZAS'
        ? ['ventas', 'taller', 'finanzas', 'gestion', 'herramientas']
        : (Array.isArray(user.permisos_areas) && user.permisos_areas.length > 0
            ? user.permisos_areas
            : ['taller'])
    );
    setPinInicial('');
    setDuplicadoWarn(null);
    setShowModalForm(true);
  };

  const handleDeleteColaborador = (user: UsuarioTaller) => {
    setDeleteConfirmUser(user);
  };

  const confirmDeleteColaborador = async () => {
    if (!deleteConfirmUser) return;
    const res = await deleteUsuario(deleteConfirmUser.id);
    if (res.success) {
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
    setDeleteConfirmUser(null);
  };

  const handleTogglePermisoArea = (area: HubAreaPermission) => {
    setPermisos(prev => {
      if (prev.includes(area)) {
        if (prev.length === 1) {
          toast.warning('El colaborador debe tener acceso al menos a un área de trabajo.');
          return prev;
        }
        return prev.filter(p => p !== area);
      } else {
        return [...prev, area];
      }
    });
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim() || !telefono.trim()) {
      toast.warning('Ingresa al menos el nombre y teléfono del colaborador.');
      return;
    }

    if (duplicadoWarn) {
      toast.error(`Conflicto de unicidad: El campo ${duplicadoWarn.campo} ya pertenece a ${duplicadoWarn.nombre}.`);
      return;
    }

    setSubmitting(true);
    const costoHoraFinal = Math.max(0, Number(costoHora) || 0);
    const costoMinutoFinal = Number((costoHoraFinal / 60).toFixed(2));

    if (editingUser) {
      const updateData: any = {
        nombre: nombre.trim(),
        rol,
        area_responsabilidad: areaResponsabilidad.trim() || undefined,
        costo_hora: costoHoraFinal,
        costo_minuto: costoMinutoFinal,
        aplica_mano_obra: aplicaManoObra,
        telefono: telefono.trim(),
        telefono_notificaciones: telefonoNotif.trim() || telefono.trim(),
        email: email.trim() || undefined,
        cedula: cedula.trim() || undefined,
        permisos_areas: permisos
      };
      if (pinInicial.trim()) {
        updateData.pin_acceso = pinInicial.trim();
      }

      const res = await updateUsuario(editingUser.id, updateData);

      setSubmitting(false);
      if (res.success) {
        toast.success(res.message);
        setShowModalForm(false);
      } else {
        toast.error(res.message);
      }
    } else {
      const res = await createUsuario({
        nombre: nombre.trim(),
        rol,
        area_responsabilidad: areaResponsabilidad.trim() || undefined,
        costo_hora: costoHoraFinal > 0 ? costoHoraFinal : 10000,
        costo_minuto: costoHoraFinal > 0 ? costoMinutoFinal : 166.67,
        aplica_mano_obra: aplicaManoObra,
        telefono: telefono.trim(),
        telefono_notificaciones: telefonoNotif.trim() || telefono.trim(),
        email: email.trim() || undefined,
        cedula: cedula.trim() || undefined,
        permisos_areas: permisos,
        pin_acceso: pinInicial.trim() || '1234'
      });

      setSubmitting(false);
      if (res.success) {
        toast.success(res.message);
        setShowModalForm(false);
      } else {
        toast.error(res.message);
      }
    }
  };

  const handleSendWhatsAppWelcome = (u: UsuarioTaller) => {
    const phone = formatWhatsAppPhone(u.telefono_notificaciones || u.telefono);
    const msg = encodeURIComponent(
      `👋 ¡Hola *${u.nombre}*! Te damos la bienvenida oficial al equipo operativo de *WJGEEKS 3D PRO* 🚀\n\n` +
      `Tus datos de acceso al sistema son:\n` +
      `🌐 *Plataforma:* ${window.location.origin}\n` +
      `👤 *Operador:* ${u.nombre}\n` +
      `📱 *Teléfono:* ${u.telefono}\n` +
      `🔐 *Clave o PIN:* ${u.pin_acceso || '1234'}\n` +
      `📋 *Áreas Asignadas:* ${u.permisos_areas?.join(', ') || 'taller'}\n\n` +
      `ℹ️ Puedes ingresar con este PIN o utilizar tu propia contraseña alfanumérica en el inicio de sesión.`
    );
    openWhatsApp(`https://wa.me/${phone}?text=${msg}`);
  };

  const getRoleBadge = (rolStr: string) => {
    const found = ROLES_PREDEFINIDOS.find(r => r.id === rolStr);
    if (found) return found;
    return { id: rolStr, label: rolStr, badgeColor: '#38bdf8' };
  };

  const formatUltimaConexion = (iso?: string | null) => {
    if (!iso) {
      return { texto: 'Sin conexiones registradas', color: 'var(--text-subtle)', enLinea: false };
    }
    try {
      const fecha = new Date(iso);
      const ahora = new Date();
      const diffMin = Math.round((ahora.getTime() - fecha.getTime()) / (1000 * 60));

      if (diffMin <= 15) {
        return { texto: 'En línea ahora', color: 'var(--wjg-tone-success-text)', enLinea: true };
      }
      if (diffMin < 60) {
        return { texto: `Hace ${diffMin} min`, color: 'var(--brand-cyan)', enLinea: false };
      }

      const diffHoras = Math.round(diffMin / 60);
      if (diffHoras < 24 && fecha.getDate() === ahora.getDate()) {
        const horaStr = fecha.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true });
        return { texto: `Hoy ${horaStr}`, color: 'var(--wjg-tone-warning-text)', enLinea: false };
      }

      if (diffHoras < 48) {
        return { texto: 'Ayer', color: 'var(--text-muted)', enLinea: false };
      }

      return {
        texto: fecha.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }),
        color: 'var(--text-subtle)',
        enLinea: false
      };
    } catch {
      return { texto: String(iso), color: 'var(--text-subtle)', enLinea: false };
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px', color: 'var(--text-main)', paddingBottom: '90px' }}>
      {/* Header Principal */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ padding: '10px', borderRadius: '14px', background: 'var(--wjg-tone-cyan-bg)', color: 'var(--brand-cyan)' }}>
              <Users size={24} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
                Personal del Taller & Control RBAC
              </h1>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                Directorio de operadores, control de accesos a Hubs y cambio seguro de PIN
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <WjgButton
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />}
            onClick={() => fetchUsuarios()}
          >
            Refrescar
          </WjgButton>

          <WjgButton
            variant="primary"
            size="sm"
            leftIcon={<UserPlus size={16} />}
            onClick={handleOpenCrear}
          >
            Nuevo Colaborador
          </WjgButton>
        </div>
      </div>

      {/* Banner de Error si falló la conexión */}
      {isError && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '12px',
          background: 'var(--wjg-tone-danger-bg)',
          border: '1px solid var(--wjg-tone-danger-border)',
          color: 'var(--wjg-tone-danger-text)',
          fontSize: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '20px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={18} />
            <span>{errorMessage || 'Error consultando la base de datos de usuarios.'}</span>
          </div>
          <button 
            onClick={() => fetchUsuarios()}
            style={{ background: 'none', border: 'none', color: 'var(--wjg-tone-danger-text)', textDecoration: 'underline', cursor: 'pointer', fontWeight: 700 }}
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Estado de Carga */}
      {isLoading && usuarios.length === 0 ? (
        <div className="glass-card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <RefreshCw size={28} className="animate-spin" style={{ margin: '0 auto 12px auto', color: 'var(--brand-cyan)' }} />
          <p style={{ margin: 0, fontWeight: 600 }}>Cargando directorio de personal desde Supabase...</p>
        </div>
      ) : usuarios.length === 0 ? (
        /* Empty State */
        <div className="glass-card" style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <Users size={36} style={{ margin: '0 auto 12px auto', opacity: 0.5 }} />
          <h3 style={{ color: 'var(--text-main)', margin: '0 0 6px 0', fontSize: '1.1rem' }}>No hay colaboradores registrados</h3>
          <p style={{ fontSize: '0.85rem', margin: '0 auto 18px auto', maxWidth: '400px' }}>
            Asegúrate de haber ejecutado el script SQL en Supabase o registra un nuevo colaborador para comenzar.
          </p>
          <WjgButton
            onClick={handleOpenCrear}
            variant="primary"
            size="sm"
            leftIcon={<UserPlus size={16} />}
          >
            Dar de Alta Colaborador
          </WjgButton>
        </div>
      ) : (
        /* Cuadrícula de Tarjetas de Colaboradores (Mobile-First y Responsiva) */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
          {usuarios.map(u => {
            const roleObj = getRoleBadge(u.rol);
            const userAreas = u.permisos_areas || ['taller'];
            const dispositivoData = parseDispositivoInfo(u.dispositivo_info);
            const conexionInfo = formatUltimaConexion(u.ultimo_acceso);

            return (
              <div 
                key={u.id}
                className="glass-card"
                style={{
                  padding: '20px',
                  borderRadius: '16px',
                  border: `1px solid ${u.activo ? 'var(--border-subtle)' : 'var(--wjg-tone-danger-border)'}`,
                  opacity: u.activo ? 1 : 0.72,
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  {/* Encabezado de Tarjeta con Avatar y Kill Switch */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        backgroundColor: `${roleObj.badgeColor}20`,
                        border: `1px solid ${roleObj.badgeColor}55`,
                        color: roleObj.badgeColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '1.1rem'
                      }}>
                        {u.nombre.charAt(0).toUpperCase()}
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                            {u.nombre}
                          </h3>
                        </div>
                        {u.cedula && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            C.C. {u.cedula}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Kill Switch Toggle */}
                    <button
                      type="button"
                      onClick={() => toggleActivo(u.id, !u.activo)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '9999px',
                        border: `1px solid ${u.activo ? 'var(--wjg-tone-success-border)' : 'var(--wjg-tone-danger-border)'}`,
                        backgroundColor: u.activo ? 'var(--wjg-tone-success-bg)' : 'var(--wjg-tone-danger-bg)',
                        color: u.activo ? 'var(--wjg-tone-success-text)' : 'var(--wjg-tone-danger-text)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                      title="Alternar estado activo / inactivo (Kill Switch)"
                    >
                      <Power size={11} />
                      <span>{u.activo ? 'Activo' : 'Bloqueado'}</span>
                    </button>
                  </div>

                  {/* Badge de Rol + Área de Responsabilidad */}
                  <div style={{ marginBottom: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '3px 8px',
                      borderRadius: '6px',
                      backgroundColor: `${roleObj.badgeColor}18`,
                      border: `1px solid ${roleObj.badgeColor}45`,
                      color: 'var(--text-main)',
                      fontSize: '0.72rem',
                      fontWeight: 700
                    }}>
                      <Shield size={11} color={roleObj.badgeColor} />
                      <span>{roleObj.label}</span>
                    </span>

                    {u.area_responsabilidad && (
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--wjg-tone-success-bg)',
                        border: '1px solid var(--wjg-tone-success-border)',
                        color: 'var(--wjg-tone-success-text)',
                        fontSize: '0.71rem',
                        fontWeight: 700
                      }}>
                        <Briefcase size={11} />
                        <span>{u.area_responsabilidad}</span>
                      </span>
                    )}
                  </div>

                  {/* Tarifa Mano de Obra Integrada para Cotizador */}
                  <div style={{
                    background: 'var(--wjg-tone-success-bg)',
                    border: '1px solid var(--wjg-tone-success-border)',
                    borderRadius: '10px',
                    padding: '9px 12px',
                    marginBottom: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: 'var(--wjg-tone-success-text)', fontWeight: 700 }}>
                      <DollarSign size={14} />
                      <span>Tarifa Hora: ${(Number(u.costo_hora) > 0 ? Number(u.costo_hora) : 10000).toLocaleString('es-CO')} COP</span>
                    </div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--brand-cyan)' }}>
                      ${(Number(u.costo_minuto) > 0 ? Number(u.costo_minuto) : Number(((Number(u.costo_hora) || 10000) / 60).toFixed(2))).toFixed(2)}/min
                      {u.aplica_mano_obra === false ? ' (Solo Admin)' : ' • Cotizador'}
                    </span>
                  </div>

                  {/* Datos de Contacto */}
                  <div style={{ 
                    background: 'var(--bg-elevated)', 
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '10px', 
                    padding: '10px 12px', 
                    fontSize: '0.78rem',
                    marginBottom: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)' }}>
                      <Phone size={13} color="var(--brand-cyan)" />
                      <span>{u.telefono}</span>
                      {u.telefono_notificaciones && u.telefono_notificaciones !== u.telefono && (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                          (Notif: +{u.telefono_notificaciones})
                        </span>
                      )}
                    </div>

                    {u.email && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
                        <Mail size={13} color="var(--text-subtle)" />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {u.email}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Espacio de Última Conexión y Dispositivo Registrado */}
                  <div style={{
                    background: 'var(--bg-elevated)',
                    borderRadius: '10px',
                    border: '1px solid var(--border-subtle)',
                    padding: '10px 12px',
                    marginBottom: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}>
                    {/* Fila 1: Última Conexión */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.74rem' }}>
                        <Clock size={13} color="var(--brand-cyan)" />
                        <span>Última Conexión:</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        {conexionInfo.enLinea && (
                          <span style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--wjg-tone-success-accent)',
                            display: 'inline-block'
                          }} />
                        )}
                        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: conexionInfo.color }}>
                          {conexionInfo.texto}
                        </span>
                      </div>
                    </div>

                    {/* Fila 2: Dispositivo Registrado (Seguro vs Nuevo) */}
                    {dispositivoData ? (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)', fontSize: '0.74rem', maxWidth: '190px' }}>
                          {dispositivoData.ultimo_dispositivo.tipo === 'movil' ? (
                            <Smartphone size={13} color="var(--brand-cyan)" />
                          ) : dispositivoData.ultimo_dispositivo.tipo === 'tablet' ? (
                            <Tablet size={13} color="var(--wjg-tone-purple-text)" />
                          ) : (
                            <Laptop size={13} color="var(--brand-cyan)" />
                          )}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={dispositivoData.ultimo_dispositivo.nombre}>
                            {dispositivoData.ultimo_dispositivo.nombre}
                          </span>
                        </div>

                        {dispositivoData.ultimo_dispositivo.es_seguro ? (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--wjg-tone-success-bg)',
                            color: 'var(--wjg-tone-success-text)',
                            border: '1px solid var(--wjg-tone-success-border)',
                            fontSize: '0.67rem',
                            fontWeight: 800
                          }}>
                            <ShieldCheck size={11} /> Seguro
                          </span>
                        ) : (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--wjg-tone-warning-bg)',
                            color: 'var(--wjg-tone-warning-text)',
                            border: '1px solid var(--wjg-tone-warning-border)',
                            fontSize: '0.67rem',
                            fontWeight: 800
                          }}>
                            <AlertTriangle size={11} /> Nuevo
                          </span>
                        )}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', fontStyle: 'italic', paddingTop: '2px' }}>
                        Sin dispositivos registrados
                      </div>
                    )}

                    {/* Enlace para ver historial de dispositivos */}
                    {dispositivoData && dispositivoData.historial_dispositivos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setDispositivosTargetUser(u);
                          setShowDispositivosModal(true);
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--brand-cyan)',
                          fontSize: '0.71rem',
                          cursor: 'pointer',
                          padding: '2px 0 0',
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          textDecoration: 'underline'
                        }}
                      >
                        <Laptop size={11} />
                        <span>Ver {dispositivoData.historial_dispositivos.length} dispositivo(s) registrados</span>
                      </button>
                    )}
                  </div>

                  {/* Permisos de Áreas (RBAC) */}
                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Módulos / Hubs Autorizados:
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {(['ventas', 'taller', 'finanzas', 'gestion', 'herramientas'] as HubAreaPermission[]).map(area => {
                        const hasArea = userAreas.includes(area);
                        const conf = HUB_PERMISSIONS_CONFIG[area];

                        return (
                          <span
                            key={area}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              backgroundColor: hasArea ? conf.bgColor : 'var(--bg-elevated)',
                              border: `1px solid ${hasArea ? conf.borderColor : 'var(--border-subtle)'}`,
                              color: hasArea ? 'var(--text-main)' : 'var(--text-subtle)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              opacity: hasArea ? 1 : 0.55
                            }}
                          >
                            <span style={{ color: hasArea ? conf.color : 'var(--text-subtle)' }}>{hasArea ? '✓' : '✕'}</span>
                            <span>{conf.label}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Acciones de la Tarjeta */}
                <div style={{ 
                  display: 'flex', 
                  gap: '8px', 
                  borderTop: '1px solid var(--border-subtle)', 
                  paddingTop: '12px',
                  flexWrap: 'wrap'
                }}>
                  <WjgButton
                    type="button"
                    onClick={() => handleOpenEditar(u)}
                    variant="secondary"
                    size="sm"
                    leftIcon={<Edit3 size={13} />}
                    style={{ flex: 1, fontSize: '0.75rem', padding: '6px 10px' }}
                    title="Editar datos, tarifa horaria, rol y permisos del colaborador"
                  >
                    Editar
                  </WjgButton>

                  <WjgButton
                    type="button"
                    onClick={() => {
                      setPinTargetUser(u);
                      setShowPinModal(true);
                    }}
                    variant="secondary"
                    size="sm"
                    leftIcon={<KeyRound size={13} />}
                    style={{ fontSize: '0.75rem', padding: '6px 10px', color: 'var(--brand-cyan)', borderColor: 'var(--wjg-tone-cyan-border)' }}
                    title="Cambiar PIN o contraseña de este colaborador"
                  >
                    Clave / PIN
                  </WjgButton>

                  <WjgButton
                    type="button"
                    onClick={() => handleSendWhatsAppWelcome(u)}
                    variant="whatsapp"
                    size="sm"
                    style={{ padding: '6px 10px' }}
                    title="Enviar credenciales o aviso por WhatsApp"
                  >
                    <MessageSquare size={13} />
                  </WjgButton>

                  <WjgButton
                    type="button"
                    onClick={() => handleDeleteColaborador(u)}
                    variant="danger"
                    size="sm"
                    style={{ padding: '6px 10px' }}
                    title="Eliminar colaborador del equipo"
                  >
                    <Trash2 size={13} />
                  </WjgButton>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Crear / Editar Colaborador */}
      {showModalForm && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(12px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => setShowModalForm(false)}
        >
          <div 
            style={{
              width: '100%',
              maxWidth: '540px',
              maxHeight: '92vh',
              overflowY: 'auto',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-specular)',
              borderRadius: '24px',
              padding: '28px 24px',
              boxShadow: 'var(--shadow-lg)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 4px 0', color: 'var(--text-main)' }}>
                  {editingUser ? `Editar Colaborador: ${editingUser.nombre}` : 'Alta de Nuevo Colaborador'}
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                  Asigna rol operativo, credenciales y matriz granular de accesos
                </p>
              </div>
              <button 
                onClick={() => setShowModalForm(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}
              >
                ✕
              </button>
            </div>

            {/* Alerta de Conflicto de Duplicidad en Tiempo Real */}
            {duplicadoWarn && (
              <div style={{
                padding: '10px 14px',
                borderRadius: '12px',
                backgroundColor: 'var(--wjg-tone-danger-bg)',
                border: '1px solid var(--wjg-tone-danger-border)',
                color: 'var(--wjg-tone-danger-text)',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '16px'
              }}>
                <AlertCircle size={16} />
                <span>
                  <strong>¡Atención!</strong> Este {duplicadoWarn.campo} ya se encuentra registrado con <strong>{duplicadoWarn.nombre}</strong>.
                </span>
              </div>
            )}

            <form onSubmit={handleSaveForm} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Nombre y Cédula */}
              <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '5px' }}>
                    NOMBRE COMPLETO:
                  </label>
                  <input 
                    type="text"
                    className="form-input"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    placeholder="ej: Andrés Martínez"
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '5px' }}>
                    CÉDULA (ÚNICA):
                  </label>
                  <input 
                    type="text"
                    className="form-input"
                    value={cedula}
                    onChange={e => setCedula(e.target.value)}
                    placeholder="ej: 1098765432"
                    style={duplicadoWarn?.campo === 'cedula' ? { borderColor: 'var(--wjg-tone-danger-accent)' } : undefined}
                  />
                </div>
              </div>

              {/* Teléfono y Correo */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '5px' }}>
                    WHATSAPP PRINCIPAL:
                  </label>
                  <input 
                    type="tel"
                    className="form-input"
                    value={telefono}
                    onChange={e => setTelefono(e.target.value)}
                    placeholder="ej: 3217273025"
                    required
                    style={duplicadoWarn?.campo === 'telefono' ? { borderColor: 'var(--wjg-tone-danger-accent)' } : undefined}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '5px' }}>
                    CORREO ELECTRÓNICO:
                  </label>
                  <input 
                    type="email"
                    className="form-input"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="ej: andres@wjgeeks.com"
                    style={duplicadoWarn?.campo === 'email' ? { borderColor: 'var(--wjg-tone-danger-accent)' } : undefined}
                  />
                </div>
              </div>

              {/* Rol Operativo */}
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                  ROL OPERATIVO:
                </label>
                <WjgSelect
                  value={rol}
                  onChange={setRol}
                  options={ROLES_PREDEFINIDOS.map(r => ({ value: r.id, label: r.label }))}
                />
              </div>

              {/* Área de Responsabilidad & Tarifa de Mano de Obra (Cotizador) */}
              <div style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: 'var(--wjg-tone-success-bg)',
                border: '1px solid var(--wjg-tone-success-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--wjg-tone-success-text)', marginBottom: '5px' }}>
                    ÁREA DE RESPONSABILIDAD EN LA EMPRESA:
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={areaResponsabilidad}
                    onChange={e => setAreaResponsabilidad(e.target.value)}
                    placeholder="Ej: Encargado del Taller / Pintura y Redes / Backoffice"
                  />
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
                    {AREAS_SUGERIDAS.map(sug => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setAreaResponsabilidad(sug)}
                        style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '6px',
                          padding: '2px 7px',
                          fontSize: '0.67rem',
                          color: 'var(--text-muted)',
                          cursor: 'pointer'
                        }}
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px', alignItems: 'end' }}>
                  <div>
                    <WjgNumberInput
                      label={
                        <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '0.74rem', fontWeight: 700, color: 'var(--wjg-tone-success-text)' }}>
                          <span>TARIFA HORA EN COTIZADOR (COP/h):</span>
                          <span style={{ color: 'var(--brand-cyan)', marginLeft: '8px' }}>${((Number(costoHora) || 0) / 60).toFixed(2)}/min</span>
                        </span>
                      }
                      unit="COP/h"
                      min={0}
                      step="any"
                      placeholder="10000"
                      value={costoHora}
                      onChange={setCostoHora}
                      inputStyle={{ color: 'var(--wjg-tone-success-text)', fontWeight: 800 }}
                    />
                  </div>

                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.76rem',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                    padding: '10px',
                    borderRadius: '10px',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)'
                  }}>
                    <input
                      type="checkbox"
                      checked={aplicaManoObra}
                      onChange={e => setAplicaManoObra(e.target.checked)}
                      style={{ accentColor: 'var(--wjg-tone-success-accent)', width: '16px', height: '16px' }}
                    />
                    <span>Aplica en Cotizador</span>
                  </label>
                </div>
              </div>

              {/* Matriz Granular de Permisos por Áreas */}
              <div style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)'
              }}>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                  MATRIZ DE ACCESO A HUBS (RBAC):
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                  {(['ventas', 'taller', 'finanzas', 'gestion', 'herramientas'] as HubAreaPermission[]).map(area => {
                    const conf = HUB_PERMISSIONS_CONFIG[area];
                    const isChecked = permisos.includes(area);

                    return (
                      <div
                        key={area}
                        onClick={() => handleTogglePermisoArea(area)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: isChecked ? `1px solid ${conf.borderColor}` : '1px solid var(--border-subtle)',
                          background: isChecked ? conf.bgColor : 'var(--bg-surface)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <input 
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          style={{ accentColor: conf.color, cursor: 'pointer' }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.8rem', color: isChecked ? 'var(--text-main)' : 'var(--text-muted)' }}>
                            {conf.label}
                          </div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                            {conf.submodulos.slice(0, 2).join(', ')}...
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Clave / PIN de Acceso (Tanto para Nuevo como Edición) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {editingUser ? 'CAMBIAR CLAVE / PIN (OPCIONAL):' : 'CLAVE O PIN DE ACCESO:'}
                  </label>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)' }}>
                    PIN numérico o clave alfanumérica
                  </span>
                </div>
                <div style={{ position: 'relative' }}>
                  <input 
                    type={showPinForm ? 'text' : 'password'}
                    className="form-input"
                    value={pinInicial}
                    onChange={e => setPinInicial(e.target.value)}
                    placeholder={editingUser ? 'Dejar en blanco para conservar la actual...' : 'ej: 1234 o ClaveSegura#2026'}
                    required={!editingUser}
                    style={{
                      paddingRight: '40px',
                      color: 'var(--brand-cyan)',
                      fontWeight: 700,
                      fontSize: '0.92rem',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPinForm(!showPinForm)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-subtle)',
                      cursor: 'pointer'
                    }}
                  >
                    {showPinForm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', marginTop: '4px', display: 'block' }}>
                  💡 Cada colaborador puede usar un PIN numérico (mín. 4 dígitos) o una contraseña alfanumérica compleja según su preferencia.
                </span>
              </div>

              {/* Botones de Envío */}
              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <WjgButton
                  type="button"
                  variant="secondary"
                  onClick={() => setShowModalForm(false)}
                  style={{ flex: 1 }}
                >
                  Cancelar
                </WjgButton>
                <WjgButton
                  type="submit"
                  variant="save"
                  disabled={submitting || Boolean(duplicadoWarn)}
                  loading={submitting}
                  leftIcon={<ShieldCheck size={16} />}
                  style={{ flex: 2 }}
                >
                  {submitting ? 'Guardando...' : editingUser ? 'Actualizar Colaborador' : 'Crear Colaborador'}
                </WjgButton>
              </div>
            </form>
          </div>
        </div>
      )}

      <WjgConfirmModal
        isOpen={Boolean(deleteConfirmUser)}
        onClose={() => setDeleteConfirmUser(null)}
        onConfirm={confirmDeleteColaborador}
        title="Eliminar Colaborador"
        message={
          deleteConfirmUser
            ? `¿Eliminar definitivamente a "${deleteConfirmUser.nombre}" del equipo de Personal y del tarifario?\n\nEsta acción borrará su registro de Supabase y de la caché local.`
            : ''
        }
        confirmText="Eliminar Definitivamente"
        variant="danger"
      />

      {/* Modal de Cambio de PIN */}
      {pinTargetUser && (
        <CambiarPinModal
          isOpen={showPinModal}
          onClose={() => {
            setShowPinModal(false);
            setPinTargetUser(null);
          }}
          mode="internal"
          usuarioId={pinTargetUser.id}
          usuarioNombre={pinTargetUser.nombre}
          onCambiarPinInterno={cambiarPin}
          onRecuperarPin={recuperarPin}
          onSuccess={() => fetchUsuarios()}
        />
      )}

      {/* Modal de Gestión de Dispositivos Conectados */}
      {dispositivosTargetUser && (
        <ModalDispositivosUsuario
          isOpen={showDispositivosModal}
          onClose={() => {
            setShowDispositivosModal(false);
            setDispositivosTargetUser(null);
          }}
          usuario={dispositivosTargetUser}
          onMarcarSeguro={marcarDispositivoSeguro}
          onRevocarSeguro={revocarDispositivoSeguro}
        />
      )}
    </div>
  );
};
