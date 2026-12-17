import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@becas/ui'

/**
 * Pergunta antes de sair de uma página com alterações não salvas (troca de rota
 * ou fechamento da aba). Só a mudança de caminho bloqueia: mexer nos filtros da
 * URL não dispara a pergunta.
 */
export function BloqueioDeSaida({ ativo }: { ativo: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      ativo && currentLocation.pathname !== nextLocation.pathname,
  )
  const descartando = useRef(false)

  useEffect(() => {
    if (!ativo) return
    function avisar(evento: BeforeUnloadEvent) {
      evento.preventDefault()
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [ativo])

  return (
    <AlertDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(aberto) => {
        // Esc ou clique fora: continua editando. O "Descartar" já seguiu adiante.
        if (!aberto && !descartando.current) blocker.reset?.()
        descartando.current = false
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
          <AlertDialogDescription>
            O que você preencheu neste formulário ainda não foi salvo e será perdido.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Continuar editando</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              descartando.current = true
              blocker.proceed?.()
            }}
          >
            Descartar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
