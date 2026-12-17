import { execSync } from 'node:child_process'
import { criarClienteS3, garantirBucket } from '../src/arquivos/armazenamento'
import { validarEnv } from '../src/config/env'
import { urlBancoTeste } from './banco-teste'

export default async function setup(): Promise<void> {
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

  // bucket próprio dos testes no MinIO de desenvolvimento (nunca o de desenvolvimento)
  const env = validarEnv({ ...process.env, NODE_ENV: 'test', DATABASE_URL: url })
  try {
    await garantirBucket(criarClienteS3(env), env.S3_BUCKET_EFETIVO)
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : String(erro)
    throw new Error(
      `Não foi possível preparar o bucket de testes "${env.S3_BUCKET_EFETIVO}". O MinIO está no ar? Suba o compose de desenvolvimento (pnpm infra:up).\n${detalhe}`,
      { cause: erro },
    )
  }
}
