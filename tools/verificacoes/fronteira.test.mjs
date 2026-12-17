import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const raiz = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..')
const esteArquivo = fileURLToPath(import.meta.url)

// O padrão é montado por concatenação para este arquivo não se autoacusar.
const PROIBIDO = new RegExp(['foto' + 'uni', 'foto' + 'manager', 'photo' + 'rf'].join('|'), 'i')

const PASTAS = ['apps', 'packages', 'deploy', 'tools', 'scripts']
const ARQUIVOS_RAIZ = [
  '.env.example',
  'package.json',
  'pnpm-workspace.yaml',
  '.npmrc',
  'tsconfig.base.json',
  'eslint.config.mjs',
  '.prettierrc.json',
  '.prettierignore',
  '.editorconfig',
  '.gitattributes',
  '.gitignore',
]
const PULAR = new Set(['node_modules', 'dist', 'generated', 'coverage'])
const BINARIOS = /\.(png|jpe?g|gif|ico|webp|woff2?|ttf|eot|zip|lock)$/i

function existe(caminho) {
  try {
    statSync(caminho)
    return true
  } catch {
    return false
  }
}

function listar(pasta) {
  if (!existe(pasta)) return []
  const achados = []
  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    if (PULAR.has(entrada.name)) continue
    const caminho = join(pasta, entrada.name)
    if (entrada.isDirectory()) achados.push(...listar(caminho))
    else if (!BINARIOS.test(entrada.name) && entrada.name !== 'pnpm-lock.yaml')
      achados.push(caminho)
  }
  return achados
}

test('o código e as configs não citam sistemas externos fora da fronteira', () => {
  const arquivos = [
    ...PASTAS.flatMap((p) => listar(join(raiz, p))),
    ...ARQUIVOS_RAIZ.map((a) => join(raiz, a)).filter(existe),
  ].filter((a) => resolve(a) !== esteArquivo)

  assert.ok(arquivos.length > 0, 'a varredura não encontrou nenhum arquivo')

  const violacoes = []
  for (const arquivo of arquivos) {
    const linhas = readFileSync(arquivo, 'utf8').split('\n')
    linhas.forEach((linha, i) => {
      if (PROIBIDO.test(linha)) violacoes.push(`${relative(raiz, arquivo)}:${i + 1}`)
    })
    if (PROIBIDO.test(basename(arquivo))) violacoes.push(relative(raiz, arquivo))
  }
  assert.deepEqual(violacoes, [], `referências proibidas em: ${violacoes.join(', ')}`)
})
