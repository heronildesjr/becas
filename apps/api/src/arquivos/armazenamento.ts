import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3'
import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Readable } from 'node:stream'
import type { Env } from '../config/env'

type ConfigDoArmazenamento = Pick<
  Env,
  'S3_ENDPOINT' | 'S3_ACCESS_KEY' | 'S3_SECRET_KEY' | 'S3_REGION' | 'S3_BUCKET_EFETIVO'
>

/** Cliente S3 para o MinIO: endereço por caminho e checksum só quando o servidor exige. */
export function criarClienteS3(env: ConfigDoArmazenamento): S3Client {
  return new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
}

/** Cria o bucket se ele não existir. */
export async function garantirBucket(cliente: S3Client, bucket: string): Promise<void> {
  try {
    await cliente.send(new HeadBucketCommand({ Bucket: bucket }))
  } catch (erro) {
    const inexistente = erro instanceof S3ServiceException && erro.$metadata.httpStatusCode === 404
    if (!inexistente) throw erro
    await cliente.send(new CreateBucketCommand({ Bucket: bucket }))
  }
}

@Injectable()
export class ArmazenamentoService implements OnModuleInit {
  private readonly logger = new Logger(ArmazenamentoService.name)
  private readonly cliente: S3Client
  private readonly bucket: string
  private bucketPronto = false

  constructor(config: ConfigService<Env, true>) {
    this.bucket = config.get('S3_BUCKET_EFETIVO', { infer: true })
    this.cliente = criarClienteS3({
      S3_ENDPOINT: config.get('S3_ENDPOINT', { infer: true }),
      S3_ACCESS_KEY: config.get('S3_ACCESS_KEY', { infer: true }),
      S3_SECRET_KEY: config.get('S3_SECRET_KEY', { infer: true }),
      S3_REGION: config.get('S3_REGION', { infer: true }),
      S3_BUCKET_EFETIVO: this.bucket,
    })
  }

  /**
   * Prepara o bucket na subida. Sem o MinIO no ar a API sobe do mesmo jeito (só as fotos ficam
   * indisponíveis) e a próxima gravação tenta de novo.
   */
  async onModuleInit(): Promise<void> {
    try {
      await this.preparar()
    } catch (erro) {
      const motivo = erro instanceof Error ? erro.message : String(erro)
      this.logger.warn(`Armazenamento de fotos indisponível: ${motivo}`)
    }
  }

  private async preparar(): Promise<void> {
    if (this.bucketPronto) return
    await garantirBucket(this.cliente, this.bucket)
    this.bucketPronto = true
  }

  async gravar(chave: string, corpo: Buffer, tipoMime: string): Promise<void> {
    await this.preparar()
    await this.cliente.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: chave,
        Body: corpo,
        ContentType: tipoMime,
        ContentLength: corpo.length,
      }),
    )
  }

  /** O conteúdo como stream do Node. */
  async ler(chave: string): Promise<Readable> {
    const resposta = await this.cliente.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: chave }),
    )
    if (!(resposta.Body instanceof Readable)) {
      throw new Error('O armazenamento não devolveu o conteúdo do arquivo')
    }
    return resposta.Body
  }
}
