import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
}));

vi.mock('./supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: mockFrom,
  },
}));

import { CloudSyncService } from './cloudSyncService';

describe('CloudSyncService.deleteProductoStock', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('elimina correctamente un producto con ID texto no-UUID y uno con UUID', async () => {
    const ids = ['prod-1796933413511', '276b5be0-0205-4d07-9717-3c8ec1b50e22'];

    for (const id of ids) {
      const selectMock = vi.fn().mockResolvedValue({ data: [{ id }], error: null });
      const eqMock = vi.fn().mockReturnValue({ select: selectMock });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqMock });
      mockFrom.mockReturnValueOnce({ delete: deleteMock });

      const result = await CloudSyncService.deleteProductoStock(id);

      expect(result).toEqual({ success: true });
      expect(mockFrom).toHaveBeenCalledWith('productos_stock');
      expect(deleteMock).toHaveBeenCalledTimes(1);
      expect(eqMock).toHaveBeenCalledWith('id', id);
      expect(selectMock).toHaveBeenCalledWith('id');
    }
  });

  it('retorna error si PostgREST devuelve 0 filas y el registro sigue existiendo (bloqueo RLS)', async () => {
    const deleteSelectMock = vi.fn().mockResolvedValue({ data: [], error: null });
    const deleteEqMock = vi.fn().mockReturnValue({ select: deleteSelectMock });
    const deleteMock = vi.fn().mockReturnValue({ eq: deleteEqMock });

    const maybeSingleMock = vi.fn().mockResolvedValue({ data: { id: 'prod-1796933413511' }, error: null });
    const checkEqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const checkSelectMock = vi.fn().mockReturnValue({ eq: checkEqMock });

    mockFrom
      .mockReturnValueOnce({ delete: deleteMock })
      .mockReturnValueOnce({ select: checkSelectMock });

    const result = await CloudSyncService.deleteProductoStock('prod-1796933413511');

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/RLS|rechazó/i);
    expect(checkEqMock).toHaveBeenCalledWith('id', 'prod-1796933413511');
  });

  it('retorna success: true si PostgREST devuelve 0 filas y el registro ya no existe en BD', async () => {
    const deleteSelectMock = vi.fn().mockResolvedValue({ data: [], error: null });
    const deleteEqMock = vi.fn().mockReturnValue({ select: deleteSelectMock });
    const deleteMock = vi.fn().mockReturnValue({ eq: deleteEqMock });

    const maybeSingleMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const checkEqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const checkSelectMock = vi.fn().mockReturnValue({ eq: checkEqMock });

    mockFrom
      .mockReturnValueOnce({ delete: deleteMock })
      .mockReturnValueOnce({ select: checkSelectMock });

    const result = await CloudSyncService.deleteProductoStock('prod-local-only');

    expect(result).toEqual({ success: true });
  });

  it('retorna error cuando Supabase devuelve un fallo de base de datos', async () => {
    const deleteSelectMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'permission denied for table productos_stock' },
    });
    const deleteEqMock = vi.fn().mockReturnValue({ select: deleteSelectMock });
    const deleteMock = vi.fn().mockReturnValue({ eq: deleteEqMock });
    mockFrom.mockReturnValueOnce({ delete: deleteMock });

    const result = await CloudSyncService.deleteProductoStock('prod-1796933413511');

    expect(result).toEqual({
      success: false,
      error: 'permission denied for table productos_stock',
    });
  });
});
