import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  loteResumoSchema,
  loteSchema,
  paginadoSchema,
  previaImportacaoSchema,
  type CriarLoteInput,
  type ImportarLoteQuery,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarAlmoxarifado, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(loteResumoSchema)

export function useLotes(params: ParamsLista) {
  return useQuery({
    queryKey: ['almoxarifado', 'lotes', params],
    queryFn: () => http.get('/almoxarifado/lotes', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useLote(id: string | undefined) {
  return useQuery({
    queryKey: ['almoxarifado', 'lotes', 'detalhe', id],
    queryFn: () => http.get(`/almoxarifado/lotes/${id ?? ''}`, loteSchema),
    enabled: id !== undefined,
  })
}

export function useCriarLote() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: (dados: CriarLoteInput) => http.post('/almoxarifado/lotes', loteSchema, dados),
    onSuccess: invalidar,
  })
}

const TIPO_CSV = 'text/csv'

type ParametrosImportacao = ImportarLoteQuery

function queryDaImportacao(p: ParametrosImportacao): Record<string, string> {
  const query: Record<string, string> = { tipo: p.tipo, data: p.data }
  if (p.fornecedorId) query.fornecedorId = p.fornecedorId
  if (p.localPadraoId) query.localPadraoId = p.localPadraoId
  if (p.obs) query.obs = p.obs
  if (p.arquivoNome) query.arquivoNome = p.arquivoNome
  return query
}

/** Prévia: valida o arquivo e não grava nada. */
export function usePreviaDeImportacao() {
  return useMutation({
    mutationFn: (dados: { texto: string; parametros: ParametrosImportacao }) =>
      http.postTexto(
        '/almoxarifado/lotes/importacao/previa',
        previaImportacaoSchema,
        dados.texto,
        TIPO_CSV,
        queryDaImportacao(dados.parametros),
      ),
  })
}

/** Confirmação: revalida tudo e grava tudo ou nada. */
export function useImportarLote() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: (dados: { texto: string; parametros: ParametrosImportacao }) =>
      http.postTexto(
        '/almoxarifado/lotes/importacao',
        loteSchema,
        dados.texto,
        TIPO_CSV,
        queryDaImportacao(dados.parametros),
      ),
    onSuccess: invalidar,
  })
}
