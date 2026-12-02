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
export function gerarPdf({
  loja,
  titulo,
  subtitulo,
  notas = [],
  colunas,
  registros
}: {
  loja: string;
  titulo: string;
  subtitulo: string;
  notas?: string[];
  colunas: Col[];
  registros: unknown[][];
}) {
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
    rect(0, 762, W, 80, '0.035 0.12 0.23');
    txt(loja.slice(0, 72), 42, 812, 11, 'F2', '1 1 1');
    txt(titulo, 42, 788, 17, 'F2', '1 1 1');
    txt(subtitulo.slice(0, 95), 42, 773, 9, 'F1', '1 1 1');
    y = 738;
    if (pages.length === 1) {
      for (const n of notas) {
        for (const l of linhas(n, 90)) {
          txt(l, 42, y, 9, 'F3');
          y -= 13;
        }
      }
      y -= 6;
    }
    rect(42, y - 19, 511, 22, '0.88 0.92 0.97');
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
  for (let i = 0; i < registros.length; i++) {
    const row = registros[i]!,
      wrapped = colunas.map((c, j) => linhas(row[j], Math.max(5, Math.floor((c.largura - 8) / 5.4)))),
      height = Math.max(...wrapped.map((a) => a.length)) * 12 + 10;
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
      if (i % 2 === 0) rect(42, y - h, 511, h, '0.96 0.97 0.99');
      let x = 46;
      for (let j = 0; j < colunas.length; j++) {
        for (let k = 0; k < take; k++) txt(wrapped[j]?.[offset + k] ?? '', x, y - 13 - k * 12, 9, 'F3');
        x += colunas[j]!.largura;
      }
      y -= h;
      offset += take;
    }
    void height;
  }
  for (let i = 0; i < pages.length; i++) {
    page = pages[i]!;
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
          '] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ' +
          content +
          ' 0 R >>'
      )
    );
  }
  objects[1] = Buffer.from(
    '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map((id) => id + ' 0 R').join(' ') + '] >>'
  );
  const out = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')],
    offsets = [0];
  let pos = out[0]!.length;
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pos);
    const o = Buffer.concat([Buffer.from(i + 1 + ' 0 obj\n'), objects[i]!, Buffer.from('\nendobj\n')]);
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
