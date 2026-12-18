import { describe, expect, it } from 'vitest'
import { criarLoteSchema } from '@becas/shared'
import { ErroApi } from '@/lib/http-error'
import {
  aceitaCodigos,
  aplicarTipo,
  contagemDeCodigos,
  duplicarItem,
  entradaFormSchema,
  entradaVazia,
  erroDeEntradaParaForm,
  itemVazio,
  paraCriarLote,
  passoDoErro,
  primeiroPassoComErro,
  resumirEntrada,
  resumirErrosDosItens,
  separarCodigos,
  type EntradaForm,
  type ItemEntradaForm,
} from './entrada-passos'

const VARIANTE = '00000000-0000-4000-8000-000000000001'
const LOCAL = '00000000-0000-4000-8000-000000000002'
const FORNECEDOR = '00000000-0000-4000-8000-000000000003'

function item(extra: Partial<ItemEntradaForm> = {}): ItemEntradaForm {
  return {
    varianteId: VARIANTE,
    varianteRotulo: 'Beca tradicional · M · Preto',
    rastreio: 'UNITARIO',
    condicao: 'NOVA',
    localId: LOCAL,
    qtd: 2,
    custoUnit: 18000,
    usaCodigos: false,
    codigosTexto: '',
    ...extra,
  }
}

function form(extra: Partial<EntradaForm> = {}): EntradaForm {
  return { ...entradaVazia(new Date('2026-12-10T12:00:00Z')), itens: [item()], ...extra }
}

function erros(f: EntradaForm): { path: string; message: string }[] {
  const resultado = entradaFormSchema.safeParse(f)
  if (resultado.success) return []
  return resultado.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
}

describe('entradaVazia e itemVazio', () => {
  it('começa em compra, com a data de hoje no fuso e um item com condição Nova', () => {
    const vazia = entradaVazia(new Date('2026-12-10T12:00:00Z'))
    expect(vazia.tipo).toBe('COMPRA')
    expect(vazia.data).toBe('2026-12-10')
    expect(vazia.itens).toHaveLength(1)
    expect(vazia.itens[0]?.condicao).toBe('NOVA')
  })

  it('em acervo legado o item novo não tem condição (sem padrão)', () => {
    expect(itemVazio('LEGADO').condicao).toBe('')
  })
})

describe('validação do formulário', () => {
  it('um lote completo passa e vira um corpo que o schema da API aceita', () => {
    const f = form({ tipo: 'COMPRA', fornecedorId: FORNECEDOR, data: '2026-12-01' })
    expect(erros(f)).toEqual([])
    const corpo = paraCriarLote(f)
    expect(criarLoteSchema.safeParse(corpo).success).toBe(true)
    expect(corpo.itens[0]?.rastreioEsperado).toBe('UNITARIO')
    expect(corpo.itens[0]?.corrigeBaixaId).toBeNull()
    expect(corpo.fornecedorId).toBe(FORNECEDOR)
  })

  it('item sem variante, local e quantidade acusa cada campo', () => {
    const f = form({
      itens: [item({ varianteId: '', rastreio: '', localId: '', qtd: Number.NaN })],
    })
    const caminhos = erros(f).map((e) => e.path)
    expect(caminhos).toContain('itens.0.varianteId')
    expect(caminhos).toContain('itens.0.localId')
    expect(caminhos).toContain('itens.0.qtd')
  })

  it('em acervo legado a condição é obrigatória', () => {
    const f = form({ tipo: 'LEGADO', itens: [item({ condicao: '' })] })
    expect(erros(f)).toContainEqual({ path: 'itens.0.condicao', message: 'Informe a condição' })
  })

  it('o limite de quantidade depende do controle: 500 por unidade, 5000 por quantidade', () => {
    expect(erros(form({ itens: [item({ qtd: 501 })] })).map((e) => e.message)).toContain(
      'A quantidade máxima por item é 500',
    )
    expect(erros(form({ itens: [item({ rastreio: 'QUANTIDADE', qtd: 5000 })] }))).toEqual([])
    expect(
      erros(form({ itens: [item({ rastreio: 'QUANTIDADE', qtd: 5001 })] })).map((e) => e.message),
    ).toContain('A quantidade máxima por item é 5000')
  })

  it('valor de custo que não é número acusa o campo', () => {
    const f = form({ itens: [item({ custoUnit: Number.NaN })] })
    expect(erros(f).map((e) => e.path)).toContain('itens.0.custoUnit')
  })

  it('acima de 2000 unidades no lote o erro vai para a lista de itens', () => {
    const f = form({
      itens: [
        item({ qtd: 500 }),
        item({ qtd: 500 }),
        item({ qtd: 500 }),
        item({ qtd: 500 }),
        item({ qtd: 1 }),
      ],
    })
    const doLote = erros(f).find((e) => e.path === 'itens')
    expect(doLote?.message).toContain('2000 unidades')
  })

  it('acervo legado não tem fornecedor', () => {
    const f = form({
      tipo: 'LEGADO',
      fornecedorId: FORNECEDOR,
      itens: [item({ condicao: 'USADA' })],
    })
    expect(erros(f).map((e) => e.path)).toContain('fornecedorId')
  })

  it('data futura é recusada', () => {
    expect(erros(form({ data: '2999-01-01' })).map((e) => e.path)).toContain('data')
  })
})

describe('códigos que já estão nas etiquetas', () => {
  const legado = (extra: Partial<ItemEntradaForm>) =>
    form({
      tipo: 'LEGADO',
      itens: [item({ condicao: 'USADA', usaCodigos: true, qtd: 3, ...extra })],
    })

  it('separa por linha, vírgula ou ponto e vírgula, em maiúsculas e sem vazios', () => {
    expect(separarCodigos('ac-001\n\nAC-002 ; ac-003,')).toEqual(['AC-001', 'AC-002', 'AC-003'])
  })

  it('exige um código por peça e mostra a contagem na mensagem', () => {
    const e = erros(legado({ codigosTexto: 'AC-001\nAC-002' }))
    expect(e).toEqual([
      { path: 'itens.0.codigosTexto', message: 'Informe um código para cada peça (2 de 3)' },
    ])
  })

  it('recusa código no formato reservado, repetido ou malformado', () => {
    expect(erros(legado({ codigosTexto: 'AC-001\nAC-002\nB0000018' }))[0]?.message).toContain(
      'Formato reservado',
    )
    expect(erros(legado({ codigosTexto: 'AC-001\nAC-001\nAC-002' }))[0]?.message).toContain(
      'repetido',
    )
    expect(erros(legado({ codigosTexto: 'AC-001\nAC 002\nAC-003' }))[0]?.message).toContain(
      'Código AC 002',
    )
  })

  it('código repetido entre itens do mesmo lote é recusado no segundo', () => {
    const f = form({
      tipo: 'LEGADO',
      itens: [
        item({ condicao: 'USADA', usaCodigos: true, qtd: 1, codigosTexto: 'AC-001' }),
        item({ condicao: 'USADA', usaCodigos: true, qtd: 1, codigosTexto: 'AC-001' }),
      ],
    })
    expect(erros(f).map((e) => e.path)).toEqual(['itens.1.codigosTexto'])
  })

  it('com a opção desligada o texto é ignorado e o corpo leva codigos nulo', () => {
    const f = legado({ usaCodigos: false, codigosTexto: 'qualquer coisa' })
    expect(erros(f)).toEqual([])
    expect(paraCriarLote(f).itens[0]?.codigos).toBeNull()
  })

  it('com a opção ligada o corpo leva os códigos normalizados', () => {
    const f = legado({ codigosTexto: 'ac-001\nac-002\nac-003' })
    expect(erros(f)).toEqual([])
    const corpo = paraCriarLote(f)
    expect(corpo.itens[0]?.codigos).toEqual(['AC-001', 'AC-002', 'AC-003'])
    expect(criarLoteSchema.safeParse(corpo).success).toBe(true)
  })

  it('só legado de peça por unidade aceita códigos', () => {
    expect(aceitaCodigos('LEGADO', 'UNITARIO')).toBe(true)
    expect(aceitaCodigos('LEGADO', 'QUANTIDADE')).toBe(false)
    expect(aceitaCodigos('COMPRA', 'UNITARIO')).toBe(false)
  })

  it('conta os informados contra a quantidade', () => {
    expect(contagemDeCodigos({ codigosTexto: 'A-1\nA-2', qtd: 5 })).toEqual({
      informados: 2,
      esperados: 5,
    })
  })
})

describe('aplicarTipo', () => {
  it('para compra limpa os códigos e preenche a condição vazia com Nova', () => {
    const legado = form({
      tipo: 'LEGADO',
      itens: [
        item({ condicao: '', usaCodigos: true, codigosTexto: 'AC-001' }),
        item({ condicao: 'USADA' }),
      ],
    })
    const compra = aplicarTipo(legado, 'COMPRA')
    expect(compra.tipo).toBe('COMPRA')
    expect(compra.itens.map((i) => i.condicao)).toEqual(['NOVA', 'USADA'])
    expect(compra.itens[0]).toMatchObject({ usaCodigos: false, codigosTexto: '' })
  })

  it('para legado limpa o fornecedor e as condições, que voltam a ser escolhidas', () => {
    const compra = form({ fornecedorId: FORNECEDOR, fornecedorRotulo: 'Casa Beca' })
    const legado = aplicarTipo(compra, 'LEGADO')
    expect(legado).toMatchObject({ tipo: 'LEGADO', fornecedorId: '', fornecedorRotulo: '' })
    expect(legado.itens.every((i) => i.condicao === '')).toBe(true)
  })

  it('com o formulário já no tipo novo (ordem real do rádio), limpa a condição herdada da compra', () => {
    const jaLegado = form({
      tipo: 'LEGADO',
      fornecedorId: FORNECEDOR,
      fornecedorRotulo: 'Casa Beca',
    })
    const legado = aplicarTipo(jaLegado, 'LEGADO', 'COMPRA')
    expect(legado.itens[0]?.condicao).toBe('')
    expect(legado).toMatchObject({ fornecedorId: '', fornecedorRotulo: '' })
  })

  it('o mesmo tipo devolve o formulário como estava', () => {
    const f = form()
    expect(aplicarTipo(f, 'COMPRA')).toBe(f)
  })
})

describe('resumirEntrada', () => {
  it('separa unidades de peças em saldo e soma o custo dos itens com custo', () => {
    const resumo = resumirEntrada([
      item({ qtd: 6, custoUnit: 18000 }),
      item({ rastreio: 'QUANTIDADE', qtd: 40, custoUnit: 250 }),
      item({ rastreio: 'QUANTIDADE', qtd: 10, custoUnit: null }),
    ])
    expect(resumo).toEqual({
      itens: 3,
      unidades: 6,
      pecasEmSaldo: 50,
      custoTotal: 6 * 18000 + 40 * 250,
      itensSemCusto: 1,
    })
  })

  it('sem custo nenhum o total é nulo, e quantidade inválida conta zero', () => {
    const resumo = resumirEntrada([item({ qtd: Number.NaN, custoUnit: null })])
    expect(resumo).toMatchObject({ unidades: 0, custoTotal: null, itensSemCusto: 1 })
  })
})

describe('duplicarItem', () => {
  it('mantém variante, condição, local e custo, e deixa os códigos de fora', () => {
    const copia = duplicarItem(item({ usaCodigos: true, codigosTexto: 'AC-001' }))
    expect(copia).toMatchObject({
      varianteId: VARIANTE,
      varianteRotulo: 'Beca tradicional · M · Preto',
      rastreio: 'UNITARIO',
      localId: LOCAL,
      custoUnit: 18000,
      usaCodigos: false,
      codigosTexto: '',
    })
  })
})

describe('em que passo cai cada erro do servidor', () => {
  it('lote no passo 1 e peças no passo 2', () => {
    expect(passoDoErro('data')).toBe(0)
    expect(passoDoErro('fornecedorId')).toBe(0)
    expect(passoDoErro('obs')).toBe(0)
    expect(passoDoErro('itens')).toBe(1)
    expect(passoDoErro('itens.2.varianteId')).toBe(1)
    expect(passoDoErro('itens.0.codigos.3')).toBe(1)
    expect(passoDoErro('arquivo')).toBeNull()
  })

  it('o primeiro passo com erro é o menor; sem caminho conhecido, nenhum', () => {
    expect(
      primeiroPassoComErro([
        { path: 'itens.1.qtd', message: 'x' },
        { path: 'fornecedorId', message: 'y' },
      ]),
    ).toBe(0)
    expect(primeiroPassoComErro([{ path: 'itens.1.qtd', message: 'x' }])).toBe(1)
    expect(primeiroPassoComErro([])).toBeNull()
    expect(primeiroPassoComErro([{ path: 'arquivo', message: 'x' }])).toBeNull()
  })
})

describe('erroDeEntradaParaForm', () => {
  it('leva os códigos ao campo de texto do item e a baixa corrigida à variante', () => {
    const erro = new ErroApi(409, 'Conflito', 'CONFLITO', [
      { path: 'itens.1.codigos.0', message: 'AC-001 já existe' },
      { path: 'itens.1.codigos.2', message: 'AC-001 já existe' },
      { path: 'itens.0.corrigeBaixaId', message: 'Baixa já corrigida' },
      { path: 'itens.0.varianteId', message: 'O controle da peça mudou' },
    ])
    const convertido = erroDeEntradaParaForm(erro)
    expect(convertido).toBeInstanceOf(ErroApi)
    expect((convertido as ErroApi).details).toEqual([
      { path: 'itens.1.codigosTexto', message: 'AC-001 já existe' },
      { path: 'itens.0.varianteId', message: 'Baixa já corrigida' },
      { path: 'itens.0.varianteId', message: 'O controle da peça mudou' },
    ])
  })

  it('o que não é erro da API passa como veio', () => {
    const outro = new Error('x')
    expect(erroDeEntradaParaForm(outro)).toBe(outro)
  })
})

describe('resumirErrosDosItens', () => {
  it('lista só as peças com erro, com os campos em português', () => {
    expect(
      resumirErrosDosItens([undefined, { condicao: {}, localId: {} }, null, { qtd: {} }]),
    ).toEqual(['Peça 2: condição, local', 'Peça 4: quantidade'])
  })

  it('sem erros devolve lista vazia', () => {
    expect(resumirErrosDosItens(undefined)).toEqual([])
    expect(resumirErrosDosItens([undefined])).toEqual([])
  })
})
