import type { ConfiguracionTaller } from '../../../types';
import { supabase, isSupabaseConfigured } from '../../../services/supabaseClient';
import { ensureValidUuid, UUID_REGEX } from '../../../services/cloudSync/syncShared';
import type {
  EnvioNacional,
  EstadoEnvioNacional,
  QuienPagaFlete,
  TransportadoraNacional
} from '../types/envios.types';

export const ENVIOS_STORAGE_KEY = 'wjg_envios_nacionales';

export const TRANSPORTADORAS_NACIONALES: Array<{ value: TransportadoraNacional; label: string }> = [
  { value: 'Interrapidísimo', label: '🚚 Interrapidísimo' },
  { value: 'Envía', label: '📦 Envía' },
  { value: 'Servientrega', label: '🟢 Servientrega' },
  { value: 'Coordinadora', label: '🔵 Coordinadora' },
  { value: 'Deprisa', label: '🟡 Deprisa' },
  { value: 'Mensajero Local', label: '🏍️ Mensajero Local / Urbano' },
  { value: 'Otra', label: '✈️ Otra transportadora' }
];

export const ESTADOS_ENVIO_NACIONAL: Array<{ value: EstadoEnvioNacional; label: string }> = [
  { value: 'Por Empacar', label: '📦 Por Empacar' },
  { value: 'Despachado', label: '🚀 Despachado' },
  { value: 'En Tránsito', label: '🚚 En Tránsito' },
  { value: 'Entregado', label: '✅ Entregado' },
  { value: 'Novedad', label: '⚠️ Novedad' }
];

export const QUIEN_PAGA_FLETE_OPTIONS: Array<{ value: QuienPagaFlete; label: string }> = [
  { value: 'Contraentrega', label: 'Contraentrega (paga cliente al recibir)' },
  { value: 'Pagado por Cliente', label: 'Pagado por Cliente (incluido en pedido)' },
  { value: 'Asumido por Taller', label: 'Asumido por Taller (envío cortesía)' }
];

export function buildTrackingUrl(
  transportadora: string,
  numeroGuia: string,
  customUrl?: string
): string {
  const manual = (customUrl || '').trim();
  if (manual && /^https?:\/\//i.test(manual)) return manual;

  const guia = (numeroGuia || '').trim();
  if (!guia) return '';
  const enc = encodeURIComponent(guia);
  const t = (transportadora || '').toLowerCase();

  if (t.includes('interrap')) {
    return `https://www.interrapidisimo.com/sigue-tu-envio/?guia=${enc}`;
  }
  if (t.includes('envia') || t.includes('envía')) {
    return `https://envia.co/rastreo/?guia=${enc}`;
  }
  if (t.includes('servientrega')) {
    return `https://www.servientrega.com/wps/portal/rastreo-envio?numeroGuia=${enc}`;
  }
  if (t.includes('coordinadora')) {
    return `https://www.coordinadora.com/portafolio-de-servicios/servicios-en-linea/rastrear-guias/?guia=${enc}`;
  }
  if (t.includes('deprisa')) {
    return `https://www.deprisa.com/Tracking/?track=${enc}`;
  }
  return '';
}

export function buildWhatsAppGuiaMessage(
  envio: EnvioNacional,
  config?: Partial<ConfiguracionTaller>
): string {
  const empresa = config?.razon_social?.trim() || 'WJGEEKS 3D PRO';
  const trackUrl = buildTrackingUrl(envio.transportadora, envio.numero_guia, envio.url_rastreo);
  const fleteTexto =
    envio.costo_flete > 0
      ? `$${Number(envio.costo_flete).toLocaleString('es-CO')} COP (${envio.quien_paga_flete})`
      : envio.quien_paga_flete;

  const lineas = [
    `Hola *${envio.destinatario_nombre}*,`,
    `Tu pedido${envio.referencia_doc ? ` *${envio.referencia_doc}*` : ''} de *${empresa}* ya fue gestionado para envío nacional.`,
    '',
    `🚚 *Transportadora:* ${envio.transportadora}`,
    envio.numero_guia ? `🧾 *N.º de guía:* ${envio.numero_guia}` : '🧾 *N.º de guía:* Pendiente de asignación',
    `📍 *Destino:* ${envio.ciudad_destino}${envio.departamento_destino ? `, ${envio.departamento_destino}` : ''}`,
    `🏠 *Dirección:* ${envio.direccion_destino}`,
    `💵 *Flete:* ${fleteTexto}`,
    envio.es_fragil ? '⚠️ *Empaque:* FRÁGIL — manipulado con protección especial' : '',
    trackUrl ? `\n🔎 *Rastrea tu guía aquí:* ${trackUrl}` : '',
    '',
    '¡Cualquier novedad escríbenos y con gusto te acompañamos!'
  ].filter(Boolean);

  return lineas.join('\n');
}

export function getNextEstadoEnvio(actual: EstadoEnvioNacional): EstadoEnvioNacional | null {
  if (actual === 'Por Empacar') return 'Despachado';
  if (actual === 'Despachado') return 'En Tránsito';
  if (actual === 'En Tránsito') return 'Entregado';
  return null;
}

export function loadEnviosLocal(): EnvioNacional[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ENVIOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEnviosLocal(envios: EnvioNacional[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ENVIOS_STORAGE_KEY, JSON.stringify(envios));
  } catch {
    // Ignorar error de cuota
  }
}

function mapRowToEnvio(row: any): EnvioNacional {
  return {
    id: row.id,
    origen_tipo: row.origen_tipo || 'manual',
    origen_id: row.origen_id || undefined,
    referencia_doc: row.referencia_doc || '',
    cliente_id: row.cliente_id || undefined,
    destinatario_nombre: row.destinatario_nombre || '',
    destinatario_telefono: row.destinatario_telefono || '',
    destinatario_nit_cc: row.destinatario_nit_cc || undefined,
    ciudad_destino: row.ciudad_destino || '',
    departamento_destino: row.departamento_destino || undefined,
    direccion_destino: row.direccion_destino || '',
    transportadora: row.transportadora || 'Interrapidísimo',
    numero_guia: row.numero_guia || '',
    url_rastreo: row.url_rastreo || undefined,
    estado: row.estado || 'Por Empacar',
    costo_flete: Number(row.costo_flete) || 0,
    quien_paga_flete: row.quien_paga_flete || 'Contraentrega',
    es_fragil: row.es_fragil !== undefined ? Boolean(row.es_fragil) : true,
    peso_kg: row.peso_kg !== null && row.peso_kg !== undefined ? Number(row.peso_kg) : undefined,
    dimensiones_cm: row.dimensiones_cm || undefined,
    contenido_resumen: row.contenido_resumen || 'Figuras impresas en 3D — Material delicado',
    notas: row.notas || undefined,
    fecha_despacho: row.fecha_despacho || undefined,
    fecha_entrega: row.fecha_entrega || undefined,
    creado_por: row.creado_por || undefined,
    created_at: row.created_at || undefined,
    updated_at: row.updated_at || undefined
  };
}

export async function fetchEnviosCloud(): Promise<EnvioNacional[] | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('envios_nacionales')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Error fetching envios_nacionales:', error.message);
      return null;
    }
    return (data || []).map(mapRowToEnvio);
  } catch (e) {
    console.warn('Exception in fetchEnviosCloud:', e);
    return null;
  }
}

export async function saveEnvioCloud(envio: EnvioNacional): Promise<{ success: boolean; error?: string; envio: EnvioNacional }> {
  const validId = ensureValidUuid(envio.id);
  const nowIso = new Date().toISOString();
  const normalized: EnvioNacional = {
    ...envio,
    id: validId,
    updated_at: nowIso,
    created_at: envio.created_at || nowIso
  };

  if (!isSupabaseConfigured || !supabase) {
    return { success: false, error: 'Supabase no configurado', envio: normalized };
  }

  try {
    const payload = {
      id: validId,
      origen_tipo: normalized.origen_tipo || 'manual',
      origen_id: normalized.origen_id || null,
      referencia_doc: normalized.referencia_doc || '',
      cliente_id: normalized.cliente_id && UUID_REGEX.test(normalized.cliente_id) ? normalized.cliente_id : null,
      destinatario_nombre: normalized.destinatario_nombre,
      destinatario_telefono: normalized.destinatario_telefono || '',
      destinatario_nit_cc: normalized.destinatario_nit_cc || null,
      ciudad_destino: normalized.ciudad_destino,
      departamento_destino: normalized.departamento_destino || null,
      direccion_destino: normalized.direccion_destino,
      transportadora: normalized.transportadora,
      numero_guia: normalized.numero_guia || '',
      url_rastreo: normalized.url_rastreo || null,
      estado: normalized.estado,
      costo_flete: Number(normalized.costo_flete) || 0,
      quien_paga_flete: normalized.quien_paga_flete,
      es_fragil: Boolean(normalized.es_fragil),
      peso_kg: normalized.peso_kg !== undefined && normalized.peso_kg !== null ? Number(normalized.peso_kg) : null,
      dimensiones_cm: normalized.dimensiones_cm || null,
      contenido_resumen: normalized.contenido_resumen || 'Figuras impresas en 3D — Material delicado',
      notas: normalized.notas || null,
      fecha_despacho: normalized.fecha_despacho || null,
      fecha_entrega: normalized.fecha_entrega || null,
      creado_por: normalized.creado_por || null,
      updated_at: nowIso
    };

    const { error } = await supabase.from('envios_nacionales').upsert(payload, { onConflict: 'id' });
    if (error) {
      console.warn('Error saving envio_nacional:', error.message);
      return { success: false, error: error.message, envio: normalized };
    }
    return { success: true, envio: normalized };
  } catch (e: any) {
    return { success: false, error: e?.message || 'Error guardando envío', envio: normalized };
  }
}

export async function deleteEnvioCloud(id: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || !UUID_REGEX.test(id)) return false;
  try {
    const { error } = await supabase.from('envios_nacionales').delete().eq('id', id);
    if (error) {
      console.warn('Error deleting envio_nacional:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
