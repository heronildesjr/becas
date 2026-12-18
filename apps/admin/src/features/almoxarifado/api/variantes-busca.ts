import { paginadoSchema, rotuloVariante, varianteSchema, type Variante } from '@becas/shared'
import type { OpcaoCombobox } from '@becas/ui'
import { http } from '@/lib/http'
import { ROTULO_CONTROLE } from '../lib/rotulos'

const listaSchema = paginadoSchema(varianteSchema)

/** Variantes que podem receber estoque: ativas, de modelo e tipo ativos. */
export async function buscarVariantes(q: string): Promise<Variante[]> {
  const resposta = await http.get('/catalogo/variantes', listaSchema, {
    q,
    ativo: true,
    pageSize: 20,
    sort: 'modelo',
  })
  return resposta.data.filter((v) => v.modelo.ativo && v.tipoPeca.ativo)
}

export function opcaoDeVariante(v: Variante): OpcaoCombobox {
  return {
    value: v.id,
    label: rotuloVariante({ modelo: v.modelo.nome, tamanho: v.tamanho.rotulo, cor: v.cor }),
    descricao: `${v.tipoPeca.nome} · ${ROTULO_CONTROLE[v.tipoPeca.rastreio]}`,
  }
}
