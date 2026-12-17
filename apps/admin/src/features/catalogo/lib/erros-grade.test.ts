import { describe, expect, it } from 'vitest'
import { ErroApi } from '@/lib/http-error'
import { tamanhoIdNaLista } from './erros-grade'

describe('tamanhoIdNaLista', () => {
  it('leva tamanhos.N.id para a lista e junta repetidos', () => {
    const erro = new ErroApi(400, 'Inválido', 'VALIDACAO', [
      { path: 'tamanhos.2.id', message: 'Tamanho de outra grade' },
      { path: 'tamanhos.3.id', message: 'Tamanho de outra grade' },
      { path: 'tamanhos.1.rotulo', message: 'Rótulo repetido' },
      { path: 'nome', message: 'Nome já existe' },
    ])
    const r = tamanhoIdNaLista(erro)
    expect(r).toBeInstanceOf(ErroApi)
    expect((r as ErroApi).details.map((d) => d.path)).toEqual([
      'tamanhos',
      'tamanhos.1.rotulo',
      'nome',
    ])
  })

  it('não mexe no que não é ErroApi', () => {
    const e = new Error('x')
    expect(tamanhoIdNaLista(e)).toBe(e)
  })
})
