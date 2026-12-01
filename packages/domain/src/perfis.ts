export const PERFIS = ['admin', 'recepcao', 'banhista'] as const;
export type Perfil = (typeof PERFIS)[number];

export const ROTULO_PERFIL: Record<Perfil, string> = {
  admin: 'Administrador',
  recepcao: 'Recepção/Caixa',
  banhista: 'Banhista/Tosador'
};

export const PERMISSOES = [
  'usuarios.gerenciar',
  'servicos.gerenciar',
  'tutores.ler',
  'tutores.escrever',
  'agenda.ler',
  'agenda.escrever',
  'agenda.status',
  'backup.executar',
  'auditoria.ler',
  'erp.vender',
  'erp.gerenciar',
  'gestao.ler'
] as const;
export type Permissao = (typeof PERMISSOES)[number];

const MATRIZ: Record<Perfil, readonly Permissao[]> = {
  admin: PERMISSOES,
  recepcao: [
    'tutores.ler',
    'tutores.escrever',
    'agenda.ler',
    'agenda.escrever',
    'agenda.status',
    'erp.vender'
  ],
  banhista: ['agenda.ler', 'agenda.status']
};

export function temPermissao(perfil: Perfil, permissao: Permissao): boolean {
  return MATRIZ[perfil].includes(permissao);
}

export function permissoesDoPerfil(perfil: Perfil): readonly Permissao[] {
  return MATRIZ[perfil];
}
