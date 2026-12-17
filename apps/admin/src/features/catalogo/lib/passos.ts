import type { RecursoCatalogo, ResumoCatalogo } from '@becas/shared'
import { pluralizar } from './previa'

export interface Passo {
  numero: number
  nome: string
  /** Contagem real, em texto ("2 grades"). */
  contagem: string
  feito: boolean
  /** Destino do link do passo. */
  para: string
  /** Recurso cuja permissão de escrita decide entre "Cadastrar" e "Ver". */
  recurso: RecursoCatalogo
}

/**
 * Os quatro primeiros passos do almoxarifado, na ordem em que um depende do outro.
 * "Modelos e variantes" conta como feito quando já existe pelo menos uma variante,
 * porque o modelo sozinho ainda não tem o que o estoque controla.
 */
export function montarPassos(resumo: ResumoCatalogo): Passo[] {
  return [
    {
      numero: 1,
      nome: 'Grades',
      contagem: pluralizar(resumo.grades, 'grade', 'grades'),
      feito: resumo.grades > 0,
      para: '/catalogo/grades',
      recurso: 'grades',
    },
    {
      numero: 2,
      nome: 'Tipos de peça',
      contagem: pluralizar(resumo.tipos, 'tipo', 'tipos'),
      feito: resumo.tipos > 0,
      para: '/catalogo/tipos',
      recurso: 'tipos',
    },
    {
      numero: 3,
      nome: 'Modelos e variantes',
      contagem: `${pluralizar(resumo.modelos, 'modelo', 'modelos')} e ${pluralizar(resumo.variantes, 'variante', 'variantes')}`,
      feito: resumo.variantes > 0,
      para: '/catalogo/modelos',
      recurso: 'modelos',
    },
    {
      numero: 4,
      nome: 'Kits',
      contagem: pluralizar(resumo.kits, 'kit', 'kits'),
      feito: resumo.kits > 0,
      para: '/catalogo/kits',
      recurso: 'kits',
    },
  ]
}
