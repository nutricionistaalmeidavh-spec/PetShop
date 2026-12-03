import { describe, expect, it } from 'vitest';
import { dimensoesJpeg, gerarPdf } from '../src/server/pdf.ts';
describe('PDF Balcão acolhedor', () => {
  it('rejeita JPEG truncado e preserva cabeçalho e xref do PDF', () => {
    expect(dimensoesJpeg(Uint8Array.from([255, 216, 255, 192, 0, 8]))).toBeNull();
    const pdf = gerarPdf({
      loja: 'Pet Teste',
      titulo: 'Ficha do pet',
      subtitulo: 'Cadastro',
      colunas: [
        { titulo: 'Campo', largura: 145 },
        { titulo: 'Registro', largura: 366 }
      ],
      registros: [['Nome', 'Thor']]
    });
    expect(pdf.toString('latin1')).toContain('%PDF-1.4');
    expect(pdf.toString('latin1')).toContain('0.059 0.302 0.259');
    expect(pdf.toString('latin1')).toContain('/FontName /Nunito-Regular');
    expect(pdf.toString('latin1')).toContain('/FontName /Nunito-Bold');
    expect(pdf.toString('latin1')).toContain('/FontFile2');
    const s = pdf.toString('latin1'),
      i = Number(/startxref\n(\d+)/.exec(s)?.[1]);
    expect(s.slice(i, i + 4)).toBe('xref');
  });
});
