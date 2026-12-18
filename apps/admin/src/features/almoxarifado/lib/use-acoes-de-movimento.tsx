import { useCallback, useState, type ReactNode } from 'react'
import type { UnidadeResumo } from '@becas/shared'
import { MovimentoDialog, type AlvoDoDialogo } from '../components/movimento-dialog'
import { alvoDaUnidade } from './acoes-unidade'
import type { TipoDeAcao } from './formulario-movimento'

/**
 * Estado dos diálogos de movimento de uma tela. `abrir(tipo, unidade)` mostra o diálogo certo;
 * `dialogos` vai na árvore da tela, fora de qualquer `<form>`.
 */
export function useAcoesDeMovimento(): {
  abrir: (tipo: TipoDeAcao, unidade: UnidadeResumo) => void
  dialogos: ReactNode
} {
  const [aberto, setAberto] = useState(false)
  const [acao, setAcao] = useState<AlvoDoDialogo | null>(null)
  const abrir = useCallback((tipo: TipoDeAcao, unidade: UnidadeResumo) => {
    setAcao({ tipo, alvo: alvoDaUnidade(unidade) })
    setAberto(true)
  }, [])
  return {
    abrir,
    dialogos: acao ? (
      <MovimentoDialog aberto={aberto} acao={acao} onOpenChange={setAberto} />
    ) : null,
  }
}
