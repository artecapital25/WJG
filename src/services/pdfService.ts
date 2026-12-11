import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Cotizacion, CuentaCobro, ConfiguracionTaller, PiezaCotizada, Personal, TarifaTamano, TarifarioCategoria } from '../types';
import { VentaExpress } from '../types/pos';
import { normalizeVentaItems, summarizeVentaItems } from '../utils/posItemsHelper';
import type { ExecutiveKpiReport } from '../utils/executiveKpiHelper';
import {
  ROLES_PLAYBOOK,
  WORKFLOW_DIAGRAMS
} from '../features/manual/data/manualWorkflowsData';
import { tarifaPerteneceACategoria } from '../features/tarifario/utils/tarifarioHelpers';
import { LEYENDA_IVA_CERO } from '../features/cotizador/utils/pricingCalculator';
import {
  buildPdfTermsLines,
  buildShortHabeasDataClause,
  formatIdentidadLegalLine,
  resolveLegalEmpresaInfo
} from '../features/legal/legalContent';
import { generateCotizacionWhatsAppUrl, generateCuentaCobroWhatsAppUrl } from './whatsappService';
import { resolveOperatorDisplayName } from './cotizadorInternalShareService';

let cachedLogoDataUrl: string | null = null;

/**
 * Obtiene el logotipo vectorial de WJGEEKS 3D rasterizado como Data URL PNG de alta resolución.
 * Se cachea en memoria para que la generación de PDFs sea ultrarrápida.
 */
export async function getLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  if (typeof window === 'undefined') return null;

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'Anonymous';

      const timer = setTimeout(() => {
        resolve(null);
      }, 1500);

      img.onload = () => {
        clearTimeout(timer);
        try {
          const canvas = document.createElement('canvas');
          const size = 512;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, size, size);
            cachedLogoDataUrl = canvas.toDataURL('image/png');
            resolve(cachedLogoDataUrl);
          } else {
            resolve(null);
          }
        } catch (e) {
          console.warn('No se pudo rasterizar el logo para PDF:', e);
          resolve(null);
        }
      };

      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };

      img.src = '/wjg_logo_vector.svg';
    } catch {
      resolve(null);
    }
  });
}

// Pre-cargar logo en memoria en cuanto se cargue el módulo en el navegador
if (typeof window !== 'undefined') {
  getLogoDataUrl().catch(() => {});
}

export function crearDocPDFCotizacion(
  cotizacion: Cotizacion, 
  config: ConfiguracionTaller,
  logoDataUrl?: string | null
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter'
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // 1. Header Bar (#0f172a)
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');

  const logo = logoDataUrl || cachedLogoDataUrl;
  let brandTextX = 15;

  if (logo) {
    try {
      // Dibujar logo de la empresa (20mm x 20mm centrado verticalmente en la barra de 28mm)
      doc.addImage(logo, 'PNG', 15, 4, 20, 20);
      brandTextX = 39;
    } catch (e) {
      console.warn('Error al insertar logo en PDF:', e);
      brandTextX = 15;
    }
  }

  // Nombre de la marca
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('WJGEEKS 3D', brandTextX, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(56, 189, 248); // Cyan
  doc.text('Impresión 3D de Precisión & Resina Artística', brandTextX, 19);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225); // Slate 300
  doc.text('Taller de Prototipado, Fabricación Digital & Acabados', brandTextX, 24);

  // Quote Badge (Lado derecho)
  const esParcial = cotizacion.estado === 'Parcial' || cotizacion.items.some(i => i.datos_pendientes);
  
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`COTIZACIÓN N° ${cotizacion.numero_cot}${esParcial ? ' (PRELIMINAR)' : ''}`, pageWidth - 15, 12, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Fecha: ${cotizacion.fecha}`, pageWidth - 15, 17, { align: 'right' });

  doc.setFontSize(7.5);
  if (esParcial) {
    doc.setTextColor(234, 179, 8); // Yellow warning
    doc.text('Cotización Parcial / Preliminar', pageWidth - 15, 23, { align: 'right' });
  } else {
    doc.setTextColor(56, 189, 248); // Cyan
    doc.text('Documento Oficial de Cotización', pageWidth - 15, 23, { align: 'right' });
  }

  // 2. Client Info Card
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, 34, pageWidth - 30, 28, 3, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(15, 34, pageWidth - 30, 28, 3, 3, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('DATOS DEL CLIENTE', 20, 42);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Cliente: ${cotizacion.cliente.nombre}`, 20, 48);
  doc.text(`NIT / CC: ${cotizacion.cliente.nit_cc || 'No especificado'}`, 20, 54);

  doc.text(`Teléfono / WhatsApp: ${cotizacion.cliente.telefono}`, 110, 48);
  doc.text(`Correo: ${cotizacion.cliente.correo || 'No especificado'}`, 110, 54);

  // 3. Table of Items (Soporta columna de fotos si hay ítems con imagen o captura 3D)
  const hasImages = cotizacion.items.some(i => !!i.imagen_url);

  const tableData = cotizacion.items.map((item, index) => {
    const descMedidas = item.datos_pendientes 
      ? '[Medidas y resina por verificar en Slicer]' 
      : `${item.alto_mm}mm (Z: Alto) x ${item.ancho_mm}mm (X: Ancho) x ${item.profundidad_mm}mm (Y: Fondo)`;

    const vaPintado = item.va_pintado !== undefined
      ? item.va_pintado
      : (item.tiempo_pintura_min > 0 || Boolean(item.lista_pinturas && item.lista_pinturas.length > 0));

    const tieneEmpaque = item.tiene_empaque !== undefined
      ? item.tiene_empaque
      : Boolean(item.lista_empaques && item.lista_empaques.length > 0);

    let descMat = `Material: ${item.resina_nombre}`;
    let tagTec = '';
    if (item.tecnologia === 'FDM_FILAMENTO') {
      tagTec = ' [FDM Filamento]';
      descMat = `Filamento: ${item.filamento_nombre || item.material_filamento || item.resina_nombre} (${item.peso_filamento_g || item.peso_estimado_g}g)`;
    } else if (item.tecnologia === 'CORTE_LASER' || item.tecnologia === 'GRABADO_LASER') {
      tagTec = ' [Láser CO₂]';
      descMat = `Lámina: ${item.material_lamina || item.resina_nombre} (${item.espesor_lamina_mm || 3}mm) • Proceso: ${item.tipo_proceso_laser || 'corte'}`;
    } else if (item.tecnologia === 'CNC_ROUTER') {
      tagTec = ' [Router CNC]';
      descMat = `Bloque: ${item.material_bloque || item.resina_nombre} • Mecanizado: ${item.tiempo_mecanizado_min || 45} min`;
    }

    const txtPintura = vaPintado ? 'Sí (Pintado)' : 'No (Acabado Natural)';
    const txtEmpaque = item.ocultar_desglose_insumos_cliente
      ? (tieneEmpaque ? 'Sí (Presentación estándar incluida)' : 'No')
      : tieneEmpaque && item.lista_empaques && item.lista_empaques.length > 0
        ? `Sí (${item.lista_empaques.map(e => e.nombre).join(', ')})`
        : tieneEmpaque ? 'Sí' : 'No';

    // Unificado en una sola línea clara para material y dimensiones (evita doble espacio confuso)
    let specText = `${item.nombre_item}${tagTec}\n• Medidas: ${descMedidas} | ${descMat}\n• Pintura: ${txtPintura}  |  Empaque: ${txtEmpaque}`;

    if (item.precio_fijado_tarifa && item.tarifa_tamano_aplicada) {
      specText += `\n• Tarifa: Escala básica ${item.tarifa_tamano_aplicada.altura_cm} cm`;
    }
    if (!item.ocultar_desglose_insumos_cliente && item.lista_accesorios && item.lista_accesorios.length > 0) {
      specText += `\n• Herrajes: ${item.lista_accesorios.map(a => `${a.nombre} (x${a.cantidad})`).join(', ')}`;
    }
    // Procesos especiales especificados con claridad para el cliente (nunca 'Proceso Adicional' ni 'Proceso Extra')
    const procesosVisibles = (item.maquinas_involucradas || [])
      .filter(m => 
        Boolean(m.mostrar_en_cliente) && 
        m.proceso && 
        m.proceso.trim() !== '' &&
        !m.proceso.toLowerCase().includes('proceso adicional') &&
        !m.proceso.toLowerCase().includes('proceso extra') &&
        m.proceso.trim().toLowerCase() !== 'impresión 3d' &&
        m.proceso.trim().toLowerCase() !== 'lavado y curado uv'
      )
      .map(m => m.proceso.trim());

    if (procesosVisibles.length > 0) {
      specText += `\n• ${procesosVisibles.join(' • ')}`;
    }

    if (hasImages) {
      return [
        (index + 1).toString(),
        '', // La celda de imagen se dibuja en didDrawCell
        specText,
        item.cantidad.toString(),
        `$${item.precio_unitario.toLocaleString('es-CO')}`,
        `$${item.precio_total.toLocaleString('es-CO')}`
      ];
    } else {
      return [
        (index + 1).toString(),
        specText,
        item.cantidad.toString(),
        `$${item.precio_unitario.toLocaleString('es-CO')}`,
        `$${item.precio_total.toLocaleString('es-CO')}`
      ];
    }
  });

  autoTable(doc, {
    startY: 68,
    head: hasImages 
      ? [['#', 'Foto / Ref.', 'Descripción y Especificaciones', 'Cant.', 'Valor Unidad', 'Total']]
      : [['#', 'Descripción y Especificaciones', 'Cant.', 'Valor Unidad', 'Total']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [27, 98, 177], // Brand Blue #1b62b1
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
      halign: 'center'
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      valign: 'middle',
      minCellHeight: hasImages ? 24 : 8
    },
    margin: { left: 15, right: 15 },
    columnStyles: hasImages ? {
      0: { halign: 'center', cellWidth: 8 },
      1: { halign: 'center', cellWidth: 26 },
      2: { cellWidth: 'auto' },
      3: { halign: 'center', cellWidth: 14 },
      4: { halign: 'right', cellWidth: 29 },
      5: { halign: 'right', cellWidth: 29 }
    } : {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 'auto' },
      2: { halign: 'center', cellWidth: 15 },
      3: { halign: 'right', cellWidth: 31 },
      4: { halign: 'right', cellWidth: 33 }
    },
    didDrawCell: (data) => {
      if (hasImages && data.section === 'body' && data.column.index === 1) {
        const item = cotizacion.items[data.row.index];
        if (item && item.imagen_url) {
          try {
            const imgBoxSize = 20;
            const x = data.cell.x + (data.cell.width - imgBoxSize) / 2;
            const y = data.cell.y + (data.cell.height - imgBoxSize) / 2;

            // Marco decorativo y fondo suave para la imagen
            doc.setFillColor(248, 250, 252);
            doc.roundedRect(x - 0.5, y - 0.5, imgBoxSize + 1, imgBoxSize + 1, 1, 1, 'F');
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(x - 0.5, y - 0.5, imgBoxSize + 1, imgBoxSize + 1, 1, 1, 'S');

            // Determinar formato para jsPDF
            const isPng = item.imagen_url.startsWith('data:image/png');
            const format = isPng ? 'PNG' : 'JPEG';
            doc.addImage(item.imagen_url, format, x, y, imgBoxSize, imgBoxSize);
          } catch (e) {
            console.warn('Error al insertar imagen de item en PDF:', e);
          }
        } else {
          doc.setTextColor(148, 163, 184);
          doc.setFontSize(7.5);
          doc.text('—', data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 1, { align: 'center' });
        }
      }
    }
  });

  let finalY = (doc as any).lastAutoTable.finalY + 8;
  if (finalY > 218) {
    doc.addPage();
    finalY = 20;
  }

  // 4. Totals Block (renderizado primero para evitar solapamientos con condiciones comerciales)
  const totalsX = pageWidth - 80;
  doc.setFontSize(9);

  let currentY = finalY;

  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal:', totalsX, currentY);
  doc.text(`$${cotizacion.subtotal.toLocaleString('es-CO')} COP`, pageWidth - 15, currentY, { align: 'right' });

  if (cotizacion.descuento_porcentaje > 0) {
    currentY += 5.5;
    const descMonto = cotizacion.descuento_monto ?? Math.round((cotizacion.subtotal * cotizacion.descuento_porcentaje) / 100);
    doc.text(`Descuento (${cotizacion.descuento_porcentaje}%):`, totalsX, currentY);
    doc.text(`-$${descMonto.toLocaleString('es-CO')} COP`, pageWidth - 15, currentY, { align: 'right' });
  }

  currentY += 5.5;
  if (cotizacion.iva_porcentaje && cotizacion.iva_porcentaje > 0) {
    const ivaMonto = cotizacion.iva_monto ?? Math.round(((cotizacion.subtotal - (cotizacion.descuento_monto || 0)) * cotizacion.iva_porcentaje) / 100);
    doc.text(`IVA (${cotizacion.iva_porcentaje}%):`, totalsX, currentY);
    doc.text(`+$${ivaMonto.toLocaleString('es-CO')} COP`, pageWidth - 15, currentY, { align: 'right' });
  } else {
    doc.text('IVA (0%):', totalsX, currentY);
    doc.text('$0 COP', pageWidth - 15, currentY, { align: 'right' });
    currentY += 3.8;
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text('(Régimen Simple / No Responsable)', pageWidth - 15, currentY, { align: 'right' });
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
  }

  // Total Bar
  currentY += 5;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(totalsX - 4, currentY, 69, 10, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('TOTAL:', totalsX, currentY + 7);
  doc.text(`$${cotizacion.total.toLocaleString('es-CO')} COP`, pageWidth - 17, currentY + 7, { align: 'right' });

  const totalsBottomY = currentY + 10;

  // 5. Notes & Terms (Ley 1480/2011 & Ley 1581/2012) — siempre DEBAJO del bloque TOTAL
  const legalInfo = resolveLegalEmpresaInfo(config);
  const termsLines = buildPdfTermsLines(config);
  const habeasClause = buildShortHabeasDataClause(config);

  let currentNotaY = totalsBottomY + 11;
  if (currentNotaY > 236) {
    doc.addPage();
    currentNotaY = 20;
  } else {
    doc.setDrawColor(226, 232, 240);
    doc.line(15, totalsBottomY + 5, pageWidth - 15, totalsBottomY + 5);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('CONDICIONES COMERCIALES, GARANTÍAS Y OBSERVACIONES:', 15, currentNotaY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139);
  currentNotaY += 5;

  const ensureNotaSpace = (lineHeight: number) => {
    if (currentNotaY + lineHeight > 252) {
      doc.addPage();
      currentNotaY = 20;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(100, 116, 139);
    }
  };

  const drawWrappedBullet = (text: string) => {
    const wrapped = doc.splitTextToSize(`• ${text}`, pageWidth - 30) as string[];
    wrapped.forEach(wLine => {
      ensureNotaSpace(3.8);
      doc.text(wLine, 15, currentNotaY);
      currentNotaY += 3.8;
    });
  };

  drawWrappedBullet(`Tiempo estimado de fabricación y entrega: ${cotizacion.tiempo_entrega_estimado}`);
  termsLines.forEach(drawWrappedBullet);

  // Procesar notas personalizadas limpiando guiones repetidos ("--", "- -") y saltos de línea
  const notasRaw = cotizacion.notas?.trim() || 'No incluye transporte fuera del perímetro urbano.';
  const lineasNotas = notasRaw
    .split('\n')
    .map(l => l.trim())
    .map(l => l.replace(/-{2,}/g, '-').replace(/-\s*-+/g, '-'))
    .map(l => l.replace(/^[-•*–—\s]+/, '').trim())
    .filter(Boolean)
    .filter(l => {
      const lower = l.toLowerCase();
      if (lower.includes('50%') && (lower.includes('anticipo') || lower.includes('contra entrega'))) {
        return false;
      }
      return l.length > 0;
    });

  if (lineasNotas.length === 0) {
    drawWrappedBullet('No incluye transporte fuera del perímetro urbano.');
  } else {
    lineasNotas.forEach(drawWrappedBullet);
  }

  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  const wrappedHabeas = doc.splitTextToSize(habeasClause, pageWidth - 30) as string[];
  wrappedHabeas.forEach(hLine => {
    ensureNotaSpace(3.3);
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(hLine, 15, currentNotaY);
    currentNotaY += 3.3;
  });

  // 6. Footer consistente en todas las páginas
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFillColor(241, 245, 249);
    doc.rect(0, 260, pageWidth, 20, 'F');
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(formatIdentidadLegalLine(legalInfo), pageWidth / 2, 267, { align: 'center' });
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.5);
    const pageSuffix = totalPages > 1 ? ` | Pág. ${p} / ${totalPages}` : '';
    doc.text(
      `WhatsApp: ${legalInfo.telefono_contacto}${config.telefono_contacto2 ? ` / ${config.telefono_contacto2}` : ''} | Correo: ${legalInfo.correo_habeas_data} | IG: ${legalInfo.instagram}${pageSuffix}`,
      pageWidth / 2,
      272.5,
      { align: 'center' }
    );
  }

  return doc;
}

export async function generarPDFCotizacion(cotizacion: Cotizacion, config: ConfiguracionTaller) {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFCotizacion(cotizacion, config, logo);
  const filename = `Cotizacion_${cotizacion.numero_cot}_${cotizacion.cliente.nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(filename);
}

export async function generarPDFCotizacionBase64(
  cotizacion: Cotizacion,
  config: ConfiguracionTaller
): Promise<{ filename: string; base64: string }> {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFCotizacion(cotizacion, config, logo);
  const filename = `Cotizacion_${cotizacion.numero_cot}_${cotizacion.cliente.nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  return { filename, base64: extractPdfBase64(doc) };
}

export async function obtenerBlobURLCotizacion(cotizacion: Cotizacion, config: ConfiguracionTaller): Promise<string> {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFCotizacion(cotizacion, config, logo);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}

export async function compartirPDFWhatsApp(cotizacion: Cotizacion, config: ConfiguracionTaller) {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFCotizacion(cotizacion, config, logo);
  const filename = `Cotizacion_${cotizacion.numero_cot}_${cotizacion.cliente.nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `Cotización ${cotizacion.numero_cot} - WJGEEKS 3D`,
        text: `Hola ${cotizacion.cliente.nombre}, te adjuntamos la cotización oficial N° ${cotizacion.numero_cot} de WJGEEKS 3D.`
      });
      return;
    } catch (e) {
      console.log('Share dismissed or cancelled');
    }
  }

  // Fallback para navegadores de escritorio: descarga el PDF y abre WhatsApp con el texto
  doc.save(filename);
  const url = generateCotizacionWhatsAppUrl(cotizacion, config);
  window.open(url, '_blank', 'noopener,noreferrer');
}

function sanitizePdfSlug(raw: string): string {
  return (raw || 'Pieza')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'Pieza';
}

function extractPdfBase64(doc: jsPDF): string {
  const dataUri = doc.output('datauristring');
  const idx = dataUri.indexOf(',');
  return idx >= 0 ? dataUri.slice(idx + 1) : dataUri;
}

/**
 * PDF DE USO INTERNO EXCLUSIVO DEL TALLER (Sellado "NO ENVIAR AL CLIENTE").
 * Incluye costos unitarios/lote, desglose por apartado, responsables MO y comparativa Bruto vs Markup.
 */
export function crearDocPDFDesgloseInterno(
  pieza: PiezaCotizada,
  config: ConfiguracionTaller,
  personal: Personal[] = [],
  logoDataUrl?: string
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const cantidad = Math.max(1, pieza.cantidad || 1);

  // Banda superior de advertencia confidencial
  doc.setFillColor(185, 28, 28); // Red #b91c1c
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('USO INTERNO TALLER — NO ENVIAR AL CLIENTE', 15, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Pre-revisión técnica y financiera | WJGEEKS 3D PRO | ${new Date().toLocaleDateString('es-CO')}`, 15, 18);

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', pageWidth - 33, 4, 18, 18);
    } catch {
      // Ignorar si el logo falla en entornos headless
    }
  }

  // Ficha técnica de la pieza
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(15, 32, pageWidth - 30, 32, 2, 2, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Pieza: ${pieza.nombre_item}`, 19, 39);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const horas = Math.floor((pieza.tiempo_impresion_min || 0) / 60);
  const mins = (pieza.tiempo_impresion_min || 0) % 60;
  doc.text(
    `Tecnología: ${pieza.tecnologia || 'SLA_RESINA'}  |  Cantidad: ${cantidad} und.  |  Medidas: ${pieza.alto_mm}×${pieza.ancho_mm}×${pieza.profundidad_mm} mm`,
    19,
    46
  );
  doc.text(
    `Material: ${pieza.resina_nombre} (${pieza.peso_estimado_g || 0} g)  |  Máquina: ${pieza.maquina_nombre} (${horas}h ${mins}m)`,
    19,
    52
  );

  const opDiseno = resolveOperatorDisplayName(pieza.operador_diseno_id, personal);
  const opArmado = resolveOperatorDisplayName(pieza.operador_armado_id, personal);
  const opPintura = resolveOperatorDisplayName(pieza.operador_pintura_id, personal);
  const opsLine = [
    opDiseno ? `Diseño: ${opDiseno}` : null,
    opArmado ? `Taller/Armado: ${opArmado}` : null,
    pieza.va_pintado && opPintura ? `Pintura: ${opPintura}` : null
  ]
    .filter(Boolean)
    .join('  •  ');
  doc.text(
    opsLine ? `Responsables MO: ${opsLine}` : `Contacto taller: ${config.telefono_contacto || 'WJGEEKS'}`,
    19,
    58
  );

  // Tabla desglose por apartados
  const apartados = pieza.desglose_apartados || [];
  const tableRows =
    apartados.length > 0
      ? apartados.map(ap => [
          ap.etiqueta,
          ap.esProrrateado ? `÷${cantidad} lote` : 'Por pieza',
          `$${Math.round(ap.costoUnitario || 0).toLocaleString('es-CO')}`,
          `$${Math.round(ap.cobroUnitario || 0).toLocaleString('es-CO')}`,
          `$${Math.round((ap.cobroUnitario || 0) * cantidad).toLocaleString('es-CO')}`
        ])
      : [
          [
            'Costo Base de Producción',
            'Por pieza',
            `$${Math.round(pieza.costo_base_produccion || 0).toLocaleString('es-CO')}`,
            `$${Math.round(pieza.precio_unitario || 0).toLocaleString('es-CO')}`,
            `$${Math.round(pieza.precio_total || 0).toLocaleString('es-CO')}`
          ]
        ];

  autoTable(doc, {
    startY: 70,
    head: [['Apartado / Rubro', 'Aplicación', 'Costo Unit.', 'Cobro Unit.', `Cobro Lote (×${cantidad})`]],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold'
    },
    styles: {
      fontSize: 8.2,
      cellPadding: 2.6
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 24 },
      2: { halign: 'right', cellWidth: 28 },
      3: { halign: 'right', cellWidth: 28 },
      4: { halign: 'right', cellWidth: 32 }
    },
    margin: { left: 15, right: 15 }
  });

  const summaryY = ((doc as any).lastAutoTable?.finalY || 120) + 8;

  // Bloque resumen financiero interno
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(15, summaryY, pageWidth - 30, 38, 2, 2, 'F');

  const modoLabel = pieza.modo_margen === 'markup' ? 'Markup sobre Costo' : 'Margen Bruto sobre Venta';
  const pctMargen = Math.round((pieza.margen_ganancia || 0) * 100);

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`RESUMEN FINANCIERO INTERNO (${modoLabel} ${pctMargen}%)`, 19, summaryY + 7);

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Costo Real Taller: $${Math.round(pieza.costo_base_produccion || 0).toLocaleString('es-CO')} c/u  |  Lote: $${Math.round((pieza.costo_base_produccion || 0) * cantidad).toLocaleString('es-CO')} COP`,
    19,
    summaryY + 14
  );

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(
    `Precio Sugerido: $${Math.round(pieza.precio_unitario || 0).toLocaleString('es-CO')} c/u  |  Total Lote: $${Math.round(pieza.precio_total || 0).toLocaleString('es-CO')} COP`,
    19,
    summaryY + 21
  );

  doc.setTextColor(52, 211, 153);
  doc.text(
    `Utilidad Neta: +$${Math.round(pieza.utilidad_neta_unitaria || 0).toLocaleString('es-CO')} c/u  |  Lote: +$${Math.round(pieza.utilidad_neta_total || 0).toLocaleString('es-CO')} COP`,
    19,
    summaryY + 28
  );

  if (pieza.precio_con_margen_bruto && pieza.precio_con_markup) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(251, 191, 36);
    doc.text(
      `Comparativa modos: Margen Bruto $${Math.round(pieza.precio_con_margen_bruto).toLocaleString('es-CO')} vs Markup $${Math.round(pieza.precio_con_markup).toLocaleString('es-CO')}`,
      19,
      summaryY + 34
    );
  }

  return doc;
}

export async function generarPDFClientePreliminarBase64(
  pieza: PiezaCotizada,
  config: ConfiguracionTaller
): Promise<{ base64: string; fileName: string }> {
  const logoDataUrl = (await getLogoDataUrl().catch(() => null)) || undefined;
  const cotPreliminar: Cotizacion = {
    id: `prelim-${Date.now()}`,
    numero_cot: 'PRELIMINAR',
    cliente: {
      id: 'preliminar',
      codigo: 0,
      nombre: 'Cliente (Vista Preliminar)',
      nit_cc: '—',
      telefono: config.telefono_contacto || '—',
      correo: config.correo || ''
    },
    vendedor: 'WJGEEKS 3D PRO',
    fecha: new Date().toISOString().slice(0, 10),
    estado: 'Borrador',
    items: [pieza],
    subtotal: pieza.precio_total,
    iva_porcentaje: 0,
    descuento_porcentaje: 0,
    total: pieza.precio_total,
    tiempo_entrega_estimado: pieza.tiempo_entrega || 'Por confirmar',
    notas: 'Documento preliminar generado antes de aprobar la pieza en cotización final.'
  };

  const doc = crearDocPDFCotizacion(cotPreliminar, config, logoDataUrl);
  return {
    base64: extractPdfBase64(doc),
    fileName: `Cotizacion_PRELIMINAR_Cliente_${sanitizePdfSlug(pieza.nombre_item)}.pdf`
  };
}

export async function generarPDFDesgloseInternoBase64(
  pieza: PiezaCotizada,
  config: ConfiguracionTaller,
  personal: Personal[] = []
): Promise<{ base64: string; fileName: string }> {
  const logoDataUrl = (await getLogoDataUrl().catch(() => null)) || undefined;
  const doc = crearDocPDFDesgloseInterno(pieza, config, personal, logoDataUrl);
  return {
    base64: extractPdfBase64(doc),
    fileName: `NO_ENVIAR_CLIENTE_Desglose_Interno_${sanitizePdfSlug(pieza.nombre_item)}.pdf`
  };
}

export function crearDocPDFCuentaCobro(
  cuenta: CuentaCobro, 
  config: ConfiguracionTaller,
  logoDataUrl?: string | null
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter'
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');

  const logo = logoDataUrl || cachedLogoDataUrl;
  let brandTextX = 15;

  if (logo) {
    try {
      doc.addImage(logo, 'PNG', 15, 4, 20, 20);
      brandTextX = 39;
    } catch (e) {
      console.warn('Error al insertar logo en cuenta de cobro:', e);
      brandTextX = 15;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('WJGEEKS 3D', brandTextX, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(56, 189, 248);
  doc.text('Cuentas de Cobro & Servicios de Fabricación Digital', brandTextX, 19);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text('Taller de Modelado, Fabricación Digital & Acabados', brandTextX, 24);

  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`CUENTA DE COBRO N° ${cuenta.numero_cc}`, pageWidth - 15, 12, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Fecha: ${cuenta.fecha_emision}`, pageWidth - 15, 17, { align: 'right' });

  doc.setFontSize(7.5);
  doc.setTextColor(56, 189, 248);
  doc.text(`Ref. Cotización: ${cuenta.cotizacion_numero}`, pageWidth - 15, 23, { align: 'right' });

  // Client Info Card
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, 34, pageWidth - 30, 28, 3, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(15, 34, pageWidth - 30, 28, 3, 3, 'S');

  const legalCuentaInfo = resolveLegalEmpresaInfo(config);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `DEBE A: ${legalCuentaInfo.razon_social}${legalCuentaInfo.nit_cc ? ` (NIT/CC: ${legalCuentaInfo.nit_cc})` : ''}`,
    20,
    42
  );

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Cliente: ${cuenta.cliente.nombre}`, 20, 48);
  doc.text(`NIT / CC: ${cuenta.cliente.nit_cc || 'Consumidor Final'}`, 20, 54);

  doc.text(`Teléfono: ${cuenta.cliente.telefono}`, 110, 48);
  doc.text(`Cotización Referencia: ${cuenta.cotizacion_numero}`, 110, 54);

  // Concept Table
  const tableData = [
    [
      '1',
      `Servicios de Impresión 3D y Acabados de Taller:\n${cuenta.items_resumen}`,
      `$${cuenta.total.toLocaleString('es-CO')}`
    ]
  ];

  autoTable(doc, {
    startY: 68,
    head: [['#', 'Concepto del Servicio', 'Valor Total']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
      halign: 'center'
    },
    styles: {
      fontSize: 9,
      cellPadding: 6,
      valign: 'middle'
    },
    margin: { left: 15, right: 15 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 15 },
      1: { cellWidth: 'auto' },
      2: { halign: 'right', cellWidth: 45 }
    }
  });

  const finalY = (doc as any).lastAutoTable.finalY + 12;

  // Payment Breakdown
  const boxX = pageWidth - 90;
  const subtotalCc = cuenta.subtotal || cuenta.total;
  const ivaPctCc = cuenta.iva_porcentaje || 0;
  const ivaMontoCc = cuenta.iva_monto || 0;

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(boxX, finalY, 75, 48, 3, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(boxX, finalY, 75, 48, 3, 3, 'S');

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal:', boxX + 5, finalY + 7);
  doc.text(`$${subtotalCc.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 7, { align: 'right' });

  // Línea obligatoria de IVA
  if (ivaPctCc > 0) {
    doc.text(`IVA (${ivaPctCc}%):`, boxX + 5, finalY + 13);
    doc.text(`+$${ivaMontoCc.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 13, { align: 'right' });
  } else {
    doc.text('IVA (0%):', boxX + 5, finalY + 13);
    doc.text('$0 COP', pageWidth - 20, finalY + 13, { align: 'right' });
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text('(Régimen Simple / No Responsable)', pageWidth - 20, finalY + 17, { align: 'right' });
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
  }

  doc.text('Total Facturado:', boxX + 5, finalY + 23);
  doc.setFont('helvetica', 'bold');
  doc.text(`$${cuenta.total.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 23, { align: 'right' });
  doc.setFont('helvetica', 'normal');

  doc.text('Abono Realizado:', boxX + 5, finalY + 29);
  doc.setTextColor(16, 185, 129); // Green
  doc.text(`-$${cuenta.abono.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 29, { align: 'right' });

  doc.setFillColor(239, 68, 68); // Red banner for pending
  doc.rect(boxX + 3, finalY + 34, 69, 11, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('SALDO PENDIENTE:', boxX + 6, finalY + 41);
  doc.text(`$${cuenta.saldo_pendiente.toLocaleString('es-CO')}`, pageWidth - 22, finalY + 41, { align: 'right' });

  // Bank Info Card
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(15, finalY, pageWidth - 115, 48, 3, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(15, finalY, pageWidth - 115, 48, 3, 3, 'S');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('DATOS PARA TRANSFERENCIA BANCARIA:', 20, finalY + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  const bankCardMaxW = pageWidth - 125;
  const bankLines = [
    `- Bre-B (Llave única): ${config.bre_b || '0090778625'}`,
    `- Nequi: ${config.nequi || '3202796115'} (${config.titular_cuenta || legalCuentaInfo.razon_social})`,
    `- Titular: ${config.titular_cuenta || legalCuentaInfo.razon_social}`,
    `- Régimen: ${legalCuentaInfo.regimen_tributario || LEYENDA_IVA_CERO}`
  ];
  let bankY = finalY + 17;
  bankLines.forEach(line => {
    const wrapped = doc.splitTextToSize(line, bankCardMaxW) as string[];
    wrapped.forEach(w => {
      if (bankY < finalY + 45) {
        doc.text(w, 20, bankY);
        bankY += 4.5;
      }
    });
  });

  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  const habeasCuentaLines = doc.splitTextToSize(buildShortHabeasDataClause(config), pageWidth - 40) as string[];
  habeasCuentaLines.forEach((line, idx) => {
    const yPos = finalY + 54 + idx * 3.5;
    if (yPos < 257) doc.text(line, 20, yPos);
  });

  // Footer
  doc.setFillColor(241, 245, 249);
  doc.rect(0, 260, pageWidth, 20, 'F');
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(7.5);
  doc.text(formatIdentidadLegalLine(legalCuentaInfo), pageWidth / 2, 267, { align: 'center' });
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(7.5);
  doc.text(`Contacto: ${legalCuentaInfo.telefono_contacto} | Correo: ${legalCuentaInfo.correo_habeas_data} | Instagram: ${legalCuentaInfo.instagram}`, pageWidth / 2, 272.5, { align: 'center' });

  return doc;
}

export async function generarPDFCuentaCobro(cuenta: CuentaCobro, config: ConfiguracionTaller) {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFCuentaCobro(cuenta, config, logo);
  const filename = `Cuenta_Cobro_${cuenta.numero_cc}_${cuenta.cliente.nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(filename);
}

export async function obtenerBlobURLCuentaCobro(cuenta: CuentaCobro, config: ConfiguracionTaller): Promise<string> {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFCuentaCobro(cuenta, config, logo);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}

export async function compartirPDFCuentaCobroWhatsApp(cuenta: CuentaCobro, config: ConfiguracionTaller) {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFCuentaCobro(cuenta, config, logo);
  const filename = `Cuenta_Cobro_${cuenta.numero_cc}_${cuenta.cliente.nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `Cuenta de Cobro ${cuenta.numero_cc} - WJGEEKS 3D`,
        text: `Hola ${cuenta.cliente.nombre}, te adjuntamos la Cuenta de Cobro N° ${cuenta.numero_cc} correspondiente a tu orden en WJGEEKS 3D.`
      });
      return;
    } catch (e) {
      console.log('Share dismissed or cancelled');
    }
  }

  const url = generateCuentaCobroWhatsAppUrl(cuenta, config);
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Generador de Recibos y Comprobantes POS en formato PDF (Soporta Ticket Térmico 80mm y Recibo Formal Carta)
 */
export function crearDocPDFReciboPOS(
  venta: VentaExpress,
  config: ConfiguracionTaller,
  formato: 'ticket80mm' | 'reciboCarta' = 'reciboCarta',
  logoDataUrl?: string | null
): jsPDF {
  const logo = logoDataUrl || cachedLogoDataUrl;
  const itemsNorm = normalizeVentaItems(venta);
  const summary = summarizeVentaItems(itemsNorm);
  const subtotalVenta = venta.subtotal || venta.total;
  const ivaPct = venta.iva_porcentaje || 0;
  const ivaMonto = venta.iva_monto || 0;
  const esFiado = (Boolean(venta.es_fiado) || venta.estado_pago === 'Fiado / Crédito') && (venta.saldo_pendiente || 0) > 0;
  const anyItemFoto = itemsNorm.some(it => Boolean(it.foto_url && it.foto_url.trim().length > 0));
  const hasFoto = anyItemFoto || Boolean(venta.foto_url && venta.foto_url.trim().length > 0);
  const fotoPrincipal = itemsNorm.find(it => it.foto_url)?.foto_url || venta.foto_url;

  if (formato === 'ticket80mm') {
    // --- FORMATO TICKET TÉRMICO 80mm ---
    const ticketHeight = Math.max(215, (fotoPrincipal ? 205 : 175) + itemsNorm.length * 24 + (esFiado ? 10 : 0));
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [80, ticketHeight]
    });

    let y = 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('WJGEEKS 3D PRO', 40, y, { align: 'center' });
    
    y += 5;
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Taller de Modelado & Fabricación 3D', 40, y, { align: 'center' });
    y += 4;
    doc.text(`NIT / ID: ${config.titular_cuenta || 'WJGEEKS-CO'}`, 40, y, { align: 'center' });
    y += 4;
    doc.text(`Tel: ${config.telefono_contacto} | IG: ${config.instagram}`, 40, y, { align: 'center' });
    
    y += 5;
    doc.setLineDashPattern([1, 1], 0);
    doc.line(6, y, 74, y);
    doc.setLineDashPattern([], 0);

    y += 6;
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(`RECIBO DE VENTA: ${venta.numero_venta}`, 40, y, { align: 'center' });

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(`Fecha: ${venta.fecha_venta || new Date().toISOString().slice(0, 10)}`, 8, y);
    y += 4;
    doc.text(`Cliente: ${venta.cliente_nombre}`, 8, y);
    y += 4;
    doc.text(`Teléfono: ${venta.cliente_telefono}`, 8, y);

    y += 4;
    doc.setLineDashPattern([1, 1], 0);
    doc.line(6, y, 74, y);
    doc.setLineDashPattern([], 0);

    if (fotoPrincipal) {
      y += 4;
      try {
        const imgW = 24;
        const imgX = (80 - imgW) / 2;
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(imgX - 0.5, y - 0.5, imgW + 1, imgW + 1, 1.5, 1.5, 'F');
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(imgX - 0.5, y - 0.5, imgW + 1, imgW + 1, 1.5, 1.5, 'S');
        const isPng = fotoPrincipal.startsWith('data:image/png');
        doc.addImage(fotoPrincipal, isPng ? 'PNG' : 'JPEG', imgX, y, imgW, imgW);
        y += imgW + 3;
      } catch (e) {
        console.warn('Error al insertar foto en ticket POS 80mm:', e);
      }
    }

    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('DESCRIPCIÓN', 8, y);
    doc.text('CANT', 48, y, { align: 'center' });
    doc.text('TOTAL', 72, y, { align: 'right' });

    y += 4.5;
    itemsNorm.forEach((it, idx) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      const tituloItem = itemsNorm.length > 1
        ? `${idx + 1}. ${it.nombre_producto}`
        : `${it.nombre_producto}${venta.tematica_ocasion ? ` (${venta.tematica_ocasion})` : ''}`;
      const prodLines = doc.splitTextToSize(tituloItem, 38);
      doc.text(prodLines, 8, y);
      doc.text(it.cantidad.toString(), 48, y, { align: 'center' });
      doc.text(`$${it.subtotal.toLocaleString('es-CO')}`, 72, y, { align: 'right' });
      y += Math.max(4.5, prodLines.length * 3.8);

      const pend = Math.max(0, it.cantidad - it.cantidad_entregada);
      const estadoTxt = pend === 0
        ? `Entregado (${it.cantidad}/${it.cantidad})`
        : it.cantidad_entregada > 0
          ? `Parcial: Entr. ${it.cantidad_entregada}/${it.cantidad} • Taller: ${pend}${it.ot_numero ? ` (${it.ot_numero})` : ''}`
          : `En Taller (${pend} und.)${it.ot_numero ? ` • ${it.ot_numero}` : ''}`;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(71, 85, 105);
      const estLines = doc.splitTextToSize(`   > ${estadoTxt}`, 64);
      doc.text(estLines, 8, y);
      doc.setTextColor(15, 23, 42);
      y += Math.max(4, estLines.length * 3.4);
    });

    doc.setLineDashPattern([1, 1], 0);
    doc.line(6, y, 74, y);
    doc.setLineDashPattern([], 0);

    // Totales
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Subtotal:', 8, y);
    doc.text(`$${subtotalVenta.toLocaleString('es-CO')} COP`, 72, y, { align: 'right' });

    y += 4.5;
    if (ivaPct > 0) {
      doc.text(`IVA (${ivaPct}%):`, 8, y);
      doc.text(`+$${ivaMonto.toLocaleString('es-CO')} COP`, 72, y, { align: 'right' });
    } else {
      doc.text('IVA (0%):', 8, y);
      doc.text('$0 COP', 72, y, { align: 'right' });
      y += 3.5;
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text(`(${LEYENDA_IVA_CERO})`, 72, y, { align: 'right' });
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
    }

    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('TOTAL:', 8, y);
    doc.text(`$${venta.total.toLocaleString('es-CO')} COP`, 72, y, { align: 'right' });

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Abono / Pagado:', 8, y);
    doc.setTextColor(16, 185, 129);
    doc.text(`$${venta.abono.toLocaleString('es-CO')} COP`, 72, y, { align: 'right' });
    doc.setTextColor(15, 23, 42);

    y += 4.5;
    doc.text('Saldo Pendiente:', 8, y);
    if (venta.saldo_pendiente > 0) {
      doc.setTextColor(239, 68, 68);
      doc.setFont('helvetica', 'bold');
    }
    doc.text(`$${venta.saldo_pendiente.toLocaleString('es-CO')} COP`, 72, y, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);

    y += 5;
    doc.setFontSize(7.5);
    doc.text(`Medio de Pago: ${venta.metodo_pago || 'Bre-B'}`, 8, y);
    y += 4;
    doc.text(`Estado: ${esFiado ? 'FIADO / CRÉDITO' : venta.estado_pago}`, 8, y);
    if (venta.saldo_pendiente > 0 && venta.fecha_prometida_pago) {
      y += 4;
      doc.setFont('helvetica', 'bold');
      doc.text(`Fecha pactada de pago: ${venta.fecha_prometida_pago}`, 8, y);
      doc.setFont('helvetica', 'normal');
    }

    y += 6;
    doc.setLineDashPattern([1, 1], 0);
    doc.line(6, y, 74, y);
    doc.setLineDashPattern([], 0);

    y += 6;
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('¡Gracias por apoyar el talento y la fabricación local!', 40, y, { align: 'center' });
    y += 4;
    doc.text('Garantía y soporte en: +57 320 2796115', 40, y, { align: 'center' });

    return doc;
  }

  // --- FORMATO RECIBO FORMAL CARTA ---
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter'
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');

  let brandTextX = 15;
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', 15, 4, 20, 20);
      brandTextX = 39;
    } catch (e) {
      console.warn('Error al insertar logo en recibo POS:', e);
      brandTextX = 15;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('WJGEEKS 3D PRO', brandTextX, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(56, 189, 248);
  doc.text('Comprobante de Venta POS & Recibo de Caja', brandTextX, 19);

  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Taller de Modelado, Fabricación Digital & Acabados', brandTextX, 24);

  // Recibo Tag
  doc.setFillColor(56, 189, 248);
  doc.roundedRect(pageWidth - 65, 8, 50, 12, 2, 2, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('RECIBO DE VENTA', pageWidth - 40, 13, { align: 'center' });
  doc.setFontSize(8.5);
  doc.text(`N° ${venta.numero_venta}`, pageWidth - 40, 18, { align: 'center' });

  // Metadata Card
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, 34, pageWidth - 30, 26, 3, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(15, 34, pageWidth - 30, 26, 3, 3, 'S');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('DATOS DEL CLIENTE Y OPERACIÓN:', 20, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`• Cliente: ${venta.cliente_nombre}`, 20, 48);
  doc.text(`• Teléfono: ${venta.cliente_telefono}`, 20, 54);

  doc.text(`• Fecha de Emisión: ${venta.fecha_venta || new Date().toISOString().slice(0, 10)}`, pageWidth / 2 + 10, 48);
  doc.text(`• Medio de Pago: ${venta.metodo_pago || 'Bre-B'} (${esFiado ? 'Fiado / Crédito' : venta.estado_pago})`, pageWidth / 2 + 10, 54);
  if (venta.saldo_pendiente > 0 && venta.fecha_prometida_pago) {
    doc.setFont('helvetica', 'bold');
    doc.text(`• Fecha Pactada Pago: ${venta.fecha_prometida_pago}`, pageWidth / 2 + 10, 58.5);
    doc.setFont('helvetica', 'normal');
  }

  // Tabla Multi-Producto POS 2.0 (con miniatura por fila, estado de entrega y OTs vinculadas)
  const tableData = itemsNorm.map((it, idx) => {
    const pend = Math.max(0, it.cantidad - it.cantidad_entregada);
    const entregaTxt = pend === 0
      ? `Entregado en mostrador (${it.cantidad}/${it.cantidad})`
      : it.cantidad_entregada > 0
        ? `Entrega parcial: ${it.cantidad_entregada}/${it.cantidad} entreg. • ${pend} en taller${it.ot_numero ? ` (${it.ot_numero})` : ''}`
        : `En producción (${pend} und.)${it.ot_numero ? ` • ${it.ot_numero}` : ''}`;

    const descItem = [
      it.nombre_producto,
      idx === 0 && venta.tematica_ocasion ? `Temática / Ocasión: ${venta.tematica_ocasion}` : '',
      entregaTxt,
      it.producto_stock_id && venta.modo_descuento_stock === 'parcial_al_liquidar' && !venta.stock_descontado_definitivo
        ? 'Crédito de vitrina (descuenta al liquidar)'
        : ''
    ]
      .filter(Boolean)
      .join('\n');

    return hasFoto
      ? [
          String(idx + 1),
          '',
          descItem,
          String(it.cantidad),
          `$${it.precio_unitario.toLocaleString('es-CO')}`,
          `$${it.subtotal.toLocaleString('es-CO')}`
        ]
      : [
          String(idx + 1),
          descItem,
          String(it.cantidad),
          `$${it.precio_unitario.toLocaleString('es-CO')}`,
          `$${it.subtotal.toLocaleString('es-CO')}`
        ];
  });

  autoTable(doc, {
    startY: 66,
    head: hasFoto
      ? [['#', 'Foto / Ref.', 'Producto / Entrega y Taller', 'Cant.', 'Valor Unit.', 'Subtotal']]
      : [['#', 'Producto / Entrega y Taller', 'Cant.', 'Valor Unit.', 'Subtotal']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
      halign: 'center'
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 4,
      valign: 'middle',
      minCellHeight: hasFoto ? 22 : 10
    },
    margin: { left: 15, right: 15 },
    columnStyles: hasFoto
      ? {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'center', cellWidth: 26 },
          2: { cellWidth: 'auto' },
          3: { halign: 'center', cellWidth: 15 },
          4: { halign: 'right', cellWidth: 25 },
          5: { halign: 'right', cellWidth: 25 }
        }
      : {
          0: { halign: 'center', cellWidth: 14 },
          1: { cellWidth: 'auto' },
          2: { halign: 'center', cellWidth: 18 },
          3: { halign: 'right', cellWidth: 26 },
          4: { halign: 'right', cellWidth: 26 }
        },
    didDrawCell: (data) => {
      if (hasFoto && data.section === 'body' && data.column.index === 1) {
        const itemFoto = itemsNorm[data.row.index]?.foto_url || (data.row.index === 0 ? venta.foto_url : undefined);
        if (!itemFoto) return;
        try {
          const imgBoxSize = 18;
          const x = data.cell.x + (data.cell.width - imgBoxSize) / 2;
          const yImg = data.cell.y + (data.cell.height - imgBoxSize) / 2;
          doc.setFillColor(248, 250, 252);
          doc.roundedRect(x - 0.5, yImg - 0.5, imgBoxSize + 1, imgBoxSize + 1, 1, 1, 'F');
          doc.setDrawColor(226, 232, 240);
          doc.roundedRect(x - 0.5, yImg - 0.5, imgBoxSize + 1, imgBoxSize + 1, 1, 1, 'S');
          const isPng = itemFoto.startsWith('data:image/png');
          doc.addImage(itemFoto, isPng ? 'PNG' : 'JPEG', x, yImg, imgBoxSize, imgBoxSize);
        } catch (e) {
          console.warn('Error al insertar foto de producto en recibo POS Carta:', e);
        }
      }
    }
  });

  const finalY = (doc as any).lastAutoTable.finalY + 12;

  // Bloque Financiero y de Totales
  const boxX = pageWidth - 90;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(boxX, finalY, 75, 48, 3, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(boxX, finalY, 75, 48, 3, 3, 'S');

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal:', boxX + 5, finalY + 7);
  doc.text(`$${subtotalVenta.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 7, { align: 'right' });

  // Línea de IVA Explícita
  if (ivaPct > 0) {
    doc.text(`IVA (${ivaPct}%):`, boxX + 5, finalY + 13);
    doc.text(`+$${ivaMonto.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 13, { align: 'right' });
  } else {
    doc.text('IVA (0%):', boxX + 5, finalY + 13);
    doc.text('$0 COP', pageWidth - 20, finalY + 13, { align: 'right' });
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text('(Régimen Simple / No Responsable)', pageWidth - 20, finalY + 17, { align: 'right' });
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
  }

  doc.text('Total Venta:', boxX + 5, finalY + 23);
  doc.setFont('helvetica', 'bold');
  doc.text(`$${venta.total.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 23, { align: 'right' });
  doc.setFont('helvetica', 'normal');

  doc.text('Abono / Recibido:', boxX + 5, finalY + 29);
  doc.setTextColor(16, 185, 129);
  doc.text(`-$${venta.abono.toLocaleString('es-CO')}`, pageWidth - 20, finalY + 29, { align: 'right' });

  doc.setFillColor(venta.saldo_pendiente > 0 ? 239 : 16, venta.saldo_pendiente > 0 ? 68 : 185, venta.saldo_pendiente > 0 ? 68 : 129);
  doc.rect(boxX + 3, finalY + 34, 69, 11, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text(venta.saldo_pendiente > 0 ? 'SALDO PENDIENTE:' : 'PAGADO COMPLETO', boxX + 6, finalY + 41);
  doc.text(`$${venta.saldo_pendiente.toLocaleString('es-CO')}`, pageWidth - 22, finalY + 41, { align: 'right' });

  // Tarjeta de Garantía y Medios
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(15, finalY, pageWidth - 115, 48, 3, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(15, finalY, pageWidth - 115, 48, 3, 3, 'S');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('POLÍTICAS DE COMPRA & GARANTÍA:', 20, finalY + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(51, 65, 85);
  const posCardMaxW = pageWidth - 125;
  const posPolicyLines = [
    `• Entregas: ${summary.cantidadEntregadaTotal} entregada(s) | ${summary.cantidadPendienteTotal} en taller.`,
    esFiado && venta.fecha_prometida_pago
      ? `• Modalidad Fiado / Crédito • Fecha pactada: ${venta.fecha_prometida_pago}`
      : '• Piezas verificadas bajo estándares de calidad WJGEEKS 3D.',
    `• Atención oficial: ${config.telefono_contacto} | IG: ${config.instagram}`,
    `• Régimen Tributario: ${LEYENDA_IVA_CERO}`
  ];
  let posPolicyY = finalY + 16.5;
  posPolicyLines.forEach(line => {
    const wrapped = doc.splitTextToSize(line, posCardMaxW) as string[];
    wrapped.forEach(w => {
      if (posPolicyY < finalY + 45) {
        doc.text(w, 20, posPolicyY);
        posPolicyY += 4.3;
      }
    });
  });

  // Footer
  doc.setFillColor(241, 245, 249);
  doc.rect(0, 260, pageWidth, 20, 'F');
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8);
  doc.text(`WJGEEKS 3D PRO • Contacto: ${config.telefono_contacto} | Instagram: ${config.instagram}`, pageWidth / 2, 271, { align: 'center' });

  return doc;
}

export async function generarPDFReciboPOS(
  venta: VentaExpress,
  config: ConfiguracionTaller,
  formato: 'ticket80mm' | 'reciboCarta' = 'reciboCarta'
) {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFReciboPOS(venta, config, formato, logo);
  const ext = formato === 'ticket80mm' ? 'ticket' : 'recibo';
  const filename = `${ext}_${venta.numero_venta}_${venta.cliente_nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(filename);
}

export async function obtenerBlobURLReciboPOS(
  venta: VentaExpress,
  config: ConfiguracionTaller,
  formato: 'ticket80mm' | 'reciboCarta' = 'reciboCarta'
): Promise<string> {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFReciboPOS(venta, config, formato, logo);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}

export async function generarPDFReciboPOSBase64(
  venta: VentaExpress,
  config: ConfiguracionTaller,
  formato: 'ticket80mm' | 'reciboCarta' = 'reciboCarta'
): Promise<{ filename: string; base64: string }> {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFReciboPOS(venta, config, formato, logo);
  const ext = formato === 'ticket80mm' ? 'ticket' : 'recibo';
  const filename = `${ext}_${venta.numero_venta}_${venta.cliente_nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  return { filename, base64: extractPdfBase64(doc) };
}

export async function compartirPDFReciboPOSWhatsApp(
  venta: VentaExpress,
  config: ConfiguracionTaller,
  formato: 'ticket80mm' | 'reciboCarta' = 'reciboCarta'
) {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFReciboPOS(venta, config, formato, logo);
  const ext = formato === 'ticket80mm' ? 'ticket' : 'recibo';
  const filename = `${ext}_${venta.numero_venta}_${venta.cliente_nombre.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `Recibo de Venta ${venta.numero_venta} - WJGEEKS 3D`,
        text: `Hola ${venta.cliente_nombre}, te adjuntamos tu comprobante de venta N° ${venta.numero_venta} de WJGEEKS 3D.`
      });
      return;
    } catch (e) {
      console.log('Share dismissed or cancelled');
    }
  }
}

/**
 * PDF Corporativo de la Lista de Precios Oficial (Figuras Personalizadas, Kits de Pintura y Otros)
 */
export async function generarPDFListaPreciosOficial(
  categorias: TarifarioCategoria[],
  tarifas: TarifaTamano[],
  config: ConfiguracionTaller
): Promise<void> {
  const logo = await getLogoDataUrl();
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter'
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');

  let brandTextX = 15;
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', 15, 4, 20, 20);
      brandTextX = 39;
    } catch (_) {}
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text('WJGEEKS 3D PRO', brandTextX, 13);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(56, 189, 248);
  doc.text('Lista Oficial de Precios — Figuras, Kits de Pintura (Resina / Filamento) y Aretes', brandTextX, 19);

  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`WhatsApp: ${config.telefono_contacto} | Instagram: ${config.instagram}`, brandTextX, 24);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`Actualizado: ${new Date().toISOString().slice(0, 10)}`, pageWidth - 15, 16, { align: 'right' });

  let cursorY = 36;
  const catsActivas = [...categorias]
    .filter(c => c.activo !== false)
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

  for (const cat of catsActivas) {
    const items = tarifas
      .filter(
        t =>
          t.activo !== false &&
          tarifaPerteneceACategoria(t, cat) &&
          t.precio_sugerido !== null &&
          t.precio_sugerido !== undefined &&
          Number(t.precio_sugerido) > 0
      )
      .sort((a, b) => (a.altura_cm ?? 999) - (b.altura_cm ?? 999) || (a.orden ?? 0) - (b.orden ?? 0));

    if (items.length === 0) continue;

    if (cursorY > 235) {
      doc.addPage();
      cursorY = 20;
    }

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(cat.nombre.toUpperCase(), 15, cursorY);
    cursorY += 4;

    if (cat.descripcion) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(cat.descripcion, 15, cursorY);
      cursorY += 4;
    }

    const bodyRows = items.map(t => [
      t.altura_cm ? `${t.altura_cm} cm (${t.altura_cm * 10} mm)` : 'Estándar',
      `${t.nombre || 'Ítem'}${t.variante === 'catalogo' ? ' [Catálogo]' : t.variante === 'personalizada' ? ' [Personalizada]' : ''}${t.incluye_resumen ? `\nIncluye: ${t.incluye_resumen}` : ''}`,
      t.tiempo_estimado || '(3) Días hábiles',
      `$${Number(t.precio_sugerido || 0).toLocaleString('es-CO')} COP`
    ]);

    autoTable(doc, {
      startY: cursorY,
      head: [['Medida', 'Producto / Detalle', 'Entrega', 'Valor Oficial']],
      body: bodyRows,
      theme: 'grid',
      headStyles: {
        fillColor: [27, 98, 177],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold'
      },
      styles: {
        fontSize: 8.2,
        cellPadding: 3,
        valign: 'middle'
      },
      margin: { left: 15, right: 15 },
      columnStyles: {
        0: { cellWidth: 32, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 32, halign: 'center' },
        3: { cellWidth: 34, halign: 'right', fontStyle: 'bold' }
      }
    });

    cursorY = ((doc as any).lastAutoTable?.finalY || cursorY + 20) + 10;
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Temáticas opcionales disponibles: Navidad, Halloween, Aniversario, Cumpleaños, Anime, Videojuegos y personalizadas.',
    15,
    Math.min(266, cursorY)
  );

  doc.save(`WJGEEKS_Lista_Oficial_Precios_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/**
 * Genera el PDF Ejecutivo del Manual Gerencial, Flujos Operativos y KPIs en Vivo.
 */
export function crearDocPDFManualGerencialKPI(
  report: ExecutiveKpiReport,
  config?: ConfiguracionTaller | null,
  logoDataUrl?: string | null
): jsPDF {
  const logo = logoDataUrl || cachedLogoDataUrl;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter'
  });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header página 1
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');
  let brandX = 15;
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', 15, 4, 20, 20);
      brandX = 39;
    } catch (_) {}
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('WJGEEKS 3D PRO — INFORME GERENCIAL & KPIs', brandX, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(56, 189, 248);
  doc.text('Manual Operativo, Control de Cartera, Stock y Cola de Producción', brandX, 19);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(7.5);
  doc.text(`Corte: ${report.fechaCorte} | Bre-B: ${config?.bre_b || '0090778625'}`, brandX, 24);

  // Tabla 1: Resumen Ejecutivo KPIs
  autoTable(doc, {
    startY: 34,
    head: [['Dimensión Gerencial', 'Indicador Clave', 'Valor Actual']],
    body: [
      ['Ingresos y Pagos', 'Facturado Acumulado / Recaudado', `$${report.ingresosPagos.totalFacturado.toLocaleString('es-CO')} / $${report.ingresosPagos.totalRecaudado.toLocaleString('es-CO')} (${report.ingresosPagos.tasaRecaudoPct}%)`],
      ['Cartera y Fiados', 'Saldo por Cobrar / Modalidad Fiado', `$${report.ingresosPagos.totalPorCobrar.toLocaleString('es-CO')} (Fiados: $${report.ingresosPagos.totalFiadosCOP.toLocaleString('es-CO')} en ${report.ingresosPagos.cantidadFiados} ped.)`],
      ['Cobros Vencidos', 'Cuentas Vencidas o Vencen Hoy', `${report.ingresosPagos.cobrosVencidosCount} pedido(s) • $${report.ingresosPagos.cobrosVencidosCOP.toLocaleString('es-CO')}`],
      ['Taller y Faltantes', 'Cola Impresión Juan / Modelados Germán', `${report.produccionFaltantes.colaImpresionJuan} en cola / ${report.produccionFaltantes.modeladosPendientesGerman} modelados / ${report.produccionFaltantes.unidadesFaltantesEntregaPOS} und. faltantes POS`],
      ['Radar >3 Días', 'Procesos Detenidos sin Actividad', `${report.produccionFaltantes.cotizacionesHuerfanas3d} cotizaciones • ${report.produccionFaltantes.posEstancadas3d} POS • ${report.produccionFaltantes.otsEstancadas3d} OTs`],
      ['Stock y Bodega', 'Valor Vitrina / Alertas Críticas', `$${report.inventario.valorInventarioVitrinaCOP.toLocaleString('es-CO')} • ${report.inventario.productosAgotados} agotados • ${report.inventario.resinasCriticas + report.inventario.filamentosCriticos} mat. <=200g`]
    ],
    theme: 'grid',
    headStyles: { fillColor: [27, 98, 177], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 3 },
    margin: { left: 15, right: 15 },
    columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' }, 1: { cellWidth: 55 }, 2: { cellWidth: 'auto' } }
  });

  const yAfterKpi = ((doc as any).lastAutoTable?.finalY || 95) + 8;

  // Tabla 2: Desempeño por Responsable
  autoTable(doc, {
    startY: yAfterKpi,
    head: [['Responsable', 'Cotiz.', 'POS', 'Facturado', 'Recaudado', 'Por Cobrar', 'Estancados >3d']],
    body: (['Germán', 'Wendy', 'Juan', 'Sin asignar'] as const).map(k => {
      const r = report.porResponsable[k];
      return [
        r.nombre,
        String(r.cotizacionesCount),
        String(r.posCount),
        `$${r.facturadoCOP.toLocaleString('es-CO')}`,
        `$${r.recaudadoCOP.toLocaleString('es-CO')}`,
        `$${r.porCobrarCOP.toLocaleString('es-CO')}`,
        String(r.estancados3d)
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 7.8, cellPadding: 2.5 },
    margin: { left: 15, right: 15 }
  });

  const yAfterResp = ((doc as any).lastAutoTable?.finalY || yAfterKpi + 40) + 8;

  // Tabla 3: Top Productos
  autoTable(doc, {
    startY: yAfterResp,
    head: [['Top Productos', 'Origen', 'Und.', 'Entregadas', 'Faltan', 'Ingresos']],
    body: report.productos.topProductos.length > 0
      ? report.productos.topProductos.map(p => [
          p.nombre,
          p.origen,
          String(p.unidades),
          String(p.entregadas),
          String(p.pendientes),
          `$${p.ingresosCOP.toLocaleString('es-CO')}`
        ])
      : [['Sin ventas registradas aún', '-', '0', '0', '0', '$0']],
    theme: 'grid',
    headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 7.8, cellPadding: 2.5 },
    margin: { left: 15, right: 15 }
  });

  // Página 2: Mapa de Flujos Dinámicos y Roles
  doc.addPage();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('MAPA DE FLUJOS OPERATIVOS & PLAYBOOK DE ROLES', 15, 13);

  autoTable(doc, {
    startY: 26,
    head: [['Flujo Estratégico', 'Ruta Operativa', 'Meta Gerencial']],
    body: WORKFLOW_DIAGRAMS.map(w => [
      w.titulo,
      w.nodos.map(n => `${n.paso}: ${n.titulo} (${n.rol})`).join(' -> '),
      w.objetivoGerencial
    ]),
    theme: 'grid',
    headStyles: { fillColor: [27, 98, 177], textColor: [255, 255, 255], fontSize: 8.2, fontStyle: 'bold' },
    styles: { fontSize: 7.6, cellPadding: 3 },
    margin: { left: 15, right: 15 },
    columnStyles: { 0: { cellWidth: 42, fontStyle: 'bold' }, 1: { cellWidth: 80 }, 2: { cellWidth: 'auto' } }
  });

  const yAfterFlows = ((doc as any).lastAutoTable?.finalY || 120) + 8;
  autoTable(doc, {
    startY: yAfterFlows,
    head: [['Rol del Equipo', 'Responsabilidades Clave']],
    body: ROLES_PLAYBOOK.map(r => [r.nombre, r.responsabilidades.map(x => `• ${x}`).join('\n')]),
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.2, fontStyle: 'bold' },
    styles: { fontSize: 7.8, cellPadding: 3 },
    margin: { left: 15, right: 15 },
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' }, 1: { cellWidth: 'auto' } }
  });

  return doc;
}

export async function generarPDFManualGerencialKPI(
  report: ExecutiveKpiReport,
  config?: ConfiguracionTaller | null
) {
  const logo = await getLogoDataUrl();
  const doc = crearDocPDFManualGerencialKPI(report, config, logo);
  doc.save(`Manual_Gerencial_KPIs_WJGEEKS_${report.fechaCorte}.pdf`);
}
