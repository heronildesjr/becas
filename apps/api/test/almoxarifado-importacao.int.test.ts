import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  criarLocal,
  sessaoDe,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

interface Previa {
  hash: string
  totalLinhas: number
  validas: number
  invalidas: number
  resumo: { itens: number; unidades: number; pecasEmSaldo: number; custoTotal: number | null }
  jaImportado: { numero: number } | null
  problemasGerais: string[]
  linhas: {
    numero: number
    situacao: string
    erros: { coluna: string; mensagem: string }[]
    rotulo: string | null
  }[]
}
interface Erro {
  code: string
  details?: { path: string; message: string }[]
}

const CABECALHO = 'tipo;modelo;tamanho;cor;condicao;quantidade;codigo;local;custo'

describe('almoxarifado: importação por CSV', () => {
  let app: NestExpressApplication
  let c: Cenario
  let admin: string
  const prisma = () => app.get(PrismaService)
  const consulta = (extra = '') => `?tipo=LEGADO&data=2026-01-10${extra}`

  const enviar = (rota: 'previa' | '', texto: string, query = consulta(), token = admin) =>
    request(app.getHttpServer())
      .post(`/api/almoxarifado/lotes/importacao${rota === '' ? '' : `/${rota}`}${query}`)
      .set('Authorization', token)
      .set('Content-Type', 'text/csv')
      .send(texto)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    admin = await sessaoDe(app, 'ADMIN')
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const arquivo = (...linhas: string[]) => [CABECALHO, ...linhas].join('\n')
  const valido = arquivo(
    'Beca;Beca tradicional;M;Preta;Usada;1;AC-0412;Sala A;',
    'Beca;Beca tradicional;M;Preta;Seminova;2;;Sala A;85,00',
    'Capelo;Capelo padrão;M;Preto;Usada;40;;Sala B;12,50',
  )

  it('a prévia mostra o resumo e não grava nada', async () => {
    const res = await enviar('previa', valido)
    expect(res.status).toBe(200)
    const previa = res.body as Previa
    expect(previa).toMatchObject({
      totalLinhas: 3,
      validas: 3,
      invalidas: 0,
      jaImportado: null,
      problemasGerais: [],
      resumo: { itens: 3, unidades: 3, pecasEmSaldo: 40, custoTotal: 2 * 8500 + 40 * 1250 },
    })
    expect(previa.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(previa.linhas.map((l) => l.numero)).toEqual([2, 3, 4])
    expect(previa.linhas[0]?.rotulo).toBe('Beca tradicional M Preta')
    expect(await prisma().loteEntrada.count()).toBe(0)
    expect(await prisma().unidade.count()).toBe(0)
  })

  it('aceita ponto e vírgula, vírgula e tabulação, com cabeçalho com acento e apelidos', async () => {
    const base = [
      ['Tipo de peça', 'Modelo', 'Tamanho', 'Cor', 'Condição', 'Qtd', 'Local', 'Custo unitário'],
      ['Capelo', 'Capelo padrão', 'M', 'Preto', 'Usada', '5', 'Sala A', '10'],
    ]
    for (const separador of [';', ',', '\t']) {
      const texto = base.map((l) => l.join(separador)).join('\n')
      const previa = (await enviar('previa', texto)).body as Previa
      expect(previa, `separador ${JSON.stringify(separador)}`).toMatchObject({
        validas: 1,
        invalidas: 0,
        problemasGerais: [],
        resumo: { pecasEmSaldo: 5 },
      })
    }
  })

  it('cada erro de linha traz o número e a coluna', async () => {
    const texto = arquivo(
      'Beca;Beca tradicional;M;Preta;Usada;1;AC-0412;Sala A;',
      'Beca;Beca inexistente;M;Preta;Usada;1;;Sala A;',
      'Beca;Beca tradicional;M;Preta;Quase nova;1;;Sala A;',
      'Beca;Beca tradicional;M;Preta;Usada;0;;Sala A;',
      'Beca;Beca tradicional;M;Preta;Usada;1;B0000018;Sala A;',
      'Beca;Beca tradicional;M;Preta;Usada;1;AC-0412;Sala A;',
      'Beca;Beca tradicional;M;Preta;Usada;2;AC-0500;Sala A;',
      'Capelo;Capelo padrão;M;Preto;Usada;1;AC-0600;Sala A;',
      'Beca;Beca tradicional;M;Preta;;1;;Sala A;',
      'Beca;Beca tradicional;M;Preta;Usada;1;;Sala Z;',
      'Beca;Beca tradicional;M;Preta;Usada;1;;;',
      'Beca;Beca tradicional;M;Preta;Usada;1;;Sala A;abc',
    )
    const previa = (await enviar('previa', texto)).body as Previa
    expect(previa.validas).toBe(1)
    expect(previa.invalidas).toBe(11)
    const erros = previa.linhas
      .filter((l) => l.situacao === 'erro')
      .map((l) => [l.numero, l.erros[0]?.coluna])
    expect(erros).toEqual([
      [3, 'modelo'],
      [4, 'condicao'],
      [5, 'quantidade'],
      [6, 'codigo'],
      [7, 'codigo'],
      [8, 'quantidade'],
      [9, 'codigo'],
      [10, 'condicao'],
      [11, 'local'],
      [12, 'local'],
      [13, 'custo'],
    ])
    expect(previa.linhas.find((l) => l.numero === 3)?.erros[0]?.mensagem).toContain(
      'Cadastre no catálogo antes de importar',
    )
  })

  it('compra: condição vazia vale Nova e código não é aceito', async () => {
    const compra = arquivo(
      'Beca;Beca tradicional;M;Preta;;3;;Sala A;85,00',
      'Beca;Beca tradicional;M;Preta;;1;AC-1;Sala A;',
    )
    const previa = (await enviar('previa', compra, '?tipo=COMPRA&data=2026-01-10')).body as Previa
    expect(previa.validas).toBe(1)
    expect(previa.linhas.find((l) => l.numero === 3)?.erros[0]?.coluna).toBe('codigo')
    const ok = await enviar(
      '',
      arquivo('Beca;Beca tradicional;M;Preta;;3;;Sala A;85,00'),
      '?tipo=COMPRA&data=2026-01-10',
    )
    expect(ok.status).toBe(201)
    expect((await prisma().unidade.findMany()).map((u) => u.condicao)).toEqual([
      'NOVA',
      'NOVA',
      'NOVA',
    ])
  })

  it('local padrão vale para a linha sem local; cabeçalho ruim vira problema geral', async () => {
    const texto = arquivo('Beca;Beca tradicional;M;Preta;Usada;1;;;')
    const padrao = await enviar('previa', texto, consulta(`&localPadraoId=${c.salaB}`))
    expect((padrao.body as Previa).validas).toBe(1)
    const ruim = await enviar('previa', 'tipo;modelo;tamanho;preço\nBeca;Beca tradicional;M;10')
    expect((ruim.body as Previa).problemasGerais).toEqual([
      'Coluna não reconhecida: preço',
      'Falta a coluna: cor',
    ])
    const vazio = await enviar('previa', '   \n')
    expect(vazio.status).toBe(400)
    expect((vazio.body as Erro).details?.[0]?.path).toBe('arquivo')
  })

  it('a confirmação agrupa as linhas e grava lote, unidades e saldo', async () => {
    const res = await enviar(
      '',
      arquivo(
        'Beca;Beca tradicional;M;Preta;Usada;1;AC-0412;Sala A;',
        'Beca;Beca tradicional;M;Preta;Usada;1;AC-0413;Sala A;',
        'Beca;Beca tradicional;M;Preta;Seminova;1;;Sala A;85,00',
        'Beca;Beca tradicional;M;Preta;Seminova;2;;Sala A;85,00',
        'Capelo;Capelo padrão;M;Preto;Usada;10;;Sala B;',
        'Capelo;Capelo padrão;M;Preto;Usada;5;;Sala B;',
      ),
      consulta('&arquivoNome=acervo.csv&obs=Importado'),
    )
    expect(res.status).toBe(201)
    const lote = res.body as { numero: number; importado: boolean; totalItens: number; obs: string }
    expect(lote).toMatchObject({ importado: true, totalItens: 3, obs: 'Importado' })
    const unidades = await prisma().unidade.findMany({ orderBy: { codigo: 'asc' } })
    expect(unidades.map((u) => u.codigo).slice(0, 2)).toEqual(['AC-0412', 'AC-0413'])
    expect(unidades).toHaveLength(5)
    const saldo = await prisma().saldo.findFirstOrThrow({ where: { varianteId: c.quantidade } })
    expect(saldo.qtd).toBe(15)
    const gravado = await prisma().loteEntrada.findFirstOrThrow()
    expect(gravado.importacaoArquivo).toBe('acervo.csv')
    expect(gravado.importacaoHash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('tudo ou nada: uma linha inválida impede a importação inteira', async () => {
    const res = await enviar(
      '',
      arquivo(
        'Beca;Beca tradicional;M;Preta;Usada;1;;Sala A;',
        'Beca;Beca inexistente;M;Preta;Usada;1;;Sala A;',
      ),
    )
    expect(res.status).toBe(400)
    expect((res.body as Erro).code).toBe('VALIDACAO')
    expect((res.body as Erro).details?.[0]?.path).toBe('linhas.3.modelo')
    expect(await prisma().loteEntrada.count()).toBe(0)
    expect(await prisma().unidade.count()).toBe(0)
  })

  it('idempotência: o mesmo arquivo duas vezes dá um lote e um 409; BOM e CRLF não mudam o hash', async () => {
    const primeira = await enviar('', valido)
    expect(primeira.status).toBe(201)
    const numero = (primeira.body as { numero: number }).numero
    const segunda = await enviar('', valido)
    expect(segunda.status).toBe(409)
    expect((segunda.body as Erro).details?.[0]?.path).toBe('arquivo')
    expect((segunda.body as Erro).details?.[0]?.message).toContain(`lote ${numero}`)
    const outroEditor = `\uFEFF${valido.replace(/\n/g, '\r\n')}\r\n`
    const previa = (await enviar('previa', outroEditor)).body as Previa
    expect(previa.jaImportado).toMatchObject({ numero })
    expect((await enviar('', outroEditor)).status).toBe(409)
    expect(await prisma().loteEntrada.count()).toBe(1)
    // arquivo corrigido tem outro hash: é conferido de novo, linha a linha
    const corrigido = valido.replace('85,00', '90,00')
    const repetido = await enviar('', corrigido)
    expect(repetido.status).toBe(400) // o código AC-0412 já está numa unidade
    expect((repetido.body as Erro).details?.[0]?.path).toBe('linhas.2.codigo')
    // o mesmo código em forma de URL e com caixa baixa também é achado como já usado
    const comoUrl = arquivo(
      'Beca;Beca tradicional;M;Preta;Usada;1;https://exemplo.local/u/ac-0412;Sala A;',
    )
    const porUrl = await enviar('previa', comoUrl)
    expect((porUrl.body as Previa).linhas[0]?.erros[0]?.mensagem).toBe(
      'Já existe uma unidade com este código.',
    )
  })

  it('dois envios simultâneos do mesmo arquivo: um lote só', async () => {
    const texto = arquivo('Capelo;Capelo padrão;M;Preto;Usada;5;;Sala A;')
    const r = await Promise.all([enviar('', texto), enviar('', texto)])
    expect(r.map((x) => x.status).sort()).toEqual([201, 409])
    expect(await prisma().loteEntrada.count()).toBe(1)
    const saldo = await prisma().saldo.findFirstOrThrow({ where: { varianteId: c.quantidade } })
    expect(saldo.qtd).toBe(5)
  })

  it('o limite de itens e o de linhas acusam o arquivo', async () => {
    const muitos = Array.from(
      { length: 101 },
      (_, i) => `Capelo;Capelo padrão;M;Preto;Usada;1;;Sala A;${i + 1},00`,
    )
    const previa = (await enviar('previa', arquivo(...muitos))).body as Previa
    expect(previa.problemasGerais).toEqual([
      'O arquivo gera 101 itens; o limite é 100. Divida em dois arquivos.',
    ])
    const linhas = Array.from(
      { length: 2001 },
      () => 'Capelo;Capelo padrão;M;Preto;Usada;1;;Sala A;',
    )
    const res = await enviar('previa', arquivo(...linhas))
    expect(res.status).toBe(400)
    expect((res.body as Erro).details?.[0]?.path).toBe('arquivo')
  })

  it('local inativo e fornecedor inválido são recusados; corpo que não é texto dá 415', async () => {
    const inativo = await criarLocal(app, { nome: 'Sala velha', ativo: false })
    expect(inativo.id).toBeTruthy()
    const texto = arquivo('Beca;Beca tradicional;M;Preta;Usada;1;;Sala velha;')
    const previa = (await enviar('previa', texto)).body as Previa
    expect(previa.linhas[0]?.erros[0]).toMatchObject({ coluna: 'local' })
    const semFornecedor = await enviar(
      'previa',
      arquivo('Beca;Beca tradicional;M;Preta;;1;;Sala A;'),
      '?tipo=COMPRA&data=2026-01-10&fornecedorId=019a0000-0000-7000-8000-000000000000',
    )
    expect((semFornecedor.body as Previa).problemasGerais).toEqual(['Fornecedor não encontrado.'])
    const json = await request(app.getHttpServer())
      .post(`/api/almoxarifado/lotes/importacao/previa${consulta()}`)
      .set('Authorization', admin)
      .send({ a: 1 })
    expect(json.status).toBe(415)
  })

  it('arquivo acima de 1 MB é recusado e nada é gravado', async () => {
    const grande = arquivo(
      ...Array.from({ length: 25000 }, () => 'Capelo;Capelo padrão;M;Preto;Usada;1;;Sala A;12,50'),
    )
    expect(grande.length).toBeGreaterThan(1024 * 1024)
    const res = await enviar('', grande)
    expect(res.status).toBe(413)
    expect((res.body as Erro).code).toBe('VALIDACAO')
    expect(await prisma().loteEntrada.count()).toBe(0)
  })

  it('código no formato reservado do sistema é recusado na linha', async () => {
    const res = await enviar('', arquivo('Beca;Beca tradicional;M;Preta;Usada;1;B0000018;Sala A;'))
    expect(res.status).toBe(400)
    const detalhe = (res.body as Erro).details?.[0]
    expect(detalhe?.path).toBe('linhas.2.codigo')
    expect(detalhe?.message).toBe('Formato reservado aos códigos gerados pelo sistema')
  })

  it('local por caminho com ">" a partir da raiz', async () => {
    const arara = await criarLocal(app, { nome: 'Arara A', paiId: c.salaA })
    const ok = await enviar('', arquivo('Capelo;Capelo padrão;M;Preto;Usada;3;;sala a > ARARA a;'))
    expect(ok.status).toBe(201)
    const saldo = await prisma().saldo.findFirstOrThrow({ where: { localId: arara.id } })
    expect(saldo.qtd).toBe(3)
    const ruim = await enviar('', arquivo('Capelo;Capelo padrão;M;Preto;Usada;3;;Arara A;'))
    expect(ruim.status).toBe(400)
    expect((ruim.body as Erro).details?.[0]?.path).toBe('linhas.2.local')
  })

  it('só ADMIN e ALMOXARIFE importam', async () => {
    const atendente = await sessaoDe(app, 'ATENDENTE')
    expect((await enviar('previa', valido, consulta(), atendente)).status).toBe(403)
    expect((await enviar('', valido, consulta(), atendente)).status).toBe(403)
    const almoxarife = await sessaoDe(app, 'ALMOXARIFE')
    expect((await enviar('previa', valido, consulta(), almoxarife)).status).toBe(200)
  })
})
