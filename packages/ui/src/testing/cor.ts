/**
 * Conta de cor sem dependências: lê os tokens `oklch(...)` do tema, converte
 * para sRGB e calcula a razão de contraste da WCAG. Usada pelo teste de
 * contraste e exportada para as telas que queiram conferir um par novo.
 */

export type Token = { l: number; c: number; h: number; alfa: number }
export type RgbLinear = readonly [number, number, number]

const OKLCH = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)%)?\s*\)/

function escapar(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Lê as declarações `--nome: oklch(...)` do bloco do seletor (`:root` ou `.dark`). */
export function parseTokens(css: string, seletor: string): Record<string, Token> {
  const bloco = new RegExp(`(?:^|\\n)\\s*${escapar(seletor)}\\s*\\{([^}]*)\\}`).exec(css)
  const corpo = bloco?.[1]
  if (corpo === undefined) throw new Error(`Bloco ${seletor} não encontrado no CSS`)
  const tokens: Record<string, Token> = {}
  for (const decl of corpo.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    const nome = decl[1]
    const valor = decl[2]
    if (nome === undefined || valor === undefined) continue
    const m = OKLCH.exec(valor)
    if (!m) continue
    tokens[nome] = {
      l: Number(m[1]),
      c: Number(m[2]),
      h: Number(m[3]),
      alfa: m[4] === undefined ? 1 : Number(m[4]) / 100,
    }
  }
  return tokens
}

/** OKLCH para sRGB linear (sem limitar ao gamut). */
export function oklchParaSrgbLinear(l: number, c: number, h: number): RgbLinear {
  const rad = (h * Math.PI) / 180
  const a = c * Math.cos(rad)
  const b = c * Math.sin(rad)
  const l1 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m1 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s1 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l1 - 3.3077115913 * m1 + 0.2309699292 * s1,
    -1.2684380046 * l1 + 2.6097574011 * m1 - 0.3413193965 * s1,
    -0.0041960863 * l1 - 0.7034186147 * m1 + 1.707614701 * s1,
  ]
}

function limitar(x: number): number {
  return Math.min(1, Math.max(0, x))
}

function linearParaGama(x: number): number {
  const v = limitar(x)
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
}

function gamaParaLinear(x: number): number {
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
}

export function tokenParaRgb(t: Token): RgbLinear {
  return oklchParaSrgbLinear(t.l, t.c, t.h)
}

/** Mistura `fg` com opacidade `alfa` sobre `bg`, como o navegador: em sRGB com gama. */
export function compor(fg: RgbLinear, alfa: number, bg: RgbLinear): RgbLinear {
  const misturar = (f: number, b: number) =>
    gamaParaLinear(linearParaGama(f) * alfa + linearParaGama(b) * (1 - alfa))
  return [misturar(fg[0], bg[0]), misturar(fg[1], bg[1]), misturar(fg[2], bg[2])]
}

/** `color-mix(in oklch, a, b pctB%)` para tokens sem transparência. */
export function misturarOklch(a: Token, b: Token, pctB: number): Token {
  const t = pctB / 100
  return {
    l: a.l * (1 - t) + b.l * t,
    c: a.c * (1 - t) + b.c * t,
    h: a.h,
    alfa: 1,
  }
}

export function luminancia(cor: RgbLinear): number {
  const [r, g, b] = cor
  return 0.2126 * limitar(r) + 0.7152 * limitar(g) + 0.0722 * limitar(b)
}

export function contraste(a: RgbLinear, b: RgbLinear): number {
  const la = luminancia(a)
  const lb = luminancia(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
