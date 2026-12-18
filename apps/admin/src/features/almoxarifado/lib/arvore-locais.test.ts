import { describe, expect, it } from 'vitest'
import type { Local } from '@becas/shared'
import {
  acaoDaTecla,
  descreverRamo,
  filtrarArvore,
  linhasVisiveis,
  montarArvore,
  paisPossiveis,
  seloInativo,
} from './arvore-locais'

let contador = 0
function local(nome: string, paiId: string | null, extra: Partial<Local> = {}): Local {
  contador += 1
  const id = `00000000-0000-4000-8000-${String(contador).padStart(12, '0')}`
  return {
    id,
    paiId,
    nome,
    tipo: 'OUTRO',
    ativo: true,
    ativoEfetivo: true,
    caminho: [nome],
    nivel: 1,
    unidades: 0,
    pecas: 0,
    criadoEm: '2026-12-01T10:00:00.000Z',
    ...extra,
  }
}

function cenario() {
  const sala = local('Sala do acervo', null, { unidades: 2, nivel: 1 })
  const araraA = local('Arara A', sala.id, { unidades: 10, pecas: 5, nivel: 2 })
  const caixa = local('Caixa 1', araraA.id, { pecas: 35, nivel: 3 })
  const estante = local('Estante', sala.id, { unidades: 2, nivel: 2 })
  const deposito = local('Depósito', null, { nivel: 1 })
  return { sala, araraA, caixa, estante, deposito, todos: [sala, araraA, caixa, estante, deposito] }
}

describe('montarArvore', () => {
  it('liga os filhos pelo pai e soma o ramo (os números do local são só dele)', () => {
    const { todos } = cenario()
    const raizes = montarArvore(todos)
    expect(raizes.map((r) => r.local.nome)).toEqual(['Sala do acervo', 'Depósito'])
    const sala = raizes[0]
    expect(sala?.filhos.map((f) => f.local.nome)).toEqual(['Arara A', 'Estante'])
    expect(sala?.unidadesRamo).toBe(14)
    expect(sala?.pecasRamo).toBe(40)
    expect(raizes[1]?.unidadesRamo).toBe(0)
  })

  it('local com pai ausente vira raiz', () => {
    const solto = local('Solto', '99999999-9999-4999-8999-999999999999')
    expect(montarArvore([solto]).map((r) => r.local.nome)).toEqual(['Solto'])
  })
})

describe('linhasVisiveis', () => {
  it('mostra os filhos só dos nós abertos e numera irmãos e níveis', () => {
    const { todos, sala, araraA } = cenario()
    const raizes = montarArvore(todos)
    const abertas = linhasVisiveis(raizes, new Set())
    expect(abertas.map((l) => l.no.local.nome)).toEqual([
      'Sala do acervo',
      'Arara A',
      'Caixa 1',
      'Estante',
      'Depósito',
    ])
    expect(abertas[2]).toMatchObject({ nivel: 3, posicao: 1, irmaos: 1, paiId: araraA.id })
    expect(abertas[3]).toMatchObject({ nivel: 2, posicao: 2, irmaos: 2, paiId: sala.id })

    const fechada = linhasVisiveis(raizes, new Set([sala.id]))
    expect(fechada.map((l) => l.no.local.nome)).toEqual(['Sala do acervo', 'Depósito'])
    expect(fechada[0]).toMatchObject({ temFilhos: true, aberto: false })
  })

  it('abrirTudo ignora os recolhidos (resultado de busca)', () => {
    const { todos, sala } = cenario()
    const linhas = linhasVisiveis(montarArvore(todos), new Set([sala.id]), true)
    expect(linhas).toHaveLength(5)
  })
})

describe('filtrarArvore', () => {
  it('mantém os ancestrais de quem casa', () => {
    const { todos } = cenario()
    const raizes = filtrarArvore(montarArvore(todos), 'caixa')
    expect(raizes.map((r) => r.local.nome)).toEqual(['Sala do acervo'])
    expect(raizes[0]?.filhos.map((f) => f.local.nome)).toEqual(['Arara A'])
    expect(raizes[0]?.filhos[0]?.filhos.map((f) => f.local.nome)).toEqual(['Caixa 1'])
  })

  it('ignora acento e caixa, e texto vazio devolve tudo', () => {
    const { todos } = cenario()
    const arvore = montarArvore(todos)
    expect(filtrarArvore(arvore, 'DEPOSITO').map((r) => r.local.nome)).toEqual(['Depósito'])
    expect(filtrarArvore(arvore, '  ')).toHaveLength(2)
    expect(filtrarArvore(arvore, 'nada disso')).toEqual([])
  })

  it('casa também pelo tipo do local', () => {
    const arara = local('Corredor', null, { tipo: 'ARARA' })
    expect(filtrarArvore(montarArvore([arara]), 'arara')).toHaveLength(1)
  })
})

describe('acaoDaTecla', () => {
  it('setas verticais, Home e End andam pelas linhas visíveis e param nas pontas', () => {
    const { todos, sala, estante, deposito } = cenario()
    const linhas = linhasVisiveis(montarArvore(todos), new Set())
    expect(acaoDaTecla('ArrowDown', linhas, sala.id)?.focoId).toBe(linhas[1]?.no.local.id)
    expect(acaoDaTecla('ArrowUp', linhas, estante.id)?.focoId).toBe(linhas[2]?.no.local.id)
    expect(acaoDaTecla('ArrowUp', linhas, sala.id)?.focoId).toBe(sala.id)
    expect(acaoDaTecla('ArrowDown', linhas, deposito.id)?.focoId).toBe(deposito.id)
    expect(acaoDaTecla('Home', linhas, deposito.id)?.focoId).toBe(sala.id)
    expect(acaoDaTecla('End', linhas, sala.id)?.focoId).toBe(deposito.id)
  })

  it('seta à direita abre o nó fechado e, aberto, desce ao primeiro filho', () => {
    const { todos, sala, araraA } = cenario()
    const raizes = montarArvore(todos)
    const fechadas = linhasVisiveis(raizes, new Set([sala.id]))
    expect(acaoDaTecla('ArrowRight', fechadas, sala.id)).toEqual({
      focoId: sala.id,
      alternar: 'abrir',
    })
    const abertas = linhasVisiveis(raizes, new Set())
    expect(acaoDaTecla('ArrowRight', abertas, sala.id)).toEqual({
      focoId: araraA.id,
      alternar: null,
    })
  })

  it('seta à esquerda fecha o nó aberto e, fechado ou folha, sobe ao pai', () => {
    const { todos, sala, araraA, caixa } = cenario()
    const abertas = linhasVisiveis(montarArvore(todos), new Set())
    expect(acaoDaTecla('ArrowLeft', abertas, sala.id)).toEqual({
      focoId: sala.id,
      alternar: 'fechar',
    })
    expect(acaoDaTecla('ArrowLeft', abertas, caixa.id)).toEqual({
      focoId: araraA.id,
      alternar: null,
    })
    expect(acaoDaTecla('ArrowRight', abertas, caixa.id)?.focoId).toBe(caixa.id)
  })

  it('tecla alheia ou nó desconhecido não faz nada', () => {
    const { todos, sala } = cenario()
    const linhas = linhasVisiveis(montarArvore(todos), new Set())
    expect(acaoDaTecla('a', linhas, sala.id)).toBeNull()
    expect(acaoDaTecla('ArrowDown', linhas, 'inexistente')).toBeNull()
  })
})

describe('seloInativo e descreverRamo', () => {
  it('distingue o inativo do que está inativo pelo local acima', () => {
    expect(seloInativo({ ativo: true, ativoEfetivo: true })).toBeNull()
    expect(seloInativo({ ativo: false, ativoEfetivo: false })).toBe('Inativo')
    expect(seloInativo({ ativo: true, ativoEfetivo: false })).toBe('Inativo pelo local acima')
  })

  it('descreve o conteúdo do ramo', () => {
    expect(descreverRamo(14, 40)).toBe('14 unidades, 40 peças')
    expect(descreverRamo(1, 0)).toBe('1 unidade')
    expect(descreverRamo(0, 1)).toBe('1 peça')
    expect(descreverRamo(0, 0)).toBe('Vazio')
  })
})

describe('paisPossiveis', () => {
  it('ao criar, oferece os ativos de verdade que ainda aceitam filhos', () => {
    const { todos } = cenario()
    const quinto = local('Quinto', null, { nivel: 5 })
    const inativo = local('Fora', null, { ativo: false, ativoEfetivo: false })
    const nomes = paisPossiveis([...todos, quinto, inativo], null).map((l) => l.nome)
    expect(nomes).toEqual(['Sala do acervo', 'Arara A', 'Caixa 1', 'Estante', 'Depósito'])
  })

  it('ao mover, tira o próprio local e o que está abaixo dele', () => {
    const { todos, araraA } = cenario()
    const nomes = paisPossiveis(todos, araraA).map((l) => l.nome)
    expect(nomes).toEqual(['Sala do acervo', 'Estante', 'Depósito'])
  })

  it('respeita os cinco níveis levando em conta a altura do ramo movido', () => {
    const { todos, sala } = cenario()
    // o ramo da sala tem 3 níveis (sala, arara, caixa): só cabe sob um pai de nível 2 ou menos
    const fundo = local('Fundo', null, { nivel: 3 })
    const raso = local('Raso', null, { nivel: 2 })
    const nomes = paisPossiveis([...todos, fundo, raso], sala).map((l) => l.nome)
    expect(nomes).toContain('Raso')
    expect(nomes).not.toContain('Fundo')
  })
})
