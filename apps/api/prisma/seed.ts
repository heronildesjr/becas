import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'
import { semearCatalogo } from '../src/catalogo/semear-catalogo'
import { lerEntradaSeed, semearAdmin } from '../src/usuarios/semear-admin'

try {
  process.loadEnvFile('../../.env')
} catch {
  // sem .env: as variáveis vêm do ambiente
}

async function principal(): Promise<void> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('Defina DATABASE_URL no .env')
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  try {
    const resultado = await semearAdmin(prisma, lerEntradaSeed(process.env))
    console.log(
      resultado === 'criado'
        ? 'ADMIN inicial criado.'
        : 'Nada a fazer: já existe um ADMIN ativo ou o e-mail já está cadastrado.',
    )
    if (process.env.SEED_CATALOGO_EXEMPLO === 'true') {
      const { criados } = await semearCatalogo(prisma)
      console.log(
        `Catálogo de exemplo: ${criados.grades} grades, ${criados.tipos} tipos, ${criados.modelos} modelos, ${criados.variantes} variantes e ${criados.kits} kits criados.`,
      )
    }
  } finally {
    await prisma.$disconnect()
  }
}

principal().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : String(erro))
  process.exitCode = 1
})
