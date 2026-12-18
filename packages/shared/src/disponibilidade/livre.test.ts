import { describe, expect, it } from 'vitest'
import { CONDICOES } from '../catalogo/enums'
import { avaliarDemanda, decomporLivre, livrePorDia, livrePorNivel } from './livre'

describe('livre por nível de condição (D-128)', () => {
  // Conta à mão: peças N=2, S=1, U=3; reservas exigindo S (2) e U (2).
  // U(≥l) = 2, 3, 6, 6, 6; R(≥l) = 0, 2, 4, 4, 4; folga = 2, 1, 2, 2, 2.
  // livre(L) = mínimo da folga de L até o pior: N=1, S=1, U=2, D=2, I=2.
  const capacidade = { NOVA: 2, SEMINOVA: 1, USADA: 3 }
  const reservas = [
    { condicaoMinima: 'SEMINOVA' as const, qtd: 2 },
    { condicaoMinima: 'USADA' as const, qtd: 2 },
  ]

  it('dá o livre exato de cada exigência', () => {
    expect(livrePorNivel(capacidade, reservas)).toEqual({
      NOVA: 1,
      SEMINOVA: 1,
      USADA: 2,
      DESGASTADA: 2,
      INSERVIVEL: 2,
    })
  })

  it('uma reserva que exige NOVA não pode tirar a peça de que as SEMINOVA dependem', () => {
    // As duas reservas SEMINOVA disputam N+S = 3 peças; sobra 1 para uma exigência NOVA,
    // embora existam 2 peças novas.
    expect(
      livrePorNivel({ NOVA: 2, SEMINOVA: 1 }, [{ condicaoMinima: 'SEMINOVA', qtd: 2 }]),
    ).toEqual({ NOVA: 1, SEMINOVA: 1, USADA: 1, DESGASTADA: 1, INSERVIVEL: 1 })
  })

  it('sem reservas, livre é a soma das peças que atendem', () => {
    expect(livrePorNivel(capacidade, [])).toEqual({
      NOVA: 2,
      SEMINOVA: 3,
      USADA: 6,
      DESGASTADA: 6,
      INSERVIVEL: 6,
    })
  })

  it('overbooking (capacidade caiu depois de reservar) dá zero, nunca negativo', () => {
    const livre = livrePorNivel({ USADA: 1 }, [{ condicaoMinima: 'USADA', qtd: 3 }])
    for (const c of CONDICOES) expect(livre[c]).toBe(0)
  })

  it('a decomposição por condição exata soma de volta o livre de cada exigência', () => {
    const livre = livrePorNivel(capacidade, reservas)
    const exato = decomporLivre(livre)
    expect(exato).toEqual({ NOVA: 1, SEMINOVA: 0, USADA: 1, DESGASTADA: 0, INSERVIVEL: 0 })
    CONDICOES.forEach((c, i) => {
      const soma = CONDICOES.slice(0, i + 1).reduce((t, d) => t + exato[d], 0)
      expect(soma).toBe(livre[c])
    })
  })
})

describe('livre por dia e avaliação da demanda (RN-04)', () => {
  const capacidade = { USADA: 2 }
  const reservaA = {
    condicaoMinima: 'USADA' as const,
    qtd: 2,
    inicio: '2027-02-09',
    fim: '2027-02-14',
  }

  it('o último dia de higienização fica bloqueado e o seguinte, livre', () => {
    const dias = livrePorDia(capacidade, [reservaA], 'USADA', {
      inicio: '2027-02-13',
      fim: '2027-02-16',
    })
    expect(dias).toEqual([
      { data: '2027-02-13', livre: 0 },
      { data: '2027-02-14', livre: 0 },
      { data: '2027-02-15', livre: 2 },
      { data: '2027-02-16', livre: 2 },
    ])
  })

  it('demanda adjacente cabe; com um dia em comum não cabe e diz o dia', () => {
    expect(
      avaliarDemanda(capacidade, [reservaA], {
        condicaoMinima: 'USADA',
        qtd: 2,
        inicio: '2027-02-15',
        fim: '2027-02-20',
      }),
    ).toEqual({ cabe: true, livre: 2, diaFalta: null })
    expect(
      avaliarDemanda(capacidade, [reservaA], {
        condicaoMinima: 'USADA',
        qtd: 1,
        inicio: '2027-02-14',
        fim: '2027-02-16',
      }),
    ).toEqual({ cabe: false, livre: 0, diaFalta: '2027-02-14' })
  })

  it('reservas em dias diferentes não se somam', () => {
    const reservaB = { ...reservaA, qtd: 1, inicio: '2027-02-20', fim: '2027-02-22' }
    expect(
      avaliarDemanda({ USADA: 3 }, [reservaA, reservaB], {
        condicaoMinima: 'USADA',
        qtd: 1,
        inicio: '2027-02-10',
        fim: '2027-02-21',
      }),
    ).toEqual({ cabe: true, livre: 1, diaFalta: null })
  })
})
