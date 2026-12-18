import { describe, expect, it } from 'vitest'
import {
  chaveDaFotoDoServidor,
  contagemDeFotos,
  haFotoComErro,
  haFotoEmAndamento,
  idsDasFotos,
  vagasParaFotos,
  type FotoNova,
} from './fotos-novas'

function foto(chave: string, extra: Partial<FotoNova> = {}): FotoNova {
  return { chave, nome: `${chave}.jpg`, estado: 'pronta', fotoId: `id-${chave}`, ...extra }
}

describe('fotos novas', () => {
  it('até 3 fotos: as vagas diminuem e zeram', () => {
    expect(vagasParaFotos([])).toBe(3)
    expect(vagasParaFotos([foto('a'), foto('b')])).toBe(1)
    expect(vagasParaFotos([foto('a'), foto('b'), foto('c')])).toBe(0)
  })

  it('só as prontas viram fotoIds, na ordem da tela', () => {
    const fotos = [
      foto('a'),
      foto('b', { estado: 'enviando', fotoId: undefined }),
      foto('c', { estado: 'erro', fotoId: undefined, erro: 'x' }),
      foto('d'),
    ]
    expect(idsDasFotos(fotos)).toEqual(['id-a', 'id-d'])
  })

  it('reduzindo e enviando seguram o botão; erro fica para o usuário resolver', () => {
    expect(haFotoEmAndamento([foto('a')])).toBe(false)
    expect(haFotoEmAndamento([foto('a', { estado: 'reduzindo' })])).toBe(true)
    expect(haFotoEmAndamento([foto('a', { estado: 'enviando' })])).toBe(true)
    expect(haFotoComErro([foto('a', { estado: 'erro' })])).toBe(true)
    expect(haFotoComErro([foto('a')])).toBe(false)
  })

  it('fotoIds.N do servidor aponta para a N-ésima foto pronta, ignorando as com erro', () => {
    const fotos = [foto('a', { estado: 'erro', fotoId: undefined }), foto('b'), foto('c')]
    expect(chaveDaFotoDoServidor(fotos, 0)).toBe('b')
    expect(chaveDaFotoDoServidor(fotos, 1)).toBe('c')
    expect(chaveDaFotoDoServidor(fotos, 2)).toBeUndefined()
  })

  it('contagem em texto', () => {
    expect(contagemDeFotos([foto('a'), foto('b')])).toBe('2 de 3 fotos')
    expect(contagemDeFotos([])).toBe('0 de 3 fotos')
  })
})
