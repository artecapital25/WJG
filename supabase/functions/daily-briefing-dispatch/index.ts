// @ts-nocheck
/// <reference path="../deno.d.ts" />
// ==============================================================================
// Supabase Edge Function: daily-briefing-dispatch
// Briefing diario automatizado (07:00 AM Colombia / 12:00 UTC) + disparo manual:
// - Evalúa en vivo cotizaciones, POS (incluyendo entregas parciales y fiados) y OTs
// - Identifica procesos estancados (> 3 días calendario en America/Bogota)
// - Envía 3 mensajes individuales personalizados (Germán, Wendy, Juan)
//   y 2 resúmenes gerenciales/planta a los grupos General y Taller
// ==============================================================================

const STALE_DAYS_THRESHOLD = 3;

const DB_TO_UI_ESTADO: Record<string, string> = {
  PENDIENTE: 'En Cola',
  EN_COLA: 'En Cola',
  EN_COLA_OT: 'En Cola',
  IMPRIMIENDO: 'Imprimiendo',
  CURADO: 'Lavado y Curado',
  LAVADO_Y_CURADO: 'Lavado y Curado',
  PINTURA: 'Pintura y Armado',
  PINTURA_Y_ARMADO: 'Pintura y Armado',
  CONTROL_CALIDAD: 'Control de Calidad',
  CALIDAD: 'Control de Calidad',
  LISTO_ENTREGA: 'Listo para Entrega',
  LISTO_PARA_ENTREGA: 'Listo para Entrega',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado'
};

const FALLBACK_TEAM = [
  { key: 'Germán', phone: '573503443140' },
  { key: 'Wendy', phone: '573204814702' },
  { key: 'Juan', phone: '573217273025' }
];

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('origin') || '').trim();
  const reqHeaders = req.headers.get('access-control-request-headers');
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Headers': reqHeaders || 'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-cron-token',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin'
  };
}

function jsonResponse(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' }
  });
}

function getBogotaDateString(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  } catch {
    return new Date(date.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }
}

function extractBogotaDayKey(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    const prefix = trimmed.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : null;
  }
  return getBogotaDateString(parsed);
}

function calcularDiasSinActividad(ultimaIso?: string | null, fallbackIso?: string | null, now: Date = new Date()): number {
  const refKey = extractBogotaDayKey(ultimaIso) || extractBogotaDayKey(fallbackIso);
  if (!refKey) return 0;
  const todayKey = getBogotaDateString(now);
  const [ry, rm, rd] = refKey.split('-').map(Number);
  const [ty, tm, td] = todayKey.split('-').map(Number);
  if (!ry || !rm || !rd || !ty || !tm || !td) return 0;
  const diff = Math.floor((Date.UTC(ty, tm - 1, td) - Date.UTC(ry, rm - 1, rd)) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function normalizeOwner(raw?: string | null): 'Germán' | 'Wendy' | 'Juan' | 'Sin asignar' {
  const val = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!val || val.includes('sin asignar') || val.includes('historico')) return 'Sin asignar';
  if (val.includes('german')) return 'Germán';
  if (val.includes('wendy')) return 'Wendy';
  if (val.includes('juan')) return 'Juan';
  return 'Sin asignar';
}

function normalizePhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`;
  if (digits.length >= 11 && digits.startsWith('57')) return digits;
  return digits;
}

function parseMetaTag(text: string | null | undefined, tag: string): any {
  if (!text || typeof text !== 'string') return {};
  const startMarker = `<!-- ${tag}:`;
  const endMarker = `:${tag} -->`;
  const s = text.indexOf(startMarker);
  const e = text.indexOf(endMarker);
  if (s === -1 || e <= s) return {};
  try {
    return JSON.parse(decodeURIComponent(text.slice(s + startMarker.length, e)));
  } catch {
    return {};
  }
}

async function verifyAuth(
  req: Request,
  supabaseUrl: string,
  serviceRoleKey: string,
  anonKey: string
): Promise<{ ok: boolean; mode?: 'cron' | 'staff'; error?: string; status?: number }> {
  const cronToken = (req.headers.get('x-cron-token') || '').trim();
  if (cronToken) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/internal_cron_secrets?key=eq.daily_briefing_7am&select=secret_value&limit=1`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`
        }
      }
    );
    const rows = await res.json().catch(() => []);
    const stored = Array.isArray(rows) ? rows[0]?.secret_value : null;
    if (stored && stored === cronToken) {
      return { ok: true, mode: 'cron' };
    }
    return { ok: false, error: 'Token cron inválido.', status: 401 };
  }

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { ok: false, error: 'Autorización requerida.', status: 401 };
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` }
  });
  if (!userRes.ok) {
    return { ok: false, error: 'Sesión JWT inválida o expirada.', status: 401 };
  }
  const authUser = await userRes.json().catch(() => null);
  if (!authUser?.id) {
    return { ok: false, error: 'Usuario no identificado.', status: 401 };
  }

  const staffRes = await fetch(
    `${supabaseUrl}/rest/v1/usuarios_taller?auth_user_id=eq.${encodeURIComponent(authUser.id)}&select=id,activo&limit=1`,
    {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`
      }
    }
  );
  const staffRows = await staffRes.json().catch(() => []);
  const staff = Array.isArray(staffRows) ? staffRows[0] : null;
  if (!staff || !staff.activo) {
    return { ok: false, error: 'Operador inactivo o sin permisos.', status: 403 };
  }
  return { ok: true, mode: 'staff' };
}

async function fetchRest(supabaseUrl: string, serviceRoleKey: string, path: string) {
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`
    }
  });
  if (!res.ok) return [];
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

function fmtCop(n: number): string {
  return `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
}

function semaforoEmoji(dias: number, estado: string, stlEstado: string): string {
  if (estado === 'Listo para Entrega') return '🔵';
  if (dias >= STALE_DAYS_THRESHOLD) return '🔴';
  if (dias >= 2 || stlEstado === 'Modelado Pendiente') return '🟡';
  return '🟢';
}

function formatLista(items: string[], max: number): string {
  if (items.length === 0) return '• Ninguno pendiente 🎉';
  const slice = items.slice(0, max);
  if (items.length > max) slice.push(`• ... y ${items.length - max} más en plataforma`);
  return slice.join('\n');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req), status: 200 });
  }

  try {
    const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim().replace(/\/$/, '');
    const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
    const anonKey = (Deno.env.get('SUPABASE_ANON_KEY') || serviceRoleKey).trim();
    const gatewayUrl = (Deno.env.get('WA_GATEWAY_URL') || 'https://wjg.onrender.com').trim().replace(/\/+$/, '');
    const gatewaySecret = (Deno.env.get('WA_GATEWAY_SECRET') || '').trim();

    const auth = await verifyAuth(req, supabaseUrl, serviceRoleKey, anonKey);
    if (!auth.ok) {
      return jsonResponse(req, { success: false, error: auth.error }, auth.status || 401);
    }

    const reqBody = await req.json().catch(() => ({}));
    const force = Boolean(reqBody?.force);
    const dryRun = Boolean(reqBody?.dryRun);
    const now = new Date();
    const todayBogota = getBogotaDateString(now);

    const [cotRows, posRows, otRows, usersRows, cfgRows] = await Promise.all([
      fetchRest(supabaseUrl, serviceRoleKey, 'cotizaciones?select=id,numero_cot,cliente_nombre,estado,total,vendedor_nombre,fecha_emision,created_at,ultima_actividad_at,notas&order=created_at.desc&limit=400'),
      fetchRest(supabaseUrl, serviceRoleKey, 'ventas_express?select=id,numero_venta,nombre_producto,cliente_nombre,saldo_pendiente,estado_pago,es_fiado,fecha_venta,fecha_prometida_pago,creado_por,ultima_actividad_at,estado_entrega,cantidad_entregada_total,cantidad_pendiente_total,cantidad_vendida&order=created_at.desc&limit=400'),
      fetchRest(supabaseUrl, serviceRoleKey, 'ordenes_trabajo?select=id,numero_ot,cliente_nombre,item_nombre,item_descripcion,cantidad,estado_actual,stl_url,operador_asignado,vendedor_responsable,created_at,updated_at,ultima_actividad_at&order=created_at.desc&limit=400'),
      fetchRest(supabaseUrl, serviceRoleKey, 'usuarios_taller?activo=eq.true&select=id,nombre,telefono,telefono_notificaciones'),
      fetchRest(supabaseUrl, serviceRoleKey, 'configuracion_taller?select=bre_b,whatsapp_internal_group_jid,whatsapp_grupos_config&limit=1')
    ]);

    const cfg = cfgRows[0] || {};
    const breB = cfg.bre_b || '0090778625';

    // Procesar cotizaciones activas (Borrador / Enviada)
    const cotActivas = cotRows
      .filter((c: any) => {
        const meta = parseMetaTag(c.notas, 'WJ_ITEMS_SNAPSHOT');
        const est = String(meta.estado_ui || c.estado || 'Borrador').trim();
        return est === 'Borrador' || est === 'Enviada';
      })
      .map((c: any) => {
        const meta = parseMetaTag(c.notas, 'WJ_ITEMS_SNAPSHOT');
        const dias = calcularDiasSinActividad(c.ultima_actividad_at, c.fecha_emision || c.created_at, now);
        return {
          codigo: c.numero_cot,
          cliente: c.cliente_nombre || 'Cliente',
          estado: String(meta.estado_ui || c.estado || 'Borrador'),
          total: Number(meta.total ?? c.total) || 0,
          responsable: normalizeOwner(meta.vendedor || c.vendedor_nombre),
          dias,
          estancada: dias >= STALE_DAYS_THRESHOLD
        };
      })
      .sort((a: any, b: any) => b.dias - a.dias);

    // Procesar POS activos
    const posActivas = posRows
      .filter((v: any) => {
        const saldo = Number(v.saldo_pendiente) || 0;
        const pend = v.estado_entrega === 'parcial' || v.estado_entrega === 'no_entregado' || (Number(v.cantidad_pendiente_total) || 0) > 0;
        return saldo > 0 || pend;
      })
      .map((v: any) => {
        const dias = calcularDiasSinActividad(v.ultima_actividad_at, v.fecha_venta, now);
        const saldo = Number(v.saldo_pendiente) || 0;
        const esFiado = Boolean(v.es_fiado || v.estado_pago === 'Fiado / Crédito') && saldo > 0;
        return {
          codigo: v.numero_venta,
          cliente: v.cliente_nombre || 'Cliente POS',
          producto: v.nombre_producto || 'Producto POS',
          saldo,
          esFiado,
          fechaPago: v.fecha_prometida_pago || '',
          responsable: normalizeOwner(v.creado_por),
          dias,
          estancada: dias >= STALE_DAYS_THRESHOLD
        };
      })
      .sort((a: any, b: any) => b.dias - a.dias);

    // Procesar OTs activas
    const otsActivas = otRows
      .map((row: any) => {
        const meta = parseMetaTag(row.item_descripcion, 'WJ_OT_META');
        const rawEst = String(meta.estado_ui || row.estado_actual || 'En Cola');
        const estadoUi = DB_TO_UI_ESTADO[rawEst] || rawEst;
        if (estadoUi === 'Entregado' || estadoUi === 'Cancelado') return null;

        const dias = calcularDiasSinActividad(row.ultima_actividad_at || meta.ultima_actividad_at, row.updated_at || row.created_at, now);
        const descUpper = String(row.item_descripcion || '').toLowerCase();
        const stlEstado = !row.stl_url && (descUpper.includes('modelado pendiente') || descUpper.includes('req. diseño'))
          ? 'Modelado Pendiente'
          : 'Diseñado por Germán';

        return {
          numero_ot: row.numero_ot,
          cliente: row.cliente_nombre || 'Cliente',
          item: row.item_nombre || 'Pieza 3D',
          cantidad: Math.max(1, Number(row.cantidad) || 1),
          estado: estadoUi,
          stlEstado,
          vendedor: normalizeOwner(meta.vendedor_responsable || row.vendedor_responsable),
          dias,
          estancada: dias >= STALE_DAYS_THRESHOLD,
          emoji: semaforoEmoji(dias, estadoUi, stlEstado)
        };
      })
      .filter(Boolean)
      .sort((a: any, b: any) => b.dias - a.dias);

    const cotEst = cotActivas.filter((c: any) => c.estancada);
    const posEst = posActivas.filter((p: any) => p.estancada);
    const otEst = otsActivas.filter((o: any) => o.estancada);
    const colaImpresion = otsActivas.filter((o: any) => (o.estado === 'En Cola' || o.estado === 'Imprimiendo') && o.stlEstado !== 'Modelado Pendiente');
    const modeladoPend = otsActivas.filter((o: any) => o.stlEstado === 'Modelado Pendiente');
    const acabadosCalidad = otsActivas.filter((o: any) => ['Lavado y Curado', 'Pintura y Armado', 'Control de Calidad'].includes(o.estado));
    const listasEntrega = otsActivas.filter((o: any) => o.estado === 'Listo para Entrega');

    const buildPersonal = (member: 'Germán' | 'Wendy' | 'Juan') => {
      const myCots = cotActivas.filter((c: any) => c.responsable === member);
      const myPos = posActivas.filter((p: any) => p.responsable === member);
      const myOts = member === 'Juan'
        ? otsActivas
        : otsActivas.filter((o: any) =>
            o.vendedor === member ||
            (member === 'Germán' && (o.stlEstado === 'Modelado Pendiente' || o.estado === 'Control de Calidad')) ||
            (member === 'Wendy' && o.estado === 'Pintura y Armado')
          );

      const huerfanos = [
        ...myCots.filter((c: any) => c.estancada).map((c: any) => `• *${c.codigo}:* ${c.cliente} — ${c.estado} (*${c.dias}d*)`),
        ...myPos.filter((p: any) => p.estancada).map((p: any) => `• *${p.codigo}:* ${p.cliente} — ${p.producto} (*${p.dias}d*)`)
      ];

      let bloqueOp = '';
      if (member === 'Juan') {
        bloqueOp = `\n🖨️ *TU COLA DE IMPRESIÓN HOY (${colaImpresion.length}):*\n` +
          formatLista(colaImpresion.map((o: any) => `• ${o.emoji} *${o.numero_ot}* (${o.item} x${o.cantidad}) — ${o.estado} (${o.dias}d)`), 8);
      } else if (member === 'Germán') {
        const calidad = otsActivas.filter((o: any) => o.estado === 'Control de Calidad');
        bloqueOp = `\n🎨 *MODELADOS PENDIENTES (${modeladoPend.length}):*\n` +
          formatLista(modeladoPend.map((o: any) => `• ${o.emoji} *${o.numero_ot}* — ${o.item} (${o.cliente}, ${o.dias}d)`), 6) +
          `\n\n🔍 *Control de Calidad (${calidad.length}):*\n` +
          formatLista(calidad.map((o: any) => `• *${o.numero_ot}* — ${o.item}`), 4);
      } else {
        const pintura = otsActivas.filter((o: any) => o.estado === 'Pintura y Armado');
        bloqueOp = `\n🎨 *PIEZAS EN PINTURA (${pintura.length}):*\n` +
          formatLista(pintura.map((o: any) => `• ${o.emoji} *${o.numero_ot}* — ${o.item} (${o.cliente}, ${o.dias}d)`), 6) +
          `\n\n💰 *Tus POS con saldo / Fiado (${myPos.length}):*\n` +
          formatLista(myPos.map((p: any) => `• *${p.codigo}* (${p.cliente}): ${fmtCop(p.saldo)}${p.esFiado && p.fechaPago ? ` [Fiado paga ${p.fechaPago}]` : ''}`), 5);
      }

      return (
        `🌅 *BUENOS DÍAS ${member.toUpperCase()} — WJGEEKS 3D PRO (7:00 AM)*\n` +
        `📅 *Fecha:* ${todayBogota}\n` +
        `─────────────────────────\n` +
        `📊 *Tu Cartera Asignada:*\n` +
        `• Cotizaciones activas: *${myCots.length}* (${myCots.filter((c: any) => c.estancada).length} >3d sin mov.)\n` +
        `• Ventas POS activas: *${myPos.length}* (${myPos.filter((p: any) => p.estancada).length} >3d sin mov.)\n` +
        `• OTs vinculadas/asignadas: *${myOts.length}* (${myOts.filter((o: any) => o.estancada).length} >3d)\n\n` +
        (huerfanos.length > 0
          ? `🔴 *Alerta >${STALE_DAYS_THRESHOLD} días sin actividad:*\n${formatLista(huerfanos, 6)}\n`
          : `🟢 *Sin cotizaciones ni POS huérfanos >${STALE_DAYS_THRESHOLD}d a tu cargo.*\n`) +
        bloqueOp +
        `\n\n📲 *Llave Bre-B:* ${breB}\n` +
        `✨ _Revisa la pestaña Radar & Cola en Taller para mantener el flujo constante._ 🚀`
      );
    };

    const saldoTotalPos = posActivas.reduce((acc: number, p: any) => acc + p.saldo, 0);
    const fiadosCount = posActivas.filter((p: any) => p.esFiado).length;

    const msgGrupoGeneral =
      `🌅 *WJGEEKS 3D PRO — RADAR GERENCIAL DIARIO (7:00 AM)*\n` +
      `📅 *Fecha:* ${todayBogota} | 🏭 *Línea:* +57 320 2796115\n` +
      `─────────────────────────\n\n` +
      `1️⃣ 🚨 *PROCESOS ESTANCADOS (> ${STALE_DAYS_THRESHOLD} DÍAS SIN ACTIVIDAD):*\n` +
      `• 🔴 Cotizaciones huérfanas: *${cotEst.length}* (de ${cotActivas.length} activas)\n` +
      `• 🔴 Ventas POS sin movimiento: *${posEst.length}* (de ${posActivas.length} activas)\n` +
      `• 🔴 OTs detenidas en Taller: *${otEst.length}* (de ${otsActivas.length} activas)\n\n` +
      `2️⃣ 👥 *CARGA POR INTEGRANTE:*\n` +
      `• *Germán:* ${cotActivas.filter((c: any) => c.responsable === 'Germán').length} cot | ${posActivas.filter((p: any) => p.responsable === 'Germán').length} POS | ${modeladoPend.length} modelados\n` +
      `• *Wendy:* ${cotActivas.filter((c: any) => c.responsable === 'Wendy').length} cot | ${posActivas.filter((p: any) => p.responsable === 'Wendy').length} POS\n` +
      `• *Juan (Taller):* ${colaImpresion.length} en cola impresión | ${otEst.length} OTs >3d\n\n` +
      `3️⃣ 💰 *CARTERA POS & FIADOS:*\n` +
      `• Saldo pendiente POS: *${fmtCop(saldoTotalPos)} COP*\n` +
      `• Fiados vigentes: *${fiadosCount}*\n` +
      `📲 *Bre-B:* ${breB}\n\n` +
      `✨ _Consulta el detalle por colores 🔴🟡🟢🔵 en el Kanban Radar de la app._ 🚀`;

    const msgGrupoTaller =
      `🖨️ *WJGEEKS 3D — COLA DE PRODUCCIÓN TALLER (7:00 AM)*\n` +
      `📅 *Fecha:* ${todayBogota} | 🛠️ *Responsable Planta:* Juan\n` +
      `─────────────────────────\n\n` +
      `🖨️ *LISTAS PARA IMPRIMIR / IMPRIMIENDO (${colaImpresion.length}):*\n` +
      formatLista(colaImpresion.map((o: any) => `• ${o.emoji} *${o.numero_ot}* — ${o.item} (x${o.cantidad}) [${o.estado} • ${o.dias}d]`), 8) +
      `\n\n🎨 *MODELADO 3D PENDIENTE — GERMÁN (${modeladoPend.length}):*\n` +
      formatLista(modeladoPend.map((o: any) => `• ${o.emoji} *${o.numero_ot}* — ${o.item} (${o.dias}d)`), 5) +
      `\n\n🧪 *ACABADOS, PINTURA Y CALIDAD (${acabadosCalidad.length}):*\n` +
      formatLista(acabadosCalidad.map((o: any) => `• *${o.numero_ot}* — ${o.item} (${o.estado})`), 5) +
      (listasEntrega.length > 0
        ? `\n\n🔵 *LISTAS PARA ENTREGA (${listasEntrega.length}):*\n` +
          formatLista(listasEntrega.map((o: any) => `• *${o.numero_ot}* — ${o.cliente} (${o.item})`), 4)
        : '') +
      `\n\n🔴 *OTs >${STALE_DAYS_THRESHOLD} días sin movimiento:* *${otEst.length}*\n` +
      `🚀 _¡Arrancamos producción con toda!_`;

    // Resolver destinatarios reales desde BD con fallback seguro
    const resolveMemberPhone = (memberKey: 'Germán' | 'Wendy' | 'Juan') => {
      const match = usersRows.find((u: any) => normalizeOwner(u.nombre) === memberKey);
      const phone = normalizePhone(match?.telefono_notificaciones || match?.telefono);
      if (phone) return phone;
      return FALLBACK_TEAM.find(f => f.key === memberKey)!.phone;
    };

    const gruposCfg = cfg.whatsapp_grupos_config || {};
    const jidGeneral = gruposCfg?.general?.jid || cfg.whatsapp_internal_group_jid || '120363413757438775@g.us';
    const jidTaller = gruposCfg?.taller?.jid || '120363433397101632@g.us';

    const dispatchPlan = [
      { key: 'german', nombre: 'Germán', destination: resolveMemberPhone('Germán'), role: 'GERMAN_ADMIN', message: buildPersonal('Germán') },
      { key: 'wendy', nombre: 'Wendy', destination: resolveMemberPhone('Wendy'), role: 'WENDY_PINTURA', message: buildPersonal('Wendy') },
      { key: 'juan', nombre: 'Juan', destination: resolveMemberPhone('Juan'), role: 'JUAN_TALLER', message: buildPersonal('Juan') },
      { key: 'grupo_general', nombre: 'Grupo General', destination: jidGeneral, role: 'GRUPO_GENERAL', message: msgGrupoGeneral },
      { key: 'grupo_taller', nombre: 'Grupo Taller', destination: jidTaller, role: 'GRUPO_TALLER', message: msgGrupoTaller }
    ].filter(item => Boolean(item.destination));

    if (dryRun) {
      return jsonResponse(req, {
        success: true,
        dryRun: true,
        fechaBogota,
        resumen: {
          cotizacionesActivas: cotActivas.length,
          cotizacionesEstancadas: cotEst.length,
          posActivas: posActivas.length,
          posEstancadas: posEst.length,
          ordenesActivas: otsActivas.length,
          ordenesEstancadas: otEst.length,
          colaImpresion: colaImpresion.length,
          modeladoPendiente: modeladoPend.length
        },
        previews: dispatchPlan.map(d => ({ key: d.key, nombre: d.nombre, destination: d.destination, length: d.message.length, message: d.message }))
      });
    }

    // Despertar Render antes del lote si es necesario
    try {
      const ctrl = new AbortController();
      setTimeout(() => ctrl.abort(), 8000);
      await fetch(`${gatewayUrl}/health`, { signal: ctrl.signal });
    } catch {
      // continuar igualmente al intento de envío
    }

    const sendHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
    if (gatewaySecret) sendHeaders['X-WJG-Gateway-Key'] = gatewaySecret;

    const results: any[] = [];
    for (const item of dispatchPlan) {
      const idempKey = `daily-briefing-v3-${todayBogota}-${item.key}`;
      if (!force) {
        const existing = await fetchRest(
          supabaseUrl,
          serviceRoleKey,
          `registro_notificaciones?idempotency_key=eq.${encodeURIComponent(idempKey)}&estado=eq.ENVIADO&select=id&limit=1`
        );
        if (existing.length > 0) {
          results.push({ key: item.key, nombre: item.nombre, skipped: true, reason: 'already_sent_today' });
          continue;
        }
      }

      let sendOk = false;
      let sendErr = '';
      try {
        const upRes = await fetch(`${gatewayUrl}/send`, {
          method: 'POST',
          headers: sendHeaders,
          body: JSON.stringify({ to: item.destination, message: item.message })
        });
        const upJson = await upRes.json().catch(() => ({}));
        sendOk = Boolean(upRes.ok && (upJson?.success !== false));
        if (!sendOk) {
          sendErr = upJson?.error || `HTTP ${upRes.status}`;
        }
      } catch (e: any) {
        sendErr = e?.message || 'Error conectando con WA Gateway';
      }

      // Registrar auditoría en registro_notificaciones
      const auditKey = force ? `${idempKey}-manual-${Date.now()}` : idempKey;
      await fetch(`${supabaseUrl}/rest/v1/registro_notificaciones`, {
        method: 'POST',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          idempotency_key: auditKey,
          destinatario_nombre: item.nombre,
          destinatario_telefono: item.destination,
          rol_destinatario: item.role,
          canal: 'WHATSAPP_GATEWAY',
          mensaje_plano: item.message,
          estado: sendOk ? 'ENVIADO' : 'FALLIDO',
          entidad_tipo: 'daily_briefing',
          proveedor: 'edge_daily_briefing_7am',
          enviado_at: sendOk ? new Date().toISOString() : null,
          ultimo_error: sendOk ? null : sendErr
        })
      }).catch(() => {});

      results.push({ key: item.key, nombre: item.nombre, destination: item.destination, success: sendOk, error: sendErr || undefined });
    }

    const sentCount = results.filter(r => r.success || r.skipped).length;
    return jsonResponse(req, {
      success: sentCount > 0,
      fechaBogota,
      sentCount,
      results
    });
  } catch (err: any) {
    console.error('[daily-briefing-dispatch]', err);
    return jsonResponse(req, { success: false, error: err?.message || 'Error interno en daily-briefing-dispatch' }, 500);
  }
});
