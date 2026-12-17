import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
  atualizarFornecedorSchema,
  criarFornecedorSchema,
  listarFornecedoresQuerySchema,
  type AtualizarFornecedorInput,
  type CriarFornecedorInput,
  type Fornecedor,
  type ListarFornecedoresQuery,
  type Paginado,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { FornecedoresService } from './fornecedores.service'

@Controller('almoxarifado/fornecedores')
export class FornecedoresController {
  constructor(private readonly fornecedores: FornecedoresService) {}

  @Papeis(...PERMISSOES_ALMOXARIFADO.lerEntradas)
  @Get()
  listar(
    @Query(new ZodPipe(listarFornecedoresQuerySchema)) query: ListarFornecedoresQuery,
  ): Promise<Paginado<Fornecedor>> {
    return this.fornecedores.listar(query)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Post()
  criar(
    @Body(new ZodPipe(criarFornecedorSchema)) entrada: CriarFornecedorInput,
  ): Promise<Fornecedor> {
    return this.fornecedores.criar(entrada)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Patch(':id')
  atualizar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(atualizarFornecedorSchema)) entrada: AtualizarFornecedorInput,
  ): Promise<Fornecedor> {
    return this.fornecedores.atualizar(id, entrada)
  }
}
