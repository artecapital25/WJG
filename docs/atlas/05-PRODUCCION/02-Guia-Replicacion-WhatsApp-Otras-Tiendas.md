---
titulo: "Guía Paso a Paso — Replicar WhatsApp Comercial en Otras Tiendas"
tipo_nota: produccion
alcance: multitienda
actualizado: 2026-12-30
tags:
  - atlas/produccion
  - whatsapp-commerce
  - guia-replicacion
---

# Guía Paso a Paso — Replicar WhatsApp Comercial en Otras Tiendas

> [!tip] Estrategia costo \$0 y bases de datos separadas
> Cada tienda mantiene **su propia base de datos Supabase** y **su propio módulo clonado** a partir del estándar creado en **WJGEEKS 3D** (`src/features/whatsappCommerce/`). Nunca mezcles clientes, llaves de pago ni inventario de varios negocios en una sola base de datos.

---

## Paso 1 — Cómo conectar WhatsApp Oficial (Meta Cloud API) SIN empresa constituida

No necesitas SAS, NIT empresarial ni Cámara de Comercio para empezar a atender clientes que te escriben primero:

1. Entra a [business.facebook.com](https://business.facebook.com) y crea un **Meta Business Portfolio** a tu nombre personal (gratis).
2. Entra a [developers.facebook.com](https://developers.facebook.com) → **My Apps** → **Create App** → tipo **Business** → agrega el producto **WhatsApp**.
3. **Para probar HOY sin tocar tus números reales:** Meta te regala un **Número de Pruebas (Sandbox)** gratuito con el que puedes probar desde hasta **5 celulares reales** con botones, listas y fotos a costo \$0.
4. **Cuando vayas a pasar una tienda a producción real, elige una de las 2 opciones:**
   - **Opción A — Coexistencia Oficial (*WhatsApp Coexistence*):** ideal para **WJG** y **Limpieza RR** si ya tienen historial de chats en **WhatsApp Business App**. Conectas el mismo número a la Cloud API manteniendo la app instalada en el celular.
   - **Opción B — SIM prepago nueva económica (~\$5.000 COP pago único):** ideal para **Tienda del Abuelo**, **Juegos de Mesa** o tiendas nuevas que aún no tienen número. Solo se usa una vez para recibir el SMS de verificación; luego la línea vive en la nube de Meta y todo el equipo atiende desde el **Inbox de la app**.
5. **Costos reales en Meta:** Las respuestas a clientes que te escriben primero dentro de la ventana de **24 horas de servicio** son **gratuitas**. Solo pagas si inicias campañas masivas promocionales o superas los límites de plantillas salientes.

---

## Paso 2 — Activar IA Gratuita (Google Gemini Free Tier) y Secrets en Supabase

1. Entra a [aistudio.google.com](https://aistudio.google.com) → **Get API key** → crea una llave gratuita.
2. El módulo usa el modelo **`gemini-2.5-flash-lite`** únicamente cuando la heurística local de 0-tokens no entiende un mensaje o cuando activas la pre-lectura de comprobantes. Si la cuota se agota o apagas la IA, el sistema **nunca se cae**: sigue funcionando con menús guiados y validación manual de comprobantes en Supabase Storage.
3. En el dashboard de Supabase del proyecto de cada tienda (**Settings → Edge Functions → Secrets**), agrega:
   - `META_VERIFY_TOKEN` — texto secreto que tú inventes (ej. `mi-tienda-wa-2026`).
   - `META_ACCESS_TOKEN` — token de acceso de Meta (temporal para Sandbox o *System User* permanente para producción).
   - `META_PHONE_NUMBER_ID` — ID numérico de la línea en Meta Developers.
   - `META_APP_SECRET` — secreto de la app Meta (activa validación HMAC `X-Hub-Signature-256`).
   - `WA_CRON_SECRET` — texto secreto para el cron de recordatorios.
   - `GEMINI_API_KEY` — tu clave gratuita de Google AI Studio.

---

## Paso 3 — Instalar el Núcleo SQL, Edge Function y Cron de Recordatorios

### 3.1 Migración SQL (6 tablas + Storage + RPCs)
1. Copia `d:\WJG\supabase\migrations\20261230200000_whatsapp_commerce_core.sql` al repositorio de la tienda destino.
2. **Solo ajusta 2 cosas antes de correrla en Supabase SQL Editor:**
   - **Política RLS (`public.is_active_staff()`):** si la tienda usa otro helper o auth (`auth.uid() = user_id` / tabla `profiles`), reemplaza `public.is_active_staff()` por la función o condición de staff de esa tienda.
   - **`rpc_wa_get_public_catalog()`:** cambia `public.productos_stock` y sus columnas (`nombre`, `categoria`, `precio_unitario`, `stock_actual`, `imagen_url`) por la tabla real de productos de esa tienda. Si la tienda **no** es 3D, puedes devolver `'[]'::jsonb` en `tarifario_categorias` y `tarifas_tamanos`.
   - En el `INSERT INTO public.wa_bot_config`, cambia `store_slug`, `store_name` y `profile` (`CATALOGO_RETAIL` para tiendas de catálogo).

### 3.2 Edge Function `wa-commerce-webhook`
1. Copia `d:\WJG\supabase\functions\wa-commerce-webhook\index.ts` (y `deno.d.ts` si aplica).
2. Despliégala en Supabase CLI:

```powershell
supabase functions deploy wa-commerce-webhook --no-verify-jwt
```

3. En Meta Developers → **WhatsApp → Configuration → Webhook**:
   - **Callback URL:** `https://<REF_PROYECTO>.supabase.co/functions/v1/wa-commerce-webhook`
   - **Verify token:** el mismo valor de `META_VERIFY_TOKEN`.
   - Suscríbete al campo **`messages`**.

### 3.3 Cron gratuito de Recordatorio 1, Recordatorio 2 y Vencimiento (`pg_cron`)
En Supabase SQL Editor (extensión `pg_cron` y `pg_net` activadas):

```sql
SELECT cron.schedule(
  'wa-commerce-followups',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://<REF_PROYECTO>.supabase.co/functions/v1/wa-commerce-webhook',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-wa-cron-secret', '<TU_WA_CRON_SECRET>'
    ),
    body := '{}'::jsonb
  );
  $$
);
```

---

## Paso 4 — Replicar en **Limpieza RR** (`Next.js + Supabase SSR`)

- **Perfil:** `CATALOGO_RETAIL`
- **Capacidades recomendadas:**
  - `catalog_retail: true`
  - `custom_quote: false`
  - `order_tracking: true`
  - `catalog_web_bridge: true`
  - `product_attributes: false`
  - `customer_tiers: true` *(listo para mayoristas/clientes frecuentes cuando decidas usarlo)*

### Checklist Limpieza RR
1. Ejecutar Paso 3 adaptando `rpc_wa_get_public_catalog()` a su tabla de productos de aseo.
2. Copiar los módulos **sin dependencias de Vite** desde `d:\WJG\src\features\whatsappCommerce\`:
   - `types/waCommerce.types.ts`
   - `data/defaultConfig.ts` (usar preset `limpieza_rr`)
   - `engine/catalogEngine.ts`, `engine/aiAssistantService.ts`, `engine/followupScheduler.ts`, `engine/conversationEngine.ts`
   - `adapters/channelAdapters.ts`
3. Crear un mapper `mapLimpiezaProductsToWaCatalog()` que filtre `stock_actual > 0` y soporte `tier_prices` (`DETAL` / `MAYORISTA` / `FRECUENTE`).
4. Crear ruta pública Next.js `app/catalogo-wa/page.tsx` que llame `rpc_wa_get_public_catalog()` y `rpc_wa_submit_public_request()`.
5. Crear vista admin `app/(dashboard)/whatsapp/page.tsx` adaptando `WaRequestsInbox`, `WaLiveInbox` y `WaConfigPanel` a los componentes UI de Limpieza RR.
6. En **Configuración & Llaves**, registrar las llaves reales de Limpieza RR (**Bre-B**, **Nequi**, **Bancolombia**, **Contraentrega**), costo de domicilio y mínimo para envío gratis.
7. En el botón **"Validar pago y pasar a POS"**, conectar con la función oficial de creación de venta de Limpieza RR.

---

## Paso 5 — Replicar en **Tienda del Abuelo** (`Next.js + Supabase SSR`)

- **Perfil:** `CATALOGO_RETAIL`
- **Capacidades recomendadas:**
  - `catalog_retail: true`, `custom_quote: false`, `order_tracking: true`, `catalog_web_bridge: true`, `product_attributes: false`, `customer_tiers: false`

### Checklist Tienda del Abuelo
1. Repetir Paso 3 con `store_slug = 'tienda-del-abuelo'` y `profile = 'CATALOGO_RETAIL'`.
2. Reutilizar los mismos archivos de `engine/` y `adapters/` que Limpieza RR.
3. Ajustar el mapper de catálogo al esquema de productos de Tienda del Abuelo (filtrando `stock_actual > 0`).
4. Configurar en `wa_payment_methods` las llaves/cuentas propias de Tienda del Abuelo y la dirección de recogida.
5. Activar modo `simulator` primero → probar flujo completo (*catálogo → carrito → cotización vs pedido → domicilio/recoger → comprobante → validación manual POS*) → luego pasar a Meta Cloud API.

---

## Paso 6 — Plantilla para Futura **Tienda Virtual de Juegos de Mesa** y Otros Rubros

- **Perfil:** `CATALOGO_RETAIL`
- **Capacidades recomendadas:**
  - `catalog_retail: true`
  - `catalog_web_bridge: true`
  - `product_attributes: true` *(clave para Juegos de Mesa)*
  - `customer_tiers: true` *(socios / club de jugadores / frecuentes)*

### Cómo modelar atributos de Juegos de Mesa (sin cambiar el motor)
Cada producto mapeado a `WaCatalogItem` acepta `attributes` y `availability_mode`:

```json
{
  "id": "catan-base",
  "nombre": "Catan (Edición Español)",
  "categoria": "ESTRATEGIA",
  "precio_unitario": 185000,
  "stock_actual": 4,
  "availability_mode": "IN_STOCK",
  "attributes": {
    "jugadores": "3-4",
    "edad_minima": "10+",
    "duracion_min": 75,
    "idioma": "Español",
    "tipo_edicion": "Juego Base"
  }
}
```

- Usa `availability_mode: "PREORDER"` o `"BACKORDER"` para preventas o juegos bajo pedido.
- Para cualquier **otra tienda futura** (ropa, electrónica, cursos, servicios), solo agrega las claves en `attributes` (ej. `talla`, `color`, `garantia`, `modalidad`) y elige el preset más cercano.

---

## Paso 7 — Checklist de Pruebas y Troubleshooting

| Etapa | Qué probar | Criterio de éxito |
| --- | --- | --- |
| 1. Simulador local | Abrir `?tab=whatsapp_comercial` → Inbox → *Nuevo chat simulado* | Bot crea solicitud en Bandeja, programa 3 filas en `wa_followup_queue` |
| 2. Comprobante + Handoff | Simular imagen comprobante | Estado pasa a `PAGO_POR_VERIFICAR`, recordatorios pasan a `CANCELLED`, `control_mode = 'HUMANO'` |
| 3. Seguridad contable | Revisar `abonos_pagos` y `productos_stock` antes de aprobar | **Cero** cambios automáticos hasta validar manualmente |
| 4. Portal público | Abrir `/?portal=catalogo-wa` en ventana incógnito | Muestra solo productos con `stock_actual > 0` y envía solicitud con código `WA-*` |
| 5. Meta Sandbox | Escribir desde tu celular al número de pruebas de Meta | Webhook devuelve `200`, guarda en `wa_messages` y responde con botones nativos |

### Problemas comunes
- **El bot no responde:** verifica que `wa_bot_config.enabled = true` y que el chat no esté en `control_mode = 'HUMANO'`.
- **Error de verificación Webhook en Meta:** confirma que `--no-verify-jwt` se pasó al desplegar y que `META_VERIFY_TOKEN` coincide carácter por carácter.
- **Comprobantes no se leen con IA:** es comportamiento normal si no hay `GEMINI_API_KEY` o se agotó la cuota gratuita; la imagen siempre queda disponible para validación manual.
- **Recordatorios no salen:** revisa que `pg_cron` esté activo y que `x-wa-cron-secret` coincida con `WA_CRON_SECRET`.

## Notas vinculadas
- [[Flujo-07-WhatsApp-Comercial-Cotizaciones-y-POS|Flujo 07 — WhatsApp Comercial, Cotizaciones y POS]]
- [[Modulo-07-WhatsApp-Commerce-Kit-Multitienda|Módulo 07 — WhatsApp Commerce Kit Multi-Tienda]]
