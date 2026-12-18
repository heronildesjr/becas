import { describe, expect, it } from 'vitest'
import { mensagemDeErroDaCamera } from './camera-erros'

describe('mensagemDeErroDaCamera', () => {
  it('fora de contexto seguro a explicação é a do HTTPS, qualquer que seja o erro', () => {
    expect(mensagemDeErroDaCamera('NotAllowedError', false)).toContain('HTTPS')
    expect(mensagemDeErroDaCamera('', false)).toContain('HTTPS')
  })

  it('permissão negada manda liberar nas permissões do navegador', () => {
    expect(mensagemDeErroDaCamera('NotAllowedError', true)).toContain('Libere a câmera')
  })

  it('sem câmera, em uso e desconhecido têm texto próprio', () => {
    expect(mensagemDeErroDaCamera('NotFoundError', true)).toContain('Nenhuma câmera')
    expect(mensagemDeErroDaCamera('NotReadableError', true)).toContain('em uso')
    expect(mensagemDeErroDaCamera('Outro', true)).toContain('Não foi possível abrir')
  })
})
