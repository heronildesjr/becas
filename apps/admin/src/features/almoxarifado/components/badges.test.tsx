import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CONDICOES, ROTULO_CONDICAO, ROTULO_STATUS, STATUS_UNIDADE } from '@becas/shared'
import { CondicaoBadge } from './condicao-badge'
import { StatusBadge } from './status-badge'

describe('CondicaoBadge', () => {
  it.each(CONDICOES)('mostra o texto da condição %s', (condicao) => {
    expect(renderToStaticMarkup(<CondicaoBadge condicao={condicao} />)).toContain(
      `>${ROTULO_CONDICAO[condicao]}<`,
    )
  })

  it('cada condição tem uma variante própria, exceto a usada, que é neutra', () => {
    const variantes = CONDICOES.map(
      (c) =>
        /data-variant="([a-z]+)"/.exec(renderToStaticMarkup(<CondicaoBadge condicao={c} />))?.[1],
    )
    expect(variantes).toEqual(['success', 'info', 'neutral', 'warning', 'destructive'])
  })
})

describe('StatusBadge', () => {
  it.each(STATUS_UNIDADE)('mostra o texto do status %s', (status) => {
    expect(renderToStaticMarkup(<StatusBadge status={status} />)).toContain(
      `>${ROTULO_STATUS[status]}<`,
    )
  })

  it('a baixada fica atenuada e as demais não', () => {
    expect(renderToStaticMarkup(<StatusBadge status="BAIXADA" />)).toContain(
      'text-muted-foreground',
    )
    expect(renderToStaticMarkup(<StatusBadge status="DISPONIVEL" />)).not.toContain(
      'text-muted-foreground',
    )
  })

  it('texto distinto para cada status (nunca só cor)', () => {
    const textos = new Set(STATUS_UNIDADE.map((s) => ROTULO_STATUS[s]))
    expect(textos.size).toBe(STATUS_UNIDADE.length)
  })
})
