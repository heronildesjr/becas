import { renderToStaticMarkup } from 'react-dom/server'
import { useForm } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { ComboboxField, filtrarOpcoes, type OpcaoCombobox } from './combobox-field'

interface Valores {
  local: string
}

const OPCOES: OpcaoCombobox[] = [
  { value: 'a', label: 'Arara A', descricao: 'Sala do acervo > Arara A' },
  { value: 'b', label: 'Caixa 2', descricao: 'Sala do acervo > Caixa 2' },
  { value: 'c', label: 'Depósito' },
]

function Formulario({
  valor = '',
  erro,
  children,
}: {
  valor?: string
  erro?: string
  children: (control: ReturnType<typeof useForm<Valores>>['control']) => React.ReactNode
}) {
  const form = useForm<Valores>({ defaultValues: { local: valor } })
  if (erro) form.setError('local', { message: erro })
  return <form>{children(form.control)}</form>
}

describe('filtrarOpcoes', () => {
  it('texto vazio devolve tudo', () => {
    expect(filtrarOpcoes(OPCOES, '')).toEqual(OPCOES)
    expect(filtrarOpcoes(OPCOES, '   ')).toEqual(OPCOES)
  })

  it('ignora acento e caixa', () => {
    expect(filtrarOpcoes(OPCOES, 'deposito').map((o) => o.value)).toEqual(['c'])
    expect(filtrarOpcoes(OPCOES, 'DEPÓSITO').map((o) => o.value)).toEqual(['c'])
  })

  it('procura também na linha secundária', () => {
    expect(filtrarOpcoes(OPCOES, 'sala acervo').map((o) => o.value)).toEqual(['a', 'b'])
  })

  it('exige todos os termos, em qualquer ordem', () => {
    expect(filtrarOpcoes(OPCOES, 'caixa 2').map((o) => o.value)).toEqual(['b'])
    expect(filtrarOpcoes(OPCOES, '2 caixa').map((o) => o.value)).toEqual(['b'])
    expect(filtrarOpcoes(OPCOES, 'arara caixa')).toEqual([])
  })

  it('não acha o que não existe', () => {
    expect(filtrarOpcoes(OPCOES, 'prateleira')).toEqual([])
  })
})

describe('ComboboxField', () => {
  it('o gatilho é um combobox fechado, ligado ao rótulo', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => (
          <ComboboxField control={control} name="local" label="Local" options={OPCOES} />
        )}
      </Formulario>,
    )
    expect(html).toContain('for="local"')
    expect(html).toMatch(/<button[^>]*role="combobox"/)
    expect(html).toMatch(/<button[^>]*id="local"/)
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('aria-haspopup="listbox"')
    expect(html).toContain('Selecione…')
  })

  it('mostra o rótulo da opção escolhida', () => {
    const html = renderToStaticMarkup(
      <Formulario valor="b">
        {(control) => (
          <ComboboxField control={control} name="local" label="Local" options={OPCOES} />
        )}
      </Formulario>,
    )
    expect(html).toContain('Caixa 2')
    expect(html).not.toContain('Selecione…')
  })

  it('usa o placeholder informado', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => (
          <ComboboxField
            control={control}
            name="local"
            options={OPCOES}
            placeholder="Escolha o local"
          />
        )}
      </Formulario>,
    )
    expect(html).toContain('Escolha o local')
  })

  it('liga o erro ao gatilho com aria-invalid e aria-describedby', () => {
    const html = renderToStaticMarkup(
      <Formulario erro="Escolha o local">
        {(control) => (
          <ComboboxField control={control} name="local" label="Local" options={OPCOES} />
        )}
      </Formulario>,
    )
    const id = /<p id="([^"]+)"[^>]*>Escolha o local<\/p>/.exec(html)?.[1]
    expect(id).toBeTruthy()
    expect(html).toMatch(new RegExp(`<button[^>]*aria-describedby="${id}"`))
    expect(html).toContain('aria-invalid="true"')
  })

  it('mostra a descrição e marca o campo como obrigatório', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => (
          <ComboboxField
            control={control}
            name="local"
            label="Local"
            options={OPCOES}
            required
            description="Onde a peça fica guardada"
          />
        )}
      </Formulario>,
    )
    expect(html).toContain('Onde a peça fica guardada')
    expect(html).toContain('aria-required="true"')
  })

  it('no modo remoto, mostra a opção inicial e não chama a busca no render', () => {
    let chamadas = 0
    const html = renderToStaticMarkup(
      <Formulario valor="x1">
        {(control) => (
          <ComboboxField
            control={control}
            name="local"
            label="Variante"
            onSearch={() => {
              chamadas += 1
              return Promise.resolve([])
            }}
            selecionadaInicial={{ value: 'x1', label: 'Beca tradicional, M, Preta' }}
          />
        )}
      </Formulario>,
    )
    expect(html).toContain('Beca tradicional, M, Preta')
    expect(chamadas).toBe(0)
  })

  it('no modo remoto sem opção inicial, mostra o placeholder', () => {
    const html = renderToStaticMarkup(
      <Formulario valor="x1">
        {(control) => (
          <ComboboxField control={control} name="local" onSearch={() => Promise.resolve([])} />
        )}
      </Formulario>,
    )
    expect(html).toContain('Selecione…')
  })

  it('só mostra o botão de limpar com valor e com a opção ligada', () => {
    const com = renderToStaticMarkup(
      <Formulario valor="a">
        {(control) => <ComboboxField control={control} name="local" options={OPCOES} podeLimpar />}
      </Formulario>,
    )
    expect(com).toContain('aria-label="Limpar escolha"')
    const sem = renderToStaticMarkup(
      <Formulario valor="a">
        {(control) => <ComboboxField control={control} name="local" options={OPCOES} />}
      </Formulario>,
    )
    expect(sem).not.toContain('Limpar escolha')
    const vazio = renderToStaticMarkup(
      <Formulario>
        {(control) => <ComboboxField control={control} name="local" options={OPCOES} podeLimpar />}
      </Formulario>,
    )
    expect(vazio).not.toContain('Limpar escolha')
  })

  it('o botão de limpar é irmão do gatilho, nunca interativo dentro de interativo', () => {
    const html = renderToStaticMarkup(
      <Formulario valor="a">
        {(control) => <ComboboxField control={control} name="local" options={OPCOES} podeLimpar />}
      </Formulario>,
    )
    const gatilho = /<button[^>]*role="combobox"[^>]*>[\s\S]*?<\/button>/.exec(html)?.[0] ?? ''
    expect(gatilho.match(/<button/g)).toHaveLength(1)
    expect(gatilho).not.toContain('role="button"')
  })

  it('desabilitado desliga o gatilho', () => {
    const html = renderToStaticMarkup(
      <Formulario>
        {(control) => <ComboboxField control={control} name="local" options={OPCOES} disabled />}
      </Formulario>,
    )
    expect(html).toMatch(/<button[^>]*role="combobox"[^>]*disabled=""/)
  })
})
