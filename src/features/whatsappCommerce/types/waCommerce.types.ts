export type WaStoreProfile = 'HIBRIDO' | 'CATALOGO_RETAIL' | 'COTIZACION_PERSONALIZADA';

export type WaChannelProvider = 'simulator' | 'meta_cloud_api' | 'baileys_gateway';

export type WaCustomerTier = 'DETAL' | 'MAYORISTA' | 'FRECUENTE';

export type WaControlMode = 'BOT' | 'HUMANO';

export type WaPaymentMethodType =
  | 'BRE_B'
  | 'NEQUI'
  | 'BANCOLOMBIA'
  | 'DAVIPLATA'
  | 'LINK_PAGO'
  | 'EFECTIVO'
  | 'CONTRAENTREGA'
  | 'OTRO';

export type WaRequestType =
  | 'COTIZACION_PRELIMINAR'
  | 'PEDIDO_CATALOGO'
  | 'COTIZACION_CATALOGO';

export type WaRequestStatus =
  | 'NUEVA'
  | 'EN_REVISION'
  | 'COTIZADA'
  | 'PENDIENTE_PAGO'
  | 'PAGO_POR_VERIFICAR'
  | 'APROBADA_POS'
  | 'VENCIDA'
  | 'CANCELADA';

export type WaDeliveryType = 'DOMICILIO' | 'RECOGER_TIENDA' | 'POR_DEFINIR';

export type WaFollowupStepType = 'REMINDER_1' | 'REMINDER_2' | 'EXPIRY';

export type WaFollowupStatus = 'PENDING' | 'SENT' | 'CANCELLED' | 'SKIPPED';

export type WaAvailabilityMode = 'IN_STOCK' | 'PREORDER' | 'BACKORDER';

export type WaConversationStep =
  | 'MENU_PRINCIPAL'
  | 'CATALOGO_CATEGORIAS'
  | 'CATALOGO_PRODUCTOS'
  | 'CATALOGO_CARRITO'
  | 'CATALOGO_TIPO_ACCION'
  | 'CATALOGO_ENTREGA'
  | 'CATALOGO_DIRECCION'
  | 'CATALOGO_CONFIRMADO'
  | 'COT3D_CATEGORIA'
  | 'COT3D_REFERENCIA'
  | 'COT3D_ALTURA'
  | 'COT3D_TECNOLOGIA'
  | 'COT3D_ACABADO'
  | 'COT3D_TIENE_STL'
  | 'COT3D_CANTIDAD'
  | 'COT3D_CIUDAD_URGENCIA'
  | 'COT3D_CONFIRMADA'
  | 'RASTREO_PEDIDO'
  | 'ESPERANDO_COMPROBANTE'
  | 'ATENCION_HUMANA'
  | 'SEGUIMIENTO_SOLICITUD';

export interface WaCapabilities {
  catalog_retail: boolean;
  custom_quote: boolean;
  order_tracking: boolean;
  catalog_web_bridge: boolean;
  product_attributes: boolean;
  customer_tiers: boolean;
}

export interface WaBusinessHours {
  timezone: string;
  label: string;
  always_on_bot: boolean;
}

export interface WaDeliveryConfig {
  enabled: boolean;
  allow_pickup: boolean;
  default_fee: number;
  free_shipping_min: number;
  pickup_address: string;
}

export interface WaAiConfig {
  enabled: boolean;
  provider: 'gemini_free' | 'disabled';
  model: string;
  parse_receipts: boolean;
  daily_token_budget: number;
}

export interface WaFollowupConfig {
  reminder_1_hours: number;
  reminder_2_hours: number;
  expiry_hours: number;
  reminder_1_template: string;
  reminder_2_template: string;
}

export interface WaHandoffConfig {
  notify_operator_name: string;
  notify_phone: string;
  auto_resume_hours: number;
}

export interface WaMetaConfig {
  phone_number_id: string;
  business_account_id: string;
  verify_token: string;
  webhook_url: string;
}

export interface WaBotConfig {
  id: string;
  store_slug: string;
  store_name: string;
  profile: WaStoreProfile;
  channel_provider: WaChannelProvider;
  enabled: boolean;
  welcome_message: string;
  business_hours: WaBusinessHours;
  capabilities: WaCapabilities;
  delivery_config: WaDeliveryConfig;
  ai_config: WaAiConfig;
  followup_config: WaFollowupConfig;
  handoff_config: WaHandoffConfig;
  meta_config: WaMetaConfig;
  updated_at?: string;
}

export interface WaPaymentMethod {
  id: string;
  tipo: WaPaymentMethodType;
  nombre: string;
  titular: string;
  identificador: string;
  instrucciones: string;
  qr_image_url: string;
  payment_link: string;
  aplica_anticipo: boolean;
  orden: number;
  activo: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface WaCatalogItem {
  id: string;
  codigo?: string | number;
  nombre: string;
  categoria: string;
  precio_unitario: number;
  stock_actual: number;
  descripcion?: string;
  dimensiones?: string;
  material?: string;
  imagen_url?: string;
  availability_mode?: WaAvailabilityMode;
  attributes?: Record<string, string | number | boolean>;
  tier_prices?: Partial<Record<WaCustomerTier, number>>;
}

export interface WaCartItem {
  product_id: string;
  codigo?: string | number;
  nombre: string;
  categoria: string;
  precio_unitario: number;
  cantidad: number;
  subtotal: number;
  imagen_url?: string;
}

export interface WaCustom3DSpecs {
  categoria_slug?: string;
  categoria_nombre?: string;
  descripcion_referencia?: string;
  referencia_imagen_url?: string;
  altura_cm?: number;
  tecnologia?: 'SLA_RESINA' | 'FDM_FILAMENTO';
  acabado?: 'CRUDO' | 'PINTADO';
  tiene_stl?: boolean;
  cantidad?: number;
  ciudad?: string;
  urgente?: boolean;
  fecha_deseada?: string;
  tarifa_referencia_id?: string;
  tarifa_referencia_nombre?: string;
  tiempo_estimado?: string;
}

export interface WaReceiptAiExtraction {
  parsed: boolean;
  fallbackManual: boolean;
  provider?: string;
  monto_detectado?: number;
  referencia?: string;
  metodo_detectado?: string;
  fecha_detectada?: string;
  raw_note?: string;
}

export interface WaInteractiveButton {
  id: string;
  title: string;
  description?: string;
}

export interface WaConversationContext {
  selected_category?: string;
  cart?: WaCartItem[];
  action_intent?: 'PEDIDO_CATALOGO' | 'COTIZACION_CATALOGO';
  delivery_type?: WaDeliveryType;
  delivery_address?: string;
  delivery_city?: string;
  custom_3d?: WaCustom3DSpecs;
  active_request_id?: string;
  active_request_code?: string;
  last_ai_intent?: string;
}

export interface WaConversation {
  id: string;
  phone: string;
  customer_name: string;
  cliente_id?: string | null;
  customer_tier: WaCustomerTier;
  control_mode: WaControlMode;
  current_step: WaConversationStep;
  context_json: WaConversationContext;
  assigned_to: string;
  handoff_reason: string;
  handoff_at?: string | null;
  unread_count: number;
  last_message_preview: string;
  last_message_at: string;
  created_at?: string;
  updated_at?: string;
}

export interface WaMessage {
  id: string;
  conversation_id: string;
  direction: 'inbound' | 'outbound';
  sender_type: 'client' | 'bot' | 'staff';
  sender_name: string;
  message_type: 'text' | 'interactive' | 'image' | 'document';
  body: string;
  media_url?: string | null;
  metadata_json?: {
    buttons?: WaInteractiveButton[];
    list_title?: string;
    request_id?: string;
    request_code?: string;
    source?: string;
    channel_payload?: unknown;
  };
  external_message_id?: string | null;
  created_at: string;
}

export interface WaRequest {
  id: string;
  code: string;
  conversation_id?: string | null;
  phone: string;
  customer_name: string;
  tipo: WaRequestType;
  estado: WaRequestStatus;
  items_json: WaCartItem[];
  custom_specs_json: WaCustom3DSpecs;
  entrega_tipo: WaDeliveryType;
  direccion_entrega: string;
  barrio_ciudad: string;
  costo_domicilio: number;
  subtotal: number;
  rango_min: number;
  rango_max: number;
  total_estimado: number;
  comprobante_url?: string | null;
  comprobante_ai_json?: WaReceiptAiExtraction | null;
  notas_internas: string;
  cotizacion_id?: string | null;
  venta_pos_id?: string | null;
  assigned_to: string;
  expires_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface WaFollowupItem {
  id: string;
  conversation_id: string;
  request_id: string;
  step_type: WaFollowupStepType;
  scheduled_for: string;
  status: WaFollowupStatus;
  executed_at?: string | null;
  created_at?: string;
}

export interface WaStorePreset {
  key: string;
  label: string;
  stack: string;
  profile: WaStoreProfile;
  description: string;
  capabilities: WaCapabilities;
  example_attributes?: string[];
}

export interface WaRoadmapItem {
  id: string;
  fase: 'Fase $0 (Actual)' | 'Fase Escalamiento' | 'Fase Pro';
  titulo: string;
  prioridad: 'alta' | 'media' | 'baja';
  costo_estimado: string;
  estado: 'listo' | 'planificado' | 'opcional';
  detalle: string;
}
