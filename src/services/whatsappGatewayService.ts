/**
 * ==============================================================================
 * SERVICIO DE CONEXIÓN WHATSAPP GATEWAY (OPCIÓN A - SESIÓN QR WEB)
 * WJGEEKS 3D PRO v3.1
 * Línea Oficial: +57 320 2796115
 * ==============================================================================
 * Conecta con un Gateway REST de WhatsApp (Evolution API, Baileys, UltraMsg o
 * el servidor local scripts/whatsapp_gateway_server.cjs).
 * Permite enviar mensajes de forma 100% automática en segundo plano sin perder
 * la app móvil de WhatsApp en el celular de la empresa.
 * ==============================================================================
 */

import { formatWhatsAppPhone } from './whatsappService';
import { CanalGrupoWhatsApp, ConfiguracionTaller, GrupoWhatsAppConfig, MapaGruposWhatsApp } from '../types';
import { supabase, isSupabaseConfigured } from './supabaseClient';

export interface WhatsAppGatewayConfig {
  provider: 'qr_gateway' | 'meta_cloud_api';
  gatewayUrl: string;
  apiKey?: string;
  instanceName?: string;
  autoSendEnabled: boolean;
  officialPhone: string;
  metaCloudToken?: string;
  metaPhoneNumberId?: string;
  internalGroupJid?: string;
  internalGroupName?: string;
  gruposConfig?: MapaGruposWhatsApp;
}

const STORAGE_KEY_WA_GATEWAY = 'wjg_whatsapp_gateway_config';

const DEFAULT_CONFIG: WhatsAppGatewayConfig = {
  provider: 'qr_gateway',
  gatewayUrl: (import.meta as any).env?.VITE_WHATSAPP_GATEWAY_URL || 'https://wjg.onrender.com',
  apiKey: '',
  instanceName: 'wjgeeks3d',
  autoSendEnabled: true,
  officialPhone: '+57 320 2796115',
  metaCloudToken: '',
  metaPhoneNumberId: ''
};

export interface GatewayStatusResponse {
  connected: boolean;
  status: 'connected' | 'connecting' | 'disconnected' | 'qr_ready' | 'error';
  phone?: string;
  qrCode?: string; // Base64 image o raw string
  pairingCode?: string;
  storageMode?: 'supabase_persistent' | 'local_ephemeral';
  uptimeSec?: number;
  message?: string;
}

function getStorage(): Storage | null {
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) return (globalThis as any).localStorage;
  return null;
}

export const WhatsAppGatewayService = {
  /**
   * Obtiene la configuración actual del Gateway
   */
  getConfig(): WhatsAppGatewayConfig {
    const storage = getStorage();
    if (!storage) return DEFAULT_CONFIG;
    try {
      const stored = storage.getItem(STORAGE_KEY_WA_GATEWAY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Si el usuario tenía localhost o vacío o en HTTPS tenía HTTP plano, usar la nube oficial de Render
        const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
        if (!parsed.gatewayUrl || (isHttps && parsed.gatewayUrl.startsWith('http://'))) {
          parsed.gatewayUrl = 'https://wjg.onrender.com';
        }
        return { ...DEFAULT_CONFIG, ...parsed };
      }
    } catch (_) {}
    return DEFAULT_CONFIG;
  },

  /**
   * Guarda cambios en la configuración del Gateway
   */
  saveConfig(newConfig: Partial<WhatsAppGatewayConfig>): WhatsAppGatewayConfig {
    const updated = { ...this.getConfig(), ...newConfig };
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY_WA_GATEWAY, JSON.stringify(updated));
      } catch (_) {}
    }
    return updated;
  },

  /**
   * Sincroniza la configuración compartida de Supabase (`configuracion_taller`) hacia el almacenamiento local del Gateway.
   */
  syncFromTallerConfig(cfg?: ConfiguracionTaller | null): WhatsAppGatewayConfig {
    const current = this.getConfig();
    if (!cfg) return current;

    const mergedGrupos: MapaGruposWhatsApp = {
      ...(current.gruposConfig || {}),
      ...(cfg.whatsapp_grupos_config || {})
    };
    if (!mergedGrupos.general && cfg.whatsapp_internal_group_jid) {
      mergedGrupos.general = {
        jid: cfg.whatsapp_internal_group_jid,
        nombre: cfg.whatsapp_internal_group_name || 'Grupo General WJGEEKS'
      };
    }

    const patch: Partial<WhatsAppGatewayConfig> = {
      ...(cfg.whatsapp_gateway_url ? { gatewayUrl: cfg.whatsapp_gateway_url } : {}),
      ...(cfg.whatsapp_auto_send !== undefined ? { autoSendEnabled: cfg.whatsapp_auto_send } : {}),
      ...(cfg.whatsapp_internal_group_jid
        ? {
            internalGroupJid: cfg.whatsapp_internal_group_jid,
            internalGroupName: cfg.whatsapp_internal_group_name || current.internalGroupName
          }
        : {}),
      ...(Object.keys(mergedGrupos).length > 0 ? { gruposConfig: mergedGrupos } : {})
    };

    return this.saveConfig(patch);
  },

  /**
   * Resuelve el grupo de WhatsApp configurado para un canal específico.
   * Los canales internos base hacen fallback al grupo general; los de difusión a clientes nunca redirigen al grupo interno.
   */
  resolveGroup(canal: CanalGrupoWhatsApp = 'general', tallerConfig?: ConfiguracionTaller | null): GrupoWhatsAppConfig | null {
    const localCfg = this.getConfig();
    const gruposNube = tallerConfig?.whatsapp_grupos_config || {};
    const gruposLocal = localCfg.gruposConfig || {};

    const matchCanal = gruposNube[canal] || gruposLocal[canal];
    if (matchCanal?.jid) return matchCanal;

    if (matchCanal?.audiencia === 'clientes') return null;

    const isBaseCanal = ['general', 'tareas', 'insumos', 'cotizaciones', 'taller'].includes(canal);
    if (!isBaseCanal && matchCanal?.audiencia !== 'equipo') {
      return null;
    }

    const matchGeneral = gruposNube.general || gruposLocal.general;
    if (matchGeneral?.jid) return matchGeneral;

    const fallbackJid = tallerConfig?.whatsapp_internal_group_jid || localCfg.internalGroupJid;
    if (fallbackJid) {
      return {
        jid: fallbackJid,
        nombre: tallerConfig?.whatsapp_internal_group_name || localCfg.internalGroupName || 'Grupo WJGEEKS'
      };
    }

    return null;
  },

  /**
   * Obtiene la lista ordenada de URLs candidatas para contactar el Gateway
   * garantizando soporte para Vite proxy (/api/wa), localhost y acceso desde red local.
   */
  getGatewayCandidates(): string[] {
    const config = this.getConfig();
    const primary = (config.gatewayUrl || '').trim().replace(/\/+$/, '');
    const list: string[] = [];

    const isBrowser = typeof window !== 'undefined';
    const isHttps = isBrowser && window.location?.protocol === 'https:';

    // 1. URL Primaria explícita configurada (o Cloud de Render por defecto)
    if (primary) {
      if (isHttps) {
        if (primary.startsWith('https://') || primary.startsWith('/')) {
          list.push(primary);
        }
      } else {
        list.push(primary);
      }
    }

    // 2. Nube 24/7 oficial en Render (Siempre disponible)
    if (!list.includes('https://wjg.onrender.com')) {
      list.push('https://wjg.onrender.com');
    }

    // 2. Fallbacks de red local y desarrollo (SOLO en HTTP local, nunca en HTTPS público)
    if (isBrowser) {
      if (!isHttps) {
        // Proxy local Vite para resolver CORS y bloqueos de red privada
        if (!list.includes('/api/wa')) {
          list.push('/api/wa');
        }
        // Si navegamos desde otro dispositivo en la misma red Wi-Fi
        if (window.location?.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
          const lanUrl = `http://${window.location.hostname}:3001`;
          if (!list.includes(lanUrl)) {
            list.push(lanUrl);
          }
        }
        if (!list.includes('http://localhost:3001')) {
          list.push('http://localhost:3001');
        }
        if (!list.includes('http://127.0.0.1:3001')) {
          list.push('http://127.0.0.1:3001');
        }
      }
    } else {
      if (!list.includes('http://localhost:3001')) {
        list.push('http://localhost:3001');
      }
    }

    return list;
  },

  /**
   * Reenvía la petición a través de la Edge Function `whatsapp-proxy` autenticada con JWT
   * para evitar exponer `WA_GATEWAY_SECRET` en el navegador.
   */
  async invokeViaSupabaseProxy(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<Response | null> {
    if (!isSupabaseConfigured || !supabase) return null;

    const config = this.getConfig();
    const gwUrl = (config.gatewayUrl || '').trim();
    const isLocalExplicit = gwUrl.startsWith('http://localhost') || gwUrl.startsWith('http://127.0.0.1') || gwUrl.startsWith('/api/wa');
    if (isLocalExplicit) return null;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) return null;

      const action = endpoint.replace(/^\/+/, '');
      let payload: unknown = undefined;
      if (typeof options.body === 'string' && options.body.trim()) {
        try {
          payload = JSON.parse(options.body);
        } catch {
          payload = undefined;
        }
      }

      const { data, error } = await supabase.functions.invoke('whatsapp-proxy', {
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        body: { action, payload }
      });

      if (error) {
        return new Response(JSON.stringify({ success: false, error: error.message || 'Error en proxy WhatsApp' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      const statusCode = data && data.success === false && /no está vinculado|no está conectado/i.test(String(data.error || ''))
        ? 503
        : 200;

      return new Response(JSON.stringify(data || {}), {
        status: statusCode,
        headers: { 'Content-Type': 'application/json' }
      });
    } catch {
      return null;
    }
  },

  /**
   * Ejecuta una petición HTTP al Gateway intentando proxy autenticado y URLs candidatas
   */
  async requestGateway(
    endpoint: string,
    options: RequestInit = {},
    timeoutMs: number = 4000
  ): Promise<Response> {
    const proxyRes = await this.invokeViaSupabaseProxy(endpoint, options);
    if (proxyRes) {
      return proxyRes;
    }

    const config = this.getConfig();
    const candidates = this.getGatewayCandidates();
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

    const isBrowser = typeof window !== 'undefined';
    const isHttps = isBrowser && window.location?.protocol === 'https:';

    if (candidates.length === 0) {
      if (isHttps) {
        throw new Error('MixedContentPrevented: En Vercel (HTTPS) se requiere configurar una URL con túnel seguro https:// (Cloudflare o Pinggy).');
      }
      throw new Error('Gateway de WhatsApp no configurado o no disponible en red local.');
    }

    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> || {})
    };
    if (config.apiKey) {
      headers['apikey'] = config.apiKey;
      headers['Authorization'] = `Bearer ${config.apiKey}`;
    }

    let lastError: any = null;
    for (const base of candidates) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const url = `${base}${path}`;

        const res = await fetch(url, {
          ...options,
          headers,
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok || res.status === 503 || res.status < 500) {
          return res;
        }
      } catch (err: any) {
        lastError = err;
      }
    }

    throw lastError || new Error('Gateway de WhatsApp no responde en ninguna dirección configurada.');
  },

  /**
   * Consulta el estado de conexión del Gateway y si el QR está disponible
   */
  async checkStatus(): Promise<GatewayStatusResponse> {
    const config = this.getConfig();

    // Modo Meta Cloud API
    if (config.provider === 'meta_cloud_api') {
      if (!config.metaCloudToken || !config.metaPhoneNumberId) {
        return {
          connected: false,
          status: 'disconnected',
          message: 'Falta configurar Meta Cloud Token y Phone Number ID.'
        };
      }

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`https://graph.facebook.com/v21.0/${config.metaPhoneNumberId}?fields=display_phone_number,verified_name`, {
          headers: { 'Authorization': `Bearer ${config.metaCloudToken}` },
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          return {
            connected: true,
            status: 'connected',
            phone: data.display_phone_number || config.officialPhone,
            message: `Meta Cloud API Conectada (${data.verified_name || 'WJGEEKS 3D'})`
          };
        } else {
          return {
            connected: false,
            status: 'error',
            message: `Error Meta API: ${res.statusText}`
          };
        }
      } catch (err: any) {
        return {
          connected: false,
          status: 'error',
          message: `Fallo de conexión con Meta Cloud: ${err.message}`
        };
      }
    }

    // Modo QR Gateway (Opción A)
    const isBrowser = typeof window !== 'undefined';
    const isHttps = isBrowser && window.location?.protocol === 'https:';
    const candidates = this.getGatewayCandidates();

    if (isHttps && candidates.length === 0) {
      return {
        connected: false,
        status: 'disconnected',
        message: 'Vercel opera bajo HTTPS. Configura tu túnel gratuito (Cloudflare o Pinggy) en Ajustes para despacho automático, o usa el envío asistido.'
      };
    }

    try {
      const res = await this.requestGateway('/status', { method: 'GET' }, 3500);
      if (res.ok) {
        const data = await res.json();
        const isConnected = Boolean(data.connected || data.status === 'connected' || data.state === 'open');
        return {
          connected: isConnected,
          status: isConnected ? 'connected' : (data.qr ? 'qr_ready' : (data.status || 'disconnected')),
          phone: data.phone || data.number || config.officialPhone,
          qrCode: data.qr || data.qrcode || null,
          pairingCode: data.pairingCode || null,
          storageMode: data.storageMode,
          uptimeSec: typeof data.uptimeSec === 'number' ? data.uptimeSec : undefined,
          message: isConnected 
            ? `Conectado exitosamente con ${data.phone || config.officialPhone}` 
            : (data.qr ? 'Código QR listo para escanear' : (data.message || 'Esperando vinculación...'))
        };
      }
    } catch (_) {
      // Fallback
    }

    return {
      connected: false,
      status: 'disconnected',
      message: isHttps 
        ? 'Túnel seguro desconectado. Verifica que tu túnel Cloudflare o Pinggy esté activo en el celular o PC.'
        : 'Gateway local/nube no responde. Si usas el servidor local, ejecútalo con npm run wa:gateway.'
    };
  },

  /**
   * Obtiene el código QR actual para escanear desde WhatsApp > Dispositivos vinculados
   */
  async getQrCode(): Promise<{ success: boolean; qr?: string; message?: string }> {
    try {
      const res = await this.requestGateway('/qr', { method: 'GET' }, 3500);
      if (res.ok) {
        const data = await res.json();
        return {
          success: true,
          qr: data.qr || data.qrcode || data.base64 || null,
          message: 'Código QR generado correctamente.'
        };
      }
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'No fue posible obtener el código QR del servidor gateway.'
      };
    }

    return { success: false, message: 'Servidor gateway no disponible.' };
  },

  /**
   * Solicita el reseteo limpio de la sesión y purga de credenciales corruptas
   */
  async resetSession(): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.requestGateway('/reset', { method: 'POST' }, 5000);
      if (res.ok) {
        return await res.json();
      }
    } catch (e: any) {
      return { success: false, message: e.message || 'Error de conexión al resetear sesión' };
    }
    return { success: false, message: 'No se pudo contactar el servidor para resetear la sesión.' };
  },

  /**
   * Solicita código de vinculación de 8 dígitos para vincular sin cámara
   */
  async requestPairingCode(phone: string): Promise<{ success: boolean; code?: string; message?: string }> {
    try {
      const res = await this.requestGateway('/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      }, 7000);
      if (res.ok) {
        return await res.json();
      }
    } catch (e: any) {
      return { success: false, message: e.message || 'Error al solicitar código de vinculación' };
    }
    return { success: false, message: 'Servidor no respondió a la solicitud de código de vinculación.' };
  },

  /**
   * Envía un mensaje de texto de forma 100% automática en segundo plano
   */
  async sendTextMessage(
    destinatarioTelefono: string,
    mensaje: string
  ): Promise<{ success: boolean; id?: string; error?: string; fallbackUrl?: string }> {
    const config = this.getConfig();
    const esGrupo = String(destinatarioTelefono || '').includes('@g.us');
    const cleanPhone = esGrupo ? String(destinatarioTelefono).trim() : formatWhatsAppPhone(destinatarioTelefono);
    const fallbackUrl = esGrupo
      ? `https://wa.me/?text=${encodeURIComponent(mensaje)}`
      : `https://wa.me/${cleanPhone}?text=${encodeURIComponent(mensaje)}`;

    if (!config.autoSendEnabled) {
      return { success: false, fallbackUrl, error: 'Envío automático deshabilitado en ajustes.' };
    }

    // Soporte para Meta Cloud API (si el usuario decide migrar en el futuro)
    if (config.provider === 'meta_cloud_api') {
      if (!config.metaCloudToken || !config.metaPhoneNumberId) {
        return { success: false, fallbackUrl, error: 'Falta configurar Meta Cloud Token y Phone ID.' };
      }
      if (esGrupo) {
        return { success: false, fallbackUrl, error: 'Meta Cloud API no soporta grupos @g.us directamente.' };
      }

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        const res = await fetch(`https://graph.facebook.com/v21.0/${config.metaPhoneNumberId}/messages`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${config.metaCloudToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: cleanPhone,
            type: 'text',
            text: { preview_url: false, body: mensaje }
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const msgId = data.messages?.[0]?.id || `meta-${Date.now()}`;
          return { success: true, id: msgId };
        } else {
          const errData = await res.json().catch(() => null);
          const errMsg = errData?.error?.message || `Error HTTP ${res.status}`;
          return { success: false, error: errMsg, fallbackUrl };
        }
      } catch (err: any) {
        return { success: false, error: err.message, fallbackUrl };
      }
    }

    // Modo QR Gateway (Opción A - Celular físico activo)
    try {
      const payload = {
        number: cleanPhone,
        phone: cleanPhone,
        to: cleanPhone,
        message: mensaje,
        text: mensaje
      };

      const res = await this.requestGateway('/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, 7000);

      if (res.ok) {
        const json = await res.json();
        return {
          success: true,
          id: json.id || json.messageId || `msg-${Date.now()}`
        };
      } else {
        const errText = await res.text();
        return {
          success: false,
          error: `Error HTTP ${res.status}: ${errText}`,
          fallbackUrl
        };
      }
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Fallo de red al contactar Gateway',
        fallbackUrl
      };
    }
  },

  /**
   * Lista los grupos de WhatsApp disponibles en la sesión conectada del Gateway
   */
  async listGroups(): Promise<{ success: boolean; groups: { id: string; subject: string; size: number }[]; error?: string }> {
    try {
      const res = await this.requestGateway('/groups', { method: 'GET' }, 8000);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        return { success: true, groups: Array.isArray(data.groups) ? data.groups : [] };
      }
      return { success: false, groups: [], error: data?.error || `HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, groups: [], error: err?.message || 'Error consultando grupos' };
    }
  },

  /**
   * Envía un documento (ej. PDF base64) por el Gateway a un número o grupo (@g.us)
   */
  async sendDocument(
    destinatario: string,
    params: { base64: string; fileName: string; caption?: string; mimetype?: string }
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    const esGrupo = String(destinatario || '').includes('@g.us');
    const cleanDest = esGrupo ? String(destinatario).trim() : formatWhatsAppPhone(destinatario);

    try {
      const res = await this.requestGateway(
        '/send-document',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: cleanDest,
            number: cleanDest,
            base64: params.base64,
            fileName: params.fileName,
            mimetype: params.mimetype || 'application/pdf',
            caption: params.caption || ''
          })
        },
        15000
      );

      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        return { success: true, id: json.id || `doc-${Date.now()}` };
      }
      return { success: false, error: json?.error || `Error HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Fallo enviando documento' };
    }
  },

  /**
   * Envía una imagen (base64 o data URL) por el Gateway a un número o grupo (@g.us).
   * Degrada con `unsupported: true` si la instancia remota aún no tiene /send-image desplegado (HTTP 404).
   */
  async sendImage(
    destinatario: string,
    params: { imageBase64: string; caption?: string; mimetype?: string }
  ): Promise<{ success: boolean; id?: string; unsupported?: boolean; error?: string }> {
    const esGrupo = String(destinatario || '').includes('@g.us');
    const cleanDest = esGrupo ? String(destinatario).trim() : formatWhatsAppPhone(destinatario);

    let inferredMime = params.mimetype || 'image/jpeg';
    if (!params.mimetype && params.imageBase64.startsWith('data:image/')) {
      const match = params.imageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
      if (match?.[1]) inferredMime = match[1];
    }

    try {
      const res = await this.requestGateway(
        '/send-image',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: cleanDest,
            number: cleanDest,
            imageBase64: params.imageBase64,
            mimetype: inferredMime,
            caption: params.caption || ''
          })
        },
        15000
      );

      if (res.status === 404 || res.status === 405 || res.status === 501) {
        return {
          success: false,
          unsupported: true,
          error: 'El servidor WhatsApp aún no tiene el endpoint /send-image desplegado.'
        };
      }

      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        return { success: true, id: json.id || `img-${Date.now()}` };
      }
      return { success: false, error: json?.error || `Error HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Fallo enviando imagen' };
    }
  }
};
