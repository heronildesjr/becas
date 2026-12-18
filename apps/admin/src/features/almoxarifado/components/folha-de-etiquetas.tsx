import type { CSSProperties } from 'react'
import { MODELOS, distribuir, type Deslocamento, type ModeloDeFolha } from '../lib/etiquetas-layout'
import type { CodigosDaEtiqueta } from '../lib/codigo-svg'
import { Etiqueta } from './etiqueta'

export interface EtiquetaParaImprimir {
  /** Chave única na lista (a mesma unidade repete nas cópias). */
  chave: string
  codigo: string
  peca: string
}

interface Props {
  modelo: ModeloDeFolha
  etiquetas: readonly EtiquetaParaImprimir[]
  inicio: number
  deslocamento: Deslocamento
  barras: boolean
  imagens: ReadonlyMap<string, CodigosDaEtiqueta> | null
  /** Escala da prévia na tela (1 = tamanho real). Na impressão vale sempre 1. */
  escala: number
}

/**
 * As folhas como vão ao papel: cada página tem o tamanho real do modelo e as etiquetas em
 * posição absoluta, em milímetros. Na tela a página é reduzida por `--escala`; na impressão a
 * redução some e o `@page` leva o tamanho do papel, sem margem. A folha é sempre clara (papel).
 */
export function FolhaDeEtiquetas({
  modelo,
  etiquetas,
  inicio,
  deslocamento,
  barras,
  imagens,
  escala,
}: Props) {
  const spec = MODELOS[modelo]
  const { largura, altura } = spec.paginaMm
  const folhas = distribuir(etiquetas.length, modelo, inicio, deslocamento)
  return (
    <div className="area-de-impressao flex flex-col gap-4 print:gap-0">
      <style>{`
        @page { size: ${largura}mm ${altura}mm; margin: 0; }
        .folha-moldura { width: calc(${largura}mm * var(--escala)); height: calc(${altura}mm * var(--escala)); }
        .folha-papel { width: ${largura}mm; height: ${altura}mm; transform: scale(var(--escala)); transform-origin: top left; }
        @media print {
          .folha-moldura { width: ${largura}mm; height: ${altura}mm; overflow: hidden; }
          .folha-moldura:not(:last-child) { break-after: page; }
          .folha-papel { transform: none; }
        }
      `}</style>
      {folhas.map((folha, numero) => (
        <div
          // A folha é só posição: a ordem nunca muda sem recarregar tudo.
          key={numero}
          role="group"
          aria-label={`Folha ${numero + 1} de ${folhas.length}`}
          className="folha-moldura border shadow-card print:border-0 print:shadow-none"
          style={{ '--escala': escala } as CSSProperties}
        >
          <div className="folha-papel papel-claro relative">
            {folha.map((posicionada) => {
              const e = etiquetas[posicionada.indice]
              if (e === undefined) return null
              return (
                <div
                  key={e.chave}
                  className="absolute"
                  style={{ left: `${posicionada.xMm}mm`, top: `${posicionada.yMm}mm` }}
                >
                  <Etiqueta
                    modelo={modelo}
                    codigo={e.codigo}
                    peca={e.peca}
                    barras={barras}
                    imagens={imagens?.get(e.codigo)}
                  />
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
