import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Movimento } from '@becas/shared'
import { LinhaDoTempo } from './linha-do-tempo'

const ARARA = { id: '00000000-0000-4000-8000-0000000000a1', caminho: 'Sala do acervo > Arara A' }

function movimento(extra: Partial<Movimento> = {}): Movimento {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    operacaoId: '00000000-0000-4000-8000-000000000002',
    tipo: 'MUDANCA_CONDICAO',
    em: '2027-01-12T15:30:00.000Z',
    usuario: { id: '00000000-0000-4000-8000-000000000003', nome: 'Marina' },
    unidade: { id: '00000000-0000-4000-8000-000000000004', codigo: 'B0000018' },
    variante: { id: '00000000-0000-4000-8000-000000000005', rotulo: 'Beca M Preto' },
    qtd: 1,
    condicaoDe: 'USADA',
    condicaoPara: 'DESGASTADA',
    statusDe: 'DISPONIVEL',
    statusPara: 'DISPONIVEL',
    localDe: ARARA,
    localPara: ARARA,
    motivo: 'Barra descosturada',
    motivoBaixa: null,
    origemRef: null,
    lote: null,
    fotos: [],
    ...extra,
  }
}

function html(movimentos: Movimento[], podeVerLote = true) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <LinhaDoTempo
        movimentos={movimentos}
        podeVerLote={podeVerLote}
        onAbrirFoto={() => undefined}
        onRecarregar={() => undefined}
      />
    </MemoryRouter>,
  )
}

describe('LinhaDoTempo', () => {
  it('mostra o tipo, quem fez, só o que mudou e o motivo', () => {
    const marcacao = html([movimento()])
    expect(marcacao).toContain('Mudança de condição')
    expect(marcacao).toContain('Marina')
    expect(marcacao).toContain('Condição: ')
    expect(marcacao).toContain('Usada')
    expect(marcacao).toContain('Desgastada')
    expect(marcacao).toContain('Barra descosturada')
    expect(marcacao).not.toContain('Status: ')
    expect(marcacao).not.toContain('Local: ')
  })

  it('o fim da seta é anunciado em texto para leitor de tela', () => {
    expect(html([movimento()])).toContain('> para </span>')
  })

  it('movimento sem mudança visível não abre a lista de mudanças', () => {
    const marcacao = html([movimento({ condicaoPara: 'USADA' })])
    expect(marcacao).toContain('Condição mantida')
    expect(marcacao).not.toContain('Condição: ')
  })

  it('fotos: texto alternativo descritivo e botão que amplia, com a legenda', () => {
    const foto = { id: '00000000-0000-4000-8000-0000000000f1', url: '/api/arquivos/x/conteudo' }
    const marcacao = html([
      movimento({ fotos: [foto, { ...foto, id: '00000000-0000-4000-8000-0000000000f2' }] }),
    ])
    expect(marcacao).toContain('alt="Foto da mudança de condição de B0000018, 12/01/2027"')
    expect(marcacao).toContain(
      'aria-label="Ampliar foto 1 de 2: Mudança de condição, 12/01/2027, por Marina"',
    )
  })

  it('lote de origem vira link para quem lê entradas e some para o atendente', () => {
    const lote = { id: '00000000-0000-4000-8000-0000000000c1', numero: 4 }
    const m = movimento({ lote })
    expect(html([m], true)).toContain(
      'href="/almoxarifado/entradas/00000000-0000-4000-8000-0000000000c1"',
    )
    const semLote = html([m], false)
    expect(semLote).not.toContain('Lote 4')
    expect(semLote).not.toContain('href=')
  })

  it('motivo da baixa aparece junto do título', () => {
    expect(
      html([movimento({ tipo: 'BAIXA', motivoBaixa: 'DESGASTE', statusPara: 'BAIXADA' })]),
    ).toContain('por desgaste')
  })

  it('sem movimentos, avisa em texto', () => {
    expect(html([])).toContain('Nenhum movimento registrado ainda.')
  })
})
