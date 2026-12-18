import { describe, expect, it } from 'vitest'
import { ErroApi } from '@/lib/http-error'
import { classificarErrosDoMovimento, temErrosDetalhados } from './erros-movimento'

function erro(details: { path: string; message: string }[]): ErroApi {
  return new ErroApi(409, 'Conflito', 'CONFLITO', details)
}

describe('classificarErrosDoMovimento', () => {
  it('leva cada path ao lugar certo', () => {
    const r = classificarErrosDoMovimento(
      erro([
        { path: 'unidades.0', message: 'B0000018 está Em uso' },
        { path: 'unidades.2', message: 'B0000020 não existe' },
        { path: 'saldos.1.qtd', message: 'Saldo insuficiente' },
        { path: 'saldos.0', message: 'Variante por unidade' },
        { path: 'localParaId', message: 'Local inativo' },
        { path: 'destino', message: 'Destino inválido' },
        { path: 'condicaoPara', message: 'Não pode melhorar' },
        { path: 'motivo', message: 'Obrigatório' },
        { path: 'motivoBaixa', message: 'Extravio só para extraviada' },
        { path: 'fotoIds.1', message: 'Foto não encontrada' },
        { path: 'qualquer', message: 'Outra coisa' },
      ]),
    )
    expect(r.unidades).toEqual([
      { indice: 0, mensagem: 'B0000018 está Em uso' },
      { indice: 2, mensagem: 'B0000020 não existe' },
    ])
    expect(r.saldos).toEqual([
      { indice: 1, mensagem: 'Saldo insuficiente' },
      { indice: 0, mensagem: 'Variante por unidade' },
    ])
    expect(r.campos).toEqual({
      localParaId: 'Local inativo',
      destino: 'Destino inválido',
      condicaoPara: 'Não pode melhorar',
      motivo: 'Obrigatório',
      motivoBaixa: 'Extravio só para extraviada',
    })
    expect(r.fotos).toEqual([{ indice: 1, mensagem: 'Foto não encontrada' }])
    expect(r.gerais).toEqual(['Outra coisa'])
  })

  it('fica com a primeira mensagem de cada campo', () => {
    const r = classificarErrosDoMovimento(
      erro([
        { path: 'motivo', message: 'Primeira' },
        { path: 'motivo', message: 'Segunda' },
      ]),
    )
    expect(r.campos.motivo).toBe('Primeira')
  })

  it('409 sem detalhes (corrida) e erro que não é da API não classificam nada', () => {
    expect(temErrosDetalhados(classificarErrosDoMovimento(erro([])))).toBe(false)
    expect(temErrosDetalhados(classificarErrosDoMovimento(new Error('x')))).toBe(false)
  })

  it('temErrosDetalhados acusa qualquer grupo preenchido', () => {
    expect(
      temErrosDetalhados(classificarErrosDoMovimento(erro([{ path: 'fotoIds.0', message: 'x' }]))),
    ).toBe(true)
  })
})
