import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

// Guarda estática do pacote de produção (deploy/). O ensaio do runbook roda com Docker; aqui ficam
// as regras que não podem regredir sem ninguém perceber.

const raiz = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..')
const deploy = join(raiz, 'deploy')
const ler = (...partes) => readFileSync(join(deploy, ...partes), 'utf8')

const compose = ler('compose.prod.yml')

/** Nomes dos serviços: chaves com dois espaços de recuo dentro do bloco `services:`. */
function servicos(texto) {
  const bloco = texto.slice(texto.indexOf('\nservices:\n'), texto.indexOf('\nnetworks:\n'))
  return [...bloco.matchAll(/^ {2}([a-z][a-z0-9-]*):\s*$/gm)].map((m) => m[1])
}

/** Trecho de um serviço, da linha do nome até o próximo serviço. */
function trechoDo(texto, nome) {
  const inicio = texto.indexOf(`\n  ${nome}:\n`)
  const resto = texto.slice(inicio + 1)
  const fim = resto.slice(1).search(/\n {2}[a-z][a-z0-9-]*:\s*\n|\n[a-z]/)
  return fim === -1 ? resto : resto.slice(0, fim + 1)
}

test('o compose de produção não publica porta nenhuma no host', () => {
  assert.doesNotMatch(compose, /^\s*ports:/m)
  assert.doesNotMatch(ler('compose.borda-rede.yml'), /^\s*ports:/m)
  // a variante de loopback publica, mas só em 127.0.0.1
  const loopback = ler('compose.borda-loopback.yml')
  for (const [, porta] of loopback.matchAll(/^\s*-\s*'([^']+)'/gm)) {
    assert.match(porta, /^127\.0\.0\.1:/, `porta fora do loopback: ${porta}`)
  }
})

test('todo serviço tem log com rotação, e os de longa duração têm healthcheck', () => {
  const nomes = servicos(compose)
  assert.deepEqual(nomes, ['postgres', 'minio', 'migrar', 'api', 'web', 'backup'])
  for (const nome of nomes) {
    const trecho = trechoDo(compose, nome)
    assert.match(trecho, /logging: \*log/, `${nome} sem logging`)
  }
  assert.match(compose, /max-size: 10m/)
  // api, web e backup têm o healthcheck na imagem (Dockerfile); postgres e minio no compose
  for (const nome of ['postgres', 'minio']) {
    assert.match(trechoDo(compose, nome), /healthcheck:/, `${nome} sem healthcheck`)
  }
  assert.equal(ler('Dockerfile').match(/^HEALTHCHECK /gm)?.length, 2)
  assert.match(ler('backup', 'Dockerfile'), /^HEALTHCHECK /m)
})

test('o projeto Compose se chama becas e não fixa domínio', () => {
  assert.match(compose, /^name: becas$/m)
  assert.doesNotMatch(compose, /https?:\/\/(?!minio:|postgres:)[a-z0-9.-]+\.[a-z]{2,}/i)
})

test('toda variável usada pelos compose de produção está no modelo do .env', () => {
  const modelo = ler('producao.env.example')
  const textos = [compose, ler('compose.borda-rede.yml'), ler('compose.borda-loopback.yml')]
  const usadas = new Set(
    textos.flatMap((t) => [...t.matchAll(/\$\{([A-Z_][A-Z0-9_]*)/g)].map((m) => m[1])),
  )
  assert.ok(usadas.size > 10)
  for (const nome of usadas) {
    assert.match(modelo, new RegExp(`^#? ?${nome}=`, 'm'), `${nome} falta em producao.env.example`)
  }
})

test('os scripts de backup são bash com fim de linha LF', () => {
  const scripts = readdirSync(join(deploy, 'backup')).filter((n) => n.endsWith('.sh'))
  assert.ok(scripts.length >= 6)
  for (const nome of scripts) {
    const texto = ler('backup', nome)
    assert.ok(texto.startsWith('#!/usr/bin/env bash\n'), `${nome}: shebang`)
    assert.ok(!texto.includes('\r'), `${nome}: CRLF`)
  }
  // todo script copiado para a imagem existe, e todo script existente é copiado
  const copiados = ler('backup', 'Dockerfile').match(/^COPY .*?(\S+\.sh(?: \S+\.sh)*) \/usr/m)
  assert.ok(copiados)
  assert.deepEqual(copiados[0].match(/\S+\.sh/g).sort(), [...scripts].sort())
})
