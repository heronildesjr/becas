import { SetMetadata } from '@nestjs/common'

export const PUBLICO_CHAVE = 'becas:publico'

/** Libera a rota do guard de autenticação. Sem este decorator, toda rota exige login. */
export const Publico = () => SetMetadata(PUBLICO_CHAVE, true)
