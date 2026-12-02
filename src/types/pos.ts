import type { EstadoRevisionDocumento } from '../features/tarifario/types/tarifario.types';

export type EstadoPagoExpress = 'Pagado Total' | 'Abono Parcial' | 'Pendiente';

export type EstadoDisenoPOS = 'ya_realizado' | 'requiere_nuevo';

export type ModoDescuentoStockPOS = 'ninguno' | 'inmediato' | 'parcial_al_liquidar';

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
  creado_por?: string; // Germán, Wendy, Juan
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

  // Desglose Fiscal Obligatorio (IVA)
  subtotal?: number;
  descuento_porcentaje?: number;
  descuento_monto?: number;
  iva_porcentaje?: number;
  iva_monto?: number;
  iva_regimen_nota?: string;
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
