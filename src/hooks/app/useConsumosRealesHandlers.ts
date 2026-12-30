import React from 'react';
import { toast } from '../../components/ui/ToastProvider';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { calcularGramosADescontarConsumoReal, ETAPAS_OT_EN_PRODUCCION } from '../../services/inventoryDeductionHelper';
import type { Resina, Filamento, Insumo, OrdenTrabajo, ConsumoRealProduccion } from '../../types';

export interface UseConsumosRealesHandlersParams {
  consumosReales: ConsumoRealProduccion[];
  ordenes: OrdenTrabajo[];
  resinas: Resina[];
  filamentos: Filamento[];
  insumos: Insumo[];
  setConsumosReales: React.Dispatch<React.SetStateAction<ConsumoRealProduccion[]>>;
  setOrdenes: React.Dispatch<React.SetStateAction<OrdenTrabajo[]>>;
  setResinas: React.Dispatch<React.SetStateAction<Resina[]>>;
  setFilamentos: React.Dispatch<React.SetStateAction<Filamento[]>>;
  setInsumos: React.Dispatch<React.SetStateAction<Insumo[]>>;
  markLocalMutation: (entity?: string) => void;
  dispararAlertasStockBajo: (afectados: {
    resinasAfectadas?: Resina[];
    filamentosAfectados?: Filamento[];
    insumosAfectados?: Insumo[];
    origenNota?: string;
  }) => void;
}

export function useConsumosRealesHandlers({
  consumosReales,
  ordenes,
  resinas,
  filamentos,
  insumos,
  setConsumosReales,
  setOrdenes,
  setResinas,
  setFilamentos,
  setInsumos,
  markLocalMutation,
  dispararAlertasStockBajo
}: UseConsumosRealesHandlersParams) {
  const handleSaveConsumoReal = async (consumo: ConsumoRealProduccion, descontarInventario: boolean) => {
    markLocalMutation();
    let consumoFinal = { ...consumo };
    const otVinculada = ordenes.find(o => o.id === consumo.orden_trabajo_id);

    if (descontarInventario && !consumo.descontado_de_inventario) {
      const resAfectadas: Resina[] = [];
      const filAfectados: Filamento[] = [];
      const insAfectados: Insumo[] = [];

      // 1. Ajustar material principal aplicando delta si la OT ya había descontado en etapa Curado
      const gramosAjuste = calcularGramosADescontarConsumoReal({
        materialRealG: consumo.material_real_g || 0,
        materialEstimadoG: consumo.material_estimado_g ?? otVinculada?.peso_estimado_g ?? 0,
        yaDescontadoEnOT: Boolean(otVinculada?.inventario_descontado),
      });

      if (gramosAjuste !== 0 && consumo.material_id) {
        const esFDM = consumo.tecnologia === 'FDM_FILAMENTO';
        if (esFDM) {
          const updFil = filamentos.map(f => {
            if (f.id === consumo.material_id) {
              const upd = { ...f, stock_actual_g: Math.max(0, Math.round(((f.stock_actual_g || 1000) - gramosAjuste) * 10) / 10) };
              filAfectados.push(upd);
              return upd;
            }
            return f;
          });
          setFilamentos(updFil);
          StorageService.saveFilamentos(updFil);
          filAfectados.forEach(f => CloudSyncService.saveFilamento(f));
        } else {
          const updRes = resinas.map(r => {
            if (r.id === consumo.material_id) {
              const upd = { ...r, peso_g: Math.max(0, Math.round((r.peso_g - gramosAjuste) * 10) / 10) };
              resAfectadas.push(upd);
              return upd;
            }
            return r;
          });
          setResinas(updRes);
          StorageService.saveResinas(updRes);
          resAfectadas.forEach(r => CloudSyncService.saveResina(r));
        }
      }

      // 2. Descontar insumos reales reportados (guantes, IPA, pinturas, filtros, etc.)
      if (consumo.insumos_consumidos.length > 0) {
        const idsAfectados = new Set<string>();
        const updIns = insumos.map(ins => {
          const matches = consumo.insumos_consumidos.filter(
            ic => (ic.insumo_id && ic.insumo_id === ins.id) || ic.nombre.trim().toLowerCase() === ins.nombre.trim().toLowerCase()
          );
          if (matches.length === 0) return ins;
          const totalUsado = matches.reduce((s, m) => s + (Number(m.cantidad) || 0), 0);
          const stockBase = ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion;
          const nuevoStock = Math.max(0, Math.round((stockBase - totalUsado) * 100) / 100);
          idsAfectados.add(ins.id);
          const upd = { ...ins, stock_actual: nuevoStock, presentacion: nuevoStock };
          insAfectados.push(upd);
          return upd;
        });
        if (idsAfectados.size > 0) {
          setInsumos(updIns);
          StorageService.saveInsumos(updIns);
          insAfectados.forEach(i => CloudSyncService.saveInsumo(i));
        }
      }

      consumoFinal.descontado_de_inventario = true;
      dispararAlertasStockBajo({
        resinasAfectadas: resAfectadas,
        filamentosAfectados: filAfectados,
        insumosAfectados: insAfectados,
        origenNota: `Consumo Real ${consumo.numero_referencia}`
      });
    }

    const updatedConsumos = [
      consumoFinal,
      ...consumosReales.filter(c => c.id !== consumoFinal.id)
    ];
    setConsumosReales(updatedConsumos);
    StorageService.saveConsumosReales(updatedConsumos);

    // Recalcular costo_real_acumulado y marcar inventario_descontado en la OT vinculada para evitar doble descuento
    const totalRealOT = updatedConsumos
      .filter(c => c.orden_trabajo_id === consumoFinal.orden_trabajo_id)
      .reduce((sum, c) => sum + (Number(c.costo_total_real) || 0), 0);

    const updatedOTs = ordenes.map(o => {
      if (o.id === consumoFinal.orden_trabajo_id) {
        return {
          ...o,
          costo_real_acumulado: Math.round(totalRealOT),
          inventario_descontado: Boolean(o.inventario_descontado || consumoFinal.descontado_de_inventario),
        };
      }
      return o;
    });
    setOrdenes(updatedOTs);
    StorageService.saveOrdenes(updatedOTs);
    const otActualizada = updatedOTs.find(o => o.id === consumoFinal.orden_trabajo_id);
    if (otActualizada) {
      StorageService.markEntityMutated('orden', otActualizada.numero_ot, otActualizada);
      CloudSyncService.saveOrdenTrabajo(otActualizada);
    }

    const ok = await CloudSyncService.saveConsumoReal(consumoFinal);
    markLocalMutation();
    if (ok) {
      toast.success(`📋 Consumo real registrado en ${consumoFinal.numero_referencia} y sincronizado.`);
    } else {
      toast.warning(`📋 Consumo real guardado localmente (${consumoFinal.numero_referencia}). Sincronización pendiente.`);
    }
  };

  const handleDeleteConsumoReal = async (consumoId: string) => {
    markLocalMutation();
    const target = consumosReales.find(c => c.id === consumoId);
    const updatedConsumos = consumosReales.filter(c => c.id !== consumoId);
    setConsumosReales(updatedConsumos);
    StorageService.saveConsumosReales(updatedConsumos);

    if (target) {
      const otVinculada = ordenes.find(o => o.id === target.orden_trabajo_id);
      const otYaEnEtapaCurado = Boolean(otVinculada && ETAPAS_OT_EN_PRODUCCION.includes(otVinculada.estado));

      // Revertir stock consumido si el registro había descontado de bodega
      if (target.descontado_de_inventario) {
        const gramosARevertir = calcularGramosADescontarConsumoReal({
          materialRealG: target.material_real_g || 0,
          materialEstimadoG: target.material_estimado_g ?? otVinculada?.peso_estimado_g ?? 0,
          yaDescontadoEnOT: otYaEnEtapaCurado,
        });

        if (gramosARevertir !== 0 && target.material_id) {
          if (target.tecnologia === 'FDM_FILAMENTO') {
            const filAfectados: Filamento[] = [];
            const updFil = filamentos.map(f => {
              if (f.id === target.material_id) {
                const upd = { ...f, stock_actual_g: Math.max(0, Math.round(((f.stock_actual_g || 0) + gramosARevertir) * 10) / 10) };
                filAfectados.push(upd);
                return upd;
              }
              return f;
            });
            setFilamentos(updFil);
            StorageService.saveFilamentos(updFil);
            filAfectados.forEach(f => CloudSyncService.saveFilamento(f));
          } else {
            const resAfectadas: Resina[] = [];
            const updRes = resinas.map(r => {
              if (r.id === target.material_id) {
                const upd = { ...r, peso_g: Math.max(0, Math.round((r.peso_g + gramosARevertir) * 10) / 10) };
                resAfectadas.push(upd);
                return upd;
              }
              return r;
            });
            setResinas(updRes);
            StorageService.saveResinas(updRes);
            resAfectadas.forEach(r => CloudSyncService.saveResina(r));
          }
        }

        if (target.insumos_consumidos && target.insumos_consumidos.length > 0) {
          const insAfectados: Insumo[] = [];
          const updIns = insumos.map(ins => {
            const matches = target.insumos_consumidos.filter(
              ic => (ic.insumo_id && ic.insumo_id === ins.id) || ic.nombre.trim().toLowerCase() === ins.nombre.trim().toLowerCase()
            );
            if (matches.length === 0) return ins;
            const totalUsado = matches.reduce((s, m) => s + (Number(m.cantidad) || 0), 0);
            const stockBase = ins.stock_actual !== undefined ? ins.stock_actual : ins.presentacion;
            const nuevoStock = Math.max(0, Math.round((stockBase + totalUsado) * 100) / 100);
            const upd = { ...ins, stock_actual: nuevoStock, presentacion: nuevoStock };
            insAfectados.push(upd);
            return upd;
          });
          if (insAfectados.length > 0) {
            setInsumos(updIns);
            StorageService.saveInsumos(updIns);
            insAfectados.forEach(i => CloudSyncService.saveInsumo(i));
          }
        }
      }

      const quedanOtrosDescontados = updatedConsumos.some(
        c => c.orden_trabajo_id === target.orden_trabajo_id && c.descontado_de_inventario
      );
      const totalRealOT = updatedConsumos
        .filter(c => c.orden_trabajo_id === target.orden_trabajo_id)
        .reduce((sum, c) => sum + (Number(c.costo_total_real) || 0), 0);

      const updatedOTs = ordenes.map(o =>
        o.id === target.orden_trabajo_id
          ? {
              ...o,
              costo_real_acumulado: Math.round(totalRealOT),
              inventario_descontado: otYaEnEtapaCurado ? o.inventario_descontado : quedanOtrosDescontados,
            }
          : o
      );
      setOrdenes(updatedOTs);
      StorageService.saveOrdenes(updatedOTs);
      const otActualizada = updatedOTs.find(o => o.id === target.orden_trabajo_id);
      if (otActualizada) CloudSyncService.saveOrdenTrabajo(otActualizada);
    }

    await CloudSyncService.deleteConsumoReal(consumoId);
    toast.info('Registro de consumo real eliminado y stock revertido.');
  };



  return {
    handleSaveConsumoReal,
    handleDeleteConsumoReal
  };
}
