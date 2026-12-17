import { toast } from 'sonner'

/** Toast de sucesso com a ação "Desfazer", para exclusão lógica (desativar). */
export function avisarComDesfazer(mensagem: string, onDesfazer: () => void): void {
  toast.success(mensagem, {
    action: { label: 'Desfazer', onClick: onDesfazer },
  })
}
