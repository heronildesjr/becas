import { z } from 'zod'
import { condicaoSchema } from '../catalogo/enums'
import { tipoLoteSchema } from './enums'
import { dataDoLoteSchema } from './lote.schemas'

export const importarLoteQuerySchema = z.object({
  tipo: tipoLoteSchema,
  data: dataDoLoteSchema,
  fornecedorId: z.uuid({ error: 'Fornecedor inválido' }).optional(),
  localPadraoId: z.uuid({ error: 'Local inválido' }).optional(),
  obs: z.string().max(500, { error: 'A observação deve ter no máximo 500 caracteres' }).optional(),
  arquivoNome: z.string().max(120).optional(),
})
export type ImportarLoteQuery = z.infer<typeof importarLoteQuerySchema>

export const MAX_LINHAS_COM_ERRO_NA_PREVIA = 200
export const MAX_LINHAS_VALIDAS_NA_PREVIA = 50

export const linhaPreviaSchema = z.object({
  /** Número da linha no arquivo (o cabeçalho é a linha 1). */
  numero: z.number().int(),
  situacao: z.enum(['ok', 'erro']),
  erros: z.array(z.object({ coluna: z.string(), mensagem: z.string() })),
  rotulo: z.string().nullable(),
  condicao: condicaoSchema.nullable(),
  quantidade: z.number().int().nullable(),
  codigo: z.string().nullable(),
  local: z.string().nullable(),
  custo: z.number().int().nullable(),
})
export type LinhaPrevia = z.infer<typeof linhaPreviaSchema>

export const previaImportacaoSchema = z.object({
  hash: z.string(),
  totalLinhas: z.number().int(),
  validas: z.number().int(),
  invalidas: z.number().int(),
  resumo: z.object({
    itens: z.number().int(),
    unidades: z.number().int(),
    pecasEmSaldo: z.number().int(),
    custoTotal: z.number().int().nullable(),
  }),
  jaImportado: z
    .object({ loteId: z.uuid(), numero: z.number().int(), em: z.iso.datetime() })
    .nullable(),
  problemasGerais: z.array(z.string()),
  /** Todas as linhas com erro (até 200) e as 50 primeiras válidas. */
  linhas: z.array(linhaPreviaSchema),
})
export type PreviaImportacao = z.infer<typeof previaImportacaoSchema>
