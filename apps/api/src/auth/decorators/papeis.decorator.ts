import { SetMetadata } from '@nestjs/common'
import type { PapelEquipe } from '@becas/shared'

export const PAPEIS_CHAVE = 'becas:papeis'

/** Restringe a rota aos papéis listados. O decorator do handler vence o da classe. */
export const Papeis = (...papeis: PapelEquipe[]) => SetMetadata(PAPEIS_CHAVE, papeis)
