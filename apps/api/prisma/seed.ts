import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'
import { criarServicosDoSeed, semearAlmoxarifado } from '../src/almoxarifado/semear-almoxarifado'
import { semearCatalogo } from '../src/catalogo/semear-catalogo'
import { validarEnv } from '../src/config/env'
import { semearEstoque } from '../src/estoque/semear-estoque'
import { AprovacaoService } from '../src/inventario/aprovacao.service'
import { ContagensService } from '../src/inventario/contagens.service'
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
    if (process.env.SEED_ALMOXARIFADO_EXEMPLO === 'true') {
      const servicos = criarServicosDoSeed(validarEnv(process.env))
      try {
        const r = await semearAlmoxarifado(servicos)
        console.log(
          r.criado
            ? `Almoxarifado de exemplo: ${r.locais} locais, ${r.fornecedores} fornecedores, ${r.lotes} lotes, ${r.unidades} unidades, ${r.pecasEmSaldo} peças em saldo, ${r.movimentos} movimentos e ${r.fotos} fotos.`
            : 'Almoxarifado de exemplo: já tem dados, nada a fazer.',
        )
        for (const aviso of r.avisos) console.warn(aviso)
      } finally {
        await servicos.prisma.$disconnect()
      }
    }
    if (process.env.SEED_ESTOQUE_EXEMPLO === 'true') {
      const { prisma: db, almoxarifado } = criarServicosDoSeed(validarEnv(process.env))
      try {
        const contagens = new ContagensService(db)
        const r = await semearEstoque({
          prisma: db,
          contagens,
          aprovacao: new AprovacaoService(db, almoxarifado, contagens),
        })
        console.log(
          r.criado
            ? `Estoque de exemplo: ${r.contagens} contagens e ${r.minimos} mínimos (${r.abaixoDoMinimo} abaixo).`
            : 'Estoque de exemplo: já tem contagem, nada a fazer.',
        )
      } finally {
        await db.$disconnect()
      }
    }
  } finally {
    await prisma.$disconnect()
  }
}

principal().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : String(erro))
  process.exitCode = 1
})
