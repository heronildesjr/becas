import { toast } from 'sonner'
import { mensagemDeErro } from '@/lib/http-error'
import { avisarComDesfazer } from '@/lib/toast-desfazer'

interface Opcoes {
  /** Grava a nova situação (PATCH `ativo`). */
  executar: (ativo: boolean) => Promise<unknown>
  ativo: boolean
  /** Ex.: "Grade". Gera "Grade ativada." e "Grade desativada.". */
  rotulo: string
  /** Concordância: `true` para substantivo feminino ("ativada"), `false` para masculino ("ativado"). */
  feminino: boolean
}

/**
 * Ativa ou desativa um registro do catálogo (sem exclusão física). A desativação
 * mostra "Desfazer" no toast. Erros do servidor (em uso em kits ativos, corrida)
 * aparecem no toast com a mensagem original.
 */
export async function alterarSituacao({
  executar,
  ativo,
  rotulo,
  feminino,
}: Opcoes): Promise<void> {
  try {
    await executar(ativo)
  } catch (e) {
    toast.error(mensagemDeErro(e, 'Não foi possível alterar a situação.'), { duration: 8000 })
    return
  }
  const sufixo = feminino ? 'a' : 'o'
  if (ativo) {
    toast.success(`${rotulo} ativad${sufixo}.`)
    return
  }
  avisarComDesfazer(`${rotulo} desativad${sufixo}.`, () => {
    void alterarSituacao({ executar, ativo: true, rotulo, feminino })
  })
}
