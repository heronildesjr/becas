import { PrismaPg } from '@prisma/adapter-pg'
import { verificarConsistenciaEmFoto } from '../src/almoxarifado/consistencia'
import { PrismaClient } from '../src/generated/prisma/client'

try {
  process.loadEnvFile('../../.env')
} catch {
  // sem .env: as variáveis vêm do ambiente
}

/** Confere as projeções (unidade, saldo, saldo_fora) contra o livro de movimentos. Só leitura. */
async function principal(): Promise<void> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('Defina DATABASE_URL no .env')
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  try {
    const [unidades, movimentos] = await Promise.all([
      prisma.unidade.count(),
      prisma.movimento.count(),
    ])
    const resultado = await verificarConsistenciaEmFoto(prisma)
    if (resultado.ok) {
      console.log(
        `Estoque consistente: ${unidades} unidades e ${movimentos} movimentos conferidos.`,
      )
      return
    }
    console.error(`Estoque inconsistente: ${resultado.divergencias.length} divergências.`)
    for (const d of resultado.divergencias.slice(0, 50)) {
      console.error(`- ${d.alvo}, ${d.campo}: projeção ${d.projecao}, livro ${d.reconstruido}`)
    }
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

principal().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : String(erro))
  process.exitCode = 1
})
