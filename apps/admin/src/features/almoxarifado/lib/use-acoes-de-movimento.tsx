import { useCallback, useState, type ReactNode } from 'react'
import type { UnidadeResumo } from '@becas/shared'
import { MovimentoDialog, type AlvoDoDialogo } from '../components/movimento-dialog'
import { alvoDaUnidade } from './acoes-unidade'
import type { AlvoMovimento, TipoDeAcao } from './formulario-movimento'

/**
 * Estado dos diálogos de movimento de uma tela. `abrir(tipo, unidade)` mostra o diálogo de uma
 * unidade; `abrirAlvo(tipo, alvo)` serve a qualquer alvo pronto (balde de saldo). `dialogos` vai na
 * árvore da tela, fora de qualquer `<form>`.
 */
export function useAcoesDeMovimento(opcoes: { aoDevolverFoco?: (evento: Event) => void } = {}): {
  abrir: (tipo: TipoDeAcao, unidade: UnidadeResumo) => void
  abrirAlvo: (tipo: TipoDeAcao, alvo: AlvoMovimento) => void
  dialogos: ReactNode
} {
  const [aberto, setAberto] = useState(false)
  const [acao, setAcao] = useState<AlvoDoDialogo | null>(null)
  const abrirAlvo = useCallback((tipo: TipoDeAcao, alvo: AlvoMovimento) => {
    setAcao({ tipo, alvo })
    setAberto(true)
  }, [])
  const abrir = useCallback(
    (tipo: TipoDeAcao, unidade: UnidadeResumo) => abrirAlvo(tipo, alvoDaUnidade(unidade)),
    [abrirAlvo],
  )
  return {
    abrir,
    abrirAlvo,
    dialogos: acao ? (
      <MovimentoDialog
        aberto={aberto}
        acao={acao}
        onOpenChange={setAberto}
        aoDevolverFoco={opcoes.aoDevolverFoco}
      />
    ) : null,
  }
}
