import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  contagemResumoSchema,
  contagemSchema,
  itemContagemSchema,
  paginadoSchema,
  resultadoAprovacaoSchema,
  resultadoLeiturasSchema,
  type AbrirContagemInput,
  type QuantidadeContada,
} from '@becas/shared'
import { baixarArquivo, http } from '@/lib/http'
import { CHAVE_ESTOQUE, useInvalidarEstoque, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(contagemResumoSchema)
const itensSchema = paginadoSchema(itemContagemSchema)

const chaveContagens = [CHAVE_ESTOQUE, 'contagens'] as const

export function useContagens(params: ParamsLista) {
  return useQuery({
    queryKey: [...chaveContagens, 'lista', params],
    queryFn: () => http.get('/estoque/contagens', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useContagem(id: string | undefined, opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...chaveContagens, 'detalhe', id],
    queryFn: () => http.get(`/estoque/contagens/${id ?? ''}`, contagemSchema),
    enabled: id !== undefined && (opcoes.enabled ?? true),
  })
}

export function useItensContagem(
  id: string,
  params: ParamsLista,
  opcoes: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [...chaveContagens, 'itens', id, params],
    queryFn: () => http.get(`/estoque/contagens/${id}/itens`, itensSchema, params),
    placeholderData: keepPreviousData,
    enabled: opcoes.enabled ?? true,
  })
}

/**
 * Toda escrita da contagem invalida o estoque (lista, detalhe, itens, resumo do painel). Na leitura
 * a invalidação não é esperada: a fila de códigos segue sem aguardar a tela recarregar.
 */
function useMutacaoDaContagem<TEntrada, TSaida>(
  executar: (entrada: TEntrada) => Promise<TSaida>,
  opcoes: { almoxarifado?: boolean; semEsperar?: boolean } = {},
) {
  const invalidar = useInvalidarEstoque()
  return useMutation({
    mutationFn: executar,
    onSuccess: async () => {
      const recarga = invalidar(opcoes)
      if (!opcoes.semEsperar) await recarga
    },
  })
}

export function useAbrirContagem() {
  return useMutacaoDaContagem((dados: AbrirContagemInput) =>
    http.post('/estoque/contagens', contagemSchema, dados),
  )
}

export function useLerCodigos(id: string) {
  return useMutacaoDaContagem(
    (dados: { localId: string; codigos: string[] }) =>
      http.post(`/estoque/contagens/${id}/leituras`, resultadoLeiturasSchema, dados),
    { semEsperar: true },
  )
}

export function useRemoverLeituras(id: string) {
  return useMutacaoDaContagem((unidadeIds: string[]) =>
    http.post(`/estoque/contagens/${id}/leituras/remover`, contagemSchema, { unidadeIds }),
  )
}

export function useGravarQuantidades(id: string) {
  return useMutacaoDaContagem((itens: QuantidadeContada[]) =>
    http.post(`/estoque/contagens/${id}/quantidades`, contagemSchema, { itens }),
  )
}

export function useEncerrarContagem(id: string) {
  return useMutacaoDaContagem((naoContadosComoZero: boolean) =>
    http.post(`/estoque/contagens/${id}/encerrar`, contagemSchema, { naoContadosComoZero }),
  )
}

export function useReabrirContagem(id: string) {
  return useMutacaoDaContagem(() => http.post(`/estoque/contagens/${id}/reabrir`, contagemSchema))
}

export function useCancelarContagem(id: string) {
  return useMutacaoDaContagem((motivo: string) =>
    http.post(`/estoque/contagens/${id}/cancelar`, contagemSchema, { motivo }),
  )
}

/** Aprovar gera movimentos: invalida também o almoxarifado (unidades, saldos, linha do tempo). */
export function useAprovarContagem(id: string) {
  return useMutacaoDaContagem(
    () => http.post(`/estoque/contagens/${id}/aprovar`, resultadoAprovacaoSchema),
    { almoxarifado: true },
  )
}

/** CSV das divergências, gerado no servidor. */
export async function baixarRelatorioDaContagem(id: string): Promise<Blob> {
  const arquivo = await baixarArquivo(`/estoque/contagens/${id}/relatorio.csv`)
  return arquivo.blob
}
