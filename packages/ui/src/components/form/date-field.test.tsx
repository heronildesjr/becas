import { renderToStaticMarkup } from 'react-dom/server'
import { useForm } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { DateField } from './date-field'

interface Valores {
  data: string
}

function Formulario({
  valor = '',
  erro,
  children,
}: {
  valor?: string
  erro?: string
  children: (control: ReturnType<typeof useForm<Valores>>['control']) => React.ReactNode
}) {
  const form = useForm<Valores>({ defaultValues: { data: valor } })
  if (erro) form.setError('data', { message: erro })
  return <form>{children(form.control)}</form>
}

describe('DateField', () => {
  it('é um campo de data nativo ligado ao rótulo, com o valor do formulário', () => {
    const html = renderToStaticMarkup(
      <Formulario valor="2026-01-12">
        {(control) => <DateField control={control} name="data" label="Data do lote" />}
      </Formulario>,
    )
    expect(html).toContain('for="data"')
    expect(html).toMatch(/<input[^>]*type="date"/)
    expect(html).toContain('value="2026-01-12"')
  })

  it('aplica o limite máximo e mínimo', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => <DateField control={control} name="data" max="2026-12-17" min="2020-01-01" />}
      </Formulario>,
    )
    expect(html).toContain('max="2026-12-17"')
    expect(html).toContain('min="2020-01-01"')
  })

  it('sem valor, o campo fica vazio', () => {
    const html = renderToStaticMarkup(
      <Formulario>{(control) => <DateField control={control} name="data" />}</Formulario>,
    )
    expect(html).toContain('value=""')
  })

  it('anuncia o erro e marca o campo como obrigatório', () => {
    const html = renderToStaticMarkup(
      <Formulario erro="Data inválida">
        {(control) => <DateField control={control} name="data" label="Data" required />}
      </Formulario>,
    )
    const id = /<p id="([^"]+)"[^>]*>Data inválida<\/p>/.exec(html)?.[1]
    expect(id).toBeTruthy()
    expect(html).toMatch(new RegExp(`<input[^>]*aria-describedby="${id}"`))
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('aria-required="true"')
  })
})
