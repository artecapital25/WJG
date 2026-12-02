import { describe, it, expect, vi, afterEach } from 'vitest';
import { generarPDFReciboPOSBase64 } from '../pdfService';
import { MessagingHubService, getConfiguredGroupChannels } from '../messaging';
import { WhatsAppGatewayService } from '../whatsappGatewayService';
import type { ConfiguracionTaller } from '../../types';
import type { VentaExpress } from '../../types/pos';

// PNG transparente válido 1x1 para pruebas offline en jsPDF
const SAMPLE_PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const mockConfig: ConfiguracionTaller = {
  tarifa_kwh: 900,
  margen_merma_resina: 10,
  telefono_contacto: '3202796115',
  telefono_contacto2: '3503443140',
  correo: 'wjgeeks3d@gmail.com',
  instagram: '@wjgeeks3d',
  nequi: '3202796115',
  bre_b: '0090778625',
  titular_cuenta: 'WJGEEKS 3D PRO'
};

const mockVentaConFoto: VentaExpress = {
  id: 'pos-test-1',
  numero_venta: 'POS-099',
  foto_url: SAMPLE_PNG_1X1,
  nombre_producto: 'Kit de Pintura Personalizada (5 cm)',
  tematica_ocasion: 'Navidad',
  cliente_nombre: 'Camila Torres',
  cliente_telefono: '3101234567',
  subtotal: 45000,
  iva_porcentaje: 0,
  iva_monto: 0,
  total: 45000,
  abono: 20000,
  saldo_pendiente: 25000,
  estado_pago: 'Abono Parcial',
  fecha_venta: '2026-12-01',
  metodo_pago: 'Bre-B',
  modo_descuento_stock: 'parcial_al_liquidar',
  stock_descontado_definitivo: false,
  estado_revision: 'pendiente',
  cantidad_vendida: 1
};

describe('POS Photo PDF, Grupo Revisión y Adjuntos WhatsApp (Ola 4)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('genera recibos POS Base64 con foto y temática en formatos Carta y Ticket 80mm', async () => {
    const carta = await generarPDFReciboPOSBase64(mockVentaConFoto, mockConfig, 'reciboCarta');
    expect(carta.filename).toContain('recibo_POS-099');
    expect(carta.base64.length).toBeGreaterThan(200);

    const ticket = await generarPDFReciboPOSBase64(mockVentaConFoto, mockConfig, 'ticket80mm');
    expect(ticket.filename).toContain('ticket_POS-099');
    expect(ticket.base64.length).toBeGreaterThan(200);
  });

  it('expone el canal cotizaciones como Grupo Revisión Cotizaciones y POS', () => {
    const channels = getConfiguredGroupChannels(mockConfig);
    const rev = channels.find(c => c.id === 'cotizaciones');
    expect(rev).toBeDefined();
    expect(rev?.label).toBe('🔎 Grupo Revisión Cotizaciones y POS');
  });

  it('despacha texto + PDF + imagen y degrada limpiamente si /send-image retorna unsupported (404)', async () => {
    const sendTextSpy = vi
      .spyOn(WhatsAppGatewayService, 'sendTextMessage')
      .mockResolvedValue({ success: true, id: 'msg-ok-1' });
    const sendDocSpy = vi
      .spyOn(WhatsAppGatewayService, 'sendDocument')
      .mockResolvedValue({ success: true, id: 'doc-ok-1' });
    const sendImgSpy = vi
      .spyOn(WhatsAppGatewayService, 'sendImage')
      .mockResolvedValue({
        success: false,
        unsupported: true,
        error: 'El servidor WhatsApp aún no tiene el endpoint /send-image desplegado.'
      });

    const summary = await MessagingHubService.dispatch({
      context: 'pos',
      entidadTipo: 'venta_express',
      entidadId: mockVentaConFoto.id,
      whatsappEnabled: true,
      emailEnabled: false,
      whatsappTargets: [
        {
          type: 'group',
          label: 'Grupo Revisión Cotizaciones y POS',
          whatsappTarget: '120363999999@g.us',
          groupChannel: 'cotizaciones'
        }
      ],
      whatsappText: '🔎 REVISIÓN POS-099',
      emailSubject: 'Revisión POS-099',
      emailType: 'abono',
      pdfAttachment: {
        filename: 'recibo_POS-099.pdf',
        base64: 'JVBERi0xLjQK'
      },
      imageAttachment: {
        imageBase64: SAMPLE_PNG_1X1,
        caption: 'POS-099'
      }
    });

    expect(sendTextSpy).toHaveBeenCalledOnce();
    expect(sendDocSpy).toHaveBeenCalledOnce();
    expect(sendImgSpy).toHaveBeenCalledOnce();
    expect(summary.success).toBe(true);
    expect(summary.whatsappOkCount).toBe(1);
    expect(summary.attachmentWarnings?.length).toBe(1);
    expect(summary.attachmentWarnings?.[0]).toContain('/send-image');
  });
});
