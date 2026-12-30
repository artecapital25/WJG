import { describe, it, expect } from 'vitest';
import {
  ajustarHorasManualMaquina,
  evaluarHorometroFlota,
  evaluarHorometroMaquina,
  registrarHorasEnMaquina,
  reiniciarContadorRepuesto
} from '../printerHorometerService';
import type { Maquina } from '../../types';

const makeMaquinas = (): Maquina[] => [
  {
    id: 'maq-sla',
    nombre: 'Anycubic MONO 4',
    tipo: 'Impresora 3D Resina',
    tecnologia: 'SLA_RESINA',
    consumo_kwh: 0.05,
    costo_minuto: 6.36,
    estado: 'Disponible',
    vida_util_horas: 4000,
    horas_acumuladas: 200,
    repuestos: [
      {
        id: 'rep-fep',
        nombre: 'Film FEP / Release Film',
        costo_compra: 75000,
        vida_util_horas: 300,
        horas_acumuladas: 235,
        costo_hora: 250,
        costo_minuto: 4.167,
        activo: true
      },
      {
        id: 'rep-lcd',
        nombre: 'Pantalla LCD 4K',
        costo_compra: 180000,
        vida_util_horas: 2000,
        horas_acumuladas: 1890,
        costo_hora: 90,
        costo_minuto: 1.5,
        activo: true
      },
      {
        id: 'rep-inactivo',
        nombre: 'FEP viejo',
        costo_compra: 50000,
        vida_util_horas: 100,
        horas_acumuladas: 120,
        costo_hora: 500,
        costo_minuto: 8.33,
        activo: false
      }
    ]
  },
  {
    id: 'maq-fdm',
    nombre: 'Bambulab P2S',
    tipo: 'Impresora 3D Filamento (FDM)',
    tecnologia: 'FDM_FILAMENTO',
    consumo_kwh: 0.13,
    costo_minuto: 3.72,
    estado: 'Disponible',
    vida_util_horas: 4000,
    horas_acumuladas: 50,
    repuestos: [
      {
        id: 'rep-nozzle',
        nombre: 'Boquilla Endurecida',
        costo_compra: 45000,
        vida_util_horas: 600,
        horas_acumuladas: 50,
        costo_hora: 75,
        costo_minuto: 1.25,
        activo: true
      }
    ]
  }
];

describe('printerHorometerService — Horómetro y mantenimiento preventivo', () => {
  it('evalúa severidades ok / warning / danger e ignora repuestos inactivos', () => {
    const [sla] = makeMaquinas();
    const res = evaluarHorometroMaquina(sla);
    expect(res.componentes).toHaveLength(2);
    expect(res.componentes.find(c => c.repuesto.id === 'rep-fep')?.severidad).toBe('ok'); // 235/300 = 78.3%
    expect(res.componentes.find(c => c.repuesto.id === 'rep-lcd')?.severidad).toBe('warning'); // 1890/2000 = 94.5%
  });

  it('detecta warning (80-94.9%) y danger (>=95%) correctamente', () => {
    const [sla] = makeMaquinas();
    sla.repuestos![0].horas_acumuladas = 240; // 80%
    sla.repuestos![1].horas_acumuladas = 1910; // 95.5%

    const res = evaluarHorometroMaquina(sla);
    expect(res.componentes.find(c => c.repuesto.id === 'rep-fep')?.severidad).toBe('warning');
    expect(res.componentes.find(c => c.repuesto.id === 'rep-lcd')?.severidad).toBe('danger');
    expect(res.peorSeveridad).toBe('danger');
    expect(res.componentesEnAlerta).toHaveLength(2);

    const flota = evaluarHorometroFlota([sla, makeMaquinas()[1]]);
    expect(flota.totalHorasFlota).toBe(250);
    expect(flota.maquinasEnAlerta).toBe(1);
    expect(flota.alertasComponentes[0].repuestoId).toBe('rep-lcd');
  });

  it('registra horas exactas por maquinaNombre y detecta cruce de umbrales', () => {
    const maquinas = makeMaquinas();
    // +10h (300 min * 2 und) -> FEP 235->245 (81.7% warning), LCD 1890->1900 (95% danger)
    const out = registrarHorasEnMaquina(maquinas, {
      maquinaNombre: 'Anycubic MONO 4',
      tiempoMinutos: 300,
      cantidad: 2
    });

    expect(out.afectadas).toHaveLength(1);
    expect(out.afectadas[0].horas_acumuladas).toBe(210);
    expect(out.afectadas[0].repuestos?.find(r => r.id === 'rep-fep')?.horas_acumuladas).toBe(245);
    expect(out.afectadas[0].repuestos?.find(r => r.id === 'rep-lcd')?.horas_acumuladas).toBe(1900);
    expect(out.afectadas[0].repuestos?.find(r => r.id === 'rep-inactivo')?.horas_acumuladas).toBe(120);
    expect(out.alertasNuevas).toHaveLength(2);
    expect(out.alertasNuevas.find(a => a.repuestoId === 'rep-fep')?.severidad).toBe('warning');
    expect(out.alertasNuevas.find(a => a.repuestoId === 'rep-lcd')?.severidad).toBe('danger');
  });

  it('registra horas por maquinasInvolucradas cuando hay varias máquinas', () => {
    const maquinas = makeMaquinas();
    const out = registrarHorasEnMaquina(maquinas, {
      tiempoMinutos: 0,
      cantidad: 1,
      maquinasInvolucradas: [
        { nombre: 'Anycubic MONO 4', tiempo_min: 90 }, // 1.5h
        { nombre: 'Bambulab P2S', tiempo_min: 120 }    // 2h
      ]
    });

    expect(out.afectadas).toHaveLength(2);
    expect(out.maquinasActualizadas.find(m => m.id === 'maq-sla')?.horas_acumuladas).toBe(201.5);
    expect(out.maquinasActualizadas.find(m => m.id === 'maq-fdm')?.horas_acumuladas).toBe(52);
  });

  it('reinicia solo el componente cambiado sin alterar horas totales ni otros repuestos', () => {
    const [sla] = makeMaquinas();
    const iso = '2026-12-30T15:00:00.000Z';
    const upd = reiniciarContadorRepuesto(sla, 'rep-fep', iso);

    expect(upd.horas_acumuladas).toBe(200);
    expect(upd.ultimo_mantenimiento_at).toBe(iso);
    const fep = upd.repuestos?.find(r => r.id === 'rep-fep');
    expect(fep?.horas_acumuladas).toBe(0);
    expect(fep?.fecha_instalacion).toBe('2026-12-30');
    expect(upd.repuestos?.find(r => r.id === 'rep-lcd')?.horas_acumuladas).toBe(1890);
  });

  it('ajusta horas manuales con piso en 0', () => {
    const [, fdm] = makeMaquinas();
    const sum = ajustarHorasManualMaquina(fdm, 5);
    expect(sum.horas_acumuladas).toBe(55);
    expect(sum.repuestos?.[0].horas_acumuladas).toBe(55);

    const clamp = ajustarHorasManualMaquina(fdm, -999);
    expect(clamp.horas_acumuladas).toBe(0);
    expect(clamp.repuestos?.[0].horas_acumuladas).toBe(0);
  });
});
