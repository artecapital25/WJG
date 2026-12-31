import { supabase, isSupabaseConfigured } from '../../../services/supabaseClient';
import type {
  WaBotConfig,
  WaCatalogItem,
  WaConversation,
  WaFollowupItem,
  WaMessage,
  WaPaymentMethod,
  WaRequest,
} from '../types/waCommerce.types';
import { DEFAULT_WA_BOT_CONFIG } from '../data/defaultConfig';
import { WaCommerceStorage } from './waCommerceStorage';

export interface WaCommerceBundle {
  config: WaBotConfig;
  paymentMethods: WaPaymentMethod[];
  conversations: WaConversation[];
  messages: WaMessage[];
  requests: WaRequest[];
  followups: WaFollowupItem[];
  cloudAvailable: boolean;
  cloudError?: string;
}

export interface WaPublicCatalogPayload {
  store: {
    store_slug: string;
    store_name: string;
    profile: WaBotConfig['profile'];
    welcome_message: string;
    business_hours: WaBotConfig['business_hours'];
    capabilities: WaBotConfig['capabilities'];
    delivery_config: WaBotConfig['delivery_config'];
    whatsapp_phone: string;
  };
  products: WaCatalogItem[];
  tarifario_categorias: any[];
  tarifas_tamanos: any[];
  payment_methods: WaPaymentMethod[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function makeWaUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isMissingTableError(error: any): boolean {
  const msg = String(error?.message || error?.details || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

export const WaCommerceSyncService = {
  isAvailable(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  async loadAll(): Promise<WaCommerceBundle> {
    const localBundle: WaCommerceBundle = {
      config: WaCommerceStorage.getConfig(),
      paymentMethods: WaCommerceStorage.getPaymentMethods(),
      conversations: WaCommerceStorage.getConversations(),
      messages: WaCommerceStorage.getMessages(),
      requests: WaCommerceStorage.getRequests(),
      followups: WaCommerceStorage.getFollowups(),
      cloudAvailable: false,
    };

    if (!this.isAvailable() || !supabase) {
      return localBundle;
    }

    try {
      const [cfgRes, payRes, convRes, msgRes, reqRes, folRes] = await Promise.all([
        supabase.from('wa_bot_config').select('*').eq('id', 'default').maybeSingle(),
        supabase.from('wa_payment_methods').select('*').order('orden', { ascending: true }),
        supabase.from('wa_conversations').select('*').order('last_message_at', { ascending: false }).limit(200),
        supabase.from('wa_messages').select('*').order('created_at', { ascending: true }).limit(1000),
        supabase.from('wa_requests').select('*').order('created_at', { ascending: false }).limit(300),
        supabase.from('wa_followup_queue').select('*').order('scheduled_for', { ascending: true }).limit(500),
      ]);

      const firstErr =
        cfgRes.error || payRes.error || convRes.error || msgRes.error || reqRes.error || folRes.error;

      if (firstErr) {
        if (isMissingTableError(firstErr)) {
          return {
            ...localBundle,
            cloudAvailable: false,
            cloudError: 'Tablas wa_* pendientes de migración en Supabase. Operando en caché local.',
          };
        }
        return {
          ...localBundle,
          cloudAvailable: false,
          cloudError: firstErr.message,
        };
      }

      const config: WaBotConfig = cfgRes.data
        ? {
            ...DEFAULT_WA_BOT_CONFIG,
            ...cfgRes.data,
            business_hours: { ...DEFAULT_WA_BOT_CONFIG.business_hours, ...(cfgRes.data.business_hours || {}) },
            capabilities: { ...DEFAULT_WA_BOT_CONFIG.capabilities, ...(cfgRes.data.capabilities || {}) },
            delivery_config: { ...DEFAULT_WA_BOT_CONFIG.delivery_config, ...(cfgRes.data.delivery_config || {}) },
            ai_config: { ...DEFAULT_WA_BOT_CONFIG.ai_config, ...(cfgRes.data.ai_config || {}) },
            followup_config: { ...DEFAULT_WA_BOT_CONFIG.followup_config, ...(cfgRes.data.followup_config || {}) },
            handoff_config: { ...DEFAULT_WA_BOT_CONFIG.handoff_config, ...(cfgRes.data.handoff_config || {}) },
            meta_config: { ...DEFAULT_WA_BOT_CONFIG.meta_config, ...(cfgRes.data.meta_config || {}) },
          }
        : localBundle.config;

      const paymentMethods: WaPaymentMethod[] =
        Array.isArray(payRes.data) && payRes.data.length > 0 ? payRes.data : localBundle.paymentMethods;
      const conversations: WaConversation[] = Array.isArray(convRes.data) ? convRes.data : [];
      const messages: WaMessage[] = Array.isArray(msgRes.data) ? msgRes.data : [];
      const requests: WaRequest[] = Array.isArray(reqRes.data) ? reqRes.data : [];
      const followups: WaFollowupItem[] = Array.isArray(folRes.data) ? folRes.data : [];

      WaCommerceStorage.saveConfig(config);
      WaCommerceStorage.savePaymentMethods(paymentMethods);
      WaCommerceStorage.saveConversations(conversations);
      WaCommerceStorage.saveMessages(messages);
      WaCommerceStorage.saveRequests(requests);
      WaCommerceStorage.saveFollowups(followups);

      return {
        config,
        paymentMethods,
        conversations,
        messages,
        requests,
        followups,
        cloudAvailable: true,
      };
    } catch (err: any) {
      return {
        ...localBundle,
        cloudAvailable: false,
        cloudError: err?.message || 'Error conectando con Supabase',
      };
    }
  },

  async saveConfig(config: WaBotConfig): Promise<{ ok: boolean; error?: string }> {
    const updated: WaBotConfig = { ...config, id: 'default', updated_at: new Date().toISOString() };
    WaCommerceStorage.saveConfig(updated);
    if (!this.isAvailable() || !supabase) return { ok: true };
    const { error } = await supabase.from('wa_bot_config').upsert(updated, { onConflict: 'id' });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async savePaymentMethod(method: WaPaymentMethod): Promise<{ ok: boolean; error?: string }> {
    const id = UUID_RE.test(method.id) ? method.id : makeWaUuid();
    const record: WaPaymentMethod = { ...method, id, updated_at: new Date().toISOString() };
    const list = WaCommerceStorage.getPaymentMethods();
    const idx = list.findIndex(p => p.id === method.id || p.id === id);
    const next = idx >= 0 ? list.map((p, i) => (i === idx ? record : p)) : [...list, record];
    WaCommerceStorage.savePaymentMethods(next);

    if (!this.isAvailable() || !supabase) return { ok: true };
    const { error } = await supabase.from('wa_payment_methods').upsert(record, { onConflict: 'id' });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async deletePaymentMethod(id: string): Promise<{ ok: boolean; error?: string }> {
    WaCommerceStorage.savePaymentMethods(
      WaCommerceStorage.getPaymentMethods().filter(p => p.id !== id)
    );
    if (!this.isAvailable() || !supabase || !UUID_RE.test(id)) return { ok: true };
    const { error } = await supabase.from('wa_payment_methods').delete().eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async saveConversation(conv: WaConversation): Promise<{ ok: boolean; error?: string }> {
    const record: WaConversation = { ...conv, updated_at: new Date().toISOString() };
    const list = WaCommerceStorage.getConversations();
    const idx = list.findIndex(c => c.id === conv.id || c.phone === conv.phone);
    const next =
      idx >= 0 ? list.map((c, i) => (i === idx ? record : c)) : [record, ...list];
    WaCommerceStorage.saveConversations(next);

    if (!this.isAvailable() || !supabase) return { ok: true };
    const { error } = await supabase.from('wa_conversations').upsert(record, { onConflict: 'id' });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async deleteConversation(id: string): Promise<{ ok: boolean; error?: string }> {
    WaCommerceStorage.deleteConversation(id);
    if (!this.isAvailable() || !supabase || !UUID_RE.test(id)) return { ok: true };
    const { error } = await supabase.from('wa_conversations').delete().eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async saveMessage(msg: WaMessage): Promise<{ ok: boolean; error?: string }> {
    const list = WaCommerceStorage.getMessages();
    if (!list.some(m => m.id === msg.id)) {
      WaCommerceStorage.saveMessages([...list, msg]);
    }
    if (!this.isAvailable() || !supabase) return { ok: true };
    const { error } = await supabase.from('wa_messages').upsert(msg, { onConflict: 'id' });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async saveRequest(req: WaRequest): Promise<{ ok: boolean; error?: string }> {
    const record: WaRequest = { ...req, updated_at: new Date().toISOString() };
    const list = WaCommerceStorage.getRequests();
    const idx = list.findIndex(r => r.id === req.id);
    const next = idx >= 0 ? list.map((r, i) => (i === idx ? record : r)) : [record, ...list];
    WaCommerceStorage.saveRequests(next);

    if (!this.isAvailable() || !supabase) return { ok: true };
    const { error } = await supabase.from('wa_requests').upsert(record, { onConflict: 'id' });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async deleteRequest(id: string): Promise<{ ok: boolean; error?: string }> {
    WaCommerceStorage.deleteRequest(id);
    if (!this.isAvailable() || !supabase || !UUID_RE.test(id)) return { ok: true };
    const { error } = await supabase.from('wa_requests').delete().eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async saveFollowups(items: WaFollowupItem[]): Promise<{ ok: boolean; error?: string }> {
    const existing = WaCommerceStorage.getFollowups();
    const map = new Map(existing.map(f => [f.id, f]));
    items.forEach(item => map.set(item.id, item));
    WaCommerceStorage.saveFollowups(Array.from(map.values()));

    if (!this.isAvailable() || !supabase || items.length === 0) return { ok: true };
    const { error } = await supabase.from('wa_followup_queue').upsert(items, { onConflict: 'id' });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async uploadReceiptImage(file: File, requestCode: string): Promise<{ url: string; storedInCloud: boolean }> {
    const safeCode = requestCode.replace(/[^a-zA-Z0-9_-]/g, '_');
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const filePath = `comprobantes/${safeCode}_${Date.now()}.${ext || 'jpg'}`;

    if (this.isAvailable() && supabase) {
      const { error } = await supabase.storage
        .from('wa-comprobantes')
        .upload(filePath, file, { upsert: true, contentType: file.type || 'image/jpeg' });
      if (!error) {
        const { data: signed } = await supabase.storage
          .from('wa-comprobantes')
          .createSignedUrl(filePath, 60 * 60 * 24 * 30);
        if (signed?.signedUrl) {
          return { url: signed.signedUrl, storedInCloud: true };
        }
        return { url: filePath, storedInCloud: true };
      }
    }

    // Fallback seguro a Data URL local (sin perder el comprobante)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
      reader.readAsDataURL(file);
    });
    return { url: dataUrl, storedInCloud: false };
  },

  async fetchPublicCatalog(): Promise<WaPublicCatalogPayload | null> {
    if (!this.isAvailable() || !supabase) return null;
    try {
      const { data, error } = await supabase.rpc('rpc_wa_get_public_catalog');
      if (error || !data) return null;
      return data as WaPublicCatalogPayload;
    } catch {
      return null;
    }
  },

  async submitPublicRequest(payload: Record<string, unknown>): Promise<{ ok: boolean; code?: string; error?: string }> {
    if (this.isAvailable() && supabase) {
      try {
        const { data, error } = await supabase.rpc('rpc_wa_submit_public_request', {
          p_payload: payload,
        });
        if (!error && data?.ok) {
          return { ok: true, code: data.code };
        }
        if (error) {
          return { ok: false, error: error.message };
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Error enviando solicitud' };
      }
    }
    return { ok: false, error: 'Sin conexión a Supabase' };
  },

  subscribeRealtime(onChange: (table: string) => void): () => void {
    if (!this.isAvailable() || !supabase) return () => {};
    const channelName = 'wjg-wa-commerce-live';
    const existing = supabase.getChannels().find(c => c.topic === `realtime:${channelName}`);
    if (existing) {
      void supabase.removeChannel(existing);
    }

    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wa_conversations' }, () =>
        onChange('wa_conversations')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wa_messages' }, () =>
        onChange('wa_messages')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wa_requests' }, () =>
        onChange('wa_requests')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wa_followup_queue' }, () =>
        onChange('wa_followup_queue')
      )
      .subscribe();

    return () => {
      if (supabase) {
        void supabase.removeChannel(channel);
      }
    };
  },
};
