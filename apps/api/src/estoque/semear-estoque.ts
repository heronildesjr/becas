import type { Condicao } from '@becas/shared'
import { aptasParaMinimo } from '@becas/shared'
import { verificarConsistencia } from '../almoxarifado/consistencia'
import { carregarEstoqueAgregado } from '../composicao/estoque-agregado'
import type { PrismaService } from '../prisma/prisma.service'
import type { AprovacaoService } from '../inventario/aprovacao.service'
import type { ContagensService } from '../inventario/contagens.service'

/** Os services que o seed do estoque usa: contagem e aprovação pelas regras da API. */
export interface ServicosDoSeedEstoque {
  prisma: PrismaService
  contagens: ContagensService
  aprovacao: AprovacaoService
}

export interface ResultadoSeedEstoque {
  /** `false` quando já havia contagem e nada foi feito. */
  criado: boolean
  contagens: number
  minimos: number
  abaixoDoMinimo: number
}

const VAZIO: ResultadoSeedEstoque = { criado: false, contagens: 0, minimos: 0, abaixoDoMinimo: 0 }
const MAX_POR_LEITURA = 50

/**
 * Estoque de exemplo para desenvolvimento (§7 do plano da F3, D-105): três contagens (uma
 * aprovada, uma aberta e cega, uma cancelada) e o estoque mínimo de seis variantes. Roda depois
 * dos seeds do catálogo e do almoxarifado e só age se não existe nenhuma contagem, então a segunda
 * execução não cria nada. Contagem e ajuste passam pelos services; a única escrita direta é o
 * `estoqueMinimo` de variantes que estavam com o campo nulo.
 */
export async function semearEstoque(
  s: ServicosDoSeedEstoque,
  ambiente: string | undefined = process.env.NODE_ENV,
): Promise<ResultadoSeedEstoque> {
  if (ambiente === 'production') {
    throw new Error('O estoque de exemplo não roda em produção.')
  }
  const { prisma } = s
  if ((await prisma.contagem.count()) > 0) return VAZIO

  const admin = await prisma.usuario.findFirst({
    where: { papel: 'ADMIN', ativo: true },
    orderBy: { criadoEm: 'asc' },
    select: { id: true },
  })
  if (admin === null) throw new Error('Crie o ADMIN inicial antes de semear o estoque.')
  const usuarioId = admin.id

  const local = async (nome: string) => {
    const achado = await prisma.local.findFirst({ where: { nome }, select: { id: true } })
    if (achado === null) {
      throw new Error(
        `Local de exemplo não encontrado: ${nome}. Rode o seed do almoxarifado antes.`,
      )
    }
    return achado.id
  }
  const variante = async (tipo: string, modelo: string, tamanho: string, cor: string) => {
    const achada = await prisma.variante.findFirst({
      where: {
        cor,
        tamanho: { rotulo: tamanho },
        modelo: { nome: modelo, tipoPeca: { nome: tipo } },
      },
      select: { id: true, estoqueMinimo: true, modelo: { select: { tipoPecaId: true } } },
    })
    if (achada === null) {
      throw new Error(
        `Variante do catálogo de exemplo não encontrada: ${tipo}, ${modelo}, ${tamanho}, ${cor}. Rode o seed do catálogo antes.`,
      )
    }
    return achada
  }
  const BECA = 'Beca tradicional de cetim'
  const CAPELO = 'Capelo tradicional'
  const faixa = (cor: string) => variante('Faixa', 'Faixa de cetim', 'Único', cor)

  // tudo o que o seed precisa antes de qualquer escrita: base incompleta não deixa meio seed
  const araraA = await local('Arara A')
  const araraB = await local('Arara B')
  const caixa1 = await local('Caixa 1')
  const faixaAzul = await faixa('Azul royal')
  const candidatasAbaixo = [
    await variante('Beca', BECA, 'GG', 'Preto'),
    await variante('Capelo', CAPELO, '60', 'Preto'),
    await faixa('Verde'),
  ]
  const candidatasOk = [
    await variante('Beca', BECA, 'M', 'Preto'),
    await variante('Capelo', CAPELO, '58', 'Preto'),
    await variante('Jabô', 'Jabô de renda', 'Único', 'Branco'),
  ]

  // as peças que os exemplos leem também são conferidas antes da primeira escrita (F3-REV-17):
  // duas na Arara A (uma vira falta), e seis na Arara B (uma vai para a Arara A na aprovação e
  // cinco são lidas na contagem aberta)
  const disponiveisEm = (localId: string, status: ('DISPONIVEL' | 'SEPARADA')[]) =>
    prisma.unidade.count({ where: { localId, status: { in: status } } })
  if ((await disponiveisEm(araraA, ['DISPONIVEL', 'SEPARADA'])) < 2) {
    throw new Error('A Arara A precisa de pelo menos duas peças com etiqueta para o exemplo.')
  }
  if ((await disponiveisEm(araraB, ['DISPONIVEL'])) < 6) {
    throw new Error('A Arara B precisa de seis peças disponíveis para o exemplo.')
  }

  const ler = async (contagemId: string, localId: string, codigos: readonly string[]) => {
    for (let i = 0; i < codigos.length; i += MAX_POR_LEITURA) {
      await s.contagens.ler(
        contagemId,
        { localId, codigos: codigos.slice(i, i + MAX_POR_LEITURA) },
        usuarioId,
      )
    }
  }

  // ---- 1. cancelada: aberta na Caixa 1 por engano ----
  const cancelada = await s.contagens.abrir(
    { localId: caixa1, tipoPecaId: null, cega: true, obs: null },
    usuarioId,
  )
  await s.contagens.cancelar(cancelada.id, { motivo: 'Aberta no local errado' }, usuarioId)

  // ---- 2. aprovada na Arara A: 1 falta, 1 local trocado e 2 faixas sobrando ----
  const aprovada = await s.contagens.abrir(
    { localId: araraA, tipoPecaId: null, cega: false, obs: 'Contagem de exemplo da Arara A' },
    usuarioId,
  )
  const esperados = await prisma.contagemItem.findMany({
    where: { contagemId: aprovada.id, origem: 'ESPERADO' },
    orderBy: { id: 'asc' },
    select: {
      varianteId: true,
      condicao: true,
      localId: true,
      qtdSistema: true,
      unidade: { select: { codigo: true } },
    },
  })
  const codigosEsperados = esperados.flatMap((e) => (e.unidade ? [e.unidade.codigo] : []))
  if (codigosEsperados.length < 2) {
    throw new Error('A Arara A precisa de pelo menos duas peças com etiqueta para o exemplo.')
  }
  const deOutroLocal = await prisma.unidade.findFirst({
    where: { localId: araraB, status: 'DISPONIVEL' },
    orderBy: { codigo: 'asc' },
    select: { codigo: true },
  })
  if (deOutroLocal === null) {
    throw new Error('A Arara B precisa de uma peça disponível para o exemplo.')
  }
  // a primeira esperada não é lida (falta); uma peça da Arara B aparece na Arara A (local)
  await ler(aprovada.id, araraA, [...codigosEsperados.slice(1), deOutroLocal.codigo])
  const baldes: { varianteId: string; condicao: Condicao; localId: string; qtdContada: number }[] =
    esperados.flatMap((e) =>
      e.unidade === null && e.localId !== null
        ? [
            {
              varianteId: e.varianteId,
              condicao: e.condicao,
              localId: e.localId,
              qtdContada: e.qtdSistema,
            },
          ]
        : [],
    )
  baldes.push({ varianteId: faixaAzul.id, condicao: 'NOVA', localId: araraA, qtdContada: 2 })
  await s.contagens.gravarQuantidades(aprovada.id, { itens: baldes }, usuarioId)
  await s.contagens.encerrar(aprovada.id, { naoContadosComoZero: false }, usuarioId)
  const resultado = await s.aprovacao.aprovar(aprovada.id, usuarioId)
  const { faltas, sobras, transferencias } = resultado.movimentos
  if (faltas !== 1 || sobras !== 1 || transferencias !== 1) {
    throw new Error(
      `A contagem de exemplo da Arara A não saiu como o esperado: ${JSON.stringify(resultado.movimentos)}`,
    )
  }

  // ---- 3. aberta e cega na Arara B, com 5 leituras ----
  const aberta = await s.contagens.abrir(
    { localId: araraB, tipoPecaId: null, cega: true, obs: 'Contagem de exemplo em andamento' },
    usuarioId,
  )
  const lidas = await prisma.unidade.findMany({
    where: { localId: araraB, status: 'DISPONIVEL' },
    orderBy: { codigo: 'asc' },
    take: 5,
    select: { codigo: true },
  })
  if (lidas.length < 5) {
    throw new Error('A Arara B precisa de cinco peças disponíveis para o exemplo.')
  }
  await ler(
    aberta.id,
    araraB,
    lidas.map((u) => u.codigo),
  )

  // ---- estoque mínimo: 3 variantes abaixo, 3 atendidas (só onde o campo está nulo) ----
  const linhas = await carregarEstoqueAgregado(prisma)
  const tipos = await prisma.tipoPeca.findMany({ select: { id: true, condicaoMinLocacao: true } })
  const condicaoDoTipo = new Map(tipos.map((t) => [t.id, t.condicaoMinLocacao]))
  const aptas = (v: (typeof candidatasAbaixo)[number]): number => {
    const condicao = condicaoDoTipo.get(v.modelo.tipoPecaId) ?? 'INSERVIVEL'
    return aptasParaMinimo(
      linhas.filter((l) => l.varianteId === v.id),
      condicao,
    ).aptasAcervo
  }
  let minimos = 0
  let abaixoDoMinimo = 0
  for (const v of candidatasAbaixo) {
    if (v.estoqueMinimo !== null) continue
    await prisma.variante.update({ where: { id: v.id }, data: { estoqueMinimo: aptas(v) + 3 } })
    minimos++
    abaixoDoMinimo++
  }
  for (const v of candidatasOk) {
    const disponiveis = aptas(v)
    if (v.estoqueMinimo !== null || disponiveis < 1) continue
    await prisma.variante.update({
      where: { id: v.id },
      data: { estoqueMinimo: Math.max(1, Math.floor(disponiveis / 2)) },
    })
    minimos++
  }

  const consistencia = await verificarConsistencia(prisma)
  if (!consistencia.ok) {
    throw new Error(
      `O estoque de exemplo ficou inconsistente: ${JSON.stringify(consistencia.divergencias.slice(0, 5))}`,
    )
  }
  return { criado: true, contagens: 3, minimos, abaixoDoMinimo }
}
