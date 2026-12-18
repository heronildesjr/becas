/**
 * Geração de QR e Code 128 em SVG no navegador (`bwip-js`, importado sob demanda: só a tela de
 * etiquetas paga o custo). O SVG vira um `data:` URI para ir num `<img>`: nada de HTML injetado.
 */

export interface GeradorDeCodigos {
  /** QR com correção de erro M, só com o código puro da unidade. */
  qr: (codigo: string) => string
  /** Code 128 sem o texto embaixo (o código em texto já está na etiqueta). */
  barras: (codigo: string) => string
}

const FUNDO_BRANCO = 'FFFFFF'

export async function carregarGerador(): Promise<GeradorDeCodigos> {
  const { default: bwip } = await import('bwip-js/browser')
  return {
    qr: (codigo) => {
      const opcoes = {
        bcid: 'qrcode',
        text: codigo,
        eclevel: 'M',
        scale: 4,
        // O padding do bwip-js vale `scale` px por lado e o módulo do QR tem 2 x scale px:
        // 8 dá 4 módulos de margem de silêncio, o que a norma pede.
        padding: 8,
        backgroundcolor: FUNDO_BRANCO,
      }
      return bwip.toSVG(opcoes)
    },
    barras: (codigo) => {
      const opcoes = {
        bcid: 'code128',
        text: codigo,
        scale: 2,
        height: 10,
        includetext: false,
        // 1 unidade = 1 módulo (scale px) por lado: 10 é a margem de silêncio do Code 128.
        paddingwidth: 10,
        paddingheight: 1,
        backgroundcolor: FUNDO_BRANCO,
      }
      return bwip.toSVG(opcoes)
    },
  }
}

/** SVG em texto como endereço de imagem. */
export function svgComoImagem(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export interface CodigosDaEtiqueta {
  qr: string
  barras: string
}

/** Gera as duas imagens de cada código, uma vez por código (as cópias reaproveitam). */
export function gerarImagens(
  gerador: GeradorDeCodigos,
  codigos: readonly string[],
): Map<string, CodigosDaEtiqueta> {
  const mapa = new Map<string, CodigosDaEtiqueta>()
  for (const codigo of codigos) {
    if (mapa.has(codigo)) continue
    mapa.set(codigo, {
      qr: svgComoImagem(gerador.qr(codigo)),
      barras: svgComoImagem(gerador.barras(codigo)),
    })
  }
  return mapa
}
