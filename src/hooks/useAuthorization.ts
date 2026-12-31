import { useMemo } from 'react';
import { HubType } from '../components/ui/BottomNavBar';
import { TabType } from '../types';
import { HubAreaPermission, UsuarioTaller } from '../types/usuarios.types';

const ALL_AREAS: HubAreaPermission[] = ['ventas', 'taller', 'finanzas', 'gestion', 'herramientas'];
export const AREA_ADMIN_ROLES = ['ADMIN_COBRANZAS', 'PINTURA_ACABADOS', 'IMPRESION_MANTENIMIENTO'];

export function canRoleManagePayments(rol?: string, activo: boolean = true): boolean {
  return Boolean(activo && rol && AREA_ADMIN_ROLES.includes(rol));
}

const TAB_TO_AREA: Record<Exclude<TabType, 'inicio'>, HubAreaPermission> = {
  cotizador: 'ventas',
  cotizaciones: 'ventas',
  pos: 'ventas',
  radar_comercial: 'ventas',
  whatsapp_comercial: 'ventas',
  envios: 'ventas',
  workflow: 'taller',
  stock: 'taller',
  materiales: 'taller',
  calendario: 'taller',
  seguimiento: 'taller',
  cuentas: 'finanzas',
  finanzas: 'finanzas',
  analitica: 'finanzas',
  plan: 'finanzas',
  herramientas: 'herramientas',
  stl: 'herramientas',
  catalogos: 'gestion',
  directorio: 'gestion',
  tareas: 'gestion',
  marketing: 'gestion',
  usuarios: 'gestion',
  plantillas: 'gestion',
  manual: 'gestion'
};

export function useAuthorization(activeOperatorName: string = 'Juan', usuarios: UsuarioTaller[] = []) {
  // Encontrar el usuario activo en la lista o aplicar fallback seguro
  const currentUser = useMemo(() => {
    const cleanName = (activeOperatorName || '').trim().toLowerCase();
    const found = usuarios.find(u => u.nombre.toLowerCase().includes(cleanName));
    if (found) {
      const esAdmin = found.rol === 'ADMIN_COBRANZAS';
      const areas: HubAreaPermission[] = esAdmin
        ? ALL_AREAS
        : (Array.isArray(found.permisos_areas) && found.permisos_areas.length > 0
            ? found.permisos_areas
            : ['taller']);
      return {
        ...found,
        permisos_areas: areas
      };
    }

    // Fallbacks mínimos sin PII mientras carga el directorio desde Supabase
    return {
      id: '',
      nombre: activeOperatorName ? activeOperatorName.trim() : 'Operador',
      rol: 'ADMIN_COBRANZAS',
      telefono: '',
      telefono_notificaciones: '',
      permisos_areas: ALL_AREAS,
      activo: true
    };
  }, [activeOperatorName, usuarios]);

  const isAdmin = Boolean(currentUser.activo && currentUser.rol === 'ADMIN_COBRANZAS');
  const isAreaAdmin = canRoleManagePayments(currentUser.rol, currentUser.activo);
  const canManagePayments = isAreaAdmin;
  const canReversePayments = isAreaAdmin;

  const permisos: HubAreaPermission[] = useMemo(() => {
    if (!currentUser.activo) return [];
    if (isAdmin) return ALL_AREAS;
    return currentUser.permisos_areas || [];
  }, [currentUser, isAdmin]);

  const hasPermission = (area: HubAreaPermission): boolean => {
    if (!currentUser.activo) return false;
    if (isAdmin) return true;
    return permisos.includes(area);
  };

  const canAccessHub = (hub: HubType): boolean => {
    if (hub === 'inicio') return Boolean(currentUser.activo);
    return hasPermission(hub as HubAreaPermission);
  };

  const canAccessTab = (tab: TabType): boolean => {
    if (!currentUser.activo) return false;
    if (tab === 'inicio') return true;
    if (isAdmin) return true;
    if (tab === 'seguimiento') return true;
    const area = TAB_TO_AREA[tab];
    return area ? permisos.includes(area) : false;
  };

  return {
    currentUser,
    permisos,
    hasPermission,
    canAccessHub,
    canAccessTab,
    isAdmin,
    isAreaAdmin,
    canManagePayments,
    canReversePayments,
    isGermanAdmin: isAdmin
  };
}
