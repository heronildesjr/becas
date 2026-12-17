import { describe, expect, it } from 'vitest'
import { assinarUrl, assinaturaValida } from './assinatura'

const SEGREDO = 's'.repeat(40)
const ID = '019a0000-0000-7000-8000-000000000001'
const AGORA = 1_800_000_000_000

function partes(url: string): { exp: number; sig: string } {
  const consulta = new URL(url, 'http://x').searchParams
  return { exp: Number(consulta.get('exp')), sig: consulta.get('sig') ?? '' }
}

describe('assinatura das URLs de arquivo', () => {
  it('aceita a assinatura recém-gerada e monta o caminho da rota', () => {
    const url = assinarUrl(ID, SEGREDO, AGORA)
    expect(url.startsWith(`/api/arquivos/${ID}/conteudo?exp=`)).toBe(true)
    const { exp, sig } = partes(url)
    expect(exp).toBe(AGORA / 1000 + 900)
    expect(assinaturaValida(ID, exp, sig, SEGREDO, AGORA)).toBe(true)
  })

  it('aceita até o instante da validade e recusa depois', () => {
    const { exp, sig } = partes(assinarUrl(ID, SEGREDO, AGORA))
    expect(assinaturaValida(ID, exp, sig, SEGREDO, exp * 1000)).toBe(true)
    expect(assinaturaValida(ID, exp, sig, SEGREDO, exp * 1000 + 1)).toBe(false)
  })

  it('recusa assinatura adulterada, de outro id ou de outro segredo', () => {
    const { exp, sig } = partes(assinarUrl(ID, SEGREDO, AGORA))
    const adulterada = `${sig.slice(0, -1)}${sig.endsWith('0') ? '1' : '0'}`
    expect(assinaturaValida(ID, exp, adulterada, SEGREDO, AGORA)).toBe(false)
    expect(assinaturaValida('019a0000-0000-7000-8000-000000000002', exp, sig, SEGREDO, AGORA)).toBe(
      false,
    )
    expect(assinaturaValida(ID, exp, sig, 'outro'.repeat(10), AGORA)).toBe(false)
  })

  it('recusa expiração estendida à mão', () => {
    const { exp, sig } = partes(assinarUrl(ID, SEGREDO, AGORA))
    expect(assinaturaValida(ID, exp + 3600, sig, SEGREDO, AGORA)).toBe(false)
  })

  it('recusa assinatura que não é hexadecimal, curta ou vazia', () => {
    const { exp } = partes(assinarUrl(ID, SEGREDO, AGORA))
    for (const ruim of ['', 'zz', 'abc', 'x'.repeat(64)]) {
      expect(assinaturaValida(ID, exp, ruim, SEGREDO, AGORA)).toBe(false)
    }
    expect(assinaturaValida(ID, Number.NaN, 'a'.repeat(64), SEGREDO, AGORA)).toBe(false)
  })
})
