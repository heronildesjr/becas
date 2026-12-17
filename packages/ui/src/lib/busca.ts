/**
 * Decide o valor do campo de busca quando o `initial` (vindo da URL) muda.
 * Se o novo valor é o que o próprio campo acabou de emitir, o texto digitado
 * continua valendo (pode haver teclas novas ainda não enviadas); qualquer
 * outro valor vem de fora (limpar filtros, voltar no histórico) e o campo o segue.
 */
export function valorAposMudancaDeInitial(
  atual: string,
  initial: string,
  ultimoEmitido: string,
): string {
  return initial === ultimoEmitido ? atual : initial
}
