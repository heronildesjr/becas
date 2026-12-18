import { describe, expect, it } from 'vitest'
import type { ResultadoRecorte } from '@becas/shared'
import { csvMontaveis } from './painel-csv'

const RESULTADO: ResultadoRecorte = {
  total: 4,
  gargalos: [{ itemId: 'i2', rotulo: 'Faixa' }],
  itens: [
    {
      itemId: 'i1',
      rotulo: 'Beca',
      obrigatorio: true,
      qtdPorKit: 1,
      aptas: 9,
      kits: 9,
      sobra: 5,
      porTamanho: [],
    },
    {
      itemId: 'i2',
      rotulo: 'Faixa',
      obrigatorio: true,
      qtdPorKit: 1,
      aptas: 4,
      kits: 4,
      sobra: 0,
      porTamanho: [],
    },
  ],
  porTamanho: [],
  proximo: null,
}

describe('csvMontaveis', () => {
  it('uma linha por item, com kit, cor, recorte e gargalo em texto', () => {
    const linhas = csvMontaveis('Formatura', 'Azul royal', 'AGORA', RESULTADO)
      .replace('﻿', '')
      .split('\r\n')
    expect(linhas[0]).toBe('Kit;Cor;Recorte;Item;Tipo;Por kit;Aptas;Kits;Sobra parada;Gargalo')
    expect(linhas[1]).toBe('Formatura;Azul royal;Em estoque agora;Beca;Obrigatório;1;9;9;5;Não')
    expect(linhas[2]).toBe('Formatura;Azul royal;Em estoque agora;Faixa;Obrigatório;1;4;4;0;Sim')
  })

  it('sem cor de turma, a célula da cor fica vazia', () => {
    const csv = csvMontaveis('Simples', null, 'ACERVO', RESULTADO)
    expect(csv).toContain('Simples;;Acervo apto total;Beca')
  })
})
