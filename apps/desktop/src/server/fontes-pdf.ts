import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
type Fonte = {
  nome: string;
  dados: Buffer;
  larguras: number[];
  bbox: number[];
  ascent: number;
  descent: number;
  capHeight: number;
};
let cache: { regular: Fonte; bold: Fonte } | undefined;
function carregar(nome: string): Fonte {
  const pasta =
    typeof __dirname === 'string' && existsSync(join(__dirname, 'fonts', nome + '.ttf'))
      ? join(__dirname, 'fonts')
      : fileURLToPath(new URL('./vendor/fonts/', import.meta.url));
  const dados = readFileSync(join(pasta, nome + '.ttf'));
  const tabelas = new Map<string, number>();
  for (let i = 0; i < dados.readUInt16BE(4); i++) {
    const p = 12 + i * 16;
    tabelas.set(dados.toString('ascii', p, p + 4), dados.readUInt32BE(p + 8));
  }
  function tabela(t: string) {
    const p = tabelas.get(t);
    if (p === undefined) throw Error('Tabela TrueType ausente: ' + t);
    return p;
  }
  const head = tabela('head'),
    hhea = tabela('hhea'),
    hmtx = tabela('hmtx'),
    cmap = tabela('cmap'),
    os2 = tabela('OS/2');
  const unidades = dados.readUInt16BE(head + 18);
  const escala = (v: number) => Math.round((v * 1000) / unidades);
  const metricas = dados.readUInt16BE(hhea + 34);
  let formato4 = -1;
  for (let i = 0; i < dados.readUInt16BE(cmap + 2); i++) {
    const p = cmap + 4 + 8 * i,
      off = cmap + dados.readUInt32BE(p + 4);
    if (dados.readUInt16BE(off) === 4 && (dados.readUInt16BE(p) === 0 || dados.readUInt16BE(p) === 3)) {
      formato4 = off;
      if (dados.readUInt16BE(p) === 3 && dados.readUInt16BE(p + 2) === 1) break;
    }
  }
  if (formato4 < 0 || !unidades || !metricas) throw Error('Fonte TrueType sem mapeamento compatível.');
  const segmentos = dados.readUInt16BE(formato4 + 6) / 2,
    fim = formato4 + 14,
    inicio = fim + segmentos * 2 + 2,
    delta = inicio + segmentos * 2,
    range = delta + segmentos * 2;
  function glifo(c: number) {
    for (let i = 0; i < segmentos; i++) {
      const e = dados.readUInt16BE(fim + 2 * i),
        s = dados.readUInt16BE(inicio + 2 * i);
      if (c > e || c < s) continue;
      const d = dados.readInt16BE(delta + 2 * i),
        r = dados.readUInt16BE(range + 2 * i);
      if (!r) return (c + d) & 65535;
      const g = dados.readUInt16BE(range + 2 * i + r + 2 * (c - s));
      return g ? (g + d) & 65535 : 0;
    }
    return 0;
  }
  const larguras = Array.from({ length: 256 }, (_, c) => {
    const g = glifo(c);
    return escala(dados.readUInt16BE(hmtx + 4 * Math.min(g, metricas - 1)));
  });
  return {
    nome,
    dados,
    larguras,
    bbox: [36, 38, 40, 42].map((o) => escala(dados.readInt16BE(head + o))),
    ascent: escala(dados.readInt16BE(hhea + 4)),
    descent: escala(dados.readInt16BE(hhea + 6)),
    capHeight: escala(
      dados.readUInt16BE(os2) >= 2 ? dados.readInt16BE(os2 + 88) : dados.readInt16BE(hhea + 4)
    )
  };
}
export function fontesPdf() {
  return (cache ??= { regular: carregar('Nunito-Regular'), bold: carregar('Nunito-Bold') });
}
export function medirTextoPdf(s: string, size: number, negrito = false) {
  const f = negrito ? fontesPdf().bold : fontesPdf().regular;
  return (Array.from(s).reduce((n, c) => n + (f.larguras[c.charCodeAt(0)] ?? 600), 0) * size) / 1000;
}
export function objetoFontePdf(f: Fonte, add: (s: string | Buffer) => number) {
  const arquivo = add(
    Buffer.concat([
      Buffer.from('<< /Length ' + f.dados.length + ' /Length1 ' + f.dados.length + ' >>\nstream\n'),
      f.dados,
      Buffer.from('\nendstream')
    ])
  );
  const descriptor = add(
    '<< /Type /FontDescriptor /FontName /' +
      f.nome +
      ' /Flags 32 /FontBBox [' +
      f.bbox.join(' ') +
      '] /ItalicAngle 0 /Ascent ' +
      f.ascent +
      ' /Descent ' +
      f.descent +
      ' /CapHeight ' +
      f.capHeight +
      ' /StemV 80 /FontFile2 ' +
      arquivo +
      ' 0 R >>'
  );
  return (
    '<< /Type /Font /Subtype /TrueType /BaseFont /' +
    f.nome +
    ' /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [' +
    f.larguras.slice(32).join(' ') +
    '] /FontDescriptor ' +
    descriptor +
    ' 0 R >>'
  );
}
