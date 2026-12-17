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

interface Props {
  aberto: boolean
  titulo: string
  descricao: string
  onConfirmar: () => void
  onOpenChange: (aberto: boolean) => void
}

/** Confirmação de desativação (exclusão lógica). A tela mostra o "Desfazer" no toast. */
export function ConfirmarDesativacao({
  aberto,
  titulo,
  descricao,
  onConfirmar,
  onOpenChange,
}: Props) {
  return (
    <AlertDialog open={aberto} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirmar}>
            Desativar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
