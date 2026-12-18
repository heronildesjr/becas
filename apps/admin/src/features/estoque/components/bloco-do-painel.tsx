import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { ROTULO_BLOCO_PAINEL, hojeNoFuso, type BlocoPainel } from '@becas/shared'
import {
  DetailSection,
  ErroCarga,
  ExportarCsvButton,
  FilterSelect,
  Label,
  Skeleton,
  cn,
  nomeComData,
} from '@becas/ui'
import { opcoesDeMeses, textoDoPeriodo } from '../lib/apresentacao-painel'

interface DadosComContexto {
  periodo: { de: string; ate: string } | null
  amostra: { pecas: number; descricao: string }
}

interface BlocoDoPainelProps<T extends DadosComContexto> {
  bloco: BlocoPainel
  consulta: UseQueryResult<T>
  csv: (dados: T) => string
  /** O bloco não tem o que mostrar: troca o corpo por `textoVazio` (o CSV continua). */
  vazio: (dados: T) => boolean
  textoVazio: string
  /** Seletor de período nos blocos que aceitam meses. */
  meses?: { valor: number; onChange: (meses: number) => void }
  children: (dados: T) => ReactNode
}

/**
 * Moldura de um bloco do painel: título, período e amostra escritos, seletor de meses, CSV e os
 * estados de carregando, erro e vazio.
 */
export function BlocoDoPainel<T extends DadosComContexto>({
  bloco,
  consulta,
  csv,
  vazio,
  textoVazio,
  meses,
  children,
}: BlocoDoPainelProps<T>) {
  const dados = consulta.data
  const idMeses = `meses-${bloco}`
  const atualizando = consulta.isFetching && consulta.isPlaceholderData

  return (
    <DetailSection
      title={ROTULO_BLOCO_PAINEL[bloco]}
      description={
        dados ? `${textoDoPeriodo(dados.periodo)}. ${dados.amostra.descricao}.` : undefined
      }
      actions={
        <>
          {meses && (
            <div className="flex items-center gap-2">
              <Label htmlFor={idMeses} className="sr-only">
                Período de {ROTULO_BLOCO_PAINEL[bloco].toLowerCase()}
              </Label>
              <FilterSelect
                id={idMeses}
                value={String(meses.valor)}
                onChange={(valor) => meses.onChange(Number(valor))}
                options={opcoesDeMeses(meses.valor)}
              />
            </div>
          )}
          {dados && (
            <ExportarCsvButton
              nomeArquivo={nomeComData(ROTULO_BLOCO_PAINEL[bloco], hojeNoFuso())}
              gerar={() => csv(dados)}
              disabled={atualizando}
            />
          )}
        </>
      }
    >
      {consulta.isError ? (
        <ErroCarga
          mensagem={`Não foi possível carregar ${ROTULO_BLOCO_PAINEL[bloco].toLowerCase()}.`}
          onTentar={() => void consulta.refetch()}
        />
      ) : !dados ? (
        <div className="space-y-2" aria-busy>
          <span className="sr-only">Carregando…</span>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ) : (
        <div
          aria-busy={atualizando || undefined}
          className={cn('space-y-4 transition-opacity', atualizando && 'opacity-60')}
        >
          {vazio(dados) ? (
            <p className="text-sm text-muted-foreground">{textoVazio}</p>
          ) : (
            children(dados)
          )}
        </div>
      )}
    </DetailSection>
  )
}
