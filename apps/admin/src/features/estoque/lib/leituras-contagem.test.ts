import { describe, expect, it } from 'vitest'
import { ErroApi } from '@/lib/http-error'
import {
  MAX_LEITURAS_NA_TELA,
  acrescentarLeitura,
  anunciarLeituraDaContagem,
  erroDoCodigo,
  fraseNova,
  marcarDesfeita,
  motivoDaRecusa,
  type LeituraDaSessao,
} from './leituras-contagem'

function leitura(parcial: Partial<LeituraDaSessao>): LeituraDaSessao {
  return {
    chave: 1,
    codigo: 'BC-0007',
    tipo: 'registrada',
    mensagem: '',
    unidadeId: 'u1',
    localCaminho: 'Sala > Arara B',
    ...parcial,
  }
}

const baixada = new ErroApi(
  409,
  'BC-0009: Peça baixada: corrija com nova entrada de acervo',
  'CONFLITO',
  [{ path: 'codigos.0', message: 'BC-0009: Peça baixada: corrija com nova entrada de acervo' }],
)

describe('motivoDaRecusa e erroDoCodigo', () => {
  it('tira o código do começo da mensagem do servidor', () => {
    expect(motivoDaRecusa(baixada, 'BC-0009')).toBe(
      'Peça baixada: corrija com nova entrada de acervo',
    )
    expect(erroDoCodigo(baixada)).toBe(true)
  })

  it('erro da contagem inteira (local fora do escopo) não é do código', () => {
    const local = new ErroApi(409, 'Fora do escopo', 'CONFLITO', [
      { path: 'localId', message: 'Fora do escopo' },
    ])
    expect(erroDoCodigo(local)).toBe(false)
    expect(motivoDaRecusa(local, 'BC-1')).toBe('Fora do escopo')
  })

  it('sem conexão e erro desconhecido', () => {
    expect(motivoDaRecusa(new ErroApi(0, 'x'), 'BC-1')).toContain('Sem conexão')
    expect(motivoDaRecusa(new Error('x'), 'BC-1')).toContain('Leia de novo')
  })
})

describe('anunciarLeituraDaContagem', () => {
  it('na cega diz só "registrada", sem número de ordem', () => {
    expect(anunciarLeituraDaContagem(leitura({}))).toBe('BC-0007 registrada.')
  })

  it('na não cega diz o que a situação quer dizer para a peça', () => {
    expect(anunciarLeituraDaContagem(leitura({ situacao: 'LOCAL' }))).toBe(
      'BC-0007 registrada. Em outro local: vira transferência.',
    )
    expect(anunciarLeituraDaContagem(leitura({ situacao: 'SOBRA' }))).toBe(
      'BC-0007 registrada. Estava extraviada: volta na aprovação.',
    )
  })

  it('recusada e desfeita', () => {
    expect(anunciarLeituraDaContagem(leitura({ tipo: 'recusada', mensagem: 'Peça baixada' }))).toBe(
      'BC-0007 recusada: Peça baixada',
    )
    expect(anunciarLeituraDaContagem(leitura({ tipo: 'desfeita' }))).toBe('BC-0007 desfeita.')
  })

  it('a mesma frase seguida muda por um espaço invisível, para ser anunciada de novo', () => {
    expect(fraseNova('BC-0007 registrada.', 'BC-0007 registrada.')).toBe(
      'BC-0007 registrada.\u00a0',
    )
    expect(fraseNova('BC-0007 registrada.\u00a0', 'BC-0007 registrada.')).toBe(
      'BC-0007 registrada.',
    )
  })
})

describe('lista da sessão', () => {
  it('a mais nova vai ao topo e o limite corta as antigas', () => {
    let lista: LeituraDaSessao[] = []
    for (let i = 0; i < MAX_LEITURAS_NA_TELA + 5; i += 1) {
      lista = acrescentarLeitura(lista, leitura({ chave: i }))
    }
    expect(lista).toHaveLength(MAX_LEITURAS_NA_TELA)
    expect(lista[0]?.chave).toBe(MAX_LEITURAS_NA_TELA + 4)
  })

  it('desfazer marca só a registrada daquela unidade', () => {
    const lista = [
      leitura({ chave: 2, unidadeId: 'u1' }),
      leitura({ chave: 1, unidadeId: 'u2' }),
      leitura({ chave: 0, unidadeId: null, tipo: 'recusada' }),
    ]
    expect(marcarDesfeita(lista, 'u1').map((l) => l.tipo)).toEqual([
      'desfeita',
      'registrada',
      'recusada',
    ])
  })
})
