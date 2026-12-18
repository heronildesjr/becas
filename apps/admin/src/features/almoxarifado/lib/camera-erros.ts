/** Por que a câmera não abriu, em palavras de quem opera (nada de nome de exceção na tela). */
export function mensagemDeErroDaCamera(nome: string, contextoSeguro: boolean): string {
  if (!contextoSeguro) {
    return 'A câmera só funciona em HTTPS ou no próprio computador. Use o leitor ou digite o código.'
  }
  switch (nome) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Libere a câmera nas permissões do navegador e tente de novo.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Nenhuma câmera encontrada neste aparelho. Use o leitor ou digite o código.'
    case 'NotReadableError':
    case 'AbortError':
      return 'A câmera está em uso por outro programa. Feche-o e tente de novo.'
    default:
      return 'Não foi possível abrir a câmera. Use o leitor ou digite o código.'
  }
}
