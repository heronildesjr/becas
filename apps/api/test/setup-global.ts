import { execSync } from 'node:child_process'
import { urlBancoTeste } from './banco-teste'

export default function setup(): void {
  const url = urlBancoTeste()
  try {
    execSync('pnpm exec prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    })
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : String(erro)
    throw new Error(
      `Não foi possível preparar o banco de testes. A infra de desenvolvimento está de pé (pnpm infra:up)?\n${detalhe}`,
      { cause: erro },
    )
  }
}
