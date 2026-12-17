import { describe, expect, it } from 'vitest'
import type { UseFormSetError } from 'react-hook-form'
import { aplicarErrosDoServidor } from './form-error'
import { ErroApi } from './http-error'

interface Valores {
  nome: string
  tamanhos: { rotulo: string }[]
}

function erro(details: { path: string; message: string }[]): ErroApi {
  return new ErroApi(400, 'Dados inválidos', 'VALIDACAO', details)
}

function espiao() {
  const chamadas: [string, string | undefined][] = []
  const setError: UseFormSetError<Valores> = (nome, e) => {
    chamadas.push([nome, e.message])
  }
  return { chamadas, setError }
}

describe('aplicarErrosDoServidor', () => {
  it('aplica o caminho exato', () => {
    const { chamadas, setError } = espiao()
    const ok = aplicarErrosDoServidor<Valores>(
      erro([{ path: 'nome', message: 'Repetido' }]),
      setError,
      ['nome'],
    )
    expect(ok).toBe(true)
    expect(chamadas).toEqual([['nome', 'Repetido']])
  })

  it('aplica caminhos de lista pelo prefixo', () => {
    const { chamadas, setError } = espiao()
    const ok = aplicarErrosDoServidor<Valores>(
      erro([
        { path: 'tamanhos.2.rotulo', message: 'Rótulo repetido' },
        { path: 'tamanhos', message: 'O tamanho M tem variantes' },
      ]),
      setError,
      ['nome'],
      ['tamanhos.'],
    )
    expect(ok).toBe(true)
    expect(chamadas).toEqual([
      ['tamanhos.2.rotulo', 'Rótulo repetido'],
      ['tamanhos', 'O tamanho M tem variantes'],
    ])
  })

  it('ignora caminho que não casa e devolve false', () => {
    const { chamadas, setError } = espiao()
    const ok = aplicarErrosDoServidor<Valores>(
      erro([{ path: 'tamanhosX.0', message: 'x' }]),
      setError,
      ['nome'],
      ['tamanhos.'],
    )
    expect(ok).toBe(false)
    expect(chamadas).toEqual([])
  })

  it('erro que não é da API não aplica nada', () => {
    const { setError } = espiao()
    expect(aplicarErrosDoServidor<Valores>(new Error('x'), setError, ['nome'])).toBe(false)
  })
})
