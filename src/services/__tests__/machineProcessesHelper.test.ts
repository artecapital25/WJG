import { describe, it, expect } from 'vitest';
import type { MaquinaInvolucrada } from '../../types';
import {
  normalizeProcessName,
  isBaseMachineProcess,
  extractExtraMachineProcesses,
  extractBaseMachineProcessesDeduplicated,
  sanitizeMaquinasInvolucradas,
  getVisibleClientExtraProcesses
} from '../machineProcessesHelper';

const baseMaq = (proceso: string, overrides?: Partial<MaquinaInvolucrada>): MaquinaInvolucrada => ({
  maquina_id: 'maq-1',
  maquina_nombre: 'Bambu Lab P1S',
  tipo: 'Impresora 3D FDM',
  proceso,
  tiempo_min: 120,
  costo_minuto: 25,
  costo_energia: 500,
  costo_repuestos: 200,
  ...overrides
});

describe('machineProcessesHelper', () => {
  it('normaliza mayúsculas, espacios y tildes', () => {
    expect(normalizeProcessName('  Impresión 3D FDM  ')).toBe('impresion 3d fdm');
    expect(normalizeProcessName('Pintura y Aerografía')).toBe('pintura y aerografia');
  });

  it('identifica correctamente todos los procesos base y variantes sin tildes', () => {
    const baseCases = [
      'Impresión 3D',
      'impresion 3d',
      'IMPRESIÓN 3D FDM',
      'Impresion 3D FDM',
      'Impresión 3D SLA',
      'Impresión 3D Resina',
      'Lavado y Curado UV',
      'lavado y curado uv',
      'Pintura y Aerografía',
      'pintura y aerografia',
      'Compresor',
      'Compresor de Pintura',
      'Compresor de Aerografía',
      'Uso compresor auxiliar'
    ];
    for (const name of baseCases) {
      expect(isBaseMachineProcess(name), `Esperaba base para "${name}"`).toBe(true);
    }
  });

  it('no clasifica como base procesos extra legítimos', () => {
    const extraCases = [
      'Base FDM',
      'Pulido',
      'Corte Láser Auxiliar',
      'Grabado en base',
      'Lijado fino',
      ''
    ];
    for (const name of extraCases) {
      expect(isBaseMachineProcess(name), `No esperaba base para "${name}"`).toBe(false);
    }
  });

  it('extractExtraMachineProcesses y extractBaseMachineProcessesDeduplicated limpian arreglos corrompidos', () => {
    const corrupted: MaquinaInvolucrada[] = [
      baseMaq('Impresión 3D FDM', { tiempo_min: 120 }),
      baseMaq('Pintura y Aerografía', { maquina_id: 'maq-comp', maquina_nombre: 'Compresor', tiempo_min: 45 }),
      baseMaq('Base FDM', { maquina_id: 'maq-extra', tiempo_min: 30 }),
      baseMaq('Impresión 3D FDM', { tiempo_min: 120 }),
      baseMaq('Impresion 3D FDM', { tiempo_min: 120 }),
      baseMaq('Pulido', { maquina_id: 'maq-pul', tiempo_min: 20 }),
      baseMaq('Pintura y Aerografía', { maquina_id: 'maq-comp', tiempo_min: 45 })
    ];

    const extras = extractExtraMachineProcesses(corrupted);
    expect(extras.map(m => m.proceso)).toEqual(['Base FDM', 'Pulido']);

    const bases = extractBaseMachineProcessesDeduplicated(corrupted);
    expect(bases.map(m => m.proceso)).toEqual(['Impresión 3D FDM', 'Pintura y Aerografía']);
  });

  it('sanitizeMaquinasInvolucradas conserva orden original, deduplica bases y mantiene extras', () => {
    const corrupted: MaquinaInvolucrada[] = [
      baseMaq('Impresión 3D FDM', { tiempo_min: 180 }),
      baseMaq('Impresión 3D FDM', { tiempo_min: 180 }),
      baseMaq('Lavado y Curado UV', { maquina_id: 'maq-uv', tiempo_min: 10 }),
      baseMaq('Base FDM', { maquina_id: 'maq-base', tiempo_min: 25 }),
      baseMaq('Impresión 3D FDM', { tiempo_min: 180 }),
      baseMaq('Lavado y Curado UV', { maquina_id: 'maq-uv', tiempo_min: 10 }),
      baseMaq('Pulido', { maquina_id: 'maq-pul', tiempo_min: 15 })
    ];

    const sanitized = sanitizeMaquinasInvolucradas(corrupted);
    expect(sanitized.map(m => m.proceso)).toEqual([
      'Impresión 3D FDM',
      'Lavado y Curado UV',
      'Base FDM',
      'Pulido'
    ]);
    expect(sanitizeMaquinasInvolucradas(undefined)).toEqual([]);
  });

  it('getVisibleClientExtraProcesses excluye procesos base, placeholders y duplicados', () => {
    const list: MaquinaInvolucrada[] = [
      baseMaq('Impresión 3D', { mostrar_en_cliente: true }),
      baseMaq('Impresión 3D FDM', { mostrar_en_cliente: true }),
      baseMaq('Lavado y Curado UV', { mostrar_en_cliente: true }),
      baseMaq('Pintura y Aerografía', { mostrar_en_cliente: true }),
      baseMaq('Proceso Adicional', { mostrar_en_cliente: true }),
      baseMaq('Proceso Extra 1', { mostrar_en_cliente: true }),
      baseMaq('Base FDM', { mostrar_en_cliente: true }),
      baseMaq('  base fdm  ', { mostrar_en_cliente: true }),
      baseMaq('Pulido interno', { mostrar_en_cliente: false }),
      baseMaq('Grabado Láser', { mostrar_en_cliente: true })
    ];

    expect(getVisibleClientExtraProcesses(list)).toEqual(['Base FDM', 'Grabado Láser']);
  });
});
