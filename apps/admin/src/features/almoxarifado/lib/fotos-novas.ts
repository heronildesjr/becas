import { MAX_FOTOS_POR_MOVIMENTO } from '@becas/shared'

export type EstadoDaFoto = 'reduzindo' | 'enviando' | 'pronta' | 'erro'

export interface FotoNova {
  /** Identifica a foto na tela (não é o id do servidor). */
  chave: string
  nome: string
  estado: EstadoDaFoto
  /** Miniatura do arquivo reduzido, local ao navegador. Nunca a URL assinada do servidor. */
  previewUrl?: string
  /** O arquivo reduzido, guardado para tentar o envio de novo. */
  blob?: Blob
  /** Id devolvido pelo servidor depois do envio. */
  fotoId?: string
  erro?: string
}

export function vagasParaFotos(fotos: readonly FotoNova[]): number {
  return Math.max(0, MAX_FOTOS_POR_MOVIMENTO - fotos.length)
}

/** Ids das fotos já enviadas, na ordem da tela: vão em `fotoIds` do movimento. */
export function idsDasFotos(fotos: readonly FotoNova[]): string[] {
  return fotos.flatMap((f) => (f.estado === 'pronta' && f.fotoId !== undefined ? [f.fotoId] : []))
}

/** Há foto sendo reduzida ou enviada: o botão de gravar espera. */
export function haFotoEmAndamento(fotos: readonly FotoNova[]): boolean {
  return fotos.some((f) => f.estado === 'reduzindo' || f.estado === 'enviando')
}

/** Há foto com erro que o usuário ainda não resolveu (tentar de novo ou remover). */
export function haFotoComErro(fotos: readonly FotoNova[]): boolean {
  return fotos.some((f) => f.estado === 'erro')
}

/**
 * O servidor aponta `fotoIds.N` pela posição no corpo enviado, que só tem as fotos prontas. Devolve a
 * chave da foto da tela que ocupa essa posição.
 */
export function chaveDaFotoDoServidor(
  fotos: readonly FotoNova[],
  indice: number,
): string | undefined {
  return fotos.filter((f) => f.estado === 'pronta')[indice]?.chave
}

/** "2 de 3 fotos" */
export function contagemDeFotos(fotos: readonly FotoNova[]): string {
  return `${fotos.length} de ${MAX_FOTOS_POR_MOVIMENTO} fotos`
}
