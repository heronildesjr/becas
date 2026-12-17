import {
  chaveTexto,
  condicaoAtende,
  type Condicao,
  type Rastreio,
  type RegraCor,
} from '@becas/shared'
import type { PrismaClient } from '../generated/prisma/client'

export interface TamanhoSeed {
  rotulo: string
  medidaMin: number | null
  medidaMax: number | null
}
export interface GradeSeed {
  nome: string
  tamanhos: TamanhoSeed[]
}
export interface TipoSeed {
  nome: string
  rastreio: Rastreio
  /** Nome da grade (do seed). */
  grade: string
  condicaoMinLocacao: Condicao
  limiaresReavaliacao: number[]
  prepDias: number
  higienizacaoDias: number
}
export interface ModeloSeed {
  nome: string
  /** Nome do tipo (do seed). */
  tipo: string
  cores: string[]
}
export interface ItemKitSeed {
  tipo: string
  modelo?: string
  qtd: number
  obrigatorio: boolean
  regraCor: RegraCor
  condicaoMin: Condicao | null
}
export interface KitSeed {
  nome: string
  descricao: string | null
  itens: ItemKitSeed[]
}

const faixa = (rotulo: string, medidaMin: number, medidaMax: number): TamanhoSeed => ({
  rotulo,
  medidaMin,
  medidaMax,
})

export const GRADES_SEED: GradeSeed[] = [
  {
    nome: 'Becas PP a XGG',
    tamanhos: [
      faixa('PP', 150, 157),
      faixa('P', 158, 164),
      faixa('M', 165, 172),
      faixa('G', 173, 180),
      faixa('GG', 181, 188),
      faixa('XGG', 189, 200),
    ],
  },
  {
    nome: 'Capelos 54 a 62 cm',
    tamanhos: [54, 55, 56, 57, 58, 59, 60, 61, 62].map((n) => faixa(String(n), n, n)),
  },
  { nome: 'Tamanho único', tamanhos: [{ rotulo: 'Único', medidaMin: null, medidaMax: null }] },
]

const tipoSeed = (
  nome: string,
  rastreio: Rastreio,
  grade: string,
  higienizacaoDias = 2,
): TipoSeed => ({
  nome,
  rastreio,
  grade,
  condicaoMinLocacao: 'USADA',
  limiaresReavaliacao: rastreio === 'UNITARIO' ? [10, 25] : [],
  prepDias: 1,
  higienizacaoDias,
})

export const TIPOS_SEED: TipoSeed[] = [
  tipoSeed('Beca', 'UNITARIO', 'Becas PP a XGG'),
  tipoSeed('Capelo', 'UNITARIO', 'Capelos 54 a 62 cm'),
  tipoSeed('Faixa', 'QUANTIDADE', 'Tamanho único'),
  tipoSeed('Jabô', 'QUANTIDADE', 'Tamanho único'),
  tipoSeed('Borla', 'QUANTIDADE', 'Tamanho único', 1),
]

export const MODELOS_SEED: ModeloSeed[] = [
  { nome: 'Beca tradicional de cetim', tipo: 'Beca', cores: ['Preto'] },
  { nome: 'Capelo tradicional', tipo: 'Capelo', cores: ['Preto'] },
  {
    nome: 'Faixa de cetim',
    tipo: 'Faixa',
    cores: ['Azul royal', 'Vermelho', 'Verde', 'Amarelo ouro', 'Branco'],
  },
  { nome: 'Jabô de renda', tipo: 'Jabô', cores: ['Branco'] },
  {
    nome: 'Borla de seda',
    tipo: 'Borla',
    cores: ['Preto', 'Azul royal', 'Vermelho', 'Amarelo ouro'],
  },
]

const item = (tipo: string, extra: Partial<Omit<ItemKitSeed, 'tipo'>> = {}): ItemKitSeed => ({
  tipo,
  qtd: 1,
  obrigatorio: true,
  regraCor: 'FIXA',
  condicaoMin: null,
  ...extra,
})

export const KITS_SEED: KitSeed[] = [
  {
    nome: 'Beca completa',
    descricao: 'Beca, capelo, faixa e borla; jabô opcional.',
    itens: [
      item('Beca'),
      item('Capelo'),
      item('Faixa', { regraCor: 'POR_TURMA' }),
      item('Borla', { regraCor: 'POR_TURMA' }),
      item('Jabô', { obrigatorio: false }),
    ],
  },
  {
    nome: 'Beca premium',
    descricao: 'Peças seminovas ou melhores, com faixa de cetim e jabô.',
    itens: [
      item('Beca', { condicaoMin: 'SEMINOVA' }),
      item('Capelo', { condicaoMin: 'SEMINOVA' }),
      item('Faixa', { modelo: 'Faixa de cetim', regraCor: 'POR_TURMA', condicaoMin: 'SEMINOVA' }),
      item('Borla', { regraCor: 'POR_TURMA' }),
      item('Jabô', { condicaoMin: 'SEMINOVA' }),
    ],
  },
]

export type PrismaSeedCatalogo = Pick<
  PrismaClient,
  'grade' | 'tipoPeca' | 'modelo' | 'variante' | 'kit' | '$transaction'
>

export interface ResultadoSeedCatalogo {
  criados: Record<'grades' | 'tipos' | 'modelos' | 'variantes' | 'kits', number>
}

/**
 * Catálogo de exemplo. Idempotente: cria o que falta, achando pela chave do nome, e nunca
 * altera, reativa nem completa um registro existente (edições do usuário sobrevivem).
 * Tamanhos só entram junto de uma grade criada agora; variantes só entram junto de um modelo
 * criado agora, usando os tamanhos da grade atual do tipo (casados pelo rótulo). Kit só é
 * criado se todos os tipos e modelos que cita existem, ativos e coerentes com o kit.
 */
export async function semearCatalogo(prisma: PrismaSeedCatalogo): Promise<ResultadoSeedCatalogo> {
  const criados = { grades: 0, tipos: 0, modelos: 0, variantes: 0, kits: 0 }

  for (const grade of GRADES_SEED) {
    const nomeChave = chaveTexto(grade.nome)
    if (await prisma.grade.findUnique({ where: { nomeChave }, select: { id: true } })) continue
    await prisma.grade.create({
      data: {
        nome: grade.nome,
        nomeChave,
        tamanhos: {
          create: grade.tamanhos.map((t, ordem) => ({
            rotulo: t.rotulo,
            rotuloChave: chaveTexto(t.rotulo),
            ordem,
            medidaMin: t.medidaMin,
            medidaMax: t.medidaMax,
          })),
        },
      },
    })
    criados.grades++
  }

  for (const tipo of TIPOS_SEED) {
    const nomeChave = chaveTexto(tipo.nome)
    if (await prisma.tipoPeca.findUnique({ where: { nomeChave }, select: { id: true } })) continue
    const grade = await prisma.grade.findUnique({
      where: { nomeChave: chaveTexto(tipo.grade) },
      select: { id: true, ativo: true },
    })
    if (!grade?.ativo) continue
    await prisma.tipoPeca.create({
      data: {
        nome: tipo.nome,
        nomeChave,
        rastreio: tipo.rastreio,
        gradeId: grade.id,
        condicaoMinLocacao: tipo.condicaoMinLocacao,
        limiaresReavaliacao: tipo.limiaresReavaliacao,
        prepDias: tipo.prepDias,
        higienizacaoDias: tipo.higienizacaoDias,
      },
    })
    criados.tipos++
  }

  for (const modelo of MODELOS_SEED) {
    const tipo = await prisma.tipoPeca.findUnique({
      where: { nomeChave: chaveTexto(modelo.tipo) },
      select: { id: true, ativo: true, gradeId: true },
    })
    if (!tipo?.ativo) continue
    const nomeChave = chaveTexto(modelo.nome)
    const existente = await prisma.modelo.findUnique({
      where: { tipoPecaId_nomeChave: { tipoPecaId: tipo.id, nomeChave } },
      select: { id: true },
    })
    if (existente) continue

    // só os tamanhos que o seed prevê para a grade do tipo, achados na grade atual do tipo
    const rotulosDoSeed = new Set(
      (
        GRADES_SEED.find((g) => g.nome === TIPOS_SEED.find((t) => t.nome === modelo.tipo)?.grade)
          ?.tamanhos ?? []
      ).map((t) => chaveTexto(t.rotulo)),
    )
    const tamanhos = (
      await prisma.grade.findUniqueOrThrow({
        where: { id: tipo.gradeId },
        select: { tamanhos: { select: { id: true, rotuloChave: true } } },
      })
    ).tamanhos.filter((t) => rotulosDoSeed.has(t.rotuloChave))

    // Modelo e variantes numa transação: uma falha no meio não deixa modelo sem variantes
    // (o próximo seed pularia o modelo, que já existiria).
    const { count } = await prisma.$transaction(async (tx) => {
      const criado = await tx.modelo.create({
        data: { tipoPecaId: tipo.id, nome: modelo.nome, nomeChave },
        select: { id: true },
      })
      return tx.variante.createMany({
        data: tamanhos.flatMap((t) =>
          modelo.cores.map((cor) => ({
            modeloId: criado.id,
            tamanhoId: t.id,
            cor,
            corChave: chaveTexto(cor),
          })),
        ),
        skipDuplicates: true,
      })
    })
    criados.modelos++
    criados.variantes += count
  }

  for (const kit of KITS_SEED) {
    const nomeChave = chaveTexto(kit.nome)
    if (await prisma.kit.findUnique({ where: { nomeChave }, select: { id: true } })) continue

    const itens: {
      tipoPecaId: string
      modeloId: string | null
      qtd: number
      obrigatorio: boolean
      regraCor: RegraCor
      condicaoMin: Condicao | null
    }[] = []
    let completo = true
    for (const entrada of kit.itens) {
      const tipo = await prisma.tipoPeca.findUnique({
        where: { nomeChave: chaveTexto(entrada.tipo) },
        select: { id: true, ativo: true, condicaoMinLocacao: true },
      })
      if (!tipo?.ativo) {
        completo = false
        break
      }
      if (
        entrada.condicaoMin !== null &&
        !condicaoAtende(entrada.condicaoMin, tipo.condicaoMinLocacao)
      ) {
        completo = false
        break
      }
      let modeloId: string | null = null
      if (entrada.modelo !== undefined) {
        const modelo = await prisma.modelo.findUnique({
          where: {
            tipoPecaId_nomeChave: { tipoPecaId: tipo.id, nomeChave: chaveTexto(entrada.modelo) },
          },
          select: { id: true, ativo: true },
        })
        if (!modelo?.ativo) {
          completo = false
          break
        }
        modeloId = modelo.id
      }
      itens.push({
        tipoPecaId: tipo.id,
        modeloId,
        qtd: entrada.qtd,
        obrigatorio: entrada.obrigatorio,
        regraCor: entrada.regraCor,
        condicaoMin: entrada.condicaoMin,
      })
    }
    if (!completo) continue

    await prisma.kit.create({
      data: {
        nome: kit.nome,
        nomeChave,
        descricao: kit.descricao,
        itens: { create: itens.map((i, ordem) => ({ ...i, ordem })) },
      },
    })
    criados.kits++
  }

  return { criados }
}
