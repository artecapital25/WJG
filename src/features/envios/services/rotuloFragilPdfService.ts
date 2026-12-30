import jsPDF from 'jspdf';
import type { ConfiguracionTaller } from '../../../types';
import type { EnvioNacional } from '../types/envios.types';

/**
 * Genera un rótulo A6 (105 x 148 mm) listo para impresora térmica o 2 por hoja carta.
 */
export function generarRotuloFragilPDF(
  envio: EnvioNacional,
  config?: Partial<ConfiguracionTaller>
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [105, 148]
  });

  const margin = 5;
  const width = 105 - margin * 2;
  const empresa = (config?.razon_social || 'WJGEEKS 3D PRO').toUpperCase();

  // Marco exterior
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.6);
  doc.rect(margin, margin, width, 148 - margin * 2);

  // Franja superior de advertencia
  if (envio.es_fragil) {
    doc.setFillColor(220, 38, 38);
    doc.rect(margin, margin, width, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('FRAGIL', 52.5, 13.5, { align: 'center' });
    doc.setFontSize(7.5);
    doc.text('MANIPULAR CON CUIDADO - NO APILAR - PROTEGER DE GOLPES', 52.5, 19, { align: 'center' });
    doc.setFontSize(6.5);
    doc.text(empresa, 52.5, 23, { align: 'center' });
  } else {
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, margin, width, 16, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(empresa, 52.5, 13, { align: 'center' });
    doc.setFontSize(7);
    doc.text('ROTULO DE DESPACHO NACIONAL', 52.5, 18, { align: 'center' });
  }

  let y = envio.es_fragil ? 31 : 27;

  // Bloque Transportadora & Guía
  doc.setTextColor(15, 23, 42);
  doc.setFillColor(241, 245, 249);
  doc.rect(margin + 2, y - 4, width - 4, 21, 'F');
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.rect(margin + 2, y - 4, width - 4, 21);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('TRANSPORTADORA', margin + 4, y);
  doc.text('GUIA / REFERENCIA', 60, y);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(String(envio.transportadora || 'Interrapidísimo').slice(0, 22), margin + 4, y + 6);
  doc.setFontSize(10);
  doc.text(envio.numero_guia ? String(envio.numero_guia) : 'SIN GUIA', 60, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const fleteLine =
    envio.costo_flete > 0
      ? `Flete: $${Number(envio.costo_flete).toLocaleString('es-CO')} COP (${envio.quien_paga_flete})`
      : `Flete: ${envio.quien_paga_flete}`;
  doc.text(fleteLine, margin + 4, y + 12.5);
  if (envio.referencia_doc) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Ref: ${envio.referencia_doc}`, 96, y + 12.5, { align: 'right' });
  }

  y += 24;

  // Bloque DESTINATARIO
  doc.setFillColor(15, 23, 42);
  doc.rect(margin + 2, y - 4, width - 4, 6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('DESTINATARIO', margin + 4, y);

  y += 7;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const nombreLines = doc.splitTextToSize(envio.destinatario_nombre || 'Destinatario', width - 8);
  doc.text(nombreLines.slice(0, 2), margin + 4, y);
  y += nombreLines.slice(0, 2).length * 5.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Tel: ${envio.destinatario_telefono || 'N/A'}`, margin + 4, y);
  y += 4.8;
  if (envio.destinatario_nit_cc) {
    doc.text(`CC / NIT: ${envio.destinatario_nit_cc}`, margin + 4, y);
    y += 4.8;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const dirLines = doc.splitTextToSize(envio.direccion_destino || '', width - 8);
  doc.text(dirLines.slice(0, 3), margin + 4, y);
  y += Math.max(1, dirLines.slice(0, 3).length) * 4.6 + 1;

  doc.setFillColor(254, 243, 199);
  doc.rect(margin + 2, y - 3.5, width - 4, 9.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(146, 64, 14);
  const ciudadTexto = `${envio.ciudad_destino || ''}${envio.departamento_destino ? ` - ${envio.departamento_destino}` : ''}`.toUpperCase();
  doc.text(doc.splitTextToSize(ciudadTexto, width - 8).slice(0, 1), 52.5, y + 2.5, { align: 'center' });

  y += 12;

  // Bloque Contenido / Medidas
  doc.setDrawColor(203, 213, 225);
  doc.line(margin + 2, y, margin + width - 2, y);
  y += 5;
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('CONTENIDO:', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  const contLines = doc.splitTextToSize(
    envio.contenido_resumen || 'Figuras impresas en 3D — Material delicado',
    width - 8
  );
  doc.text(contLines.slice(0, 2), margin + 4, y + 4.2);
  y += 10.5;

  const detallesPaquete = [
    envio.peso_kg ? `Peso: ${envio.peso_kg} kg` : '',
    envio.dimensiones_cm ? `Dim: ${envio.dimensiones_cm} cm` : ''
  ].filter(Boolean).join('   |   ');
  if (detallesPaquete) {
    doc.setFontSize(7.5);
    doc.text(detallesPaquete, margin + 4, y);
    y += 4.5;
  }

  if (envio.notas) {
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    const notasLines = doc.splitTextToSize(`Nota: ${envio.notas}`, width - 8);
    doc.text(notasLines.slice(0, 2), margin + 4, y);
  }

  // Bloque REMITENTE (pie fijo)
  const yRem = 117;
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.4);
  doc.line(margin + 2, yRem, margin + width - 2, yRem);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('REMITENTE', margin + 4, yRem + 4.5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text(empresa, margin + 4, yRem + 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    `Tel: ${config?.telefono_contacto || '+57 320 2796115'}${config?.telefono_contacto2 ? ` / ${config.telefono_contacto2}` : ''}`,
    margin + 4,
    yRem + 13.8
  );
  doc.text(`Ciudad: ${config?.ciudad || 'Bogotá D.C., Colombia'}`, margin + 4, yRem + 17.8);
  if (config?.correo) {
    doc.text(config.correo, margin + 4, yRem + 21.8);
  }

  return doc;
}

export function descargarRotuloFragilPDF(
  envio: EnvioNacional,
  config?: Partial<ConfiguracionTaller>
): void {
  const doc = generarRotuloFragilPDF(envio, config);
  const slug = (envio.referencia_doc || envio.numero_guia || envio.destinatario_nombre || 'envio')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  doc.save(`Rotulo_Fragil_${slug}.pdf`);
}
