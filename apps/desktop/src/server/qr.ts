import QRCode from 'qrcode';
export function matrizQr(texto: string): boolean[][] {
  const { modules } = QRCode.create(texto, { errorCorrectionLevel: 'M' });
  return Array.from({ length: modules.size }, (_, y) =>
    Array.from({ length: modules.size }, (_, x) => !!modules.get(y, x))
  );
}
export function qrDataUrl(url: string): string {
  const matriz = matrizQr(url),
    size = matriz.length + 8;
  const path = matriz
    .flatMap((row, y) => row.map((b, x) => (b ? 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z' : '')))
    .join('');
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    size +
    ' ' +
    size +
    '" shape-rendering="crispEdges"><rect width="' +
    size +
    '" height="' +
    size +
    '" fill="white"/><path d="' +
    path +
    '" fill="black"/></svg>';
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}
