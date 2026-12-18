import { z } from 'zod'

export const PAPEIS_EQUIPE = ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'] as const

export const papelEquipeSchema = z.enum(PAPEIS_EQUIPE)

export type PapelEquipe = z.infer<typeof papelEquipeSchema>

export const ROTULO_PAPEL: Record<PapelEquipe, string> = {
  ADMIN: 'Administrador',
  ALMOXARIFE: 'Almoxarife',
  ATENDENTE: 'Atendente',
}

/** O que cada papel pode fazer; cada fase atualiza o texto. */
export const DESCRICAO_PAPEL: Record<PapelEquipe, string> = {
  ADMIN: 'Acesso total: usuários, catálogo, almoxarifado e baixas; aprova inventários.',
  ALMOXARIFE:
    'Dá entrada, movimenta e reavalia peças; conta inventários; cadastra modelos, variantes, locais e fornecedores.',
  ATENDENTE: 'Consulta o catálogo, as unidades e os saldos; consulta o painel de estoque.',
}
