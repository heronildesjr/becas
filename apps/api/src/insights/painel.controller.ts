import { Controller, Get, Query } from '@nestjs/common'
import {
  MESES_PADRAO_BLOCO,
  PERMISSOES_ESTOQUE,
  painelQuerySchema,
  podeNoEstoque,
  type BlocoAcuracidade,
  type BlocoCondicao,
  type BlocoEnvelhecimento,
  type BlocoFila,
  type BlocoParadas,
  type BlocoPerdas,
  type BlocoTamanhos,
  type BlocoValor,
  type PainelQuery,
  type ResumoEstoque,
  type UsuarioSessao,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { ZodPipe } from '../comum/zod.pipe'
import { PainelService } from './painel.service'

/**
 * Painel de estoque (§5.2 do plano da F3). Uma rota por bloco, cada uma com o próprio papel: o
 * valor do acervo é 403 para o atendente antes de qualquer validação, e o custo some (não vem
 * nulo) do resumo e das perdas para quem não tem `lerCusto` (D-060, D-095).
 */
@Controller('estoque/painel')
export class PainelController {
  constructor(private readonly painel: PainelService) {}

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('resumo')
  resumo(@UsuarioAtual() usuario: UsuarioSessao): Promise<ResumoEstoque> {
    return this.painel.resumo(podeNoEstoque(usuario.papel, 'lerCusto'))
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('condicao')
  condicao(): Promise<BlocoCondicao> {
    return this.painel.condicao()
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('envelhecimento')
  envelhecimento(): Promise<BlocoEnvelhecimento> {
    return this.painel.envelhecimento()
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('tamanhos')
  tamanhos(): Promise<BlocoTamanhos> {
    return this.painel.tamanhos()
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerCusto)
  @Get('valor')
  valor(): Promise<BlocoValor> {
    return this.painel.valor()
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('paradas')
  paradas(@Query(new ZodPipe(painelQuerySchema)) query: PainelQuery): Promise<BlocoParadas> {
    return this.painel.paradas(query.meses ?? MESES_PADRAO_BLOCO.paradas)
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('fila')
  fila(): Promise<BlocoFila> {
    return this.painel.fila()
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('acuracidade')
  acuracidade(
    @Query(new ZodPipe(painelQuerySchema)) query: PainelQuery,
  ): Promise<BlocoAcuracidade> {
    return this.painel.acuracidade(query.meses ?? MESES_PADRAO_BLOCO.acuracidade)
  }

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('perdas')
  perdas(
    @Query(new ZodPipe(painelQuerySchema)) query: PainelQuery,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<BlocoPerdas> {
    return this.painel.perdas(
      query.meses ?? MESES_PADRAO_BLOCO.perdas,
      podeNoEstoque(usuario.papel, 'lerCusto'),
    )
  }
}
