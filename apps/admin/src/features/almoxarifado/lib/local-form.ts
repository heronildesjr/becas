import { z } from 'zod'
import {
  criarLocalSchema,
  type AtualizarLocalInput,
  type CriarLocalInput,
  type Local,
} from '@becas/shared'

/** O formulário guarda o pai como texto: vazio é "na raiz". */
export const localFormSchema = z.object({
  nome: criarLocalSchema.shape.nome,
  tipo: criarLocalSchema.shape.tipo,
  paiId: z.string(),
})
export type LocalFormInput = z.infer<typeof localFormSchema>

export type ModoLocal = 'novo' | 'editar' | 'mover'

export function valoresIniciaisLocal(
  local: Local | null,
  paiPadrao: string | null,
): LocalFormInput {
  if (local === null) return { nome: '', tipo: 'ARARA', paiId: paiPadrao ?? '' }
  return { nome: local.nome, tipo: local.tipo, paiId: local.paiId ?? '' }
}

export function paraCriarLocal(dados: LocalFormInput): CriarLocalInput {
  return { nome: dados.nome, tipo: dados.tipo, paiId: dados.paiId === '' ? null : dados.paiId }
}

/** Só o que mudou: "Mover" manda o pai; "Editar" manda nome e tipo. */
export function paraAtualizarLocal(
  dados: LocalFormInput,
  local: Local,
  modo: Exclude<ModoLocal, 'novo'>,
): AtualizarLocalInput {
  if (modo === 'mover') return { paiId: dados.paiId === '' ? null : dados.paiId }
  const mudanca: AtualizarLocalInput = {}
  if (dados.nome !== local.nome) mudanca.nome = dados.nome
  if (dados.tipo !== local.tipo) mudanca.tipo = dados.tipo
  return mudanca
}

export function tituloDoLocal(modo: ModoLocal): string {
  if (modo === 'novo') return 'Novo local'
  return modo === 'mover' ? 'Mover local' : 'Editar local'
}
