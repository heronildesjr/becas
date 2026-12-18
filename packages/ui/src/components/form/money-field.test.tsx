import { renderToStaticMarkup } from 'react-dom/server'
import { useForm } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { MoneyField, textoDeCentavos } from './money-field'

interface Valores {
  custo: number | null
}

function Formulario({
  valor,
  erro,
  children,
}: {
  valor: number | null
  erro?: string
  children: (control: ReturnType<typeof useForm<Valores>>['control']) => React.ReactNode
}) {
  const form = useForm<Valores>({ defaultValues: { custo: valor } })
  if (erro) form.setError('custo', { message: erro })
  return <form>{children(form.control)}</form>
}

describe('textoDeCentavos', () => {
  it('formata sem o prefixo', () => {
    expect(textoDeCentavos(8550)).toBe('85,50')
    expect(textoDeCentavos(125000)).toBe('1.250,00')
    expect(textoDeCentavos(5)).toBe('0,05')
    expect(textoDeCentavos(0)).toBe('0,00')
  })

  it('vazio, nulo e NaN viram texto vazio', () => {
    expect(textoDeCentavos(null)).toBe('')
    expect(textoDeCentavos(undefined)).toBe('')
    expect(textoDeCentavos(Number.NaN)).toBe('')
  })
})

describe('MoneyField', () => {
  it('mostra o prefixo, o teclado decimal e o valor formatado a partir de centavos', () => {
    const html = renderToStaticMarkup(
      <Formulario valor={8550}>
        {(control) => <MoneyField control={control} name="custo" label="Custo unitário" />}
      </Formulario>,
    )
    expect(html).toContain('for="custo"')
    expect(html).toContain('>R$<')
    expect(html).toMatch(/<input[^>]*inputMode="decimal"/)
    expect(html).toContain('value="85,50"')
  })

  it('com valor nulo, o campo fica vazio e sem dica numérica (não lê como custo zero)', () => {
    const html = renderToStaticMarkup(
      <Formulario valor={null}>
        {(control) => <MoneyField control={control} name="custo" />}
      </Formulario>,
    )
    expect(html).toContain('value=""')
    expect(html).not.toContain('placeholder="0,00"')
  })

  it('anuncia o erro no campo', () => {
    const html = renderToStaticMarkup(
      <Formulario valor={null} erro="Valor inválido">
        {(control) => <MoneyField control={control} name="custo" label="Custo" required />}
      </Formulario>,
    )
    const id = /<p id="([^"]+)"[^>]*>Valor inválido<\/p>/.exec(html)?.[1]
    expect(id).toBeTruthy()
    expect(html).toMatch(new RegExp(`<input[^>]*aria-describedby="${id}"`))
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('aria-required="true"')
  })

  it('o prefixo é decorativo para o leitor de tela', () => {
    const html = renderToStaticMarkup(
      <Formulario valor={100}>
        {(control) => <MoneyField control={control} name="custo" label="Custo" />}
      </Formulario>,
    )
    expect(html).toMatch(/<span[^>]*aria-hidden="true"[^>]*>R\$<\/span>/)
  })

  it('pode ser desabilitado', () => {
    const html = renderToStaticMarkup(
      <Formulario valor={100}>
        {(control) => <MoneyField control={control} name="custo" disabled />}
      </Formulario>,
    )
    expect(html).toMatch(/<input[^>]*disabled=""/)
  })
})
