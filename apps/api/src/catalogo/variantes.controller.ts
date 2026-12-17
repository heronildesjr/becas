import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import {
  ESCRITA_CATALOGO,
  atualizarVarianteSchema,
  gerarVariantesSchema,
  listarVariantesQuerySchema,
  type AtualizarVarianteInput,
  type GerarVariantesInput,
  type ListarVariantesQuery,
  type Paginado,
  type PreviaVariantes,
  type ResultadoLote,
  type Variante,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { VariantesService } from './variantes.service'

@Controller('catalogo/variantes')
export class VariantesController {
  constructor(private readonly variantes: VariantesService) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarVariantesQuerySchema)) query: ListarVariantesQuery,
  ): Promise<Paginado<Variante>> {
    return this.variantes.listar(query)
  }

  @Papeis(...ESCRITA_CATALOGO.variantes)
  @HttpCode(HttpStatus.OK)
  @Post('lote/previa')
  previa(
    @Body(new ZodPipe(gerarVariantesSchema)) entrada: GerarVariantesInput,
  ): Promise<PreviaVariantes> {
    return this.variantes.previa(entrada)
  }

  @Papeis(...ESCRITA_CATALOGO.variantes)
  @Post('lote')
  gerarLote(
    @Body(new ZodPipe(gerarVariantesSchema)) entrada: GerarVariantesInput,
  ): Promise<ResultadoLote> {
    return this.variantes.gerarLote(entrada)
  }

  @Papeis(...ESCRITA_CATALOGO.variantes)
  @Patch(':id')
  atualizar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(atualizarVarianteSchema)) entrada: AtualizarVarianteInput,
  ): Promise<Variante> {
    return this.variantes.atualizar(id, entrada)
  }
}
