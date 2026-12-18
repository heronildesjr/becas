import { Link } from 'react-router'
import { Boxes } from 'lucide-react'
import {
  DESCRICAO_RECORTE,
  RECORTES,
  ROTULO_RECORTE,
  type MontaveisDoKit,
  type Recorte,
  type ResultadoRecorte,
} from '@becas/shared'
import {
  Badge,
  Button,
  DetailSection,
  EmptyState,
  ExportarCsvButton,
  FilterSelect,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@becas/ui'
import { formatarDataHora } from '@/lib/formato'
import {
  anunciarMontaveis,
  linhasDosItens,
  tabelasPorTamanho,
  temCorDeTurma,
  textoDoGargalo,
  textoDoProximo,
  textoDoTotal,
} from '../lib/apresentacao-montaveis'
import { csvMontaveis } from '../lib/painel-csv'

interface AbaComposicaoProps {
  kits: readonly MontaveisDoKit[]
  kit: MontaveisDoKit | undefined
  cor: string | null
  recorte: Recorte
  onKit: (kitId: string) => void
  onCor: (cor: string) => void
  onRecorte: (recorte: Recorte) => void
}

/** Aba Composição do painel: becas completas montáveis do kit escolhido e a peça-gargalo. */
export function AbaComposicao({
  kits,
  kit,
  cor,
  recorte,
  onKit,
  onCor,
  onRecorte,
}: AbaComposicaoProps) {
  if (!kit) {
    return (
      <EmptyState
        icon={Boxes}
        title="Nenhum kit ativo"
        description="Cadastre um kit no catálogo para ver quantas becas completas dá para montar."
        action={
          <Button variant="outline" size="sm" asChild>
            <Link to="/catalogo/kits">Ir para os kits</Link>
          </Button>
        }
      />
    )
  }

  const porCor = kit.cores.find((c) => c.cor === cor) ?? kit.cores[0]
  if (!porCor) return null
  const resultadoAtual = porCor.recortes[recorte]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <div className="space-y-1.5">
          <Label htmlFor="painel-kit">Kit</Label>
          <FilterSelect
            id="painel-kit"
            value={kit.kit.id}
            onChange={onKit}
            options={kits.map((k) => ({ value: k.kit.id, label: k.kit.nome }))}
            className="w-full"
          />
        </div>
        {temCorDeTurma(kit) && (
          <div className="space-y-1.5">
            <Label htmlFor="painel-cor">Cor da turma</Label>
            <FilterSelect
              id="painel-cor"
              value={porCor.cor ?? ''}
              onChange={onCor}
              options={kit.cores.flatMap((c) =>
                c.cor === null ? [] : [{ value: c.cor, label: c.cor }],
              )}
              className="w-full"
            />
          </div>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {anunciarMontaveis(kit.kit.nome, porCor.cor, recorte, resultadoAtual)}
      </p>

      <Tabs value={recorte} onValueChange={(valor) => onRecorte(valor as Recorte)}>
        <TabsList aria-label="Recorte do estoque">
          {RECORTES.map((r) => (
            <TabsTrigger key={r} value={r}>
              {ROTULO_RECORTE[r]}
            </TabsTrigger>
          ))}
        </TabsList>
        {RECORTES.map((r) => (
          <TabsContent key={r} value={r} className="space-y-4 pt-2">
            <ResultadoDoRecorte
              kit={kit}
              cor={porCor.cor}
              recorte={r}
              resultado={porCor.recortes[r]}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}

function ResultadoDoRecorte({
  kit,
  cor,
  recorte,
  resultado,
}: {
  kit: MontaveisDoKit
  cor: string | null
  recorte: Recorte
  resultado: ResultadoRecorte
}) {
  const linhas = linhasDosItens(resultado)
  const mostrarPorKit = linhas.some((l) => l.qtdPorKit !== 1)
  const tamanhos = tabelasPorTamanho(resultado)

  return (
    <>
      <DetailSection
        title={textoDoTotal(resultado.total)}
        description={DESCRICAO_RECORTE[recorte]}
        actions={
          <ExportarCsvButton
            nomeArquivo={`montaveis ${kit.kit.nome}`}
            alvo={`Composição do kit ${kit.kit.nome}`}
            gerar={() => csvMontaveis(kit.kit.nome, cor, recorte, resultado)}
          />
        }
      >
        <div className="space-y-3">
          <div className="space-y-1 text-sm">
            <p className="font-medium">{textoDoGargalo(resultado)}</p>
            <p className="text-muted-foreground">{textoDoProximo(resultado)}</p>
          </div>
          <p className="text-sm text-muted-foreground">
            Cada kit é calculado como se fosse o único: kits diferentes disputam as mesmas peças e
            os totais não se somam.
          </p>
          {/* no celular cabe sem rolar: "Por kit" só quando algum item pede mais de uma peça e o
              cabeçalho curto (F3-PAINEL-03) */}
          <Table rotulo="Itens do kit">
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                {mostrarPorKit && <TableHead className="text-right">Por kit</TableHead>}
                <TableHead className="text-right">Aptas</TableHead>
                <TableHead className="text-right">Kits</TableHead>
                <TableHead className="text-right" title="Sobra parada: aptas que não fecham kit">
                  Sobra
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map((l) => (
                <TableRow key={l.itemId} className={l.gargalo ? 'font-medium' : undefined}>
                  <TableCell className="min-w-32 whitespace-normal">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{l.rotulo}</span>
                      {/* a peça que decide o total pesa mais que a que não muda nada (F3-PAINEL-05) */}
                      {l.gargalo && <Badge variant="secondary">Gargalo</Badge>}
                      {!l.obrigatorio && <Badge variant="outline">Opcional</Badge>}
                    </div>
                    {l.observacao && (
                      <p className="text-xs text-muted-foreground">{l.observacao}</p>
                    )}
                  </TableCell>
                  {mostrarPorKit && (
                    <TableCell className="text-right tabular-nums">{l.qtdPorKit}</TableCell>
                  )}
                  <TableCell className="text-right tabular-nums">{l.aptas}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.kits}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.sobra}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground">
            {kit.amostra.pecas} peças consideradas. Calculado em {formatarDataHora(kit.geradoEm)}.
          </p>
        </div>
      </DetailSection>

      {tamanhos.length > 0 && (
        <DetailSection
          title="Por tamanho"
          description="Quantas becas sairiam se todos os kits fossem do mesmo tamanho. Os valores por tamanho não somam o total."
        >
          <div className="space-y-4">
            {tamanhos.map((tabela) => (
              <div key={tabela.itemId} className="space-y-2">
                <h3 className="text-sm font-medium">{tabela.rotulo}</h3>
                {/* no celular, uma linha por tamanho com a frase do patamar embaixo: a tabela
                    cortava justo o que comprar (F3-PAINEL-03) */}
                <ul className="divide-y rounded-lg border text-sm sm:hidden">
                  {tabela.linhas.map((l) => (
                    <li key={l.tamanhoId} className="space-y-0.5 p-3">
                      <p className="flex justify-between gap-3">
                        <span className="font-medium">{l.rotulo}</span>
                        <span className="tabular-nums">{textoDoTotal(l.total)}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">Gargalo: {l.gargalo}</p>
                      <p className="text-xs text-pretty text-muted-foreground">{l.proximo}</p>
                    </li>
                  ))}
                </ul>
                <div className="hidden sm:block">
                  <Table rotulo={`Por tamanho: ${tabela.rotulo}`}>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tamanho</TableHead>
                        <TableHead className="text-right">Becas</TableHead>
                        <TableHead>Gargalo</TableHead>
                        <TableHead>Próximo patamar</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tabela.linhas.map((l) => (
                        <TableRow key={l.tamanhoId}>
                          <TableCell className="font-medium">{l.rotulo}</TableCell>
                          <TableCell className="text-right tabular-nums">{l.total}</TableCell>
                          <TableCell className="min-w-32 whitespace-normal">{l.gargalo}</TableCell>
                          <TableCell className="min-w-56 whitespace-normal text-muted-foreground">
                            {l.proximo}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ))}
          </div>
        </DetailSection>
      )}
    </>
  )
}
