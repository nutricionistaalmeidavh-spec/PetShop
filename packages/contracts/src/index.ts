import { z } from 'zod';
import { PORTES, PERFIS, STATUS_AGENDAMENTO } from '@petshop/domain';

const texto = (max = 200) => z.string().trim().min(1, 'Obrigatório').max(max);
const opcional = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

/** Todo comando de escrita carrega um commandId para ser idempotente. */
export const comandoBase = z.object({ commandId: z.string().uuid() });

export const setupSchema = z.object({
  nome: texto(120),
  login: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/^[a-z0-9._-]+$/i, 'Use letras, números, ponto, hífen ou sublinhado'),
  senha: z.string().min(1).max(200),
  nomeLoja: texto(120)
});
export type SetupInput = z.infer<typeof setupSchema>;

export const loginSchema = z.object({ login: z.string().trim().min(1), senha: z.string().min(1) });

export const usuarioCriarSchema = comandoBase.extend({
  nome: texto(120),
  login: setupSchema.shape.login,
  senha: z.string().min(1).max(200),
  perfil: z.enum(PERFIS)
});

export function cpfValido(c: string) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  const digito = (n: number) => {
    const s = Array.from(c.slice(0, n)).reduce((a, d, i) => a + Number(d) * (n + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digito(9) === Number(c[9]) && digito(10) === Number(c[10]);
}
export const tutorSchema = comandoBase.extend({
  cpf: z
    .string()
    .trim()
    .max(20)
    .transform((v) => v.replace(/[.\-\s]/g, ''))
    .refine((v) => v === '' || cpfValido(v), 'CPF inválido')
    .transform((v) => v || null)
    .nullable()
    .optional(),
  nome: texto(120),
  telefone: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ''))
    .pipe(z.string().min(10, 'Telefone com DDD').max(13)),
  email: z
    .string()
    .trim()
    .email('E-mail inválido')
    .max(160)
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => v || null),
  observacoes: opcional(1000),
  consentimentoWhatsapp: z.boolean().default(false)
});
export type TutorInput = z.infer<typeof tutorSchema>;

export const petSchema = comandoBase.extend({
  tutorId: z.number().int().positive(),
  nome: texto(80),
  especie: z.enum(['cao', 'gato', 'outro']),
  raca: opcional(80),
  porte: z.enum(PORTES),
  nascimento: z.string().date().optional().nullable(),
  pesoGramas: z.number().int().positive().max(150_000).optional().nullable(),
  temperamento: opcional(200),
  alergias: opcional(500),
  observacoes: opcional(1000)
});
export type PetInput = z.infer<typeof petSchema>;

const linhaPorte = z.object({
  precoCentavos: z.number().int().min(0).max(10_000_000),
  duracaoMin: z
    .number()
    .int()
    .min(5)
    .max(24 * 60)
});

export const servicoSchema = comandoBase.extend({
  nome: texto(80),
  categoria: z.enum(['banho', 'tosa', 'banho_tosa', 'hidratacao', 'outro']),
  tabela: z.object({ P: linhaPorte, M: linhaPorte, G: linhaPorte, GG: linhaPorte })
});
export type ServicoInput = z.infer<typeof servicoSchema>;

export const reservaEstacaoSchema = z.object({
  etapa: z.enum(['em_banho', 'em_secagem', 'em_tosa']),
  estacaoId: z.number().int().positive(),
  inicioMin: z.number().int().min(0).max(30240),
  duracaoMin: z.number().int().positive().max(30240)
});
export type ReservaEstacaoInput = z.infer<typeof reservaEstacaoSchema>;
export const agendamentoSchema = comandoBase.extend({
  petId: z.number().int().positive(),
  servicoId: z.number().int().positive(),
  servicosAdicionais: z.array(z.number().int().positive()).max(20).default([]),
  profissionalId: z.number().int().positive().nullable().optional(),
  estacaoId: z.number().int().positive().nullable().optional(),
  reservas: z.array(reservaEstacaoSchema).max(3).optional(),
  recorrencia: z
    .object({
      intervaloDias: z.union([z.literal(7), z.literal(14), z.literal(28)]),
      quantidade: z.number().int().min(2).max(12)
    })
    .optional(),
  inicio: z.string().datetime({ offset: true }),
  observacoes: opcional(500)
});
export type AgendamentoInput = z.infer<typeof agendamentoSchema>;

export const statusSchema = comandoBase.extend({
  para: z.enum(STATUS_AGENDAMENTO),
  revision: z.number().int().min(1),
  motivo: opcional(300),
  acerto: z.enum(['dinheiro', 'pix', 'cartao', 'conta_tutor', 'isento', 'pacote']).optional(),
  pacoteId: z.string().uuid().optional()
});

export const paginacaoSchema = z.object({
  busca: z.string().trim().max(100).optional().default(''),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(25)
});
