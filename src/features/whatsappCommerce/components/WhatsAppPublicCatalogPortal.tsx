import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, ShoppingBag, ShoppingCart, Sparkles, Trash2 } from 'lucide-react';
import {
  WjgBadge,
  WjgButton,
  WjgCard,
  WjgLinkButton,
  WjgNumberInput,
  WjgSearchInput,
  WjgSelect,
  WjgTabs,
  WjgTextArea,
  WjgTextInput,
  toast,
} from '../../../components/ui';
import type { TarifaTamano, TarifarioCategoria } from '../../../types';
import { WaCommerceSyncService, type WaPublicCatalogPayload } from '../services/waCommerceSyncService';
import {
  addItemToWaCart,
  calculateCartTotals,
  filterCatalogItems,
  formatCartSummaryText,
  getCatalogCategories,
} from '../engine/catalogEngine';
import { calculatePreliminary3DQuote } from '../engine/preliminaryQuoteEngine';
import type { WaCartItem, WaCatalogItem, WaDeliveryType, WaPaymentMethod } from '../types/waCommerce.types';

/**
 * Portal público aislado (`?portal=catalogo-wa` o `?portal=cotizar-wa`).
 * No expone datos internos del ERP: solo lee `rpc_wa_get_public_catalog()` y
 * envía solicitudes controladas con `rpc_wa_submit_public_request()`.
 */
export const WhatsAppPublicCatalogPortal: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<WaPublicCatalogPayload | null>(null);
  const [mode, setMode] = useState<'catalogo' | 'cotizar3d'>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('portal');
      if (p === 'cotizar-wa') return 'cotizar3d';
    }
    return 'catalogo';
  });

  const [category, setCategory] = useState('TODAS');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<WaCartItem[]>([]);
  const [actionIntent, setActionIntent] = useState<'PEDIDO_CATALOGO' | 'COTIZACION_CATALOGO'>('PEDIDO_CATALOGO');
  const [deliveryType, setDeliveryType] = useState<WaDeliveryType>('DOMICILIO');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Cotización 3D preliminar
  const [cat3d, setCat3d] = useState('figuras');
  const [desc3d, setDesc3d] = useState('');
  const [alturaCm, setAlturaCm] = useState(15);
  const [tec3d, setTec3d] = useState<'SLA_RESINA' | 'FDM_FILAMENTO'>('SLA_RESINA');
  const [acabado3d, setAcabado3d] = useState<'PINTADO' | 'CRUDO'>('PINTADO');
  const [tieneStl, setTieneStl] = useState('NO');
  const [qty3d, setQty3d] = useState(1);
  const [city3d, setCity3d] = useState('');
  const [urgente3d, setUrgente3d] = useState('NO');

  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<string>('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await WaCommerceSyncService.fetchPublicCatalog();
        if (active) setData(res);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const products: WaCatalogItem[] = data?.products || [];
  const categories = useMemo(() => ['TODAS', ...getCatalogCategories(products)], [products]);
  const filteredProducts = useMemo(
    () => filterCatalogItems(products, { category, query }),
    [products, category, query]
  );

  const deliveryCfg = data?.store?.delivery_config || {
    enabled: true,
    allow_pickup: true,
    default_fee: 12000,
    free_shipping_min: 150000,
    pickup_address: '',
  };
  const totals = calculateCartTotals(cart, deliveryType, deliveryCfg);

  const quote3d = useMemo(
    () =>
      calculatePreliminary3DQuote(
        {
          categoria_slug: cat3d,
          descripcion_referencia: desc3d,
          altura_cm: alturaCm,
          tecnologia: tec3d,
          acabado: acabado3d,
          tiene_stl: tieneStl === 'SI',
          cantidad: qty3d,
          ciudad: city3d,
          urgente: urgente3d === 'SI',
        },
        (data?.tarifas_tamanos || []) as TarifaTamano[],
        (data?.tarifario_categorias || []) as TarifarioCategoria[]
      ),
    [cat3d, desc3d, alturaCm, tec3d, acabado3d, tieneStl, qty3d, city3d, urgente3d, data]
  );

  const storePhone = (data?.store?.whatsapp_phone || '+573202796115').replace(/\D/g, '');
  const payments: WaPaymentMethod[] = data?.payment_methods || [];

  const handleSubmit = async () => {
    if (!customerName.trim() || phone.replace(/\D/g, '').length < 7) {
      toast.warning('Ingresa tu nombre y un número de WhatsApp válido.');
      return;
    }

    setSubmitting(true);
    try {
      const isCatalog = mode === 'catalogo';
      if (isCatalog && cart.length === 0) {
        toast.warning('Agrega al menos un producto al carrito.');
        return;
      }

      const summary = isCatalog
        ? `Hola, soy ${customerName}. Envío ${actionIntent === 'PEDIDO_CATALOGO' ? 'mi pedido' : 'solicitud de cotización'}:\n${formatCartSummaryText(cart, deliveryType, deliveryCfg)}${address ? `\nDirección: ${address}` : ''}`
        : `Hola, soy ${customerName}. Solicito revisión de cotización 3D preliminar:\n${quote3d.mensaje_cliente}\nReferencia: ${desc3d || 'N/A'}\nCiudad: ${city3d || 'N/A'}`;

      const payload = isCatalog
        ? {
            phone,
            customer_name: customerName,
            tipo: actionIntent,
            items_json: cart,
            entrega_tipo: deliveryType,
            direccion_entrega: address,
            costo_domicilio: totals.deliveryFee,
            subtotal: totals.subtotal,
            total_estimado: totals.total,
            notas_internas: notes,
            message_summary: summary,
          }
        : {
            phone,
            customer_name: customerName,
            tipo: 'COTIZACION_PRELIMINAR',
            custom_specs_json: {
              categoria_slug: cat3d,
              descripcion_referencia: desc3d,
              altura_cm: alturaCm,
              tecnologia: tec3d,
              acabado: acabado3d,
              tiene_stl: tieneStl === 'SI',
              cantidad: qty3d,
              ciudad: city3d,
              urgente: urgente3d === 'SI',
              tarifa_referencia_id: quote3d.tarifa_referencia_id,
              tarifa_referencia_nombre: quote3d.tarifa_referencia_nombre,
              tiempo_estimado: quote3d.tiempo_estimado,
            },
            barrio_ciudad: city3d,
            subtotal: quote3d.precio_sugerido_base,
            rango_min: quote3d.rango_min,
            rango_max: quote3d.rango_max,
            total_estimado: quote3d.precio_sugerido_base,
            notas_internas: notes,
            message_summary: summary,
          };

      const res = await WaCommerceSyncService.submitPublicRequest(payload);
      if (res.ok && res.code) {
        setSubmittedCode(res.code);
        setSubmittedSummary(`${summary}\nCódigo: ${res.code}`);
        toast.success(`Solicitud ${res.code} enviada correctamente.`);
      } else {
        setSubmittedCode('WA-LOCAL');
        setSubmittedSummary(summary);
        toast.info('Puedes continuar enviando tu resumen directo por WhatsApp.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)' }}>
        Cargando catálogo disponible...
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <WjgCard padding="18px">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, fontFamily: 'var(--font-display)' }}>
              {data?.store?.store_name || 'WJGEEKS 3D'} — Catálogo & Cotizador Rápido
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {data?.store?.welcome_message || 'Elige productos con stock inmediato o calcula una cotización preliminar 3D.'}
            </p>
          </div>
          <WjgBadge variant="success">Stock en vivo</WjgBadge>
        </div>
      </WjgCard>

      {submittedCode ? (
        <WjgCard padding="24px">
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
            <CheckCircle2 size={42} color="var(--accent-success)" />
            <h2 style={{ margin: 0 }}>¡Solicitud recibida! Código: {submittedCode}</h2>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)', maxWidth: '520px' }}>
              Nuestro equipo revisará tu solicitud y validará cualquier pago de forma manual antes de despachar.
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '8px' }}>
              <WjgLinkButton
                href={`https://wa.me/${storePhone}?text=${encodeURIComponent(submittedSummary)}`}
                target="_blank"
                variant="whatsapp"
                leftIcon={<ExternalLink size={15} />}
              >
                Enviar resumen por WhatsApp
              </WjgLinkButton>
              <WjgButton variant="secondary" onClick={() => { setSubmittedCode(null); setCart([]); }}>
                Nueva solicitud
              </WjgButton>
            </div>
          </div>
        </WjgCard>
      ) : (
        <>
          <WjgTabs
            activeId={mode}
            onChange={setMode}
            tabs={[
              { id: 'catalogo', label: 'Catálogo en Stock', icon: <ShoppingBag size={15} />, badge: cart.reduce((a, b) => a + b.cantidad, 0) },
              { id: 'cotizar3d', label: 'Cotizar Figura 3D', icon: <Sparkles size={15} /> },
            ]}
          />

          {mode === 'catalogo' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="responsive-grid-2" style={{ gap: '10px' }}>
                <WjgSearchInput value={query} onChange={setQuery} placeholder="Buscar producto..." />
                <WjgSelect
                  value={category}
                  onChange={setCategory}
                  options={categories.map(c => ({ value: c, label: c }))}
                />
              </div>

              <div className="responsive-grid-3" style={{ gap: '10px' }}>
                {filteredProducts.map(item => (
                  <WjgCard key={item.id} padding="12px" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {item.imagen_url && (
                      <img
                        src={item.imagen_url}
                        alt={item.nombre}
                        style={{ width: '100%', height: '130px', objectFit: 'cover', borderRadius: '8px' }}
                      />
                    )}
                    <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>{item.nombre}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {item.categoria} · Disp: {item.stock_actual}
                    </div>
                    <div style={{ fontWeight: 900, color: 'var(--brand-cyan)', fontSize: '0.96rem' }}>
                      ${item.precio_unitario.toLocaleString('es-CO')} COP
                    </div>
                    <WjgButton
                      variant="cyan"
                      size="sm"
                      leftIcon={<ShoppingCart size={14} />}
                      onClick={() => {
                        setCart(prev => addItemToWaCart(prev, item, 1));
                        toast.success(`${item.nombre} agregado.`);
                      }}
                    >
                      Agregar
                    </WjgButton>
                  </WjgCard>
                ))}
              </div>

              {cart.length > 0 && (
                <WjgCard padding="14px">
                  <div style={{ fontWeight: 800, marginBottom: '8px' }}>Tu carrito ({cart.length} refs)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                    {cart.map(c => (
                      <div key={c.product_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '0.82rem' }}>{c.cantidad}× {c.nombre} — ${c.subtotal.toLocaleString('es-CO')}</span>
                        <WjgButton variant="danger" size="sm" leftIcon={<Trash2 size={12} />} onClick={() => setCart(prev => prev.filter(x => x.product_id !== c.product_id))}>
                          Quitar
                        </WjgButton>
                      </div>
                    ))}
                  </div>
                  <div className="responsive-grid-2" style={{ gap: '10px', marginBottom: '10px' }}>
                    <WjgSelect
                      value={actionIntent}
                      onChange={v => setActionIntent(v as 'PEDIDO_CATALOGO' | 'COTIZACION_CATALOGO')}
                      options={[
                        { value: 'PEDIDO_CATALOGO', label: 'Confirmar compra ahora' },
                        { value: 'COTIZACION_CATALOGO', label: 'Solo cotización' },
                      ]}
                    />
                    <WjgSelect
                      value={deliveryType}
                      onChange={v => setDeliveryType(v as WaDeliveryType)}
                      options={[
                        { value: 'DOMICILIO', label: `Domicilio ($${deliveryCfg.default_fee.toLocaleString('es-CO')})` },
                        { value: 'RECOGER_TIENDA', label: 'Recoger en tienda ($0)' },
                      ]}
                    />
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '1rem', color: 'var(--brand-cyan)' }}>
                    Total estimado: ${totals.total.toLocaleString('es-CO')} COP
                    {totals.freeShippingApplied ? ' (¡Envío gratis!)' : ''}
                  </div>
                </WjgCard>
              )}
            </div>
          )}

          {mode === 'cotizar3d' && (
            <WjgCard padding="16px">
              <div className="responsive-grid-2" style={{ gap: '10px', marginBottom: '12px' }}>
                <WjgSelect
                  value={cat3d}
                  onChange={setCat3d}
                  options={
                    (data?.tarifario_categorias || []).length > 0
                      ? data!.tarifario_categorias.map(c => ({ value: c.slug, label: c.nombre }))
                      : [{ value: 'figuras', label: 'Figuras Coleccionables' }]
                  }
                />
                <WjgTextInput value={desc3d} onChange={setDesc3d} placeholder="Personaje o referencia (ej: Goku SSJ3)" />
                <WjgNumberInput label="Altura aprox. (cm)" value={alturaCm} onChange={setAlturaCm} min={2} max={80} integer />
                <WjgNumberInput label="Cantidad" value={qty3d} onChange={setQty3d} min={1} max={200} integer />
                <WjgSelect
                  value={tec3d}
                  onChange={v => setTec3d(v as 'SLA_RESINA' | 'FDM_FILAMENTO')}
                  options={[
                    { value: 'SLA_RESINA', label: 'Resina UV (Alta definición)' },
                    { value: 'FDM_FILAMENTO', label: 'Filamento FDM' },
                  ]}
                />
                <WjgSelect
                  value={acabado3d}
                  onChange={v => setAcabado3d(v as 'PINTADO' | 'CRUDO')}
                  options={[
                    { value: 'PINTADO', label: 'Pintado a mano' },
                    { value: 'CRUDO', label: 'Sin pintar (Crudo)' },
                  ]}
                />
                <WjgSelect
                  value={tieneStl}
                  onChange={setTieneStl}
                  options={[
                    { value: 'NO', label: 'No tengo archivo STL' },
                    { value: 'SI', label: 'Sí tengo STL / OBJ' },
                  ]}
                />
                <WjgSelect
                  value={urgente3d}
                  onChange={setUrgente3d}
                  options={[
                    { value: 'NO', label: 'Plazo normal' },
                    { value: 'SI', label: 'Urgente (prioridad)' },
                  ]}
                />
              </div>
              <WjgTextInput label="Ciudad" value={city3d} onChange={setCity3d} containerStyle={{ marginBottom: '12px' }} />
              <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--wjg-tone-cyan-bg)', border: '1px solid var(--wjg-tone-cyan-border)' }}>
                <div style={{ fontWeight: 900, fontSize: '1.05rem', color: 'var(--brand-cyan)' }}>
                  Rango preliminar: ${quote3d.rango_min.toLocaleString('es-CO')} – ${quote3d.rango_max.toLocaleString('es-CO')} COP
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Tiempo estimado: {quote3d.tiempo_estimado}. Valor sujeto a revisión técnica del equipo.
                </div>
              </div>
            </WjgCard>
          )}

          {/* Datos de contacto y envío */}
          <WjgCard padding="16px">
            <div style={{ fontWeight: 800, marginBottom: '10px' }}>Tus datos para responderte por WhatsApp</div>
            <div className="responsive-grid-2" style={{ gap: '10px', marginBottom: '10px' }}>
              <WjgTextInput label="Tu nombre" value={customerName} onChange={setCustomerName} />
              <WjgTextInput label="WhatsApp / Celular" value={phone} onChange={setPhone} placeholder="+57 300 123 4567" />
            </div>
            {mode === 'catalogo' && deliveryType === 'DOMICILIO' && (
              <WjgTextInput label="Dirección y barrio/ciudad" value={address} onChange={setAddress} containerStyle={{ marginBottom: '10px' }} />
            )}
            <WjgTextArea label="Notas adicionales (opcional)" value={notes} onChange={setNotes} rows={2} containerStyle={{ marginBottom: '12px' }} />
            {payments.length > 0 && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '12px', background: 'var(--bg-elevated)', padding: '10px', borderRadius: '8px' }}>
                <strong>Medios de pago disponibles:</strong>{' '}
                {payments.map(p => `${p.nombre} (${p.identificador || p.payment_link})`).join(' · ')}
              </div>
            )}
            <WjgButton variant="whatsapp" fullWidth loading={submitting} onClick={handleSubmit}>
              Enviar solicitud al equipo por WhatsApp
            </WjgButton>
          </WjgCard>
        </>
      )}
    </div>
  );
};
