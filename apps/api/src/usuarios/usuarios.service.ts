import { Injectable } from '@nestjs/common'
import type {
  AtualizarUsuarioInput,
  CriarUsuarioInput,
  ListarUsuariosQuery,
  Paginado,
  Usuario,
  UsuarioSessao,
} from '@becas/shared'
import { SenhaService } from '../auth/senha.service'
import { SessaoService } from '../auth/sessao.service'
import { conflito, naoEncontrado } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'

// Seleção explícita: senhaHash nunca sai do service.
const SELECAO = {
  id: true,
  nome: true,
  email: true,
  papel: true,
  ativo: true,
  ultimoLoginEm: true,
  criadoEm: true,
} as const

type LinhaUsuario = Prisma.UsuarioGetPayload<{ select: typeof SELECAO }>

const paraApi = (linha: LinhaUsuario): Usuario => ({
  ...linha,
  ultimoLoginEm: linha.ultimoLoginEm?.toISOString() ?? null,
  criadoEm: linha.criadoEm.toISOString(),
})

const emailJaCadastrado = () => conflito('Já existe um usuário com este e-mail')

@Injectable()
export class UsuariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly senhas: SenhaService,
    private readonly sessoes: SessaoService,
  ) {}

  async listar(query: ListarUsuariosQuery): Promise<Paginado<Usuario>> {
    const busca = query.q.trim()
    const where: Prisma.UsuarioWhereInput = {
      ...(busca
        ? {
            OR: [
              { nome: { contains: busca, mode: 'insensitive' } },
              { email: { contains: busca, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.papel ? { papel: query.papel } : {}),
      ...(query.ativo === undefined ? {} : { ativo: query.ativo }),
    }
    const campo = query.sort ?? 'nome'
    const [total, linhas] = await Promise.all([
      this.prisma.usuario.count({ where }),
      this.prisma.usuario.findMany({
        where,
        select: SELECAO,
        // id como desempate mantém a paginação estável
        orderBy: [{ [campo]: query.order }, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, linhas.map(paraApi))
  }

  async criar(entrada: CriarUsuarioInput): Promise<Usuario> {
    const senhaHash = await this.senhas.gerarHash(entrada.senha)
    try {
      const criado = await this.prisma.usuario.create({
        data: { nome: entrada.nome, email: entrada.email, papel: entrada.papel, senhaHash },
        select: SELECAO,
      })
      return paraApi(criado)
    } catch (erro) {
      if (ehUnicidade(erro)) {
        throw emailJaCadastrado()
      }
      throw erro
    }
  }

  async atualizar(
    id: string,
    entrada: AtualizarUsuarioInput,
    atual: UsuarioSessao,
  ): Promise<Usuario> {
    const atualizado = await transacionarSerializavel(this.prisma, async (tx) => {
      const alvo = await tx.usuario.findUnique({ where: { id }, select: SELECAO })
      if (!alvo) throw naoEncontrado('Usuário não encontrado')

      const desativa = entrada.ativo === false && alvo.ativo
      const rebaixa =
        entrada.papel !== undefined && entrada.papel !== 'ADMIN' && alvo.papel === 'ADMIN'

      if (id === atual.id && (desativa || rebaixa)) {
        throw conflito(
          desativa
            ? 'Você não pode desativar a própria conta'
            : 'Você não pode alterar o próprio papel de administrador',
        )
      }
      if (alvo.papel === 'ADMIN' && alvo.ativo && (desativa || rebaixa)) {
        const outros = await tx.usuario.count({
          where: { papel: 'ADMIN', ativo: true, id: { not: id } },
        })
        if (outros === 0) {
          throw conflito('O último administrador ativo não pode ser desativado nem rebaixado')
        }
      }

      return tx.usuario.update({
        where: { id },
        data: {
          ...(entrada.nome === undefined ? {} : { nome: entrada.nome }),
          ...(entrada.papel === undefined ? {} : { papel: entrada.papel }),
          ...(entrada.ativo === undefined ? {} : { ativo: entrada.ativo }),
        },
        select: SELECAO,
      })
    })
    if (!atualizado.ativo) await this.sessoes.revogarDoUsuario(id)
    return paraApi(atualizado)
  }

  async redefinirSenha(id: string, novaSenha: string, atual: UsuarioSessao): Promise<void> {
    if (id === atual.id) {
      throw conflito('Para trocar a sua própria senha, use a opção de alterar senha (/auth/senha)')
    }
    const alvo = await this.prisma.usuario.findUnique({ where: { id }, select: { id: true } })
    if (!alvo) throw naoEncontrado('Usuário não encontrado')
    await this.prisma.usuario.update({
      where: { id },
      data: { senhaHash: await this.senhas.gerarHash(novaSenha) },
    })
    await this.sessoes.revogarDoUsuario(id)
  }
}
