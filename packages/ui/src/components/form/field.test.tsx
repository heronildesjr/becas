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

  it('mantém a descrição visível e ligada ao controle, com ou sem erro', () => {
    const sem = renderToStaticMarkup(
      <Field label="Nome" description="Como aparece na lista">
        <Input />
      </Field>,
    )
    const idSem = /<p id="([^"]+)"[^>]*>Como aparece na lista<\/p>/.exec(sem)?.[1]
    expect(idSem).toBeTruthy()
    expect(sem).toContain(`aria-describedby="${idSem}"`)

    const com = renderToStaticMarkup(
      <Field label="Nome" description="Como aparece na lista" error="Obrigatório">
        <Input />
      </Field>,
    )
    const idDesc = /<p id="([^"]+)"[^>]*>Como aparece na lista<\/p>/.exec(com)?.[1]
    const idErro = /<p id="([^"]+)"[^>]*>Obrigatório<\/p>/.exec(com)?.[1]
    expect(idDesc && idErro).toBeTruthy()
    expect(com).toContain(`aria-describedby="${idDesc} ${idErro}"`)
  })

  it('marca o campo obrigatório com asterisco', () => {
    const obrigatorio = renderToStaticMarkup(
      <Field label="Nome" required>
        <Input />
      </Field>,
    )
    expect(obrigatorio).toContain('*')
    expect(obrigatorio).toMatch(/<span[^>]*aria-hidden="true"[^>]*>\s*\*<\/span>/)
    const opcional = renderToStaticMarkup(
      <Field label="Nome">
        <Input />
      </Field>,
    )
    expect(opcional).not.toContain('*')
  })
})
