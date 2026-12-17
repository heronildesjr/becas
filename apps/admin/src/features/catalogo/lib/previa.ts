import type { PreviaVariantes } from '@becas/shared'

export function pluralizar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`
}

/** "Serão criadas 12 variantes. 3 já existem e ficam como estão." */
export function frasePrevia(previa: Pick<PreviaVariantes, 'novas' | 'existentes'>): string {
  const { novas, existentes } = previa
  const criadas =
    novas === 0
      ? 'Nenhuma variante nova será criada.'
      : novas === 1
        ? 'Será criada 1 variante.'
        : `Serão criadas ${novas} variantes.`
  if (existentes === 0) return criadas
  const mantidas =
    existentes === 1
      ? '1 já existe e fica como está.'
      : `${existentes} já existem e ficam como estão.`
  return `${criadas} ${mantidas}`
}
