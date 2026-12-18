import { describe, expect, it } from 'vitest'
import { calcularMontaveis, type ItemDoKitCalculo, type LinhaEstoque } from '../estoque/montaveis'
import { linhasLivresNaData, type ReservaDaVariante } from './montaveis-na-data'

// Dataset fixo do recorte "disponível em uma data" (§2.2 do plano da F5), conta à mão:
//
// Beca M (exige USADA): NOVA disponível 2, USADA em uso 2, USADA em manutenção 5 (não conta).
//   Capacidade 4. Reserva USADA 3 cobrindo o dia 10/03: livre(USADA) = 4 − 3 = 1.
// Capelo (exige SEMINOVA): NOVA disponível 1, SEMINOVA em higienização 2, USADA disponível 4.
//   U(≥N, ≥S, ≥U) = 1, 3, 7. Reservas no dia: SEMINOVA 2 e USADA 4, R = 0, 2, 6.
//   Folga = 1, 1, 1: livre(SEMINOVA) = 1.
// Kits no dia 10/03 = min(1, 1) = 1. No acervo: min(4, 3) = 3. Agora: min(2, 1) = 1.
// No dia 25/03 nenhuma reserva bloqueia: o recorte da data é igual ao acervo, 3.

const M = { id: 'tam-m', rotulo: 'M', ordem: 1 }
const UNICO = { id: 'tam-unico', rotulo: 'Único', ordem: 1 }

const itens: ItemDoKitCalculo[] = [
  {
    id: 'beca',
    ordem: 1,
    tipoPecaId: 'tipo-beca',
    tipoNome: 'Beca',
    modeloId: null,
    modeloNome: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    corFixaChave: null,
    condicaoMinima: 'USADA',
    tamanhos: [M],
  },
  {
    id: 'capelo',
    ordem: 2,
    tipoPecaId: 'tipo-capelo',
    tipoNome: 'Capelo',
    modeloId: null,
    modeloNome: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    corFixaChave: null,
    condicaoMinima: 'SEMINOVA',
    tamanhos: [UNICO],
  },
]

function linha(
  varianteId: string,
  tipoPecaId: string,
  tamanhoId: string,
  condicao: LinhaEstoque['condicao'],
  status: LinhaEstoque['status'],
  qtd: number,
): LinhaEstoque {
  return {
    varianteId,
    tipoPecaId,
    modeloId: `mod-${tipoPecaId}`,
    tamanhoId,
    corChave: 'preto',
    cor: 'Preto',
    condicao,
    status,
    qtd,
  }
}

const linhas: LinhaEstoque[] = [
  linha('v-beca', 'tipo-beca', 'tam-m', 'NOVA', 'DISPONIVEL', 2),
  linha('v-beca', 'tipo-beca', 'tam-m', 'USADA', 'EM_USO', 2),
  linha('v-beca', 'tipo-beca', 'tam-m', 'USADA', 'MANUTENCAO', 5),
  linha('v-capelo', 'tipo-capelo', 'tam-unico', 'NOVA', 'DISPONIVEL', 1),
  linha('v-capelo', 'tipo-capelo', 'tam-unico', 'SEMINOVA', 'HIGIENIZACAO', 2),
  linha('v-capelo', 'tipo-capelo', 'tam-unico', 'USADA', 'DISPONIVEL', 4),
]

const reservas: ReservaDaVariante[] = [
  {
    varianteId: 'v-beca',
    condicaoMinima: 'USADA',
    qtd: 3,
    inicio: '2027-03-08',
    fim: '2027-03-12',
  },
  {
    varianteId: 'v-beca',
    condicaoMinima: 'USADA',
    qtd: 1,
    inicio: '2027-03-20',
    fim: '2027-03-22',
  },
  {
    varianteId: 'v-capelo',
    condicaoMinima: 'SEMINOVA',
    qtd: 2,
    inicio: '2027-03-09',
    fim: '2027-03-11',
  },
  {
    varianteId: 'v-capelo',
    condicaoMinima: 'USADA',
    qtd: 4,
    inicio: '2027-03-10',
    fim: '2027-03-10',
  },
]

describe('montáveis em uma data (F5)', () => {
  it('as linhas livres do dia descontam as reservas por nível de condição', () => {
    const livres = linhasLivresNaData(linhas, reservas, '2027-03-10')
    expect(livres.map((l) => [l.varianteId, l.condicao, l.status, l.qtd])).toEqual([
      ['v-beca', 'NOVA', 'DISPONIVEL', 1],
      ['v-capelo', 'NOVA', 'DISPONIVEL', 1],
    ])
  })

  it('o recorte DATA bate com a conta à mão, ao lado de AGORA e ACERVO', () => {
    const [porCor] = calcularMontaveis(
      itens,
      linhas,
      linhasLivresNaData(linhas, reservas, '2027-03-10'),
    )
    expect(porCor?.recortes.AGORA.total).toBe(1)
    expect(porCor?.recortes.ACERVO.total).toBe(3)
    expect(porCor?.recortes.DATA?.total).toBe(1)
    expect(porCor?.recortes.DATA?.itens.map((i) => [i.itemId, i.aptas])).toEqual([
      ['beca', 1],
      ['capelo', 1],
    ])
  })

  it('num dia sem reserva o recorte DATA é o acervo apto', () => {
    const [porCor] = calcularMontaveis(
      itens,
      linhas,
      linhasLivresNaData(linhas, reservas, '2027-03-25'),
    )
    expect(porCor?.recortes.DATA?.total).toBe(3)
  })

  it('sem as linhas da data, a resposta não ganha o recorte', () => {
    const [porCor] = calcularMontaveis(itens, linhas)
    expect(porCor?.recortes.DATA).toBeUndefined()
  })
})
