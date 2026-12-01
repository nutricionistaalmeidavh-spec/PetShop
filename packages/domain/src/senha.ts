export const SENHA_MIN = 12;

/** Retorna a lista de problemas da senha (vazia = senha aceita). */
export function problemasDaSenha(senha: string): string[] {
  const problemas: string[] = [];
  if (senha.length < SENHA_MIN) problemas.push(`Use pelo menos ${SENHA_MIN} caracteres.`);
  if (!/[A-Za-zÀ-ÿ]/.test(senha)) problemas.push('Inclua letras.');
  if (!/\d/.test(senha)) problemas.push('Inclua números.');
  if (/^(.)\1+$/.test(senha)) problemas.push('Não repita o mesmo caractere.');
  return problemas;
}
