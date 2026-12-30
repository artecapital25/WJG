export type TransportadoraNacional =
  | 'Interrapidísimo'
  | 'Envía'
  | 'Servientrega'
  | 'Coordinadora'
  | 'Deprisa'
  | 'Mensajero Local'
  | 'Otra';

export type EstadoEnvioNacional =
  | 'Por Empacar'
  | 'Despachado'
  | 'En Tránsito'
  | 'Entregado'
  | 'Novedad';

export type QuienPagaFlete =
  | 'Contraentrega'
  | 'Pagado por Cliente'
  | 'Asumido por Taller';

export type OrigenEnvioTipo = 'pos' | 'cotizacion' | 'ot' | 'manual';

export interface EnvioNacional {
  id: string;
  origen_tipo: OrigenEnvioTipo;
  origen_id?: string;
  referencia_doc: string;
  cliente_id?: string;
  destinatario_nombre: string;
  destinatario_telefono: string;
  destinatario_nit_cc?: string;
  ciudad_destino: string;
  departamento_destino?: string;
  direccion_destino: string;
  transportadora: TransportadoraNacional | string;
  numero_guia: string;
  url_rastreo?: string;
  estado: EstadoEnvioNacional;
  costo_flete: number;
  quien_paga_flete: QuienPagaFlete;
  es_fragil: boolean;
  peso_kg?: number;
  dimensiones_cm?: string;
  contenido_resumen: string;
  notas?: string;
  fecha_despacho?: string;
  fecha_entrega?: string;
  creado_por?: string;
  created_at?: string;
  updated_at?: string;
}
