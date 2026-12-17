import { emailSchema, senhaSchema } from '@becas/shared'
import { z } from 'zod'
import { gerarHashSenha } from '../auth/senha'
import type { PrismaClient } from '../generated/prisma/client'

const entradaSchema = z.object({
  nome: z.string().trim().min(2, { error: 'SEED_ADMIN_NOME deve ter pelo menos 2 caracteres' }),
  email: emailSchema,
  senha: senhaSchema,
})

export type EntradaSeedAdmin = z.input<typeof entradaSchema>
export type ResultadoSeed = 'criado' | 'existente'

/** Lê SEED_ADMIN_* do ambiente. Falha com mensagem clara se faltar algo. */
export function lerEntradaSeed(env: Record<string, string | undefined>): EntradaSeedAdmin {
  const faltando = ['SEED_ADMIN_NOME', 'SEED_ADMIN_EMAIL', 'SEED_ADMIN_SENHA'].filter(
    (chave) => !env[chave],
  )
  if (faltando.length > 0) {
    throw new Error(`Defina no .env: ${faltando.join(', ')}`)
  }
  return {
    nome: env.SEED_ADMIN_NOME ?? '',
    email: env.SEED_ADMIN_EMAIL ?? '',
    senha: env.SEED_ADMIN_SENHA ?? '',
  }
}

/**
 * Cria o primeiro ADMIN. Idempotente: se o e-mail já existe ou já há um ADMIN ativo, não
 * altera nada. Senha com menos de 10 caracteres falha antes de tocar no banco.
 */
export async function semearAdmin(
  prisma: Pick<PrismaClient, 'usuario'>,
  entrada: EntradaSeedAdmin,
): Promise<ResultadoSeed> {
  const resultado = entradaSchema.safeParse(entrada)
  if (!resultado.success) {
    const problemas = resultado.error.issues.map((p) => `${p.path.join('.')}: ${p.message}`)
    throw new Error(`Dados do ADMIN inicial inválidos: ${problemas.join('; ')}`)
  }
  const { nome, email, senha } = resultado.data

  const jaExiste = await prisma.usuario.findFirst({
    where: { OR: [{ email }, { papel: 'ADMIN', ativo: true }] },
    select: { id: true },
  })
  if (jaExiste) return 'existente'

  await prisma.usuario.create({
    data: { nome, email, papel: 'ADMIN', senhaHash: await gerarHashSenha(senha) },
  })
  return 'criado'
}
