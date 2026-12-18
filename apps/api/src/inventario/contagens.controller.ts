import { Body, Controller, Get, HttpCode, Param, Post, Query, Res } from '@nestjs/common'
import type { Response } from 'express'
import {
  PERMISSOES_ESTOQUE,
  abrirContagemSchema,
  cancelarContagemSchema,
  encerrarContagemSchema,
  leiturasSchema,
  listarContagensQuerySchema,
  listarItensContagemQuerySchema,
  quantidadesSchema,
  removerLeiturasSchema,
  type AbrirContagemInput,
  type CancelarContagemInput,
  type Contagem,
  type ContagemResumo,
  type EncerrarContagemInput,
  type ItemContagem,
  type LeiturasInput,
  type ListarContagensQuery,
  type ListarItensContagemQuery,
  type Paginado,
  type QuantidadesInput,
  type RemoverLeiturasInput,
  type ResultadoAprovacao,
  type ResultadoLeituras,
  type UsuarioSessao,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { prepararRespostaCsv } from '../comum/csv'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { AprovacaoService } from './aprovacao.service'
import { ContagensService } from './contagens.service'

/** Contagem de inventário (§2 e §4.4 do plano da F3). Só GET e POST. */
@Controller('estoque/contagens')
export class ContagensController {
  constructor(
    private readonly contagens: ContagensService,
    private readonly aprovacao: AprovacaoService,
  ) {}

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Get()
  listar(
    @Query(new ZodPipe(listarContagensQuerySchema)) query: ListarContagensQuery,
  ): Promise<Paginado<ContagemResumo>> {
    return this.contagens.listar(query)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Post()
  abrir(
    @Body(new ZodPipe(abrirContagemSchema)) corpo: AbrirContagemInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Contagem> {
    return this.contagens.abrir(corpo, usuario.id)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Get(':id')
  buscar(@Param('id', IdPipe) id: string): Promise<Contagem> {
    return this.contagens.buscar(id)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Get(':id/itens')
  itens(
    @Param('id', IdPipe) id: string,
    @Query(new ZodPipe(listarItensContagemQuerySchema)) query: ListarItensContagemQuery,
  ): Promise<Paginado<ItemContagem>> {
    return this.contagens.listarItens(id, query)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Get(':id/relatorio.csv')
  async relatorio(
    @Param('id', IdPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    const { numero, csv } = await this.contagens.relatorio(id)
    prepararRespostaCsv(res, `contagem-${numero}-divergencias`)
    return csv
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Post(':id/leituras')
  @HttpCode(200)
  ler(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(leiturasSchema)) corpo: LeiturasInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<ResultadoLeituras> {
    return this.contagens.ler(id, corpo, usuario.id)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Post(':id/leituras/remover')
  @HttpCode(200)
  removerLeituras(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(removerLeiturasSchema)) corpo: RemoverLeiturasInput,
  ): Promise<Contagem> {
    return this.contagens.removerLeituras(id, corpo)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Post(':id/quantidades')
  @HttpCode(200)
  quantidades(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(quantidadesSchema)) corpo: QuantidadesInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Contagem> {
    return this.contagens.gravarQuantidades(id, corpo, usuario.id)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Post(':id/encerrar')
  @HttpCode(200)
  encerrar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(encerrarContagemSchema)) corpo: EncerrarContagemInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Contagem> {
    return this.contagens.encerrar(id, corpo, usuario.id)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Post(':id/reabrir')
  @HttpCode(200)
  reabrir(@Param('id', IdPipe) id: string): Promise<Contagem> {
    return this.contagens.reabrir(id)
  }

  @Papeis(...PERMISSOES_ESTOQUE.contar)
  @Post(':id/cancelar')
  @HttpCode(200)
  cancelar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(cancelarContagemSchema)) corpo: CancelarContagemInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Contagem> {
    return this.contagens.cancelar(id, corpo, usuario.id)
  }

  @Papeis(...PERMISSOES_ESTOQUE.aprovarContagem)
  @Post(':id/aprovar')
  @HttpCode(200)
  aprovar(
    @Param('id', IdPipe) id: string,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<ResultadoAprovacao> {
    return this.aprovacao.aprovar(id, usuario.id)
  }
}
