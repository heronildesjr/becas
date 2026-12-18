import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

// Guarda estática da disponibilidade: só o módulo disponibilidade escreve em reserva,
// alocacao_unidade e demanda_negada, e o almoxarifado não depende dele (a reserva não mexe no
// estoque físico, e o estoque físico não sabe de reserva).

const raiz = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..')
const PASTAS = [join(raiz, 'apps', 'api', 'src'), join(raiz, 'apps', 'api', 'prisma')]
const PULAR = new Set(['node_modules', 'dist', 'generated', 'migrations'])
const EXTENSAO = /\.(ts|mts|cts|js|mjs|cjs)$/
const PODE_ESCREVER = 'apps/api/src/disponibilidade/'

const TABELAS = '(reserva|alocacao_unidade|demanda_negada)'
const ALVO_SQL = `(?:ONLY\\s+)?(?:"?public"?\\.)?"?${TABELAS}"?\\b`
const ESCRITA_PRISMA =
  /\.(reserva|alocacaoUnidade|demandaNegada)\.(create|update|upsert|delete)\w*/g
const ESCRITA_ANINHADA =
  /\b(reservas|alocacoes|demandasNegadas)\s*:\s*\{\s*(create|createMany|connectOrCreate|upsert|update|updateMany|delete|deleteMany|set|connect|disconnect)\b/g
const ESCRITA_SQL = new RegExp(
  `\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM|MERGE\\s+INTO|TRUNCATE(?:\\s+TABLE)?)\\s+${ALVO_SQL}`,
  'gi',
)
const PADROES = [ESCRITA_PRISMA, ESCRITA_ANINHADA, ESCRITA_SQL]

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
const ocorrencias = (texto) =>
  PADROES.flatMap((padrao) => [...texto.matchAll(padrao)].map((m) => m[0].trim()))
const arquivos = PASTAS.flatMap(listar)

test('o padrão acusa escrita nas tabelas da disponibilidade e deixa passar leituras', () => {
  for (const amostra of [
    'tx.reserva.createManyAndReturn({ data })',
    'tx.alocacaoUnidade.updateMany({})',
    'db.demandaNegada.create({ data })',
    'UPDATE reserva SET ativa = false',
    'INSERT INTO "public"."alocacao_unidade" (a) VALUES (1)',
    'DELETE FROM demanda_negada',
    'tx.variante.update({ data: { reservas: { create: {} } } })',
  ]) {
    assert.ok(ocorrencias(amostra).length > 0, `não acusou: ${amostra}`)
  }
  for (const amostra of [
    'tx.reserva.findMany({})',
    'SELECT * FROM reserva r WHERE r.ativa',
    'where: { reservas: { some: { ativa: true } } }',
    'UPDATE reserva_extra SET a = 1',
  ]) {
    assert.deepEqual(ocorrencias(amostra), [], `falso positivo: ${amostra}`)
  }
})

test('o módulo da disponibilidade escreve de fato (a guarda não passa no vazio)', () => {
  const doModulo = arquivos.filter((a) => relativo(a).startsWith(PODE_ESCREVER))
  assert.ok(doModulo.length >= 3, `poucos arquivos do módulo: ${doModulo.length}`)
  const total = doModulo.flatMap((a) => ocorrencias(readFileSync(a, 'utf8')))
  assert.ok(total.length >= 3, `o módulo deveria escrever nas três tabelas: ${total.length}`)
})

test('nenhum arquivo fora do módulo escreve em reserva, alocacao_unidade ou demanda_negada', () => {
  const violacoes = []
  for (const arquivo of arquivos) {
    if (relativo(arquivo).startsWith(PODE_ESCREVER)) continue
    for (const achado of ocorrencias(readFileSync(arquivo, 'utf8'))) {
      violacoes.push(`${relativo(arquivo)}: ${achado}`)
    }
  }
  assert.deepEqual(violacoes, [], `escrita fora da disponibilidade:\n${violacoes.join('\n')}`)
})

test('o almoxarifado não importa a disponibilidade', () => {
  const violacoes = arquivos
    .filter((a) => relativo(a).startsWith('apps/api/src/almoxarifado/'))
    .filter((a) => /from\s+['"][^'"]*\/disponibilidade\b/.test(readFileSync(a, 'utf8')))
    .map(relativo)
  assert.deepEqual(violacoes, [])
})
