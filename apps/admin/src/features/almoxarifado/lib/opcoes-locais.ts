import { ROTULO_TIPO_LOCAL, rotuloCaminho, type Local } from '@becas/shared'
import type { OpcaoCombobox } from '@becas/ui'

/** Opções de local para o combobox: o caminho inteiro como rótulo, o tipo na linha de baixo. */
export function opcoesDeLocais(locais: readonly Local[]): OpcaoCombobox[] {
  return locais.map((l) => ({
    value: l.id,
    label: rotuloCaminho(l.caminho),
    descricao: ROTULO_TIPO_LOCAL[l.tipo],
  }))
}

/** Locais onde cabe guardar peça: ativos de verdade, sem o que for excluído. */
export function locaisParaGuardar(
  locais: readonly Local[],
  excluirIds: readonly string[] = [],
): Local[] {
  return locais.filter((l) => l.ativoEfetivo && !excluirIds.includes(l.id))
}
