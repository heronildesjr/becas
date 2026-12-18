import { useEffect, useState } from 'react'
import { carregarGerador, type GeradorDeCodigos } from './codigo-svg'

/** Carrega o gerador de QR e barras sob demanda (pedaço separado do pacote principal). */
export function useGeradorDeCodigos(): { gerador: GeradorDeCodigos | null; falhou: boolean } {
  const [estado, setEstado] = useState<{ gerador: GeradorDeCodigos | null; falhou: boolean }>({
    gerador: null,
    falhou: false,
  })
  useEffect(() => {
    let vivo = true
    carregarGerador().then(
      (gerador) => {
        if (vivo) setEstado({ gerador, falhou: false })
      },
      () => {
        if (vivo) setEstado({ gerador: null, falhou: true })
      },
    )
    return () => {
      vivo = false
    }
  }, [])
  return estado
}
