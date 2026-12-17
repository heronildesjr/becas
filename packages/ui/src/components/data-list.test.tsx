import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Paginado } from '@becas/shared'
import type { ListControls } from '../hooks/use-list-query'
import { valorAposMudancaDeInitial } from '../lib/busca'
import { DataList, type Column } from './data-list'

type Linha = { id: string; nome: string }

const colunas: Column<Linha>[] = [
  { key: 'nome', header: 'Nome', sortable: true, render: (r) => r.nome },
]

function controles(sobrescrever: Partial<ListControls> = {}): ListControls {
  return {
    query: { page: 1, pageSize: 20, q: '', order: 'asc' },
    filters: {},
    setSearch: vi.fn(),
    toggleSort: vi.fn(),
    setPage: vi.fn(),
    setPageSize: vi.fn(),
    setFilter: vi.fn(),
    filtrado: false,
    limparFiltros: vi.fn(),
    ...sobrescrever,
  }
}

function resultado(linhas: Linha[], total = linhas.length): Paginado<Linha> {
  return {
    data: linhas,
    meta: { page: 1, pageSize: 20, total, totalPages: Math.max(1, Math.ceil(total / 20)) },
  }
}

function renderizar(props: {
  controls?: ListControls
  result?: Paginado<Linha>
  isLoading?: boolean
  isError?: boolean
  emptyAction?: React.ReactNode
  isFetching?: boolean
}) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <DataList<Linha>
        controls={props.controls ?? controles()}
        columns={colunas}
        result={props.result}
        isLoading={props.isLoading ?? false}
        isError={props.isError}
        getRowId={(r) => r.id}
        emptyAction={props.emptyAction}
        isFetching={props.isFetching}
      />
    </QueryClientProvider>,
  )
}

describe('DataList', () => {
  it('mostra skeleton no carregamento', () => {
    const html = renderizar({ isLoading: true })
    expect(html).toContain('data-slot="skeleton"')
    expect(html).not.toContain('Nenhum registro encontrado.')
  })

  it('mostra o vazio com a ação no primeiro uso', () => {
    const html = renderizar({ result: resultado([]), emptyAction: <button>Novo usuário</button> })
    expect(html).toContain('Nenhum registro encontrado.')
    expect(html).toContain('Novo usuário')
    expect(html).not.toContain('Limpar busca e filtros')
  })

  it('mostra Limpar busca e filtros quando o vazio vem de um filtro', () => {
    const html = renderizar({
      controls: controles({ filtrado: true }),
      result: resultado([]),
      emptyAction: <button>Novo usuário</button>,
    })
    expect(html).toContain('Limpar busca e filtros')
    expect(html).not.toContain('Novo usuário')
  })

  it('mostra o erro de carga com Tentar de novo', () => {
    const html = renderizar({ isError: true })
    expect(html).toContain('role="alert"')
    expect(html).toContain('Tentar de novo')
  })

  it('mostra as linhas e a paginação', () => {
    const html = renderizar({
      result: resultado(
        [
          { id: '1', nome: 'Maria' },
          { id: '2', nome: 'João' },
        ],
        41,
      ),
    })
    expect(html).toContain('Maria')
    expect(html).toContain('João')
    expect(html).toContain('41 resultados')
    expect(html).toContain('Página 1 de 3')
    expect(html).toMatch(
      /aria-label="Página anterior"[^>]*disabled|disabled[^>]*aria-label="Página anterior"/,
    )
  })
})

describe('contagem e paginação', () => {
  it('com uma página só mostra a contagem e não mostra a paginação', () => {
    const html = renderizar({ result: resultado([{ id: '1', nome: 'Maria' }]) })
    expect(html).toContain('1 resultado')
    expect(html).not.toContain('Página 1 de')
    expect(html).not.toContain('Página anterior')
    expect(html).not.toContain('Próxima página')
  })

  it('com várias páginas mostra o texto e as setas', () => {
    const html = renderizar({ result: resultado([{ id: '1', nome: 'Maria' }], 41) })
    expect(html).toContain('Página 1 de 3')
    expect(html).toContain('Página anterior')
    expect(html).toContain('Próxima página')
  })

  it('anuncia a contagem com aria-live', () => {
    const html = renderizar({ result: resultado([{ id: '1', nome: 'Maria' }], 41) })
    expect(html).toMatch(
      /<span aria-live="polite">41\s?resultados?<\/span>|aria-live="polite"[^>]*>41/,
    )
  })
})

describe('cabeçalho ordenável', () => {
  it('expõe aria-sort e esconde o ícone dos leitores de tela', () => {
    const inativo = renderizar({ result: resultado([{ id: '1', nome: 'Maria' }]) })
    expect(inativo).toContain('aria-sort="none"')
    expect(inativo).toContain('aria-hidden="true"')
    expect(inativo).toContain('min-h-6')
    expect(inativo).toContain('focus-visible:ring-3')
    const asc = renderizar({
      controls: controles({ query: { page: 1, pageSize: 20, q: '', sort: 'nome', order: 'asc' } }),
      result: resultado([{ id: '1', nome: 'Maria' }]),
    })
    expect(asc).toContain('aria-sort="ascending"')
    const desc = renderizar({
      controls: controles({ query: { page: 1, pageSize: 20, q: '', sort: 'nome', order: 'desc' } }),
      result: resultado([{ id: '1', nome: 'Maria' }]),
    })
    expect(desc).toContain('aria-sort="descending"')
  })
})

describe('valor do campo de busca', () => {
  it('segue um initial vindo de fora', () => {
    expect(valorAposMudancaDeInitial('maria', 'joao', 'maria')).toBe('joao')
    expect(valorAposMudancaDeInitial('maria', '', 'maria')).toBe('')
  })

  it('mantém o que foi digitado quando o initial é o valor que o campo emitiu', () => {
    expect(valorAposMudancaDeInitial('mariana', 'maria', 'maria')).toBe('mariana')
  })
})

describe('DataList: recarga visível', () => {
  const dados = resultado([{ id: '1', nome: 'Maria' }])

  it('com dados na tela e recarga em andamento, marca aria-busy e esmaece, sem esqueleto', () => {
    const html = renderizar({ result: dados, isFetching: true })
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('opacity-60')
    expect(html).toContain('Maria')
    expect(html).not.toContain('animate-pulse')
  })

  it('sem recarga, não marca nada', () => {
    const html = renderizar({ result: dados, isFetching: false })
    expect(html).not.toContain('aria-busy')
    expect(html).not.toContain('opacity-60')
  })

  it('o isFetching é opcional', () => {
    const html = renderizar({ result: dados })
    expect(html).not.toContain('aria-busy')
  })

  it('no primeiro carregamento vale o esqueleto, não a recarga', () => {
    const html = renderizar({ isLoading: true, isFetching: true })
    expect(html).toContain('animate-pulse')
    expect(html).not.toContain('aria-busy')
  })
})
