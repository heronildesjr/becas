import { Injectable } from '@nestjs/common'
import {
  PROFUNDIDADE_MAXIMA_LOCAL,
  chaveTexto,
  criariaCiclo,
  descendentes,
  nivel,
  type AtualizarLocalInput,
  type CriarLocalInput,
  type Local,
  type Locais,
} from '@becas/shared'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import { PrismaService } from '../prisma/prisma.service'
import {
  SELECAO_LOCAL,
  ativoEfetivo,
  localParaApi,
  mapaDeNos,
  type Db,
  type LinhaLocal,
} from './mapeadores'

const nomeRepetido = () =>
  conflito('Já existe um local com este nome neste lugar', [
    { path: 'nome', message: 'Já existe um local com este nome neste lugar' },
  ])

const erroPai = (mensagem: string) => conflito(mensagem, [{ path: 'paiId', message: mensagem }])

/** Peças que estão nos locais do ramo: unidades e saldo (só o disponível e o separado têm local). */
async function estoqueNosLocais(db: Db, ids: string[]): Promise<number> {
  const [unidades, saldo] = await Promise.all([
    db.unidade.count({ where: { localId: { in: ids } } }),
    db.saldo.aggregate({ where: { localId: { in: ids } }, _sum: { qtd: true } }),
  ])
  return unidades + (saldo._sum.qtd ?? 0)
}

async function contagensPorLocal(db: Db): Promise<{
  unidades: Map<string, number>
  pecas: Map<string, number>
}> {
  const [unidades, saldos] = await Promise.all([
    db.unidade.groupBy({
      by: ['localId'],
      where: { localId: { not: null } },
      _count: { _all: true },
    }),
    db.saldo.groupBy({ by: ['localId'], _sum: { qtd: true } }),
  ])
  return {
    unidades: new Map(
      unidades.flatMap((g) => (g.localId === null ? [] : [[g.localId, g._count._all] as const])),
    ),
    pecas: new Map(saldos.map((g) => [g.localId, g._sum.qtd ?? 0] as const)),
  }
}

/** Ordem em profundidade: cada local logo antes dos filhos, irmãos pela chave do nome. */
function emOrdemDeArvore(linhas: readonly LinhaLocal[]): LinhaLocal[] {
  const filhos = new Map<string | null, LinhaLocal[]>()
  for (const linha of linhas) {
    const irmaos = filhos.get(linha.paiId)
    if (irmaos === undefined) filhos.set(linha.paiId, [linha])
    else irmaos.push(linha)
  }
  const ordenar = (lista: LinhaLocal[]) =>
    [...lista].sort((a, b) => a.nomeChave.localeCompare(b.nomeChave) || a.id.localeCompare(b.id))
  const saida: LinhaLocal[] = []
  const visitar = (paiId: string | null): void => {
    for (const linha of ordenar(filhos.get(paiId) ?? [])) {
      saida.push(linha)
      visitar(linha.id)
    }
  }
  visitar(null)
  return saida
}

async function montarArvore(db: Db): Promise<Local[]> {
  const linhas = await db.local.findMany({ select: SELECAO_LOCAL })
  const porId = new Map(linhas.map((l) => [l.id, l]))
  const nos = mapaDeNos(linhas)
  const contagens = await contagensPorLocal(db)
  return emOrdemDeArvore(linhas).map((l) => localParaApi(l, porId, nos, contagens))
}

/** Maior profundidade do ramo, contada em níveis a partir do próprio local (ele sozinho vale 1). */
function alturaDoRamo(id: string, linhas: readonly LinhaLocal[]): number {
  const filhos = new Map<string, string[]>()
  for (const l of linhas) {
    if (l.paiId === null) continue
    const irmaos = filhos.get(l.paiId)
    if (irmaos === undefined) filhos.set(l.paiId, [l.id])
    else irmaos.push(l.id)
  }
  const medir = (atual: string, vistos: Set<string>): number => {
    if (vistos.has(atual)) return 0
    vistos.add(atual)
    return 1 + Math.max(0, ...(filhos.get(atual) ?? []).map((f) => medir(f, vistos)))
  }
  return medir(id, new Set())
}

async function exigirNomeLivre(
  db: Db,
  nomeChave: string,
  paiId: string | null,
  ignorarId?: string,
): Promise<void> {
  const irmao = await db.local.findFirst({
    where: { paiId, nomeChave, ...(ignorarId === undefined ? {} : { id: { not: ignorarId } }) },
    select: { id: true },
  })
  if (irmao) throw nomeRepetido()
}

@Injectable()
export class LocaisService {
  constructor(private readonly prisma: PrismaService) {}

  /** A árvore inteira. Com `ativo`, só os locais que estão (ou não) ativos de verdade. */
  async listar(ativo?: boolean): Promise<Locais> {
    const todos = await montarArvore(this.prisma)
    return { data: ativo === undefined ? todos : todos.filter((l) => l.ativoEfetivo === ativo) }
  }

  async criar(entrada: CriarLocalInput): Promise<Local> {
    try {
      return await transacionarSerializavel(
        this.prisma,
        async (tx) => {
          const linhas = await tx.local.findMany({ select: SELECAO_LOCAL })
          const porId = new Map(linhas.map((l) => [l.id, l]))
          const nos = mapaDeNos(linhas)
          if (entrada.paiId !== null) {
            if (!porId.has(entrada.paiId)) {
              throw validacao('Dados inválidos', [
                { path: 'paiId', message: 'Local de origem não encontrado' },
              ])
            }
            if (!ativoEfetivo(entrada.paiId, porId)) {
              throw erroPai('O local de origem está inativo. Escolha outro.')
            }
            if (nivel(entrada.paiId, nos) >= PROFUNDIDADE_MAXIMA_LOCAL) {
              throw erroPai(`A árvore de locais tem no máximo ${PROFUNDIDADE_MAXIMA_LOCAL} níveis.`)
            }
          }
          const nomeChave = chaveTexto(entrada.nome)
          await exigirNomeLivre(tx, nomeChave, entrada.paiId)
          const criado = await tx.local.create({
            data: { paiId: entrada.paiId, nome: entrada.nome, nomeChave, tipo: entrada.tipo },
            select: SELECAO_LOCAL,
          })
          return localParaApi(
            criado,
            new Map([...porId, [criado.id, criado]]),
            mapaDeNos([...linhas, criado]),
            { unidades: new Map(), pecas: new Map() },
          )
        },
        { tentativas: 4 },
      )
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }

  async atualizar(id: string, entrada: AtualizarLocalInput): Promise<Local> {
    try {
      const { gravado, todos } = await transacionarSerializavel(
        this.prisma,
        async (tx) => {
          const linhas = await tx.local.findMany({ select: SELECAO_LOCAL })
          const porId = new Map(linhas.map((l) => [l.id, l]))
          const nos = mapaDeNos(linhas)
          const atual = porId.get(id)
          if (!atual) throw naoEncontrado('Local não encontrado')

          const novoPaiId = entrada.paiId === undefined ? atual.paiId : entrada.paiId
          const mudouPai = novoPaiId !== atual.paiId
          const mudouNome =
            entrada.nome !== undefined && chaveTexto(entrada.nome) !== atual.nomeChave

          if (mudouPai && novoPaiId !== null) {
            if (!porId.has(novoPaiId)) {
              throw validacao('Dados inválidos', [
                { path: 'paiId', message: 'Local de origem não encontrado' },
              ])
            }
            if (criariaCiclo(id, novoPaiId, linhas)) {
              throw erroPai('Um local não pode ficar dentro dele mesmo nem dentro de um local seu.')
            }
            if (!ativoEfetivo(novoPaiId, porId)) {
              throw erroPai('O local de origem está inativo. Escolha outro.')
            }
            if (nivel(novoPaiId, nos) + alturaDoRamo(id, linhas) > PROFUNDIDADE_MAXIMA_LOCAL) {
              throw erroPai(`A árvore de locais tem no máximo ${PROFUNDIDADE_MAXIMA_LOCAL} níveis.`)
            }
          }

          if (mudouPai || mudouNome) {
            const nomeChave =
              entrada.nome === undefined ? atual.nomeChave : chaveTexto(entrada.nome)
            await exigirNomeLivre(tx, nomeChave, novoPaiId, id)
          }

          if (entrada.ativo === false && atual.ativo) {
            const ramo = descendentes(id, linhas)
            const pecas = await estoqueNosLocais(tx, ramo)
            if (pecas > 0) {
              const mensagem = `Transfira as ${pecas} ${pecas === 1 ? 'peça' : 'peças'} antes de desativar`
              throw conflito(mensagem, [{ path: 'ativo', message: mensagem }])
            }
          }

          const gravado = await tx.local.update({
            where: { id },
            data: {
              ...(entrada.nome === undefined
                ? {}
                : { nome: entrada.nome, nomeChave: chaveTexto(entrada.nome) }),
              ...(entrada.tipo === undefined ? {} : { tipo: entrada.tipo }),
              ...(entrada.ativo === undefined ? {} : { ativo: entrada.ativo }),
              ...(mudouPai ? { paiId: novoPaiId } : {}),
            },
            select: SELECAO_LOCAL,
          })
          return { gravado, todos: linhas.map((l) => (l.id === id ? gravado : l)) }
        },
        { tentativas: 4 },
      )
      // as contagens (unidades e saldos) são lidas depois do commit: dentro da transação serializável
      // criariam dependência de leitura com cada movimento do estoque
      return localParaApi(
        gravado,
        new Map(todos.map((l) => [l.id, l])),
        mapaDeNos(todos),
        await contagensPorLocal(this.prisma),
      )
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }
}
