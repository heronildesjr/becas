// Capturas da crítica geral do admin (F4): todas as rotas, em 1440 e 390, temas claro e escuro,
// pelos três papéis. Página inteira em cada captura. As credenciais vêm do .env em tempo de
// execução e nunca são impressas. Nenhuma cena grava dados: todo POST, PUT, PATCH e DELETE fora de
// /api/auth é abortado no contexto do navegador.
//
// Uso (com api e admin no ar): node scripts/capturas-geral.mjs [urlBase]
// Saída: docs/criticas/capturas/F4 (ou CAPTURAS_FASE).
// CAPTURAS_PAPEIS: admin,almoxarife,atendente (padrão: os três). Serve para rodar por partes e
// respeitar o limite de renovação de sessão.
import { mkdirSync } from 'node:fs'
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
const fase = process.env.CAPTURAS_FASE ?? 'F4'
const saida = join(raiz, 'docs', 'criticas', 'capturas', fase)
const papeisPedidos = (process.env.CAPTURAS_PAPEIS ?? 'admin,almoxarife,atendente')
  .split(',')
  .map((p) => p.trim())
  .filter(Boolean)

const LARGURAS = [
  { nome: '1440', largura: 1440, altura: 900 },
  { nome: '390', largura: 390, altura: 844 },
]
const TEMAS = ['claro', 'escuro']

const PAPEIS = {
  admin: { email: 'SEED_ADMIN_EMAIL', senha: 'SEED_ADMIN_SENHA' },
  almoxarife: { email: 'CRITICA_ALMOXARIFE_EMAIL', senha: 'CRITICA_ALMOXARIFE_SENHA' },
  atendente: { email: 'CRITICA_ATENDENTE_EMAIL', senha: 'CRITICA_ATENDENTE_SENHA' },
}

let total = 0
const falhas = []

async function pausa(page, ms = 350) {
  await page.waitForTimeout(ms)
}

async function ajustar(page, largura, tema) {
  await page.setViewportSize({ width: largura.largura, height: largura.altura })
  await page.emulateMedia({
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  })
  await pausa(page)
}

// Cada carga completa renova a sessão (refresh limitado por minuto): espera a janela esvaziar.
const cargas = []
async function respeitarLimite(page) {
  const agora = Date.now()
  while (cargas.length > 0 && agora - cargas[0] > 60_000) cargas.shift()
  if (cargas.length >= 24) {
    await page.waitForTimeout(61_000 - (agora - cargas[0]))
    cargas.length = 0
  }
  cargas.push(Date.now())
}

async function carregar(page, caminho) {
  await respeitarLimite(page)
  await page.goto(`${base}${caminho}`)
  await page.waitForSelector('main#conteudo', { timeout: 15_000 })
  await page.waitForLoadState('networkidle')
  await pausa(page, 500)
}

async function capturar(page, nome, largura, tema, inteira = true) {
  await page.screenshot({
    path: join(saida, `${nome}-${largura.nome}-${tema}.png`),
    fullPage: inteira,
  })
  total += 1
}

/** Carrega uma vez, prepara e captura nas quatro variações. */
async function cena(page, nome, caminho, { preparar, recarregar = false, inteira = true } = {}) {
  try {
    if (!caminho) throw new Error('sem caminho (registro não encontrado no banco)')
    await carregar(page, caminho)
    for (const largura of LARGURAS) {
      for (const tema of TEMAS) {
        if (recarregar) await carregar(page, caminho)
        await ajustar(page, largura, tema)
        if (preparar) await preparar(largura)
        await pausa(page, 300)
        await capturar(page, nome, largura, tema, inteira)
        await page.keyboard.press('Escape').catch(() => undefined)
      }
    }
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message.split('\n')[0] : 'erro desconhecido'
    falhas.push(`${nome}: ${mensagem}`)
    console.log(`Cena ${nome} falhou: ${mensagem}`)
  }
}

async function hrefDoPrimeiro(page, caminho, seletor) {
  try {
    await carregar(page, caminho)
    await page.waitForSelector(seletor, { state: 'attached', timeout: 10_000 })
    return await page.locator(seletor).first().getAttribute('href')
  } catch {
    console.log(`Sem item para ${seletor} em ${caminho}`)
    return null
  }
}

async function entrar(page, email, senha) {
  await page.goto(`${base}/login`)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForSelector('main#conteudo', { timeout: 15_000 })
}

/** Abre todos os grupos do menu (desktop) ou o menu em Sheet (celular). */
async function abrirMenu(page, largura) {
  const escopo = largura.largura >= 768 ? page : page.getByRole('dialog')
  if (largura.largura < 768) {
    await page.getByRole('button', { name: 'Abrir o menu' }).click()
    await escopo.waitFor()
  }
  for (const rotulo of ['Catálogo', 'Almoxarifado', 'Estoque', 'Administração']) {
    const grupo = escopo.getByRole('button', { name: rotulo, exact: true })
    if (
      (await grupo.count()) > 0 &&
      (await grupo.first().getAttribute('aria-expanded')) === 'false'
    ) {
      await grupo.first().click()
    }
  }
}

const LINK_ENTRADA =
  'a[href^="/almoxarifado/entradas/"]:not([href$="/nova"]):not([href$="/importar"])'

async function rotasAdmin(page, prefixo) {
  const n = (s) => `${prefixo}-${s}`
  await cena(page, n('menu'), '/', {
    recarregar: true,
    inteira: false,
    preparar: (largura) => abrirMenu(page, largura),
  })
  await cena(page, n('busca'), '/', {
    recarregar: true,
    inteira: false,
    preparar: async () => {
      await page.keyboard.press('Control+k')
      await page.getByPlaceholder(/Buscar/).fill('azul')
      await page.waitForLoadState('networkidle')
      await pausa(page, 600)
    },
  })
  await cena(page, n('inicio'), '/')
  // Catálogo
  await cena(page, n('grades'), '/catalogo/grades')
  await cena(page, n('tipos'), '/catalogo/tipos')
  await cena(page, n('modelos'), '/catalogo/modelos')
  await cena(page, n('variantes'), '/catalogo/variantes')
  await cena(page, n('kits'), '/catalogo/kits')
  const kit = await hrefDoPrimeiro(
    page,
    '/catalogo/kits',
    'a[href^="/catalogo/kits/"]:not([href$="/novo"])',
  )
  await cena(page, n('kit'), kit)
  await cena(page, n('kit-novo'), '/catalogo/kits/novo')
  // Almoxarifado
  await cena(page, n('unidades'), '/almoxarifado/unidades')
  const unidade = await hrefDoPrimeiro(
    page,
    '/almoxarifado/unidades',
    'a[href^="/almoxarifado/unidades/"]',
  )
  await cena(page, n('unidade'), unidade)
  await cena(page, n('saldos'), '/almoxarifado/saldos')
  const saldo = await hrefDoPrimeiro(
    page,
    '/almoxarifado/saldos',
    'a[href^="/almoxarifado/saldos/"]',
  )
  await cena(page, n('saldo'), saldo)
  await cena(page, n('movimentacao'), '/almoxarifado/movimentacao')
  await cena(page, n('entradas'), '/almoxarifado/entradas')
  const entrada = await hrefDoPrimeiro(page, '/almoxarifado/entradas', LINK_ENTRADA)
  await cena(page, n('entrada'), entrada)
  await cena(page, n('entrada-nova'), '/almoxarifado/entradas/nova')
  await cena(page, n('entrada-importar'), '/almoxarifado/entradas/importar')
  await cena(page, n('locais'), '/almoxarifado/locais')
  await cena(page, n('fornecedores'), '/almoxarifado/fornecedores')
  await cena(page, n('reavaliacao'), '/almoxarifado/reavaliacao')
  await cena(
    page,
    n('etiquetas'),
    entrada
      ? `/almoxarifado/etiquetas?loteId=${entrada.split('/').pop()}`
      : '/almoxarifado/etiquetas',
  )
  await cena(page, n('etiquetas-vazia'), '/almoxarifado/etiquetas')
  // Estoque
  await cena(page, n('painel'), '/estoque/painel')
  await cena(page, n('painel-acervo'), '/estoque/painel?aba=acervo')
  await cena(page, n('painel-movimento'), '/estoque/painel?aba=movimento')
  await cena(page, n('painel-inventario'), '/estoque/painel?aba=inventario')
  await cena(page, n('inventarios'), '/estoque/inventarios')
  const inventario = await hrefDoPrimeiro(
    page,
    '/estoque/inventarios',
    'a[href^="/estoque/inventarios/"]',
  )
  await cena(page, n('inventario'), inventario)
  await cena(page, n('alertas'), '/estoque/alertas')
  // Administração e bordas
  await cena(page, n('usuarios'), '/usuarios')
  await cena(page, n('nao-encontrada'), '/nao-existe')
}

async function rotasAlmoxarife(page, prefixo) {
  const n = (s) => `${prefixo}-${s}`
  await cena(page, n('menu'), '/', {
    recarregar: true,
    inteira: false,
    preparar: (largura) => abrirMenu(page, largura),
  })
  await cena(page, n('inicio'), '/')
  await cena(page, n('painel'), '/estoque/painel')
  await cena(page, n('inventarios'), '/estoque/inventarios')
  const inventario = await hrefDoPrimeiro(
    page,
    '/estoque/inventarios',
    'a[href^="/estoque/inventarios/"]',
  )
  await cena(page, n('inventario'), inventario)
  await cena(page, n('kits'), '/catalogo/kits')
  await cena(page, n('usuarios'), '/usuarios')
}

async function rotasAtendente(page, prefixo) {
  const n = (s) => `${prefixo}-${s}`
  await cena(page, n('menu'), '/', {
    recarregar: true,
    inteira: false,
    preparar: (largura) => abrirMenu(page, largura),
  })
  await cena(page, n('inicio'), '/')
  await cena(page, n('variantes'), '/catalogo/variantes')
  const kit = await hrefDoPrimeiro(
    page,
    '/catalogo/kits',
    'a[href^="/catalogo/kits/"]:not([href$="/novo"])',
  )
  await cena(page, n('kit'), kit)
  await cena(page, n('unidades'), '/almoxarifado/unidades')
  const unidade = await hrefDoPrimeiro(
    page,
    '/almoxarifado/unidades',
    'a[href^="/almoxarifado/unidades/"]',
  )
  await cena(page, n('unidade'), unidade)
  await cena(page, n('saldos'), '/almoxarifado/saldos')
  await cena(page, n('locais'), '/almoxarifado/locais')
  await cena(page, n('painel'), '/estoque/painel')
  await cena(page, n('movimentacao'), '/almoxarifado/movimentacao')
  await cena(page, n('inventarios'), '/estoque/inventarios')
}

async function login(browser) {
  const contexto = await browser.newContext()
  const page = await contexto.newPage()
  try {
    await page.goto(`${base}/login`)
    await page.getByRole('heading', { name: 'Entrar' }).waitFor()
    for (const largura of LARGURAS) {
      for (const tema of TEMAS) {
        await ajustar(page, largura, tema)
        await capturar(page, 'login', largura, tema, false)
      }
    }
  } finally {
    await contexto.close()
  }
}

async function sessao(browser, papel, rotas) {
  const credencial = PAPEIS[papel]
  const email = process.env[credencial.email]
  const senha = process.env[credencial.senha]
  if (!email || !senha) {
    console.log(`Papel ${papel} sem credencial no .env: capturas puladas.`)
    return
  }
  const contexto = await browser.newContext({ permissions: ['camera'] })
  // Rede de segurança: nada grava. Só o login e a renovação de sessão passam.
  await contexto.route('**/api/**', (rota) => {
    const requisicao = rota.request()
    const escrita = !['GET', 'HEAD', 'OPTIONS'].includes(requisicao.method())
    if (escrita && !new URL(requisicao.url()).pathname.startsWith('/api/auth')) {
      return rota.abort()
    }
    return rota.fallback()
  })
  const page = await contexto.newPage()
  page.on('dialog', (dialogo) => void dialogo.dismiss())
  try {
    await entrar(page, email, senha)
    await rotas(page, papel)
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message.split('\n')[0] : 'erro desconhecido'
    falhas.push(`sessão ${papel}: ${mensagem}`)
    console.log(`Sessão ${papel} falhou: ${mensagem}`)
  } finally {
    await contexto.close()
  }
}

mkdirSync(saida, { recursive: true })
const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
try {
  if (papeisPedidos.includes('admin')) {
    await login(browser)
    await sessao(browser, 'admin', rotasAdmin)
  }
  if (papeisPedidos.includes('almoxarife')) await sessao(browser, 'almoxarife', rotasAlmoxarife)
  if (papeisPedidos.includes('atendente')) await sessao(browser, 'atendente', rotasAtendente)
} finally {
  await browser.close()
}
if (falhas.length > 0) {
  console.log(`${falhas.length} falha(s):`)
  for (const f of falhas) console.log(`  ${f}`)
}
console.log(`${total} capturas geradas em ${saida}`)
