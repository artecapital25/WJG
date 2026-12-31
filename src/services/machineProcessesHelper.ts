import type { MaquinaInvolucrada } from '../types';

/**
 * Normaliza el nombre de un proceso de máquina para comparaciones seguras
 * (trim, minúsculas y sin tildes/diacríticos).
 */
export function normalizeProcessName(proceso?: string): string {
  return (proceso || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Claves normalizadas de procesos base generados automáticamente por el motor de cálculo.
 * Nunca deben hidratarse ni re-agregarse como procesos extra/adicionales.
 */
export const BASE_MACHINE_PROCESS_KEYS: ReadonlySet<string> = new Set([
  'impresion 3d',
  'impresion 3d fdm',
  'impresion 3d sla',
  'impresion 3d resina',
  'lavado y curado uv',
  'pintura y aerografia',
  'compresor',
  'compresor de pintura',
  'compresor de aerografia'
]);

/**
 * Determina si un nombre de proceso corresponde a un proceso base automático.
 * Procesos manuales legítimos como "Base FDM" o "Pulido" retornan false.
 */
export function isBaseMachineProcess(proceso?: string): boolean {
  const key = normalizeProcessName(proceso);
  if (!key) return false;
  return BASE_MACHINE_PROCESS_KEYS.has(key) || key.includes('compresor');
}

/**
 * Extrae únicamente los procesos extra/adicionales (excluyendo todos los procesos base).
 */
export function extractExtraMachineProcesses(maquinas?: MaquinaInvolucrada[]): MaquinaInvolucrada[] {
  return (maquinas || []).filter(m => !isBaseMachineProcess(m.proceso));
}

/**
 * Extrae los procesos base conservando únicamente la primera ocurrencia de cada clave normalizada.
 * Permite auto-sanar cotizaciones previas con procesos base duplicados.
 */
export function extractBaseMachineProcessesDeduplicated(maquinas?: MaquinaInvolucrada[]): MaquinaInvolucrada[] {
  const seen = new Set<string>();
  const result: MaquinaInvolucrada[] = [];

  for (const m of maquinas || []) {
    if (!isBaseMachineProcess(m.proceso)) continue;
    const key = normalizeProcessName(m.proceso);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(m);
  }

  return result;
}

/**
 * Sanea `maquinas_involucradas` conservando como máximo una ocurrencia de cada proceso base
 * (en su orden original) más todos los procesos extra legítimos.
 */
export function sanitizeMaquinasInvolucradas(maquinas?: MaquinaInvolucrada[]): MaquinaInvolucrada[] {
  if (!maquinas || maquinas.length === 0) return [];
  const seenBase = new Set<string>();
  const result: MaquinaInvolucrada[] = [];

  for (const m of maquinas) {
    if (isBaseMachineProcess(m.proceso)) {
      const key = normalizeProcessName(m.proceso);
      if (seenBase.has(key)) continue;
      seenBase.add(key);
      result.push(m);
    } else {
      result.push(m);
    }
  }

  return result;
}

/**
 * Obtiene las etiquetas visibles al cliente de procesos extra (sin procesos base,
 * sin placeholders genéricos y sin duplicados).
 */
export function getVisibleClientExtraProcesses(maquinas?: MaquinaInvolucrada[]): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];

  for (const m of maquinas || []) {
    if (!m.mostrar_en_cliente) continue;
    const label = (m.proceso || '').trim();
    if (!label) continue;

    const normalized = normalizeProcessName(label);
    if (
      normalized.includes('proceso adicional') ||
      normalized.includes('proceso extra') ||
      isBaseMachineProcess(label)
    ) {
      continue;
    }

    if (seen.has(normalized)) continue;
    seen.add(normalized);
    labels.push(label);
  }

  return labels;
}
