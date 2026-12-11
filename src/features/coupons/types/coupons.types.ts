export type TipoCupon = 'porcentaje' | 'monto_fijo';

export interface CuponDescuento {
  id: string;
  codigo: string;
  tipo: TipoCupon;
  valor: number;
  minimo_compra: number;
  usos_maximos?: number | null;
  usos_actuales: number;
  fecha_expiracion?: string | null;
  activo: boolean;
  notas?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ResultadoAplicacionCupon {
  valido: boolean;
  cupon?: CuponDescuento;
  descuentoCop: number;
  descuentoPorcentajeEquivalente: number;
  totalFinal: number;
  mensaje: string;
}
