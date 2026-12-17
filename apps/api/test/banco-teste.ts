/**
 * Resolve a URL do banco de testes e recusa qualquer banco cujo nome não termine em `_test`.
 * Os testes truncam tabelas: apontar para o banco de desenvolvimento apagaria dados.
 */
export function urlBancoTeste(): string {
  try {
    process.loadEnvFile('../../.env')
  } catch {
    // sem .env: as variáveis vêm do ambiente
  }
  const url = process.env.DATABASE_URL_TEST
  if (!url) {
    throw new Error('DATABASE_URL_TEST não definida. Configure o .env a partir do .env.example.')
  }
  const nome = new URL(url).pathname.replace(/^\//, '')
  if (!nome.endsWith('_test')) {
    throw new Error(
      `DATABASE_URL_TEST aponta para "${nome}". Por segurança o nome do banco de testes deve terminar em "_test".`,
    )
  }
  return url
}
