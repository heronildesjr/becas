import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Regras do design system que o lint não cobre. Cada pacote com tela roda
 * `verificar` sobre as próprias fontes num teste e espera lista vazia.
 */
export interface Regra {
  id: string
  descricao: string
  padroes: RegExp[]
}

const UTILIDADES_COR =
  '(?:bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|divide|caret|accent|placeholder|shadow)'
const PALETAS =
  '(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)'

export const REGRAS: Regra[] = [
  {
    id: 'raio',
    descricao: 'rounded-xl e maiores estão fora do shape lock (cards e dialogs usam rounded-lg)',
    padroes: [/\brounded-(?:[a-z]{1,2}-)?[2-4]?xl\b/],
  },
  {
    id: 'sombra-solta',
    descricao: 'sombra só pelos tokens shadow-card, shadow-raised e shadow-overlay',
    padroes: [/\bshadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner)\b/],
  },
  {
    id: 'cor-fora-dos-tokens',
    descricao: 'cor do Tailwind fora dos tokens do tema',
    padroes: [
      new RegExp(`\\b${UTILIDADES_COR}-${PALETAS}-\\d{2,3}\\b`),
      /\b(?:bg|text|border|ring|fill|stroke)-(?:white|black)\b/,
    ],
  },
  {
    id: 'cor-literal',
    descricao: 'cor literal em TSX (use os tokens)',
    padroes: [/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab)a?\(/i],
  },
  {
    id: 'resto-animacao',
    descricao: 'classes de animação do tw-animate-css (use as variantes do tema)',
    padroes: [
      /\b(?:animate-in|animate-out|fade-(?:in|out)-\d+|zoom-(?:in|out)-\d+|slide-(?:in-from|out-to)-[a-z]+-\d+)\b/,
    ],
  },
  {
    id: 'token-de-marca',
    descricao: 'tokens de marca, categoria ou financeiro não existem no tema monocromático',
    padroes: [/\b(?:bg|text|border|ring|fill|stroke)-(?:brand|cat-\d|fin-)/],
  },
  {
    id: 'texto-pequeno',
    descricao: 'texto abaixo de 12px (piso é text-xs)',
    padroes: [/\btext-\[(?:0?\.[0-6]\d*rem|\d(?:\.\d+)?px|1[01](?:\.\d+)?px)\]/],
  },
  {
    id: 'ingles-residual',
    descricao: 'texto em inglês nos primitives (textos de UI são pt-BR)',
    padroes: [
      /sr-only">\s*(?:Close|Open|Toggle|More|Previous|Next)\b|Command Palette|Search for a command/,
    ],
  },
]

const ARQUIVO_DE_TESTE = /\.test\.[cm]?[jt]sx?$/
const PASTA_DE_TESTING = /(?:^|\/)testing\//

/** Aplica as regras a cada linha das fontes e devolve `arquivo:linha regra`. */
export function verificar(fontes: Record<string, string>): string[] {
  const achados: string[] = []
  for (const [arquivo, codigo] of Object.entries(fontes)) {
    const caminho = arquivo.replaceAll('\\', '/')
    if (ARQUIVO_DE_TESTE.test(caminho) || PASTA_DE_TESTING.test(caminho)) continue
    codigo.split('\n').forEach((linha, i) => {
      for (const regra of REGRAS) {
        if (regra.padroes.some((p) => p.test(linha)))
          achados.push(`${caminho}:${i + 1} ${regra.id}`)
      }
    })
  }
  return achados
}

/** Lê recursivamente os `.ts` e `.tsx` de uma pasta; as chaves levam o `prefixo`. */
export function lerFontes(pasta: string, prefixo = ''): Record<string, string> {
  const fontes: Record<string, string> = {}
  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    const caminho = join(pasta, entrada.name)
    const chave = `${prefixo}/${entrada.name}`
    if (entrada.isDirectory()) {
      if (entrada.name === 'node_modules') continue
      Object.assign(fontes, lerFontes(caminho, chave))
    } else if (/\.tsx?$/.test(entrada.name)) {
      fontes[chave] = readFileSync(caminho, 'utf8')
    }
  }
  return fontes
}

/** Exemplos para o autoteste das regras: cada um deve acusar a regra indicada. */
export const EXEMPLOS_ACUSADOS: ReadonlyArray<readonly [exemplo: string, regra: string]> = [
  ['bg-red-500', 'cor-fora-dos-tokens'],
  ['text-amber-600', 'cor-fora-dos-tokens'],
  ['bg-white', 'cor-fora-dos-tokens'],
  ['rounded-t-xl', 'raio'],
  ['rounded-xl', 'raio'],
  ['shadow-md', 'sombra-solta'],
  ['data-open:animate-in', 'resto-animacao'],
  ['slide-in-from-top-2', 'resto-animacao'],
  ['#fff', 'cor-literal'],
  ['oklch(0.2 0 0)', 'cor-literal'],
  ['bg-brand', 'token-de-marca'],
  ['text-cat-3', 'token-de-marca'],
  ['text-[10px]', 'texto-pequeno'],
  ['text-[0.6rem]', 'texto-pequeno'],
  ['<span className="sr-only">Close</span>', 'ingles-residual'],
]

/** Exemplos que as regras não podem acusar. */
export const EXEMPLOS_LIMPOS: readonly string[] = [
  'rounded-lg',
  'rounded-md',
  'shadow-card',
  'text-destructive',
  'bg-success/12',
  'text-[0.8rem]',
  'hover:bg-[color-mix(in_oklch,var(--primary),var(--background)_16%)]',
  '<span className="sr-only">Fechar</span>',
]
