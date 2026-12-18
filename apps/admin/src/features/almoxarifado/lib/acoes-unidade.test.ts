import { describe, expect, it } from 'vitest'
import type { Condicao, StatusUnidade, UnidadeResumo } from '@becas/shared'
import { acoesDaUnidade, alvoDaUnidade, organizarAcoes } from './acoes-unidade'

const LOCAL = { id: '00000000-0000-4000-8000-0000000000a1', caminho: 'Sala > Arara A' }

function unidade(status: StatusUnidade, condicao: Condicao = 'USADA'): UnidadeResumo {
  return {
    id: '00000000-0000-4000-8000-0000000000b1',
    codigo: 'B0000018',
    condicao,
    status,
    usos: 3,
    local: status === 'DISPONIVEL' || status === 'SEPARADA' ? LOCAL : null,
    variante: {
      id: '00000000-0000-4000-8000-0000000000c1',
      cor: 'Preto',
      rotulo: 'Beca M Preto',
      modelo: { id: '00000000-0000-4000-8000-0000000000c2', nome: 'Beca' },
      tipoPeca: { id: '00000000-0000-4000-8000-0000000000c3', nome: 'Beca' },
      tamanho: { id: '00000000-0000-4000-8000-0000000000c4', rotulo: 'M' },
    },
    reavaliacao: { pendente: true, limiar: 10 },
    adquiridaEm: '2026-09-19',
    atualizadoEm: '2026-12-01T10:00:00.000Z',
  }
}

const tipos = (u: UnidadeResumo, papel: Parameters<typeof acoesDaUnidade>[1]) =>
  acoesDaUnidade(u, papel).map((a) => a.tipo)

describe('acoesDaUnidade', () => {
  it('disponível: tudo o que a peça aceita, com a baixa só para o administrador', () => {
    expect(tipos(unidade('DISPONIVEL'), 'ADMIN')).toEqual([
      'SAIDA',
      'TRANSFERENCIA_LOCAL',
      'MUDANCA_CONDICAO',
      'RESTAURACAO',
      'ENVIO_HIGIENIZACAO',
      'ENVIO_MANUTENCAO',
      'BAIXA',
    ])
    expect(tipos(unidade('DISPONIVEL'), 'ALMOXARIFE')).not.toContain('BAIXA')
  })

  it('atendente e papel desconhecido não têm ação nenhuma', () => {
    expect(acoesDaUnidade(unidade('DISPONIVEL'), 'ATENDENTE')).toEqual([])
    expect(acoesDaUnidade(unidade('DISPONIVEL'), undefined)).toEqual([])
  })

  it('em uso só retorna ou é dada como extraviada', () => {
    expect(tipos(unidade('EM_USO'), 'ADMIN')).toEqual(['RETORNO', 'EXTRAVIO'])
  })

  it('separada vai para uso ou volta ao local', () => {
    expect(tipos(unidade('SEPARADA'), 'ALMOXARIFE')).toEqual([
      'SAIDA',
      'RETORNO',
      'TRANSFERENCIA_LOCAL',
    ])
  })

  it('higienização: manutenção, extravio, mudança de condição e retorno', () => {
    expect(tipos(unidade('HIGIENIZACAO'), 'ALMOXARIFE')).toEqual([
      'MUDANCA_CONDICAO',
      'RETORNO_HIGIENIZACAO',
      'ENVIO_MANUTENCAO',
      'EXTRAVIO',
    ])
  })

  it('extraviada só admite baixa, e só do administrador', () => {
    expect(tipos(unidade('EXTRAVIADA'), 'ADMIN')).toEqual(['BAIXA'])
    expect(tipos(unidade('EXTRAVIADA'), 'ALMOXARIFE')).toEqual([])
  })

  it('baixada não aceita mais nada', () => {
    expect(tipos(unidade('BAIXADA'), 'ADMIN')).toEqual([])
  })

  it('nunca oferece entrada nem ajuste de inventário', () => {
    const todos = (
      ['DISPONIVEL', 'SEPARADA', 'EM_USO', 'HIGIENIZACAO', 'MANUTENCAO', 'EXTRAVIADA'] as const
    ).flatMap((s) => tipos(unidade(s), 'ADMIN'))
    const proibidos: string[] = ['AJUSTE_INVENTARIO', 'ENTRADA_COMPRA', 'ENTRADA_LEGADO']
    expect(todos.some((t) => proibidos.includes(t))).toBe(false)
  })

  it('só o extravio e a baixa são destrutivos', () => {
    const acoes = acoesDaUnidade(unidade('EM_USO'), 'ADMIN')
    expect(acoes.filter((a) => a.destrutiva).map((a) => a.tipo)).toEqual(['EXTRAVIO'])
    const baixa = acoesDaUnidade(unidade('DISPONIVEL'), 'ADMIN').find((a) => a.tipo === 'BAIXA')
    expect(baixa?.destrutiva).toBe(true)
  })

  it('mudança de condição some da inservível, salvo na fila de reavaliação, e restauração some da seminova', () => {
    expect(tipos(unidade('DISPONIVEL', 'INSERVIVEL'), 'ADMIN')).toContain('MUDANCA_CONDICAO')
    const semFila = {
      ...unidade('DISPONIVEL', 'INSERVIVEL'),
      reavaliacao: { pendente: false, limiar: null },
    }
    expect(tipos(semFila, 'ADMIN')).not.toContain('MUDANCA_CONDICAO')
    expect(tipos(unidade('DISPONIVEL', 'SEMINOVA'), 'ADMIN')).not.toContain('RESTAURACAO')
  })
})

describe('alvoDaUnidade', () => {
  it('leva o id, o estado e a pendência de reavaliação', () => {
    const alvo = alvoDaUnidade(unidade('DISPONIVEL'))
    expect(alvo).toMatchObject({
      rotulo: 'B0000018',
      rastreio: 'UNITARIO',
      unidades: ['00000000-0000-4000-8000-0000000000b1'],
      saldos: [],
      estado: { condicao: 'USADA', status: 'DISPONIVEL', localId: LOCAL.id },
      reavaliacaoPendente: true,
    })
  })

  it('peça fora do almoxarifado não tem local', () => {
    expect(alvoDaUnidade(unidade('EM_USO')).estado.localId).toBeNull()
  })
})

describe('organizarAcoes', () => {
  const organizar = (u: UnidadeResumo, papel: Parameters<typeof acoesDaUnidade>[1]) =>
    organizarAcoes(acoesDaUnidade(u, papel), u.reavaliacao.pendente)
  const rotulos = (lista: { tipo: string }[]) => lista.map((a) => a.tipo)

  it('na fila de reavaliação a primária é "Reavaliar"', () => {
    const o = organizar(unidade('DISPONIVEL'), 'ADMIN')
    expect(o.primaria).toMatchObject({ tipo: 'MUDANCA_CONDICAO', rotulo: 'Reavaliar' })
    expect(rotulos(o.secundarias)).toEqual(['SAIDA', 'TRANSFERENCIA_LOCAL'])
    expect(rotulos(o.menu)).toEqual(['RESTAURACAO', 'ENVIO_HIGIENIZACAO', 'ENVIO_MANUTENCAO'])
    expect(rotulos(o.graves)).toEqual(['BAIXA'])
  })

  it('disponível sem pendência: "Dar saída" primária, transferir e mudar condição à vista', () => {
    const u = { ...unidade('DISPONIVEL'), reavaliacao: { pendente: false, limiar: null } }
    const o = organizar(u, 'ALMOXARIFE')
    expect(o.primaria?.tipo).toBe('SAIDA')
    expect(rotulos(o.secundarias)).toEqual(['TRANSFERENCIA_LOCAL', 'MUDANCA_CONDICAO'])
    expect(rotulos(o.menu)).toEqual(['RESTAURACAO', 'ENVIO_HIGIENIZACAO', 'ENVIO_MANUTENCAO'])
    expect(o.graves).toEqual([])
  })

  it('em uso: "Registrar retorno" é a primária e o extravio é grave', () => {
    const o = organizar(unidade('EM_USO'), 'ADMIN')
    expect(o.primaria?.tipo).toBe('RETORNO')
    expect(o.secundarias).toEqual([])
    expect(rotulos(o.graves)).toEqual(['EXTRAVIO'])
  })

  it('sem ações não há primária', () => {
    expect(organizar(unidade('DISPONIVEL'), 'ATENDENTE')).toEqual({
      primaria: null,
      secundarias: [],
      menu: [],
      graves: [],
    })
  })
})
