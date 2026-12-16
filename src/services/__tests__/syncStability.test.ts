import { describe, it, expect, beforeEach, vi } from 'vitest';

const createStorageMock = () => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString(); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; }
  };
};

if (typeof globalThis.localStorage === 'undefined') {
  globalThis.localStorage = createStorageMock() as any;
}
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = {
    localStorage: globalThis.localStorage,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true
  };
}

let mockOrdenesRows: any[] = [];
let mockVentasRows: any[] = [];

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => ({
      select: () => ({
        order: () => {
          if (table === 'ordenes_trabajo') {
            return Promise.resolve({ data: mockOrdenesRows, error: null });
          }
          if (table === 'ventas_express') {
            return Promise.resolve({ data: mockVentasRows, error: null });
          }
          return Promise.resolve({ data: [], error: null });
        }
      })
    })
  }
}));

import { CloudSyncService } from '../cloudSyncService';
import { StorageService } from '../storageService';
import type { VentaExpress } from '../../types';

describe('Estabilidad de Sincronización, SSOT SQL y Protección de Caché', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    mockOrdenesRows = [];
    mockVentasRows = [];
  });

  it('1. flushOutboxQueue procesa abono/orden/venta_express, preserva errores transitorios con retries>=3 y solo descarta errores permanentes', async () => {
    vi.spyOn(CloudSyncService, 'isAvailable').mockReturnValue(true);

    // Encolar 3 tareas: un abono exitoso, una OT con error transitorio (red) y una venta con error permanente (22P02)
    CloudSyncService.enqueueOutboxTask({
      type: 'abono',
      payload: {
        orden_trabajo_id: 'ot-1',
        nuevoAbonoTotal: 120000,
        metodo_pago: 'Bre-B'
      }
    });
    CloudSyncService.enqueueOutboxTask({
      type: 'orden',
      payload: { id: 'ot-net-1', numero_ot: 'OT-2026-NET1' }
    });
    CloudSyncService.enqueueOutboxTask({
      type: 'venta_express',
      payload: { id: 'pos-perm-1', numero_venta: 'POS-2026-PERM' }
    });

    // Simular que la OT ya tuvo 4 intentos previos fallidos por red para comprobar que NO se descarta automáticamente
    const rawQueue = CloudSyncService.getOutboxQueue().map(t =>
      t.type === 'orden' ? { ...t, retries: 4 } : t
    );
    localStorage.setItem('wjg_sync_outbox', JSON.stringify(rawQueue));

    vi.spyOn(CloudSyncService, 'reconciliarPagoEnLedger').mockResolvedValue({ success: true });
    vi.spyOn(CloudSyncService, 'saveOrdenTrabajo').mockResolvedValue(false);
    vi.spyOn(CloudSyncService, 'saveVentaExpress').mockResolvedValue({
      success: false,
      error: 'invalid input syntax for type uuid (22P02)',
      rawError: { code: '22P02', message: 'invalid input syntax for type uuid' }
    } as any);

    const res = await CloudSyncService.flushOutboxQueue();
    expect(res.synced).toBe(1);
    expect(res.remaining).toBe(1);

    const remainingQueue = CloudSyncService.getOutboxQueue();
    expect(remainingQueue.length).toBe(1);
    expect(remainingQueue[0].type).toBe('orden');
    expect(remainingQueue[0].payload.numero_ot).toBe('OT-2026-NET1');
    expect(remainingQueue[0].retries).toBe(5);
  });

  it('2. fetchOrdenes prioriza columnas SQL oficiales (estado_actual, total_abonado) sobre metadatos obsoletos en WJ_OT_META', async () => {
    const staleMeta = encodeURIComponent(
      JSON.stringify({
        estado_ui: 'Imprimiendo',
        abono: 20000,
        estado_pago: 'Abono Parcial'
      })
    );
    mockOrdenesRows = [
      {
        id: 'ot-ssot-1',
        numero_ot: 'OT-2026-SSOT',
        cliente_nombre: 'Cliente SSOT',
        item_nombre: 'Figura Resina',
        item_descripcion: `Pieza <!-- WJ_OT_META:${staleMeta}:WJ_OT_META -->`,
        estado_actual: 'PINTADO_ARMADO',
        total_ot: 100000,
        total_abonado: 100000,
        saldo_pendiente: 0,
        estado_pago: 'Pagado Total',
        created_at: '2026-12-01T10:00:00Z'
      }
    ];

    const ordenes = await CloudSyncService.fetchOrdenes();
    expect(ordenes).not.toBeNull();
    expect(ordenes!.length).toBe(1);
    expect(ordenes![0].estado).toBe('Pintura y Armado');
    expect(ordenes![0].abono).toBe(100000);
    expect(ordenes![0].saldo_pendiente).toBe(0);
    expect(ordenes![0].estado_pago).toBe('Pagado Total');
  });

  it('3. fetchVentasExpress prioriza columnas SQL oficiales (total, abono, saldo_pendiente, estado_pago) sobre WJ_POS_FISCAL', async () => {
    const staleFiscal = encodeURIComponent(
      JSON.stringify({
        total: 50000,
        abono: 10000,
        saldo_pendiente: 40000,
        estado_pago: 'Abono Parcial',
        subtotal: 50000
      })
    );
    mockVentasRows = [
      {
        id: 'pos-ssot-1',
        numero_venta: 'POS-2026-SSOT',
        nombre_producto: 'Llavero VIP',
        cliente_nombre: 'Ana SSOT',
        total: 80000,
        abono: 80000,
        saldo_pendiente: 0,
        estado_pago: 'Pagado Total',
        notas: `Entrega hoy <!-- WJ_POS_FISCAL:${staleFiscal}:WJ_POS_FISCAL -->`,
        created_at: '2026-12-01T12:00:00Z'
      }
    ];

    const ventas = await CloudSyncService.fetchVentasExpress();
    expect(ventas).not.toBeNull();
    expect(ventas!.length).toBe(1);
    expect(ventas![0].total).toBe(80000);
    expect(ventas![0].abono).toBe(80000);
    expect(ventas![0].saldo_pendiente).toBe(0);
    expect(ventas![0].estado_pago).toBe('Pagado Total');
    expect(ventas![0].notas).toBe('Entrega hoy');
  });

  it('4. StorageService protege mutaciones por 30s y purga Base64 >60KB de localStorage al guardar ventas', () => {
    const ventaData = { id: 'v-mut-1', numero_venta: 'POS-MUT-1' };
    StorageService.markEntityMutated('venta', 'v-mut-1', ventaData);

    // Dentro de la ventana por defecto (30s) debe retornar la mutación reciente
    expect(StorageService.getRecentMutation('venta', 'v-mut-1')).toEqual(ventaData);

    // Simular un DataURL Base64 pesado (>65KB)
    const heavyBase64 = `data:image/jpeg;base64,${'A'.repeat(70000)}`;
    const ventas: VentaExpress[] = [
      {
        id: 'v-img-1',
        numero_venta: 'POS-IMG-1',
        nombre_producto: 'Busto',
        foto_url: heavyBase64,
        cliente_nombre: 'Cliente Foto',
        cliente_telefono: '3000000000',
        subtotal: 60000,
        iva_porcentaje: 0,
        iva_monto: 0,
        total: 60000,
        abono: 60000,
        saldo_pendiente: 0,
        estado_pago: 'Pagado Total',
        metodo_pago: 'Efectivo',
        creado_por: 'Wendy',
        fecha_venta: '2026-12-16',
        items: [
          {
            id: 'it-1',
            nombre_producto: 'Busto',
            foto_url: heavyBase64,
            cantidad: 1,
            cantidad_entregada: 1,
            cantidad_pendiente_produccion: 0,
            estado_entrega: 'entregado',
            precio_unitario: 60000,
            subtotal: 60000,
            requiere_ot: false
          }
        ]
      }
    ];

    StorageService.saveVentasExpress(ventas);
    const reloaded = StorageService.getVentasExpress();
    expect(reloaded.length).toBe(1);
    expect(reloaded[0].foto_url).toBeUndefined();
    expect(reloaded[0].items?.[0]?.foto_url).toBeUndefined();
  });
});
