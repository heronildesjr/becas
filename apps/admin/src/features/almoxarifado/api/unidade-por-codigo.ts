import { unidadeResumoSchema, type UnidadeResumo } from '@becas/shared'
import { http } from '@/lib/http'

/**
 * Módulo próprio de propósito: a busca global (que carrega com o shell) importa só isto e não
 * arrasta as etiquetas e o resto de `unidades.api`.
 */
/** Busca uma unidade pelo código lido (a API normaliza; 404 quando não existe). */
export function buscarUnidadePorCodigo(codigo: string): Promise<UnidadeResumo> {
  return http.get(
    `/almoxarifado/unidades/por-codigo/${encodeURIComponent(codigo)}`,
    unidadeResumoSchema,
  )
}
