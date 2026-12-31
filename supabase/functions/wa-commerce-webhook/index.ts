// @ts-nocheck
/// <reference path="../deno.d.ts" />
// ==============================================================================
// Supabase Edge Function: wa-commerce-webhook
// Estándar Multi-Tienda para Meta WhatsApp Cloud API (v21.0) + Cron Recordatorios
// Costo $0 en capas gratuitas de Supabase Edge Functions + Meta service window 24h
// ==============================================================================

const GRAPH_API_VERSION = 'v21.0';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function hmacSha256Hex(secret: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
  return Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEq(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sbFetch(path: string, init: RequestInit = {}) {
  const url = (Deno.env.get('SUPABASE_URL') || '').trim().replace(/\/$/, '');
  const key = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

async function sendMetaText(toPhone: string, body: string, buttons: Array<{ id: string; title: string }> = []) {
  const token = (Deno.env.get('META_ACCESS_TOKEN') || '').trim();
  const phoneNumberId = (Deno.env.get('META_PHONE_NUMBER_ID') || '').trim();
  if (!token || !phoneNumberId) {
    return { sent: false, reason: 'META_ACCESS_TOKEN o META_PHONE_NUMBER_ID no configurados' };
  }

  const cleanTo = toPhone.replace(/\D/g, '');
  let payload: Record<string, unknown>;
  if (buttons.length > 0 && buttons.length <= 3) {
    payload = {
      messaging_product: 'whatsapp',
      to: cleanTo,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: body },
        action: {
          buttons: buttons.map(b => ({
            type: 'reply',
            reply: { id: b.id, title: b.title.slice(0, 20) },
          })),
        },
      },
    };
  } else {
    payload = {
      messaging_product: 'whatsapp',
      to: cleanTo,
      type: 'text',
      text: { body },
    };
  }

  const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  return { sent: res.ok, status: res.status, data };
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);

  // 1. Verificación inicial del Webhook en Meta Developers (GET)
  if (req.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');
    const expected = (Deno.env.get('META_VERIFY_TOKEN') || '').trim();

    if (mode === 'subscribe' && expected && token === expected && challenge) {
      return new Response(challenge, { status: 200 });
    }
    return json({ error: 'Verificación inválida' }, 403);
  }

  if (req.method !== 'POST') {
    return json({ error: 'Método no permitido' }, 405);
  }

  const rawBody = await req.text();

  // 2. Acción interna para Cron de Recordatorio 1, Recordatorio 2 y Vencimiento
  const cronSecret = (Deno.env.get('WA_CRON_SECRET') || '').trim();
  const reqCronHeader = (req.headers.get('x-wa-cron-secret') || '').trim();
  if (reqCronHeader && cronSecret && timingSafeEq(reqCronHeader, cronSecret)) {
    const nowIso = new Date().toISOString();
    const dueRes = await sbFetch(
      `wa_followup_queue?status=eq.PENDING&scheduled_for=lte.${encodeURIComponent(nowIso)}&select=*&limit=50`
    );
    const dueItems = Array.isArray(dueRes.data) ? dueRes.data : [];
    const cfgRes = await sbFetch('wa_bot_config?id=eq.default&select=*&limit=1');
    const cfg = Array.isArray(cfgRes.data) ? cfgRes.data[0] : null;
    let processed = 0;

    for (const item of dueItems) {
      const reqRes = await sbFetch(`wa_requests?id=eq.${encodeURIComponent(item.request_id)}&select=*&limit=1`);
      const waReq = Array.isArray(reqRes.data) ? reqRes.data[0] : null;
      if (!waReq || ['PAGO_POR_VERIFICAR', 'APROBADA_POS', 'CANCELADA', 'VENCIDA'].includes(waReq.estado)) {
        await sbFetch(`wa_followup_queue?id=eq.${encodeURIComponent(item.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'SKIPPED', executed_at: nowIso }),
        });
        continue;
      }

      if (item.step_type === 'EXPIRY') {
        await sbFetch(`wa_requests?id=eq.${encodeURIComponent(waReq.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ estado: 'VENCIDA', updated_at: nowIso }),
        });
      } else {
        const tpl =
          item.step_type === 'REMINDER_1'
            ? cfg?.followup_config?.reminder_1_template || 'Hola {{nombre}}, ¿pudiste revisar {{codigo}}?'
            : cfg?.followup_config?.reminder_2_template || 'Hola {{nombre}}, último recordatorio para {{codigo}}.';
        const msgText = String(tpl)
          .replace(/\{\{\s*nombre\s*\}\}/gi, waReq.customer_name || 'cliente')
          .replace(/\{\{\s*codigo\s*\}\}/gi, waReq.code || '');

        await sendMetaText(waReq.phone, msgText);
        await sbFetch('wa_messages', {
          method: 'POST',
          body: JSON.stringify({
            conversation_id: item.conversation_id,
            direction: 'outbound',
            sender_type: 'bot',
            sender_name: cfg?.store_name || 'Tienda',
            message_type: 'text',
            body: msgText,
          }),
        });
      }

      await sbFetch(`wa_followup_queue?id=eq.${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'SENT', executed_at: nowIso }),
      });
      processed += 1;
    }

    return json({ ok: true, processed });
  }

  // 3. Validación opcional de firma HMAC de Meta (`X-Hub-Signature-256`)
  const appSecret = (Deno.env.get('META_APP_SECRET') || '').trim();
  if (appSecret) {
    const signature = (req.headers.get('x-hub-signature-256') || '').replace(/^sha256=/i, '').trim();
    const expectedSig = await hmacSha256Hex(appSecret, rawBody);
    if (!timingSafeEq(signature, expectedSig)) {
      return json({ error: 'Firma HMAC inválida' }, 401);
    }
  }

  let body: any = {};
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }

  const entries = Array.isArray(body?.entry) ? body.entry : [];
  let ingested = 0;

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value || {};
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const messages = Array.isArray(value.messages) ? value.messages : [];

      for (const m of messages) {
        const externalId = String(m.id || '');
        if (!externalId) continue;

        // Idempotencia por external_message_id
        const dup = await sbFetch(`wa_messages?external_message_id=eq.${encodeURIComponent(externalId)}&select=id&limit=1`);
        if (Array.isArray(dup.data) && dup.data.length > 0) continue;

        const phone = `+${String(m.from || '').replace(/\D/g, '')}`;
        const contactName = contacts.find((c: any) => String(c.wa_id || '') === String(m.from || ''))?.profile?.name || 'Cliente WhatsApp';
        const text =
          m?.text?.body ||
          m?.interactive?.button_reply?.title ||
          m?.interactive?.list_reply?.title ||
          (m?.type === 'image' ? 'Imagen / Comprobante adjunto' : 'Mensaje recibido');

        const convLookup = await sbFetch(`wa_conversations?phone=eq.${encodeURIComponent(phone)}&select=*&limit=1`);
        let conv = Array.isArray(convLookup.data) ? convLookup.data[0] : null;
        const nowIso = new Date().toISOString();

        if (!conv) {
          const createdConv = await sbFetch('wa_conversations', {
            method: 'POST',
            body: JSON.stringify({
              phone,
              customer_name: contactName,
              control_mode: 'BOT',
              current_step: 'MENU_PRINCIPAL',
              unread_count: 1,
              last_message_preview: String(text).slice(0, 120),
              last_message_at: nowIso,
            }),
          });
          conv = Array.isArray(createdConv.data) ? createdConv.data[0] : null;
        } else {
          await sbFetch(`wa_conversations?id=eq.${encodeURIComponent(conv.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({
              unread_count: Number(conv.unread_count || 0) + 1,
              last_message_preview: String(text).slice(0, 120),
              last_message_at: nowIso,
              updated_at: nowIso,
            }),
          });
        }

        if (!conv?.id) continue;

        await sbFetch('wa_messages', {
          method: 'POST',
          body: JSON.stringify({
            conversation_id: conv.id,
            direction: 'inbound',
            sender_type: 'client',
            sender_name: contactName,
            message_type: m.type === 'image' ? 'image' : m.interactive ? 'interactive' : 'text',
            body: String(text),
            external_message_id: externalId,
            metadata_json: {
              raw_type: m.type,
              button_id: m?.interactive?.button_reply?.id || m?.interactive?.list_reply?.id || null,
            },
          }),
        });

        // Respuesta inicial automática solo si el chat está en modo BOT
        if (conv.control_mode === 'BOT') {
          const cfgRes = await sbFetch('wa_bot_config?id=eq.default&select=*&limit=1');
          const cfg = Array.isArray(cfgRes.data) ? cfgRes.data[0] : null;
          if (cfg?.enabled) {
            const buttons: Array<{ id: string; title: string }> = [];
            if (cfg?.capabilities?.catalog_retail) buttons.push({ id: 'MENU_CATALOGO', title: 'Ver catálogo stock' });
            if (cfg?.capabilities?.custom_quote) buttons.push({ id: 'MENU_COT3D', title: 'Cotizar figura 3D' });
            buttons.push({ id: 'MENU_HUMANO', title: 'Hablar con asesor' });
            const welcome = cfg.welcome_message || '¡Hola! ¿Cómo te ayudamos hoy?';
            await sendMetaText(phone, welcome, buttons);
            await sbFetch('wa_messages', {
              method: 'POST',
              body: JSON.stringify({
                conversation_id: conv.id,
                direction: 'outbound',
                sender_type: 'bot',
                sender_name: cfg.store_name || 'Bot',
                message_type: 'interactive',
                body: welcome,
                metadata_json: { buttons },
              }),
            });
          }
        }

        ingested += 1;
      }
    }
  }

  return json({ ok: true, ingested });
});
