import type { NestExpressApplication } from '@nestjs/platform-express'
import { chaveTexto, criarKitSchema } from '@becas/shared'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { KITS_SEED, semearCatalogo, type PrismaSeedCatalogo } from '../src/catalogo/semear-catalogo'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarApp } from './helpers'

describe('semearCatalogo', () => {
  let app: NestExpressApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await criarApp()
    prisma = app.get(PrismaService)
  })
  afterAll(async () => {
    await app.close()
  })

  const contagens = async () => ({
    grades: await prisma.grade.count(),
    tamanhos: await prisma.tamanho.count(),
    tipos: await prisma.tipoPeca.count(),
    modelos: await prisma.modelo.count(),
    variantes: await prisma.variante.count(),
    kits: await prisma.kit.count(),
    itens: await prisma.kitItem.count(),
  })

  it('cria o catálogo de exemplo com os valores exatos', async () => {
    const { criados } = await semearCatalogo(prisma)
    expect(criados).toEqual({ grades: 3, tipos: 5, modelos: 5, variantes: 25, kits: 2 })
    expect(await contagens()).toEqual({
      grades: 3,
      tamanhos: 16,
      tipos: 5,
      modelos: 5,
      variantes: 25,
      kits: 2,
      itens: 10,
    })
  })

  it('falha ao criar variantes desfaz o modelo da mesma transação', async () => {
    const comFalha = {
      grade: prisma.grade,
      tipoPeca: prisma.tipoPeca,
      modelo: prisma.modelo,
      variante: prisma.variante,
      kit: prisma.kit,
      $transaction: <R>(
        fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<R>,
      ) =>
        prisma.$transaction((tx) =>
          fn(
            new Proxy(tx, {
              get(alvo, prop, receptor) {
                if (prop === 'variante') {
                  return { createMany: () => Promise.reject(new Error('falha simulada')) }
                }
                return Reflect.get(alvo, prop, receptor) as unknown
              },
            }),
          ),
        ),
    } as unknown as PrismaSeedCatalogo
    await expect(semearCatalogo(comFalha)).rejects.toThrow('falha simulada')
    expect(await prisma.modelo.count()).toBe(0)
    expect(await prisma.variante.count()).toBe(0)
  })

  it('rodar de novo não muda contagens nem atualizadoEm', async () => {
    await semearCatalogo(prisma)
    const antes = await contagens()
    const datas = async () => ({
      grades: (await prisma.grade.findMany({ orderBy: { id: 'asc' } })).map((g) => g.atualizadoEm),
      tipos: (await prisma.tipoPeca.findMany({ orderBy: { id: 'asc' } })).map(
        (t) => t.atualizadoEm,
      ),
      kits: (await prisma.kit.findMany({ orderBy: { id: 'asc' } })).map((k) => k.atualizadoEm),
    })
    const datasAntes = await datas()

    const { criados } = await semearCatalogo(prisma)
    expect(criados).toEqual({ grades: 0, tipos: 0, modelos: 0, variantes: 0, kits: 0 })
    expect(await contagens()).toEqual(antes)
    expect(await datas()).toEqual(datasAntes)
  })

  it('não sobrescreve nem completa o que o usuário editou', async () => {
    await semearCatalogo(prisma)
    // o usuário desativa um tipo, muda a mínima de outro, apaga um kit e renomeia o outro
    await prisma.tipoPeca.update({
      where: { nomeChave: chaveTexto('Jabô') },
      data: { ativo: false },
    })
    await prisma.tipoPeca.update({
      where: { nomeChave: chaveTexto('Capelo') },
      data: { condicaoMinLocacao: 'NOVA', prepDias: 7 },
    })
    await prisma.kit.delete({ where: { nomeChave: chaveTexto('Beca premium') } })
    await prisma.kit.update({
      where: { nomeChave: chaveTexto('Beca completa') },
      data: { nome: 'Beca completa 2025', nomeChave: chaveTexto('Beca completa 2025') },
    })
    const antes = await contagens()

    const { criados } = await semearCatalogo(prisma)
    // os dois kits citam o Jabô, que está inativo: o seed não os recria
    expect(criados).toMatchObject({ grades: 0, tipos: 0, modelos: 0, variantes: 0 })
    expect(await contagens()).toMatchObject({
      grades: antes.grades,
      tipos: antes.tipos,
      modelos: antes.modelos,
      variantes: antes.variantes,
    })
    const capelo = await prisma.tipoPeca.findUniqueOrThrow({
      where: { nomeChave: chaveTexto('Capelo') },
    })
    expect(capelo).toMatchObject({ condicaoMinLocacao: 'NOVA', prepDias: 7 })
    const jabo = await prisma.tipoPeca.findUniqueOrThrow({
      where: { nomeChave: chaveTexto('Jabô') },
    })
    expect(jabo.ativo).toBe(false)
    expect(criados.kits).toBe(0)
  })

  it('recria o kit apagado quando todos os tipos seguem válidos', async () => {
    await semearCatalogo(prisma)
    await prisma.kit.delete({ where: { nomeChave: chaveTexto('Beca premium') } })
    const { criados } = await semearCatalogo(prisma)
    expect(criados.kits).toBe(1)
    expect(await prisma.kit.count()).toBe(2)
  })

  it('não cria variantes para modelo que já existia', async () => {
    await semearCatalogo(prisma)
    const faixa = await prisma.modelo.findFirstOrThrow({
      where: { nomeChave: chaveTexto('Faixa de cetim') },
    })
    await prisma.variante.deleteMany({ where: { modeloId: faixa.id } })
    const { criados } = await semearCatalogo(prisma)
    expect(criados.variantes).toBe(0)
    expect(await prisma.variante.count({ where: { modeloId: faixa.id } })).toBe(0)
  })

  it('usa a grade atual do tipo ao criar variantes de um modelo novo', async () => {
    await semearCatalogo(prisma)
    // o usuário trocou a grade da Borla para uma própria, com o tamanho "Único" também
    const propria = await prisma.grade.create({
      data: {
        nome: 'Minha grade',
        nomeChave: chaveTexto('Minha grade'),
        tamanhos: { create: [{ rotulo: 'Único', rotuloChave: 'unico', ordem: 0 }] },
      },
      include: { tamanhos: true },
    })
    const borla = await prisma.tipoPeca.update({
      where: { nomeChave: chaveTexto('Borla') },
      data: { gradeId: propria.id },
    })
    await prisma.variante.deleteMany({ where: { modelo: { tipoPecaId: borla.id } } })
    await prisma.modelo.deleteMany({ where: { tipoPecaId: borla.id } })

    await semearCatalogo(prisma)
    const variantes = await prisma.variante.findMany({
      where: { modelo: { tipoPecaId: borla.id } },
      select: { tamanho: { select: { gradeId: true } } },
    })
    expect(variantes).toHaveLength(4)
    expect(variantes.every((v) => v.tamanho.gradeId === propria.id)).toBe(true)
  })

  it('todo kit do seed passa em criarKitSchema', () => {
    const ids = new Map<string, string>()
    const idDe = (nome: string) => {
      const existente = ids.get(nome)
      if (existente) return existente
      const novo = randomUUID()
      ids.set(nome, novo)
      return novo
    }
    for (const kit of KITS_SEED) {
      const resultado = criarKitSchema.safeParse({
        nome: kit.nome,
        descricao: kit.descricao,
        itens: kit.itens.map((i) => ({
          tipoPecaId: idDe(i.tipo),
          modeloId: i.modelo === undefined ? null : idDe(`${i.tipo}/${i.modelo}`),
          qtd: i.qtd,
          obrigatorio: i.obrigatorio,
          regraCor: i.regraCor,
          condicaoMin: i.condicaoMin,
        })),
      })
      expect(resultado.success, kit.nome).toBe(true)
    }
  })
})
