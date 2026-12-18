import type { CSSProperties } from 'react'
import { MODELOS, incluiBarras, type ModeloDeFolha } from '../lib/etiquetas-layout'

interface Props {
  modelo: ModeloDeFolha
  /** Código puro da unidade: vai no QR, nas barras e em texto. */
  codigo: string
  /** A peça numa linha: "Beca tradicional M Preto". */
  peca: string
  /** Código de barras ligado pela pessoa (o modelo pequeno nunca leva, qualquer que seja o valor). */
  barras: boolean
  /** Imagens já geradas; sem elas a etiqueta mostra só o texto. */
  imagens?: { qr: string; barras: string }
}

/**
 * Uma etiqueta: QR à esquerda; à direita o código em texto grande (serve de plano B se a leitura
 * falhar), a peça numa linha e, quando cabe e está ligado, o código de barras embaixo. Sem logotipo.
 */
export function Etiqueta({ modelo, codigo, peca, barras, imagens }: Props) {
  const spec = MODELOS[modelo]
  const d = spec.desenho
  const comBarras = incluiBarras(modelo, barras)
  const raiz: CSSProperties = {
    width: `${spec.etiquetaMm.largura}mm`,
    height: `${spec.etiquetaMm.altura}mm`,
    padding: `${d.paddingMm}mm`,
    gap: `${d.paddingMm}mm`,
  }
  return (
    <div
      data-etiqueta={codigo}
      style={raiz}
      className="box-border flex items-center overflow-hidden bg-background text-foreground"
    >
      {imagens ? (
        <img
          src={imagens.qr}
          alt=""
          style={{ width: `${d.qrMm}mm`, height: `${d.qrMm}mm` }}
          className="shrink-0"
        />
      ) : (
        <span style={{ width: `${d.qrMm}mm`, height: `${d.qrMm}mm` }} className="shrink-0 border" />
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center" style={{ gap: '0.5mm' }}>
        <span
          className="font-mono font-bold leading-none"
          style={{ fontSize: `${d.fonteCodigoPt}pt` }}
        >
          {codigo}
        </span>
        <span
          className={
            modelo === 'A4_21' || modelo === 'A4_33'
              ? 'line-clamp-2 leading-tight'
              : 'block truncate leading-tight'
          }
          style={{ fontSize: `${d.fontePecaPt}pt` }}
          title={peca}
        >
          {peca}
        </span>
        {comBarras && imagens && (
          <img
            src={imagens.barras}
            alt=""
            data-barras
            style={{ height: `${d.barrasAlturaMm}mm` }}
            className="w-full object-contain object-left"
          />
        )}
      </div>
    </div>
  )
}
