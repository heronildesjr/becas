import { describe, expect, it } from 'vitest'
import { gerarCodigo } from '@becas/shared'
import {
  CAMPO_NOVO,
  INTERVALO_ENTER_MS,
  JANELA_REPETICAO_CAMERA_MS,
  aoApertarEnter,
  conferirCodigoLido,
  ehRepeticaoDaCamera,
} from './leitor'

describe('aoApertarEnter', () => {
  it('entrega o código normalizado', () => {
    const r = aoApertarEnter('  b0000018  ', CAMPO_NOVO, 1000)
    expect(r.codigo).toBe('B0000018')
    expect(r.estado.ultimoEnterEm).toBe(1000)
  })

  it('ignora Enter com o campo vazio e não consome a guarda', () => {
    const r = aoApertarEnter('   ', CAMPO_NOVO, 1000)
    expect(r.codigo).toBeNull()
    expect(r.estado).toBe(CAMPO_NOVO)
  })

  it('conta uma vez só quando o leitor manda CR e LF em sequência', () => {
    const primeiro = aoApertarEnter('B0000018', CAMPO_NOVO, 1000)
    const segundo = aoApertarEnter('B0000018', primeiro.estado, 1000 + INTERVALO_ENTER_MS - 1)
    expect(segundo.codigo).toBeNull()
  })

  it('aceita o próximo Enter depois do intervalo', () => {
    const primeiro = aoApertarEnter('B0000018', CAMPO_NOVO, 1000)
    const segundo = aoApertarEnter('B0000026', primeiro.estado, 1000 + INTERVALO_ENTER_MS)
    expect(segundo.codigo).toBe('B0000026')
  })

  it('extrai o código do último trecho de uma URL', () => {
    const r = aoApertarEnter('https://exemplo.test/u/b0000018?x=1', CAMPO_NOVO, 5)
    expect(r.codigo).toBe('B0000018')
  })
})

describe('conferirCodigoLido', () => {
  it('aceita código gerado com dígito verificador certo', () => {
    const codigo = gerarCodigo(18)
    expect(conferirCodigoLido(codigo.toLowerCase())).toEqual({ ok: true, codigo })
  })

  it('recusa código gerado com dígito verificador errado', () => {
    const certo = gerarCodigo(18)
    const errado = `${certo.slice(0, -1)}${(Number(certo.slice(-1)) + 1) % 10}`
    const r = conferirCodigoLido(errado)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.motivo).toContain('dígito verificador')
  })

  it('deixa passar código legado', () => {
    expect(conferirCodigoLido('ac-0412')).toEqual({ ok: true, codigo: 'AC-0412' })
  })

  it('recusa formato que o sistema não aceita', () => {
    expect(conferirCodigoLido('a b').ok).toBe(false)
    expect(conferirCodigoLido('').ok).toBe(false)
  })
})

describe('ehRepeticaoDaCamera', () => {
  it('ignora o mesmo código dentro da janela', () => {
    const ultima = { codigo: 'B0000018', em: 1000 }
    expect(ehRepeticaoDaCamera(ultima, 'B0000018', 1000 + JANELA_REPETICAO_CAMERA_MS - 1)).toBe(
      true,
    )
  })

  it('aceita o mesmo código depois da janela e outro código a qualquer hora', () => {
    const ultima = { codigo: 'B0000018', em: 1000 }
    expect(ehRepeticaoDaCamera(ultima, 'B0000018', 1000 + JANELA_REPETICAO_CAMERA_MS)).toBe(false)
    expect(ehRepeticaoDaCamera(ultima, 'B0000026', 1001)).toBe(false)
    expect(ehRepeticaoDaCamera(null, 'B0000018', 1)).toBe(false)
  })
})
