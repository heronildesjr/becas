import { describe, expect, it } from 'vitest'
import type { Condicao, StatusUnidade, UnidadeResumo } from '@becas/shared'
import type { MovimentoFormInput } from './formulario-movimento'
import {
  MAX_LEITURAS,
  adicionarUnidade,
  anunciarLeitura,
  avaliarLinha,
  avaliarLinhas,
  errosPorUnidade,
  motivoDoBloqueio,
  removerUnidade,
  resumirLeituras,
  textoDoBotaoAplicar,
} from './leituras'

const LOCAL_A = '00000000-0000-4000-8000-0000000000a1'
const LOCAL_B = '00000000-0000-4000-8000-0000000000a2'

function idDe(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
}

function unidade(
  n: number,
  status: StatusUnidade = 'DISPONIVEL',
  condicao: Condicao = 'USADA',
  extra: Partial<UnidadeResumo> = {},
): UnidadeResumo {
  return {
    id: idDe(n),
    codigo: `B${String(n).padStart(7, '0')}`,
    condicao,
    status,
    usos: 0,
    local:
      status === 'DISPONIVEL' || status === 'SEPARADA'
        ? { id: LOCAL_A, caminho: 'Sala > Arara A' }
        : null,
    variante: {
      id: idDe(900),
      cor: 'Preto',
      rotulo: 'Beca tradicional · M · Preto',
      modelo: { id: idDe(901), nome: 'Beca tradicional' },
      tipoPeca: { id: idDe(902), nome: 'Beca' },
      tamanho: { id: idDe(903), rotulo: 'M' },
    },
    reavaliacao: { pendente: false, limiar: null },
    adquiridaEm: '2026-01-01',
    atualizadoEm: '2026-01-01T00:00:00.000Z',
    ...extra,
  }
}

function campos(extra: Partial<MovimentoFormInput> = {}): MovimentoFormInput {
  return { destino: '', localParaId: '', condicaoPara: '', motivo: '', motivoBaixa: '', ...extra }
}

describe('adicionarUnidade', () => {
  it('acrescenta ao fim e não duplica', () => {
    const a = unidade(1)
    const r1 = adicionarUnidade([], a)
    expect(r1.tipo).toBe('adicionada')
    if (r1.tipo !== 'adicionada') return
    expect(r1.itens).toEqual([a])
    expect(adicionarUnidade(r1.itens, a)).toEqual({ tipo: 'repetida', id: a.id })
  })

  it('para no limite da operação', () => {
    const cheia = Array.from({ length: MAX_LEITURAS }, (_, i) => unidade(i + 1))
    expect(adicionarUnidade(cheia, unidade(MAX_LEITURAS + 1)).tipo).toBe('cheia')
  })

  it('remove por id', () => {
    const lista = [unidade(1), unidade(2)]
    expect(removerUnidade(lista, idDe(1)).map((u) => u.id)).toEqual([idDe(2)])
  })
})

describe('avaliarLinha', () => {
  it('peça em uso não aceita transferência e a linha explica por quê', () => {
    const l = avaliarLinha(
      unidade(1, 'EM_USO'),
      'TRANSFERENCIA_LOCAL',
      campos({ localParaId: LOCAL_B }),
    )
    expect(l.problema).toContain('Em uso')
    expect(l.previsto).toBeNull()
  })

  it('campo ainda vazio não é problema da peça', () => {
    const l = avaliarLinha(unidade(1), 'TRANSFERENCIA_LOCAL', campos())
    expect(l).toMatchObject({ problema: null, previsto: null })
  })

  it('transferência para o local em que a peça já está é problema da linha', () => {
    const l = avaliarLinha(unidade(1), 'TRANSFERENCIA_LOCAL', campos({ localParaId: LOCAL_A }))
    expect(l.problema).toContain('já está neste local')
  })

  it('prevê o estado depois da saída', () => {
    const l = avaliarLinha(unidade(1), 'SAIDA', campos({ destino: 'EM_USO' }))
    expect(l).toMatchObject({ problema: null, previsto: 'Em uso' })
  })

  it('saída de peça nova prevê o estado sem mudar a condição, e o retorno dela vira seminova', () => {
    const saida = avaliarLinha(
      unidade(1, 'DISPONIVEL', 'NOVA'),
      'SAIDA',
      campos({ destino: 'EM_USO' }),
    )
    expect(saida.previsto).toBe('Em uso')
    const retorno = avaliarLinha(
      unidade(2, 'EM_USO', 'NOVA'),
      'RETORNO',
      campos({ destino: 'HIGIENIZACAO' }),
    )
    expect(retorno.previsto).toBe('Em higienização, Seminova')
  })

  it('mudança de condição só piora; a mesma condição só vale na fila de reavaliação', () => {
    const c = campos({ condicaoPara: 'USADA' })
    expect(
      avaliarLinha(unidade(1, 'DISPONIVEL', 'USADA'), 'MUDANCA_CONDICAO', c).problema,
    ).not.toBeNull()
    const pendente = unidade(2, 'DISPONIVEL', 'USADA', {
      reavaliacao: { pendente: true, limiar: 10 },
    })
    // A API aceita a mesma condição em peça unitária (condição mantida), pendente ou não.
    expect(avaliarLinha(pendente, 'MUDANCA_CONDICAO', c).problema).toBeNull()
    expect(
      avaliarLinha(
        unidade(3, 'DISPONIVEL', 'USADA'),
        'MUDANCA_CONDICAO',
        campos({ condicaoPara: 'DESGASTADA' }),
      ).previsto,
    ).toBe('Disponível, Desgastada')
  })

  it('avalia a lista inteira e troca de operação reavalia tudo', () => {
    const lista = [unidade(1), unidade(2, 'EM_USO')]
    const envio = avaliarLinhas(lista, 'ENVIO_HIGIENIZACAO', campos())
    expect(envio.map((l) => l.problema === null)).toEqual([true, false])
    const retorno = avaliarLinhas(lista, 'RETORNO', campos({ destino: 'HIGIENIZACAO' }))
    expect(retorno.map((l) => l.problema === null)).toEqual([false, true])
  })
})

describe('resumirLeituras', () => {
  it('lista vazia não aplica', () => {
    expect(resumirLeituras([])).toMatchObject({ texto: 'Nenhuma peça lida', podeAplicar: false })
  })

  it('conta peças e problemas, e só aplica sem problema', () => {
    const lista = [unidade(1), unidade(2, 'EM_USO')]
    const linhas = avaliarLinhas(lista, 'ENVIO_HIGIENIZACAO', campos())
    const r = resumirLeituras(linhas)
    expect(r.texto).toBe('2 peças lidas, 1 com problema')
    expect(r.podeAplicar).toBe(false)
    const ok = resumirLeituras(avaliarLinhas([unidade(1)], 'ENVIO_HIGIENIZACAO', campos()))
    expect(ok).toMatchObject({ texto: '1 peça lida', podeAplicar: true })
  })

  it('erro do servidor na linha bloqueia o envio', () => {
    const linhas = avaliarLinhas([unidade(1)], 'ENVIO_HIGIENIZACAO', campos())
    const r = resumirLeituras(linhas, { [idDe(1)]: 'Mudou de estado' })
    expect(r).toMatchObject({ comProblema: 1, podeAplicar: false })
  })

  it('texto do botão', () => {
    expect(textoDoBotaoAplicar(0)).toBe('Aplicar')
    expect(textoDoBotaoAplicar(1)).toBe('Aplicar a 1 peça')
    expect(textoDoBotaoAplicar(12)).toBe('Aplicar a 12 peças')
  })
})

describe('errosPorUnidade', () => {
  it('leva unidades.N para o id da N-ésima unidade do corpo, não da tela', () => {
    const corpo = [idDe(1), idDe(2), idDe(3)]
    const mapa = errosPorUnidade(corpo, [
      { indice: 2, mensagem: 'terceira' },
      { indice: 0, mensagem: 'primeira' },
      { indice: 0, mensagem: 'repetida' },
      { indice: 9, mensagem: 'fora' },
    ])
    expect(mapa).toEqual({ [idDe(3)]: 'terceira', [idDe(1)]: 'primeira' })
  })
})

describe('anunciarLeitura', () => {
  it('anuncia a peça e o total', () => {
    expect(anunciarLeitura({ tipo: 'adicionada', unidade: unidade(18), total: 5 }, 5)).toBe(
      'B0000018 adicionada, Beca tradicional · M · Preto. 5 peças lidas.',
    )
  })

  it('a mesma leitura rejeitada duas vezes gera frases diferentes', () => {
    const e = { tipo: 'repetida', codigo: 'B0000018', total: 1 } as const
    expect(anunciarLeitura(e, 2)).not.toBe(anunciarLeitura(e, 3))
  })
})

describe('motivoDoBloqueio', () => {
  const livre = {
    semOperacao: false,
    resumo: { total: 3, comProblema: 0 },
    lendo: false,
    fotosEmAndamento: false,
  }

  it('libera quando nada trava', () => {
    expect(motivoDoBloqueio(livre)).toBeNull()
  })

  it('diz o motivo na ordem em que se resolve', () => {
    expect(motivoDoBloqueio({ ...livre, semOperacao: true })).toBe('Escolha a operação.')
    expect(motivoDoBloqueio({ ...livre, resumo: { total: 0, comProblema: 0 } })).toBe(
      'Leia ao menos uma peça.',
    )
    expect(motivoDoBloqueio({ ...livre, resumo: { total: 3, comProblema: 1 } })).toBe(
      'Remova 1 peça com problema.',
    )
    expect(motivoDoBloqueio({ ...livre, resumo: { total: 3, comProblema: 2 }, lendo: true })).toBe(
      'Remova 2 peças com problema.',
    )
    expect(motivoDoBloqueio({ ...livre, lendo: true })).toBe('Esperando a leitura terminar.')
    expect(motivoDoBloqueio({ ...livre, fotosEmAndamento: true })).toBe('Esperando a foto subir.')
  })
})
