import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  compor,
  contraste,
  misturarOklch,
  parseTokens,
  tokenParaRgb,
  type RgbLinear,
  type Token,
} from '../testing/cor'

const css = readFileSync(fileURLToPath(new URL('./theme.css', import.meta.url)), 'utf8')

const TEMAS = { claro: parseTokens(css, ':root'), escuro: parseTokens(css, '.dark') }
type Tema = keyof typeof TEMAS

const SUPERFICIES = [
  'background',
  'card',
  'popover',
  'muted',
  'accent',
  'secondary',
  'sidebar',
  'sidebar-accent',
]
const BASES_SUAVES = ['background', 'card', 'popover']
const BASES_BORDA = ['background', 'card', 'popover', 'sidebar', 'muted']
const SEMANTICOS = ['destructive', 'success', 'warning', 'info']

function t(tema: Tema, nome: string): Token {
  const token = TEMAS[tema][nome]
  if (!token) throw new Error(`Token ${nome} ausente no tema ${tema}`)
  return token
}

function rgb(tema: Tema, nome: string): RgbLinear {
  return tokenParaRgb(t(tema, nome))
}

/** Cor translúcida do token composta sobre a superfície. */
function sobre(tema: Tema, nome: string, superficie: string, alfa?: number): RgbLinear {
  const token = t(tema, nome)
  return compor(tokenParaRgb(token), alfa ?? token.alfa, rgb(tema, superficie))
}

type Medida = { fundo: string; razao: number }
type Par = {
  nome: string
  minimo: number
  medir: (tema: Tema) => Medida[]
}

function porSuperficie(
  superficies: string[],
  calcular: (tema: Tema, superficie: string) => number,
): (tema: Tema) => Medida[] {
  return (tema) => superficies.map((s) => ({ fundo: s, razao: calcular(tema, s) }))
}

const PARES: Par[] = [
  {
    nome: 'foreground sobre 8 superfícies',
    minimo: 7,
    medir: porSuperficie(SUPERFICIES, (tema, s) =>
      contraste(rgb(tema, 'foreground'), rgb(tema, s)),
    ),
  },
  {
    nome: 'muted-foreground sobre 8 superfícies',
    minimo: 4.5,
    medir: porSuperficie(SUPERFICIES, (tema, s) =>
      contraste(rgb(tema, 'muted-foreground'), rgb(tema, s)),
    ),
  },
  {
    nome: 'primary-foreground sobre primary',
    minimo: 4.5,
    medir: (tema) => [
      {
        fundo: 'primary',
        razao: contraste(rgb(tema, 'primary-foreground'), rgb(tema, 'primary')),
      },
    ],
  },
  {
    nome: 'primary-foreground sobre hover do primário',
    minimo: 4.5,
    medir: (tema) => [
      {
        fundo: 'primary 84% + background 16%',
        razao: contraste(
          rgb(tema, 'primary-foreground'),
          tokenParaRgb(misturarOklch(t(tema, 'primary'), t(tema, 'background'), 16)),
        ),
      },
    ],
  },
  {
    nome: 'secondary-foreground sobre secondary',
    minimo: 4.5,
    medir: (tema) => [
      {
        fundo: 'secondary',
        razao: contraste(rgb(tema, 'secondary-foreground'), rgb(tema, 'secondary')),
      },
    ],
  },
  ...SEMANTICOS.map<Par>((sem) => ({
    nome: `${sem} (texto) sobre 8 superfícies`,
    minimo: 4.5,
    medir: porSuperficie(SUPERFICIES, (tema, s) => contraste(rgb(tema, sem), rgb(tema, s))),
  })),
  ...SEMANTICOS.map<Par>((sem) => ({
    nome: `${sem} sobre o próprio fundo suave de 12%`,
    minimo: 4.5,
    medir: porSuperficie(BASES_SUAVES, (tema, s) =>
      contraste(rgb(tema, sem), sobre(tema, sem, s, 0.12)),
    ),
  })),
  {
    nome: 'destructive sobre fundo suave de 20% (botão e hover)',
    minimo: 4.5,
    medir: porSuperficie(BASES_SUAVES, (tema, s) =>
      contraste(rgb(tema, 'destructive'), sobre(tema, 'destructive', s, 0.2)),
    ),
  },
  ...SEMANTICOS.map<Par>((sem) => ({
    nome: `${sem}-foreground sobre ${sem} sólido`,
    minimo: 4.5,
    medir: (tema) => [
      {
        fundo: sem,
        razao: contraste(rgb(tema, `${sem}-foreground`), rgb(tema, sem)),
      },
    ],
  })),
  {
    nome: 'borda de input sobre 5 superfícies',
    minimo: 3,
    medir: porSuperficie(BASES_BORDA, (tema, s) =>
      contraste(sobre(tema, 'input', s), rgb(tema, s)),
    ),
  },
  {
    nome: 'anel de foco ring/50 sobre 5 superfícies',
    minimo: 3,
    medir: porSuperficie(BASES_BORDA, (tema, s) =>
      contraste(sobre(tema, 'ring', s, 0.5), rgb(tema, s)),
    ),
  },
  ...[1, 2, 3, 4, 5].map<Par>((n) => ({
    nome: `chart-${n} sobre background, card e popover`,
    minimo: 3,
    medir: porSuperficie(BASES_SUAVES, (tema, s) =>
      contraste(rgb(tema, `chart-${n}`), rgb(tema, s)),
    ),
  })),
  {
    nome: 'tooltip (background sobre foreground)',
    minimo: 7,
    medir: (tema) => [
      {
        fundo: 'foreground',
        razao: contraste(rgb(tema, 'background'), rgb(tema, 'foreground')),
      },
    ],
  },
]

function pior(medidas: Medida[]): Medida {
  return medidas.reduce((a, b) => (b.razao < a.razao ? b : a))
}

describe('contraste WCAG do tema', () => {
  for (const tema of Object.keys(TEMAS) as Tema[]) {
    describe(tema, () => {
      for (const par of PARES) {
        const worst = pior(par.medir(tema))
        const titulo = `${tema}: ${par.nome} = ${worst.razao.toFixed(2)} em ${worst.fundo} (min ${par.minimo})`
        it(titulo, () => {
          expect(worst.razao).toBeGreaterThanOrEqual(par.minimo)
        })
      }
    })
  }
})

describe('estrutura do tema', () => {
  const nomes = (tema: Tema) => Object.keys(TEMAS[tema]).sort()

  it('os dois temas definem o mesmo conjunto de tokens', () => {
    expect(nomes('escuro')).toEqual(nomes('claro'))
  })

  it('todo neutro tem chroma 0', () => {
    const cromaticos = new Set([...SEMANTICOS, ...SEMANTICOS.map((s) => `${s}-foreground`)])
    for (const tema of Object.keys(TEMAS) as Tema[]) {
      const quebrados = Object.entries(TEMAS[tema])
        .filter(([nome, token]) => !cromaticos.has(nome) && token.c !== 0)
        .map(([nome]) => `${tema}:${nome}`)
      expect(quebrados).toEqual([])
    }
  })

  it('semânticos têm chroma baixo e seus foregrounds quase neutros', () => {
    for (const tema of Object.keys(TEMAS) as Tema[]) {
      for (const sem of SEMANTICOS) {
        expect(t(tema, sem).c).toBeLessThanOrEqual(0.14)
        expect(t(tema, `${sem}-foreground`).c).toBeLessThanOrEqual(0.03)
      }
    }
  })

  it('a escada de superfícies do escuro cresce estritamente', () => {
    const escada = ['background', 'sidebar', 'card', 'popover', 'muted', 'secondary', 'accent']
    const ls = escada.map((nome) => t('escuro', nome).l)
    ls.slice(1).forEach((l, i) => {
      expect(l).toBeGreaterThan(ls[i] ?? Infinity)
    })
  })

  it('não existem tokens de marca, categoria ou financeiro', () => {
    expect(css).not.toMatch(/--(?:brand|cat|fin)-/)
  })

  it('todo --color-* do @theme aponta para variável definida', () => {
    const definidas = new Set(Object.keys(TEMAS.claro))
    definidas.add('font-sans')
    const apontamentos = [...css.matchAll(/--color-([\w-]+):\s*var\(--([\w-]+)\)/g)]
    expect(apontamentos.length).toBeGreaterThan(30)
    for (const m of apontamentos) {
      expect(definidas.has(m[2] ?? ''), `--color-${m[1]} aponta para --${m[2]}`).toBe(true)
    }
  })

  it('não depende de tw-animate-css nem de shadcn/tailwind.css', () => {
    expect(css).not.toMatch(/tw-animate-css|shadcn\/tailwind\.css/)
  })
})
