import { useState } from 'react'
import { ROTULO_SITUACAO_ITEM, type Contagem, type ItemContagem } from '@becas/shared'
import { Link } from 'react-router'
import { Button, EmptyState, ErroCarga, ExportarCsvButton, Skeleton } from '@becas/ui'
import { CondicaoBadge, pluralizar } from '@/features/almoxarifado'
import { baixarRelatorioDaContagem, useItensContagem } from '../api/contagens.api'
import { motivoSemDivergencias } from '../lib/acoes-contagem'
import {
  DESCRICAO_DO_GRUPO,
  DESCRICAO_DO_GRUPO_APROVADA,
  gruposDoResumo,
  locaisDoItem,
  nomeDoItem,
  numerosDoItem,
  type GrupoDeDivergencia,
} from '../lib/divergencias-grupos'

const TAMANHO_DA_PAGINA = 20

/**
 * Uma linha do grupo: nome (o código leva à ficha da peça), condição, onde o sistema tinha e onde
 * foi contada, os números (só no grupo por quantidade: na peça com etiqueta são sempre 0 ou 1) e a
 * explicação. A situação já é o título do grupo (F3-INVENTARIO-12).
 */
export function ItemDivergente({ item }: { item: ItemContagem }) {
  const numeros = item.unidade ? null : numerosDoItem(item)
  return (
    <li className="space-y-1 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {item.unidade ? (
          <Link
            to={`/almoxarifado/unidades/${item.unidade.id}`}
            className="font-mono font-medium underline-offset-4 hover:underline"
          >
            {item.unidade.codigo}
          </Link>
        ) : (
          <span className="font-medium break-words">{nomeDoItem(item)}</span>
        )}
        <CondicaoBadge condicao={item.condicao} />
      </div>
      {item.unidade && <p className="text-xs text-muted-foreground">{item.variante.rotulo}</p>}
      <p className="text-xs break-words text-muted-foreground">{locaisDoItem(item)}</p>
      {numeros && <p className="text-xs tabular-nums">{numeros}</p>}
      {item.texto && <p className="text-xs text-pretty">{item.texto}</p>}
    </li>
  )
}

function Grupo({
  contagemId,
  grupo,
  aprovada,
}: {
  contagemId: string
  grupo: GrupoDeDivergencia
  aprovada: boolean
}) {
  const [pagina, setPagina] = useState(1)
  const itens = useItensContagem(contagemId, {
    situacao: grupo.situacao,
    page: pagina,
    pageSize: TAMANHO_DA_PAGINA,
  })
  const totalPaginas = itens.data?.meta.totalPages ?? 1
  const tituloId = `grupo-${grupo.situacao}`
  return (
    <section aria-labelledby={tituloId} className="space-y-2 rounded-lg border bg-card p-4">
      <div className="space-y-1">
        <h2 id={tituloId} className="text-sm font-semibold">
          {grupo.rotulo} <span className="text-muted-foreground tabular-nums">({grupo.total})</span>
        </h2>
        <p className="text-xs text-pretty text-muted-foreground">
          {(aprovada ? DESCRICAO_DO_GRUPO_APROVADA : DESCRICAO_DO_GRUPO)[grupo.situacao]}
        </p>
      </div>
      {itens.isLoading ? (
        <div role="status" aria-label={`Carregando ${grupo.rotulo}`} className="space-y-2">
          <Skeleton className="h-12 w-full" />
        </div>
      ) : itens.isError ? (
        <ErroCarga
          mensagem={`Não foi possível carregar o grupo ${grupo.rotulo}.`}
          onTentar={() => void itens.refetch()}
        />
      ) : (
        <ul className="divide-y">
          {(itens.data?.data ?? []).map((item) => (
            <ItemDivergente key={item.id} item={item} />
          ))}
        </ul>
      )}
      {totalPaginas > 1 && (
        <nav
          aria-label={`Páginas de ${grupo.rotulo}`}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagina <= 1}
            onClick={() => setPagina((p) => p - 1)}
          >
            Anterior
          </Button>
          <span>
            Página {pagina} de {totalPaginas}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima
          </Button>
        </nav>
      )}
    </section>
  )
}

/** Resumo em texto das situações, para o topo da aba (também lido por leitor de tela). */
export function ResumoDasSituacoes({
  grupos,
  confere,
}: {
  grupos: GrupoDeDivergencia[]
  confere: number
}) {
  // texto simples: selo com cara de filtro que não filtra confunde (F3-INVENTARIO-13)
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums"
      aria-label="Itens por situação"
    >
      {grupos.map((g) => (
        <li key={g.situacao}>
          {g.rotulo}: <span className="font-medium">{g.total}</span>
        </li>
      ))}
      <li className="text-muted-foreground">
        {ROTULO_SITUACAO_ITEM.OK}: {confere}
      </li>
    </ul>
  )
}

/**
 * Divergências da contagem em revisão (classificadas agora contra o estoque) ou aprovada (o que a
 * aprovação gravou), por grupo, com o CSV do servidor. Aberta ou cancelada: o texto diz por quê.
 */
export function Divergencias({ contagem }: { contagem: Contagem }) {
  const motivo = motivoSemDivergencias(contagem.status)
  if (motivo !== null) {
    return (
      <div className="rounded-lg border border-dashed">
        <EmptyState title="Sem divergências para mostrar." description={motivo} />
      </div>
    )
  }
  const grupos = gruposDoResumo(contagem.resumo)
  const confere = contagem.resumo?.OK ?? 0
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <p className="text-sm text-pretty text-muted-foreground">
            {contagem.status === 'APROVADA'
              ? 'Como ficou na aprovação. Movimentos posteriores não mudam este relatório.'
              : 'Comparado com o estoque de agora. Nada muda no estoque até a aprovação.'}
          </p>
          <ResumoDasSituacoes grupos={grupos} confere={confere} />
        </div>
        <ExportarCsvButton
          nomeArquivo={`contagem-${contagem.numero}-divergencias`}
          gerar={() => baixarRelatorioDaContagem(contagem.id)}
        />
      </div>
      {grupos.length === 0 ? (
        <div className="rounded-lg border border-dashed">
          <EmptyState
            title="Nenhuma divergência."
            description={`${pluralizar(confere, 'item confere', 'itens conferem')} com o sistema.`}
          />
        </div>
      ) : (
        grupos.map((grupo) => (
          <Grupo
            key={grupo.situacao}
            contagemId={contagem.id}
            grupo={grupo}
            aprovada={contagem.status === 'APROVADA'}
          />
        ))
      )}
    </div>
  )
}
