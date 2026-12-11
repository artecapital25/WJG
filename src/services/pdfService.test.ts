import { describe, expect, it, vi } from 'vitest';
import type { ConfiguracionTaller, Cotizacion } from '../types';

const textCalls: Array<{ text: string; x: number; y: number; page: number }> = [];

vi.mock('jspdf', () => {
  return {
    default: class MockJsPDF {
      public internal = {
        pageSize: {
          getWidth: () => 215.9,
          getHeight: () => 279.4
        }
      };
      public lastAutoTable = { finalY: 130 };
      private currentPage = 1;
      private totalPages = 1;

      constructor() {
        textCalls.length = 0;
      }

      setFillColor() {}
      setDrawColor() {}
      setTextColor() {}
      setFont() {}
      setFontSize() {}
      rect() {}
      roundedRect() {}
      line() {}
      addImage() {}
      setLineDashPattern() {}
      addPage() {
        this.totalPages += 1;
        this.currentPage = this.totalPages;
      }
      getNumberOfPages() {
        return this.totalPages;
      }
      setPage(p: number) {
        this.currentPage = p;
      }
      splitTextToSize(text: string) {
        return [text];
      }
      text(content: string | string[], x: number, y: number) {
        const str = Array.isArray(content) ? content.join(' ') : String(content);
        textCalls.push({ text: str, x, y, page: this.currentPage });
      }
      output() {
        return new Blob(['pdf']);
      }
      save() {}
    }
  };
});

vi.mock('jspdf-autotable', () => ({
  default: (doc: any) => {
    doc.lastAutoTable = { finalY: 130 };
  }
}));

import { crearDocPDFCotizacion } from './pdfService';

describe('pdfService — layout sin solapamiento en Cotizaciones', () => {
  it('renderiza CONDICIONES COMERCIALES debajo de Subtotal y TOTAL sin superposición en Y', () => {
    const cotizacion: Cotizacion = {
      id: 'cot-1',
      numero_cot: '26-999',
      cliente: {
        id: 'cli-1',
        codigo: 1,
        nombre: 'Cliente Prueba',
        nit_cc: '123456789',
        telefono: '3001234567',
        correo: 'cliente@example.com'
      },
      vendedor: 'Germán',
      fecha: '2026-12-10',
      estado: 'Enviada',
      items: [
        {
          id: 'item-1',
          nombre_item: 'Figura Test',
          cantidad: 1,
          alto_mm: 120,
          ancho_mm: 80,
          profundidad_mm: 80,
          volumen_cm3: 100,
          peso_estimado_g: 120,
          resina_id: 'res-1',
          resina_nombre: 'Anycubic Grey',
          maquina_id: 'maq-1',
          maquina_nombre: 'Mono 4',
          tiempo_impresion_min: 180,
          tiempo_desarrollo_min: 0,
          tiempo_armado_min: 15,
          tiempo_pintura_min: 30,
          costo_energia: 1000,
          costo_resina: 10000,
          costo_curado: 500,
          costo_insumos: 2000,
          costo_mano_obra: 5000,
          costo_modelo_comprado: 0,
          costo_base_produccion: 18500,
          margen_ganancia: 0.4,
          precio_unitario: 60000,
          precio_total: 60000,
          tiempo_entrega: '3 días',
          descripcion_tecnica: 'Prueba'
        }
      ],
      subtotal: 60000,
      iva_porcentaje: 0,
      descuento_porcentaje: 0,
      total: 60000,
      tiempo_entrega_estimado: '(3) Días hábiles',
      notas: 'Entrega en taller.'
    };

    const config: ConfiguracionTaller = {
      tarifa_kwh: 900,
      margen_merma_resina: 1.15,
      telefono_contacto: '3202796115',
      telefono_contacto2: '',
      instagram: '@wjgeeks',
      nequi: '3202796115',
      titular_cuenta: 'WJGEEKS 3D'
    };

    crearDocPDFCotizacion(cotizacion, config, null);

    const subtotalCall = textCalls.find(c => c.text.startsWith('Subtotal:'));
    const totalCall = textCalls.find(c => c.text === 'TOTAL:');
    const condicionesCall = textCalls.find(c => c.text.startsWith('CONDICIONES COMERCIALES'));

    expect(subtotalCall).toBeDefined();
    expect(totalCall).toBeDefined();
    expect(condicionesCall).toBeDefined();
    expect(condicionesCall!.y).toBeGreaterThan(subtotalCall!.y);
    expect(condicionesCall!.y).toBeGreaterThan(totalCall!.y);
  });
});
