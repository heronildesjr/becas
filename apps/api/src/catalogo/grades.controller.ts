import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import {
  ESCRITA_CATALOGO,
  atualizarGradeSchema,
  criarGradeSchema,
  listarGradesQuerySchema,
  type AtualizarGradeInput,
  type CriarGradeInput,
  type Grade,
  type ListarGradesQuery,
  type Paginado,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { GradesService } from './grades.service'

@Controller('catalogo/grades')
export class GradesController {
  constructor(private readonly grades: GradesService) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarGradesQuerySchema)) query: ListarGradesQuery,
  ): Promise<Paginado<Grade>> {
    return this.grades.listar(query)
  }

  @Get(':id')
  buscar(@Param('id', IdPipe) id: string): Promise<Grade> {
    return this.grades.buscar(id)
  }

  @Papeis(...ESCRITA_CATALOGO.grades)
  @Post()
  criar(@Body(new ZodPipe(criarGradeSchema)) entrada: CriarGradeInput): Promise<Grade> {
    return this.grades.criar(entrada)
  }

  @Papeis(...ESCRITA_CATALOGO.grades)
  @Patch(':id')
  atualizar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(atualizarGradeSchema)) entrada: AtualizarGradeInput,
  ): Promise<Grade> {
    return this.grades.atualizar(id, entrada)
  }
}
