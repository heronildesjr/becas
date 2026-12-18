import { describe, expect, it } from 'vitest'
import { DESCRICAO_PAPEL, PAPEIS_EQUIPE } from '../auth/papeis'
import {
  PERMISSOES_ALMOXARIFADO,
  podeNoAlmoxarifado,
  type PermissaoAlmoxarifado,
} from './permissoes'

describe('permissões do almoxarifado', () => {
  const esperado: Record<PermissaoAlmoxarifado, [boolean, boolean, boolean]> = {
    lerEstoque: [true, true, true],
    lerEntradas: [true, true, false],
    operar: [true, true, false],
    baixar: [true, false, false],
  }

  it.each(Object.entries(esperado))(
    '%s por papel (admin, almoxarife, atendente)',
    (nome, valores) => {
      const permissao = nome as PermissaoAlmoxarifado
      expect(PAPEIS_EQUIPE.map((papel) => podeNoAlmoxarifado(papel, permissao))).toEqual(valores)
    },
  )

  it('só o ADMIN baixa', () => {
    expect([...PERMISSOES_ALMOXARIFADO.baixar]).toEqual(['ADMIN'])
  })

  it('a descrição dos papéis cita o almoxarifado', () => {
    expect(DESCRICAO_PAPEL.ADMIN).toContain(
      'Acesso total: usuários, catálogo, almoxarifado e baixas',
    )
    expect(DESCRICAO_PAPEL.ALMOXARIFE).toContain('locais e fornecedores')
    expect(DESCRICAO_PAPEL.ATENDENTE).toContain('Consulta o catálogo, as unidades e os saldos')
  })
})
