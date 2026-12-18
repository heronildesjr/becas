import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
  criarLoteSchema,
  importarLoteQuerySchema,
  listarLotesQuerySchema,
  type CriarLoteInput,
  type ImportarLoteQuery,
  type ListarLotesQuery,
  type Lote,
  type LoteResumo,
  type Paginado,
  type PreviaImportacao,
  type UsuarioSessao,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { ErroApi } from '../comum/erro-api'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { ImportacaoService } from './importacao.service'
import { LotesService } from './lotes.service'

/** O arquivo chega como `text/csv`; qualquer outro corpo não é texto e não serve. */
function textoDoCorpo(corpo: unknown): string {
  if (typeof corpo === 'string') return corpo
  throw new ErroApi(
    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    'VALIDACAO',
    'Envie o arquivo como texto CSV (Content-Type: text/csv).',
    [{ path: 'arquivo', message: 'Envie o arquivo como texto CSV (Content-Type: text/csv).' }],
  )
}

@Controller('almoxarifado/lotes')
export class LotesController {
  constructor(
    private readonly lotes: LotesService,
    private readonly importacao: ImportacaoService,
  ) {}

  @Papeis(...PERMISSOES_ALMOXARIFADO.lerEntradas)
  @Get()
  listar(
    @Query(new ZodPipe(listarLotesQuerySchema)) query: ListarLotesQuery,
  ): Promise<Paginado<LoteResumo>> {
    return this.lotes.listar(query)
  }

  /** Lê o CSV e mostra o que seria importado. Não grava nada. */
  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @HttpCode(200)
  @Post('importacao/previa')
  previa(
    @Body() corpo: unknown,
    @Query(new ZodPipe(importarLoteQuerySchema)) query: ImportarLoteQuery,
  ): Promise<PreviaImportacao> {
    return this.importacao.previa(textoDoCorpo(corpo), query)
  }

  /** Revalida o arquivo e grava o lote inteiro, ou nada. */
  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Post('importacao')
  importar(
    @Body() corpo: unknown,
    @Query(new ZodPipe(importarLoteQuerySchema)) query: ImportarLoteQuery,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Lote> {
    return this.importacao.importar(textoDoCorpo(corpo), query, usuario.id)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.lerEntradas)
  @Get(':id')
  buscar(@Param('id', IdPipe) id: string): Promise<Lote> {
    return this.lotes.buscar(id)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Post()
  criar(
    @Body(new ZodPipe(criarLoteSchema)) entrada: CriarLoteInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Lote> {
    return this.lotes.criar(entrada, usuario.id)
  }
}
