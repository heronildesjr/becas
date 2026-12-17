// Capturas de tela para a crítica de UI da fase: login, shell, início, usuários e as telas
// do catálogo, em 1440 e 390 de largura, nos temas claro e escuro. As credenciais vêm do
// .env em tempo de execução e nunca são impressas. Nenhuma cena grava dados.
//
// Uso (com api e admin no ar): pnpm capturas [urlBase]
// A pasta de saída é docs/criticas/capturas/<fase>; a fase vem de CAPTURAS_FASE (padrão F1).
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
const fase = process.env.CAPTURAS_FASE ?? 'F1'
const saida = join(raiz, 'docs', 'criticas', 'capturas', fase)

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

// Cada carga completa renova a sessão (refresh limitado a 30 por minuto por IP): o script
// espera a janela esvaziar antes de passar de 24 cargas por minuto.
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
        for (const rotulo of ['Catálogo', 'Administração']) {
          const grupo = page.getByRole('button', { name: rotulo })
          if (
            (await grupo.count()) > 0 &&
            (await grupo.getAttribute('aria-expanded')) === 'false'
          ) {
            await grupo.click()
          }
        }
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

/** Abre o caminho, ajusta a variação e deixa `preparar` montar a cena antes de capturar. */
async function cena(page, nome, caminho, preparar, { recarregar = false } = {}) {
  await carregar(page, caminho)
  for (const largura of LARGURAS) {
    for (const tema of TEMAS) {
      if (recarregar) await carregar(page, caminho)
      await ajustar(page, largura, tema)
      if (preparar) await preparar(largura)
      await pausa(page, 400)
      await capturar(page, nome, largura, tema)
      await page.keyboard.press('Escape')
    }
  }
}

async function telasCatalogo(page) {
  await cena(page, 'tipos', '/catalogo/tipos')
  await cena(page, 'tipos-modal', '/catalogo/tipos', async () => {
    await page.getByRole('button', { name: 'Novo tipo de peça' }).click()
    await page.getByRole('dialog').waitFor()
  })
  await cena(page, 'grades', '/catalogo/grades')
  await cena(page, 'grades-modal', '/catalogo/grades', async () => {
    await page.getByRole('button', { name: /^Editar Becas/ }).click()
    await page.getByRole('dialog').waitFor()
  })
  await cena(page, 'modelos', '/catalogo/modelos')
  await cena(page, 'variantes', '/catalogo/variantes')
  await cena(page, 'variantes-p2', '/catalogo/variantes?page=2')
  await cena(
    page,
    'variantes-lote',
    '/catalogo/variantes',
    async () => {
      await page.getByRole('button', { name: 'Novas variantes' }).click()
      const dialogo = page.getByRole('dialog')
      await dialogo.waitFor()
      await dialogo.getByLabel('Modelo').click()
      await page.getByRole('option', { name: 'Beca tradicional de cetim' }).click()
      await dialogo.getByRole('button', { name: 'Marcar todos' }).click()
      const cores = dialogo.getByPlaceholder('Azul royal')
      await cores.fill('Preto')
      await cores.press('Enter')
      await cores.fill('Azul royal')
      await cores.press('Enter')
      await page.waitForLoadState('networkidle')
      await pausa(page, 800)
    },
    { recarregar: true },
  )
  await cena(page, 'variantes-vazio-filtrado', '/catalogo/variantes?q=zzzz')
  await cena(page, 'kits', '/catalogo/kits')
  await cena(page, 'desativar', '/catalogo/modelos', async () => {
    await page.getByRole('button', { name: 'Desativar Beca tradicional de cetim' }).click()
    await page.getByRole('alertdialog').waitFor()
  })
  await cena(page, 'busca', '/', async () => {
    await page.keyboard.press('Control+k')
    await page.getByPlaceholder('Buscar páginas, peças e kits').fill('beca')
    await page
      .getByRole('option', { name: /Beca tradicional de cetim/ })
      .first()
      .waitFor()
  })

  // Kits: o editor abre pelo link da lista, porque o id muda a cada banco.
  await carregar(page, '/catalogo/kits')
  const link = await page
    .getByRole('link', { name: 'Beca completa', exact: true })
    .first()
    .getAttribute('href')
  await cena(page, 'kit-editar', link ?? '/catalogo/kits')
  await cena(page, 'kit-novo', '/catalogo/kits/novo')
  await cena(
    page,
    'kit-erro-validacao',
    '/catalogo/kits/novo',
    async () => {
      await page.getByLabel('Nome').fill('Kit de exemplo')
      await page.getByRole('button', { name: 'Adicionar item' }).click()
      await page.getByLabel('Tipo de peça').first().click()
      await page.getByRole('option', { name: 'Beca', exact: true }).click()
      await page.getByLabel('Obrigatório').uncheck()
      // Valida no cliente: nada é gravado.
      await page.getByRole('button', { name: 'Criar kit' }).click()
      await page.getByRole('alert').first().waitFor()
    },
    { recarregar: true },
  )

  // Falha de rede e carregamento lento da lista de tipos.
  await page.route('**/api/catalogo/tipos*', (rota) => rota.abort())
  await cena(page, 'tipos-erro', '/catalogo/tipos', undefined, { recarregar: true })
  await page.unroute('**/api/catalogo/tipos*')
  await page.route('**/api/catalogo/tipos*', async (rota) => {
    await new Promise((resolver) => setTimeout(resolver, 2000))
    await rota.continue()
  })
  for (const largura of LARGURAS) {
    for (const tema of TEMAS) {
      await ajustar(page, largura, tema)
      await respeitarLimite(page)
      await page.goto(`${base}/catalogo/tipos`, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('main#conteudo')
      await capturar(page, 'tipos-carregando', largura, tema)
      await page.waitForLoadState('networkidle')
    }
  }
  await page.unroute('**/api/catalogo/tipos*')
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
    await telasCatalogo(page)
  })

  for (const papel of PAPEIS_EXTRAS) {
    const email = process.env[papel.email]
    const senha = process.env[papel.senha]
    if (!email || !senha) {
      console.log(`Papel ${papel.rotulo} sem credencial no .env: capturas puladas.`)
      continue
    }
    await sessao(browser, email, senha, async (page) => {
      await telasShell(page, papel.rotulo)
      if (papel.rotulo === 'atendente') {
        await cena(page, 'variantes-atendente', '/catalogo/variantes')
        await carregar(page, '/catalogo/kits')
        const href = await page
          .getByRole('link', { name: 'Beca completa', exact: true })
          .first()
          .getAttribute('href')
        await cena(page, 'kit-leitura-atendente', href ?? '/catalogo/kits')
      }
    })
  }
} finally {
  await browser.close()
}

console.log(`${total} capturas geradas em ${saida}`)
