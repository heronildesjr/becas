import { ConfigService } from '@nestjs/config'
import { crc32, deflateSync } from 'node:zlib'
import type {
  Condicao,
  CriarLoteInput,
  ParametrosMovimento,
  TipoLocal,
  TipoMovimentoManual,
} from '@becas/shared'
import { ArmazenamentoService } from '../arquivos/armazenamento'
import { ArquivosService } from '../arquivos/arquivos.service'
import type { Env } from '../config/env'
import { PrismaService } from '../prisma/prisma.service'
import { AlmoxarifadoService } from './almoxarifado.service'
import { verificarConsistencia } from './consistencia'
import { FornecedoresService } from './fornecedores.service'
import { LocaisService } from './locais.service'
import { LotesService } from './lotes.service'
import type { Comando } from './motor/comandos'

/** Os services que o seed usa: tudo passa pelas mesmas regras da API. */
export interface ServicosDoSeed {
  prisma: PrismaService
  locais: LocaisService
  fornecedores: FornecedoresService
  lotes: LotesService
  almoxarifado: AlmoxarifadoService
  arquivos: ArquivosService
}

/** Monta os services sem o Nest (o script de seed roda fora dele). */
export function criarServicosDoSeed(env: Env): ServicosDoSeed {
  const config = new ConfigService<Env, true>(env)
  const prisma = new PrismaService(config)
  const almoxarifado = new AlmoxarifadoService(prisma)
  return {
    prisma,
    locais: new LocaisService(prisma),
    fornecedores: new FornecedoresService(prisma),
    lotes: new LotesService(prisma, almoxarifado),
    almoxarifado,
    arquivos: new ArquivosService(prisma, new ArmazenamentoService(config), config),
  }
}

export interface ResultadoSeedAlmoxarifado {
  /** `false` quando o almoxarifado já tinha dados e nada foi feito. */
  criado: boolean
  locais: number
  fornecedores: number
  lotes: number
  unidades: number
  pecasEmSaldo: number
  movimentos: number
  fotos: number
  avisos: string[]
}

const VAZIO: ResultadoSeedAlmoxarifado = {
  criado: false,
  locais: 0,
  fornecedores: 0,
  lotes: 0,
  unidades: 0,
  pecasEmSaldo: 0,
  movimentos: 0,
  fotos: 0,
  avisos: [],
}

const DIA_MS = 24 * 60 * 60 * 1000
const dataIso = (d: Date): string => d.toISOString().slice(0, 10)

/** Imagem PNG cinza e lisa, gerada aqui (sem arquivo binário no repositório). */
export function gerarPng(largura: number, altura: number, cinza: number): Buffer {
  const parte = (tipo: string, dados: Buffer): Buffer => {
    const miolo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados])
    const inicio = Buffer.alloc(4)
    inicio.writeUInt32BE(dados.length)
    const fim = Buffer.alloc(4)
    fim.writeUInt32BE(crc32(miolo))
    return Buffer.concat([inicio, miolo, fim])
  }
  const cabecalho = Buffer.alloc(13)
  cabecalho.writeUInt32BE(largura, 0)
  cabecalho.writeUInt32BE(altura, 4)
  cabecalho[8] = 8 // 8 bits por canal
  cabecalho[9] = 2 // RGB
  const linha = Buffer.concat([Buffer.from([0]), Buffer.alloc(largura * 3, cinza)])
  const pixels = Buffer.concat(Array.from({ length: altura }, () => linha))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    parte('IHDR', cabecalho),
    parte('IDAT', deflateSync(pixels)),
    parte('IEND', Buffer.alloc(0)),
  ])
}

/**
 * Almoxarifado de exemplo para desenvolvimento: locais, fornecedores, três lotes e uma história
 * de uns 90 dias. Só age com o almoxarifado vazio, então a segunda execução não cria nada. Tudo
 * passa pelos services e por `movimentar()`: o seed nunca grava em unidade, saldo ou movimento.
 */
export async function semearAlmoxarifado(
  s: ServicosDoSeed,
  ambiente: string | undefined = process.env.NODE_ENV,
): Promise<ResultadoSeedAlmoxarifado> {
  if (ambiente === 'production') {
    throw new Error('O almoxarifado de exemplo não roda em produção.')
  }
  const { prisma } = s
  const [locais, lotes, movimentos] = await Promise.all([
    prisma.local.count(),
    prisma.loteEntrada.count(),
    prisma.movimento.count(),
  ])
  if (locais > 0 || lotes > 0 || movimentos > 0) return VAZIO

  const admin = await prisma.usuario.findFirst({
    where: { papel: 'ADMIN', ativo: true },
    orderBy: { criadoEm: 'asc' },
    select: { id: true },
  })
  if (admin === null) throw new Error('Crie o ADMIN inicial antes de semear o almoxarifado.')
  const usuarioId = admin.id
  const avisos: string[] = []

  // ---- relógio da história: avança a cada operação, sempre no passado ----
  const agora = Date.now()
  let cursor = agora - 82 * DIA_MS
  const proximo = (): Date => {
    cursor = Math.min(cursor + 30 * 60 * 60 * 1000, agora - 60_000)
    return new Date(cursor)
  }
  const mov = (comando: Comando) => s.almoxarifado.movimentar(comando, { usuarioId, em: proximo() })

  // ---- catálogo: as variantes do seed do catálogo ----
  const variante = async (tipo: string, modelo: string, tamanho: string, cor: string) => {
    const achada = await prisma.variante.findFirst({
      where: {
        cor,
        tamanho: { rotulo: tamanho },
        modelo: { nome: modelo, tipoPeca: { nome: tipo } },
      },
      select: { id: true },
    })
    if (achada === null) {
      throw new Error(
        `Variante do catálogo de exemplo não encontrada: ${tipo}, ${modelo}, ${tamanho}, ${cor}. Rode o seed do catálogo antes.`,
      )
    }
    return achada.id
  }
  const BECA = 'Beca tradicional de cetim'
  const CAPELO = 'Capelo tradicional'
  const beca = (tamanho: string) => variante('Beca', BECA, tamanho, 'Preto')
  const capelo = (tamanho: string) => variante('Capelo', CAPELO, tamanho, 'Preto')
  const faixa = (cor: string) => variante('Faixa', 'Faixa de cetim', 'Único', cor)
  const borla = (cor: string) => variante('Borla', 'Borla de seda', 'Único', cor)
  const jabo = () => variante('Jabô', 'Jabô de renda', 'Único', 'Branco')

  // todas as variantes antes de qualquer escrita: catálogo incompleto não deixa meio seed no banco
  const becaP = await beca('P')
  const becaM = await beca('M')
  const becaG = await beca('G')
  const becaGG = await beca('GG')
  const capelo56 = await capelo('56')
  const capelo57 = await capelo('57')
  const capelo58 = await capelo('58')
  const capelo60 = await capelo('60')
  const azul = await faixa('Azul royal')
  const vermelha = await faixa('Vermelho')
  const verde = await faixa('Verde')
  const amarela = await faixa('Amarelo ouro')
  const branca = await faixa('Branco')
  const borlaPreta = await borla('Preto')
  const borlaAzul = await borla('Azul royal')
  const jaboBranco = await jabo()

  // ---- locais ----
  const local = async (nome: string, tipo: TipoLocal, paiId: string | null) =>
    (await s.locais.criar({ nome, tipo, paiId })).id
  const sala = await local('Sala do acervo', 'SALA', null)
  const araraA = await local('Arara A', 'ARARA', sala)
  const araraB = await local('Arara B', 'ARARA', sala)
  const prateleira = await local('Prateleira 1', 'PRATELEIRA', sala)
  const caixa1 = await local('Caixa 1', 'CAIXA', prateleira)
  const caixa2 = await local('Caixa 2', 'CAIXA', prateleira)
  const caixaAntiga = await local('Caixa antiga', 'CAIXA', sala)
  await s.locais.atualizar(caixaAntiga, { ativo: false })
  const lavanderia = await local('Lavanderia', 'SALA', null)
  await local('Bancada', 'OUTRO', lavanderia)

  // ---- fornecedores ----
  const forn1 = await s.fornecedores.criar({ nome: 'Casa Beca Forte', contato: '(85) 3000-0001' })
  await s.fornecedores.criar({ nome: 'Tecidos Oliveira', contato: 'vendas@exemplo.local' })
  const antigo = await s.fornecedores.criar({ nome: 'Confecções Norte', contato: null })
  await s.fornecedores.atualizar(antigo.id, { ativo: false })

  // ---- lotes ----
  const item = (
    varianteId: string,
    rastreioEsperado: 'UNITARIO' | 'QUANTIDADE',
    condicao: Condicao,
    localId: string,
    qtd: number,
    custoUnit: number | null,
    codigos: string[] | null = null,
  ): CriarLoteInput['itens'][number] => ({
    varianteId,
    rastreioEsperado,
    condicao,
    localId,
    qtd,
    custoUnit,
    codigos,
    corrigeBaixaId: null,
  })
  const hoje = (dias: number): Date => new Date(agora - dias * DIA_MS)
  const lote = (
    tipo: 'COMPRA' | 'LEGADO',
    dias: number,
    fornecedorId: string | null,
    obs: string,
    itens: CriarLoteInput['itens'],
  ) =>
    s.lotes.criar(
      { tipo, data: dataIso(hoje(dias)), fornecedorId, obs, itens },
      usuarioId,
      undefined,
      hoje(dias),
    )

  await lote('COMPRA', 90, forn1.id, 'Compra inicial de becas e capelos', [
    item(becaP, 'UNITARIO', 'NOVA', araraA, 4, 18000),
    item(becaM, 'UNITARIO', 'NOVA', araraA, 6, 18000),
    item(becaG, 'UNITARIO', 'NOVA', araraA, 6, 18000),
    item(capelo58, 'UNITARIO', 'NOVA', caixa1, 5, 4500),
    item(capelo56, 'UNITARIO', 'NOVA', caixa1, 4, 4500),
  ])
  // as 25 peças da compra, na ordem em que receberam código
  const compra = await prisma.unidade.findMany({
    orderBy: { codigo: 'asc' },
    select: { id: true, codigo: true, varianteId: true },
  })
  const becasCompra = compra.slice(0, 16)

  await lote('LEGADO', 88, null, 'Acervo anterior ao sistema', [
    item(becaM, 'UNITARIO', 'USADA', araraB, 6, null, [
      'AC-0410',
      'AC-0411',
      'AC-0412',
      'AC-0413',
      'AC-0414',
      'AC-0415',
    ]),
    item(becaG, 'UNITARIO', 'DESGASTADA', araraB, 3, null, ['AC-0420', 'AC-0421', 'AC-0422']),
    item(becaGG, 'UNITARIO', 'SEMINOVA', araraB, 4, null),
    item(becaP, 'UNITARIO', 'USADA', araraB, 4, null),
    item(capelo57, 'UNITARIO', 'USADA', caixa2, 5, null),
    item(capelo60, 'UNITARIO', 'SEMINOVA', caixa2, 5, null),
  ])
  const legadas = await prisma.unidade.findMany({
    where: { codigo: { startsWith: 'AC-' } },
    orderBy: { codigo: 'asc' },
    select: { id: true, codigo: true },
  })

  await lote('COMPRA', 86, forn1.id, 'Faixas, jabôs e borlas', [
    item(azul, 'QUANTIDADE', 'NOVA', caixa2, 20, 1200),
    item(vermelha, 'QUANTIDADE', 'NOVA', caixa2, 15, 1200),
    item(verde, 'QUANTIDADE', 'NOVA', caixa2, 10, 1200),
    item(amarela, 'QUANTIDADE', 'NOVA', caixa2, 10, 1200),
    item(branca, 'QUANTIDADE', 'NOVA', caixa2, 10, 1200),
    item(jaboBranco, 'QUANTIDADE', 'NOVA', caixa2, 20, 2500),
    item(borlaPreta, 'QUANTIDADE', 'NOVA', prateleira, 15, 900),
    item(borlaAzul, 'QUANTIDADE', 'NOVA', prateleira, 10, 900),
  ])

  // ---- fotos: duas imagens pequenas; sem o armazenamento, o seed segue sem elas ----
  const fotoIds: string[] = []
  try {
    for (const cinza of [150, 190]) {
      const enviada = await s.arquivos.enviar(gerarPng(48, 32, cinza), 'image/png', usuarioId)
      fotoIds.push(enviada.id)
    }
  } catch (erro) {
    const motivo = erro instanceof Error ? erro.message : String(erro)
    avisos.push(`Fotos de exemplo não enviadas (armazenamento indisponível): ${motivo}`)
  }
  const fotos = (indice: number): string[] => {
    const id = fotoIds[indice]
    return id === undefined ? [] : [id]
  }

  // ---- história das becas da compra ----
  const [b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11, b12, b13, b14] = becasCompra
  if (
    b0 === undefined ||
    b1 === undefined ||
    b2 === undefined ||
    b3 === undefined ||
    b4 === undefined ||
    b5 === undefined ||
    b6 === undefined ||
    b7 === undefined ||
    b8 === undefined ||
    b9 === undefined ||
    b10 === undefined ||
    b11 === undefined ||
    b12 === undefined ||
    b13 === undefined ||
    b14 === undefined
  ) {
    throw new Error('A compra inicial não gerou as unidades esperadas.')
  }
  const manual = (
    tipo: TipoMovimentoManual,
    unidades: string[],
    parametros: ParametrosMovimento = {},
    motivo: string | null = null,
    fotoIdsDoMovimento: string[] = [],
  ): Comando => ({
    tipo,
    unidades,
    saldos: [],
    parametros,
    motivo,
    fotoIds: fotoIdsDoMovimento,
  })

  // dez usos de três becas: duas ficam na fila de reavaliação e uma já foi reavaliada
  const trio = [b0.id, b1.id, b2.id]
  for (let ciclo = 0; ciclo < 10; ciclo++) {
    await mov(manual('SAIDA', trio, { destino: 'EM_USO' }))
    await mov(manual('RETORNO', trio, { destino: 'DISPONIVEL', localParaId: araraA }))
  }
  const atual = await prisma.unidade.findUniqueOrThrow({
    where: { id: b2.id },
    select: { condicao: true },
  })
  await mov(manual('MUDANCA_CONDICAO', [b2.id], { condicaoPara: atual.condicao }))

  // uso completo com higienização
  await mov(manual('SAIDA', [b3.id], { destino: 'SEPARADA' }))
  await mov(manual('SAIDA', [b3.id], { destino: 'EM_USO' }))
  await mov(manual('RETORNO', [b3.id], { destino: 'HIGIENIZACAO' }))
  await mov(manual('RETORNO_HIGIENIZACAO', [b3.id], { localParaId: araraB }))
  // manutenção que volta e manutenção que continua
  await mov(manual('ENVIO_MANUTENCAO', [b4.id], {}, 'Costura do ombro aberta'))
  await mov(manual('RETORNO_MANUTENCAO', [b4.id], { localParaId: araraA }))
  await mov(manual('ENVIO_MANUTENCAO', [b5.id], {}, 'Zíper emperrado'))
  // higienização, em uso e separada
  await mov(manual('ENVIO_HIGIENIZACAO', [b6.id]))
  await mov(manual('SAIDA', [b7.id], { destino: 'EM_USO' }))
  await mov(manual('SAIDA', [b8.id], { destino: 'SEPARADA' }))
  // extravio
  await mov(manual('SAIDA', [b9.id], { destino: 'EM_USO' }))
  await mov(manual('EXTRAVIO', [b9.id], {}, 'Não voltou da formatura'))
  // baixas
  await mov({
    tipo: 'BAIXA',
    unidades: [b10.id],
    saldos: [],
    motivoBaixa: 'DESGASTE',
    motivo: 'Tecido puído nos punhos',
    fotoIds: [],
  })
  await mov({
    tipo: 'BAIXA',
    unidades: [b11.id],
    saldos: [],
    motivoBaixa: 'AVARIA',
    motivo: 'Mancha de tinta que não saiu',
    fotoIds: fotos(0),
  })
  // condição com motivo, restauração e transferência
  await mov(
    manual('MUDANCA_CONDICAO', [b12.id], { condicaoPara: 'USADA' }, 'Marcas de uso no colarinho'),
  )
  await mov(manual('MUDANCA_CONDICAO', [b13.id], { condicaoPara: 'DESGASTADA' }, 'Barra desfiada'))
  await mov(
    manual(
      'RESTAURACAO',
      [b13.id],
      { condicaoPara: 'USADA' },
      'Barra refeita pela costureira',
      fotos(1),
    ),
  )
  await mov(manual('TRANSFERENCIA_LOCAL', [b14.id], { localParaId: araraB }))

  // ---- história do acervo legado ----
  const [a0, a1, a2, a3] = legadas
  if (a0 === undefined || a1 === undefined || a2 === undefined || a3 === undefined) {
    throw new Error('O lote de acervo não gerou as unidades esperadas.')
  }
  const desgastada = legadas.find((l) => l.codigo === 'AC-0420')
  if (desgastada !== undefined) {
    await mov({
      tipo: 'BAIXA',
      unidades: [desgastada.id],
      saldos: [],
      motivoBaixa: 'DESGASTE',
      motivo: 'Acervo antigo, sem conserto',
      fotoIds: [],
    })
  }
  await mov(manual('TRANSFERENCIA_LOCAL', [a0.id, a1.id], { localParaId: araraA }))
  await mov(manual('SAIDA', [a2.id], { destino: 'EM_USO' }))
  await mov(manual('RETORNO', [a2.id], { destino: 'DISPONIVEL', localParaId: araraB }))
  await mov(manual('MUDANCA_CONDICAO', [a3.id], { condicaoPara: 'DESGASTADA' }, 'Cetim desbotado'))

  // ---- história das peças por quantidade ----
  const balde = (
    varianteId: string,
    condicao: Condicao,
    qtd: number,
    statusDe: 'DISPONIVEL' | 'EM_USO' | 'HIGIENIZACAO' | 'MANUTENCAO',
    localDeId: string | null,
  ) => ({ varianteId, condicao, statusDe, localDeId, qtd })
  const emSaldo = (
    tipo: TipoMovimentoManual,
    saldos: ReturnType<typeof balde>[],
    parametros: ParametrosMovimento = {},
    motivo: string | null = null,
  ): Comando => ({ tipo, unidades: [], saldos, parametros, motivo, fotoIds: [] })

  await mov(emSaldo('SAIDA', [balde(azul, 'NOVA', 8, 'DISPONIVEL', caixa2)], { destino: 'EM_USO' }))
  await mov(
    emSaldo('RETORNO', [balde(azul, 'NOVA', 8, 'EM_USO', null)], {
      destino: 'DISPONIVEL',
      localParaId: caixa2,
    }),
  )
  await mov(
    emSaldo('SAIDA', [balde(vermelha, 'NOVA', 4, 'DISPONIVEL', caixa2)], { destino: 'EM_USO' }),
  )
  await mov(
    emSaldo('TRANSFERENCIA_LOCAL', [balde(branca, 'NOVA', 5, 'DISPONIVEL', caixa2)], {
      localParaId: caixa1,
    }),
  )
  await mov(emSaldo('ENVIO_HIGIENIZACAO', [balde(verde, 'NOVA', 4, 'DISPONIVEL', caixa2)]))
  await mov(
    emSaldo(
      'ENVIO_MANUTENCAO',
      [balde(borlaPreta, 'NOVA', 2, 'DISPONIVEL', prateleira)],
      {},
      'Haste solta',
    ),
  )
  await mov(
    emSaldo('RETORNO_MANUTENCAO', [balde(borlaPreta, 'NOVA', 2, 'MANUTENCAO', null)], {
      localParaId: prateleira,
    }),
  )
  await mov({
    tipo: 'BAIXA',
    unidades: [],
    saldos: [balde(borlaAzul, 'NOVA', 1, 'DISPONIVEL', prateleira)],
    motivoBaixa: 'AVARIA',
    motivo: 'Cortada ao abrir a caixa',
    fotoIds: [],
  })
  await mov(
    emSaldo(
      'MUDANCA_CONDICAO',
      [balde(jaboBranco, 'NOVA', 3, 'DISPONIVEL', caixa2)],
      { condicaoPara: 'USADA' },
      'Amarelado pelo armazenamento',
    ),
  )

  // ---- conferência final: o livro e as projeções precisam bater ----
  const consistencia = await verificarConsistencia(prisma)
  if (!consistencia.ok) {
    throw new Error(
      `O almoxarifado de exemplo ficou inconsistente: ${JSON.stringify(consistencia.divergencias.slice(0, 5))}`,
    )
  }

  const [nLocais, nFornecedores, nLotes, nUnidades, nMovimentos, nFotos, saldos] =
    await Promise.all([
      prisma.local.count(),
      prisma.fornecedor.count(),
      prisma.loteEntrada.count(),
      prisma.unidade.count(),
      prisma.movimento.count(),
      prisma.movimentoFoto.count(),
      prisma.saldo.aggregate({ _sum: { qtd: true } }),
    ])
  return {
    criado: true,
    locais: nLocais,
    fornecedores: nFornecedores,
    lotes: nLotes,
    unidades: nUnidades,
    pecasEmSaldo: saldos._sum.qtd ?? 0,
    movimentos: nMovimentos,
    fotos: nFotos,
    avisos,
  }
}
