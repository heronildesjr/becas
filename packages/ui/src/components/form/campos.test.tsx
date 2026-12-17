import { renderToStaticMarkup } from 'react-dom/server'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { CheckboxField } from './checkbox-field'
import { NumberField } from './number-field'
import { TextareaField } from './textarea-field'

interface Valores {
  qtd: number | null
  texto: string
  marcado: boolean
}

function Formulario({
  erro,
  children,
}: {
  erro?: keyof Valores
  children: (control: ReturnType<typeof useForm<Valores>>['control']) => React.ReactNode
}) {
  const form = useForm<Valores>({ defaultValues: { qtd: 3, texto: 'olá', marcado: true } })
  if (erro) form.setError(erro, { message: 'Campo inválido' })
  return <form>{children(form.control)}</form>
}

describe('NumberField', () => {
  it('mostra rótulo, valor, sufixo e limites', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => (
          <NumberField
            control={control}
            name="qtd"
            label="Dias"
            min={0}
            max={30}
            sufixo="dias"
            required
          />
        )}
      </Formulario>,
    )
    expect(html).toContain('for="qtd"')
    expect(html).toContain('value="3"')
    expect(html).toContain('min="0"')
    expect(html).toContain('max="30"')
    expect(html).toContain('aria-required="true"')
    expect(html).toContain('>dias<')
  })

  it('liga o erro ao input, não ao contêiner', () => {
    const html = renderToStaticMarkup(
      <Formulario erro="qtd">
        {(control) => <NumberField control={control} name="qtd" label="Dias" sufixo="dias" />}
      </Formulario>,
    )
    const id = /<p id="([^"]+)"[^>]*>Campo inválido<\/p>/.exec(html)?.[1]
    expect(id).toBeTruthy()
    expect(html).toMatch(new RegExp(`<input[^>]*aria-describedby="${id}"`))
    expect(html).toContain('aria-invalid="true"')
  })
})

describe('TextareaField', () => {
  it('mostra rótulo, linhas, limite e descrição ligada', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => (
          <TextareaField
            control={control}
            name="texto"
            label="Descrição"
            rows={4}
            maxLength={500}
            description="Até 500 caracteres"
          />
        )}
      </Formulario>,
    )
    expect(html).toContain('for="texto"')
    expect(html).toContain('rows="4"')
    expect(html).toContain('maxLength="500"')
    expect(html).toContain('>olá</textarea>')
    const id = /<p id="([^"]+)"[^>]*>Até 500 caracteres<\/p>/.exec(html)?.[1]
    expect(html).toContain(`aria-describedby="${id}"`)
  })
})

describe('CheckboxField', () => {
  it('liga o rótulo, marca o valor e deixa o rótulo à direita', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => <CheckboxField control={control} name="marcado" label="Obrigatório" />}
      </Formulario>,
    )
    expect(html).toContain('for="marcado"')
    expect(html).toContain('id="marcado"')
    expect(html).toContain('aria-checked="true"')
    expect(html.indexOf('role="checkbox"')).toBeLessThan(html.indexOf('Obrigatório'))
  })

  it('marca aria-invalid e liga o erro e a descrição por aria-describedby', () => {
    const html = renderToStaticMarkup(
      <Formulario erro="marcado">
        {(control) => (
          <CheckboxField control={control} name="marcado" label="Obrigatório" description="Ajuda" />
        )}
      </Formulario>,
    )
    expect(html).toContain('aria-invalid="true"')
    const erroId = /<p id="([^"]+)"[^>]*>Campo inválido<\/p>/.exec(html)?.[1]
    const ajudaId = /<p id="([^"]+)"[^>]*>Ajuda<\/p>/.exec(html)?.[1]
    expect(html).toContain(`aria-describedby="${ajudaId} ${erroId}"`)
  })
})

describe('SelectField onValueChange', () => {
  it('é aceito como prop opcional', async () => {
    const { SelectField } = await import('./select-field')
    const aoMudar = vi.fn()
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => (
          <SelectField
            control={control}
            name="texto"
            options={[{ value: 'a', label: 'A' }]}
            onValueChange={aoMudar}
          />
        )}
      </Formulario>,
    )
    expect(html).toContain('role="combobox"')
    expect(aoMudar).not.toHaveBeenCalled()
  })
})
