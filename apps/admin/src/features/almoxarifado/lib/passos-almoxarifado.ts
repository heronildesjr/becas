import type { ResumoAlmoxarifado } from '@becas/shared'
import { pluralizar } from './rotulos'

export interface PassoDoAlmoxarifado {
  numero: number
  nome: string
  contagem: string
  feito: boolean
  /** Destino do link; nulo quando o papel não tem tela para esse passo. */
  para: string | null
  acao: 'Cadastrar' | 'Abrir' | 'Ver'
}

/**
 * Os passos do almoxarifado que seguem os quatro do catálogo: locais e o primeiro lote.
 * `ATENDENTE` só enxerga: o passo do lote nem tem link, porque a tela de entradas não é dele.
 */
export function montarPassosDoAlmoxarifado(
  resumo: Pick<ResumoAlmoxarifado, 'locais' | 'lotes'>,
  papel: { operar: boolean },
  primeiroNumero = 5,
): PassoDoAlmoxarifado[] {
  const locaisFeito = resumo.locais > 0
  const lotesFeito = resumo.lotes > 0
  return [
    {
      numero: primeiroNumero,
      nome: 'Cadastre os locais',
      contagem: pluralizar(resumo.locais, 'local', 'locais'),
      feito: locaisFeito,
      para: '/almoxarifado/locais',
      acao: papel.operar ? (locaisFeito ? 'Abrir' : 'Cadastrar') : 'Ver',
    },
    {
      numero: primeiroNumero + 1,
      nome: 'Dê entrada no primeiro lote',
      contagem: pluralizar(resumo.lotes, 'lote', 'lotes'),
      feito: lotesFeito,
      para: papel.operar ? '/almoxarifado/entradas' : null,
      acao: lotesFeito ? 'Abrir' : 'Cadastrar',
    },
  ]
}
