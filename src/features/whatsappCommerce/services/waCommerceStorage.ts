import type {
  WaBotConfig,
  WaConversation,
  WaFollowupItem,
  WaMessage,
  WaPaymentMethod,
  WaRequest,
} from '../types/waCommerce.types';
import {
  DEFAULT_WA_BOT_CONFIG,
  DEFAULT_WA_PAYMENT_METHODS,
} from '../data/defaultConfig';

const KEYS = {
  CONFIG: 'wjg_wa_bot_config',
  PAYMENTS: 'wjg_wa_payment_methods',
  CONVERSATIONS: 'wjg_wa_conversations',
  MESSAGES: 'wjg_wa_messages',
  REQUESTS: 'wjg_wa_requests',
  FOLLOWUPS: 'wjg_wa_followup_queue',
  GEMINI_KEY_LOCAL: 'wjg_wa_gemini_api_key_local',
};

function getStorage(): Storage | null {
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  if (typeof globalThis !== 'undefined' && (globalThis as { localStorage?: Storage }).localStorage) {
    return (globalThis as { localStorage: Storage }).localStorage;
  }
  return null;
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Fallback silencioso si la cuota localStorage se llena
  }
}

export const WaCommerceStorage = {
  getConfig(): WaBotConfig {
    const stored = readJson<Partial<WaBotConfig> | null>(KEYS.CONFIG, null);
    if (!stored) return { ...DEFAULT_WA_BOT_CONFIG };
    return {
      ...DEFAULT_WA_BOT_CONFIG,
      ...stored,
      business_hours: { ...DEFAULT_WA_BOT_CONFIG.business_hours, ...(stored.business_hours || {}) },
      capabilities: { ...DEFAULT_WA_BOT_CONFIG.capabilities, ...(stored.capabilities || {}) },
      delivery_config: { ...DEFAULT_WA_BOT_CONFIG.delivery_config, ...(stored.delivery_config || {}) },
      ai_config: { ...DEFAULT_WA_BOT_CONFIG.ai_config, ...(stored.ai_config || {}) },
      followup_config: { ...DEFAULT_WA_BOT_CONFIG.followup_config, ...(stored.followup_config || {}) },
      handoff_config: { ...DEFAULT_WA_BOT_CONFIG.handoff_config, ...(stored.handoff_config || {}) },
      meta_config: { ...DEFAULT_WA_BOT_CONFIG.meta_config, ...(stored.meta_config || {}) },
    };
  },

  saveConfig(cfg: WaBotConfig): void {
    writeJson(KEYS.CONFIG, cfg);
  },

  getLocalGeminiApiKey(): string {
    const storage = getStorage();
    if (!storage) return '';
    try {
      return storage.getItem(KEYS.GEMINI_KEY_LOCAL) || '';
    } catch {
      return '';
    }
  },

  saveLocalGeminiApiKey(apiKey: string): void {
    const storage = getStorage();
    if (!storage) return;
    try {
      if (apiKey.trim()) {
        storage.setItem(KEYS.GEMINI_KEY_LOCAL, apiKey.trim());
      } else {
        storage.removeItem(KEYS.GEMINI_KEY_LOCAL);
      }
    } catch {
      // Ignorar errores de almacenamiento
    }
  },

  getPaymentMethods(): WaPaymentMethod[] {
    return readJson<WaPaymentMethod[]>(KEYS.PAYMENTS, DEFAULT_WA_PAYMENT_METHODS);
  },

  savePaymentMethods(items: WaPaymentMethod[]): void {
    writeJson(KEYS.PAYMENTS, items);
  },

  getConversations(): WaConversation[] {
    return readJson<WaConversation[]>(KEYS.CONVERSATIONS, []);
  },

  saveConversations(items: WaConversation[]): void {
    writeJson(KEYS.CONVERSATIONS, items);
  },

  deleteConversation(id: string): void {
    const nextConvs = this.getConversations().filter(c => c.id !== id);
    const nextMsgs = this.getMessages().filter(m => m.conversation_id !== id);
    const nextFollowups = this.getFollowups().filter(f => f.conversation_id !== id);
    this.saveConversations(nextConvs);
    this.saveMessages(nextMsgs);
    this.saveFollowups(nextFollowups);
  },

  getMessages(): WaMessage[] {
    return readJson<WaMessage[]>(KEYS.MESSAGES, []);
  },

  saveMessages(items: WaMessage[]): void {
    writeJson(KEYS.MESSAGES, items);
  },

  getRequests(): WaRequest[] {
    return readJson<WaRequest[]>(KEYS.REQUESTS, []);
  },

  saveRequests(items: WaRequest[]): void {
    writeJson(KEYS.REQUESTS, items);
  },

  deleteRequest(id: string): void {
    this.saveRequests(this.getRequests().filter(r => r.id !== id));
    this.saveFollowups(this.getFollowups().filter(f => f.request_id !== id));
  },

  getFollowups(): WaFollowupItem[] {
    return readJson<WaFollowupItem[]>(KEYS.FOLLOWUPS, []);
  },

  saveFollowups(items: WaFollowupItem[]): void {
    writeJson(KEYS.FOLLOWUPS, items);
  },

  clearAllLocal(): void {
    const storage = getStorage();
    if (!storage) return;
    Object.values(KEYS).forEach(k => {
      try {
        storage.removeItem(k);
      } catch {
        // Ignorar
      }
    });
  },
};
