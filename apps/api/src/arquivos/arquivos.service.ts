import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createHash } from 'node:crypto'
import type { Readable } from 'node:stream'
import { MAX_BYTES_FOTO, type FotoEnviada } from '@becas/shared'
import { naoEncontrado, validacao } from '../comum/erro-api'
import { uuidV7 } from '../comum/uuid-v7'
import type { Env } from '../config/env'
import { PrismaService } from '../prisma/prisma.service'
import { assinarUrl, assinaturaValida } from './assinatura'
import { ArmazenamentoService } from './armazenamento'
import { EXTENSAO_DA_FOTO, tipoDeImagem } from './tipo-de-imagem'

@Injectable()
export class ArquivosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly armazenamento: ArmazenamentoService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** URL de leitura do arquivo, válida por 15 minutos. */
  urlDe(id: string): string {
    return assinarUrl(id, this.config.get('ARQUIVOS_URL_SECRET', { infer: true }))
  }

  /** Confere os primeiros bytes contra o tipo declarado, guarda no armazenamento e registra o arquivo. */
  async enviar(corpo: Buffer, tipoDeclarado: string, usuarioId: string): Promise<FotoEnviada> {
    if (corpo.length === 0) {
      throw validacao('Dados inválidos', [{ path: 'arquivo', message: 'Envie uma imagem.' }])
    }
    if (corpo.length > MAX_BYTES_FOTO) {
      throw validacao('Dados inválidos', [
        { path: 'arquivo', message: 'A imagem passa de 2 MB. Reduza e envie de novo.' },
      ])
    }
    const tipoMime = tipoDeImagem(corpo)
    if (tipoMime === null || tipoMime !== tipoDeclarado) {
      throw validacao('Dados inválidos', [
        { path: 'arquivo', message: 'O arquivo não é uma imagem JPEG, PNG ou WebP.' },
      ])
    }
    const agora = new Date()
    const ano = agora.getUTCFullYear()
    const mes = String(agora.getUTCMonth() + 1).padStart(2, '0')
    const chave = `movimentos/${ano}/${mes}/${uuidV7()}.${EXTENSAO_DA_FOTO[tipoMime]}`

    // o envio ao armazenamento acontece antes do registro: foto sem registro nunca é lida
    await this.armazenamento.gravar(chave, corpo, tipoMime)
    const arquivo = await this.prisma.arquivo.create({
      data: {
        chave,
        tipoMime,
        tamanhoBytes: corpo.length,
        sha256: createHash('sha256').update(corpo).digest('hex'),
        criadoPorId: usuarioId,
      },
      select: { id: true },
    })
    return { id: arquivo.id, url: this.urlDe(arquivo.id), tipoMime, tamanhoBytes: corpo.length }
  }

  /** Abre o arquivo para leitura. Assinatura inválida ou vencida e arquivo inexistente dão o mesmo 404. */
  async abrir(
    id: string,
    expiraEm: number,
    assinatura: string,
  ): Promise<{ conteudo: Readable; tipoMime: string; tamanhoBytes: number }> {
    const segredo = this.config.get('ARQUIVOS_URL_SECRET', { infer: true })
    if (!assinaturaValida(id, expiraEm, assinatura, segredo)) {
      throw naoEncontrado('Arquivo não encontrado')
    }
    const arquivo = await this.prisma.arquivo.findUnique({
      where: { id },
      select: { chave: true, tipoMime: true, tamanhoBytes: true },
    })
    if (!arquivo) throw naoEncontrado('Arquivo não encontrado')
    return {
      conteudo: await this.armazenamento.ler(arquivo.chave),
      tipoMime: arquivo.tipoMime,
      tamanhoBytes: arquivo.tamanhoBytes,
    }
  }
}
