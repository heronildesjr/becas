/**
 * Maior limiar cruzado desde a última avaliação, ou null.
 * Pendente quando existe limiar L com `usosNaUltimaAvaliacao < L <= usos`.
 */
export function limiarPendente(
  usos: number,
  usosNaUltimaAvaliacao: number,
  limiares: readonly number[],
): number | null {
  let maior: number | null = null
  for (const limiar of limiares) {
    if (usosNaUltimaAvaliacao < limiar && limiar <= usos && (maior === null || limiar > maior)) {
      maior = limiar
    }
  }
  return maior
}
