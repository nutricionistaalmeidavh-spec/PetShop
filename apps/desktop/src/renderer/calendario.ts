// Datas civis no fuso do computador; usa meio-dia para evitar saltos na navegação.
export const dataChave = (d: Date) => d.toLocaleDateString('sv-SE');
const local = (d: string) => new Date(d + 'T12:00:00');
export function somarDias(dia: string, n: number) {
  const d = local(dia);
  d.setDate(d.getDate() + n);
  return dataChave(d);
}
export function inicioSemana(dia: string) {
  const d = local(dia);
  return somarDias(dia, -((d.getDay() + 6) % 7));
}
export function navegar(dia: string, periodo: number, n: number) {
  if (periodo !== 30) return somarDias(dia, n * periodo);
  const d = local(dia);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return dataChave(d);
}
export function intervaloAgenda(dia: string, periodo: number) {
  let inicio = dia,
    dias = 1;
  if (periodo === 7) {
    inicio = inicioSemana(dia);
    dias = 7;
  }
  if (periodo === 30) {
    const first = dia.slice(0, 7) + '-01',
      d = local(first);
    d.setMonth(d.getMonth() + 1);
    const next = dataChave(d);
    inicio = inicioSemana(first);
    let fim = inicioSemana(next);
    if (fim !== next) fim = somarDias(fim, 7);
    dias = Math.round((Date.parse(fim) - Date.parse(inicio)) / 86400000);
  }
  return {
    inicio,
    fim: somarDias(inicio, dias),
    dias: Array.from({ length: dias }, (_, i) => somarDias(inicio, i))
  };
}
export type EventoCalendario = { id: number; inicio: string; fim: string };
export function eventosDia<T extends EventoCalendario>(eventos: T[], dia: string) {
  const de = new Date(dia + 'T00:00:00').getTime(),
    ate = new Date(somarDias(dia, 1) + 'T00:00:00').getTime();
  return eventos
    .filter((e) => Date.parse(e.inicio) < ate && Date.parse(e.fim) > de)
    .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio) || a.id - b.id);
}
function minuto(iso: string, dia: string, fim = false) {
  const d = new Date(iso),
    chave = dataChave(d);
  if (chave < dia) return 0;
  if (chave > dia) return 1440;
  const n = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  return fim && n === 0 ? 0 : n;
}
export function colunasDia<T extends EventoCalendario>(eventos: T[], dia: string) {
  const finais: number[] = [],
    itens = eventosDia(eventos, dia).map((e) => {
      const inicio = minuto(e.inicio, dia),
        fim = Math.max(inicio + 1, minuto(e.fim, dia, true));
      let faixa = finais.findIndex((f) => f <= inicio);
      if (faixa < 0) faixa = finais.length;
      finais[faixa] = fim;
      return { evento: e, inicio, fim, faixa };
    });
  return { itens, faixas: Math.max(1, finais.length) };
}

/** União de intervalos em minutos: sobreposições não contam duas vezes. */
export function minutosOcupados(intervalos: { inicio: number; fim: number }[]) {
  let total = 0,
    fim = 0;
  for (const i of [...intervalos].sort((a, b) => a.inicio - b.inicio)) {
    total += Math.max(0, i.fim - Math.max(i.inicio, fim));
    fim = Math.max(fim, i.fim);
  }
  return total;
}
