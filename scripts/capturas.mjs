// Capturas de tela para a crítica de UI da fase: login, shell, início, usuários e as telas
// do catálogo, em 1440 e 390 de largura, nos temas claro e escuro. As credenciais vêm do
// .env em tempo de execução e nunca são impressas. Nenhuma cena grava dados.
//
// Uso (com api e admin no ar): pnpm capturas [urlBase]
// A pasta de saída é docs/criticas/capturas/<fase>; a fase vem de CAPTURAS_FASE (padrão F1).
// Papéis extras (opcional): CRITICA_ALMOXARIFE_EMAIL/SENHA e CRITICA_ATENDENTE_EMAIL/SENHA.
// CAPTURAS_CENAS: nomes de cena separados por vírgula (padrão: todas da fase). Serve para rodar
// por partes e respeitar o limite de renovação de sessão. Escrita (POST, PUT, PATCH e DELETE)
// para /api/almoxarifado, /api/catalogo e /api/estoque é abortada, exceto a prévia da importação.
// Na F3 as contagens são achadas pelo status (aberta cega, aberta não cega, em revisão, aprovada):
// a cena cujo estado não existe no banco é pulada com aviso.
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
const selecionadas = (process.env.CAPTURAS_CENAS ?? '')
  .split(',')
  .map((nome) => nome.trim())
  .filter((nome) => nome !== '')

/** A cena roda se nenhuma lista foi pedida ou se o nome (ou o nome-base, nas variações por papel) consta. */
function ativa(nome, base = nome) {
  return selecionadas.length === 0 || selecionadas.includes(nome) || selecionadas.includes(base)
}
function algumaAtiva(nomes) {
  return nomes.some((nome) => ativa(nome))
}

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
const contagemPorCena = new Map()
const falhas = []

/** Roda uma cena sem derrubar as outras: a falha é anotada (só a primeira linha da mensagem). */
async function tentar(nome, page, acao) {
  try {
    await acao()
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message.split('\n')[0] : 'erro desconhecido'
    falhas.push({ nome, mensagem })
    console.log(`Cena ${nome} falhou: ${mensagem}`)
    await page.keyboard.press('Escape').catch(() => undefined)
    await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => undefined)
    await page.emulateMedia({ media: null }).catch(() => undefined)
  }
}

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
  contagemPorCena.set(nome, (contagemPorCena.get(nome) ?? 0) + 1)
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
async function cena(
  page,
  nome,
  caminho,
  preparar,
  { recarregar = false, base = nome, inteira = false } = {},
) {
  if (!ativa(nome, base)) return
  await tentar(nome, page, async () => {
    await carregar(page, caminho)
    for (const largura of LARGURAS) {
      for (const tema of TEMAS) {
        if (recarregar) await carregar(page, caminho)
        await ajustar(page, largura, tema)
        if (preparar) await preparar(largura)
        await pausa(page, 400)
        await capturar(page, nome, largura, tema, inteira ? { fullPage: true } : {})
        await page.keyboard.press('Escape')
      }
    }
  })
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
  const contexto = await browser.newContext({ permissions: ['camera'] })
  // Rede de segurança: nenhuma cena grava dados, mesmo que um clique confirme algo por engano.
  const bloquear = (rota) => {
    const requisicao = rota.request()
    const escrita = !['GET', 'HEAD', 'OPTIONS'].includes(requisicao.method())
    return escrita && !requisicao.url().includes('/previa') ? rota.abort() : rota.fallback()
  }
  await contexto.route('**/api/almoxarifado/**', bloquear)
  await contexto.route('**/api/catalogo/**', bloquear)
  await contexto.route('**/api/estoque/**', bloquear)
  const page = await contexto.newPage()
  page.on('dialog', (dialogo) => void dialogo.accept())
  await entrar(page, email, senha)
  await aoEntrar(page)
  await contexto.close()
}

// ---------------------------------------------------------------------------
// Cenas da F2: almoxarifado
// ---------------------------------------------------------------------------

const GRUPOS_DO_MENU = ['Catálogo', 'Almoxarifado', 'Administração']

async function hrefDoPrimeiro(page, caminho, seletor) {
  try {
    await carregar(page, caminho)
    await page.waitForSelector(seletor, { state: 'attached', timeout: 10_000 })
    return await page.locator(seletor).first().getAttribute('href')
  } catch {
    console.log(`Sem resultado para localizar o primeiro item em ${caminho}`)
    return null
  }
}

async function codigosDaLista(page, caminho, quantos) {
  try {
    await carregar(page, caminho)
    await page.waitForSelector('a[href^="/almoxarifado/unidades/"]', {
      state: 'attached',
      timeout: 10_000,
    })
    const textos = await page.locator('a[href^="/almoxarifado/unidades/"]').allTextContents()
    return [...new Set(textos.map((t) => t.trim()).filter((t) => /^[A-Z0-9-]{6,}$/.test(t)))].slice(
      0,
      quantos,
    )
  } catch {
    console.log(`Sem códigos em ${caminho}`)
    return []
  }
}

/** Abre o combobox pelo nome, busca e escolhe a primeira opção que casa. */
async function escolherNoCombobox(escopo, page, rotulo, busca, opcao) {
  await escopo.getByRole('combobox', { name: rotulo }).first().click()
  if (busca) {
    await page.keyboard.type(busca, { delay: 30 })
    await page.waitForLoadState('networkidle')
  }
  // Sem nome explícito, espera a opção que casa com a busca (a lista antiga ainda pode estar na tela).
  const nome = opcao ?? (busca ? new RegExp(busca, 'i') : undefined)
  const opcoes = page.getByRole('option', nome ? { name: nome } : {})
  await opcoes.first().waitFor({ timeout: 8_000 })
  await opcoes.first().click()
}

async function escolherNoSelect(escopo, page, rotulo, opcao, indice = 0) {
  await escopo.getByRole('combobox', { name: rotulo }).first().click()
  await page
    .getByRole('option', opcao ? { name: opcao } : {})
    .nth(indice)
    .click()
}

async function abrirMenuDoShell(page, largura) {
  if (largura.largura >= 768) {
    for (const rotulo of GRUPOS_DO_MENU) {
      const grupo = page.getByRole('button', { name: rotulo })
      if ((await grupo.count()) > 0 && (await grupo.getAttribute('aria-expanded')) === 'false') {
        await grupo.click()
      }
    }
  } else {
    await page.getByRole('button', { name: 'Abrir o menu' }).click()
  }
}

async function shellAlmoxarifado(page, sufixo) {
  const nome = sufixo ? `shell-almoxarifado-${sufixo}` : 'shell-almoxarifado'
  if (!ativa(nome, 'shell-almoxarifado')) return
  await tentar(nome, page, async () => {
    for (const largura of LARGURAS) {
      for (const tema of TEMAS) {
        await carregar(page, '/')
        await ajustar(page, largura, tema)
        await abrirMenuDoShell(page, largura)
        if (largura.largura >= 768) {
          await page.getByRole('button', { name: 'Menu da conta' }).click()
        }
        await pausa(page)
        await capturar(page, nome, largura, tema)
        await page.keyboard.press('Escape')
      }
    }
  })
}

/** Cena que carrega a rota sob um atraso ou uma falha de rede fabricada por page.route. */
async function cenaDeRede(page, nome, caminho, padrao, modo) {
  if (!ativa(nome)) return
  await tentar(nome, page, async () => {
    await page.route(padrao, async (rota) => {
      if (modo === 'erro') return rota.abort()
      await new Promise((resolver) => setTimeout(resolver, 2500))
      return rota.fallback()
    })
    for (const largura of LARGURAS) {
      for (const tema of TEMAS) {
        await ajustar(page, largura, tema)
        await respeitarLimite(page)
        if (modo === 'erro') {
          await page.goto(`${base}${caminho}`)
          await page.waitForSelector('main#conteudo')
          await page.waitForLoadState('networkidle')
          await pausa(page, 600)
        } else {
          await page.goto(`${base}${caminho}`, { waitUntil: 'domcontentloaded' })
          await page.waitForSelector('main#conteudo')
        }
        await capturar(page, nome, largura, tema)
        if (modo !== 'erro') await page.waitForLoadState('networkidle')
      }
    }
    await page.unroute(padrao)
  })
}

async function abrirAba(page, aba) {
  await page.getByRole('tab', { name: aba }).click()
  await pausa(page, 400)
}

async function telasUnidades(page, papel) {
  if (papel === 'atendente') {
    if (ativa('unidade-atendente')) {
      const ficha = await hrefDoPrimeiro(
        page,
        '/almoxarifado/unidades?reavaliacao=true',
        'a[href^="/almoxarifado/unidades/"]',
      )
      await cena(page, 'unidade-atendente', ficha ?? '/almoxarifado/unidades')
    }
    return
  }
  await cena(page, 'unidades', '/almoxarifado/unidades')
  await cena(
    page,
    'unidades-filtros',
    '/almoxarifado/unidades',
    async () => {
      await page.getByRole('button', { name: /Mais filtros/ }).click()
      const pop = page.locator('[data-slot="popover-content"]').first()
      await pop.waitFor()
      await escolherNoSelect(pop, page, 'Local', undefined, 1)
      await pop.getByRole('switch').click()
      await pausa(page, 500)
    },
    { recarregar: true },
  )
  await cena(page, 'unidades-vazio-filtrado', '/almoxarifado/unidades?q=zzzz')
  await cenaDeRede(
    page,
    'unidades-erro',
    '/almoxarifado/unidades',
    '**/api/almoxarifado/unidades?*',
    'erro',
  )
  await cenaDeRede(
    page,
    'unidades-carregando',
    '/almoxarifado/unidades',
    '**/api/almoxarifado/unidades?*',
    'lento',
  )

  const precisaFicha = [
    'unidade-linha-do-tempo',
    'unidade-dados',
    'unidade-fotos',
    'mudar-condicao',
  ].some((nome) => ativa(nome))
  if (precisaFicha) {
    const ficha = await hrefDoPrimeiro(
      page,
      '/almoxarifado/reavaliacao',
      'a[href^="/almoxarifado/unidades/"]',
    )
    const caminho = ficha ?? '/almoxarifado/unidades'
    await cena(page, 'unidade-linha-do-tempo', caminho)
    await cena(page, 'unidade-dados', `${caminho}?aba=dados`)
    await cena(page, 'unidade-fotos', `${caminho}?aba=fotos`)
    await cena(
      page,
      'mudar-condicao',
      caminho,
      async () => {
        // Na fila de reavaliação a ação primária da ficha se chama "Reavaliar".
        await page
          .getByRole('button', { name: /^(Reavaliar|Mudar condição)$/ })
          .first()
          .click()
        const dialogo = page.getByRole('dialog')
        await dialogo.waitFor()
        await escolherNoSelect(dialogo, page, 'Condição agora', undefined, -1)
        await dialogo.getByRole('button', { name: 'Mudar condição', exact: true }).click()
        await dialogo
          .getByRole('alert')
          .first()
          .waitFor({ timeout: 4_000 })
          .catch(() => undefined)
        await pausa(page, 400)
      },
      { recarregar: true },
    )
  }
  if (ativa('unidade-baixada')) {
    const baixada = await hrefDoPrimeiro(
      page,
      '/almoxarifado/unidades?status=BAIXADA',
      'a[href^="/almoxarifado/unidades/"]',
    )
    await cena(page, 'unidade-baixada', baixada ?? '/almoxarifado/unidades?status=BAIXADA')
  }
  if (ativa('restaurar') || ativa('baixa')) {
    const livre = await hrefDoPrimeiro(
      page,
      '/almoxarifado/unidades?status=DISPONIVEL&condicao=USADA',
      'a[href^="/almoxarifado/unidades/"]',
    )
    const caminho = livre ?? '/almoxarifado/unidades'
    await cena(
      page,
      'restaurar',
      caminho,
      async () => {
        await page.getByRole('button', { name: 'Mais ações' }).click()
        await page.getByRole('menuitem', { name: 'Restaurar' }).click()
        await page.getByRole('dialog').waitFor()
      },
      { recarregar: true },
    )
    await cena(
      page,
      'baixa',
      caminho,
      async () => {
        await page.getByRole('button', { name: 'Mais ações' }).click()
        await page.getByRole('menuitem', { name: 'Baixar' }).click()
        await page.getByRole('dialog').waitFor()
      },
      { recarregar: true },
    )
  }
}

async function telasMovimentacao(page) {
  const nomes = [
    'movimentacao-vazia',
    'movimentacao-leitura',
    'movimentacao-quantidade',
    'movimentacao-camera',
  ]
  if (!algumaAtiva(nomes)) return
  await cena(page, 'movimentacao-vazia', '/almoxarifado/movimentacao', async () => {
    await page.getByLabel('Leia ou digite o código').waitFor()
  })
  if (ativa('movimentacao-leitura')) {
    const validos = await codigosDaLista(page, '/almoxarifado/unidades?status=DISPONIVEL', 4)
    const baixados = await codigosDaLista(page, '/almoxarifado/unidades?status=BAIXADA', 1)
    const leituras = [...validos, ...baixados, ...validos.slice(0, 1)]
    await cena(
      page,
      'movimentacao-leitura',
      '/almoxarifado/movimentacao',
      async () => {
        await escolherNoSelect(page, page, 'Operação', 'Saída')
        const campo = page.getByLabel('Leia ou digite o código')
        for (const codigo of leituras) {
          await campo.fill(codigo)
          await campo.press('Enter')
          await page.waitForLoadState('networkidle')
          await pausa(page, 200)
        }
        await pausa(page, 1800)
      },
      { recarregar: true },
    )
  }
  await cena(
    page,
    'movimentacao-quantidade',
    '/almoxarifado/movimentacao',
    async () => {
      await abrirAba(page, 'Por quantidade')
      await escolherNoCombobox(page, page, 'Peça por quantidade', 'Faixa')
      await page.waitForLoadState('networkidle')
      await pausa(page, 600)
    },
    { recarregar: true },
  )
  await cena(
    page,
    'movimentacao-camera',
    '/almoxarifado/movimentacao',
    async () => {
      await page.getByRole('button', { name: 'Ler com a câmera' }).click()
      await pausa(page, 1500)
    },
    { recarregar: true },
  )
}

async function telasSaldosEEntradas(page) {
  await cena(page, 'saldos', '/almoxarifado/saldos')
  if (ativa('saldo-detalhe')) {
    const saldo = await hrefDoPrimeiro(
      page,
      '/almoxarifado/saldos',
      'a[href^="/almoxarifado/saldos/"]',
    )
    await cena(page, 'saldo-detalhe', saldo ?? '/almoxarifado/saldos')
  }
  await cena(page, 'entradas', '/almoxarifado/entradas')
  if (ativa('entrada-detalhe')) {
    const lote = await hrefDoPrimeiro(
      page,
      '/almoxarifado/entradas?tipo=LEGADO',
      'a[href^="/almoxarifado/entradas/"]:not([href$="/nova"]):not([href$="/importar"])',
    )
    await cena(page, 'entrada-detalhe', lote ?? '/almoxarifado/entradas')
  }
  await telasEntradaNova(page)
  await telasImportar(page)
}

async function passoDaEntrada(page, nome, largura, tema) {
  await pausa(page, 500)
  await capturar(page, nome, largura, tema)
}

async function telasEntradaNova(page) {
  const nomes = ['entrada-nova-1', 'entrada-nova-2', 'entrada-nova-3']
  if (algumaAtiva(nomes)) {
    await tentar('entrada-nova', page, async () => {
      for (const largura of LARGURAS) {
        for (const tema of TEMAS) {
          await carregar(page, '/almoxarifado/entradas/nova')
          await ajustar(page, largura, tema)
          await page.getByLabel('Acervo legado').check()
          if (ativa('entrada-nova-1')) await passoDaEntrada(page, 'entrada-nova-1', largura, tema)
          await page.getByRole('button', { name: 'Avançar' }).click()
          await page.getByRole('heading', { name: /2\. Peças/ }).waitFor()
          const itens = page.locator('ul > li').filter({ hasText: /^Peça \d/ })
          const primeiro = itens.nth(0)
          await escolherNoCombobox(primeiro, page, /Variante/, 'Beca')
          await escolherNoSelect(primeiro, page, /Condição/, 'Usada')
          await escolherNoCombobox(primeiro, page, /Local/, 'Arara')
          await primeiro.getByLabel(/Quantidade/).fill('2')
          await primeiro.getByLabel('As peças já têm etiqueta').check()
          await primeiro.getByLabel('Códigos das etiquetas').fill('AC-0900\nAC-0901')
          await page.getByRole('button', { name: 'Adicionar peça' }).click()
          const segundo = itens.nth(1)
          await escolherNoCombobox(segundo, page, /Variante/, 'Faixa')
          await escolherNoSelect(segundo, page, /Condição/, 'Nova')
          await escolherNoCombobox(segundo, page, /Local/, 'Caixa')
          await segundo.getByLabel(/Quantidade/).fill('10')
          if (ativa('entrada-nova-2')) await passoDaEntrada(page, 'entrada-nova-2', largura, tema)
          await page.getByRole('button', { name: 'Avançar' }).click()
          await page.getByRole('heading', { name: /3\. Conferência/ }).waitFor()
          if (ativa('entrada-nova-3')) await passoDaEntrada(page, 'entrada-nova-3', largura, tema)
        }
      }
    })
  }
  if (ativa('entrada-erro')) {
    await tentar('entrada-erro', page, async () => {
      for (const largura of LARGURAS) {
        for (const tema of TEMAS) {
          await carregar(page, '/almoxarifado/entradas/nova')
          await ajustar(page, largura, tema)
          await page.getByLabel('Acervo legado').check()
          await page.getByRole('button', { name: 'Avançar' }).click()
          await page.getByRole('heading', { name: /2\. Peças/ }).waitFor()
          // O primeiro item já nasce com condição; o segundo, no lote legado, nasce vazio e
          // fica assim de propósito: o legado exige a avaliação de cada peça.
          const itens = page.locator('ul > li').filter({ hasText: /^Peça \d/ })
          await escolherNoCombobox(itens.nth(0), page, /Variante/, 'Beca')
          await escolherNoCombobox(itens.nth(0), page, /Local/, 'Arara')
          await page.getByRole('button', { name: 'Adicionar peça' }).click()
          await escolherNoCombobox(itens.nth(1), page, /Variante/, 'Faixa')
          await escolherNoCombobox(itens.nth(1), page, /Local/, 'Caixa')
          await itens
            .nth(1)
            .getByLabel(/Quantidade/)
            .fill('5')
          await page.getByRole('button', { name: 'Avançar' }).click()
          await page.getByText('Informe a condição').first().waitFor({ timeout: 4_000 })
          await passoDaEntrada(page, 'entrada-erro', largura, tema)
        }
      }
    })
  }
}

async function telasImportar(page) {
  const arquivoOk = join(raiz, 'scripts', 'capturas', 'importar-ok.csv')
  const arquivoErros = join(raiz, 'scripts', 'capturas', 'importar-erros.csv')
  const fluxo = (nome, arquivo, aoFim) => async () => {
    if (!ativa(nome)) return
    await tentar(nome, page, async () => {
      for (const largura of LARGURAS) {
        for (const tema of TEMAS) {
          await carregar(page, '/almoxarifado/entradas/importar')
          await ajustar(page, largura, tema)
          await page.locator('#arquivo-csv').setInputFiles(arquivo)
          await pausa(page, 400)
          await aoFim()
          await pausa(page, 600)
          await capturar(page, nome, largura, tema)
        }
      }
    })
  }
  const verPrevia = async () => {
    await page.getByRole('button', { name: 'Ver prévia' }).click()
    await page
      .getByText(/linhas? lidas?/)
      .first()
      .waitFor({ timeout: 15_000 })
  }
  await fluxo('importar-1', arquivoOk, async () => undefined)()
  await fluxo('importar-previa-erros', arquivoErros, verPrevia)()
  await fluxo('importar-previa-ok', arquivoOk, verPrevia)()
}

async function expandirArvore(page) {
  for (let i = 0; i < 12; i += 1) {
    const fechado = page.locator('[role="treeitem"][aria-expanded="false"]').first()
    if ((await fechado.count()) === 0) return
    await fechado.locator('span').first().click()
    await pausa(page, 120)
  }
}

async function telasLocais(page, papel) {
  if (papel === 'atendente') {
    await cena(page, 'locais-atendente', '/almoxarifado/locais', async () => {
      await expandirArvore(page)
    })
    return
  }
  await cena(
    page,
    'locais',
    '/almoxarifado/locais',
    async () => {
      await expandirArvore(page)
      await page
        .getByRole('treeitem', { name: /Caixa 2/ })
        .first()
        .click()
      await pausa(page, 400)
    },
    { recarregar: true },
  )
  await cena(
    page,
    'locais-form',
    '/almoxarifado/locais',
    async () => {
      await page
        .getByRole('button', { name: /^Novo local/ })
        .first()
        .click()
      await page.getByRole('dialog').waitFor()
    },
    { recarregar: true },
  )
}

async function telasDemais(page) {
  await cena(page, 'fornecedores', '/almoxarifado/fornecedores')
  await cena(page, 'reavaliacao', '/almoxarifado/reavaliacao')
  await cena(page, 'reavaliacao-vazia', '/almoxarifado/reavaliacao?q=zzzz')
  await cena(
    page,
    'busca-codigo',
    '/',
    async () => {
      await page.keyboard.press('Control+k')
      await page.getByPlaceholder('Buscar páginas, peças e kits').fill('AC-04')
      await page.getByRole('option').first().waitFor({ timeout: 8_000 })
    },
    { recarregar: true },
  )
  await cena(page, 'inicio-f2', '/')
  await telasEtiquetas(page)
}

async function telasEtiquetas(page) {
  if (!algumaAtiva(['etiquetas', 'etiquetas-impressao-21', 'etiquetas-impressao-65'])) return
  const lote = await hrefDoPrimeiro(
    page,
    '/almoxarifado/entradas?tipo=LEGADO',
    'a[href^="/almoxarifado/entradas/"]:not([href$="/nova"]):not([href$="/importar"])',
  )
  const id = (lote ?? '').split('/').pop()
  const caminho = id ? `/almoxarifado/etiquetas?loteId=${id}` : '/almoxarifado/etiquetas'
  await cena(page, 'etiquetas', caminho, async () => {
    await page.getByRole('heading', { name: 'Etiquetas' }).waitFor()
    await page.waitForLoadState('networkidle')
  })
  for (const [nome, modelo] of [
    ['etiquetas-impressao-21', /21 por folha/],
    ['etiquetas-impressao-65', /65 por folha/],
  ]) {
    if (!ativa(nome, 'etiquetas-impressao')) continue
    await tentar(nome, page, async () => {
      await carregar(page, caminho)
      for (const largura of LARGURAS) {
        for (const tema of TEMAS) {
          await ajustar(page, largura, tema)
          await escolherNoSelect(page, page, 'Modelo da folha', modelo)
          await page.waitForLoadState('networkidle')
          await page.emulateMedia({ media: 'print' })
          await pausa(page, 600)
          await capturar(page, nome, largura, tema, { fullPage: true })
          await page.emulateMedia({ media: null })
        }
      }
    })
  }
}

// ---------------------------------------------------------------------------
// Cenas da F3: estoque (painel, inventários, alertas) e o que mudou no catálogo e no almoxarifado
// ---------------------------------------------------------------------------

const GRUPOS_DO_MENU_F3 = ['Catálogo', 'Almoxarifado', 'Estoque', 'Administração']

async function shellEstoque(page, sufixo) {
  const nome = sufixo ? `shell-estoque-${sufixo}` : 'shell-estoque'
  if (!ativa(nome, 'shell-estoque')) return
  await tentar(nome, page, async () => {
    for (const largura of LARGURAS) {
      for (const tema of TEMAS) {
        await carregar(page, '/')
        await ajustar(page, largura, tema)
        if (largura.largura >= 768) {
          for (const rotulo of GRUPOS_DO_MENU_F3) {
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
          const dialogo = page.getByRole('dialog')
          await dialogo.waitFor()
          const grupo = dialogo.getByRole('button', { name: 'Estoque' })
          if (
            (await grupo.count()) > 0 &&
            (await grupo.getAttribute('aria-expanded')) === 'false'
          ) {
            await grupo.click()
          }
        }
        await pausa(page)
        await capturar(page, nome, largura, tema)
        await page.keyboard.press('Escape')
      }
    }
  })
}

/** Contagens de um status, pela resposta da própria lista (o token fica só na memória do app). */
async function contagensComStatus(page, status) {
  try {
    const resposta = page.waitForResponse(
      (r) => r.url().includes('/api/estoque/contagens?') && r.request().method() === 'GET',
      { timeout: 15_000 },
    )
    await carregar(page, `/estoque/inventarios?status=${status}`)
    const corpo = await (await resposta).json()
    return (corpo.data ?? []).filter((c) => c.status === status)
  } catch {
    console.log(`Sem lista de contagens com status ${status}`)
    return []
  }
}

/** Código e id das unidades da lista (o id vem do link da ficha). */
async function unidadesDaLista(page, caminho, quantas) {
  try {
    await carregar(page, caminho)
    const seletor = 'a[href^="/almoxarifado/unidades/"]'
    await page.waitForSelector(seletor, { state: 'attached', timeout: 10_000 })
    const links = await page
      .locator(seletor)
      .evaluateAll((els) =>
        els.map((el) => ({ codigo: el.textContent.trim(), href: el.getAttribute('href') ?? '' })),
      )
    const vistas = new Map()
    for (const { codigo, href } of links) {
      if (!/^[A-Z0-9-]{6,}$/.test(codigo) || vistas.has(codigo)) continue
      vistas.set(codigo, href.split('/').pop())
    }
    return [...vistas].slice(0, quantas).map(([codigo, id]) => ({ codigo, id }))
  } catch {
    console.log(`Sem unidades em ${caminho}`)
    return []
  }
}

/**
 * A leitura grava no banco: a cena responde no lugar da API (route.fulfill), com o mesmo formato
 * de resposta e a mesma mensagem de recusa do servidor. Nada chega à API.
 */
async function simularLeituras(page, unidades, recusada, situacoes) {
  const ids = new Map(unidades.map((u) => [u.codigo, u.id]))
  let indice = 0
  await page.route('**/api/estoque/contagens/*/leituras', async (rota) => {
    const corpo = rota.request().postDataJSON()
    const codigo = corpo?.codigos?.[0] ?? ''
    if (codigo === recusada || !ids.has(codigo)) {
      const mensagem = `${codigo}: Peça baixada: corrija com nova entrada de acervo`
      return rota.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 409,
          code: 'CONFLITO',
          message: mensagem,
          details: [{ path: 'codigos.0', message: mensagem }],
        }),
      })
    }
    const situacao = situacoes ? situacoes[indice % situacoes.length] : undefined
    indice += 1
    return rota.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        lidas: [{ codigo, unidadeId: ids.get(codigo), ...(situacao ? { situacao } : {}) }],
      }),
    })
  })
}

async function lerCodigos(page, codigos) {
  const campo = page.getByLabel('Leia ou digite o código')
  for (const codigo of codigos) {
    await campo.fill(codigo)
    await campo.press('Enter')
    await pausa(page, 250)
  }
  await pausa(page, 900)
}

async function digitarQuantidades(page) {
  await abrirAba(page, 'Por quantidade')
  await page.waitForLoadState('networkidle')
  const campos = page.locator('form ul li input')
  const vazio = page.getByText('Nenhum grupo de peças por quantidade neste escopo.')
  await campos.or(vazio).first().waitFor({ timeout: 10_000 })
  if ((await campos.count()) === 0) {
    // Escopo sem grupo por quantidade (Arara B do seed): mostra o diálogo do grupo encontrado
    // preenchido, sem enviar.
    await page.getByRole('button', { name: 'Adicionar grupo encontrado' }).first().click()
    const dialogo = page.getByRole('dialog')
    await dialogo.waitFor()
    await escolherNoCombobox(dialogo, page, 'Peça por quantidade', 'Faixa')
    await dialogo.getByLabel('Peças contadas').fill('3')
    await pausa(page, 400)
    return
  }
  const total = Math.min(await campos.count(), 3)
  for (let i = 0; i < total; i += 1) await campos.nth(i).fill(String(8 + i))
  await pausa(page, 400)
}

async function telasPainel(page) {
  await cena(page, 'inicio-f3', '/', undefined, { inteira: true })
  await cena(page, 'painel-composicao', '/estoque/painel', undefined, { inteira: true })
  await cena(page, 'painel-composicao-acervo', '/estoque/painel?recorte=ACERVO', undefined, {
    inteira: true,
  })
  await cena(page, 'painel-composicao-verde', '/estoque/painel?cor=Verde', undefined, {
    inteira: true,
  })
  await cena(page, 'painel-acervo', '/estoque/painel?aba=acervo', undefined, { inteira: true })
  await cena(page, 'painel-movimento', '/estoque/painel?aba=movimento', undefined, {
    inteira: true,
  })
  await cena(page, 'painel-inventario', '/estoque/painel?aba=inventario', undefined, {
    inteira: true,
  })
  await cenaDeRede(page, 'painel-erro', '/estoque/painel', '**/api/estoque/**', 'erro')
  await cenaDeRede(page, 'painel-carregando', '/estoque/painel', '**/api/estoque/**', 'lento')
}

async function telasInventarios(page) {
  await cena(page, 'inventarios', '/estoque/inventarios')
  await cena(page, 'inventarios-vazio-filtrado', '/estoque/inventarios?status=CANCELADA&q=zzzz')
  await cena(page, 'inventario-nova', '/estoque/inventarios', async () => {
    await page.getByRole('button', { name: 'Nova contagem' }).first().click()
    await page.getByRole('dialog').waitFor()
  })

  const precisaAbertas = [
    'inventario-leitura',
    'inventario-quantidade',
    'inventario-cega',
    'inventario-encerrar',
    'inventario-cancelar',
    'inventario-leitura-nao-cega',
    'inventario-quantidade-nao-cega',
  ].some((nome) => ativa(nome))
  if (precisaAbertas) {
    const abertas = await contagensComStatus(page, 'ABERTA')
    const cega = abertas.find((c) => c.cega)
    const naoCega = abertas.find((c) => !c.cega)
    const disponiveis = await unidadesDaLista(page, '/almoxarifado/unidades?status=DISPONIVEL', 5)
    const [baixada] = await unidadesDaLista(page, '/almoxarifado/unidades?status=BAIXADA', 1)
    const lidas = disponiveis.map((u) => u.codigo)
    const leituras = baixada ? [...lidas.slice(0, 3), baixada.codigo, ...lidas.slice(3)] : lidas

    if (cega) {
      const caminho = `/estoque/inventarios/${cega.id}`
      if (ativa('inventario-leitura')) {
        await simularLeituras(page, disponiveis, baixada?.codigo, null)
        await cena(page, 'inventario-leitura', caminho, () => lerCodigos(page, leituras), {
          recarregar: true,
        })
        await page.unroute('**/api/estoque/contagens/*/leituras')
      }
      await cena(page, 'inventario-quantidade', caminho, () => digitarQuantidades(page), {
        recarregar: true,
      })
      await cena(page, 'inventario-cega', `${caminho}?aba=dados`)
      await cena(
        page,
        'inventario-encerrar',
        caminho,
        async () => {
          await page.getByRole('button', { name: 'Encerrar contagem' }).click()
          await page.getByRole('dialog').waitFor()
          await page.waitForLoadState('networkidle')
        },
        { recarregar: true },
      )
      await cena(
        page,
        'inventario-cancelar',
        caminho,
        async () => {
          await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
          await page.getByRole('dialog').waitFor()
        },
        { recarregar: true },
      )
    } else {
      console.log('Sem contagem aberta e cega: cenas da contagem cega puladas.')
    }

    if (naoCega) {
      const caminho = `/estoque/inventarios/${naoCega.id}`
      if (ativa('inventario-leitura-nao-cega')) {
        await simularLeituras(page, disponiveis, baixada?.codigo, ['OK', 'LOCAL', 'OK', 'SOBRA'])
        await cena(page, 'inventario-leitura-nao-cega', caminho, () => lerCodigos(page, leituras), {
          recarregar: true,
        })
        await page.unroute('**/api/estoque/contagens/*/leituras')
      }
      await cena(page, 'inventario-quantidade-nao-cega', caminho, () => digitarQuantidades(page), {
        recarregar: true,
      })
    } else {
      console.log('Sem contagem aberta não cega: cenas da contagem não cega puladas.')
    }
  }

  if (algumaAtiva(['inventario-divergencias', 'inventario-aprovar'])) {
    const [revisao] = await contagensComStatus(page, 'EM_REVISAO')
    if (revisao) {
      const caminho = `/estoque/inventarios/${revisao.id}`
      await cena(page, 'inventario-divergencias', `${caminho}?aba=divergencias`, undefined, {
        inteira: true,
      })
      await cena(
        page,
        'inventario-aprovar',
        caminho,
        async () => {
          await page.getByRole('button', { name: 'Aprovar e ajustar estoque' }).click()
          await page.getByRole('alertdialog').waitFor()
        },
        { recarregar: true },
      )
    } else {
      console.log('Sem contagem em revisão: cenas de divergências e aprovação puladas.')
    }
  }

  if (algumaAtiva(['inventario-aprovada', 'unidade-ajuste'])) {
    const [aprovada] = await contagensComStatus(page, 'APROVADA')
    if (aprovada) {
      await cena(page, 'inventario-aprovada', `/estoque/inventarios/${aprovada.id}`, undefined, {
        inteira: true,
      })
    } else {
      console.log('Sem contagem aprovada: cena da aprovada pulada.')
    }
  }
}

/** Ficha de uma unidade com movimento de ajuste de inventário (falta que virou extraviada). */
async function telaUnidadeAjuste(page) {
  if (!ativa('unidade-ajuste')) return
  const candidatas = await unidadesDaLista(page, '/almoxarifado/unidades?status=EXTRAVIADA', 6)
  for (const { id } of candidatas) {
    await carregar(page, `/almoxarifado/unidades/${id}`)
    const achou = await page
      .getByText(/Ajuste de inventário/)
      .first()
      .waitFor({ timeout: 4_000 })
      .then(() => true)
      .catch(() => false)
    if (achou) {
      await cena(page, 'unidade-ajuste', `/almoxarifado/unidades/${id}`, undefined, {
        inteira: true,
      })
      return
    }
  }
  console.log('Nenhuma unidade com ajuste de inventário: cena unidade-ajuste pulada.')
}

async function telasAlertasECatalogo(page) {
  await cena(page, 'alertas', '/estoque/alertas')
  await cena(
    page,
    'alertas-minimo',
    '/estoque/alertas',
    async () => {
      await page
        .getByRole('button', { name: /^Definir o mínimo de / })
        .first()
        .click()
      await page.getByRole('dialog').waitFor()
    },
    { recarregar: true },
  )
  await cena(
    page,
    'variante-minimo',
    '/catalogo/variantes',
    async () => {
      await page
        .getByRole('button', { name: /^Editar a cor de / })
        .first()
        .click()
      const dialogo = page.getByRole('dialog')
      await dialogo.waitFor()
      await dialogo.getByLabel('Estoque mínimo').scrollIntoViewIfNeeded()
    },
    { recarregar: true },
  )
  if (ativa('kit-cor-fixa')) {
    await carregar(page, '/catalogo/kits')
    const link = await page
      .getByRole('link', { name: 'Beca completa', exact: true })
      .first()
      .getAttribute('href')
    await cena(
      page,
      'kit-cor-fixa',
      link ?? '/catalogo/kits',
      async () => {
        await page.getByLabel('Cor fixa').first().scrollIntoViewIfNeeded()
      },
      { inteira: true },
    )
  }
  await cena(page, 'unidades-exportar', '/almoxarifado/unidades', async () => {
    await page.getByRole('button', { name: 'Exportar CSV' }).first().hover()
  })
  await cena(page, 'saldos-exportar', '/almoxarifado/saldos', async () => {
    await page.getByRole('button', { name: 'Exportar CSV' }).first().hover()
  })
}

async function telaContagemEmRevisao(page, nome) {
  if (!ativa(nome)) return
  const [revisao] = await contagensComStatus(page, 'EM_REVISAO')
  if (!revisao) {
    console.log(`Sem contagem em revisão: cena ${nome} pulada.`)
    return
  }
  await cena(page, nome, `/estoque/inventarios/${revisao.id}?aba=divergencias`, undefined, {
    inteira: true,
  })
}

// Rodando por partes (CAPTURAS_CENAS), as capturas das outras cenas ficam como estão.
if (selecionadas.length === 0) rmSync(saida, { recursive: true, force: true })
mkdirSync(saida, { recursive: true })

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
try {
  if (fase === 'F3') {
    await rodarF3(browser)
  } else if (fase === 'F2') {
    await rodarF2(browser)
  } else {
    await rodarF1(browser)
  }
} finally {
  await browser.close()
}

for (const [nome, quantas] of contagemPorCena) console.log(`  ${nome}: ${quantas}`)
if (falhas.length > 0) {
  console.log(`${falhas.length} cena(s) falharam:`)
  for (const f of falhas) console.log(`  ${f.nome}: ${f.mensagem}`)
}
console.log(`${total} capturas geradas em ${saida}`)

async function rodarF2(navegador) {
  const extras = Object.fromEntries(
    PAPEIS_EXTRAS.map((papel) => [
      papel.rotulo,
      { email: process.env[papel.email], senha: process.env[papel.senha] },
    ]),
  )
  const cenasAdmin = [
    'shell-almoxarifado',
    'unidades',
    'unidades-filtros',
    'unidades-vazio-filtrado',
    'unidades-erro',
    'unidades-carregando',
    'unidade-linha-do-tempo',
    'unidade-dados',
    'unidade-fotos',
    'unidade-baixada',
    'mudar-condicao',
    'restaurar',
    'baixa',
    'movimentacao-vazia',
    'movimentacao-leitura',
    'movimentacao-quantidade',
    'movimentacao-camera',
    'saldos',
    'saldo-detalhe',
    'entradas',
    'entrada-detalhe',
    'entrada-nova-1',
    'entrada-nova-2',
    'entrada-nova-3',
    'entrada-erro',
    'importar-1',
    'importar-previa-erros',
    'importar-previa-ok',
    'locais',
    'locais-form',
    'fornecedores',
    'reavaliacao',
    'reavaliacao-vazia',
    'etiquetas',
    'etiquetas-impressao-21',
    'etiquetas-impressao-65',
    'busca-codigo',
    'inicio-f2',
  ]
  if (algumaAtiva(cenasAdmin)) {
    await sessao(
      navegador,
      exigir('SEED_ADMIN_EMAIL'),
      exigir('SEED_ADMIN_SENHA'),
      async (page) => {
        await shellAlmoxarifado(page, '')
        await telasUnidades(page, 'admin')
        await telasMovimentacao(page)
        await telasSaldosEEntradas(page)
        await telasLocais(page, 'admin')
        await telasDemais(page)
      },
    )
  }
  const almoxarife = extras.almoxarife
  if (
    ativa('shell-almoxarifado-almoxarife', 'shell-almoxarifado') &&
    almoxarife?.email &&
    almoxarife.senha
  ) {
    await sessao(navegador, almoxarife.email, almoxarife.senha, async (page) => {
      await shellAlmoxarifado(page, 'almoxarife')
    })
  }
  const atendente = extras.atendente
  if (
    algumaAtiva([
      'shell-almoxarifado-atendente',
      'shell-almoxarifado',
      'unidade-atendente',
      'locais-atendente',
    ]) &&
    atendente?.email &&
    atendente.senha
  ) {
    await sessao(navegador, atendente.email, atendente.senha, async (page) => {
      await shellAlmoxarifado(page, 'atendente')
      await telasUnidades(page, 'atendente')
      await telasLocais(page, 'atendente')
    })
  }
}

async function rodarF1(navegador) {
  await telasLogin(navegador)

  await sessao(navegador, exigir('SEED_ADMIN_EMAIL'), exigir('SEED_ADMIN_SENHA'), async (page) => {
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
    await sessao(navegador, email, senha, async (page) => {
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
}

async function rodarF3(navegador) {
  const cenasAdmin = [
    'shell-estoque',
    'inicio-f3',
    'painel-composicao',
    'painel-composicao-acervo',
    'painel-composicao-verde',
    'painel-acervo',
    'painel-movimento',
    'painel-inventario',
    'painel-erro',
    'painel-carregando',
    'inventarios',
    'inventarios-vazio-filtrado',
    'inventario-nova',
    'inventario-leitura',
    'inventario-quantidade',
    'inventario-cega',
    'inventario-encerrar',
    'inventario-cancelar',
    'inventario-leitura-nao-cega',
    'inventario-quantidade-nao-cega',
    'inventario-divergencias',
    'inventario-aprovar',
    'inventario-aprovada',
    'unidade-ajuste',
    'alertas',
    'alertas-minimo',
    'variante-minimo',
    'kit-cor-fixa',
    'unidades-exportar',
    'saldos-exportar',
  ]
  if (algumaAtiva(cenasAdmin)) {
    await sessao(
      navegador,
      exigir('SEED_ADMIN_EMAIL'),
      exigir('SEED_ADMIN_SENHA'),
      async (page) => {
        await shellEstoque(page, '')
        await telasPainel(page)
        await telasInventarios(page)
        await telaUnidadeAjuste(page)
        await telasAlertasECatalogo(page)
      },
    )
  }
  for (const papel of PAPEIS_EXTRAS) {
    const nomes =
      papel.rotulo === 'almoxarife'
        ? ['shell-estoque-almoxarife', 'inicio-f3-almoxarife', 'inventario-almoxarife']
        : ['shell-estoque-atendente', 'inicio-f3-atendente', 'painel-atendente']
    const pedidas = nomes.filter((nome) =>
      ativa(nome, nome.startsWith('shell') ? 'shell-estoque' : nome),
    )
    if (pedidas.length === 0) continue
    const email = process.env[papel.email]
    const senha = process.env[papel.senha]
    if (!email || !senha) {
      console.log(`Papel ${papel.rotulo} sem credencial no .env: capturas puladas.`)
      continue
    }
    await sessao(navegador, email, senha, async (page) => {
      await shellEstoque(page, papel.rotulo)
      await cena(page, `inicio-f3-${papel.rotulo}`, '/', undefined, { inteira: true })
      if (papel.rotulo === 'almoxarife') {
        await telaContagemEmRevisao(page, 'inventario-almoxarife')
      } else {
        await cena(page, 'painel-atendente', '/estoque/painel?aba=acervo', undefined, {
          inteira: true,
        })
      }
    })
  }
}
