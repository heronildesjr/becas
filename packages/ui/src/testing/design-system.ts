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
  /** Verificação por cálculo, para o que uma expressão regular não decide. */
  confere?: (linha: string) => boolean
  /** Arquivos (pelo caminho) onde a regra não vale. */
  exceto?: RegExp
}

const PISO_TEXTO_PX = 12

/** Tamanhos arbitrários de texto (`text-[...]`) abaixo do piso de 12px. */
function textoAbaixoDoPiso(linha: string): boolean {
  for (const m of linha.matchAll(/\btext-\[(\d*\.?\d+)(rem|px)\]/g)) {
    const px = Number(m[1]) * (m[2] === 'rem' ? 16 : 1)
    if (px < PISO_TEXTO_PX) return true
  }
  return false
}

/**
 * Grade com colunas só a partir de um ponto de quebra (`sm:grid-cols-2`) e sem
 * `grid-cols-*` base: abaixo dele a trilha implícita cresce até o min-content.
 */
function gradeSemColunaBase(linha: string): boolean {
  for (const trecho of linha.split(/["'`]/)) {
    const fichas = trecho.split(/\s+/)
    if (!fichas.includes('grid')) continue
    const responsiva = fichas.some((f) => /^(?:sm|md|lg|xl|2xl):grid-cols-/.test(f))
    const base = fichas.some((f) => f.startsWith('grid-cols-'))
    if (responsiva && !base) return true
  }
  return false
}

const UTILIDADES_COR =
  '(?:bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|divide|caret|accent|placeholder|shadow)'
const PALETAS =
  '(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)'

export const REGRAS: Regra[] = [
  {
    id: 'raio',
    descricao:
      'rounded-xl, maiores e arbitrários (rounded-[...]) estão fora do shape lock (cards e dialogs usam rounded-lg)',
    padroes: [/\brounded-(?:[a-z]{1,2}-)?[2-4]?xl\b/, /\brounded-(?:[a-z]{1,2}-)?\[/],
  },
  {
    id: 'sombra-solta',
    descricao:
      'sombra só pelos tokens shadow-card, shadow-raised e shadow-overlay (sem shadow solto nem shadow-[...])',
    padroes: [
      /\bshadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner)\b/,
      /(?<![\w-])shadow(?![\w-])/,
      /\bshadow-\[/,
    ],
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
    exceto: /(?:^|\/)theme\.css$/,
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
    padroes: [],
    confere: textoAbaixoDoPiso,
  },
  {
    id: 'grade-sem-coluna-base',
    descricao: 'grid com sm:, md: ou lg:grid-cols-* e sem grid-cols-* base (use grid-cols-1)',
    padroes: [],
    confere: gradeSemColunaBase,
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
        if (regra.exceto?.test(caminho)) continue
        if (regra.padroes.some((p) => p.test(linha)) || regra.confere?.(linha))
          achados.push(`${caminho}:${i + 1} ${regra.id}`)
      }
    })
  }
  return achados
}

/** Lê recursivamente os `.ts`, `.tsx` e `.css` de uma pasta; as chaves levam o `prefixo`. */
export function lerFontes(pasta: string, prefixo = ''): Record<string, string> {
  const fontes: Record<string, string> = {}
  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    const caminho = join(pasta, entrada.name)
    const chave = `${prefixo}/${entrada.name}`
    if (entrada.isDirectory()) {
      if (entrada.name === 'node_modules') continue
      Object.assign(fontes, lerFontes(caminho, chave))
    } else if (/\.(?:tsx?|css)$/.test(entrada.name)) {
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
  ['text-[0.74rem]', 'texto-pequeno'],
  ['text-[11.5px]', 'texto-pequeno'],
  ['text-[.7rem]', 'texto-pequeno'],
  ['shadow', 'sombra-solta'],
  ['shadow-[0_1px_2px_black]', 'sombra-solta'],
  ['rounded-[20px]', 'raio'],
  ['grid gap-3 sm:grid-cols-2', 'grade-sem-coluna-base'],
  ['grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]', 'grade-sem-coluna-base'],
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
  'text-[12px]',
  'text-[0.75rem]',
  'shadow-none',
  'hover:bg-[color-mix(in_oklch,var(--primary),var(--background)_16%)]',
  '<span className="sr-only">Fechar</span>',
  'grid grid-cols-1 gap-3 sm:grid-cols-2',
  'flex gap-3 sm:grid-cols-2',
]
