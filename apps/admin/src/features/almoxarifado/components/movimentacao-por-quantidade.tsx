import { useForm, useWatch } from 'react-hook-form'
import { ComboboxField, EmptyState, ErroCarga, Skeleton } from '@becas/ui'
import { useAuth } from '@/features/auth'
import { buscarVariantesDeSaldo, useSaldo } from '../api/saldos.api'
import { useAcoesDeMovimento } from '../lib/use-acoes-de-movimento'
import { baldesDoDetalhe } from '../lib/saldos'
import { pluralizar } from '../lib/rotulos'
import { BaldesDaVariante } from './baldes-da-variante'

/**
 * Movimentação de peças por quantidade: escolhe a variante e opera por grupo de peças (condição e
 * lugar), com a quantidade e o máximo à vista no diálogo.
 */
export function MovimentacaoPorQuantidade() {
  const { usuario } = useAuth()
  const { control } = useForm<{ varianteId: string }>({ defaultValues: { varianteId: '' } })
  const varianteId = useWatch({ control, name: 'varianteId' })
  const saldo = useSaldo(varianteId === '' ? undefined : varianteId)
  const { abrirAlvo, dialogos } = useAcoesDeMovimento()

  const baldes = saldo.data ? baldesDoDetalhe(saldo.data) : null
  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-lg border bg-card p-4 shadow-card">
        <h2 className="text-sm font-semibold">1. Variante</h2>
        <div className="max-w-md">
          <ComboboxField
            control={control}
            name="varianteId"
            label="Peça por quantidade"
            placeholder="Busque por modelo, tamanho ou cor"
            textoVazio="Nenhuma peça por quantidade encontrada."
            onSearch={async (texto) => {
              const saldos = await buscarVariantesDeSaldo(texto)
              return saldos.map((s) => ({
                value: s.variante.id,
                label: s.variante.rotulo,
                descricao: `${s.variante.tipoPeca.nome} · ${pluralizar(s.emEstoque, 'peça', 'peças')} em estoque`,
              }))
            }}
          />
        </div>
      </section>
      <section
        aria-labelledby="mov-qtd-baldes"
        className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
      >
        <h2 id="mov-qtd-baldes" className="text-sm font-semibold">
          2. Peças e operação
        </h2>
        {varianteId === '' ? (
          <EmptyState
            title="Escolha uma variante."
            description="Depois use Movimentar na linha do grupo de peças que vai mudar de lugar ou de estado."
          />
        ) : saldo.isLoading ? (
          <div role="status" aria-label="Carregando o saldo" className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : saldo.isError || baldes === null ? (
          <ErroCarga
            mensagem="Não foi possível carregar o saldo."
            onTentar={() => void saldo.refetch()}
          />
        ) : (
          <BaldesDaVariante
            dentro={baldes.dentro}
            fora={baldes.fora}
            papel={usuario?.papel}
            abrirAlvo={abrirAlvo}
          />
        )}
      </section>
      {dialogos}
    </div>
  )
}
