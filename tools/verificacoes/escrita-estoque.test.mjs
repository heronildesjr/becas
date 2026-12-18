import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

// Guarda estática do estoque: só o AlmoxarifadoService (e o motor dele) escreve em unidade, saldo,
// saldo_fora e movimento, e ninguém altera ou apaga um movimento (o livro só recebe acréscimos).

const raiz = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..')
const PASTAS = [join(raiz, 'apps', 'api', 'src'), join(raiz, 'apps', 'api', 'prisma')]
const PULAR = new Set(['node_modules', 'dist', 'generated', 'migrations'])
const EXTENSAO = /\.(ts|mts|cts|js|mjs|cjs)$/

// Os dois lugares onde a escrita é permitida (caminhos relativos à raiz, com barra).
const PODE_ESCREVER = [
  'apps/api/src/almoxarifado/almoxarifado.service.ts',
  'apps/api/src/almoxarifado/motor/',
]

// `\b` depois do nome: `movimento_foto` e `movimentoFoto` não são o livro.
const TABELAS = '(unidade|saldo_fora|saldo|movimento)'
const ALVO_SQL = `(?:ONLY\\s+)?(?:"?public"?\\.)?"?${TABELAS}"?\\b`
const ESCRITA_PRISMA = /\.(unidade|saldo|saldoFora|movimento)\.(create|update|upsert|delete)\w*/g
// escrita aninhada: `movimentos: { create: ... }` dentro de outro create ou update
const ESCRITA_ANINHADA =
  /\b(unidades|saldos|saldosFora|movimentos)\s*:\s*\{\s*(create|createMany|connectOrCreate|upsert|update|updateMany|delete|deleteMany|set|connect|disconnect)\b/g
const ESCRITA_SQL = new RegExp(
  `\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM|MERGE\\s+INTO|TRUNCATE(?:\\s+TABLE)?)\\s+${ALVO_SQL}`,
  'gi',
)
// SQL cru montado por texto escapa do exame acima: só o motor pode usar
const SQL_CRU_DE_TEXTO = /\$(executeRawUnsafe|queryRawUnsafe)\b/g
const MUTACAO_DO_LIVRO_PRISMA = /\.movimento\.(update|upsert|delete)\w*/g
const MUTACAO_DO_LIVRO_SQL =
  /\b(?:UPDATE|DELETE\s+FROM|MERGE\s+INTO)\s+(?:ONLY\s+)?(?:"?public"?\.)?"?movimento"?\b/gi
const PADROES_DE_ESCRITA = [ESCRITA_PRISMA, ESCRITA_ANINHADA, ESCRITA_SQL, SQL_CRU_DE_TEXTO]

function listar(pasta) {
  const achados = []
  let entradas
  try {
    entradas = readdirSync(pasta, { withFileTypes: true })
  } catch {
    return achados
  }
  for (const entrada of entradas) {
    if (PULAR.has(entrada.name)) continue
    const caminho = join(pasta, entrada.name)
    if (entrada.isDirectory()) achados.push(...listar(caminho))
    else if (EXTENSAO.test(entrada.name) && statSync(caminho).isFile()) achados.push(caminho)
  }
  return achados
}

const relativo = (caminho) => relative(raiz, caminho).split(sep).join('/')
const permitido = (caminho) => PODE_ESCREVER.some((p) => relativo(caminho).startsWith(p))

function ocorrencias(texto, padroes) {
  return padroes.flatMap((padrao) => [...texto.matchAll(padrao)].map((m) => m[0].trim()))
}

const arquivos = PASTAS.flatMap(listar)

test('a varredura enxerga o motor e o resto da API (senão a guarda passaria no vazio)', () => {
  const nomes = arquivos.map(relativo)
  assert.ok(nomes.length > 30, `poucos arquivos varridos: ${nomes.length}`)
  assert.ok(nomes.includes('apps/api/src/almoxarifado/almoxarifado.service.ts'))
  assert.ok(nomes.includes('apps/api/src/almoxarifado/motor/aplicar.ts'))
  assert.ok(nomes.includes('apps/api/src/almoxarifado/locais.service.ts'))
})

test('o padrão acusa escrita no estoque (amostras proibidas)', () => {
  const amostras = [
    'await tx.unidade.update({ where: { id } })',
    'this.prisma.saldo.upsert({})',
    'db.saldoFora.createMany({ data })',
    'tx.movimento.createManyAndReturn({ data })',
    'prisma.unidade.deleteMany()',
    'await tx.$executeRaw`UPDATE unidade SET status = 1`',
    'await tx.$executeRaw(Prisma.sql`INSERT INTO saldo (a) VALUES (1)`)',
    'DELETE FROM "saldo_fora" WHERE true',
    'TRUNCATE movimento',
    'UPDATE ONLY unidade SET status = 1',
    'UPDATE ONLY public.saldo SET qtd = 1',
    'UPDATE "public"."unidade" SET a = 1',
    'DELETE FROM ONLY saldo_fora',
    'INSERT INTO public.movimento (a) VALUES (1)',
    'MERGE INTO saldo AS s USING x ON true WHEN MATCHED THEN UPDATE SET qtd = 1',
    'TRUNCATE TABLE ONLY movimento',
    'tx.loteItem.update({ data: { unidades: { create: { codigo: "A" } } } })',
    'tx.variante.update({ data: { movimentos: { createMany: { data: [] } } } })',
    'tx.variante.update({ data: { saldos: { upsert: { where: {}, create: {}, update: {} } } } })',
    'tx.local.update({ data: { unidades: { update: { where: {}, data: {} } } } })',
    'tx.variante.update({ data: { saldosFora: { delete: { id: 1 } } } })',
    'tx.variante.update({ data: { unidades: { connectOrCreate: { where: {}, create: {} } } } })',
    'await tx.$executeRawUnsafe(`UPDATE ${tabela} SET a = 1`)',
    'await prisma.$queryRawUnsafe(sql)',
  ]
  for (const amostra of amostras) {
    assert.ok(
      ocorrencias(amostra, PADROES_DE_ESCRITA).length > 0,
      `o padrão não acusou: ${amostra}`,
    )
  }
  assert.ok(ocorrencias('tx.movimento.update({})', [MUTACAO_DO_LIVRO_PRISMA]).length > 0)
  for (const amostra of [
    'UPDATE movimento SET qtd = 1',
    'UPDATE ONLY movimento SET qtd = 1',
    'DELETE FROM public.movimento',
    'UPDATE "public"."movimento" SET a = 1',
    'MERGE INTO movimento m USING x ON true WHEN MATCHED THEN DELETE',
  ]) {
    assert.ok(ocorrencias(amostra, [MUTACAO_DO_LIVRO_SQL]).length > 0, `não acusou: ${amostra}`)
  }
})

test('o padrão deixa passar leituras e as tabelas vizinhas', () => {
  const amostras = [
    'await tx.unidade.findMany({})',
    'await tx.saldo.aggregate({ _sum: { qtd: true } })',
    'db.movimento.count()',
    'tx.movimentoFoto.createMany({ data })',
    'INSERT INTO movimento_foto (a) VALUES (1)',
    'SELECT * FROM unidade WHERE id = $1 FOR UPDATE',
    'tx.local.update({})',
    'tx.loteEntrada.create({})',
    'select: { unidades: { select: { id: true } } }',
    'where: { movimentos: { some: { tipo: "BAIXA" } } }',
    'UPDATE movimento_foto SET ordem = 1',
    'UPDATE unidade_extra SET a = 1',
    'await tx.$queryRaw`SELECT 1`',
  ]
  for (const amostra of amostras) {
    assert.deepEqual(ocorrencias(amostra, PADROES_DE_ESCRITA), [], `falso positivo: ${amostra}`)
  }
})

test('o motor escreve de fato (a guarda reconhece os usos permitidos)', () => {
  const doMotor = arquivos.filter(permitido)
  assert.ok(doMotor.length >= 4, 'o motor deveria ter pelo menos 4 arquivos')
  const total = doMotor.flatMap((a) =>
    ocorrencias(readFileSync(a, 'utf8'), [ESCRITA_PRISMA, ESCRITA_SQL]),
  )
  assert.ok(
    total.length >= 5,
    `o motor deveria escrever em unidade, saldo e movimento: ${total.length}`,
  )
})

test('nenhum arquivo fora do motor escreve em unidade, saldo, saldo_fora ou movimento', () => {
  const violacoes = []
  for (const arquivo of arquivos) {
    if (permitido(arquivo)) continue
    const achados = ocorrencias(readFileSync(arquivo, 'utf8'), PADROES_DE_ESCRITA)
    for (const achado of achados) violacoes.push(`${relativo(arquivo)}: ${achado}`)
  }
  assert.deepEqual(violacoes, [], `escrita no estoque fora do motor:\n${violacoes.join('\n')}`)
})

test('em arquivo nenhum existe update ou delete de movimento (o livro só recebe acréscimos)', () => {
  const violacoes = []
  for (const arquivo of arquivos) {
    const achados = ocorrencias(readFileSync(arquivo, 'utf8'), [
      MUTACAO_DO_LIVRO_PRISMA,
      MUTACAO_DO_LIVRO_SQL,
    ])
    for (const achado of achados) violacoes.push(`${relativo(arquivo)}: ${achado}`)
  }
  assert.deepEqual(violacoes, [], `movimento alterado ou apagado:\n${violacoes.join('\n')}`)
})
