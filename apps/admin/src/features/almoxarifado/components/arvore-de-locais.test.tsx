import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Local } from '@becas/shared'
import { linhasVisiveis, montarArvore } from '../lib/arvore-locais'
import { ArvoreDeLocais } from './arvore-de-locais'

function local(id: string, nome: string, paiId: string | null, extra: Partial<Local> = {}): Local {
  return {
    id,
    paiId,
    nome,
    tipo: 'ARARA',
    ativo: true,
    ativoEfetivo: true,
    caminho: [nome],
    nivel: paiId === null ? 1 : 2,
    unidades: 0,
    pecas: 0,
    criadoEm: '2026-12-01T10:00:00.000Z',
    ...extra,
  }
}

const SALA = local('a', 'Sala do acervo', null, { tipo: 'SALA', unidades: 2 })
const ARARA = local('b', 'Arara A', 'a', { unidades: 12, pecas: 40 })
const FORA = local('c', 'Arara velha', 'a', { ativo: false, ativoEfetivo: false })
const SOB_INATIVO = local('d', 'Prateleira', 'c', { ativoEfetivo: false, nivel: 3 })

function html(selecionadoId: string | null, recolhidos: string[] = []) {
  const linhas = linhasVisiveis(montarArvore([SALA, ARARA, FORA, SOB_INATIVO]), new Set(recolhidos))
  return renderToStaticMarkup(
    <ArvoreDeLocais
      linhas={linhas}
      selecionadoId={selecionadoId}
      onSelecionar={() => undefined}
      onAlternar={() => undefined}
    />,
  )
}

describe('ArvoreDeLocais', () => {
  it('é uma árvore nomeada, com nível, posição e tamanho do conjunto em cada item', () => {
    const marcacao = html(null)
    expect(marcacao).toContain('role="tree"')
    expect(marcacao).toContain('aria-label="Locais"')
    expect(marcacao.match(/role="treeitem"/g)).toHaveLength(4)
    expect(marcacao).toContain('aria-level="1"')
    expect(marcacao).toContain('aria-level="2"')
    expect(marcacao).toContain('aria-level="3"')
    expect(marcacao).toContain('aria-setsize="2"')
    expect(marcacao).toContain('aria-posinset="2"')
  })

  it('só quem tem filhos leva aria-expanded, e o recolhido some com os filhos', () => {
    const aberta = html(null)
    expect(aberta.match(/aria-expanded="true"/g)).toHaveLength(2)
    expect(aberta.match(/aria-expanded/g)).toHaveLength(2)
    const fechada = html(null, ['a'])
    expect(fechada).toContain('aria-expanded="false"')
    expect(fechada.match(/role="treeitem"/g)).toHaveLength(1)
    expect(fechada).not.toContain('Arara A')
  })

  it('uma parada de tabulação só: o selecionado, ou o primeiro sem seleção', () => {
    expect(html('b').match(/tabindex="0"/g)).toHaveLength(1)
    expect(html('b')).toMatch(
      /aria-selected="true"[^>]*tabindex="0"|tabindex="0"[^>]*aria-selected="true"/,
    )
    expect(html(null).match(/tabindex="0"/g)).toHaveLength(1)
    expect(html(null)).toMatch(/data-no-id="a"[^>]*tabindex="0"/)
  })

  it('mostra o selo de inativo e o de inativo pelo local acima, em texto', () => {
    const marcacao = html(null)
    expect(marcacao).toContain('>Inativo<')
    expect(marcacao).toContain('>Inativo pelo local acima<')
  })

  it('mostra tipo e conteúdo do ramo sob o nome', () => {
    const marcacao = html(null)
    expect(marcacao).toContain('Sala · 14 unidades, 40 peças')
    expect(marcacao).toContain('Arara · 12 unidades, 40 peças')
  })

  it('não tem botão nenhum: as ações ficam no painel, fora da árvore', () => {
    expect(html('b')).not.toContain('<button')
  })
})
