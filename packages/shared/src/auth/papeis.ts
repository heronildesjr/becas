import { z } from 'zod'

export const PAPEIS_EQUIPE = ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'] as const

export const papelEquipeSchema = z.enum(PAPEIS_EQUIPE)

export type PapelEquipe = z.infer<typeof papelEquipeSchema>

export const ROTULO_PAPEL: Record<PapelEquipe, string> = {
  ADMIN: 'Administrador',
  ALMOXARIFE: 'Almoxarife',
  ATENDENTE: 'Atendente',
}
