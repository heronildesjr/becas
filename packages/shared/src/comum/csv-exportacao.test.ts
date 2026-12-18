import { describe, expect, it } from 'vitest'
import {
  BOM_CSV,
  aspasSeNecessario,
  formatarCelulaCsv,
  formatarCentavosCsv,
  formatarDataCsv,
  formatarPercentualCsv,
  gerarCsv,
  protegerFormula,
  type ColunaExportacaoCsv,
} from './csv-exportacao'

describe('gerarCsv', () => {
  const colunas: ColunaExportacaoCsv[] = [
    { titulo: 'Peça', tipo: 'texto' },
    { titulo: 'Qtd', tipo: 'inteiro' },
    { titulo: 'Custo', tipo: 'centavos' },
    { titulo: 'Data', tipo: 'data' },
    { titulo: 'Acuracidade', tipo: 'percentual' },
  ]

  it('começa com BOM, separa por ponto e vírgula e termina cada linha em CRLF', () => {
    const csv = gerarCsv(colunas, [['Beca M', 3, 123450, '2026-12-18', 97.5]])
    expect(csv.startsWith(BOM_CSV)).toBe(true)
    expect(csv).toBe('﻿Peça;Qtd;Custo;Data;Acuracidade\r\nBeca M;3;1234,50;18/12/2026;97,5\r\n')
  })

  it('sem linhas, só o cabeçalho', () => {
    expect(gerarCsv([{ titulo: 'A', tipo: 'texto' }], [])).toBe('﻿A\r\n')
  })

  it('nulo e indefinido viram célula vazia; células que faltam também', () => {
    expect(gerarCsv(colunas, [[null, undefined, null]])).toBe(
      '﻿Peça;Qtd;Custo;Data;Acuracidade\r\n;;;;\r\n',
    )
  })

  it('protege fórmula antes de pôr aspas', () => {
    const csv = gerarCsv([{ titulo: 'Obs', tipo: 'texto' }], [['=HYPERLINK("a";"b")']])
    expect(csv).toBe('﻿Obs\r\n"\'=HYPERLINK(""a"";""b"")"\r\n')
  })

  it('número negativo sai sem apóstrofo; texto com sinal de menos ganha apóstrofo', () => {
    const csv = gerarCsv(
      [
        { titulo: 'Divergência', tipo: 'inteiro' },
        { titulo: 'Nota', tipo: 'texto' },
      ],
      [[-2, '-2']],
    )
    expect(csv).toBe("﻿Divergência;Nota\r\n-2;'-2\r\n")
  })

  it('o cabeçalho segue a regra das células de texto', () => {
    expect(gerarCsv([{ titulo: '=Total; geral', tipo: 'inteiro' }], [])).toBe(
      '﻿"\'=Total; geral"\r\n',
    )
  })

  it('valor que não combina com o tipo da coluna sai como texto protegido', () => {
    expect(formatarCelulaCsv('+55 85', 'inteiro')).toBe("'+55 85")
    expect(formatarCelulaCsv(Number.NaN, 'centavos')).toBe('NaN')
    expect(formatarCelulaCsv('ontem', 'data')).toBe('ontem')
  })
})

describe('protegerFormula', () => {
  it.each(['=1+1', '+1', '-1', '@SOMA(A1)', '\tx', '\rx'])('protege %j', (texto) => {
    expect(protegerFormula(texto)).toBe(`'${texto}`)
  })

  it.each(['Beca', '1-2', ' =x', "'já"])('não mexe em %j', (texto) => {
    expect(protegerFormula(texto)).toBe(texto)
  })
})

describe('aspasSeNecessario', () => {
  it('põe aspas com separador, aspas, CR ou LF', () => {
    expect(aspasSeNecessario('a;b')).toBe('"a;b"')
    expect(aspasSeNecessario('a"b')).toBe('"a""b"')
    expect(aspasSeNecessario('a\nb')).toBe('"a\nb"')
    expect(aspasSeNecessario('a\rb')).toBe('"a\rb"')
    expect(aspasSeNecessario('a,b')).toBe('a,b')
  })
})

describe('formatação de números e datas', () => {
  it('centavos com vírgula, sem milhar e com sinal', () => {
    expect(formatarCentavosCsv(0)).toBe('0,00')
    expect(formatarCentavosCsv(5)).toBe('0,05')
    expect(formatarCentavosCsv(123450)).toBe('1234,50')
    expect(formatarCentavosCsv(123456789)).toBe('1234567,89')
    expect(formatarCentavosCsv(-50)).toBe('-0,50')
    expect(formatarCentavosCsv(-150)).toBe('-1,50')
  })

  it('percentual com uma casa', () => {
    expect(formatarPercentualCsv(97.5)).toBe('97,5')
    expect(formatarPercentualCsv(100)).toBe('100,0')
    expect(formatarPercentualCsv(33.333)).toBe('33,3')
    expect(formatarPercentualCsv(0.05)).toBe('0,1')
    expect(formatarPercentualCsv(-0.01)).toBe('0,0')
  })

  it('inteiro arredonda fração', () => {
    expect(formatarCelulaCsv(2.6, 'inteiro')).toBe('3')
    expect(formatarCelulaCsv(-2, 'inteiro')).toBe('-2')
  })

  it('data como dd/mm/aaaa, no fuso do negócio', () => {
    expect(formatarDataCsv('2026-01-05')).toBe('05/01/2026')
    // 02:00 UTC do dia 18 ainda é dia 17 em Fortaleza (UTC-3).
    expect(formatarDataCsv('2026-12-18T02:00:00.000Z')).toBe('17/12/2026')
    expect(formatarDataCsv(new Date('2026-12-18T15:00:00.000Z'))).toBe('18/12/2026')
    expect(formatarDataCsv('18/12/2026')).toBeUndefined()
    expect(formatarDataCsv(new Date(Number.NaN))).toBeUndefined()
  })
})
