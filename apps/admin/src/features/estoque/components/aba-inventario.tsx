import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { blocoAcuracidadeSchema, type BlocoAcuracidade } from '@becas/shared'
import {
  BarraDeValor,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@becas/ui'
import { formatarData } from '@/lib/formato'
import { useBlocoPainel } from '../api/painel.api'
import { usePodeNoEstoque } from '../lib/use-pode-no-estoque'
import { formatarPercentual } from '../lib/apresentacao-painel'
import { csvAcuracidade } from '../lib/painel-csv'
import { BlocoDoPainel } from './bloco-do-painel'

type ContagemAcuracidade = BlocoAcuracidade['contagens'][number]

/** Aba Inventário: acuracidade das contagens aprovadas no período. */
export function AbaInventario({
  meses,
  onMeses,
}: {
  meses: number
  onMeses: (meses: number) => void
}) {
  const consulta = useBlocoPainel('acuracidade', blocoAcuracidadeSchema, { meses })
  return (
    <BlocoDoPainel
      bloco="acuracidade"
      consulta={consulta}
      csv={csvAcuracidade}
      meses={{ valor: meses, onChange: onMeses }}
      vazio={(d) => d.contagens.length === 0}
      textoVazio="Nenhuma contagem aprovada no período."
    >
      {(d) => (
        <>
          <p className="text-sm text-muted-foreground">
            Acuracidade: quanto o sistema acertou da quantidade contada. 100% é nenhuma divergência.
          </p>
          <div className="space-y-2">
            {d.contagens.map((c) => (
              <BarraDeValor
                key={c.contagem.id}
                rotulo={`Contagem ${c.contagem.numero} (${formatarData(c.contagem.aprovadaEm)})`}
                valor={c.acuracidade}
                maximo={100}
                formato={formatarPercentual}
              />
            ))}
          </div>
          <div className="divide-y border-t">
            {d.contagens.map((c) => (
              <DetalheDaContagem key={c.contagem.id} contagem={c} />
            ))}
          </div>
        </>
      )}
    </BlocoDoPainel>
  )
}

function DetalheDaContagem({ contagem: c }: { contagem: ContagemAcuracidade }) {
  const podeAbrir = usePodeNoEstoque('contar')
  return (
    <details className="group py-3">
      <summary className="flex cursor-pointer list-none items-start gap-2 text-sm font-medium pointer-coarse:py-2.5 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
          aria-hidden
        />
        <span>
          Contagem {c.contagem.numero}: {formatarPercentual(c.acuracidade)}, {c.divergentes} de{' '}
          {c.itens} itens com divergência
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-muted-foreground">
          Aprovada em {formatarData(c.contagem.aprovadaEm)}. {c.estaveis} itens estáveis durante a
          contagem.{' '}
          {podeAbrir && (
            <Link
              to={`/estoque/inventarios/${c.contagem.id}`}
              className="underline underline-offset-4 pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center"
            >
              Abrir a contagem
            </Link>
          )}
        </p>
        <TabelaParcial
          titulo="Por local"
          linhas={c.porLocal.map((l) => ({ id: l.local.id, nome: l.local.caminho, ...l }))}
        />
        <TabelaParcial
          titulo="Por tipo de peça"
          linhas={c.porTipo.map((t) => ({ id: t.tipoPeca.id, nome: t.tipoPeca.nome, ...t }))}
        />
      </div>
    </details>
  )
}

function TabelaParcial({
  titulo,
  linhas,
}: {
  titulo: string
  linhas: { id: string; nome: string; itens: number; divergentes: number; acuracidade: number }[]
}) {
  if (linhas.length === 0) return null
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{titulo}</TableHead>
          <TableHead className="text-right">Itens</TableHead>
          <TableHead className="text-right">Divergentes</TableHead>
          <TableHead className="text-right">Acuracidade</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {linhas.map((l) => (
          <TableRow key={l.id}>
            <TableCell className="min-w-32 whitespace-normal">{l.nome}</TableCell>
            <TableCell className="text-right tabular-nums">{l.itens}</TableCell>
            <TableCell className="text-right tabular-nums">{l.divergentes}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatarPercentual(l.acuracidade)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
