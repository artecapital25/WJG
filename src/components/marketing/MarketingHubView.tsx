import React, { useMemo, useState } from 'react';
import { 
  Megaphone, 
  Share2, 
  Download, 
  Copy, 
  Check, 
  MessageCircle, 
  ShoppingBag, 
  Sparkles, 
  FileSpreadsheet, 
  Tag, 
  Layers,
  HelpCircle,
  Eye,
  Send,
  Wand2,
  Users,
  Settings2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ProductoStock, TarifaTamano, TarifarioCategoria, ConfiguracionTaller } from '../../types';
import { TARIFARIO_CATEGORIAS_INICIALES } from '../../data/initialData';
import { generarTextoListaPreciosOficial } from '../../features/tarifario';
import { UsuarioTaller } from '../../types/usuarios.types';
import { getConfiguredGroupChannels } from '../../services/messaging';
import { WjgMessageDispatcherModal } from '../messaging/WjgMessageDispatcherModal';
import { NanoBananaStudio } from './NanoBananaStudio';
import { WjgBadge, WjgButton, WjgCard, WjgNumberInput, WjgSelect, WjgTextInput } from '../ui';

interface MarketingHubViewProps {
  productosStock: ProductoStock[];
  tarifasTamanos: TarifaTamano[];
  tarifarioCategorias?: TarifarioCategoria[];
  config: ConfiguracionTaller;
  usuarios?: UsuarioTaller[];
  onOpenWhatsAppConfig?: () => void;
  onUpdateProductoStock?: (prod: ProductoStock) => void;
}

type MarketingTab = 'copys' | 'nano-banana' | 'meta-catalog' | 'difusiones';

interface CopyTemplate {
  id: string;
  categoria: 'lanzamiento' | 'tarifario' | 'stock' | 'artesanal' | 'gamer';
  titulo: string;
  descripcion: string;
  generarCopy: (item: { nombre: string; precio: number; tamano?: string; imagen?: string }, telefono: string) => string;
}

const TEMPLATES: CopyTemplate[] = [
  {
    id: 'lanzamiento',
    categoria: 'lanzamiento',
    titulo: '🔥 Lanzamiento / Nueva Figura Coleccionable',
    descripcion: 'Ideal para posts de Instagram, TikTok y estados anunciando un nuevo modelo.',
    generarCopy: (item, tel) => 
`🔥 ¡NUEVA FIGURA COLECCIONABLE EN RESINA 8K! 🔥

Acabamos de terminar esta pieza de "${item.nombre}" con un nivel de micro-detalle alucinante 🎨✨.

📏 Tamaño: ${item.tamano || 'A tu medida (desde 5 cm hasta 12 cm)'}
💎 Calidad: Impresión 3D en resina de ultra-alta definición + acabado artesanal.
💰 Inversión: $${item.precio > 0 ? item.precio.toLocaleString('es-CO') : 'Consulta según tamaño'} COP.

¿Quieres la tuya o tienes en mente otro personaje de anime, cine o videojuegos?
👇 Escríbenos por mensaje directo o toca el enlace en la bio para cotizar en segundos:
📲 WhatsApp oficial: https://wa.me/${tel}?text=${encodeURIComponent(`¡Hola WJGEEKS! Vi la figura de ${item.nombre} y me gustaría cotizarla.`)}

🚀 Envíos a toda Colombia 🇨🇴 | Hecho con pasión geek.
#WJGeeks3D #Impresion3D #Resina8K #Coleccionables #AnimeColombia #GamerColombia #FigurasDeAccion`
  },
  {
    id: 'tarifario',
    categoria: 'tarifario',
    titulo: '📏 Tarifario Oficial por Centímetros (Sin Vueltas)',
    descripcion: 'Comunica precios transparentes y claros para que los clientes coticen al instante.',
    generarCopy: (_item, tel) =>
`📏 ¿CUÁNTO CUESTA TU FIGURA FAVORITA EN RESINA 3D? 📏
En WJGEEKS 3D te lo ponemos fácil y transparente. Precios claros por altura:

✨ 5 cm  ➡️  $50.000 COP
✨ 6 cm  ➡️  $60.000 COP
✨ 7 cm  ➡️  $70.000 COP
✨ 8 cm  ➡️  $80.000 COP
✨ 9 cm  ➡️  $90.000 COP
✨ 10 cm ➡️  $100.000 COP
✨ 11 cm ➡️  $110.000 COP
✨ 12 cm ➡️  $120.000 COP

👉 Solo necesitas enviarnos la foto o imagen de la figura que quieres, nosotros nos encargamos del modelado, impresión en resina 8K y acabados profesionales.

📲 Cotiza la tuya de inmediato aquí:
https://wa.me/${tel}?text=${encodeURIComponent('¡Hola WJGEEKS! Quiero cotizar una figura con el tarifario por centímetros.')}

🇨🇴 Taller en Colombia | Envíos seguros a nivel nacional
#Tarifario3D #WJGeeks #ImpresionEnResina #FigurasPersonalizadas #ColeccionistasColombia`
  },
  {
    id: 'stock',
    categoria: 'stock',
    titulo: '⚡ Entrega Inmediata (Figuras en Stock)',
    descripcion: 'Diseñado para impulsar ventas de piezas ya terminadas y listas para despacho.',
    generarCopy: (item, tel) =>
`⚡ ¡LISTO PARA ENTREGA INMEDIATA! ⚡
Sin tiempos de espera: esta figura está terminada, inspeccionada y lista para salir a tu repisa hoy mismo 📦🚀.

👑 Figura: ${item.nombre}
💰 Precio Especial: $${item.precio.toLocaleString('es-CO')} COP
📍 Disponibilidad: 1 unidad disponible en taller (edición única)

Si te la quieres quedar antes de que alguien más la aparte, escríbenos ya:
📲 Apartar por WhatsApp: https://wa.me/${tel}?text=${encodeURIComponent(`¡Hola WJGEEKS! Quiero apartar la figura en stock: ${item.nombre} por $${item.precio.toLocaleString('es-CO')}.`)}

💳 Recibimos Nequi, Daviplata, Bancolombia y transferencias.
#FigurasEnStock #EntregaInmediata #WJGeeksColombia #Coleccionables`
  },
  {
    id: 'artesanal',
    categoria: 'artesanal',
    titulo: '🎨 Detrás de Cámaras: Del STL a la Obra de Arte',
    descripcion: 'Enfocado en storytelling, el proceso artesanal de curado y pintura minuciosa.',
    generarCopy: (item, tel) =>
`🎨 DEL ARCHIVO DIGITAL AL COLECCIONABLE REAL 🖌️

Cada una de nuestras figuras pasa por un proceso riguroso en nuestro taller:
1️⃣ Modelado y optimización de soportes micrónicos.
2️⃣ Impresión en resina UV de 8K para capturar hasta la textura de la piel o armadura.
3️⃣ Lavado ultrasónico y curado de alta densidad.
4️⃣ Post-procesado y pintura detallada a mano.

Pieza destacada: ${item.nombre} ✨
¿Tienes una idea en la cabeza que sueñas tener en físico?
Nosotros la materializamos.

📲 Habla directamente con nosotros:
https://wa.me/${tel}?text=${encodeURIComponent(`¡Hola WJGEEKS! Vi el proceso de ${item.nombre} y me interesa hacer un proyecto similar.`)}

#BehindTheScenes #ArtesaniaDigital #Modelado3D #EsculturaDigital #PinturaDeMiniaturas`
  },
  {
    id: 'gamer',
    categoria: 'gamer',
    titulo: '🎮 El Regalo Geek Definitivo (Gamer & Anime)',
    descripcion: 'Copy emocional enfocado en regalos de cumpleaños, aniversarios y coleccionismo.',
    generarCopy: (item, tel) =>
`🎮 SORPRENDE CON UN REGALO QUE NUNCA OLVIDARÁ 🎁

Olvídate de regalos comunes. Regala una figura personalizada de su videojuego, anime o personaje favorito:
👉 Calidad coleccionista en resina 3D premium.
👉 Personalización de pose, tamaño y acabados.
👉 Modelo: ${item.nombre} ($${item.precio > 0 ? item.precio.toLocaleString('es-CO') : 'Cotización express'})

¡Hacemos realidad lo que imagines!
Haz tu encargo con anticipación y recíbelo en la puerta de tu casa 🚪📦.

📲 Escríbenos al WhatsApp:
https://wa.me/${tel}?text=${encodeURIComponent(`¡Hola WJGEEKS! Quiero cotizar un regalo personalizado de ${item.nombre}.`)}

#RegalosOriginales #RegalosGamer #AnimeColombia #GeekLife #WJGeeks3D`
  }
];

export const MarketingHubView: React.FC<MarketingHubViewProps> = ({
  productosStock,
  tarifasTamanos,
  tarifarioCategorias = TARIFARIO_CATEGORIAS_INICIALES,
  config,
  usuarios = [],
  onOpenWhatsAppConfig,
  onUpdateProductoStock
}) => {
  const [activeSubTab, setActiveSubTab] = useState<MarketingTab>('copys');

  // Estados de Difusión Directa a Canales de Clientes WhatsApp
  const [broadcastDraft, setBroadcastDraft] = useState<{
    title: string;
    subtitle: string;
    text: string;
    subject: string;
  } | null>(null);
  const [showChannelGuide, setShowChannelGuide] = useState<boolean>(false);
  const [stockPromoId, setStockPromoId] = useState<string>(productosStock[0]?.id || '');

  const allGroupChannels = useMemo(() => getConfiguredGroupChannels(config), [config]);
  const clientChannels = useMemo(
    () => allGroupChannels.filter(c => c.audiencia === 'clientes'),
    [allGroupChannels]
  );
  const defaultBroadcastChannel = clientChannels[0]?.id || 'general';

  // Estados del Generador de Copys
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('lanzamiento');
  const [itemType, setItemType] = useState<'stock' | 'tarifario' | 'personalizado'>('stock');
  const [selectedStockId, setSelectedStockId] = useState<string>(productosStock[0]?.id || '');
  const [selectedTamanoCm, setSelectedTamanoCm] = useState<number>(8);
  const [customNombre, setCustomNombre] = useState<string>('Goku Ultra Instinto 10cm');
  const [customPrecio, setCustomPrecio] = useState<number>(100000);
  const [copyGenerado, setCopyGenerado] = useState<string>('');
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);

  // Estados del Exportador Meta Commerce
  const [incluirStockEnFeed, setIncluirStockEnFeed] = useState<boolean>(true);
  const [incluirTarifarioEnFeed, setIncluirTarifarioEnFeed] = useState<boolean>(true);

  const telefonoOficial = config.telefono_contacto?.replace(/[^0-9]/g, '') || '573202796115';

  // Obtener item seleccionado para el copy
  const getItemData = () => {
    if (itemType === 'stock') {
      const prod = productosStock.find(p => p.id === selectedStockId);
      if (prod) {
        return {
          nombre: prod.nombre,
          precio: prod.precio_unitario,
          tamano: prod.dimensiones || 'Escala estándar',
          imagen: prod.imagen_url
        };
      }
    } else if (itemType === 'tarifario') {
      const tarifa = tarifasTamanos.find(t => (t.altura_cm || t.cm) === selectedTamanoCm);
      const precio = tarifa ? (tarifa.precio_sugerido || tarifa.precio_cop || (selectedTamanoCm * 10000)) : selectedTamanoCm * 10000;
      return {
        nombre: `Figura Personalizada (${selectedTamanoCm} cm)`,
        precio: precio,
        tamano: `${selectedTamanoCm} cm de altura`,
        imagen: ''
      };
    }
    return {
      nombre: customNombre,
      precio: customPrecio,
      tamano: 'Medida personalizada',
      imagen: ''
    };
  };

  // Actualizar copy cuando cambian los inputs
  React.useEffect(() => {
    if (selectedTemplateId === 'tarifario') {
      const categoriasActivas =
        tarifarioCategorias.length > 0 ? tarifarioCategorias : TARIFARIO_CATEGORIAS_INICIALES;
      setCopyGenerado(generarTextoListaPreciosOficial(categoriasActivas, tarifasTamanos, config));
      return;
    }
    const template = TEMPLATES.find(t => t.id === selectedTemplateId) || TEMPLATES[0];
    const data = getItemData();
    const texto = template.generarCopy(data, telefonoOficial);
    setCopyGenerado(texto);
  }, [
    selectedTemplateId,
    itemType,
    selectedStockId,
    selectedTamanoCm,
    customNombre,
    customPrecio,
    telefonoOficial,
    productosStock,
    tarifasTamanos,
    tarifarioCategorias,
    config
  ]);

  // Copiar al portapapeles
  const handleCopyClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSuccess(true);
    confetti({
      particleCount: 25,
      spread: 50,
      origin: { y: 0.85 }
    });
    setTimeout(() => setCopiedSuccess(false), 2500);
  };

  // Generar y descargar archivo CSV para Meta Commerce Manager
  const handleDownloadMetaCSV = () => {
    const rows: string[][] = [
      // Encabezados estándar de Meta Commerce Manager / Google Product Feed
      [
        'id',
        'title',
        'description',
        'availability',
        'condition',
        'price',
        'link',
        'image_link',
        'brand',
        'google_product_category',
        'fb_product_category'
      ]
    ];

    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://wjgeeks3d.com';

    // 1. Productos de Stock
    if (incluirStockEnFeed) {
      productosStock.forEach(p => {
        const id = `WJG-STOCK-${p.codigo || p.id}`;
        const title = p.nombre;
        const description = (p.descripcion || `Figura coleccionable en resina 3D ultra-detallada. Categoría: ${p.categoria}. Dimensiones: ${p.dimensiones || 'N/A'}. Disponible para entrega inmediata en Colombia.`)
          .replace(/"/g, '""');
        const availability = (p.stock_actual && p.stock_actual > 0) ? 'in stock' : 'out of stock';
        const condition = 'new';
        const price = `${p.precio_unitario} COP`;
        const link = `${baseUrl}/?tab=stock&id=${p.id}`;
        const imageLink = p.imagen_url || `${baseUrl}/wjg_logo_vector.svg`;
        const brand = 'WJGEEKS 3D';
        const googleCat = 'Arts & Entertainment > Hobbies & Creative Arts > Model Making';
        const fbCat = 'toys & games > action figures & figurines';

        rows.push([
          `"${id}"`,
          `"${title.replace(/"/g, '""')}"`,
          `"${description}"`,
          `"${availability}"`,
          `"${condition}"`,
          `"${price}"`,
          `"${link}"`,
          `"${imageLink}"`,
          `"${brand}"`,
          `"${googleCat}"`,
          `"${fbCat}"`
        ]);
      });
    }

    // 2. Opciones de Tarifario Estándar por cm
    if (incluirTarifarioEnFeed) {
      const tarifasOrdenadas = [...tarifasTamanos].sort((a, b) => (a.altura_cm || a.cm || 0) - (b.altura_cm || b.cm || 0));
      tarifasOrdenadas.forEach(t => {
        const altura = t.altura_cm || t.cm || 5;
        const precioVal = t.precio_sugerido || t.precio_cop || (altura * 10000);
        const id = `WJG-TARIFA-${altura}CM`;
        const title = `Figura 3D en Resina (${altura} cm de altura) - WJGEEKS`;
        const description = `Impresión 3D personalizada en resina UV de alta resolución (8K) para figuras de anime, videojuegos o cine de ${altura} cm de altura. Fabricado en Colombia por WJGEEKS 3D PRO.`;
        const availability = 'order';
        const condition = 'new';
        const price = `${precioVal} COP`;
        const link = `${baseUrl}/?tab=cotizador&cm=${altura}`;
        const imageLink = `${baseUrl}/wjg_logo_vector.svg`;
        const brand = 'WJGEEKS 3D';
        const googleCat = 'Arts & Entertainment > Hobbies & Creative Arts > Model Making';
        const fbCat = 'toys & games > action figures & figurines';

        rows.push([
          `"${id}"`,
          `"${title.replace(/"/g, '""')}"`,
          `"${description.replace(/"/g, '""')}"`,
          `"${availability}"`,
          `"${condition}"`,
          `"${price}"`,
          `"${link}"`,
          `"${imageLink}"`,
          `"${brand}"`,
          `"${googleCat}"`,
          `"${fbCat}"`
        ]);
      });
    }

    // Convertir a texto CSV con delimitador de coma y BOM UTF-8 para compatibilidad con Excel y Meta
    const csvContent = '\uFEFF' + rows.map(r => r.join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wjg_meta_commerce_catalog_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    confetti({
      particleCount: 35,
      spread: 60,
      origin: { y: 0.7 }
    });
  };

  const totalProductosEnFeed = (incluirStockEnFeed ? productosStock.length : 0) + (incluirTarifarioEnFeed ? tarifasTamanos.length : 0);
  const valorTotalInventarioStock = productosStock.reduce((acc, p) => acc + (p.precio_unitario * (p.stock_actual || 1)), 0);

  return (
    <div style={{ padding: '16px 20px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header Superior del Marketing Hub */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        marginBottom: '20px',
        padding: '20px',
        background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.12), rgba(56, 189, 248, 0.08))',
        borderRadius: '16px',
        border: '1px solid rgba(168, 85, 247, 0.25)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #a855f7, #38bdf8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 15px rgba(168, 85, 247, 0.4)'
          }}>
            <Megaphone size={26} color="#fff" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              Marketing & Meta Commerce Hub
              <span style={{
                fontSize: '0.65rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '9999px',
                background: 'var(--wjg-tone-cyan-bg)',
                color: 'var(--brand-cyan)',
                border: '1px solid var(--wjg-tone-cyan-border)'
              }}>
                Instagram & WhatsApp
              </span>
            </h1>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Genera copys de alta conversión para redes y exporta tu catálogo a Instagram Shopping y WhatsApp Business Catalog.
            </p>
          </div>
        </div>

        {/* Línea Comercial WhatsApp */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px 14px',
          background: 'var(--wjg-tone-success-bg)',
          border: '1px solid var(--wjg-tone-success-border)',
          borderRadius: '10px'
        }}>
          <MessageCircle size={18} color="var(--wjg-tone-success-text)" />
          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--wjg-tone-success-text)', fontWeight: 600 }}>Línea Oficial WhatsApp</div>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', fontWeight: 700 }}>+{telefonoOficial}</div>
          </div>
        </div>
      </div>

      {/* Pestañas de Navegación del Módulo en Cuadrícula Ordenada */}
      <div className="subtabs-grid-mobile" style={{
        marginBottom: '20px',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '8px'
      }}>
        <button
          onClick={() => setActiveSubTab('copys')}
          style={{
            padding: '10px 18px',
            borderRadius: '10px',
            border: activeSubTab === 'copys' ? '1px solid var(--wjg-tone-purple-border)' : '1px solid transparent',
            background: activeSubTab === 'copys' ? 'var(--wjg-tone-purple-bg)' : 'transparent',
            color: activeSubTab === 'copys' ? 'var(--wjg-tone-purple-text)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s ease'
          }}
        >
          <Sparkles size={16} />
          <span>Generador de Copys Redes</span>
        </button>

        <button
          onClick={() => setActiveSubTab('nano-banana')}
          style={{
            padding: '10px 18px',
            borderRadius: '10px',
            border: activeSubTab === 'nano-banana' ? '1px solid var(--wjg-tone-cyan-border)' : '1px solid transparent',
            background: activeSubTab === 'nano-banana' ? 'var(--wjg-tone-cyan-bg)' : 'transparent',
            color: activeSubTab === 'nano-banana' ? 'var(--brand-cyan)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s ease'
          }}
        >
          <Wand2 size={16} color="var(--brand-cyan)" />
          <span>🎨 Estudio IA Nano Banana</span>
          <span style={{
            fontSize: '0.68rem',
            fontWeight: 800,
            padding: '2px 6px',
            borderRadius: '6px',
            background: 'linear-gradient(135deg, #0ea5e9, #38bdf8)',
            color: '#000'
          }}>
            Nuevo
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('meta-catalog')}
          style={{
            padding: '10px 18px',
            borderRadius: '10px',
            border: activeSubTab === 'meta-catalog' ? '1px solid var(--wjg-tone-cyan-border)' : '1px solid transparent',
            background: activeSubTab === 'meta-catalog' ? 'var(--wjg-tone-cyan-bg)' : 'transparent',
            color: activeSubTab === 'meta-catalog' ? 'var(--brand-cyan)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s ease'
          }}
        >
          <FileSpreadsheet size={16} />
          <span>Catálogo Meta / Instagram CSV</span>
          <span style={{
            fontSize: '0.7rem',
            padding: '2px 6px',
            borderRadius: '6px',
            background: 'var(--wjg-tone-cyan-bg)',
            color: 'var(--brand-cyan)',
            border: '1px solid var(--wjg-tone-cyan-border)'
          }}>
            {totalProductosEnFeed}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('difusiones')}
          style={{
            padding: '10px 18px',
            borderRadius: '10px',
            border: activeSubTab === 'difusiones' ? '1px solid var(--wjg-tone-success-border)' : '1px solid transparent',
            background: activeSubTab === 'difusiones' ? 'var(--wjg-tone-success-bg)' : 'transparent',
            color: activeSubTab === 'difusiones' ? 'var(--wjg-tone-success-text)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s ease'
          }}
        >
          <Share2 size={16} />
          <span>Campañas & Difusión WhatsApp</span>
        </button>
      </div>

      {/* CONTENIDO 1: GENERADOR DE COPYS REDES */}
      {activeSubTab === 'copys' && (
        <div className="marketing-layout-grid vertical-stack-mobile">
          {/* Panel Izquierdo: Configuración del Copy */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag size={18} color="var(--brand-cyan)" />
              1. Selecciona la Plantilla de Campaña
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {TEMPLATES.map(tpl => {
                const isSelected = tpl.id === selectedTemplateId;
                return (
                  <button
                    key={tpl.id}
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      background: isSelected ? 'var(--wjg-tone-purple-bg)' : 'var(--bg-elevated)',
                      border: isSelected ? '1px solid var(--wjg-tone-purple-border)' : '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: isSelected ? 'var(--wjg-tone-purple-text)' : 'var(--text-main)' }}>
                      {tpl.titulo}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                      {tpl.descripcion}
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '4px 0' }} />

            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShoppingBag size={18} color="var(--wjg-tone-warning-text)" />
              2. Datos del Producto o Figura
            </h2>

            {/* Selector de Tipo de Producto */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setItemType('stock')}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: itemType === 'stock' ? '1px solid var(--wjg-tone-success-border)' : '1px solid var(--border-subtle)',
                  background: itemType === 'stock' ? 'var(--wjg-tone-success-bg)' : 'transparent',
                  color: itemType === 'stock' ? 'var(--wjg-tone-success-text)' : 'var(--text-muted)'
                }}
              >
                📦 De Stock ({productosStock.length})
              </button>
              <button
                type="button"
                onClick={() => setItemType('tarifario')}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: itemType === 'tarifario' ? '1px solid var(--wjg-tone-cyan-border)' : '1px solid var(--border-subtle)',
                  background: itemType === 'tarifario' ? 'var(--wjg-tone-cyan-bg)' : 'transparent',
                  color: itemType === 'tarifario' ? 'var(--brand-cyan)' : 'var(--text-muted)'
                }}
              >
                📏 Por cm (Tarifario)
              </button>
              <button
                type="button"
                onClick={() => setItemType('personalizado')}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: itemType === 'personalizado' ? '1px solid var(--wjg-tone-purple-border)' : '1px solid var(--border-subtle)',
                  background: itemType === 'personalizado' ? 'var(--wjg-tone-purple-bg)' : 'transparent',
                  color: itemType === 'personalizado' ? 'var(--wjg-tone-purple-text)' : 'var(--text-muted)'
                }}
              >
                ✏️ Libre
              </button>
            </div>

            {/* Sub-formulario dinámico según tipo */}
            {itemType === 'stock' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  Selecciona la figura en stock:
                </label>
                <WjgSelect
                  value={selectedStockId}
                  onChange={setSelectedStockId}
                  searchPlaceholder="Buscar figura en stock..."
                  options={productosStock.map(p => ({
                    value: p.id,
                    label: p.nombre,
                    subtitle: `$${p.precio_unitario.toLocaleString('es-CO')} COP • Stock: ${p.stock_actual || 1}`,
                  }))}
                />
              </div>
            )}

            {itemType === 'tarifario' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  Altura oficial en centímetros:
                </label>
                <div className="mobile-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                  {tarifasTamanos.map(t => {
                    const altura = t.altura_cm || t.cm || 5;
                    const precioVal = t.precio_sugerido || t.precio_cop || (altura * 10000);
                    const isSel = selectedTamanoCm === altura;
                    return (
                      <button
                        key={t.id || altura}
                        type="button"
                        onClick={() => setSelectedTamanoCm(altura)}
                        style={{
                          padding: '8px 4px',
                          borderRadius: '8px',
                          border: isSel ? '1px solid var(--brand-cyan)' : '1px solid var(--border-subtle)',
                          background: isSel ? 'var(--wjg-tone-cyan-bg)' : 'var(--bg-elevated)',
                          color: isSel ? 'var(--brand-cyan)' : 'var(--text-main)',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {altura} cm
                        <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                          ${(precioVal / 1000).toFixed(0)}k
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {itemType === 'personalizado' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <WjgTextInput
                  label="Nombre del Personaje / Modelo:"
                  value={customNombre}
                  onChange={setCustomNombre}
                  placeholder="Ej. Batman Que Ríe 12cm"
                />
                <WjgNumberInput
                  label="Precio estimado en COP:"
                  unit="COP"
                  min={0}
                  step="any"
                  value={customPrecio}
                  onChange={setCustomPrecio}
                />
              </div>
            )}
          </div>

          {/* Panel Derecho: Vista Previa y Acciones del Copy */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Eye size={18} color="var(--wjg-tone-purple-text)" />
                Copy Optimizado con Enlace Directo
              </h2>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {copyGenerado.length} caracteres
              </span>
            </div>

            <textarea
              value={copyGenerado}
              onChange={e => setCopyGenerado(e.target.value)}
              rows={16}
              style={{
                width: '100%',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--wjg-tone-purple-border)',
                borderRadius: '12px',
                padding: '14px',
                color: 'var(--text-main)',
                fontSize: '0.84rem',
                lineHeight: '1.5',
                fontFamily: 'var(--font-body)',
                resize: 'vertical'
              }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <WjgButton
                variant={copiedSuccess ? 'save' : 'primary'}
                onClick={() => handleCopyClipboard(copyGenerado)}
                leftIcon={copiedSuccess ? <Check size={16} /> : <Copy size={16} />}
                style={{ flex: 1, minWidth: '160px' }}
              >
                {copiedSuccess ? '¡Copiado al Portapapeles!' : 'Copiar Texto Completo'}
              </WjgButton>

              <WjgButton
                variant="whatsapp"
                onClick={() =>
                  setBroadcastDraft({
                    title: 'Difundir Copy a Canal de Clientes',
                    subtitle: clientChannels.length > 0
                      ? `Canal sugerido: ${clientChannels[0].nombre}`
                      : 'Selecciona el grupo/canal destino de WhatsApp',
                    text: copyGenerado,
                    subject: `Campaña WJGEEKS 3D: ${getItemData().nombre}`,
                  })
                }
                leftIcon={<Megaphone size={15} />}
                title="Enviar directamente al grupo/canal de clientes en WhatsApp"
              >
                Difundir a Canal WhatsApp
              </WjgButton>

              <WjgButton
                variant="secondary"
                onClick={() => {
                  const url = `https://wa.me/${telefonoOficial}?text=${encodeURIComponent(copyGenerado)}`;
                  window.open(url, '_blank');
                }}
                leftIcon={<Send size={15} />}
                title="Abrir WhatsApp web (wa.me) con el copy pre-escrito"
              >
                Abrir wa.me
              </WjgButton>
            </div>

            <WjgButton
              variant="cyan"
              fullWidth
              onClick={() => setActiveSubTab('nano-banana')}
              leftIcon={<Wand2 size={16} />}
              style={{ fontWeight: 800, padding: '12px' }}
            >
              🎨 Crear Imagen para este Post con Nano Banana
            </WjgButton>

            <div style={{
              background: 'rgba(56, 189, 248, 0.06)',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderRadius: '10px',
              padding: '10px 14px',
              fontSize: '0.78rem',
              color: 'var(--text-muted)',
              lineHeight: '1.4'
            }}>
              💡 <strong style={{ color: 'var(--text-main)' }}>Consejo WJGEEKS:</strong> Puedes publicar este texto en el pie de foto de tus Reels o posts de Instagram. El enlace de WhatsApp abre una conversación directa con tu línea <strong style={{ color: 'var(--brand-cyan)' }}>+{telefonoOficial}</strong> con el mensaje ya pre-escrito.
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO 2: ESTUDIO IA NANO BANANA (IMÁGENES PARA INSTAGRAM & WHATSAPP) */}
      {activeSubTab === 'nano-banana' && (
        <NanoBananaStudio
          productosStock={productosStock}
          tarifasTamanos={tarifasTamanos}
          config={config}
          onUpdateProductoStock={onUpdateProductoStock}
          initialProducto={itemType === 'stock' ? productosStock.find(p => p.id === selectedStockId) : null}
        />
      )}

      {/* CONTENIDO 3: EXPORTADOR CATÁLOGO META / INSTAGRAM */}
      {activeSubTab === 'meta-catalog' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Tarjetas de Métricas de Catálogo */}
          <div className="vertical-stack-mobile" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '14px'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                background: 'rgba(56, 189, 248, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ShoppingBag size={22} color="var(--brand-cyan)" />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Items para Meta Catalog</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>{totalProductosEnFeed} productos</div>
              </div>
            </div>

            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '14px'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                background: 'var(--wjg-tone-success-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Tag size={22} color="var(--wjg-tone-success-text)" />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Valor Comercial en Stock</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--wjg-tone-success-text)' }}>
                  ${valorTotalInventarioStock.toLocaleString('es-CO')} COP
                </div>
              </div>
            </div>

            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '14px'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                background: 'var(--wjg-tone-purple-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Layers size={22} color="var(--wjg-tone-purple-text)" />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tarifas Estándar por cm</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--wjg-tone-purple-text)' }}>
                  {tarifasTamanos.length} tamaños (5 - 12 cm)
                </div>
              </div>
            </div>
          </div>

          {/* Panel de Descarga del Feed CSV */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '16px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px'
          }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  Exportador de Catálogo para Meta Commerce Manager
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                  Genera el archivo CSV con la especificación requerida por Meta para sincronizar la tienda de Instagram Shopping y WhatsApp Catalog.
                </p>
              </div>

              <WjgButton
                type="button"
                variant="primary"
                leftIcon={<Download size={18} />}
                onClick={handleDownloadMetaCSV}
              >
                Descargar Catálogo CSV
              </WjgButton>
            </div>

            {/* Opciones de Inclusión */}
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '20px',
              padding: '14px 18px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px'
            }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-main)' }}>
                <input
                  type="checkbox"
                  checked={incluirStockEnFeed}
                  onChange={e => setIncluirStockEnFeed(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--brand-cyan)' }}
                />
                <span>Incluir productos en stock físico ({productosStock.length} items)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-main)' }}>
                <input
                  type="checkbox"
                  checked={incluirTarifarioEnFeed}
                  onChange={e => setIncluirTarifarioEnFeed(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--brand-cyan)' }}
                />
                <span>Incluir opciones del tarifario oficial por centímetros ({tarifasTamanos.length} tamaños)</span>
              </label>
            </div>

            {/* Pasos para importar en Meta Business Suite */}
            <div style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--wjg-tone-cyan-border)',
              borderRadius: '12px',
              padding: '18px 20px'
            }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--brand-cyan)', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <HelpCircle size={17} />
                Guía Paso a Paso para Meta Business Suite en Colombia (Línea Claro & @WJGEEKS3D)
              </h4>
              <ol style={{ margin: 0, paddingLeft: '20px', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.6', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <li>
                  <strong style={{ color: 'var(--text-main)' }}>1. Línea Operativa Claro Colombia:</strong> Consigue una SIM Prepago o Pospago de Claro asignada exclusivamente a WJGEEKS (+57 320 2796115). Regístrala en la app <em>Mi Claro</em> para proteger la titularidad. Instala <strong>WhatsApp Business</strong> en tu celular con este número y añade tu logo, catálogo y horarios.
                </li>
                <li>
                  <strong style={{ color: 'var(--text-main)' }}>2. Meta Business Suite & Fanpage:</strong> Ingresa desde el computador a <a href="https://business.facebook.com" target="_blank" rel="noreferrer" style={{ color: 'var(--brand-cyan)', textDecoration: 'underline' }}>business.facebook.com</a> con tu Facebook personal y crea la cuenta empresarial <strong>WJGEEKS 3D PRO</strong> con su Fan Page oficial.
                </li>
                <li>
                  <strong style={{ color: 'var(--text-main)' }}>3. Vincular Instagram (@WJGEEKS3D):</strong> En la app móvil de Instagram, ve a <em>Configuración ➔ Cuenta ➔ Cambiar a cuenta profesional / creador</em>, y conéctala con la Fan Page de Facebook de WJGEEKS.
                </li>
                <li>
                  <strong style={{ color: 'var(--text-main)' }}>4. Descargar Catálogo CSV:</strong> Haz clic en el botón superior <strong>"Descargar Catálogo CSV"</strong> para obtener todos los productos y tarifas formateados bajo el estándar oficial de Meta.
                </li>
                <li>
                  <strong style={{ color: 'var(--text-main)' }}>5. Cargar en Commerce Manager:</strong> En Meta Business Suite, dirígete a <strong style={{ color: 'var(--brand-cyan)' }}>Administrador de Ventas (Commerce Manager) &gt; Catálogos &gt; Orígenes de datos &gt; Subir archivo de datos</strong> y selecciona el archivo CSV.
                </li>
                <li>
                  <strong style={{ color: 'var(--text-main)' }}>6. Etiquetar en Anuncios y Posts:</strong> Al crear historias, publicaciones o anuncios en Meta Ads Manager, presiona <em>"Etiquetar Productos"</em>. Tus clientes podrán tocar cualquier figura y cotizar de inmediato en COP.
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO 4: DIFUSIONES Y WHATSAPP MARKETING */}
      {activeSubTab === 'difusiones' && (() => {
        const difusionNovedadesText = `¡Hola! 👋 Te saludamos desde el taller de WJGEEKS 3D PRO.

Tenemos nuevas figuras listas y cupos abiertos para impresión personalizada en resina 8K para esta semana 🚀.

Si tienes en mente algún personaje de anime, Marvel, DC, videojuegos o tu propio avatar, solo envíanos una foto y te enviamos la cotización de inmediato 🎨✨.

👇 Escríbenos aquí para apartar tu pedido:
https://wa.me/${telefonoOficial}?text=${encodeURIComponent('¡Hola WJGEEKS! Quiero cotizar una figura para esta semana.')}`;

        const difusionFinSemanaText = `⚡ ¡PROMO FIN DE SEMANA EN WJGEEKS 3D! ⚡

Este fin de semana tenemos figuras seleccionadas en stock listas para despacho inmediato en Colombia 🇨🇴📦.

Sin esperas de producción: pides hoy y despachamos de inmediato.

👑 Consulta el catálogo disponible en WhatsApp tocando aquí:
https://wa.me/${telefonoOficial}?text=${encodeURIComponent('¡Hola WJGEEKS! Me gustaría ver las figuras disponibles en stock de este fin de semana.')}

¡Cupos limitados por modelo!`;

        const prodStockSel =
          productosStock.find(p => p.id === stockPromoId) || productosStock[0];

        const stockPromoText = prodStockSel
          ? `🔥 ¡FIGURA DISPONIBLE EN VITRINA WJGEEKS 3D! 🔥

✨ Pieza: ${prodStockSel.nombre}
📏 Detalle: ${prodStockSel.dimensiones || prodStockSel.categoria || 'Resina 8K + Pintura artesanal'}
💰 Precio especial: $${prodStockSel.precio_unitario.toLocaleString('es-CO')} COP
📦 Disponibles en taller: ${prodStockSel.stock_actual || 1} und(s)

👇 Apártala de inmediato por WhatsApp:
https://wa.me/${telefonoOficial}?text=${encodeURIComponent(`¡Hola WJGEEKS! Quiero apartar la figura en stock: ${prodStockSel.nombre}`)}`
          : 'Agrega productos en Vitrina / Stock para generar anuncios automáticos desde inventario.';

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Banner de Canales WhatsApp para Clientes + Guía VIP */}
            <WjgCard>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <Users size={18} color="var(--wjg-tone-success-text)" />
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      Canales de Difusión WhatsApp (Audiencia: Clientes)
                    </h3>
                    {clientChannels.length > 0 ? (
                      clientChannels.map(ch => (
                        <WjgBadge key={ch.id} variant="success">
                          {ch.nombre}
                        </WjgBadge>
                      ))
                    ) : (
                      <WjgBadge variant="warning">
                        Sin grupo de clientes configurado (usará canal fallback)
                      </WjgBadge>
                    )}
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Envía promociones, cupos semanales o lanzamientos de Stock directo al grupo VIP de clientes sin salir de WJGEEKS.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <WjgButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowChannelGuide(prev => !prev)}
                    rightIcon={showChannelGuide ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  >
                    ¿Cómo crear grupo VIP de clientes?
                  </WjgButton>
                  {onOpenWhatsAppConfig && (
                    <WjgButton
                      size="sm"
                      variant="cyan"
                      leftIcon={<Settings2 size={14} />}
                      onClick={onOpenWhatsAppConfig}
                    >
                      Gestionar Grupos / Canales
                    </WjgButton>
                  )}
                </div>
              </div>

              {showChannelGuide && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--wjg-tone-cyan-border)',
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                    lineHeight: 1.55,
                  }}
                >
                  <strong style={{ color: 'var(--brand-cyan)', display: 'block', marginBottom: '6px' }}>
                    Guía Rápida: Canal VIP / Difusión de Clientes en 4 Pasos
                  </strong>
                  <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <li>
                      En el WhatsApp de la línea oficial (<strong>+{telefonoOficial}</strong>), crea un grupo llamado p. ej. <strong>"Clientes VIP / Novedades WJGEEKS 3D"</strong> y en ajustes del grupo activa <em>Enviar mensajes → Solo administradores</em>.
                    </li>
                    <li>
                      Abre <strong>Gestionar Grupos / Canales</strong> (arriba) y presiona <strong>Cargar grupos de mi WhatsApp</strong> para traer el listado real de grupos conectados.
                    </li>
                    <li>
                      Crea o edita un canal personalizado asignándole audiencia <strong>Clientes</strong> y vincula el JID de tu grupo VIP.
                    </li>
                    <li>
                      Usa cualquiera de los botones <strong>Difundir a Canal WhatsApp</strong> abajo para publicar anuncios con confirmación real vía Gateway.
                    </li>
                  </ol>
                </div>
              )}
            </WjgCard>

            <div className="marketing-layout-grid vertical-stack-mobile">
              {/* Difusión 1: Novedades del Mes */}
              <div style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '16px',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <WjgBadge variant="cyan">Difusión 1</WjgBadge>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Clientes Frecuentes</span>
                  </div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 10px 0' }}>
                    📣 Novedades & Figuras del Mes
                  </h3>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: '1.5', whiteSpace: 'pre-line', background: 'var(--bg-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    {difusionNovedadesText}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <WjgButton
                    variant="whatsapp"
                    size="sm"
                    style={{ flex: 1 }}
                    leftIcon={<Megaphone size={14} />}
                    onClick={() =>
                      setBroadcastDraft({
                        title: 'Difundir: Novedades & Figuras del Mes',
                        subtitle: 'Anuncio comercial para grupo/canal de clientes',
                        text: difusionNovedadesText,
                        subject: '📣 Novedades & Figuras del Mes — WJGEEKS 3D PRO',
                      })
                    }
                  >
                    Difundir al Canal WhatsApp
                  </WjgButton>
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<Copy size={14} />}
                    onClick={() => handleCopyClipboard(difusionNovedadesText)}
                  >
                    Copiar
                  </WjgButton>
                </div>
              </div>

              {/* Difusión 2: Promoción Fin de Semana */}
              <div style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '16px',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <WjgBadge variant="warning">Difusión 2</WjgBadge>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Fin de Semana</span>
                  </div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 10px 0' }}>
                    ⚡ Fin de Semana Geek (Stock Express)
                  </h3>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: '1.5', whiteSpace: 'pre-line', background: 'var(--bg-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    {difusionFinSemanaText}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <WjgButton
                    variant="whatsapp"
                    size="sm"
                    style={{ flex: 1 }}
                    leftIcon={<Megaphone size={14} />}
                    onClick={() =>
                      setBroadcastDraft({
                        title: 'Difundir: Fin de Semana Geek (Stock Express)',
                        subtitle: 'Anuncio comercial para grupo/canal de clientes',
                        text: difusionFinSemanaText,
                        subject: '⚡ Promo Fin de Semana Geek — WJGEEKS 3D PRO',
                      })
                    }
                  >
                    Difundir al Canal WhatsApp
                  </WjgButton>
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<Copy size={14} />}
                    onClick={() => handleCopyClipboard(difusionFinSemanaText)}
                  >
                    Copiar
                  </WjgButton>
                </div>
              </div>

              {/* Difusión 3: Lanzamiento / Promoción desde Inventario de Stock */}
              <div style={{
                background: 'var(--bg-card)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '16px',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <WjgBadge variant="success">Difusión 3 · Stock</WjgBadge>
                    <span style={{ fontSize: '0.72rem', color: 'var(--wjg-tone-success-text)' }}>Entrega Inmediata</span>
                  </div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 10px 0' }}>
                    🛍️ Lanzamiento Rápido de Figura en Stock
                  </h3>
                  {productosStock.length > 0 && (
                    <div style={{ marginBottom: '10px' }}>
                      <WjgSelect
                        compact
                        value={prodStockSel?.id || ''}
                        onChange={setStockPromoId}
                        searchPlaceholder="Elegir figura de vitrina..."
                        options={productosStock.map(p => ({
                          value: p.id,
                          label: p.nombre,
                          subtitle: `$${p.precio_unitario.toLocaleString('es-CO')} · Stock: ${p.stock_actual || 0}`,
                        }))}
                      />
                    </div>
                  )}
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: '1.5', whiteSpace: 'pre-line', background: 'var(--bg-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    {stockPromoText}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <WjgButton
                    variant="whatsapp"
                    size="sm"
                    style={{ flex: 1 }}
                    disabled={!prodStockSel}
                    leftIcon={<Megaphone size={14} />}
                    onClick={() =>
                      setBroadcastDraft({
                        title: `Difundir Figura: ${prodStockSel?.nombre || ''}`,
                        subtitle: 'Lanzamiento directo de inventario en vitrina a clientes',
                        text: stockPromoText,
                        subject: `🔥 Disponible en Stock: ${prodStockSel?.nombre || 'WJGEEKS 3D'}`,
                      })
                    }
                  >
                    Difundir Figura al Canal
                  </WjgButton>
                  <WjgButton
                    variant="secondary"
                    size="sm"
                    disabled={!prodStockSel}
                    leftIcon={<Copy size={14} />}
                    onClick={() => handleCopyClipboard(stockPromoText)}
                  >
                    Copiar
                  </WjgButton>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <WjgMessageDispatcherModal
        isOpen={Boolean(broadcastDraft)}
        onClose={() => setBroadcastDraft(null)}
        title={broadcastDraft?.title || 'Difundir Campaña por WhatsApp'}
        subtitle={broadcastDraft?.subtitle || 'Envío directo a tu grupo o canal de difusión de clientes'}
        context="general"
        moduloActividad="general"
        defaultTargetMode="grupo"
        defaultGroupChannel={defaultBroadcastChannel}
        initialWhatsAppText={broadcastDraft?.text || ''}
        initialEmailSubject={broadcastDraft?.subject || 'Campaña WJGEEKS 3D PRO'}
        emailType="alerta_equipo"
        usuarios={usuarios}
        config={config}
        primaryButtonLabel="Difundir Ahora"
      />
    </div>
  );
};
