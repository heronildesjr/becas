import { Eye, Pencil, Power, Trash2 } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ORDEM_ACOES, RowActions, ordenarAcoes, type RowAction } from './row-actions'
import { TooltipProvider } from './ui/tooltip'

const nada = () => undefined

const acoes: RowAction[] = [
  { tipo: 'excluir', label: 'Excluir', icon: Trash2, onClick: nada, destructive: true },
  { tipo: 'alternar', label: 'Desativar', icon: Power, onClick: nada },
  { tipo: 'editar', label: 'Editar', icon: Pencil, onClick: nada },
  { tipo: 'visualizar', label: 'Visualizar', icon: Eye, onClick: nada },
  { tipo: 'duplicar', label: 'Duplicar', icon: Eye, onClick: nada, hidden: true },
]

function renderizar(lista: RowAction[]) {
  return renderToStaticMarkup(
    <TooltipProvider>
      <RowActions actions={lista} />
    </TooltipProvider>,
  )
}

describe('RowActions', () => {
  it('põe aria-label em todo botão', () => {
    const html = renderizar(acoes)
    const botoes = html.match(/<button\b[^>]*>/g) ?? []
    expect(botoes).toHaveLength(4)
    for (const botao of botoes) expect(botao).toMatch(/aria-label="[^"]+"/)
  })

  it('não mostra a ação oculta', () => {
    expect(renderizar(acoes)).not.toContain('aria-label="Duplicar"')
  })

  it('mantém a ordem fixa, com a destrutiva no fim', () => {
    const html = renderizar(acoes)
    const rotulos = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1])
    expect(rotulos).toEqual(['Visualizar', 'Editar', 'Desativar', 'Excluir'])
  })

  it('ordena por tipo e preserva a ordem de entrada entre extras', () => {
    const extras: RowAction[] = [
      { tipo: 'extra', label: 'B', icon: Eye, onClick: nada },
      { tipo: 'excluir', label: 'Excluir', icon: Trash2, onClick: nada },
      { tipo: 'extra', label: 'A', icon: Eye, onClick: nada },
    ]
    expect(ordenarAcoes(extras).map((a) => a.label)).toEqual(['B', 'A', 'Excluir'])
    expect(ORDEM_ACOES[ORDEM_ACOES.length - 1]).toBe('excluir')
  })

  it('não renderiza nada sem ações visíveis', () => {
    expect(renderizar([{ ...acoes[0]!, hidden: true }])).toBe('')
  })
})
