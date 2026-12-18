import { describe, expect, it } from 'vitest'
import { CONDICOES, RASTREIOS, type Condicao, type Rastreio } from '../catalogo/enums'
import {
  MOTIVOS_BAIXA,
  STATUS_UNIDADE,
  TIPOS_MOVIMENTO,
  statusTemLocal,
  type MotivoBaixa,
  type StatusUnidade,
  type TipoMovimento,
} from './enums'
import {
  TRANSICOES,
  calcularTransicao,
  condicoesParaMudanca,
  condicoesParaRestauracao,
  mensagemTransicaoInvalida,
  tiposPossiveis,
  type EstadoPeca,
  type ParametrosMovimento,
} from './transicoes'

type Modos = 'U' | 'Q' | 'UQ'

interface LinhaEsperada {
  linha: number
  tipos: readonly TipoMovimento[]
  de: readonly (StatusUnidade | null)[]
  para: readonly StatusUnidade[]
  modos: Modos
}

/** Cópia independente do §2.2 do plano: cada linha com seus tipos, origens e destinos. */
const TABELA: readonly LinhaEsperada[] = [
  {
    linha: 1,
    tipos: ['ENTRADA_COMPRA', 'ENTRADA_LEGADO'],
    de: [null],
    para: ['DISPONIVEL'],
    modos: 'UQ',
  },
  { linha: 2, tipos: ['SAIDA'], de: ['DISPONIVEL'], para: ['SEPARADA'], modos: 'U' },
  { linha: 3, tipos: ['SAIDA'], de: ['SEPARADA'], para: ['EM_USO'], modos: 'U' },
  { linha: 4, tipos: ['SAIDA'], de: ['DISPONIVEL'], para: ['EM_USO'], modos: 'UQ' },
  { linha: 5, tipos: ['RETORNO'], de: ['EM_USO'], para: ['HIGIENIZACAO'], modos: 'UQ' },
  { linha: 6, tipos: ['RETORNO'], de: ['EM_USO'], para: ['DISPONIVEL'], modos: 'UQ' },
  { linha: 7, tipos: ['RETORNO'], de: ['SEPARADA'], para: ['DISPONIVEL'], modos: 'U' },
  {
    linha: 8,
    tipos: ['ENVIO_HIGIENIZACAO'],
    de: ['DISPONIVEL'],
    para: ['HIGIENIZACAO'],
    modos: 'UQ',
  },
  {
    linha: 9,
    tipos: ['RETORNO_HIGIENIZACAO'],
    de: ['HIGIENIZACAO'],
    para: ['DISPONIVEL'],
    modos: 'UQ',
  },
  {
    linha: 10,
    tipos: ['ENVIO_MANUTENCAO'],
    de: ['HIGIENIZACAO'],
    para: ['MANUTENCAO'],
    modos: 'UQ',
  },
  { linha: 11, tipos: ['ENVIO_MANUTENCAO'], de: ['DISPONIVEL'], para: ['MANUTENCAO'], modos: 'UQ' },
  {
    linha: 12,
    tipos: ['RETORNO_MANUTENCAO'],
    de: ['MANUTENCAO'],
    para: ['DISPONIVEL'],
    modos: 'UQ',
  },
  {
    linha: 13,
    tipos: ['TRANSFERENCIA_LOCAL'],
    de: ['DISPONIVEL'],
    para: ['DISPONIVEL'],
    modos: 'UQ',
  },
  { linha: 13, tipos: ['TRANSFERENCIA_LOCAL'], de: ['SEPARADA'], para: ['SEPARADA'], modos: 'U' },
  { linha: 14, tipos: ['MUDANCA_CONDICAO'], de: ['DISPONIVEL'], para: ['DISPONIVEL'], modos: 'UQ' },
  {
    linha: 14,
    tipos: ['MUDANCA_CONDICAO'],
    de: ['HIGIENIZACAO'],
    para: ['HIGIENIZACAO'],
    modos: 'UQ',
  },
  { linha: 14, tipos: ['MUDANCA_CONDICAO'], de: ['MANUTENCAO'], para: ['MANUTENCAO'], modos: 'UQ' },
  { linha: 15, tipos: ['RESTAURACAO'], de: ['DISPONIVEL'], para: ['DISPONIVEL'], modos: 'UQ' },
  { linha: 15, tipos: ['RESTAURACAO'], de: ['MANUTENCAO'], para: ['MANUTENCAO'], modos: 'UQ' },
  { linha: 16, tipos: ['EXTRAVIO'], de: ['EM_USO'], para: ['EXTRAVIADA'], modos: 'UQ' },
  {
    linha: 17,
    tipos: ['EXTRAVIO'],
    de: ['HIGIENIZACAO', 'MANUTENCAO'],
    para: ['EXTRAVIADA'],
    modos: 'UQ',
  },
  { linha: 18, tipos: ['BAIXA'], de: ['DISPONIVEL', 'MANUTENCAO'], para: ['BAIXADA'], modos: 'UQ' },
  { linha: 19, tipos: ['BAIXA'], de: ['EXTRAVIADA'], para: ['BAIXADA'], modos: 'U' },
  {
    linha: 20,
    tipos: ['AJUSTE_INVENTARIO'],
    de: ['DISPONIVEL'],
    para: ['EXTRAVIADA'],
    modos: 'UQ',
  },
  { linha: 20, tipos: ['AJUSTE_INVENTARIO'], de: ['SEPARADA'], para: ['EXTRAVIADA'], modos: 'U' },
  { linha: 21, tipos: ['AJUSTE_INVENTARIO'], de: ['EXTRAVIADA'], para: ['DISPONIVEL'], modos: 'U' },
  { linha: 21, tipos: ['AJUSTE_INVENTARIO'], de: [null], para: ['DISPONIVEL'], modos: 'Q' },
]

function aceita(modos: Modos, rastreio: Rastreio): boolean {
  return modos.includes(rastreio === 'UNITARIO' ? 'U' : 'Q')
}

/** Destinos esperados para (tipo, origem, rastreio), segundo a cópia da tabela. */
function esperados(
  tipo: TipoMovimento,
  de: StatusUnidade | null,
  rastreio: Rastreio,
): Set<StatusUnidade> {
  const saida = new Set<StatusUnidade>()
  for (const linha of TABELA) {
    if (linha.tipos.includes(tipo) && linha.de.includes(de) && aceita(linha.modos, rastreio)) {
      for (const p of linha.para) saida.add(p)
    }
  }
  return saida
}

const L1 = 'local-1'
const L2 = 'local-2'

function estadoDe(status: StatusUnidade, condicao: Condicao = 'USADA'): EstadoPeca {
  return { condicao, status, localId: statusTemLocal(status) ? L1 : null }
}

function origemDe(de: StatusUnidade | null, condicao: Condicao = 'USADA'): EstadoPeca | null {
  return de === null ? null : estadoDe(de, condicao)
}

/** Todas as combinações de parâmetros que alguma rota poderia mandar. */
function todosOsParametros(): ParametrosMovimento[] {
  const destinos: (StatusUnidade | undefined)[] = [undefined, ...STATUS_UNIDADE]
  const condicoes: (Condicao | undefined)[] = [undefined, ...CONDICOES]
  const motivos: (MotivoBaixa | undefined)[] = [undefined, ...MOTIVOS_BAIXA]
  const saida: ParametrosMovimento[] = []
  for (const destino of destinos) {
    for (const condicaoPara of condicoes) {
      for (const motivoBaixa of motivos) {
        const p: ParametrosMovimento = { localParaId: L2 }
        if (destino !== undefined) p.destino = destino
        if (condicaoPara !== undefined) p.condicaoPara = condicaoPara
        if (motivoBaixa !== undefined) p.motivoBaixa = motivoBaixa
        saida.push(p)
      }
    }
  }
  return saida
}

const PARAMETROS = todosOsParametros()
const ORIGENS: (StatusUnidade | null)[] = [null, ...STATUS_UNIDADE]

describe('TRANSICOES', () => {
  it('cobre as 21 linhas do plano, sem repetir combinação', () => {
    const linhas = new Set(TRANSICOES.map((r) => r.linha))
    expect([...linhas].sort((a, b) => a - b)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1))
    const chaves = TRANSICOES.flatMap((r) =>
      r.modos.map((m) => `${r.tipo}|${r.de ?? '-'}|${r.para}|${m}`),
    )
    expect(new Set(chaves).size).toBe(chaves.length)
  })

  it('é igual à cópia da tabela, tipo por tipo', () => {
    for (const tipo of TIPOS_MOVIMENTO) {
      for (const de of ORIGENS) {
        for (const rastreio of RASTREIOS) {
          const daConstante = new Set(
            TRANSICOES.filter(
              (r) => r.tipo === tipo && r.de === de && r.modos.includes(rastreio),
            ).map((r) => r.para),
          )
          expect(daConstante, `${tipo} de ${de} (${rastreio})`).toEqual(
            esperados(tipo, de, rastreio),
          )
        }
      }
    }
  })

  it('marca a origem das linhas de acréscimo e do diagrama', () => {
    const doTipo = (origem: string): number[] =>
      [...new Set(TRANSICOES.filter((r) => r.origem === origem).map((r) => r.linha))].sort(
        (a, b) => a - b,
      )
    expect(doTipo('acrescimo')).toEqual([4, 6, 7, 8, 11, 17, 19])
    expect(doTipo('diagrama')).toEqual([2, 3, 5, 9, 10, 12, 16, 18])
  })

  it('conta uso só nos retornos a partir de EM_USO', () => {
    const contam = TRANSICOES.filter((r) => r.contaUso)
    expect(contam.map((r) => r.linha)).toEqual([5, 6])
    expect(contam.every((r) => r.tipo === 'RETORNO' && r.de === 'EM_USO')).toBe(true)
  })
})

describe('calcularTransicao contra a tabela inteira', () => {
  it('aceita exatamente as combinações da tabela e rejeita todas as outras', () => {
    for (const tipo of TIPOS_MOVIMENTO) {
      for (const de of ORIGENS) {
        for (const rastreio of RASTREIOS) {
          const alcancados = new Set<StatusUnidade>()
          for (const p of PARAMETROS) {
            const r = calcularTransicao(tipo, origemDe(de), p, rastreio)
            if (r.ok) alcancados.add(r.para.status)
          }
          expect(alcancados, `${tipo} de ${de} (${rastreio})`).toEqual(
            esperados(tipo, de, rastreio),
          )
        }
      }
    }
  })

  it('BAIXADA é terminal: nenhum tipo sai dela', () => {
    for (const tipo of TIPOS_MOVIMENTO) {
      for (const rastreio of RASTREIOS) {
        for (const p of PARAMETROS) {
          expect(calcularTransicao(tipo, estadoDe('BAIXADA'), p, rastreio).ok).toBe(false)
        }
      }
    }
    expect(tiposPossiveis(estadoDe('BAIXADA'), 'UNITARIO')).toEqual([])
  })

  it('o resultado sempre respeita o local por status', () => {
    for (const tipo of TIPOS_MOVIMENTO) {
      for (const de of ORIGENS) {
        for (const rastreio of RASTREIOS) {
          for (const p of PARAMETROS) {
            const r = calcularTransicao(tipo, origemDe(de), p, rastreio)
            if (r.ok) {
              expect(r.para.localId !== null, `${tipo} de ${de}`).toBe(
                statusTemLocal(r.para.status),
              )
            }
          }
        }
      }
    }
  })

  it('só a restauração melhora a condição, nunca até NOVA', () => {
    for (const tipo of TIPOS_MOVIMENTO) {
      for (const de of ORIGENS) {
        for (const condicao of CONDICOES) {
          for (const rastreio of RASTREIOS) {
            for (const p of PARAMETROS) {
              const origem = origemDe(de, condicao)
              if (origem === null) continue
              const r = calcularTransicao(tipo, origem, p, rastreio)
              if (!r.ok) continue
              const antes = CONDICOES.indexOf(origem.condicao)
              const depois = CONDICOES.indexOf(r.para.condicao)
              if (tipo === 'RESTAURACAO') {
                expect(depois).toBeLessThan(antes)
                expect(r.para.condicao).not.toBe('NOVA')
              } else if (tipo === 'RETORNO') {
                expect(r.para.condicao === origem.condicao || condicao === 'NOVA').toBe(true)
              } else {
                expect(depois).toBeGreaterThanOrEqual(antes)
              }
            }
          }
        }
      }
    }
  })

  it('só os retornos a partir de EM_USO contam uso, e só em peça unitária', () => {
    for (const tipo of TIPOS_MOVIMENTO) {
      for (const de of ORIGENS) {
        for (const rastreio of RASTREIOS) {
          for (const p of PARAMETROS) {
            const r = calcularTransicao(tipo, origemDe(de), p, rastreio)
            if (r.ok && r.contaUso) {
              expect(tipo).toBe('RETORNO')
              expect(de).toBe('EM_USO')
              expect(rastreio).toBe('UNITARIO')
            }
            if (r.ok && r.gravaAvaliacao) {
              expect(['MUDANCA_CONDICAO', 'RESTAURACAO']).toContain(tipo)
              expect(rastreio).toBe('UNITARIO')
            }
          }
        }
      }
    }
  })
})

describe('entrada', () => {
  it.each(['ENTRADA_COMPRA', 'ENTRADA_LEGADO'] as const)('%s exige condição e local', (tipo) => {
    for (const rastreio of RASTREIOS) {
      const ok = calcularTransicao(tipo, null, { condicaoPara: 'USADA', localParaId: L1 }, rastreio)
      expect(ok).toEqual({
        ok: true,
        para: { condicao: 'USADA', status: 'DISPONIVEL', localId: L1 },
        contaUso: false,
        gravaAvaliacao: false,
      })
      expect(calcularTransicao(tipo, null, { localParaId: L1 }, rastreio)).toMatchObject({
        ok: false,
        campo: 'condicao',
      })
      expect(calcularTransicao(tipo, null, { condicaoPara: 'NOVA' }, rastreio)).toMatchObject({
        ok: false,
        campo: 'localParaId',
      })
      const semLocal = calcularTransicao(
        tipo,
        null,
        { condicaoPara: 'NOVA', localParaId: null },
        rastreio,
      )
      expect(semLocal).toMatchObject({ ok: false, campo: 'localParaId' })
    }
  })

  it('peça que já existe não dá entrada', () => {
    const r = calcularTransicao(
      'ENTRADA_COMPRA',
      estadoDe('DISPONIVEL'),
      { condicaoPara: 'NOVA', localParaId: L2 },
      'UNITARIO',
    )
    expect(r).toMatchObject({ ok: false, campo: 'status' })
  })
})

describe('saída e retorno', () => {
  it('SAIDA exige o destino certo para cada origem', () => {
    const disponivel = estadoDe('DISPONIVEL')
    expect(calcularTransicao('SAIDA', disponivel, {}, 'UNITARIO')).toMatchObject({
      ok: false,
      campo: 'destino',
    })
    expect(calcularTransicao('SAIDA', disponivel, { destino: 'SEPARADA' }, 'UNITARIO')).toEqual({
      ok: true,
      para: { condicao: 'USADA', status: 'SEPARADA', localId: L1 },
      contaUso: false,
      gravaAvaliacao: false,
    })
    expect(
      calcularTransicao('SAIDA', estadoDe('SEPARADA'), { destino: 'EM_USO' }, 'UNITARIO'),
    ).toMatchObject({ ok: true, para: { status: 'EM_USO', localId: null } })
    expect(
      calcularTransicao('SAIDA', estadoDe('SEPARADA'), { destino: 'SEPARADA' }, 'UNITARIO'),
    ).toMatchObject({ ok: false, campo: 'destino' })
    expect(
      calcularTransicao('SAIDA', disponivel, { destino: 'HIGIENIZACAO' }, 'UNITARIO'),
    ).toMatchObject({ ok: false, campo: 'destino' })
  })

  it('QUANTIDADE nunca aceita SEPARADA', () => {
    expect(
      calcularTransicao('SAIDA', estadoDe('DISPONIVEL'), { destino: 'SEPARADA' }, 'QUANTIDADE'),
    ).toMatchObject({ ok: false, campo: 'destino' })
    expect(
      calcularTransicao('SAIDA', estadoDe('SEPARADA'), { destino: 'EM_USO' }, 'QUANTIDADE'),
    ).toMatchObject({ ok: false, campo: 'status' })
    expect(
      calcularTransicao(
        'TRANSFERENCIA_LOCAL',
        estadoDe('SEPARADA'),
        { localParaId: L2 },
        'QUANTIDADE',
      ),
    ).toMatchObject({ ok: false, campo: 'status' })
    expect(tiposPossiveis(estadoDe('SEPARADA'), 'QUANTIDADE')).toEqual([])
  })

  it('NOVA vira SEMINOVA só no retorno a partir de EM_USO, e conta uso', () => {
    for (const destino of ['HIGIENIZACAO', 'DISPONIVEL'] as const) {
      const r = calcularTransicao(
        'RETORNO',
        estadoDe('EM_USO', 'NOVA'),
        { destino, localParaId: L2 },
        'UNITARIO',
      )
      expect(r).toMatchObject({
        ok: true,
        contaUso: true,
        para: { condicao: 'SEMINOVA', status: destino },
      })
    }
    for (const condicao of ['SEMINOVA', 'USADA', 'DESGASTADA', 'INSERVIVEL'] as const) {
      const r = calcularTransicao(
        'RETORNO',
        estadoDe('EM_USO', condicao),
        { destino: 'HIGIENIZACAO' },
        'UNITARIO',
      )
      expect(r).toMatchObject({ ok: true, contaUso: true, para: { condicao } })
    }
  })

  it('em QUANTIDADE o retorno também vira SEMINOVA, mas não há contador de usos', () => {
    const r = calcularTransicao(
      'RETORNO',
      estadoDe('EM_USO', 'NOVA'),
      { destino: 'DISPONIVEL', localParaId: L2 },
      'QUANTIDADE',
    )
    expect(r).toMatchObject({ ok: true, contaUso: false, para: { condicao: 'SEMINOVA' } })
  })

  it('retorno a partir de SEPARADA não conta uso nem muda NOVA', () => {
    const r = calcularTransicao(
      'RETORNO',
      estadoDe('SEPARADA', 'NOVA'),
      { destino: 'DISPONIVEL', localParaId: L2 },
      'UNITARIO',
    )
    expect(r).toEqual({
      ok: true,
      para: { condicao: 'NOVA', status: 'DISPONIVEL', localId: L2 },
      contaUso: false,
      gravaAvaliacao: false,
    })
    expect(
      calcularTransicao('RETORNO', estadoDe('SEPARADA'), { destino: 'HIGIENIZACAO' }, 'UNITARIO'),
    ).toMatchObject({ ok: false, campo: 'destino' })
  })
})

describe('local por status', () => {
  it('status com local exige localParaId; os demais zeram', () => {
    const higienizacao = estadoDe('HIGIENIZACAO')
    expect(calcularTransicao('RETORNO_HIGIENIZACAO', higienizacao, {}, 'UNITARIO')).toMatchObject({
      ok: false,
      campo: 'localParaId',
    })
    expect(
      calcularTransicao('RETORNO_HIGIENIZACAO', higienizacao, { localParaId: null }, 'UNITARIO'),
    ).toMatchObject({ ok: false, campo: 'localParaId' })
    expect(
      calcularTransicao(
        'RETORNO_MANUTENCAO',
        estadoDe('MANUTENCAO'),
        { localParaId: L2 },
        'UNITARIO',
      ),
    ).toMatchObject({ ok: true, para: { status: 'DISPONIVEL', localId: L2 } })
    expect(
      calcularTransicao(
        'ENVIO_HIGIENIZACAO',
        estadoDe('DISPONIVEL'),
        { localParaId: L2 },
        'UNITARIO',
      ),
    ).toMatchObject({ ok: true, para: { status: 'HIGIENIZACAO', localId: null } })
    expect(calcularTransicao('ENVIO_MANUTENCAO', higienizacao, {}, 'UNITARIO')).toMatchObject({
      ok: true,
      para: { status: 'MANUTENCAO', localId: null },
    })
  })

  it('transferência exige local diferente do atual', () => {
    const disponivel = estadoDe('DISPONIVEL')
    expect(
      calcularTransicao('TRANSFERENCIA_LOCAL', disponivel, { localParaId: L1 }, 'UNITARIO'),
    ).toMatchObject({ ok: false, campo: 'localParaId' })
    expect(calcularTransicao('TRANSFERENCIA_LOCAL', disponivel, {}, 'UNITARIO')).toMatchObject({
      ok: false,
      campo: 'localParaId',
    })
    expect(
      calcularTransicao(
        'TRANSFERENCIA_LOCAL',
        estadoDe('SEPARADA'),
        { localParaId: L2 },
        'UNITARIO',
      ),
    ).toMatchObject({ ok: true, para: { status: 'SEPARADA', localId: L2 } })
  })

  it('peça disponível sem local registrado é estado inconsistente', () => {
    const r = calcularTransicao(
      'MUDANCA_CONDICAO',
      { condicao: 'USADA', status: 'DISPONIVEL', localId: null },
      { condicaoPara: 'DESGASTADA' },
      'UNITARIO',
    )
    expect(r).toMatchObject({ ok: false, campo: 'status' })
  })
})

describe('mudança de condição', () => {
  it('rejeita melhorar em todas as 10 combinações', () => {
    let total = 0
    for (const rastreio of RASTREIOS) {
      for (const [i, de] of CONDICOES.entries()) {
        for (const para of CONDICOES.slice(0, i)) {
          const r = calcularTransicao(
            'MUDANCA_CONDICAO',
            estadoDe('DISPONIVEL', de),
            { condicaoPara: para },
            rastreio,
          )
          expect(r, `${de} para ${para} (${rastreio})`).toMatchObject({
            ok: false,
            campo: 'condicao',
          })
          if (rastreio === 'UNITARIO') total += 1
        }
      }
    }
    expect(total).toBe(10)
  })

  it('aceita piorar em qualquer status permitido, mantendo o local', () => {
    for (const status of ['DISPONIVEL', 'HIGIENIZACAO', 'MANUTENCAO'] as const) {
      for (const rastreio of RASTREIOS) {
        const r = calcularTransicao(
          'MUDANCA_CONDICAO',
          estadoDe(status, 'NOVA'),
          { condicaoPara: 'DESGASTADA' },
          rastreio,
        )
        expect(r).toEqual({
          ok: true,
          para: { condicao: 'DESGASTADA', status, localId: statusTemLocal(status) ? L1 : null },
          contaUso: false,
          gravaAvaliacao: rastreio === 'UNITARIO',
        })
      }
    }
  })

  it('condição mantida só em peça unitária', () => {
    const usada = estadoDe('DISPONIVEL', 'USADA')
    expect(
      calcularTransicao('MUDANCA_CONDICAO', usada, { condicaoPara: 'USADA' }, 'UNITARIO'),
    ).toMatchObject({ ok: true, gravaAvaliacao: true, para: { condicao: 'USADA' } })
    expect(
      calcularTransicao('MUDANCA_CONDICAO', usada, { condicaoPara: 'USADA' }, 'QUANTIDADE'),
    ).toMatchObject({ ok: false, campo: 'condicao' })
    expect(calcularTransicao('MUDANCA_CONDICAO', usada, {}, 'UNITARIO')).toMatchObject({
      ok: false,
      campo: 'condicao',
    })
  })

  it('não vale em peça em uso, separada, extraviada nem baixada', () => {
    for (const status of ['SEPARADA', 'EM_USO', 'EXTRAVIADA', 'BAIXADA'] as const) {
      expect(
        calcularTransicao(
          'MUDANCA_CONDICAO',
          estadoDe(status),
          { condicaoPara: 'INSERVIVEL' },
          'UNITARIO',
        ),
      ).toMatchObject({ ok: false, campo: 'status' })
    }
  })
})

describe('restauração', () => {
  it('rejeita NOVA, a mesma condição e piorar', () => {
    for (const rastreio of RASTREIOS) {
      for (const de of CONDICOES) {
        for (const para of CONDICOES) {
          const r = calcularTransicao(
            'RESTAURACAO',
            estadoDe('DISPONIVEL', de),
            { condicaoPara: para },
            rastreio,
          )
          const valida = para !== 'NOVA' && CONDICOES.indexOf(para) < CONDICOES.indexOf(de)
          expect(r.ok, `${de} para ${para}`).toBe(valida)
          if (!r.ok) expect(r.campo).toBe('condicao')
        }
      }
    }
  })

  it('aceita melhorar até SEMINOVA, grava a avaliação e mantém o local', () => {
    expect(
      calcularTransicao(
        'RESTAURACAO',
        estadoDe('MANUTENCAO', 'INSERVIVEL'),
        { condicaoPara: 'SEMINOVA' },
        'UNITARIO',
      ),
    ).toEqual({
      ok: true,
      para: { condicao: 'SEMINOVA', status: 'MANUTENCAO', localId: null },
      contaUso: false,
      gravaAvaliacao: true,
    })
    expect(
      calcularTransicao(
        'RESTAURACAO',
        estadoDe('DISPONIVEL', 'DESGASTADA'),
        { condicaoPara: 'USADA' },
        'QUANTIDADE',
      ),
    ).toMatchObject({ ok: true, gravaAvaliacao: false, para: { localId: L1 } })
  })

  it('não vale em higienização, em uso nem separada', () => {
    for (const status of ['HIGIENIZACAO', 'EM_USO', 'SEPARADA'] as const) {
      expect(
        calcularTransicao(
          'RESTAURACAO',
          estadoDe(status, 'INSERVIVEL'),
          { condicaoPara: 'USADA' },
          'UNITARIO',
        ),
      ).toMatchObject({ ok: false, campo: 'status' })
    }
  })
})

describe('baixa e extravio', () => {
  const OUTROS_MOTIVOS = ['DESGASTE', 'AVARIA', 'VENDA', 'DOACAO'] as const

  it('motivo EXTRAVIO só vale para peça extraviada, e ela só aceita esse motivo', () => {
    for (const status of ['DISPONIVEL', 'MANUTENCAO'] as const) {
      expect(
        calcularTransicao('BAIXA', estadoDe(status), { motivoBaixa: 'EXTRAVIO' }, 'UNITARIO'),
      ).toMatchObject({ ok: false, campo: 'motivoBaixa' })
      for (const motivo of OUTROS_MOTIVOS) {
        expect(
          calcularTransicao('BAIXA', estadoDe(status), { motivoBaixa: motivo }, 'UNITARIO'),
        ).toMatchObject({ ok: true, para: { status: 'BAIXADA', localId: null } })
      }
      expect(calcularTransicao('BAIXA', estadoDe(status), {}, 'UNITARIO')).toMatchObject({
        ok: false,
        campo: 'motivoBaixa',
      })
    }
    expect(
      calcularTransicao('BAIXA', estadoDe('EXTRAVIADA'), { motivoBaixa: 'EXTRAVIO' }, 'UNITARIO'),
    ).toMatchObject({ ok: true, para: { status: 'BAIXADA' } })
    for (const motivo of OUTROS_MOTIVOS) {
      expect(
        calcularTransicao('BAIXA', estadoDe('EXTRAVIADA'), { motivoBaixa: motivo }, 'UNITARIO'),
      ).toMatchObject({ ok: false, campo: 'motivoBaixa' })
    }
  })

  it('peça extraviada em QUANTIDADE não existe', () => {
    expect(
      calcularTransicao('BAIXA', estadoDe('EXTRAVIADA'), { motivoBaixa: 'EXTRAVIO' }, 'QUANTIDADE'),
    ).toMatchObject({ ok: false, campo: 'status' })
  })

  it('extravio vale para o que está fora do almoxarifado', () => {
    for (const status of ['EM_USO', 'HIGIENIZACAO', 'MANUTENCAO'] as const) {
      expect(calcularTransicao('EXTRAVIO', estadoDe(status), {}, 'UNITARIO')).toMatchObject({
        ok: true,
        para: { status: 'EXTRAVIADA', localId: null },
      })
    }
    for (const status of ['DISPONIVEL', 'SEPARADA', 'EXTRAVIADA', 'BAIXADA'] as const) {
      expect(calcularTransicao('EXTRAVIO', estadoDe(status), {}, 'UNITARIO')).toMatchObject({
        ok: false,
        campo: 'status',
      })
    }
  })
})

describe('ajuste de inventário', () => {
  it('falta: disponível ou separada (só unitária) viram extraviadas', () => {
    expect(
      calcularTransicao('AJUSTE_INVENTARIO', estadoDe('DISPONIVEL'), {}, 'QUANTIDADE'),
    ).toMatchObject({ ok: true, para: { status: 'EXTRAVIADA', localId: null } })
    expect(
      calcularTransicao('AJUSTE_INVENTARIO', estadoDe('SEPARADA'), {}, 'UNITARIO'),
    ).toMatchObject({ ok: true, para: { status: 'EXTRAVIADA' } })
  })

  it('sobra em quantidade usa a condição informada; peça extraviada volta com a sua', () => {
    const sobra = { condicaoPara: 'USADA', localParaId: L2 } as const
    expect(calcularTransicao('AJUSTE_INVENTARIO', null, sobra, 'QUANTIDADE')).toMatchObject({
      ok: true,
      para: { condicao: 'USADA', status: 'DISPONIVEL', localId: L2 },
    })
    expect(calcularTransicao('AJUSTE_INVENTARIO', null, sobra, 'UNITARIO')).toMatchObject({
      ok: false,
    })
    expect(
      calcularTransicao(
        'AJUSTE_INVENTARIO',
        estadoDe('EXTRAVIADA', 'DESGASTADA'),
        { localParaId: L2 },
        'UNITARIO',
      ),
    ).toMatchObject({
      ok: true,
      para: { condicao: 'DESGASTADA', status: 'DISPONIVEL', localId: L2 },
    })
    expect(
      calcularTransicao('AJUSTE_INVENTARIO', estadoDe('EXTRAVIADA'), {}, 'UNITARIO'),
    ).toMatchObject({ ok: false, campo: 'localParaId' })
  })
})

describe('tiposPossiveis', () => {
  it('lista o que cada status aceita em peça unitária (condição USADA)', () => {
    const esperado: Record<StatusUnidade, TipoMovimento[]> = {
      DISPONIVEL: [
        'SAIDA',
        'TRANSFERENCIA_LOCAL',
        'MUDANCA_CONDICAO',
        'RESTAURACAO',
        'ENVIO_HIGIENIZACAO',
        'ENVIO_MANUTENCAO',
        'AJUSTE_INVENTARIO',
        'BAIXA',
      ],
      SEPARADA: ['SAIDA', 'RETORNO', 'TRANSFERENCIA_LOCAL', 'AJUSTE_INVENTARIO'],
      EM_USO: ['RETORNO', 'EXTRAVIO'],
      HIGIENIZACAO: ['MUDANCA_CONDICAO', 'RETORNO_HIGIENIZACAO', 'ENVIO_MANUTENCAO', 'EXTRAVIO'],
      MANUTENCAO: ['MUDANCA_CONDICAO', 'RESTAURACAO', 'RETORNO_MANUTENCAO', 'EXTRAVIO', 'BAIXA'],
      EXTRAVIADA: ['AJUSTE_INVENTARIO', 'BAIXA'],
      BAIXADA: [],
    }
    for (const status of STATUS_UNIDADE) {
      expect(tiposPossiveis(estadoDe(status), 'UNITARIO'), status).toEqual(
        TIPOS_MOVIMENTO.filter((t) => esperado[status].includes(t)),
      )
    }
  })

  it('em quantidade não há separada nem extraviada', () => {
    expect(tiposPossiveis(estadoDe('DISPONIVEL'), 'QUANTIDADE')).toEqual([
      'SAIDA',
      'TRANSFERENCIA_LOCAL',
      'MUDANCA_CONDICAO',
      'RESTAURACAO',
      'ENVIO_HIGIENIZACAO',
      'ENVIO_MANUTENCAO',
      'AJUSTE_INVENTARIO',
      'BAIXA',
    ])
    expect(tiposPossiveis(estadoDe('EXTRAVIADA'), 'QUANTIDADE')).toEqual([])
  })

  it('leva a condição em conta: nova não restaura e a pior em quantidade não piora', () => {
    const disponivel = (c: Condicao): EstadoPeca => estadoDe('DISPONIVEL', c)
    expect(tiposPossiveis(disponivel('NOVA'), 'UNITARIO')).not.toContain('RESTAURACAO')
    expect(tiposPossiveis(disponivel('SEMINOVA'), 'UNITARIO')).not.toContain('RESTAURACAO')
    expect(tiposPossiveis(disponivel('USADA'), 'UNITARIO')).toContain('RESTAURACAO')
    expect(tiposPossiveis(disponivel('INSERVIVEL'), 'UNITARIO')).toContain('MUDANCA_CONDICAO')
    expect(tiposPossiveis(disponivel('INSERVIVEL'), 'QUANTIDADE')).not.toContain('MUDANCA_CONDICAO')
  })

  it('devolve exatamente os tipos que calcularTransicao aceita com algum parâmetro', () => {
    for (const status of STATUS_UNIDADE) {
      for (const condicao of CONDICOES) {
        for (const rastreio of RASTREIOS) {
          const estado = estadoDe(status, condicao)
          const possiveis = tiposPossiveis(estado, rastreio)
          for (const tipo of TIPOS_MOVIMENTO) {
            const algum = PARAMETROS.some((p) => calcularTransicao(tipo, estado, p, rastreio).ok)
            expect(possiveis.includes(tipo), `${tipo} ${status} ${condicao} ${rastreio}`).toBe(
              algum,
            )
          }
        }
      }
    }
  })
})

describe('condicoesParaMudanca e condicoesParaRestauracao', () => {
  it('mudança: a atual (só unitária) e as piores', () => {
    expect(condicoesParaMudanca('USADA', 'UNITARIO')).toEqual(['USADA', 'DESGASTADA', 'INSERVIVEL'])
    expect(condicoesParaMudanca('USADA', 'QUANTIDADE')).toEqual(['DESGASTADA', 'INSERVIVEL'])
    expect(condicoesParaMudanca('INSERVIVEL', 'QUANTIDADE')).toEqual([])
  })

  it('restauração: as melhores, sem NOVA', () => {
    expect(condicoesParaRestauracao('INSERVIVEL')).toEqual(['SEMINOVA', 'USADA', 'DESGASTADA'])
    expect(condicoesParaRestauracao('USADA')).toEqual(['SEMINOVA'])
    expect(condicoesParaRestauracao('SEMINOVA')).toEqual([])
    expect(condicoesParaRestauracao('NOVA')).toEqual([])
  })
})

describe('mensagemTransicaoInvalida', () => {
  it('diz o status e o que a peça aceita', () => {
    expect(mensagemTransicaoInvalida('SAIDA', estadoDe('EM_USO'), { codigo: 'B0000018' })).toBe(
      'B0000018 está Em uso: só pode retornar ou ser dada como extraviada.',
    )
    expect(mensagemTransicaoInvalida('SAIDA', estadoDe('BAIXADA'), { codigo: 'B0000018' })).toBe(
      'B0000018 está Baixada: não aceita mais movimentos.',
    )
    expect(mensagemTransicaoInvalida('SAIDA', estadoDe('EXTRAVIADA'))).toBe(
      'A peça está Extraviada: só pode ser baixada.',
    )
  })

  it('a mensagem de calcularTransicao é a mesma', () => {
    const r = calcularTransicao('SAIDA', estadoDe('EM_USO'), { destino: 'EM_USO' }, 'UNITARIO')
    expect(r).toEqual({
      ok: false,
      campo: 'status',
      faltando: false,
      mensagem: 'A peça está Em uso: só pode retornar ou ser dada como extraviada.',
    })
  })
})

/** Cópia independente do §2.3 do plano: de qual condição para quais, em cada movimento. */
const MUDANCA_ESPERADA: Record<Condicao, Condicao[]> = {
  NOVA: ['SEMINOVA', 'USADA', 'DESGASTADA', 'INSERVIVEL'],
  SEMINOVA: ['USADA', 'DESGASTADA', 'INSERVIVEL'],
  USADA: ['DESGASTADA', 'INSERVIVEL'],
  DESGASTADA: ['INSERVIVEL'],
  INSERVIVEL: [],
}

const RESTAURACAO_ESPERADA: Record<Condicao, Condicao[]> = {
  NOVA: [],
  SEMINOVA: [],
  USADA: ['SEMINOVA'],
  DESGASTADA: ['SEMINOVA', 'USADA'],
  INSERVIVEL: ['SEMINOVA', 'USADA', 'DESGASTADA'],
}

describe('tabela de transições de condição (§2.3) inteira', () => {
  const STATUS_COM_ORIGEM = STATUS_UNIDADE.filter((s) => s !== 'BAIXADA')
  const CONDICOES_PARA: (Condicao | undefined)[] = [undefined, ...CONDICOES]

  it('entrada aceita qualquer uma das cinco condições, nos dois rastreios', () => {
    for (const tipo of ['ENTRADA_COMPRA', 'ENTRADA_LEGADO'] as const) {
      for (const rastreio of RASTREIOS) {
        for (const condicao of CONDICOES) {
          const r = calcularTransicao(
            tipo,
            null,
            { condicaoPara: condicao, localParaId: L1 },
            rastreio,
          )
          expect(r.ok && r.para.condicao, `${tipo} ${rastreio} ${condicao}`).toBe(condicao)
        }
      }
    }
  })

  it('MUDANCA_CONDICAO: as piores sempre, a mesma só em peça unitária, em qualquer status válido', () => {
    for (const status of ['DISPONIVEL', 'HIGIENIZACAO', 'MANUTENCAO'] as const) {
      for (const de of CONDICOES) {
        for (const rastreio of RASTREIOS) {
          for (const para of CONDICOES) {
            const r = calcularTransicao(
              'MUDANCA_CONDICAO',
              estadoDe(status, de),
              { condicaoPara: para },
              rastreio,
            )
            const mantida = para === de
            const esperado =
              MUDANCA_ESPERADA[de].includes(para) || (mantida && rastreio === 'UNITARIO')
            expect(r.ok, `${status} ${de} para ${para} (${rastreio})`).toBe(esperado)
            if (r.ok) expect(r.para.condicao).toBe(para)
          }
        }
      }
    }
  })

  it('RESTAURACAO: só as melhores listadas, nunca NOVA', () => {
    for (const status of ['DISPONIVEL', 'MANUTENCAO'] as const) {
      for (const de of CONDICOES) {
        for (const rastreio of RASTREIOS) {
          for (const para of CONDICOES) {
            const r = calcularTransicao(
              'RESTAURACAO',
              estadoDe(status, de),
              { condicaoPara: para },
              rastreio,
            )
            expect(r.ok, `${status} ${de} para ${para} (${rastreio})`).toBe(
              RESTAURACAO_ESPERADA[de].includes(para),
            )
            if (r.ok) expect(r.para.condicao).toBe(para)
          }
        }
      }
    }
  })

  it('RETORNO a partir de EM_USO: NOVA vira SEMINOVA, as outras ficam iguais, seja qual for o parâmetro', () => {
    for (const de of CONDICOES) {
      for (const rastreio of RASTREIOS) {
        for (const destino of ['HIGIENIZACAO', 'DISPONIVEL'] as const) {
          for (const pedida of CONDICOES_PARA) {
            const r = calcularTransicao(
              'RETORNO',
              estadoDe('EM_USO', de),
              { destino, localParaId: L2, condicaoPara: pedida },
              rastreio,
            )
            expect(r.ok && r.para.condicao).toBe(de === 'NOVA' ? 'SEMINOVA' : de)
          }
        }
      }
    }
  })

  it('qualquer outro tipo não toca a condição, mesmo com condicaoPara na mão', () => {
    const tratados = ['MUDANCA_CONDICAO', 'RESTAURACAO', 'ENTRADA_COMPRA', 'ENTRADA_LEGADO']
    for (const tipo of TIPOS_MOVIMENTO) {
      if (tratados.includes(tipo)) continue
      for (const status of STATUS_COM_ORIGEM) {
        for (const de of CONDICOES) {
          for (const rastreio of RASTREIOS) {
            for (const pedida of CONDICOES_PARA) {
              for (const destino of [undefined, ...STATUS_UNIDADE]) {
                for (const motivoBaixa of [undefined, ...MOTIVOS_BAIXA]) {
                  const parametros: ParametrosMovimento = { localParaId: L2, condicaoPara: pedida }
                  if (destino !== undefined) parametros.destino = destino
                  if (motivoBaixa !== undefined) parametros.motivoBaixa = motivoBaixa
                  const r = calcularTransicao(tipo, estadoDe(status, de), parametros, rastreio)
                  if (!r.ok) continue
                  const retornoDeUso = tipo === 'RETORNO' && status === 'EM_USO' && de === 'NOVA'
                  expect(r.para.condicao, `${tipo} ${status} ${de}`).toBe(
                    retornoDeUso ? 'SEMINOVA' : de,
                  )
                }
              }
            }
          }
        }
      }
    }
  })

  it('a sobra de inventário em quantidade usa a condição informada', () => {
    for (const condicao of CONDICOES) {
      const r = calcularTransicao(
        'AJUSTE_INVENTARIO',
        null,
        { condicaoPara: condicao, localParaId: L1 },
        'QUANTIDADE',
      )
      expect(r.ok && r.para.condicao).toBe(condicao)
    }
  })
})

describe('destino esperado no ajuste de inventário e campo faltando', () => {
  it('falta só vale para peça em estoque e sobra só para extraviada ou sem origem', () => {
    expect(
      calcularTransicao(
        'AJUSTE_INVENTARIO',
        estadoDe('DISPONIVEL'),
        { destino: 'DISPONIVEL', localParaId: 'x' },
        'UNITARIO',
      ),
    ).toMatchObject({ ok: false, campo: 'destino', faltando: false })
    expect(
      calcularTransicao(
        'AJUSTE_INVENTARIO',
        estadoDe('EXTRAVIADA'),
        { destino: 'EXTRAVIADA' },
        'UNITARIO',
      ),
    ).toMatchObject({ ok: false, campo: 'destino' })
    expect(
      calcularTransicao(
        'AJUSTE_INVENTARIO',
        estadoDe('DISPONIVEL'),
        { destino: 'EXTRAVIADA' },
        'UNITARIO',
      ),
    ).toMatchObject({ ok: true })
  })

  it('parâmetro que não veio marca faltando; o que a peça não aceita não', () => {
    expect(calcularTransicao('SAIDA', estadoDe('DISPONIVEL'), {}, 'UNITARIO')).toMatchObject({
      ok: false,
      faltando: true,
    })
    expect(
      calcularTransicao('SAIDA', estadoDe('DISPONIVEL'), { destino: 'HIGIENIZACAO' }, 'UNITARIO'),
    ).toMatchObject({ ok: false, faltando: false })
  })
})
