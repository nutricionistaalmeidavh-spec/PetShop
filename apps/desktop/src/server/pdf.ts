// Gerador PDF 1.4 local, A4, fontes Base14 WinAnsi. Sem HTML remoto, sem serviços externos.
const W = 595,
  H = 842;
type Col = { titulo: string; largura: number };
const texto = (v: unknown) =>
  String(v ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(
      /[\u0100-\u{10ffff}]/gu,
      (c) => ({ '–': '-', '—': '-', '’': "'", '“': '"', '”': '"', '…': '...' })[c] ?? '?'
    );
const literal = (v: unknown) => '(' + texto(v).replace(/[\\()]/g, '\\$&') + ')';
function linhas(v: unknown, n: number) {
  const words = texto(v).trim().split(/\s+/),
    out: string[] = [];
  let line = '';
  for (let word of words) {
    while (word.length > n) {
      if (line) {
        out.push(line);
        line = '';
      }
      out.push(word.slice(0, n));
      word = word.slice(n);
    }
    if (!word) continue;
    if (line && line.length + 1 + word.length > n) {
      out.push(line);
      line = word;
    } else line += (line ? ' ' : '') + word;
  }
  if (line || !out.length) out.push(line);
  return out;
}
// Cadastro armazena JPEG; leia apenas dimensões e componentes, sem decodificar pixels.
export function dimensoesJpeg(dados: Uint8Array) {
  if (dados.length < 4 || dados[0] !== 255 || dados[1] !== 216) return null;
  let i = 2;
  while (i + 3 < dados.length) {
    if (dados[i++] !== 255) return null;
    while (dados[i] === 255) i++;
    const m = dados[i++];
    if (m === undefined || m === 217 || m === 218) return null;
    if (m === 1 || (m >= 208 && m <= 215)) continue;
    const n = ((dados[i] ?? 0) << 8) | (dados[i + 1] ?? 0);
    if (n < 2 || i + n > dados.length) return null;
    if ([192, 193, 194].includes(m) && n >= 8) {
      const altura = ((dados[i + 3] ?? 0) << 8) | (dados[i + 4] ?? 0),
        largura = ((dados[i + 5] ?? 0) << 8) | (dados[i + 6] ?? 0),
        componentes = dados[i + 7];
      return largura > 0 &&
        altura > 0 &&
        largura <= 16384 &&
        altura <= 16384 &&
        dados[i + 2] === 8 &&
        (componentes === 1 || componentes === 3)
        ? { largura, altura, componentes }
        : null;
    }
    i += n;
  }
  return null;
}
export function gerarPdf({
  loja,
  titulo,
  subtitulo,
  notas = [],
  colunas,
  registros,
  foto
}: {
  loja: string;
  titulo: string;
  subtitulo: string;
  notas?: string[];
  colunas: Col[];
  registros: unknown[][];
  foto?: Uint8Array | null;
}) {
  const imagem = foto ? dimensoesJpeg(foto) : null;
  if (colunas.reduce((n, c) => n + c.largura, 0) > 511) throw Error('Colunas excedem A4.');
  const pages: string[][] = [];
  let page: string[] = [],
    y = 0;
  const txt = (s: unknown, x: number, yy: number, size = 10, font = 'F1', color = '0.12 0.17 0.23') =>
    page.push(
      'BT /' +
        font +
        ' ' +
        size +
        ' Tf ' +
        color +
        ' rg 1 0 0 1 ' +
        x +
        ' ' +
        yy +
        ' Tm ' +
        literal(s) +
        ' Tj ET'
    );
  const rect = (x: number, yy: number, w: number, h: number, c: string) =>
    page.push(c + ' rg ' + x + ' ' + yy + ' ' + w + ' ' + h + ' re f');
  function begin() {
    page = [];
    pages.push(page);
    rect(0, 762, W, 80, '0.059 0.302 0.259');
    rect(0, 758, W, 4, '0.886 0.439 0.165');
    txt(loja.slice(0, 72), 42, 812, 11, 'F2', '1 1 1');
    txt(titulo, 42, 788, 17, 'F2', '1 1 1');
    txt(subtitulo.slice(0, 95), 42, 773, 9, 'F1', '1 1 1');
    y = 738;
    if (pages.length === 1) {
      if (imagem) {
        const scale = Math.min(112 / imagem.largura, 90 / imagem.altura);
        const w = imagem.largura * scale,
          h = imagem.altura * scale;
        page.push(
          'q ' + w.toFixed(3) + ' 0 0 ' + h.toFixed(3) + ' 42 ' + (y - h).toFixed(3) + ' cm /PetFoto Do Q'
        );
        txt('Foto do cadastro', 42 + w + 12, y - 20, 10, 'F2');
        y -= Math.ceil(h) + 14;
      }
      for (const n of notas) {
        for (const l of linhas(n, 90)) {
          txt(l, 42, y, 9, 'F3');
          y -= 13;
        }
      }
      y -= 6;
    }
    rect(42, y - 19, 511, 22, '0.88 0.94 0.90');
    let x = 46;
    for (const c of colunas) {
      txt(c.titulo, x, y - 11, 9, 'F2');
      x += c.largura;
    }
    y -= 28;
  }
  begin();
  if (!registros.length) {
    txt('Nenhum registro encontrado.', 46, y - 12, 10);
  }
  for (const [i, row] of registros.entries()) {
    const wrapped = colunas.map((c, j) => linhas(row[j], Math.max(5, Math.floor((c.largura - 8) / 5.4))));
    let offset = 0;
    const maxLines = Math.max(...wrapped.map((a) => a.length));
    while (offset < maxLines) {
      if (y < 74) begin();
      const take = Math.min(maxLines - offset, Math.floor((y - 58 - 10) / 12));
      if (take < 1) {
        begin();
        continue;
      }
      const h = take * 12 + 10;
      if (i % 2 === 0) rect(42, y - h, 511, h, '0.98 0.96 0.93');
      let x = 46;
      for (const [j, coluna] of colunas.entries()) {
        for (let k = 0; k < take; k++) txt(wrapped[j]?.[offset + k] ?? '', x, y - 13 - k * 12, 9, 'F3');
        x += coluna.largura;
      }
      y -= h;
      offset += take;
    }
  }
  for (const [i, pagina] of pages.entries()) {
    page = pagina;
    txt('PetShop ArtiSys | Relatório gerencial, não fiscal', 42, 34, 9, 'F1');
    txt('Página ' + (i + 1) + '/' + pages.length, 475, 34, 9, 'F1');
  }
  const objects: Buffer[] = [];
  const add = (v: string | Buffer) => {
    objects.push(typeof v === 'string' ? Buffer.from(v, 'latin1') : v);
    return objects.length;
  };
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add('');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  const fotoId =
    imagem && foto
      ? add(
          Buffer.concat([
            Buffer.from(
              '<< /Type /XObject /Subtype /Image /Width ' +
                imagem.largura +
                ' /Height ' +
                imagem.altura +
                ' /ColorSpace /' +
                (imagem.componentes === 1 ? 'DeviceGray' : 'DeviceRGB') +
                ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
                foto.length +
                ' >>\nstream\n'
            ),
            Buffer.from(foto),
            Buffer.from('\nendstream')
          ])
        )
      : null;
  const kids: number[] = [];
  for (const commands of pages) {
    const stream = Buffer.from(commands.join('\n'), 'latin1');
    const content = add(
      Buffer.concat([
        Buffer.from('<< /Length ' + stream.length + ' >>\nstream\n'),
        stream,
        Buffer.from('\nendstream')
      ])
    );
    kids.push(
      add(
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
          W +
          ' ' +
          H +
          '] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> ' +
          (fotoId ? ' /XObject << /PetFoto ' + fotoId + ' 0 R >> ' : '') +
          ' >> /Contents ' +
          content +
          ' 0 R >>'
      )
    );
  }
  objects[1] = Buffer.from(
    '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map((id) => id + ' 0 R').join(' ') + '] >>'
  );
  const cabecalho = Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1');
  const out = [cabecalho],
    offsets = [0];
  let pos = cabecalho.length;
  for (const [i, objeto] of objects.entries()) {
    offsets.push(pos);
    const o = Buffer.concat([Buffer.from(i + 1 + ' 0 obj\n'), objeto, Buffer.from('\nendobj\n')]);
    out.push(o);
    pos += o.length;
  }
  out.push(
    Buffer.from(
      'xref\n0 ' +
        offsets.length +
        '\n0000000000 65535 f \n' +
        offsets
          .slice(1)
          .map((n) => String(n).padStart(10, '0') + ' 00000 n \n')
          .join('') +
        'trailer\n<< /Size ' +
        offsets.length +
        ' /Root 1 0 R >>\nstartxref\n' +
        pos +
        '\n%%EOF\n'
    )
  );
  return Buffer.concat(out);
}
