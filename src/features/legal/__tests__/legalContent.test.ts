import { describe, it, expect } from 'vitest';
import {
  resolveLegalEmpresaInfo,
  buildLegalDocuments,
  buildShortHabeasDataClause,
  buildPdfTermsLines
} from '../legalContent';

describe('Módulo Legal Colombia (Ley 1581 de 2012 & Ley 1480 de 2011)', () => {
  it('resuelve valores legales por defecto de forma segura cuando falta configuración', () => {
    const info = resolveLegalEmpresaInfo(null);
    expect(info.razon_social).toBe('WJGEEKS 3D PRO');
    expect(info.ciudad).toContain('Bogotá');
    expect(info.correo_habeas_data).toBe('wjgeeks3d@gmail.com');
    expect(info.dias_garantia_fabrica).toBe(15);
    expect(info.dias_validez_cotizacion).toBe(15);
  });

  it('refleja dinámicamente razón social, NIT, correo Habeas Data y días configurados', () => {
    const customConfig = {
      razon_social: 'WJGEEKS MANUFACTURA S.A.S.',
      nit_cc: '901.999.888-1',
      ciudad: 'Medellín, Colombia',
      correo_habeas_data: 'datos@wjgeeks3d.co',
      telefono_contacto: '3001112233',
      dias_garantia_fabrica: 30,
      dias_validez_cotizacion: 10
    };

    const docs = buildLegalDocuments(customConfig);
    const privacyJson = JSON.stringify(docs.privacidad);
    const termsJson = JSON.stringify(docs.terminos);

    expect(privacyJson).toContain('WJGEEKS MANUFACTURA S.A.S.');
    expect(privacyJson).toContain('901.999.888-1');
    expect(privacyJson).toContain('datos@wjgeeks3d.co');
    expect(privacyJson).toContain('diez (10) días hábiles');
    expect(privacyJson).toContain('quince (15) días hábiles');

    expect(termsJson).toContain('Artículo 47');
    expect(termsJson).toContain('Ley 1480 de 2011');
    expect(termsJson).toContain('30 días');
    expect(termsJson).toContain('10 días');

    const clause = buildShortHabeasDataClause(customConfig);
    expect(clause).toContain('WJGEEKS MANUFACTURA S.A.S.');
    expect(clause).toContain('901.999.888-1');
    expect(clause).toContain('datos@wjgeeks3d.co');

    const pdfLines = buildPdfTermsLines(customConfig);
    expect(pdfLines.some(l => l.includes('10 días'))).toBe(true);
    expect(pdfLines.some(l => l.includes('30 días'))).toBe(true);
    expect(pdfLines.some(l => l.includes('Ley 1480/2011'))).toBe(true);
  });
});
