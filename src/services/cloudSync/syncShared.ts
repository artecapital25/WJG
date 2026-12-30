import type {
  Cliente,
  Cotizacion,
  CuentaCobro,
  OrdenTrabajo,
  PaymentRecord,
  TratamientoAbonoOT,
  VentaExpress
} from '../../types';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ensureValidUuid(id?: string): string {
  if (id && UUID_REGEX.test(id)) return id;
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export interface BalanceTaller {
  total_ingresos_recaudados: number;
  recaudado_nequi: number;
  recaudado_bre_b: number;
  recaudado_efectivo: number;
  total_por_cobrar: number;
  total_egresos?: number;
  egresos_nequi?: number;
  egresos_bre_b?: number;
  egresos_efectivo?: number;
  flujo_caja_neto?: number;
}

// Cache en memoria para prevención de doble clic y cobros duplicados en ventana de 60 segundos
export const recentPaymentsCache = new Map<string, number>();

export interface OutboxSyncTask {
  id: string;
  type: 'cotizacion' | 'venta_express' | 'orden' | 'cuenta' | 'abono';
  payload: any;
  created_at: number;
  retries: number;
  lastError?: string;
}

export const OUTBOX_STORAGE_KEY = 'wjg_sync_outbox';
export const CLIENT_INSTANCE_ID = `wjg-${Math.random().toString(36).slice(2, 8)}`;
export const lastOrderSaveErrorMap = new Map<string, { error: string; isBusinessError: boolean }>();

let activeActorName = 'Equipo';

export function getActiveActorName(): string {
  return activeActorName;
}

export function setActiveActorName(name?: string): void {
  activeActorName = (name || 'Equipo').trim() || 'Equipo';
}

export function isPermanentDbError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '').toUpperCase().trim();
  const status = Number(error.status || error.statusCode || 0);
  const message = String(error.message || error.details || error.hint || error || '');

  if (code === 'P0001' || code === 'PGRST204' || code === '42501') return true;
  if (code.startsWith('42') || code.startsWith('23') || code.startsWith('22')) return true;
  if (status === 400 || status === 401 || status === 403 || status === 422) return true;
  if (/Operaci[oó]n Bloqueada|violates|row-level security|invalid input|can only be updated|does not exist/i.test(message)) {
    return true;
  }
  return false;
}

export const emitOutboxUpdated = (count: number) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wjg:outbox-updated', { detail: { count } }));
  }
};

export interface CloudSyncContext {
  isAvailable: () => boolean;
  broadcastChange: (entity: string, action?: string) => void;
  checkConnection: () => Promise<{ ok: boolean; message: string }>;
  getOutboxQueue: () => OutboxSyncTask[];
  enqueueOutboxTask: (task: Omit<OutboxSyncTask, 'id' | 'created_at' | 'retries'>) => void;
  dequeueOutboxTask: (id: string) => void;
  flushOutboxQueue: () => Promise<{ synced: number; remaining: number; discarded?: number }>;
  fetchOrdenes: () => Promise<OrdenTrabajo[] | null>;
  mapOrdenesToCuentas: (ordenes: OrdenTrabajo[]) => CuentaCobro[];
  saveCliente: (cliente: Cliente, opciones?: { allowShorterName?: boolean }) => Promise<string | null>;
  saveCotizacion: (cot: Cotizacion, isFlushingQueue?: boolean) => Promise<boolean>;
  saveCuentaCobro: (cc: CuentaCobro, isFlushingQueue?: boolean) => Promise<boolean>;
  saveOrdenTrabajo: (ot: OrdenTrabajo, isFlushingQueue?: boolean) => Promise<boolean>;
  saveOrdenTrabajoDetailed: (
    ot: OrdenTrabajo,
    isFlushingQueue?: boolean
  ) => Promise<{ success: boolean; error?: string; isBusinessError?: boolean }>;
  savePayment: (payment: PaymentRecord, skipDedup?: boolean) => Promise<boolean>;
  saveVentaExpress: (
    venta: VentaExpress,
    isFlushingQueue?: boolean
  ) => Promise<{ success: boolean; data?: any; error?: string }>;
  reconciliarPagoEnLedger: (
    params: {
      pos_venta_id?: string;
      numero_venta?: string;
      cotizacion_id?: string;
      numero_cot?: string;
      orden_trabajo_id?: string;
      numero_ot?: string;
      cuenta_cobro_id?: string;
      nuevoAbonoTotal: number;
      metodo_pago?: string;
      referencia_pago?: string;
      comprobante_url?: string | null;
      actualizar_soporte?: boolean;
      nota?: string;
      es_fiado?: boolean;
      cliente_id?: string;
      cliente_nombre?: string;
      origen_modulo?: string;
      actor?: string;
    },
    isFlushingQueue?: boolean
  ) => Promise<{ success: boolean; error?: string; queued?: boolean; isBusinessError?: boolean }>;
  syncParentEntitiesFromAbonos: (refs: {
    orden_trabajo_id?: string | null;
    pos_venta_id?: string | null;
    cotizacion_id?: string | null;
  }) => Promise<void>;
  updateAbono: (
    id: string,
    patch: Partial<Omit<PaymentRecord, 'comprobante_url'>> & { comprobante_url?: string | null }
  ) => Promise<boolean>;
  uploadFotoTaller: (
    input: File | string,
    carpeta?: 'piezas' | 'materiales' | 'insumos' | 'maquinas'
  ) => Promise<string>;
}
