import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  fornecedorSchema,
  paginadoSchema,
  type AtualizarFornecedorInput,
  type CriarFornecedorInput,
  type Fornecedor,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarAlmoxarifado, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(fornecedorSchema)

export function useFornecedores(params: ParamsLista) {
  return useQuery({
    queryKey: ['almoxarifado', 'fornecedores', params],
    queryFn: () => http.get('/almoxarifado/fornecedores', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

/** Busca para o seletor de fornecedor: só ativos, por nome. */
export async function buscarFornecedores(q: string): Promise<Fornecedor[]> {
  const resposta = await http.get('/almoxarifado/fornecedores', listaSchema, {
    q,
    ativo: true,
    pageSize: 20,
    sort: 'nome',
  })
  return resposta.data
}

export function useCriarFornecedor() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: (dados: CriarFornecedorInput) =>
      http.post('/almoxarifado/fornecedores', fornecedorSchema, dados),
    onSuccess: invalidar,
  })
}

export function useAtualizarFornecedor() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarFornecedorInput }) =>
      http.patch(`/almoxarifado/fornecedores/${id}`, fornecedorSchema, dados),
    onSuccess: invalidar,
  })
}
