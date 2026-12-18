import {
  CONDICOES,
  ROTULO_CONDICAO,
  blocoCondicaoSchema,
  blocoEnvelhecimentoSchema,
  blocoTamanhosSchema,
  blocoValorSchema,
  formatarCentavos,
  type Condicao,
} from '@becas/shared'
import {
  BarraDeValor,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@becas/ui'
import { useBlocoPainel } from '../api/painel.api'
import { formatarDia, formatarPercentual, textoDoValorDaLinha } from '../lib/apresentacao-painel'
import { csvCondicao, csvEnvelhecimento, csvTamanhos, csvValor } from '../lib/painel-csv'
import { BlocoDoPainel } from './bloco-do-painel'

/** "Nova 3, Usada 2": só as condições com peça, em texto. */
function condicoesEmTexto(porCondicao: Partial<Record<Condicao, number>>): string {
  const partes = CONDICOES.flatMap((c) => {
    const n = porCondicao[c] ?? 0
    return n > 0 ? [`${ROTULO_CONDICAO[c]} ${n}`] : []
  })
  return partes.join(', ') || '-'
}

function maiorDe(valores: readonly number[]): number {
  return valores.reduce((maior, v) => Math.max(maior, v), 0)
}

/** Aba Acervo: condição, curva de tamanhos, envelhecimento e valor (este só para quem lê custo). */
export function AbaAcervo({ podeVerCusto }: { podeVerCusto: boolean }) {
  return (
    <div className="space-y-4">
      <BlocoCondicao />
      <BlocoTamanhos />
      <BlocoEnvelhecimento />
      {podeVerCusto && <BlocoValor />}
    </div>
  )
}

function BlocoCondicao() {
  const consulta = useBlocoPainel('condicao', blocoCondicaoSchema)
  return (
    <BlocoDoPainel
      bloco="condicao"
      consulta={consulta}
      csv={csvCondicao}
      vazio={(d) => d.linhas.length === 0}
      textoVazio="Nenhuma peça no acervo."
    >
      {(d) => {
        const maximo = maiorDe(d.linhas.map((l) => l.total))
        const totalGeral = CONDICOES.reduce((soma, c) => soma + (d.totais[c] ?? 0), 0)
        return (
          <>
            <div className="space-y-2">
              {d.linhas.map((l) => (
                <BarraDeValor
                  key={l.tipoPeca.id}
                  rotulo={l.tipoPeca.nome}
                  valor={l.total}
                  maximo={maximo}
                />
              ))}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo de peça</TableHead>
                  {CONDICOES.map((c) => (
                    <TableHead key={c} className="text-right">
                      {ROTULO_CONDICAO[c]}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.linhas.map((l) => (
                  <TableRow key={l.tipoPeca.id}>
                    <TableCell className="font-medium">{l.tipoPeca.nome}</TableCell>
                    {CONDICOES.map((c) => (
                      <TableCell key={c} className="text-right tabular-nums">
                        {l.porCondicao[c] ?? 0}
                      </TableCell>
                    ))}
                    <TableCell className="text-right font-medium tabular-nums">{l.total}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Total</TableCell>
                  {CONDICOES.map((c) => (
                    <TableCell key={c} className="text-right tabular-nums">
                      {d.totais[c] ?? 0}
                    </TableCell>
                  ))}
                  <TableCell className="text-right tabular-nums">{totalGeral}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </>
        )
      }}
    </BlocoDoPainel>
  )
}

function BlocoTamanhos() {
  const consulta = useBlocoPainel('tamanhos', blocoTamanhosSchema)
  return (
    <BlocoDoPainel
      bloco="tamanhos"
      consulta={consulta}
      csv={csvTamanhos}
      vazio={(d) => d.tipos.length === 0}
      textoVazio="Nenhum tipo de peça com mais de um tamanho na grade."
    >
      {(d) => (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {d.tipos.map((t) => {
            const maximo = maiorDe(t.tamanhos.map((tam) => tam.aptas))
            return (
              <div key={t.tipoPeca.id} className="space-y-2">
                <h3 className="text-sm font-medium">
                  {t.tipoPeca.nome}{' '}
                  <span className="font-normal text-muted-foreground">({t.total} aptas)</span>
                </h3>
                {t.tamanhos.map((tam) => (
                  <BarraDeValor
                    key={tam.tamanho.id}
                    rotulo={tam.tamanho.rotulo}
                    valor={tam.aptas}
                    maximo={maximo}
                    formato={(v) => `${v} (${formatarPercentual(tam.parcela)})`}
                  />
                ))}
              </div>
            )
          })}
        </div>
      )}
    </BlocoDoPainel>
  )
}

function BlocoEnvelhecimento() {
  const consulta = useBlocoPainel('envelhecimento', blocoEnvelhecimentoSchema)
  return (
    <BlocoDoPainel
      bloco="envelhecimento"
      consulta={consulta}
      csv={csvEnvelhecimento}
      vazio={(d) => d.linhas.length === 0}
      textoVazio="Nenhuma unidade com controle individual no acervo."
    >
      {(d) => (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lote</TableHead>
              <TableHead>Modelo</TableHead>
              <TableHead className="text-right">Idade</TableHead>
              <TableHead className="text-right">Unidades</TableHead>
              <TableHead>Condição atual</TableHead>
              <TableHead className="text-right">Usos médios</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {d.linhas.map((l) => (
              <TableRow key={`${l.lote.id}-${l.modelo.id}`}>
                <TableCell className="whitespace-nowrap">
                  Lote {l.lote.numero}
                  <span className="block text-xs text-muted-foreground">
                    {formatarDia(l.lote.data)}
                  </span>
                </TableCell>
                <TableCell className="min-w-32 whitespace-normal">{l.modelo.nome}</TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  {l.idadeMeses} {l.idadeMeses === 1 ? 'mês' : 'meses'}
                </TableCell>
                <TableCell className="text-right tabular-nums">{l.unidades}</TableCell>
                <TableCell className="min-w-40 whitespace-normal">
                  {condicoesEmTexto(l.porCondicao)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {l.usosMedios.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </BlocoDoPainel>
  )
}

function BlocoValor() {
  const consulta = useBlocoPainel('valor', blocoValorSchema)
  return (
    <BlocoDoPainel
      bloco="valor"
      consulta={consulta}
      csv={csvValor}
      vazio={(d) => d.linhas.length === 0 && d.pecasSemCusto === 0}
      textoVazio="Nenhuma peça no acervo."
    >
      {(d) => {
        const porTipo = new Map<string, { nome: string; centavos: number }>()
        for (const l of d.linhas) {
          const atual = porTipo.get(l.tipoPeca.id) ?? { nome: l.tipoPeca.nome, centavos: 0 }
          atual.centavos += l.centavos
          porTipo.set(l.tipoPeca.id, atual)
        }
        const tipos = [...porTipo.entries()].sort((a, b) => b[1].centavos - a[1].centavos)
        const maximo = maiorDe(tipos.map(([, t]) => t.centavos))
        return (
          <>
            <p className="text-sm">
              Total:{' '}
              <span className="font-semibold tabular-nums">
                {formatarCentavos(d.totalCentavos)}
              </span>
              {d.pecasSemCusto > 0 && (
                <span className="text-muted-foreground">
                  {' '}
                  ({d.pecasSemCusto} {d.pecasSemCusto === 1 ? 'peça' : 'peças'} sem custo conhecido
                  ficam fora da soma)
                </span>
              )}
            </p>
            <div className="space-y-2">
              {tipos.map(([id, t]) => (
                <BarraDeValor
                  key={id}
                  rotulo={t.nome}
                  valor={t.centavos}
                  maximo={maximo}
                  formato={formatarCentavos}
                />
              ))}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo de peça</TableHead>
                  <TableHead>Condição</TableHead>
                  <TableHead className="text-right">Peças</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.linhas.map((l) => (
                  <TableRow key={`${l.tipoPeca.id}-${l.condicao}`}>
                    <TableCell className="font-medium">{l.tipoPeca.nome}</TableCell>
                    <TableCell>{ROTULO_CONDICAO[l.condicao]}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.pecas}</TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {textoDoValorDaLinha(l)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )
      }}
    </BlocoDoPainel>
  )
}
