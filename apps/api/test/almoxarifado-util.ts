import type { NestExpressApplication } from '@nestjs/platform-express'
import { chaveTexto, type TipoLocal } from '@becas/shared'
import { PrismaService } from '../src/prisma/prisma.service'

export { sessaoDe } from './catalogo-util'

export async function criarLocal(
  app: NestExpressApplication,
  dados: { nome?: string; paiId?: string | null; tipo?: TipoLocal; ativo?: boolean } = {},
) {
  const nome = dados.nome ?? 'Sala do acervo'
  return app.get(PrismaService).local.create({
    data: {
      nome,
      nomeChave: chaveTexto(nome),
      paiId: dados.paiId ?? null,
      tipo: dados.tipo ?? 'SALA',
      ativo: dados.ativo ?? true,
    },
  })
}

export async function criarFornecedor(
  app: NestExpressApplication,
  dados: { nome?: string; contato?: string | null; ativo?: boolean } = {},
) {
  const nome = dados.nome ?? 'Malharia Sol'
  return app.get(PrismaService).fornecedor.create({
    data: {
      nome,
      nomeChave: chaveTexto(nome),
      contato: dados.contato ?? null,
      ativo: dados.ativo ?? true,
    },
  })
}
