import type React from 'react';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { calcularDeltasMaterialesOT } from '../../services/inventoryDeductionHelper';
import type { ConsumoRealProduccion, Filamento, Insumo, OrdenTrabajo, Resina } from '../../types';

export interface DescontarMaterialesDeps {
  consumosReales?: ConsumoRealProduccion[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  setResinas: React.Dispatch<React.SetStateAction<Resina[]>>;
  setFilamentos: React.Dispatch<React.SetStateAction<Filamento[]>>;
  setInsumos: React.Dispatch<React.SetStateAction<Insumo[]>>;
  dispararAlertasStockBajo?: (afectados: {
    resinasAfectadas?: Resina[];
    filamentosAfectados?: Filamento[];
    insumosAfectados?: Insumo[];
    origenNota?: string;
  }) => void;
  origenNota?: string;
}

export function descontarMaterialesDeOTsHelper(otsTarget: OrdenTrabajo[], deps: DescontarMaterialesDeps): void {
  const { resinas, filamentos, insumos, setResinas, setFilamentos, setInsumos, dispararAlertasStockBajo, origenNota } = deps;
  if (!otsTarget || otsTarget.length === 0) return;

  const baseResinas = StorageService.getResinas().length > 0 ? StorageService.getResinas() : resinas;
  const baseFilamentos = StorageService.getFilamentos().length > 0 ? StorageService.getFilamentos() : filamentos;
  const baseInsumos = StorageService.getInsumos().length > 0 ? StorageService.getInsumos() : insumos;
  const consumosList = deps.consumosReales ?? StorageService.getConsumosReales();

  const resinasDelta = new Map<string, number>();
  const filamentosDelta = new Map<string, number>();
  const insumosDelta = new Map<string, number>();

  otsTarget.forEach(ot => {
    const tieneConsumoRealDesc = consumosList.some(
      c => c.orden_trabajo_id === ot.id && c.descontado_de_inventario
    );
    if (ot.inventario_descontado || tieneConsumoRealDesc) return;

    const deltas = calcularDeltasMaterialesOT(ot, {
      resinas: baseResinas,
      filamentos: baseFilamentos,
      insumos: baseInsumos
    });
    deltas.resinasDelta.forEach((v, k) => resinasDelta.set(k, (resinasDelta.get(k) || 0) + v));
    deltas.filamentosDelta.forEach((v, k) => filamentosDelta.set(k, (filamentosDelta.get(k) || 0) + v));
    deltas.insumosDelta.forEach((v, k) => insumosDelta.set(k, (insumosDelta.get(k) || 0) + v));
  });

  const resinasAfectadasList: Resina[] = [];
  const filamentosAfectadosList: Filamento[] = [];
  const insumosAfectadosList: Insumo[] = [];

  if (resinasDelta.size > 0) {
    const updRes = baseResinas.map(r => {
      const d = resinasDelta.get(r.id);
      if (!d) return r;
      const next = { ...r, peso_g: Math.max(0, Math.round((r.peso_g - d) * 10) / 10) };
      resinasAfectadasList.push(next);
      return next;
    });
    setResinas(updRes);
    StorageService.saveResinas(updRes);
    resinasAfectadasList.forEach(r => CloudSyncService.saveResina(r));
  }

  if (filamentosDelta.size > 0) {
    const updFil = baseFilamentos.map(f => {
      const d = filamentosDelta.get(f.id);
      if (!d) return f;
      const next = { ...f, stock_actual_g: Math.max(0, Math.round(((f.stock_actual_g ?? 1000) - d) * 10) / 10) };
      filamentosAfectadosList.push(next);
      return next;
    });
    setFilamentos(updFil);
    StorageService.saveFilamentos(updFil);
    filamentosAfectadosList.forEach(f => CloudSyncService.saveFilamento(f));
  }

  if (insumosDelta.size > 0) {
    const updIns = baseInsumos.map(ins => {
      const d = insumosDelta.get(ins.id) ?? insumosDelta.get(ins.nombre.trim().toLowerCase());
      if (!d) return ins;
      const base = ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion;
      const nextVal = Math.max(0, Math.round((base - d) * 100) / 100);
      const next = { ...ins, stock_actual: nextVal, presentacion: nextVal };
      insumosAfectadosList.push(next);
      return next;
    });
    setInsumos(updIns);
    StorageService.saveInsumos(updIns);
    insumosAfectadosList.forEach(ins => CloudSyncService.saveInsumo(ins));
  }

  if (
    dispararAlertasStockBajo &&
    (resinasAfectadasList.length > 0 || filamentosAfectadosList.length > 0 || insumosAfectadosList.length > 0)
  ) {
    dispararAlertasStockBajo({
      resinasAfectadas: resinasAfectadasList,
      filamentosAfectados: filamentosAfectadosList,
      insumosAfectados: insumosAfectadosList,
      origenNota: origenNota || otsTarget.map(o => o.numero_ot).filter(Boolean).join(', ')
    });
  }
}

export interface RevertirMaterialesDeps {
  consumosReales: ConsumoRealProduccion[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  setResinas: React.Dispatch<React.SetStateAction<Resina[]>>;
  setFilamentos: React.Dispatch<React.SetStateAction<Filamento[]>>;
  setInsumos: React.Dispatch<React.SetStateAction<Insumo[]>>;
  setConsumosReales: React.Dispatch<React.SetStateAction<ConsumoRealProduccion[]>>;
}

export function revertirMaterialesDeOTsHelper(otsTarget: OrdenTrabajo[], deps: RevertirMaterialesDeps): void {
  const { consumosReales, resinas, filamentos, insumos, setResinas, setFilamentos, setInsumos, setConsumosReales } = deps;
  if (!otsTarget || otsTarget.length === 0) return;

  const resinasDelta = new Map<string, number>();
  const filamentosDelta = new Map<string, number>();
  const insumosDelta = new Map<string, number>();

  const nextConsumos = consumosReales.map(c => {
    if (!c.descontado_de_inventario) return c;
    const otMatch = otsTarget.find(o => o.id === c.orden_trabajo_id);
    if (!otMatch) return c;

    const gramos = Math.max(0, Number(c.material_real_g) || 0);
    if (gramos > 0 && c.material_id) {
      if (c.tecnologia === 'FDM_FILAMENTO') {
        filamentosDelta.set(c.material_id, (filamentosDelta.get(c.material_id) || 0) + gramos);
      } else {
        resinasDelta.set(c.material_id, (resinasDelta.get(c.material_id) || 0) + gramos);
      }
    }
    (c.insumos_consumidos || []).forEach(ic => {
      const key = ic.insumo_id || ic.nombre.trim().toLowerCase();
      const qty = Math.max(0, Number(ic.cantidad) || 0);
      if (key && qty > 0) {
        insumosDelta.set(key, (insumosDelta.get(key) || 0) + qty);
      }
    });
    return { ...c, descontado_de_inventario: false };
  });

  otsTarget.forEach(ot => {
    const tieneConsumoRealDesc = consumosReales.some(
      c => c.orden_trabajo_id === ot.id && c.descontado_de_inventario
    );
    if (!ot.inventario_descontado || tieneConsumoRealDesc) return;

    const deltas = calcularDeltasMaterialesOT(ot, { resinas, filamentos, insumos });
    deltas.resinasDelta.forEach((v, k) => resinasDelta.set(k, (resinasDelta.get(k) || 0) + v));
    deltas.filamentosDelta.forEach((v, k) => filamentosDelta.set(k, (filamentosDelta.get(k) || 0) + v));
    deltas.insumosDelta.forEach((v, k) => insumosDelta.set(k, (insumosDelta.get(k) || 0) + v));
  });

  if (resinasDelta.size > 0) {
    const updRes = resinas.map(r => {
      const d = resinasDelta.get(r.id);
      return d ? { ...r, peso_g: Math.round((r.peso_g + d) * 10) / 10 } : r;
    });
    setResinas(updRes);
    StorageService.saveResinas(updRes);
    updRes.filter(r => resinasDelta.has(r.id)).forEach(r => CloudSyncService.saveResina(r));
  }
  if (filamentosDelta.size > 0) {
    const updFil = filamentos.map(f => {
      const d = filamentosDelta.get(f.id);
      return d ? { ...f, stock_actual_g: Math.round(((f.stock_actual_g || 0) + d) * 10) / 10 } : f;
    });
    setFilamentos(updFil);
    StorageService.saveFilamentos(updFil);
    updFil.filter(f => filamentosDelta.has(f.id)).forEach(f => CloudSyncService.saveFilamento(f));
  }
  if (insumosDelta.size > 0) {
    const updIns = insumos.map(ins => {
      const d = insumosDelta.get(ins.id) ?? insumosDelta.get(ins.nombre.trim().toLowerCase());
      if (!d) return ins;
      const base = ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion;
      const nextVal = Math.round((base + d) * 100) / 100;
      return { ...ins, stock_actual: nextVal, presentacion: nextVal };
    });
    setInsumos(updIns);
    StorageService.saveInsumos(updIns);
    updIns.forEach(ins => {
      if (insumosDelta.has(ins.id) || insumosDelta.has(ins.nombre.trim().toLowerCase())) {
        CloudSyncService.saveInsumo(ins);
      }
    });
  }
  if (nextConsumos.some((c, i) => c !== consumosReales[i])) {
    setConsumosReales(nextConsumos);
    StorageService.saveConsumosReales(nextConsumos);
  }
}
