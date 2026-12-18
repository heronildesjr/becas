import { Injectable } from '@nestjs/common'
import { transacionarSerializavel, type OpcoesTransacao } from '../comum/transacao'
import { PrismaService } from '../prisma/prisma.service'
import type { Comando, Contexto, Resultado } from './motor/comandos'
import { executarEntrada } from './motor/entrada'
import { executarOperacao } from './motor/operacao'

/**
 * Entradas e importações (até 2000 unidades) pedem mais tempo que as demais operações; por serem
 * pesadas, são repetidas só uma vez.
 */
const OPCOES_ENTRADA: OpcoesTransacao = { tentativas: 2, timeoutMs: 30_000, esperaMaximaMs: 10_000 }
const OPCOES_OPERACAO: OpcoesTransacao = { tentativas: 4, timeoutMs: 10_000, esperaMaximaMs: 5_000 }

/**
 * Único ponto que escreve em `unidade`, `saldo`, `saldo_fora` e `movimento` (o livro e as
 * projeções). Roda em transação Serializable, com travas em ordem fixa e nova tentativa.
 */
@Injectable()
export class AlmoxarifadoService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Aplica o comando por inteiro ou não aplica nada.
   * Com `contexto.tx`, roda dentro da transação do chamador e sem nova tentativa: quem abriu a
   * transação é quem repete (o `LotesService`, com as opções de entrada).
   */
  movimentar(comando: Comando, contexto: Contexto): Promise<Resultado> {
    const executar = (tx: NonNullable<Contexto['tx']>): Promise<Resultado> =>
      'itens' in comando
        ? executarEntrada(tx, comando.tipo, comando.itens, contexto)
        : executarOperacao(tx, comando, contexto)
    if (contexto.tx !== undefined) return executar(contexto.tx)
    const entrada = 'itens' in comando
    return transacionarSerializavel(
      this.prisma,
      executar,
      entrada ? OPCOES_ENTRADA : OPCOES_OPERACAO,
    )
  }
}

export { OPCOES_ENTRADA, OPCOES_OPERACAO }
