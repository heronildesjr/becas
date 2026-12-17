import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Input } from '../ui/input'
import { Field } from './field'

describe('Field', () => {
  it('liga o erro ao controle por aria-describedby', () => {
    const html = renderToStaticMarkup(
      <Field label="E-mail" htmlFor="email" error="E-mail inválido">
        <Input id="email" />
      </Field>,
    )
    const id = /<p id="([^"]+)"[^>]*>E-mail inválido<\/p>/.exec(html)?.[1]
    expect(id).toBeTruthy()
    expect(html).toContain(`aria-describedby="${id}"`)
  })

  it('mostra a descrição só quando não há erro', () => {
    const com = renderToStaticMarkup(
      <Field label="Nome" description="Como aparece na lista">
        <Input />
      </Field>,
    )
    expect(com).toContain('Como aparece na lista')
    const erro = renderToStaticMarkup(
      <Field label="Nome" description="Como aparece na lista" error="Obrigatório">
        <Input />
      </Field>,
    )
    expect(erro).not.toContain('Como aparece na lista')
  })

  it('marca o campo obrigatório com asterisco', () => {
    const obrigatorio = renderToStaticMarkup(
      <Field label="Nome" required>
        <Input />
      </Field>,
    )
    expect(obrigatorio).toContain('*')
    const opcional = renderToStaticMarkup(
      <Field label="Nome">
        <Input />
      </Field>,
    )
    expect(opcional).not.toContain('*')
  })
})
