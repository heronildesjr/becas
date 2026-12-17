import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, RotateCw } from 'lucide-react'
import { cn } from '../lib/utils'
import { Button } from './ui/button'

/**
 * Falha ao carregar dados: mensagem com "Tentar de novo" em vez de só texto
 * vermelho. Sem `onTentar`, refaz as consultas ativas que falharam, então
 * serve em qualquer tela sem repassar o `refetch`.
 */
export function ErroCarga({
  mensagem = 'Não foi possível carregar os dados.',
  onTentar,
  className,
}: {
  mensagem?: string
  onTentar?: () => void
  className?: string
}) {
  const qc = useQueryClient()
  const carregando = useIsFetching() > 0

  function tentar() {
    if (onTentar) return onTentar()
    void qc.refetchQueries({
      type: 'active',
      predicate: (q) => q.state.status === 'error',
    })
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/12 p-6 text-center text-sm',
        className,
      )}
    >
      <p className="flex items-center gap-2 text-destructive">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        {mensagem}
      </p>
      <p className="text-muted-foreground">
        Confira a conexão e tente de novo. Se persistir, recarregue a página.
      </p>
      <Button variant="outline" size="sm" onClick={tentar} disabled={carregando}>
        <RotateCw className={cn(carregando && 'animate-spin')} />
        Tentar de novo
      </Button>
    </div>
  )
}

/**
 * Falha ao abrir um detalhe: 404 é "não encontrado" (sem nova tentativa); rede
 * ou erro do servidor vira ErroCarga, em vez de fingir que não existe. O app
 * decide `naoEncontrado` com o seu cliente HTTP.
 */
export function ErroDetalhe({
  naoEncontrado,
  mensagemNaoEncontrado = 'Registro não encontrado.',
  mensagem,
  onTentar,
}: {
  naoEncontrado: boolean
  mensagemNaoEncontrado?: string
  mensagem?: string
  onTentar?: () => void
}) {
  if (naoEncontrado) {
    return <p className="text-muted-foreground">{mensagemNaoEncontrado}</p>
  }
  return <ErroCarga mensagem={mensagem} onTentar={onTentar} />
}
