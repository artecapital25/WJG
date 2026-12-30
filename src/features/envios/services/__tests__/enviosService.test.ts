import { describe, it, expect } from 'vitest';
import {
  buildTrackingUrl,
  buildWhatsAppGuiaMessage,
  getNextEstadoEnvio
} from '../enviosService';
import { generarRotuloFragilPDF } from '../rotuloFragilPdfService';
import type { EnvioNacional } from '../../types/envios.types';

const sampleEnvio: EnvioNacional = {
  id: 'env-1',
  origen_tipo: 'pos',
  referencia_doc: 'POS-105',
  destinatario_nombre: 'Laura Martínez',
  destinatario_telefono: '3105556677',
  destinatario_nit_cc: '1015000111',
  ciudad_destino: 'Medellín',
  departamento_destino: 'Antioquia',
  direccion_destino: 'Calle 10 # 40-20 Apto 502',
  transportadora: 'Interrapidísimo',
  numero_guia: '700123456789',
  estado: 'Despachado',
  costo_flete: 16500,
  quien_paga_flete: 'Contraentrega',
  es_fragil: true,
  peso_kg: 0.8,
  dimensiones_cm: '20x15x15',
  contenido_resumen: 'Figura Goku 18cm pintada a mano'
};

describe('enviosService & rotuloFragilPdfService', () => {
  it('genera URLs de rastreo correctas para transportadoras nacionales', () => {
    expect(buildTrackingUrl('Interrapidísimo', '700123')).toContain('interrapidisimo.com');
    expect(buildTrackingUrl('Envía', '014123')).toContain('envia.co');
    expect(buildTrackingUrl('Servientrega', '999888')).toContain('servientrega.com');
    expect(buildTrackingUrl('Coordinadora', '555444')).toContain('coordinadora.com');
    expect(buildTrackingUrl('Otra', '123', 'https://track.example.com/123')).toBe('https://track.example.com/123');
    expect(buildTrackingUrl('Interrapidísimo', '')).toBe('');
  });

  it('arma mensaje de WhatsApp con destinatario, guía, transportadora y enlace', () => {
    const msg = buildWhatsAppGuiaMessage(sampleEnvio, { razon_social: 'WJGEEKS 3D PRO' });
    expect(msg).toContain('Laura Martínez');
    expect(msg).toContain('POS-105');
    expect(msg).toContain('Interrapidísimo');
    expect(msg).toContain('700123456789');
    expect(msg).toContain('16.500');
    expect(msg).toContain('https://www.interrapidisimo.com');
  });

  it('avanza estados secuenciales correctamente', () => {
    expect(getNextEstadoEnvio('Por Empacar')).toBe('Despachado');
    expect(getNextEstadoEnvio('Despachado')).toBe('En Tránsito');
    expect(getNextEstadoEnvio('En Tránsito')).toBe('Entregado');
    expect(getNextEstadoEnvio('Entregado')).toBeNull();
  });

  it('genera un rótulo PDF A6 válido para empaque frágil', () => {
    const doc = generarRotuloFragilPDF(sampleEnvio, {
      razon_social: 'WJGEEKS 3D PRO',
      telefono_contacto: '+57 320 2796115',
      ciudad: 'Bogotá D.C., Colombia',
      correo: 'wjgeeks3d@gmail.com'
    });
    const buffer = doc.output('arraybuffer');
    expect(buffer.byteLength).toBeGreaterThan(1000);
  });
});
