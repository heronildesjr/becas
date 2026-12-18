import { describe, expect, it } from 'vitest'
import { DESCRICAO_PAPEL, PAPEIS_EQUIPE } from '../auth/papeis'
import { PERMISSOES_ESTOQUE, podeNoEstoque, type PermissaoEstoque } from './permissoes'

describe('permissões do estoque', () => {
  const esperado: Record<PermissaoEstoque, [boolean, boolean, boolean]> = {
    lerPainel: [true, true, true],
    lerCusto: [true, true, false],
    contar: [true, true, false],
    aprovarContagem: [true, false, false],
    lerAlertas: [true, true, false],
  }

  it.each(Object.entries(esperado))(
    '%s por papel (admin, almoxarife, atendente)',
    (nome, valores) => {
      const permissao = nome as PermissaoEstoque
      expect(PAPEIS_EQUIPE.map((papel) => podeNoEstoque(papel, permissao))).toEqual(valores)
    },
  )

  it('só o ADMIN aprova contagem', () => {
    expect([...PERMISSOES_ESTOQUE.aprovarContagem]).toEqual(['ADMIN'])
  })

  it('a descrição dos papéis cita o inventário e o painel', () => {
    expect(DESCRICAO_PAPEL.ADMIN).toContain('aprova inventários')
    expect(DESCRICAO_PAPEL.ALMOXARIFE).toContain('conta inventários')
    expect(DESCRICAO_PAPEL.ATENDENTE).toContain('consulta o painel de estoque')
  })
})
