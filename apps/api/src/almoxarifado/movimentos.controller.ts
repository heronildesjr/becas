import { Body, Controller, HttpCode, Post } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
  baixarSchema,
  movimentarSchema,
  type BaixarInput,
  type MovimentarInput,
  type ParametrosMovimento,
  type ResultadoMovimento,
  type UsuarioSessao,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { ZodPipe } from '../comum/zod.pipe'
import { AlmoxarifadoService } from './almoxarifado.service'

/** Só os campos que cada ramo do corpo tem viram parâmetros da transição. */
function parametrosDe(corpo: MovimentarInput): ParametrosMovimento {
  const parametros: ParametrosMovimento = {}
  if ('destino' in corpo) parametros.destino = corpo.destino
  if ('localParaId' in corpo && corpo.localParaId !== undefined) {
    parametros.localParaId = corpo.localParaId
  }
  if ('condicaoPara' in corpo) parametros.condicaoPara = corpo.condicaoPara
  return parametros
}

@Controller('almoxarifado')
export class MovimentosController {
  constructor(private readonly almoxarifado: AlmoxarifadoService) {}

  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Post('movimentos')
  async movimentar(
    @Body(new ZodPipe(movimentarSchema)) corpo: MovimentarInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<ResultadoMovimento> {
    const resultado = await this.almoxarifado.movimentar(
      {
        tipo: corpo.tipo,
        unidades: corpo.unidades,
        saldos: corpo.saldos,
        parametros: parametrosDe(corpo),
        motivo: 'motivo' in corpo ? corpo.motivo : null,
        fotoIds: 'fotoIds' in corpo ? corpo.fotoIds : [],
      },
      { usuarioId: usuario.id },
    )
    return { operacaoId: resultado.operacaoId, movimentos: resultado.movimentos }
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.baixar)
  @HttpCode(201)
  @Post('baixas')
  async baixar(
    @Body(new ZodPipe(baixarSchema)) corpo: BaixarInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<ResultadoMovimento> {
    const resultado = await this.almoxarifado.movimentar(
      {
        tipo: 'BAIXA',
        unidades: corpo.unidades,
        saldos: corpo.saldos,
        motivoBaixa: corpo.motivoBaixa,
        motivo: corpo.motivo,
        fotoIds: corpo.fotoIds,
      },
      { usuarioId: usuario.id },
    )
    return { operacaoId: resultado.operacaoId, movimentos: resultado.movimentos }
  }
}
