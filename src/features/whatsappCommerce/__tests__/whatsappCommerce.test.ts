import { describe, expect, it } from 'vitest';
import type { OrdenTrabajo, ProductoStock, TarifaTamano, TarifarioCategoria } from '../../../types';
import { DEFAULT_WA_BOT_CONFIG, DEFAULT_WA_PAYMENT_METHODS } from '../data/defaultConfig';
import { formatOutboundForChannel } from '../adapters/channelAdapters';
import {
  addItemToWaCart,
  calculateCartTotals,
  filterCatalogItems,
  mapProductosStockToWaCatalog,
} from '../engine/catalogEngine';
import { calculatePreliminary3DQuote } from '../engine/preliminaryQuoteEngine';
import {
  extractIntentAndSlots,
  extractIntentHeuristic,
  parseReceiptWithAi,
} from '../engine/aiAssistantService';
import {
  buildFollowupSchedule,
  evaluateDueFollowups,
} from '../engine/followupScheduler';
import { processIncomingCustomerMessage } from '../engine/conversationEngine';
import type { WaCatalogItem, WaConversation } from '../types/waCommerce.types';

const SAMPLE_CATEGORIES: TarifarioCategoria[] = [
  {
    id: 'cat-fig',
    slug: 'figuras',
    nombre: 'Figuras Coleccionables',
    usa_matriz_cm: true,
    cm_min: 5,
    cm_max: 40,
    usa_receta_insumos: false,
    orden: 1,
    activo: true,
  },
];

const SAMPLE_TARIFAS: TarifaTamano[] = [
  {
    id: 't-10',
    altura_cm: 10,
    precio_sugerido: 55000,
    categoria_slug: 'figuras',
    nombre: 'Figura 10 cm',
    tiempo_estimado: '4 días hábiles',
    activo: true,
  },
  {
    id: 't-20',
    altura_cm: 20,
    precio_sugerido: 130000,
    categoria_slug: 'figuras',
    nombre: 'Figura 20 cm',
    tiempo_estimado: '6 días hábiles',
    activo: true,
  },
];

const SAMPLE_STOCK: ProductoStock[] = [
  { id: 'p-1', nombre: 'Llavero Pikachu', categoria: 'LLAVEROS', precio_unitario: 15000, stock_actual: 8 },
  { id: 'p-2', nombre: 'Figura Goku Agotada', categoria: 'FIGURAS', precio_unitario: 90000, stock_actual: 0 },
  { id: 'p-3', nombre: 'Aretes Pokébola', categoria: 'ARETES', precio_unitario: 25000, stock_actual: 3 },
];

const makeBaseConv = (overrides: Partial<WaConversation> = {}): WaConversation => ({
  id: 'conv-test-1',
  phone: '+573001112233',
  customer_name: 'Ana Prueba',
  customer_tier: 'DETAL',
  control_mode: 'BOT',
  current_step: 'MENU_PRINCIPAL',
  context_json: {},
  assigned_to: 'Germán',
  handoff_reason: '',
  unread_count: 0,
  last_message_preview: '',
  last_message_at: '2026-12-30T12:00:00.000Z',
  ...overrides,
});

describe('WhatsApp Commerce Kit — Ola 2', () => {
  it('calcula cotización preliminar 3D usando la tabla de precios sugeridos', () => {
    const slaPainted = calculatePreliminary3DQuote(
      { categoria_slug: 'figuras', altura_cm: 20, tecnologia: 'SLA_RESINA', acabado: 'PINTADO', tiene_stl: true, cantidad: 1 },
      SAMPLE_TARIFAS,
      SAMPLE_CATEGORIES
    );
    const fdmRawNoStl = calculatePreliminary3DQuote(
      { categoria_slug: 'figuras', altura_cm: 20, tecnologia: 'FDM_FILAMENTO', acabado: 'CRUDO', tiene_stl: false, cantidad: 1 },
      SAMPLE_TARIFAS,
      SAMPLE_CATEGORIES
    );
    expect(slaPainted.precio_sugerido_base).toBe(130000);
    expect(slaPainted.rango_min).toBeLessThan(slaPainted.rango_max);
    expect(fdmRawNoStl.precio_sugerido_base).toBeLessThan(slaPainted.precio_sugerido_base);
    expect(slaPainted.mensaje_cliente).toContain('preliminar');
  });

  it('aplica descuento por volumen y recargo urgente en cotización 3D', () => {
    const normal = calculatePreliminary3DQuote(
      { altura_cm: 10, tecnologia: 'SLA_RESINA', acabado: 'PINTADO', tiene_stl: true, cantidad: 1 },
      SAMPLE_TARIFAS,
      SAMPLE_CATEGORIES
    );
    const urgent = calculatePreliminary3DQuote(
      { altura_cm: 10, tecnologia: 'SLA_RESINA', acabado: 'PINTADO', tiene_stl: true, cantidad: 1, urgente: true },
      SAMPLE_TARIFAS,
      SAMPLE_CATEGORIES
    );
    const bulk = calculatePreliminary3DQuote(
      { altura_cm: 10, tecnologia: 'SLA_RESINA', acabado: 'PINTADO', tiene_stl: true, cantidad: 10 },
      SAMPLE_TARIFAS,
      SAMPLE_CATEGORIES
    );
    expect(urgent.precio_sugerido_base).toBeGreaterThan(normal.precio_sugerido_base);
    expect(bulk.precio_sugerido_base).toBeLessThan(normal.precio_sugerido_base * 10);
  });

  it('filtra estrictamente productos con stock_actual > 0', () => {
    const mapped = mapProductosStockToWaCatalog(SAMPLE_STOCK);
    expect(mapped).toHaveLength(2);
    expect(mapped.some(p => p.id === 'p-2')).toBe(false);
  });

  it('soporta filtrado por atributos para futura tienda de Juegos de Mesa', () => {
    const boardGames: WaCatalogItem[] = [
      {
        id: 'bg-1',
        nombre: 'Catan Base',
        categoria: 'ESTRATEGIA',
        precio_unitario: 180000,
        stock_actual: 4,
        attributes: { jugadores: '3-4', idioma: 'Español', tipo_edicion: 'Base' },
      },
      {
        id: 'bg-2',
        nombre: 'Catan Navegantes',
        categoria: 'ESTRATEGIA',
        precio_unitario: 150000,
        stock_actual: 2,
        attributes: { jugadores: '3-4', idioma: 'Español', tipo_edicion: 'Expansión' },
      },
    ];
    const filtered = filterCatalogItems(boardGames, { attributes: { tipo_edicion: 'Expansión' } });
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('bg-2');
  });

  it('aplica precio mayorista opcional y calcula domicilio gratis al superar mínimo', () => {
    const item: WaCatalogItem = {
      id: 'limp-1',
      nombre: 'Cloro Galón',
      categoria: 'ASEO',
      precio_unitario: 15000,
      stock_actual: 50,
      tier_prices: { MAYORISTA: 12000 },
    };
    const cart = addItemToWaCart([], item, 15, 'MAYORISTA', true);
    expect(cart[0].precio_unitario).toBe(12000);
    expect(cart[0].subtotal).toBe(180000);

    const totals = calculateCartTotals(cart, 'DOMICILIO', {
      enabled: true,
      allow_pickup: true,
      default_fee: 10000,
      free_shipping_min: 150000,
      pickup_address: 'Bodega',
    });
    expect(totals.freeShippingApplied).toBe(true);
    expect(totals.deliveryFee).toBe(0);
    expect(totals.total).toBe(180000);
  });

  it('formatea mensajes para Meta Cloud API (botones y lista) y Baileys (menú numerado)', () => {
    const btns = [
      { id: 'A', title: 'Opción A' },
      { id: 'B', title: 'Opción B' },
    ];
    const metaBtns = formatOutboundForChannel('Hola', 'meta_cloud_api', btns);
    expect((metaBtns.nativePayload as any).interactive.type).toBe('button');

    const metaList = formatOutboundForChannel('Hola', 'meta_cloud_api', [
      ...btns,
      { id: 'C', title: 'Opción C' },
      { id: 'D', title: 'Opción D' },
    ]);
    expect((metaList.nativePayload as any).interactive.type).toBe('list');

    const baileys = formatOutboundForChannel('Hola', 'baileys_gateway', btns);
    expect(baileys.text).toContain('1. Opción A');
    expect(baileys.text).toContain('2. Opción B');
  });

  it('usa heurística gratuita (0 tokens) y hace fallback manual en IA de comprobantes sin clave', async () => {
    const h = extractIntentHeuristic('Quiero cotizar un Goku de 20 cm en resina pintado');
    expect(h.intent).toBe('custom_3d');
    expect(h.slots.altura_cm).toBe(20);
    expect(h.slots.tecnologia).toBe('SLA_RESINA');
    expect(h.slots.acabado).toBe('PINTADO');

    const intentRes = await extractIntentAndSlots(
      'Necesito hablar con un asesor',
      DEFAULT_WA_BOT_CONFIG.ai_config,
      ''
    );
    expect(intentRes.usedAi).toBe(false);
    expect(intentRes.intent).toBe('human');

    const receiptRes = await parseReceiptWithAi(
      { imageBase64: 'fake-base64' },
      DEFAULT_WA_BOT_CONFIG.ai_config,
      ''
    );
    expect(receiptRes.parsed).toBe(false);
    expect(receiptRes.fallbackManual).toBe(true);
  });

  it('completa flujo de cotización 3D preliminar y programa 2 recordatorios + vencimiento', () => {
    const catalog = mapProductosStockToWaCatalog(SAMPLE_STOCK);
    let conv = makeBaseConv();
    let followups: any[] = [];
    const step = (text: string, buttonId?: string) => {
      const out = processIncomingCustomerMessage({
        conversation: conv,
        text,
        buttonId,
        config: DEFAULT_WA_BOT_CONFIG,
        catalogItems: catalog,
        tarifasTamanos: SAMPLE_TARIFAS,
        tarifarioCategorias: SAMPLE_CATEGORIES,
        paymentMethods: DEFAULT_WA_PAYMENT_METHODS,
        ordenes: [],
        requests: [],
        followups,
        now: new Date('2026-12-30T12:00:00.000Z'),
      });
      conv = out.conversation;
      followups = out.followups;
      return out;
    };

    step('Cotizar figura 3D', 'MENU_COT3D');
    step('Figuras', 'COTCAT_figuras');
    step('Goku SSJ3');
    step('20');
    step('Resina', 'TEC_SLA');
    step('Pintado', 'ACAB_PINTADO');
    step('No tengo STL', 'STL_NO');
    step('1');
    const finalOut = step('Bogotá, normal');

    expect(finalOut.createdRequest).toBeDefined();
    expect(finalOut.createdRequest?.tipo).toBe('COTIZACION_PRELIMINAR');
    expect(finalOut.createdRequest?.rango_min).toBeGreaterThan(0);
    expect(finalOut.followups).toHaveLength(3);
    expect(finalOut.followups.map(f => f.step_type)).toEqual(['REMINDER_1', 'REMINDER_2', 'EXPIRY']);
  });

  it('completa pedido de catálogo, envía llaves y al recibir comprobante activa modo humano', () => {
    const catalog = mapProductosStockToWaCatalog(SAMPLE_STOCK);
    let conv = makeBaseConv();
    let requests: any[] = [];
    let followups: any[] = [];

    const run = (text: string, buttonId?: string, extra: Record<string, unknown> = {}) => {
      const out = processIncomingCustomerMessage({
        conversation: conv,
        text,
        buttonId,
        config: DEFAULT_WA_BOT_CONFIG,
        catalogItems: catalog,
        tarifasTamanos: SAMPLE_TARIFAS,
        tarifarioCategorias: SAMPLE_CATEGORIES,
        paymentMethods: DEFAULT_WA_PAYMENT_METHODS,
        ordenes: [],
        requests,
        followups,
        now: new Date('2026-12-30T12:00:00.000Z'),
        ...extra,
      });
      conv = out.conversation;
      followups = out.followups;
      if (out.createdRequest) requests = [...requests, out.createdRequest];
      if (out.updatedRequest) {
        requests = requests.map(r => (r.id === out.updatedRequest!.id ? out.updatedRequest : r));
      }
      return out;
    };

    run('Ver catálogo', 'MENU_CATALOGO');
    run('LLAVEROS', 'CAT_LLAVEROS');
    run('Llavero Pikachu', 'ADD_p-1');
    run('Cotizar o comprar', 'CART_CHECKOUT');
    run('Confirmar compra ahora', 'INTENT_PEDIDO');
    const createdOut = run('Recoger en tienda', 'DELIV_RECOGER');

    expect(createdOut.createdRequest?.tipo).toBe('PEDIDO_CATALOGO');
    expect(createdOut.createdRequest?.estado).toBe('PENDIENTE_PAGO');
    expect(createdOut.outboundMessages[0].body).toContain('Nequi');

    const receiptOut = run('Ya pagué', undefined, {
      mediaUrl: 'https://storage.local/comprobante.jpg',
      mediaKind: 'receipt',
    });
    expect(receiptOut.updatedRequest?.estado).toBe('PAGO_POR_VERIFICAR');
    expect(receiptOut.conversation.control_mode).toBe('HUMANO');
    expect(receiptOut.followups.every(f => f.status === 'CANCELLED')).toBe(true);
  });

  it('silencia el bot en modo HUMANO y lo reactiva tras auto_resume_hours', () => {
    const pausedConv = makeBaseConv({
      control_mode: 'HUMANO',
      handoff_at: '2026-12-30T11:00:00.000Z',
    });

    const suppressed = processIncomingCustomerMessage({
      conversation: pausedConv,
      text: 'Sigues ahí?',
      config: DEFAULT_WA_BOT_CONFIG,
      catalogItems: [],
      tarifasTamanos: [],
      tarifarioCategorias: [],
      paymentMethods: [],
      ordenes: [],
      requests: [],
      followups: [],
      now: new Date('2026-12-30T12:00:00.000Z'),
    });
    expect(suppressed.suppressedByHumanMode).toBe(true);
    expect(suppressed.outboundMessages).toHaveLength(0);

    const resumed = processIncomingCustomerMessage({
      conversation: pausedConv,
      text: 'Hola',
      config: DEFAULT_WA_BOT_CONFIG,
      catalogItems: [],
      tarifasTamanos: [],
      tarifarioCategorias: [],
      paymentMethods: [],
      ordenes: [],
      requests: [],
      followups: [],
      now: new Date('2026-12-31T15:00:00.000Z'),
    });
    expect(resumed.suppressedByHumanMode).toBe(false);
    expect(resumed.conversation.control_mode).toBe('BOT');
    expect(resumed.outboundMessages.length).toBeGreaterThan(0);
  });

  it('consulta estado de orden OT por número', () => {
    const ordenes = [
      {
        id: 'ot-id-1',
        numero_ot: 'OT-045',
        cliente_telefono: '3001112233',
        estado: 'Pintura y Acabado',
        saldo_pendiente: 50000,
      } as unknown as OrdenTrabajo,
    ];
    const out = processIncomingCustomerMessage({
      conversation: makeBaseConv(),
      text: 'Estado de mi orden OT-045',
      config: DEFAULT_WA_BOT_CONFIG,
      catalogItems: [],
      tarifasTamanos: [],
      tarifarioCategorias: [],
      paymentMethods: [],
      ordenes,
      requests: [],
      followups: [],
    });
    expect(out.outboundMessages[0].body).toContain('OT-045');
    expect(out.outboundMessages[0].body).toContain('Pintura y Acabado');
  });

  it('evalúa recordatorios 1, 2 y vencimiento omitiendo solicitudes cerradas', () => {
    const baseNow = new Date('2026-12-30T12:00:00.000Z');
    const schedule = buildFollowupSchedule('conv-1', 'req-1', DEFAULT_WA_BOT_CONFIG.followup_config, baseNow);
    const openReq = [
      {
        id: 'req-1',
        code: 'WA-PRE-123',
        phone: '+573001112233',
        customer_name: 'Carlos',
        tipo: 'COTIZACION_PRELIMINAR' as const,
        estado: 'PENDIENTE_PAGO' as const,
        items_json: [],
        custom_specs_json: {},
        entrega_tipo: 'POR_DEFINIR' as const,
        direccion_entrega: '',
        barrio_ciudad: '',
        costo_domicilio: 0,
        subtotal: 0,
        rango_min: 50000,
        rango_max: 70000,
        total_estimado: 60000,
        notas_internas: '',
        assigned_to: 'Germán',
        created_at: baseNow.toISOString(),
      },
    ];

    const after3h = evaluateDueFollowups(
      schedule,
      openReq,
      DEFAULT_WA_BOT_CONFIG.followup_config,
      new Date('2026-12-30T15:00:00.000Z')
    );
    expect(after3h.remindersToSend).toHaveLength(1);
    expect(after3h.remindersToSend[0].followup.step_type).toBe('REMINDER_1');
    expect(after3h.remindersToSend[0].messageText).toContain('Carlos');
    expect(after3h.remindersToSend[0].messageText).toContain('WA-PRE-123');

    const after40h = evaluateDueFollowups(
      after3h.updatedFollowups,
      openReq,
      DEFAULT_WA_BOT_CONFIG.followup_config,
      new Date('2027-01-01T04:00:00.000Z')
    );
    expect(after40h.remindersToSend).toHaveLength(1);
    expect(after40h.remindersToSend[0].followup.step_type).toBe('REMINDER_2');
    expect(after40h.expiredRequestIds).toEqual(['req-1']);
  });
});
