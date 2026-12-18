import { TIPOS_COM_FOTO, type AlvoSaldo, type TipoMovimento } from '@becas/shared'
import type { Db } from '../mapeadores'
import { uuidV7 } from '../../comum/uuid-v7'
import {
  atualizarSaldos,
  atualizarUnidades,
  efeitoNosBaldes,
  gravarMovimentos,
  ligarFotos,
  movimentoDoPasso,
} from './aplicar'
import {
  baldeDe,
  carregarFatos,
  chaveDoBalde,
  travarBaldes,
  travarUnidades,
  type Balde,
} from './carregar'
import type { Comando, Contexto, Resultado, SobraDeSaldo } from './comandos'
import {
  Falhas,
  conferirLocalDeDestino,
  estadoDaUnidade,
  estadoDoAlvoSaldo,
  mensagemSaldoInsuficiente,
  somarAlvosIguais,
  transicionar,
  type Passo,
  type Pedido,
} from './planejar'

type ComandoDeOperacao = Exclude<Comando, { tipo: 'ENTRADA_COMPRA' | 'ENTRADA_LEGADO' }>

type Alvo =
  | { tipo: 'unidade'; caminho: string; unidadeId: string; pedido: Pedido }
  | { tipo: 'saldo'; caminho: string; alvo: AlvoSaldo; pedido: Pedido }
  | { tipo: 'sobra'; caminho: string; sobra: SobraDeSaldo; pedido: Pedido }

const TIPOS_COM_MOTIVO_OBRIGATORIO: readonly TipoMovimento[] = [
  'RESTAURACAO',
  'EXTRAVIO',
  'ENVIO_MANUTENCAO',
]

/** Os alvos do comando, cada um com o pedido (tipo e parâmetros) que vale para ele. */
function alvosDoComando(comando: ComandoDeOperacao): Alvo[] {
  if (comando.tipo === 'AJUSTE_INVENTARIO') {
    const falta: Pedido = { tipo: 'AJUSTE_INVENTARIO', parametros: { destino: 'EXTRAVIADA' } }
    return [
      ...comando.faltas.unidades.map((unidadeId, i): Alvo => ({
        tipo: 'unidade',
        caminho: `faltas.unidades.${i}`,
        unidadeId,
        pedido: falta,
      })),
      ...somarAlvosIguais(comando.faltas.saldos).map(({ alvo, indice }): Alvo => ({
        tipo: 'saldo',
        caminho: `faltas.saldos.${indice}`,
        alvo,
        pedido: falta,
      })),
      ...comando.sobras.unidades.map((s, i): Alvo => ({
        tipo: 'unidade',
        caminho: `sobras.unidades.${i}`,
        unidadeId: s.unidadeId,
        pedido: {
          tipo: 'AJUSTE_INVENTARIO',
          parametros: { destino: 'DISPONIVEL', localParaId: s.localParaId },
        },
      })),
      ...comando.sobras.saldos.map((sobra, i): Alvo => ({
        tipo: 'sobra',
        caminho: `sobras.saldos.${i}`,
        sobra,
        pedido: {
          tipo: 'AJUSTE_INVENTARIO',
          parametros: {
            destino: 'DISPONIVEL',
            condicaoPara: sobra.condicao,
            localParaId: sobra.localParaId,
          },
        },
      })),
    ]
  }
  const pedido: Pedido =
    comando.tipo === 'BAIXA'
      ? { tipo: 'BAIXA', parametros: { motivoBaixa: comando.motivoBaixa } }
      : { tipo: comando.tipo, parametros: comando.parametros }
  return [
    ...comando.unidades.map((unidadeId, i): Alvo => ({
      tipo: 'unidade',
      caminho: `unidades.${i}`,
      unidadeId,
      pedido,
    })),
    ...somarAlvosIguais(comando.saldos).map(({ alvo, indice }): Alvo => ({
      tipo: 'saldo',
      caminho: `saldos.${indice}`,
      alvo,
      pedido,
    })),
  ]
}

function idsDasUnidades(alvos: Alvo[]): string[] {
  return alvos.flatMap((a) => (a.tipo === 'unidade' ? [a.unidadeId] : []))
}

function idsDasVariantes(
  alvos: Alvo[],
  unidades: ReadonlyMap<string, { varianteId: string }>,
): string[] {
  const ids = new Set<string>()
  for (const a of alvos) {
    if (a.tipo === 'unidade') {
      const linha = unidades.get(a.unidadeId)
      if (linha !== undefined) ids.add(linha.varianteId)
    } else if (a.tipo === 'saldo') ids.add(a.alvo.varianteId)
    else ids.add(a.sobra.varianteId)
  }
  return [...ids]
}

/** Locais citados pelos alvos: o de origem, o de destino e o atual de cada unidade. */
function idsDosLocais(
  alvos: Alvo[],
  unidades: ReadonlyMap<string, { localId: string | null }>,
): string[] {
  const ids: string[] = []
  const somar = (id: string | null | undefined): void => {
    if (id !== null && id !== undefined) ids.push(id)
  }
  for (const a of alvos) {
    somar(a.pedido.parametros.localParaId)
    if (a.tipo === 'unidade') somar(unidades.get(a.unidadeId)?.localId)
    else if (a.tipo === 'saldo') somar(a.alvo.localDeId)
    else somar(a.sobra.localParaId)
  }
  return ids
}

/** Fotos: só em tipo que aceita, enviadas por quem movimenta e ainda não ligadas a movimento. */
async function conferirFotos(
  tx: Db,
  tipo: TipoMovimento,
  fotoIds: string[],
  usuarioId: string,
  falhas: Falhas,
): Promise<void> {
  if (fotoIds.length === 0) return
  if (!TIPOS_COM_FOTO.includes(tipo)) {
    falhas.invalido('fotoIds', 'Este tipo de movimento não aceita fotos.')
    return
  }
  const arquivos = await tx.arquivo.findMany({
    where: { id: { in: fotoIds } },
    select: { id: true, criadoPorId: true, _count: { select: { movimentos: true } } },
  })
  const porId = new Map(arquivos.map((a) => [a.id, a]))
  fotoIds.forEach((id, i) => {
    const arquivo = porId.get(id)
    const path = `fotoIds.${i}`
    if (arquivo === undefined) falhas.invalido(path, 'Foto não encontrada.')
    else if (arquivo.criadoPorId !== usuarioId) {
      falhas.invalido(path, 'Esta foto foi enviada por outra pessoa.')
    } else if (arquivo._count.movimentos > 0) {
      falhas.invalido(path, 'Esta foto já está ligada a outro movimento.')
    }
  })
}

/** O movimento deste passo leva fotos? Mudança de condição só quando a condição muda. */
function levaFotos(passo: Passo): boolean {
  if (passo.tipo === 'MUDANCA_CONDICAO') return passo.de?.condicao !== passo.para.condicao
  return passo.tipo === 'RESTAURACAO' || passo.tipo === 'ENVIO_MANUTENCAO' || passo.tipo === 'BAIXA'
}

/**
 * Operação manual, baixa ou ajuste de inventário sobre unidades e baldes de saldo. Tudo ou nada: as
 * falhas de todos os alvos são juntadas e viram um único erro, sem gravar nada.
 */
export async function executarOperacao(
  tx: Db,
  comando: ComandoDeOperacao,
  contexto: Contexto,
): Promise<Resultado> {
  const falhas = new Falhas()
  const alvos = alvosDoComando(comando)
  const motivo = comando.tipo === 'AJUSTE_INVENTARIO' ? null : comando.motivo
  const fotoIds = comando.tipo === 'AJUSTE_INVENTARIO' ? [] : comando.fotoIds
  const origemRef = contexto.origemRef ?? null
  if (comando.tipo === 'AJUSTE_INVENTARIO' && (origemRef === null || origemRef.trim() === '')) {
    falhas.invalido('origemRef', 'O ajuste de inventário precisa apontar a contagem que o gerou.')
  }
  if (
    TIPOS_COM_MOTIVO_OBRIGATORIO.includes(comando.tipo) &&
    (motivo === null || motivo.trim() === '')
  ) {
    falhas.invalido('motivo', 'Informe o motivo.')
  }

  // a mesma unidade em dois alvos (inclusive falta e sobra) é erro de quem monta o pedido
  const vistas = new Set<string>()
  for (const alvo of alvos) {
    if (alvo.tipo !== 'unidade') continue
    if (vistas.has(alvo.unidadeId)) {
      falhas.invalido(alvo.caminho, 'Esta unidade aparece mais de uma vez no pedido.')
    }
    vistas.add(alvo.unidadeId)
  }

  // 1 e 2: unidades travadas em ordem de id; depois os fatos do catálogo e dos locais
  const unidades = await travarUnidades(tx, idsDasUnidades(alvos))
  const fatos = await carregarFatos(
    tx,
    idsDasVariantes(alvos, unidades),
    idsDosLocais(alvos, unidades),
  )

  // 3: conferência de cada alvo
  const passos: Passo[] = []
  for (const alvo of alvos) {
    let passo: Passo | null
    if (alvo.tipo === 'unidade') {
      const linha = unidades.get(alvo.unidadeId)
      if (linha === undefined) {
        falhas.invalido(alvo.caminho, 'Unidade não encontrada.')
        continue
      }
      const variante = fatos.variantes.get(linha.varianteId)
      if (variante === undefined || variante.rastreio !== 'UNITARIO') {
        falhas.invalido(alvo.caminho, `${linha.codigo} é uma peça por quantidade: use o saldo.`)
        continue
      }
      passo = transicionar(
        alvo.pedido,
        {
          caminho: alvo.caminho,
          varianteId: linha.varianteId,
          alvo: 'unidade',
          unidadeId: linha.id,
          qtd: 1,
        },
        estadoDaUnidade(linha),
        'UNITARIO',
        linha.codigo,
        falhas,
      )
    } else {
      const varianteId = alvo.tipo === 'saldo' ? alvo.alvo.varianteId : alvo.sobra.varianteId
      const qtd = alvo.tipo === 'saldo' ? alvo.alvo.qtd : alvo.sobra.qtd
      const variante = fatos.variantes.get(varianteId)
      if (variante === undefined) {
        falhas.invalido(alvo.caminho, 'Variante não encontrada.')
        continue
      }
      if (variante.rastreio !== 'QUANTIDADE') {
        falhas.invalido(
          alvo.caminho,
          `${variante.rotulo} tem etiqueta em cada peça: use a unidade, não o saldo.`,
        )
        continue
      }
      if (
        alvo.tipo === 'saldo' &&
        alvo.alvo.localDeId !== null &&
        !fatos.locais.has(alvo.alvo.localDeId)
      ) {
        falhas.invalido(`${alvo.caminho}.localDeId`, 'Local de origem não encontrado.')
        continue
      }
      passo = transicionar(
        alvo.pedido,
        { caminho: alvo.caminho, varianteId, alvo: 'saldo', unidadeId: null, qtd },
        alvo.tipo === 'saldo' ? estadoDoAlvoSaldo(alvo.alvo) : null,
        'QUANTIDADE',
        variante.rotulo,
        falhas,
      )
    }
    if (passo === null) continue
    if (passo.para.localId !== null && passo.para.localId !== (passo.de?.localId ?? null)) {
      conferirLocalDeDestino(passo.para.localId, fatos.locais, falhas, 'localParaId')
    }
    if (
      passo.tipo === 'MUDANCA_CONDICAO' &&
      passo.de?.condicao !== passo.para.condicao &&
      (motivo === null || motivo.trim() === '')
    ) {
      falhas.invalido('motivo', 'Informe o motivo da mudança de condição.')
    }
    passos.push(passo)
  }

  if (fotoIds.length > 0 && passos.length > 0 && !passos.some(levaFotos)) {
    falhas.invalido('fotoIds', 'As fotos só valem quando a condição muda.')
  }
  await conferirFotos(tx, comando.tipo, fotoIds, contexto.usuarioId, falhas)

  // 2 e 3 (saldos): trava dos baldes na ordem fixa e conferência da quantidade
  const deSaldo = passos.filter((p) => p.alvo === 'saldo')
  const efeitos = efeitoNosBaldes(
    deSaldo.map((p) => ({
      origem: baldeDe(p.varianteId, p.de),
      destino: baldeDe(p.varianteId, p.para),
      qtd: p.qtd,
    })),
  )
  if (deSaldo.length > 0) {
    const origens = deSaldo.flatMap((p) => baldeDe(p.varianteId, p.de) ?? [])
    const destinos = deSaldo.flatMap((p) => baldeDe(p.varianteId, p.para) ?? [])
    const quantidades = await travarBaldes(tx, origens, destinos)
    const pedidoPorBalde = new Map<string, { balde: Balde; pedido: number; passo: Passo }>()
    for (const p of deSaldo) {
      const origem = baldeDe(p.varianteId, p.de)
      if (origem === null) continue
      const chave = chaveDoBalde(origem)
      const atual = pedidoPorBalde.get(chave)
      if (atual === undefined) pedidoPorBalde.set(chave, { balde: origem, pedido: p.qtd, passo: p })
      else atual.pedido += p.qtd
    }
    for (const [chave, { pedido, passo }] of pedidoPorBalde) {
      const disponivel = quantidades.get(chave) ?? 0
      if (pedido > disponivel && passo.de !== null) {
        falhas.conflitante(
          `${passo.caminho}.qtd`,
          mensagemSaldoInsuficiente(disponivel, pedido, passo.de, fatos.locais),
        )
      }
    }
  }

  if (!falhas.vazia) falhas.lancar()

  // 6 a 8: livro, projeções e fotos
  const operacaoId = uuidV7()
  const movimentos = passos.map((p) => movimentoDoPasso(p, { motivo, origemRef }))
  const ids = await gravarMovimentos(tx, movimentos, {
    operacaoId,
    usuarioId: contexto.usuarioId,
    em: contexto.em,
  })
  await atualizarUnidades(tx, passos)
  await atualizarSaldos(tx, efeitos)
  await ligarFotos(
    tx,
    ids.filter((_, i) => {
      const passo = passos[i]
      return passo !== undefined && levaFotos(passo)
    }),
    fotoIds,
  )
  return { operacaoId, movimentos: ids.length, unidadesCriadas: [] }
}
