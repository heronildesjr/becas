import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import {
  atualizarUsuarioSchema,
  criarUsuarioSchema,
  listarUsuariosQuerySchema,
  redefinirSenhaSchema,
  type AtualizarUsuarioInput,
  type CriarUsuarioInput,
  type ListarUsuariosQuery,
  type Paginado,
  type RedefinirSenhaInput,
  type Usuario,
  type UsuarioSessao,
} from '@becas/shared'
import { z } from 'zod'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { ZodPipe } from '../comum/zod.pipe'
import { UsuariosService } from './usuarios.service'

const idSchema = z.uuid({ error: 'Identificador inválido' })

@Papeis('ADMIN')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarUsuariosQuerySchema)) query: ListarUsuariosQuery,
  ): Promise<Paginado<Usuario>> {
    return this.usuarios.listar(query)
  }

  @Post()
  criar(@Body(new ZodPipe(criarUsuarioSchema)) entrada: CriarUsuarioInput): Promise<Usuario> {
    return this.usuarios.criar(entrada)
  }

  @Patch(':id')
  atualizar(
    @Param('id', new ZodPipe(idSchema)) id: string,
    @Body(new ZodPipe(atualizarUsuarioSchema)) entrada: AtualizarUsuarioInput,
    @UsuarioAtual() atual: UsuarioSessao,
  ): Promise<Usuario> {
    return this.usuarios.atualizar(id, entrada, atual)
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post(':id/senha')
  redefinirSenha(
    @Param('id', new ZodPipe(idSchema)) id: string,
    @Body(new ZodPipe(redefinirSenhaSchema)) entrada: RedefinirSenhaInput,
    @UsuarioAtual() atual: UsuarioSessao,
  ): Promise<void> {
    return this.usuarios.redefinirSenha(id, entrada.novaSenha, atual)
  }
}
