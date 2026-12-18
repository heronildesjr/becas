import { CircleCheck, Printer, Tags } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { ROTULO_TIPO_LOTE, formatarCentavos, type Lote } from '@becas/shared'
import {
  Badge,
  Button,
  DetailHeader,
  DetailPage,
  DetailSection,
  ErroDetalhe,
  ResumoRow,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@becas/ui'
import {
  CondicaoBadge,
  ROTULO_CONTROLE,
  formatarDataCivil,
  pluralizar,
  useLote,
} from '@/features/almoxarifado'
import { formatarDataHora } from '@/lib/formato'
import { isNaoEncontrado } from '@/lib/http-error'

function veioDaGravacao(estado: unknown): boolean {
  return (
    typeof estado === 'object' && estado !== null && 'gravado' in estado && estado.gravado === true
  )
}

function Carregando() {
  return (
    <DetailPage>
      <div className="space-y-3" role="status" aria-label="Carregando a entrada">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-56 w-full" />
      </div>
    </DetailPage>
  )
}

function Conteudo({ lote, gravado }: { lote: Lote; gravado: boolean }) {
  const saldo = lote.totalPecas - lote.totalUnidades
  return (
    <DetailPage>
      <DetailHeader
        backTo="/almoxarifado/entradas"
        backLabel="Entradas"
        title={`Lote ${lote.numero}`}
        meta={
          <>
            <Badge variant="outline">{ROTULO_TIPO_LOTE[lote.tipo]}</Badge>
            <span>{formatarDataCivil(lote.data)}</span>
          </>
        }
        actions={
          lote.totalUnidades > 0 ? (
            <>
              <Button asChild variant="outline">
                <Link to={`/almoxarifado/unidades?loteId=${lote.id}`}>
                  <Tags aria-hidden />
                  Ver unidades
                </Link>
              </Button>
              <Button asChild>
                <Link to={`/almoxarifado/etiquetas?loteId=${lote.id}`}>
                  <Printer aria-hidden />
                  Imprimir etiquetas das unidades
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />

      {gravado && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border bg-success/12 p-3 text-sm text-success"
        >
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          Lote {lote.numero} gravado:{' '}
          {pluralizar(lote.totalUnidades, 'unidade criada', 'unidades criadas')}
          {saldo > 0 && ` e ${pluralizar(saldo, 'peça', 'peças')} em saldo`}.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <DetailSection title="Peças do lote" description="Um lote gravado não pode ser editado.">
          <ul className="divide-y rounded-md border md:hidden">
            {lote.itens.map((item) => (
              <li key={item.id} className="space-y-1 p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 font-medium text-pretty">{item.variante.rotulo}</span>
                  <CondicaoBadge condicao={item.condicao} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.variante.tipoPeca.nome} · {ROTULO_CONTROLE[item.rastreio]}
                </p>
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 text-pretty text-muted-foreground">
                    {item.local.caminho}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {item.qtd} × {formatarCentavos(item.custoUnit)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <Table className="hidden md:table">
            <TableHeader>
              <TableRow>
                <TableHead>Peça</TableHead>
                <TableHead>Condição</TableHead>
                <TableHead>Local</TableHead>
                <TableHead className="text-right">Qtd</TableHead>
                <TableHead className="text-right">Custo unit.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lote.itens.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <span className="block font-medium">{item.variante.rotulo}</span>
                    <span className="block text-xs text-muted-foreground">
                      {item.variante.tipoPeca.nome} · {ROTULO_CONTROLE[item.rastreio]}
                    </span>
                  </TableCell>
                  <TableCell>
                    <CondicaoBadge condicao={item.condicao} />
                  </TableCell>
                  <TableCell>{item.local.caminho}</TableCell>
                  <TableCell className="text-right">{item.qtd}</TableCell>
                  <TableCell className="text-right">{formatarCentavos(item.custoUnit)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DetailSection>

        <DetailSection title="Resumo">
          <dl>
            <ResumoRow label="Fornecedor" value={lote.fornecedor?.nome ?? '-'} />
            <ResumoRow label="Unidades criadas" value={lote.totalUnidades} />
            <ResumoRow label="Peças em saldo" value={saldo} />
            <ResumoRow label="Custo total" value={formatarCentavos(lote.custoTotal)} />
            <ResumoRow label="Lançado por" value={lote.criadoPor.nome} />
            <ResumoRow label="Lançado em" value={formatarDataHora(lote.criadoEm)} />
            {lote.importado && <ResumoRow label="Origem" value="Importação de CSV" />}
          </dl>
          {lote.obs && <p className="mt-3 text-sm text-pretty text-muted-foreground">{lote.obs}</p>}
        </DetailSection>
      </div>
    </DetailPage>
  )
}

export function EntradaPage() {
  const { id } = useParams()
  const estado = useLocation().state as unknown
  const { data: lote, isLoading, error } = useLote(id)

  if (isLoading) return <Carregando />
  if (error || !lote) {
    return (
      <DetailPage>
        <DetailHeader backTo="/almoxarifado/entradas" backLabel="Entradas" title="Entrada" />
        <ErroDetalhe
          naoEncontrado={isNaoEncontrado(error)}
          mensagemNaoEncontrado="Entrada não encontrada."
          mensagem="Não foi possível carregar a entrada."
        />
      </DetailPage>
    )
  }
  return <Conteudo lote={lote} gravado={veioDaGravacao(estado)} />
}
