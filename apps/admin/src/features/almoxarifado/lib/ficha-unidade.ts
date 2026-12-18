/** Limiares de reavaliação que ainda não foram alcançados, do menor para o maior. */
export function proximosLimiares(usos: number, limiares: readonly number[]): number[] {
  return limiares.filter((l) => l > usos).sort((a, b) => a - b)
}

/** "20 e 30 usos", "20 usos" ou "Nenhum à frente". */
export function descreverProximosLimiares(usos: number, limiares: readonly number[]): string {
  const proximos = proximosLimiares(usos, limiares)
  if (proximos.length === 0) return 'Nenhum à frente'
  const lista =
    proximos.length === 1
      ? String(proximos[0])
      : `${proximos.slice(0, -1).join(', ')} e ${proximos[proximos.length - 1] ?? ''}`
  return `${lista} usos`
}
