import { describe, expect, it } from 'vitest'
import { traduzirDetalhesDoLote } from './importacao-erros'

describe('traduzirDetalhesDoLote', () => {
  const linhas = [[2, 5, 9], [3]]

  it('o código M aponta a linha M do grupo', () => {
    expect(
      traduzirDetalhesDoLote([{ path: 'itens.0.codigos.1', message: 'Já existe.' }], linhas),
    ).toEqual([{ path: 'linhas.5.codigo', message: 'Já existe.' }])
  })

  it('campo do item vale para todas as linhas do grupo', () => {
    expect(
      traduzirDetalhesDoLote([{ path: 'itens.0.localId', message: 'Local inativo.' }], linhas),
    ).toEqual([
      { path: 'linhas.2.local', message: 'Local inativo.' },
      { path: 'linhas.5.local', message: 'Local inativo.' },
      { path: 'linhas.9.local', message: 'Local inativo.' },
    ])
    expect(
      traduzirDetalhesDoLote([{ path: 'itens.1.varianteId', message: 'Inativa.' }], linhas),
    ).toEqual([{ path: 'linhas.3.modelo', message: 'Inativa.' }])
  })

  it('o que não é de um item mantém o path', () => {
    expect(
      traduzirDetalhesDoLote(
        [
          { path: 'fornecedorId', message: 'Fornecedor inativo.' },
          { path: 'itens.7.qtd', message: 'Sem item.' },
        ],
        linhas,
      ),
    ).toEqual([
      { path: 'fornecedorId', message: 'Fornecedor inativo.' },
      { path: 'itens.7.qtd', message: 'Sem item.' },
    ])
  })
})
