import type { Maquina, RepuestoMaquina } from '../types';

export const UMBRAL_DESGASTE_ALERTA_PCT = 80;
export const UMBRAL_DESGASTE_CRITICO_PCT = 95;

export type SeveridadDesgaste = 'ok' | 'warning' | 'danger';

export interface RepuestoDesgasteEstado {
  repuesto: RepuestoMaquina;
  horasUsadas: number;
  vidaUtil: number;
  porcentajeUso: number;
  horasRestantes: number;
  severidad: SeveridadDesgaste;
  etiqueta: string;
}

export interface MaquinaHorometroResumen {
  maquinaId: string;
  maquinaNombre: string;
  horasAcumuladas: number;
  vidaUtilMaquina: number;
  porcentajeMaquina: number;
  componentes: RepuestoDesgasteEstado[];
  componentesEnAlerta: RepuestoDesgasteEstado[];
  peorSeveridad: SeveridadDesgaste;
}

export interface AlertaDesgasteComponente {
  maquinaId: string;
  maquinaNombre: string;
  repuestoId: string;
  repuestoNombre: string;
  horasUsadas: number;
  vidaUtil: number;
  porcentajeUso: number;
  horasRestantes: number;
  severidad: Exclude<SeveridadDesgaste, 'ok'>;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function resolverSeveridad(porcentaje: number): { severidad: SeveridadDesgaste; etiqueta: string } {
  if (porcentaje >= UMBRAL_DESGASTE_CRITICO_PCT) {
    return { severidad: 'danger', etiqueta: 'Cambiar ahora' };
  }
  if (porcentaje >= UMBRAL_DESGASTE_ALERTA_PCT) {
    return { severidad: 'warning', etiqueta: 'Revisar pronto' };
  }
  return { severidad: 'ok', etiqueta: 'Óptimo' };
}

export function evaluarRepuestoDesgaste(repuesto: RepuestoMaquina): RepuestoDesgasteEstado {
  const horasUsadas = Math.max(0, round2(Number(repuesto.horas_acumuladas) || 0));
  const vidaUtil = Math.max(1, Number(repuesto.vida_util_horas) || 1);
  const porcentajeUso = round1((horasUsadas / vidaUtil) * 100);
  const horasRestantes = Math.max(0, round1(vidaUtil - horasUsadas));
  const { severidad, etiqueta } = resolverSeveridad(porcentajeUso);

  return {
    repuesto,
    horasUsadas,
    vidaUtil,
    porcentajeUso,
    horasRestantes,
    severidad,
    etiqueta
  };
}

export function evaluarHorometroMaquina(maquina: Maquina): MaquinaHorometroResumen {
  const horasAcumuladas = Math.max(0, round2(Number(maquina.horas_acumuladas) || 0));
  const vidaUtilMaquina = Math.max(1, Number(maquina.vida_util_horas) || 4000);
  const porcentajeMaquina = round1((horasAcumuladas / vidaUtilMaquina) * 100);

  const repuestosActivos = Array.isArray(maquina.repuestos)
    ? maquina.repuestos.filter(r => r.activo !== false)
    : [];

  const componentes = repuestosActivos.map(evaluarRepuestoDesgaste);
  const componentesEnAlerta = componentes.filter(c => c.severidad !== 'ok');

  let peorSeveridad: SeveridadDesgaste = 'ok';
  if (componentes.some(c => c.severidad === 'danger')) {
    peorSeveridad = 'danger';
  } else if (componentes.some(c => c.severidad === 'warning')) {
    peorSeveridad = 'warning';
  }

  return {
    maquinaId: maquina.id,
    maquinaNombre: maquina.nombre,
    horasAcumuladas,
    vidaUtilMaquina,
    porcentajeMaquina,
    componentes,
    componentesEnAlerta,
    peorSeveridad
  };
}

export function evaluarHorometroFlota(maquinas: Maquina[]): {
  totalHorasFlota: number;
  maquinasEnAlerta: number;
  alertasComponentes: AlertaDesgasteComponente[];
} {
  let totalHorasFlota = 0;
  let maquinasEnAlerta = 0;
  const alertasComponentes: AlertaDesgasteComponente[] = [];

  for (const m of maquinas) {
    const resumen = evaluarHorometroMaquina(m);
    totalHorasFlota += resumen.horasAcumuladas;
    if (resumen.componentesEnAlerta.length > 0) {
      maquinasEnAlerta += 1;
      for (const comp of resumen.componentesEnAlerta) {
        alertasComponentes.push({
          maquinaId: m.id,
          maquinaNombre: m.nombre,
          repuestoId: comp.repuesto.id,
          repuestoNombre: comp.repuesto.nombre,
          horasUsadas: comp.horasUsadas,
          vidaUtil: comp.vidaUtil,
          porcentajeUso: comp.porcentajeUso,
          horasRestantes: comp.horasRestantes,
          severidad: comp.severidad as Exclude<SeveridadDesgaste, 'ok'>
        });
      }
    }
  }

  alertasComponentes.sort((a, b) => b.porcentajeUso - a.porcentajeUso);

  return {
    totalHorasFlota: round2(totalHorasFlota),
    maquinasEnAlerta,
    alertasComponentes
  };
}

function matchMaquinaByName(maquina: Maquina, targetName: string): boolean {
  const a = (maquina.nombre || '').trim().toLowerCase();
  const b = (targetName || '').trim().toLowerCase();
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

export interface RegistroHorasParams {
  maquinaNombre?: string;
  maquinasInvolucradas?: Array<{ nombre: string; tiempo_min?: number }>;
  tiempoMinutos: number;
  cantidad?: number;
}

export interface RegistroHorasResultado {
  maquinasActualizadas: Maquina[];
  afectadas: Maquina[];
  alertasNuevas: AlertaDesgasteComponente[];
}

export function registrarHorasEnMaquina(
  maquinas: Maquina[],
  params: RegistroHorasParams
): RegistroHorasResultado {
  const cantidad = Math.max(1, Number(params.cantidad) || 1);
  const deltaPorMaquinaId = new Map<string, number>();

  const involucradasValidas = (params.maquinasInvolucradas || []).filter(
    inv => Boolean(inv?.nombre) && Number(inv.tiempo_min) > 0
  );

  if (involucradasValidas.length > 0) {
    for (const inv of involucradasValidas) {
      const match = maquinas.find(m => matchMaquinaByName(m, inv.nombre));
      if (!match) continue;
      const horas = round2(((Number(inv.tiempo_min) || 0) * cantidad) / 60);
      if (horas > 0) {
        deltaPorMaquinaId.set(match.id, round2((deltaPorMaquinaId.get(match.id) || 0) + horas));
      }
    }
  } else if (params.maquinaNombre && Number(params.tiempoMinutos) > 0) {
    const match = maquinas.find(m => matchMaquinaByName(m, params.maquinaNombre!));
    if (match) {
      const horas = round2((Number(params.tiempoMinutos) * cantidad) / 60);
      if (horas > 0) {
        deltaPorMaquinaId.set(match.id, horas);
      }
    }
  }

  if (deltaPorMaquinaId.size === 0) {
    return { maquinasActualizadas: maquinas, afectadas: [], alertasNuevas: [] };
  }

  const afectadas: Maquina[] = [];
  const alertasNuevas: AlertaDesgasteComponente[] = [];

  const maquinasActualizadas = maquinas.map(m => {
    const delta = deltaPorMaquinaId.get(m.id);
    if (!delta || delta <= 0) return m;

    const prevRepuestos = Array.isArray(m.repuestos) ? m.repuestos : [];
    const nextRepuestos = prevRepuestos.map(r => {
      if (r.activo === false) return r;
      const prevEval = evaluarRepuestoDesgaste(r);
      const nextHoras = round2(prevEval.horasUsadas + delta);
      const nextRep: RepuestoMaquina = { ...r, horas_acumuladas: nextHoras };
      const nextEval = evaluarRepuestoDesgaste(nextRep);

      const subioSeveridad =
        (prevEval.severidad === 'ok' && nextEval.severidad !== 'ok') ||
        (prevEval.severidad === 'warning' && nextEval.severidad === 'danger');

      if (subioSeveridad && nextEval.severidad !== 'ok') {
        alertasNuevas.push({
          maquinaId: m.id,
          maquinaNombre: m.nombre,
          repuestoId: r.id,
          repuestoNombre: r.nombre,
          horasUsadas: nextEval.horasUsadas,
          vidaUtil: nextEval.vidaUtil,
          porcentajeUso: nextEval.porcentajeUso,
          horasRestantes: nextEval.horasRestantes,
          severidad: nextEval.severidad
        });
      }
      return nextRep;
    });

    const updatedMaq: Maquina = {
      ...m,
      horas_acumuladas: round2(Math.max(0, (Number(m.horas_acumuladas) || 0) + delta)),
      repuestos: nextRepuestos
    };
    afectadas.push(updatedMaq);
    return updatedMaq;
  });

  return { maquinasActualizadas, afectadas, alertasNuevas };
}

export function reiniciarContadorRepuesto(
  maquina: Maquina,
  repuestoId: string,
  fechaIso: string = new Date().toISOString()
): Maquina {
  const fechaYmd = fechaIso.slice(0, 10);
  const nextRepuestos = (maquina.repuestos || []).map(r => {
    if (r.id !== repuestoId) return r;
    return {
      ...r,
      horas_acumuladas: 0,
      fecha_instalacion: fechaYmd
    };
  });

  return {
    ...maquina,
    repuestos: nextRepuestos,
    ultimo_mantenimiento_at: fechaIso
  };
}

export function ajustarHorasManualMaquina(maquina: Maquina, horasDelta: number): Maquina {
  const delta = Number(horasDelta) || 0;
  if (delta === 0) return maquina;

  const nextTotal = Math.max(0, round2((Number(maquina.horas_acumuladas) || 0) + delta));
  const nextRepuestos = (maquina.repuestos || []).map(r => {
    if (r.activo === false) return r;
    const nextRepHoras = Math.max(0, round2((Number(r.horas_acumuladas) || 0) + delta));
    return { ...r, horas_acumuladas: nextRepHoras };
  });

  return {
    ...maquina,
    horas_acumuladas: nextTotal,
    repuestos: nextRepuestos
  };
}
