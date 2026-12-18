import type { EstadoRevisionDocumento } from '../features/tarifario/types/tarifario.types';

export type EstadoPagoExpress = 'Pagado Total' | 'Abono Parcial' | 'Fiado / Crédito' | 'Pendiente' | 'Cancelada';

export type EstadoEntregaPOS = 'entregado' | 'parcial' | 'no_entregado';

export type EstadoDisenoPOS = 'ya_realizado' | 'requiere_nuevo';

export type ModoDescuentoStockPOS = 'ninguno' | 'inmediato' | 'parcial_al_liquidar';

export interface VentaExpressItem {
  id: string;
  nombre_producto: string;
  foto_url?: string;
  tematica_ocasion?: string;
  tarifa_id?: string;
  producto_stock_id?: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  estado_entrega: EstadoEntregaPOS;
  cantidad_entregada: number;
  cantidad_pendiente_produccion: number;
  requiere_ot: boolean;
  estado_diseno?: EstadoDisenoPOS;
  enlace_diseno?: string;
  notas_diseno?: string;
  modo_descuento_stock?: ModoDescuentoStockPOS;
  stock_descontado_cantidad?: number;
  ot_id?: string;
  ot_numero?: string;
}

export interface CancelacionPOSOptions {
  modo?: 'archivar' | 'eliminar';
  motivo: string;
  devolverStock: boolean;
  cancelarOTs: boolean;
  devolverMaterialesOT?: boolean;
  tratamientoAbono: import('./index').TratamientoAbonoOT;
}

export interface VentaExpress {
  id: string;
  numero_venta: string; // ej: POS-001
  foto_url?: string;
  nombre_producto: string;
  tematica_ocasion?: string;
  tarifa_id?: string;
  cliente_id?: string;
  cliente_nombre: string;
  cliente_telefono: string;
  cliente_nit_cc?: string;
  cliente_correo?: string;
  total: number;
  abono: number;
  saldo_pendiente: number;
  estado_pago: EstadoPagoExpress;
  fecha_venta: string; // YYYY-MM-DD
  fecha_prometida_pago?: string; // YYYY-MM-DD
  notas?: string;
  metodo_pago?: string; // Bre-B, Nequi, Efectivo, Transferencia
  referencia_pago?: string;
  comprobante_url?: string;
  creado_por?: string; // Germán, Wendy, Juan
  creado_por_id?: string;
  ultima_actividad_at?: string;
  notificado_whatsapp?: boolean;

  // Validación de Diseño y Orden de Trabajo (OT)
  requiere_ot?: boolean;
  estado_diseno?: EstadoDisenoPOS;
  ot_id?: string;
  ot_numero?: string;
  enlace_diseno?: string;
  notas_diseno?: string;

  // Vinculación y Conciliación Inmediata o a Crédito con Stock Físico
  producto_stock_id?: string;
  descontar_stock?: boolean;
  modo_descuento_stock?: ModoDescuentoStockPOS;
  stock_descontado_definitivo?: boolean;
  cantidad_vendida?: number;

  // Flujo de Revisión Interna antes de Enviar al Cliente
  estado_revision?: EstadoRevisionDocumento;
  revisado_por?: string;
  revisado_at?: string;

  // Desglose Fiscal Obligatorio (IVA) y Cupón
  subtotal?: number;
  descuento_porcentaje?: number;
  descuento_monto?: number;
  cupon_codigo?: string;
  cupon_descuento_monto?: number;
  iva_porcentaje?: number;
  iva_monto?: number;
  iva_regimen_nota?: string;

  // POS 2.0: Multi-producto, Entrega Parcial/Pendiente, Fiado/Crédito y OTs Vinculadas
  items?: VentaExpressItem[];
  estado_entrega?: EstadoEntregaPOS;
  cantidad_entregada_total?: number;
  cantidad_pendiente_total?: number;
  es_fiado?: boolean;
  ot_ids?: string[];
  ot_numeros?: string[];

  // Trazabilidad de Cancelación / Archivado
  cancelada_motivo?: string;
  cancelada_at?: string;
  cancelada_por?: string;
  tratamiento_abono_cancelacion?: import('./index').TratamientoAbonoOT;
}

export type NivelAlertaPago = 'vencido' | 'hoy' | 'proximo' | 'al_dia' | 'pagado';

export interface AlertaCobroInfo {
  nivel: NivelAlertaPago;
  diasDiferencia: number;
  texto: string;
  color: string;
  badgeBg: string;
}

export interface DeudorConsolidado {
  cliente_nombre: string;
  cliente_telefono: string;
  total_deuda: number;
  total_abonos: number;
  saldo_pendiente_total: number;
  ventas_pendientes: VentaExpress[];
  cuentas_pendientes_ids: string[];
  peor_alerta: NivelAlertaPago;
  fecha_proximo_pago?: string;
}
