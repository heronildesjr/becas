// Capturas de tela para a crítica de UI da fase: login, shell, início e usuários,
// em 1440 e 390 de largura, nos temas claro e escuro. As credenciais vêm do .env
// em tempo de execução e nunca são impressas.
//
// Uso (com api e admin no ar): pnpm capturas [urlBase]
// Papéis extras (opcional): CRITICA_ALMOXARIFE_EMAIL/SENHA e CRITICA_ATENDENTE_EMAIL/SENHA.
import { mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
try {
  process.loadEnvFile(join(raiz, '.env'))
} catch {
  // Sem .env: as variáveis podem vir do ambiente.
}

const base = process.argv[2] ?? `http://127.0.0.1:${process.env.ADMIN_PORT ?? '4711'}`
const saida = join(raiz, 'docs', 'criticas', 'capturas', 'F0')

const LARGURAS = [
  { nome: '1440', largura: 1440, altura: 900 },
  { nome: '390', largura: 390, altura: 844 },
]
const TEMAS = ['claro', 'escuro']

const PAPEIS_EXTRAS = [
  { rotulo: 'almoxarife', email: 'CRITICA_ALMOXARIFE_EMAIL', senha: 'CRITICA_ALMOXARIFE_SENHA' },
  { rotulo: 'atendente', email: 'CRITICA_ATENDENTE_EMAIL', senha: 'CRITICA_ATENDENTE_SENHA' },
]

let total = 0

function exigir(chave) {
  const valor = process.env[chave]
  if (!valor) throw new Error(`Variável ${chave} ausente no .env`)
  return valor
}

async function pausa(page, ms = 350) {
  await page.waitForTimeout(ms)
}

/** Aplica largura e tema sem recarregar a página (o tema segue o esquema do sistema). */
async function ajustar(page, largura, tema) {
  await page.setViewportSize({ width: largura.largura, height: largura.altura })
  await page.emulateMedia({
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  })
  await pausa(page)
}

async function capturar(page, nome, largura, tema, opcoes = {}) {
  const arquivo = join(saida, `${nome}-${largura.nome}-${tema}.png`)
  await page.screenshot({ path: arquivo, ...opcoes })
  total += 1
}

async function paraCadaVariacao(page, aoCapturar) {
  for (const largura of LARGURAS) {
    for (const tema of TEMAS) {
      await ajustar(page, largura, tema)
      await aoCapturar(largura, tema)
    }
  }
}

async function entrar(page, email, senha) {
  await page.goto(`${base}/login`)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
  const chegou = await page
    .waitForSelector('main#conteudo', { timeout: 15_000 })
    .then(() => true)
    .catch(() => false)
  if (!chegou) {
    throw new Error('Login não concluiu (credencial recusada ou limite de tentativas por minuto).')
  }
}

async function carregar(page, caminho) {
  await page.goto(`${base}${caminho}`)
  await page.waitForSelector('main#conteudo')
  await page.waitForLoadState('networkidle')
}

async function telasLogin(browser) {
  const contexto = await browser.newContext()
  const page = await contexto.newPage()
  await page.goto(`${base}/login`)
  await page.getByRole('heading', { name: 'Entrar' }).waitFor()
  await paraCadaVariacao(page, (largura, tema) => capturar(page, 'login', largura, tema))
  await contexto.close()
}

async function telasShell(page, sufixo) {
  const nome = (tela) => (sufixo ? `${tela}-${sufixo}` : tela)

  await carregar(page, '/')
  await paraCadaVariacao(page, (largura, tema) => capturar(page, nome('inicio'), largura, tema))

  // Shell com a navegação à mostra: grupo aberto e menu da conta no desktop, menu em Sheet no celular.
  for (const largura of LARGURAS) {
    for (const tema of TEMAS) {
      await carregar(page, '/')
      await ajustar(page, largura, tema)
      if (largura.largura >= 768) {
        const grupo = page.getByRole('button', { name: 'Administração' })
        if ((await grupo.count()) > 0) await grupo.click()
        await page.getByRole('button', { name: 'Menu da conta' }).click()
      } else {
        await page.getByRole('button', { name: 'Abrir o menu' }).click()
      }
      await pausa(page)
      await capturar(page, nome('shell'), largura, tema)
      await page.keyboard.press('Escape')
    }
  }
}

async function telasUsuarios(page) {
  await carregar(page, '/usuarios')
  await page.getByRole('heading', { name: 'Usuários' }).waitFor()
  await pausa(page, 600)
  await paraCadaVariacao(page, (largura, tema) => capturar(page, 'usuarios', largura, tema))
}

async function sessao(browser, email, senha, aoEntrar) {
  const contexto = await browser.newContext()
  const page = await contexto.newPage()
  await entrar(page, email, senha)
  await aoEntrar(page)
  await contexto.close()
}

rmSync(saida, { recursive: true, force: true })
mkdirSync(saida, { recursive: true })

const browser = await chromium.launch()
try {
  await telasLogin(browser)

  await sessao(browser, exigir('SEED_ADMIN_EMAIL'), exigir('SEED_ADMIN_SENHA'), async (page) => {
    await telasShell(page, '')
    await telasUsuarios(page)
  })

  for (const papel of PAPEIS_EXTRAS) {
    const email = process.env[papel.email]
    const senha = process.env[papel.senha]
    if (!email || !senha) {
      console.log(`Papel ${papel.rotulo} sem credencial no .env: capturas puladas.`)
      continue
    }
    await sessao(browser, email, senha, (page) => telasShell(page, papel.rotulo))
  }
} finally {
  await browser.close()
}

console.log(`${total} capturas geradas em ${saida}`)
