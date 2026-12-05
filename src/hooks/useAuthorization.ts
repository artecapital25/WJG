import { useMemo } from 'react';
import { HubType } from '../components/ui/BottomNavBar';
import { TabType } from '../types';
import { HubAreaPermission, UsuarioTaller } from '../types/usuarios.types';

const ALL_AREAS: HubAreaPermission[] = ['ventas', 'taller', 'finanzas', 'gestion', 'herramientas'];

export function useAuthorization(activeOperatorName: string = 'Juan', usuarios: UsuarioTaller[] = []) {
  // Encontrar el usuario activo en la lista o aplicar fallback seguro por nombre oficial
  const currentUser = useMemo(() => {
    const cleanName = (activeOperatorName || '').trim().toLowerCase();
    const found = usuarios.find(u => u.nombre.toLowerCase().includes(cleanName));
    if (found) {
      return {
        ...found,
        permisos_areas: ALL_AREAS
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

  const permisos: HubAreaPermission[] = useMemo(() => {
    if (!currentUser.activo) return [];
    return ALL_AREAS;
  }, [currentUser]);

  const hasPermission = (_area: HubAreaPermission): boolean => {
    return Boolean(currentUser.activo);
  };

  const canAccessHub = (_hub: HubType): boolean => {
    return Boolean(currentUser.activo);
  };

  const canAccessTab = (_tab: TabType): boolean => {
    return Boolean(currentUser.activo);
  };

  return {
    currentUser,
    permisos,
    hasPermission,
    canAccessHub,
    canAccessTab,
    isGermanAdmin: Boolean(currentUser.activo)
  };
}
