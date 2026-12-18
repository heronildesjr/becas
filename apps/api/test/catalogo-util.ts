import type { NestExpressApplication } from '@nestjs/platform-express'
import {
  chaveTexto,
  type Condicao,
  type PapelEquipe,
  type Rastreio,
  type RegraCor,
} from '@becas/shared'
import { PrismaService } from '../src/prisma/prisma.service'
import { bearer, criarUsuario, entrar } from './helpers'

/** Cria um usuário do papel e devolve o cabeçalho Authorization. */
export async function sessaoDe(app: NestExpressApplication, papel: PapelEquipe): Promise<string> {
  const email = `${papel.toLowerCase()}@exemplo.local`
  await criarUsuario(app, { email, papel, nome: papel })
  return bearer((await entrar(app, email)).accessToken)
}

export interface NovoTamanho {
  rotulo: string
  medidaMin?: number | null
  medidaMax?: number | null
}

export async function criarGrade(
  app: NestExpressApplication,
  dados: { nome?: string; ativo?: boolean; tamanhos?: (string | NovoTamanho)[] } = {},
) {
  const nome = dados.nome ?? 'Becas PP a XGG'
  const tamanhos = (dados.tamanhos ?? ['P', 'M', 'G']).map((t) =>
    typeof t === 'string' ? { rotulo: t } : t,
  )
  return app.get(PrismaService).grade.create({
    data: {
      nome,
      nomeChave: chaveTexto(nome),
      ativo: dados.ativo ?? true,
      tamanhos: {
        create: tamanhos.map((t, ordem) => ({
          rotulo: t.rotulo,
          rotuloChave: chaveTexto(t.rotulo),
          ordem,
          medidaMin: t.medidaMin ?? null,
          medidaMax: t.medidaMax ?? null,
        })),
      },
    },
    include: { tamanhos: { orderBy: { ordem: 'asc' } } },
  })
}

export async function criarTipo(
  app: NestExpressApplication,
  dados: {
    gradeId: string
    nome?: string
    rastreio?: Rastreio
    condicaoMinLocacao?: Condicao
    limiaresReavaliacao?: number[]
    ativo?: boolean
  },
) {
  const nome = dados.nome ?? 'Beca'
  return app.get(PrismaService).tipoPeca.create({
    data: {
      nome,
      nomeChave: chaveTexto(nome),
      rastreio: dados.rastreio ?? 'UNITARIO',
      gradeId: dados.gradeId,
      condicaoMinLocacao: dados.condicaoMinLocacao ?? 'USADA',
      limiaresReavaliacao: dados.limiaresReavaliacao ?? [],
      ativo: dados.ativo ?? true,
    },
  })
}

export async function criarModelo(
  app: NestExpressApplication,
  dados: { tipoPecaId: string; nome?: string; descricao?: string | null; ativo?: boolean },
) {
  const nome = dados.nome ?? 'Beca tradicional'
  return app.get(PrismaService).modelo.create({
    data: {
      tipoPecaId: dados.tipoPecaId,
      nome,
      nomeChave: chaveTexto(nome),
      descricao: dados.descricao ?? null,
      ativo: dados.ativo ?? true,
    },
  })
}

export async function criarVariante(
  app: NestExpressApplication,
  dados: { modeloId: string; tamanhoId: string; cor?: string; ativo?: boolean },
) {
  const cor = dados.cor ?? 'Preto'
  return app.get(PrismaService).variante.create({
    data: {
      modeloId: dados.modeloId,
      tamanhoId: dados.tamanhoId,
      cor,
      corChave: chaveTexto(cor),
      ativo: dados.ativo ?? true,
    },
  })
}

export interface NovoItemKit {
  tipoPecaId: string
  modeloId?: string | null
  qtd?: number
  obrigatorio?: boolean
  regraCor?: RegraCor
  corFixa?: string | null
  condicaoMin?: Condicao | null
}

export async function criarKit(
  app: NestExpressApplication,
  dados: { nome?: string; ativo?: boolean; itens: NovoItemKit[] },
) {
  const nome = dados.nome ?? 'Beca completa'
  return app.get(PrismaService).kit.create({
    data: {
      nome,
      nomeChave: chaveTexto(nome),
      ativo: dados.ativo ?? true,
      itens: {
        create: dados.itens.map((i, ordem) => ({
          ordem,
          tipoPecaId: i.tipoPecaId,
          modeloId: i.modeloId ?? null,
          qtd: i.qtd ?? 1,
          obrigatorio: i.obrigatorio ?? true,
          regraCor: i.regraCor ?? 'FIXA',
          corFixa: i.corFixa ?? null,
          corFixaChave:
            i.corFixa === undefined || i.corFixa === null ? null : chaveTexto(i.corFixa),
          condicaoMin: i.condicaoMin ?? null,
        })),
      },
    },
    include: { itens: { orderBy: { ordem: 'asc' } } },
  })
}
