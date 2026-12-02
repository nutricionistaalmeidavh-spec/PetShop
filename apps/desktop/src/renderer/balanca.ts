// Adaptado do parser numeric-weight de artisys-serialport 0.1.0 (MIT).
// Exige linha textual estável com unidade explícita.
export function pesoKg(linha: string): number | null {
  const s = linha.trim().replace(/\u0002|\u0003/g, '');
  if (/\b(?:US|UNSTABLE|OL|OVERLOAD|ERR)\b/i.test(s)) return null;
  const m = s.match(/^(?:ST[, ]+)?(?:GS[, ]+)?[+]?\s*(\d+(?:[.,]\d{1,3})?)\s*(kg|g)$/i);
  const valor = m?.[1],
    unidade = m?.[2];
  if (!valor || !unidade) return null;
  const n = Number(valor.replace(',', '.')) / (unidade.toLowerCase() === 'g' ? 1000 : 1);
  return Number.isFinite(n) && n > 0 && n <= 150 ? Math.round(n * 1000) / 1000 : null;
}
interface Porta {
  open: (opts: { baudRate: number; dataBits: 8; stopBits: 1; parity: 'none' }) => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  close: () => Promise<void>;
}
export async function lerPesoSerial(baudRate: number) {
  const serial = (navigator as Navigator & { serial?: { requestPort: () => Promise<Porta> } }).serial;
  if (!serial) throw Error('Leitura serial indisponível. Digite o peso manualmente.');
  const port = await serial.requestPort();
  let opened = false;
  try {
    await port.open({ baudRate, dataBits: 8, stopBits: 1, parity: 'none' });
    opened = true;
    if (!port.readable) throw Error('Porta sem leitura.');
    const reader = port.readable.getReader(),
      decoder = new TextDecoder();
    let buffer = '',
      timer: ReturnType<typeof setTimeout> | undefined;
    try {
      timer = setTimeout(() => void reader.cancel().catch(() => {}), 5000);
      for (;;) {
        const r = await reader.read();
        if (r.done) break;
        buffer += decoder.decode(r.value, { stream: true });
        if (buffer.length > 4096) throw Error('Resposta serial não reconhecida.');
        const lines = buffer.split(/[\r\n\x03]+/);
        buffer = lines.pop() ?? '';
        for (const l of lines) {
          const n = pesoKg(l);
          if (n !== null) return n;
        }
      }
      throw Error('Nenhuma leitura estável em kg/g. Verifique o protocolo ou digite o peso.');
    } finally {
      if (timer) clearTimeout(timer);
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  } finally {
    if (opened) await port.close().catch(() => {});
  }
}
