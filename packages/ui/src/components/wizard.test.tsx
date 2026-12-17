import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WizardSteps } from './wizard'

const passos = [
  { key: 'dados', label: 'Dados' },
  { key: 'contato', label: 'Contato' },
  { key: 'resumo', label: 'Resumo' },
]

describe('WizardSteps', () => {
  it('marca só o passo atual com aria-current="step"', () => {
    const html = renderToStaticMarkup(<WizardSteps steps={passos} current={1} />)
    expect(html.match(/aria-current="step"/g)).toHaveLength(1)
    expect(html).toMatch(/aria-current="step"[^>]*>.*?Contato/)
  })

  it('diz "Concluído:" para leitor de tela nos passos anteriores', () => {
    const html = renderToStaticMarkup(<WizardSteps steps={passos} current={2} />)
    expect(html.match(/Concluído:/g)).toHaveLength(2)
  })

  it('não anuncia conclusão no primeiro passo', () => {
    const html = renderToStaticMarkup(<WizardSteps steps={passos} current={0} />)
    expect(html).not.toContain('Concluído:')
  })
})
