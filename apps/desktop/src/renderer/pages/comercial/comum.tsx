import type { ReactNode } from 'react';

export type Produto = {
  id: string;
  nome: string;
  codigo: string | null;
  unidade: 'un' | 'kg';
  precoCentavos: number;
  minimo: number;
  saldo: number;
  disponivel: number;
  categoria: string;
  temFoto?: boolean;
  favorito?: boolean;
  marca: string;
  ativo: number;
};
export type Caixa = {
  id: string;
  abertura: number;
  esperadoCentavos: number;
  movimentos: { id: string; tipo: string; forma: string; valor: number; em: string }[];
};
export type Venda = {
  id: string;
  totalCentavos: number;
  em: string;
  estornadoEm: string | null;
  tutor: string | null;
  atendimentoId: string | null;
};
export type Conta = {
  id: string;
  tipo: string;
  descricao: string;
  valor: number;
  saldo: number;
  abatido: number;
  tutor: string | null;
  fornecedor: string | null;
  vencimento: string | null;
  cancelado_em: string | null;
};
export type Tutor = { id: number; nome: string };
export type Atendimento = {
  id: number;
  pet: string;
  petId: number;
  tutorId: number;
  tutor: string;
  precoCentavos: number;
  status: string;
  acerto?: string | null;
  servico?: string;
  categorias?: string | null;
};
export type Fornecedor = { id: string; nome: string };
export type Lote = {
  id: string;
  nome: string;
  codigo: string;
  validade: string | null;
  saldo: number;
  custoCentavos: number;
};

export const cent = (s: string) => {
  const n = s.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(n) ? Math.round(Number(n) * 100) : NaN;
};
export const quantidade = (p: Produto, s: string) => {
  const n = Number(s.replace(',', '.'));
  return p.unidade === 'kg' ? Math.round(n * 1000) : Number.isInteger(n) ? n : NaN;
};
export const exibirQtd = (p: Produto, n: number) =>
  p.unidade === 'kg' ? (n / 1000).toLocaleString('pt-BR') + ' kg' : n + ' un';
export const hoje = () => new Date().toLocaleDateString('sv-SE');
export const amanha = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString('sv-SE');
};
export const formaOp: ReactNode = (
  <>
    <option value="pix">Pix</option>
    <option value="dinheiro">Dinheiro</option>
    <option value="cartao">Cartão</option>
  </>
);
