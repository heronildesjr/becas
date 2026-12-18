import { describe, expect, it } from 'vitest'
import type { ResultadoRecorte } from '@becas/shared'
import {
  csvAcuracidade,
  csvCondicao,
  csvEnvelhecimento,
  csvFila,
  csvMontaveis,
  csvParadas,
  csvPerdas,
  csvTamanhos,
  csvValor,
  faixasDaFila,
} from './painel-csv'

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

const U1 = '00000000-0000-4000-8000-000000000001'
const U2 = '00000000-0000-4000-8000-000000000002'
const amostra = { pecas: 10, descricao: '10 peças no acervo' }

function linhasDe(csv: string): string[] {
  return csv.replace('﻿', '').split('\r\n')
}

describe('CSV dos blocos do painel', () => {
  it('condição: uma coluna por condição e a linha de total', () => {
    const porCondicao = { NOVA: 2, SEMINOVA: 1, USADA: 0, DESGASTADA: 0, INSERVIVEL: 1 }
    const linhas = linhasDe(
      csvCondicao({
        periodo: null,
        amostra,
        linhas: [{ tipoPeca: { id: U1, nome: 'Beca' }, porCondicao, total: 4 }],
        totais: porCondicao,
      }),
    )
    expect(linhas[0]).toBe('Tipo de peça;Nova;Seminova;Usada;Desgastada;Inservível;Total')
    expect(linhas[1]).toBe('Beca;2;1;0;0;1;4')
    expect(linhas[2]).toBe('Total;2;1;0;0;1;4')
  })

  it('valor: centavos com vírgula, peças sem custo por linha e no total', () => {
    const linhas = linhasDe(
      csvValor({
        periodo: null,
        amostra,
        linhas: [
          {
            tipoPeca: { id: U1, nome: 'Beca' },
            condicao: 'NOVA',
            pecas: 3,
            centavos: 123456,
            pecasSemCusto: 0,
          },
          {
            tipoPeca: { id: U1, nome: 'Beca' },
            condicao: 'USADA',
            pecas: 2,
            centavos: 0,
            pecasSemCusto: 2,
          },
        ],
        totalCentavos: 123456,
        pecasSemCusto: 2,
      }),
    )
    expect(linhas[0]).toBe('Tipo de peça;Condição;Peças;Sem custo (fora da soma);Valor (R$)')
    expect(linhas[1]).toBe('Beca;Nova;3;0;1234,56')
    // F3-PAINEL-02: sem custo conhecido não vira R$ 0,00
    expect(linhas[2]).toBe('Beca;Usada;2;2;')
    expect(linhas[3]).toBe('Total;;;2;1234,56')
  })

  it('paradas: unidades e peças por quantidade, data em dd/mm/aaaa', () => {
    const linhas = linhasDe(
      csvParadas({
        periodo: { de: '2026-01-01', ate: '2026-07-01' },
        amostra,
        meses: 6,
        unidades: [
          {
            id: U1,
            codigo: 'B-0001',
            rotulo: 'Beca preta M',
            local: { id: U2, caminho: 'Sala 1 > Arara A' },
            ultimoMovimentoEm: '2025-12-10T15:00:00.000Z',
          },
        ],
        saldos: [{ variante: { id: U2, rotulo: 'Faixa azul' }, qtd: 7, ultimaSaidaEm: null }],
      }),
    )
    expect(linhas[1]).toBe('Unidade;B-0001;Beca preta M;Sala 1 > Arara A;1;10/12/2025')
    expect(linhas[2]).toBe('Por quantidade;;Faixa azul;;7;')
  })

  it('fila: faixa calculada pelos dias e peças por quantidade em linhas próprias', () => {
    const bloco = {
      periodo: null,
      amostra,
      faixas: [{ faixa: '31+' as const, higienizacao: 0, manutencao: 1 }],
      unidades: [
        { id: U1, codigo: 'B-0002', rotulo: 'Beca', status: 'MANUTENCAO' as const, dias: 40 },
      ],
      pecasPorQuantidade: { higienizacao: 3, manutencao: 0 },
    }
    const linhas = linhasDe(csvFila(bloco))
    expect(linhas[1]).toBe('B-0002;Beca;Em manutenção;1;40;Mais de 30 dias')
    expect(linhas[2]).toBe(';Peças por quantidade;Em higienização;3;;')
    expect(faixasDaFila(bloco).map((f) => f.faixa)).toEqual(['0-2', '3-7', '8-30', '31+'])
  })

  it('acuracidade: geral, por local e por tipo, percentual com uma casa', () => {
    const parcial = { itens: 10, divergentes: 1, acuracidade: 97.54 }
    const linhas = linhasDe(
      csvAcuracidade({
        periodo: { de: '2026-01-01', ate: '2026-12-18' },
        amostra,
        contagens: [
          {
            ...parcial,
            contagem: { id: U1, numero: 3, aprovadaEm: '2026-11-05T12:00:00.000Z' },
            estaveis: 9,
            porLocal: [{ ...parcial, local: { id: U2, caminho: 'Sala 1' } }],
            porTipo: [{ ...parcial, tipoPeca: { id: U2, nome: 'Beca' } }],
          },
        ],
      }),
    )
    expect(linhas[1]).toBe('3;05/11/2026;Geral;;10;1;97,5')
    expect(linhas[2]).toBe('3;05/11/2026;Local;Sala 1;10;1;97,5')
    expect(linhas[3]).toBe('3;05/11/2026;Tipo de peça;Beca;10;1;97,5')
  })

  it('perdas: coluna de custo só quando o servidor manda custo', () => {
    const linha = {
      modelo: { id: U1, nome: 'Beca clássica' },
      origem: 'BAIXA' as const,
      motivoBaixa: 'AVARIA' as const,
      qtd: 2,
    }
    const semCusto = { periodo: null, amostra, linhas: [linha] }
    expect(linhasDe(csvPerdas(semCusto))[0]).toBe('Modelo;Origem;Quantidade')
    expect(linhasDe(csvPerdas(semCusto))[1]).toBe('Beca clássica;Baixa: Avaria;2')
    const comCusto = { ...semCusto, linhas: [{ ...linha, custo: 5000 }] }
    expect(linhasDe(csvPerdas(comCusto))[1]).toBe('Beca clássica;Baixa: Avaria;2;50,00')
  })

  it('tamanhos e envelhecimento: uma linha por tamanho e por lote e modelo', () => {
    const tamanhos = linhasDe(
      csvTamanhos({
        periodo: null,
        amostra,
        tipos: [
          {
            tipoPeca: { id: U1, nome: 'Beca' },
            total: 4,
            tamanhos: [{ tamanho: { id: U2, rotulo: 'M' }, aptas: 3, parcela: 75 }],
          },
        ],
      }),
    )
    expect(tamanhos[1]).toBe('Beca;M;3;75,0')
    const envelhecimento = linhasDe(
      csvEnvelhecimento({
        periodo: null,
        amostra,
        linhas: [
          {
            lote: { id: U1, numero: 4, data: '2024-03-01' },
            modelo: { id: U2, nome: 'Beca clássica' },
            idadeMeses: 33,
            unidades: 5,
            porCondicao: { NOVA: 0, SEMINOVA: 2, USADA: 3, DESGASTADA: 0, INSERVIVEL: 0 },
            usosMedios: 4.25,
          },
        ],
      }),
    )
    expect(envelhecimento[1]).toBe('4;01/03/2024;Beca clássica;33;5;0;2;3;0;0;4,3')
  })
})
