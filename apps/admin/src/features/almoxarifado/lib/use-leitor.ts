import { useRef, useState, type KeyboardEvent } from 'react'
import { CAMPO_NOVO, aoApertarEnter, type EstadoDoCampo } from './leitor'

/**
 * Campo de leitura: o leitor USB digita o código e manda Enter. O hook guarda o texto, entrega o
 * código normalizado ao Enter e limpa o campo. Sem captura global de teclas.
 */
export function useLeitor(aoLer: (codigo: string) => void) {
  const [texto, setTexto] = useState('')
  const estado = useRef<EstadoDoCampo>(CAMPO_NOVO)

  const aoTeclar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    // O Enter do leitor nunca pode enviar um formulário que esteja por perto.
    e.preventDefault()
    const resultado = aoApertarEnter(e.currentTarget.value, estado.current, performance.now())
    estado.current = resultado.estado
    if (resultado.codigo !== null) {
      setTexto('')
      aoLer(resultado.codigo)
    }
  }

  return { texto, setTexto, aoTeclar }
}
