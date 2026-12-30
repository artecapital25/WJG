import type { Cotizacion, CuentaCobro, OrdenTrabajo } from '../types';
import type { VentaExpress } from '../types/pos';
import type { UsuarioTaller } from '../types/usuarios.types';
import { otMatchesCuenta, otMatchesVenta, ventaMatchesCuenta } from '../components/cuentasCobro/cuentasCobroUtils';

export const UNASSIGNED_OWNER_VALUE = '__SIN_ASIGNAR__';
export const UNASSIGNED_OWNER_LABEL = 'Sin asignar';
export const MY_RECORDS_FILTER_VALUE = '__MIS_REGISTROS__';
export const DEFAULT_WORKSHOP_OPERATOR = 'Juan';

export interface OwnerVisualMeta {
  canonical: string | null;
  key: string;
  label: string;
  shortLabel: string;
  isUnassigned: boolean;
  color: string;
  bg: string;
  border: string;
}

export interface AssignableOwnerOption {
  name: string;
  id?: string;
}

const stripAccents = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const UNASSIGNED_TOKENS = new Set([
  '',
  'equipo',
  'equipo wjgeeks',
  'sin asignar',
  'sin asignar (historico)',
  'historico',
  'sistema',
  'taller',
  'operador',
  'operador 3d',
  '__sin_asignar__',
  'null',
  'undefined',
]);

/**
 * Normaliza variantes de nombres de operadores/vendedores al nombre canónico del equipo.
 * Devuelve null cuando el registro pertenece al histórico sin asignar o a etiquetas genéricas.
 */
export function normalizeOwnerName(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  const clean = stripAccents(trimmed);
  if (UNASSIGNED_TOKENS.has(clean)) return null;

  if (clean.startsWith('german')) return 'Germán';
  if (clean.startsWith('wendy')) return 'Wendy';
  if (clean.startsWith('juan')) return 'Juan';

  return trimmed;
}

/**
 * Devuelve tokens visuales semánticos y etiquetas consistentes por responsable.
 */
export function resolveOwnerMeta(raw?: string | null): OwnerVisualMeta {
  const canonical = normalizeOwnerName(raw);
  if (!canonical) {
    return {
      canonical: null,
      key: UNASSIGNED_OWNER_VALUE,
      label: 'Sin asignar (Histórico)',
      shortLabel: UNASSIGNED_OWNER_LABEL,
      isUnassigned: true,
      color: 'var(--wjg-tone-warning-text)',
      bg: 'var(--wjg-tone-warning-bg)',
      border: 'var(--wjg-tone-warning-border)',
    };
  }

  const key = stripAccents(canonical);
  if (key === 'german') {
    return {
      canonical: 'Germán',
      key: 'german',
      label: 'Germán',
      shortLabel: 'Germán',
      isUnassigned: false,
      color: 'var(--wjg-tone-cyan-text)',
      bg: 'var(--wjg-tone-cyan-bg)',
      border: 'var(--wjg-tone-cyan-border)',
    };
  }
  if (key === 'wendy') {
    return {
      canonical: 'Wendy',
      key: 'wendy',
      label: 'Wendy',
      shortLabel: 'Wendy',
      isUnassigned: false,
      color: 'var(--wjg-tone-purple-text)',
      bg: 'var(--wjg-tone-purple-bg)',
      border: 'var(--wjg-tone-purple-border)',
    };
  }
  if (key === 'juan') {
    return {
      canonical: 'Juan',
      key: 'juan',
      label: 'Juan',
      shortLabel: 'Juan',
      isUnassigned: false,
      color: 'var(--wjg-tone-success-text)',
      bg: 'var(--wjg-tone-success-bg)',
      border: 'var(--wjg-tone-success-border)',
    };
  }

  return {
    canonical,
    key,
    label: canonical,
    shortLabel: canonical.split(' ')[0] || canonical,
    isUnassigned: false,
    color: 'var(--wjg-tone-info-text)',
    bg: 'var(--wjg-tone-info-bg)',
    border: 'var(--wjg-tone-info-border)',
  };
}

/**
 * Construye la lista canónica de responsables asignables a partir de usuarios_taller o del equipo base.
 */
export function getAssignableOwners(usuarios?: UsuarioTaller[]): AssignableOwnerOption[] {
  const byKey = new Map<string, AssignableOwnerOption>();
  const baseNames = ['Germán', 'Wendy', 'Juan'];

  if (Array.isArray(usuarios) && usuarios.length > 0) {
    usuarios.forEach(u => {
      if (u.activo === false) return;
      const canonical = normalizeOwnerName(u.nombre);
      if (!canonical) return;
      const key = stripAccents(canonical);
      if (!byKey.has(key)) {
        byKey.set(key, { name: canonical, id: u.id });
      } else if (!byKey.get(key)!.id && u.id) {
        byKey.set(key, { name: canonical, id: u.id });
      }
    });
  }

  baseNames.forEach(name => {
    const key = stripAccents(name);
    if (!byKey.has(key)) {
      byKey.set(key, { name });
    }
  });

  return Array.from(byKey.values());
}

/**
 * Resuelve el UUID en usuarios_taller para un responsable dado.
 */
export function resolveOwnerId(
  ownerName?: string | null,
  usuarios?: UsuarioTaller[]
): string | undefined {
  const canonical = normalizeOwnerName(ownerName);
  if (!canonical || !Array.isArray(usuarios)) return undefined;
  const targetKey = stripAccents(canonical);
  const match = usuarios.find(u => {
    const uCanonical = normalizeOwnerName(u.nombre);
    return uCanonical && stripAccents(uCanonical) === targetKey;
  });
  return match?.id;
}

/**
 * Opciones estandarizadas para selects de filtro por responsable en todas las vistas.
 */
export function getOwnerFilterOptions(
  usuarios?: UsuarioTaller[],
  activeOperator?: string
): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [
    { value: 'todos', label: 'Todos los responsables' },
  ];

  const activeCanonical = normalizeOwnerName(activeOperator);
  if (activeCanonical) {
    options.push({
      value: MY_RECORDS_FILTER_VALUE,
      label: `⭐ Solo mis registros (${activeCanonical})`,
    });
  }

  getAssignableOwners(usuarios).forEach(owner => {
    options.push({
      value: owner.name,
      label: `👤 ${owner.name}`,
    });
  });

  options.push({
    value: UNASSIGNED_OWNER_VALUE,
    label: '⚠️ Sin asignar (Histórico)',
  });

  return options;
}

/**
 * Evalúa si un registro coincide con el filtro de responsable activo.
 */
export function matchesOwnerFilter(
  rawOwner: string | null | undefined,
  filterValue: string,
  activeOperator?: string
): boolean {
  if (!filterValue || filterValue === 'todos') return true;
  const normalizedOwner = normalizeOwnerName(rawOwner);

  if (filterValue === UNASSIGNED_OWNER_VALUE) {
    return normalizedOwner === null;
  }

  if (filterValue === MY_RECORDS_FILTER_VALUE) {
    const activeCanonical = normalizeOwnerName(activeOperator);
    if (!activeCanonical) return true;
    return normalizedOwner !== null && stripAccents(normalizedOwner) === stripAccents(activeCanonical);
  }

  const filterCanonical = normalizeOwnerName(filterValue);
  if (!filterCanonical) return normalizedOwner === null;
  return normalizedOwner !== null && stripAccents(normalizedOwner) === stripAccents(filterCanonical);
}

/**
 * Resuelve el responsable comercial de una Orden de Trabajo usando:
 * 1) ot.vendedor_responsable
 * 2) Cotización asociada
 * 3) Venta POS asociada
 */
export function resolveSaleOwnerForOT(
  ot: OrdenTrabajo,
  cotizaciones: Cotizacion[] = [],
  ventas: VentaExpress[] = []
): string | null {
  const direct = normalizeOwnerName(ot.vendedor_responsable);
  if (direct) return direct;

  if (ot.cotizacion_id || ot.cotizacion_numero) {
    const cotMatch = cotizaciones.find(
      c =>
        (ot.cotizacion_id && c.id === ot.cotizacion_id) ||
        (ot.cotizacion_numero && c.numero_cot === ot.cotizacion_numero)
    );
    const cotOwner = normalizeOwnerName(cotMatch?.vendedor);
    if (cotOwner) return cotOwner;
  }

  const posMatch = ventas.find(v => otMatchesVenta(ot, v));
  const posOwner = normalizeOwnerName(posMatch?.creado_por);
  if (posOwner) return posOwner;

  return null;
}

/**
 * Resuelve el responsable comercial de una Cuenta de Cobro usando:
 * 1) cuenta.vendedor_responsable
 * 2) Cotización asociada
 * 3) OT asociada
 * 4) Venta POS asociada
 */
export function resolveSaleOwnerForCuenta(
  cuenta: CuentaCobro,
  cotizaciones: Cotizacion[] = [],
  ordenes: OrdenTrabajo[] = [],
  ventas: VentaExpress[] = []
): string | null {
  const direct = normalizeOwnerName(cuenta.vendedor_responsable);
  if (direct) return direct;

  if (cuenta.cotizacion_id || cuenta.cotizacion_numero) {
    const cotMatch = cotizaciones.find(
      c =>
        (cuenta.cotizacion_id && c.id === cuenta.cotizacion_id) ||
        (cuenta.cotizacion_numero && c.numero_cot === cuenta.cotizacion_numero)
    );
    const cotOwner = normalizeOwnerName(cotMatch?.vendedor);
    if (cotOwner) return cotOwner;
  }

  const otMatch = ordenes.find(o => otMatchesCuenta(o, cuenta));
  if (otMatch) {
    const otOwner = resolveSaleOwnerForOT(otMatch, cotizaciones, ventas);
    if (otOwner) return otOwner;
  }

  const posMatch = ventas.find(v => ventaMatchesCuenta(v, cuenta));
  const posOwner = normalizeOwnerName(posMatch?.creado_por);
  if (posOwner) return posOwner;

  return null;
}
