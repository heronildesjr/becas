import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common'
import { z } from 'zod'
import {
  PERMISSOES_ALMOXARIFADO,
  TIPOS_FOTO,
  type FotoEnviada,
  type UsuarioSessao,
} from '@becas/shared'
import type { Request, Response } from 'express'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { Publico } from '../auth/decorators/publico.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { ErroApi, naoEncontrado } from '../comum/erro-api'
import { IdPipe } from '../comum/id.pipe'
import { ArquivosService } from './arquivos.service'

/** `sig` é um HMAC SHA-256 em hexadecimal minúsculo; `exp` é o instante de vencimento em segundos. */
const leituraQuerySchema = z.object({
  exp: z.string().regex(/^\d{1,15}$/),
  sig: z.string().regex(/^[0-9a-f]{64}$/),
})

const tiposAceitos: readonly string[] = TIPOS_FOTO

@Controller('arquivos')
export class ArquivosController {
  constructor(private readonly arquivos: ArquivosService) {}

  /** Corpo bruto da imagem. O parser `raw` só preenche o corpo para os três tipos aceitos. */
  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Post('fotos')
  enviar(@Req() req: Request, @UsuarioAtual() usuario: UsuarioSessao): Promise<FotoEnviada> {
    const tipoDeclarado = (req.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase()
    if (tipoDeclarado === undefined || !tiposAceitos.includes(tipoDeclarado)) {
      throw new ErroApi(
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
        'VALIDACAO',
        'Envie uma imagem JPEG, PNG ou WebP.',
        [{ path: 'arquivo', message: 'Envie uma imagem JPEG, PNG ou WebP.' }],
      )
    }
    const corpo: unknown = req.body
    return this.arquivos.enviar(
      Buffer.isBuffer(corpo) ? corpo : Buffer.alloc(0),
      tipoDeclarado,
      usuario.id,
    )
  }

  /** Pública de propósito: o `<img>` não manda o cabeçalho de autorização. Vale a assinatura da URL. */
  @Publico()
  @Get(':id/conteudo')
  async conteudo(
    @Param('id', IdPipe) id: string,
    @Query() queryBruta: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    // query ausente ou malformada é tratada como assinatura ruim: 404, sem revelar nada
    const query = leituraQuerySchema.safeParse(queryBruta)
    if (!query.success) throw naoEncontrado('Arquivo não encontrado')
    const arquivo = await this.arquivos.abrir(id, Number(query.data.exp), query.data.sig)
    res.set({
      'Cache-Control': 'private, max-age=600',
      'X-Content-Type-Options': 'nosniff',
    })
    return new StreamableFile(arquivo.conteudo, {
      type: arquivo.tipoMime,
      disposition: 'inline',
      length: arquivo.tamanhoBytes,
    })
  }
}
