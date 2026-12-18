import { Link } from 'react-router'
import {
  ROTULO_FAIXA_FILA,
  ROTULO_ORIGEM_PERDA,
  ORIGENS_PERDA,
  ROTULO_STATUS,
  blocoFilaSchema,
  blocoParadasSchema,
  blocoPerdasSchema,
  formatarCentavos,
} from '@becas/shared'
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
import { primeirasLinhas } from '../lib/apresentacao-painel'
import {
  csvFila,
  csvParadas,
  csvPerdas,
  faixasDaFila,
  perdasTemCusto,
  rotuloDaPerda,
} from '../lib/painel-csv'
import { BlocoDoPainel } from './bloco-do-painel'

export interface MesesDoMovimento {
  paradas: number
  perdas: number
  onParadas: (meses: number) => void
  onPerdas: (meses: number) => void
}

/** Aba Movimento: peças paradas, fila de higienização e manutenção, perdas e baixas. */
export function AbaMovimento({ meses }: { meses: MesesDoMovimento }) {
  return (
    <div className="space-y-4">
      <BlocoParadas meses={meses.paradas} onMeses={meses.onParadas} />
      <BlocoFila />
      <BlocoPerdas meses={meses.perdas} onMeses={meses.onPerdas} />
    </div>
  )
}

function Aviso({ texto }: { texto: string | null }) {
  return texto ? <p className="text-xs text-muted-foreground">{texto}</p> : null
}

function BlocoParadas({ meses, onMeses }: { meses: number; onMeses: (m: number) => void }) {
  const consulta = useBlocoPainel('paradas', blocoParadasSchema, { meses })
  return (
    <BlocoDoPainel
      bloco="paradas"
      consulta={consulta}
      csv={csvParadas}
      meses={{ valor: meses, onChange: onMeses }}
      vazio={(d) => d.unidades.length === 0 && d.saldos.length === 0}
      textoVazio="Nenhuma peça parada no período: todas tiveram movimento."
    >
      {(d) => {
        const unidades = primeirasLinhas(d.unidades)
        const saldos = primeirasLinhas(d.saldos)
        return (
          <>
            {d.unidades.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">
                  Unidades disponíveis sem movimento ({d.unidades.length})
                </h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Código</TableHead>
                      <TableHead>Peça</TableHead>
                      <TableHead>Local</TableHead>
                      <TableHead>Último movimento</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unidades.visiveis.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-mono text-xs">
                          <Link
                            to={`/almoxarifado/unidades/${u.id}`}
                            className="underline-offset-4 hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center"
                          >
                            {u.codigo}
                          </Link>
                        </TableCell>
                        <TableCell className="min-w-40 whitespace-normal">{u.rotulo}</TableCell>
                        <TableCell className="min-w-32 whitespace-normal">
                          {u.local?.caminho ?? '-'}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatarData(u.ultimoMovimentoEm)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Aviso texto={unidades.aviso} />
              </div>
            )}
            {d.saldos.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">
                  Peças por quantidade sem saída ({d.saldos.length})
                </h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Variante</TableHead>
                      <TableHead className="text-right">Quantidade</TableHead>
                      <TableHead>Última saída</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {saldos.visiveis.map((s) => (
                      <TableRow key={s.variante.id}>
                        <TableCell className="min-w-40 whitespace-normal">
                          {s.variante.rotulo}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{s.qtd}</TableCell>
                        <TableCell className="tabular-nums">
                          {s.ultimaSaidaEm ? formatarData(s.ultimaSaidaEm) : 'Nunca saiu'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Aviso texto={saldos.aviso} />
              </div>
            )}
          </>
        )
      }}
    </BlocoDoPainel>
  )
}

function BlocoFila() {
  const consulta = useBlocoPainel('fila', blocoFilaSchema)
  return (
    <BlocoDoPainel
      bloco="fila"
      consulta={consulta}
      csv={csvFila}
      vazio={(d) =>
        d.unidades.length === 0 &&
        d.pecasPorQuantidade.higienizacao === 0 &&
        d.pecasPorQuantidade.manutencao === 0
      }
      textoVazio="Nenhuma peça em higienização ou manutenção."
    >
      {(d) => {
        const faixas = faixasDaFila(d)
        const maximo = faixas.reduce((maior, f) => Math.max(maior, f.higienizacao, f.manutencao), 0)
        const unidades = primeirasLinhas([...d.unidades].sort((a, b) => b.dias - a.dias))
        const { higienizacao, manutencao } = d.pecasPorQuantidade
        return (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {(['higienizacao', 'manutencao'] as const).map((status) => {
                const paradas = faixas.find((f) => f.faixa === '31+')?.[status] ?? 0
                return (
                  <div key={status} className="space-y-2">
                    <h3 className="text-sm font-medium">
                      {status === 'higienizacao'
                        ? ROTULO_STATUS.HIGIENIZACAO
                        : ROTULO_STATUS.MANUTENCAO}
                    </h3>
                    {faixas.map((f) => (
                      <BarraDeValor
                        key={f.faixa}
                        rotulo={ROTULO_FAIXA_FILA[f.faixa]}
                        valor={f[status]}
                        maximo={maximo}
                        destaque={f.faixa === '31+' && f[status] > 0}
                      />
                    ))}
                    {/* a barra escura sozinha não diz por que se destaca (F3-PAINEL-11); sem
                    "parada", que no bloco de cima é outra coisa (F4-PAINEL-01) */}
                    {paradas > 0 && (
                      <p className="text-sm font-medium">
                        {paradas} {paradas === 1 ? 'peça' : 'peças'} há mais de 30 dias{' '}
                        {status === 'higienizacao' ? 'em higienização' : 'em manutenção'}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
            {(higienizacao > 0 || manutencao > 0) && (
              <p className="text-sm text-muted-foreground">
                Peças por quantidade (sem data por peça): {higienizacao} em higienização e{' '}
                {manutencao} em manutenção.
              </p>
            )}
            {d.unidades.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Unidades, das mais antigas no status</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Código</TableHead>
                      <TableHead>Peça</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Dias</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unidades.visiveis.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-mono text-xs">
                          <Link
                            to={`/almoxarifado/unidades/${u.id}`}
                            className="underline-offset-4 hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center"
                          >
                            {u.codigo}
                          </Link>
                        </TableCell>
                        <TableCell className="min-w-40 whitespace-normal">{u.rotulo}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {ROTULO_STATUS[u.status]}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{u.dias}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Aviso texto={unidades.aviso} />
              </div>
            )}
          </>
        )
      }}
    </BlocoDoPainel>
  )
}

function BlocoPerdas({ meses, onMeses }: { meses: number; onMeses: (m: number) => void }) {
  const consulta = useBlocoPainel('perdas', blocoPerdasSchema, { meses })
  return (
    <BlocoDoPainel
      bloco="perdas"
      consulta={consulta}
      csv={csvPerdas}
      meses={{ valor: meses, onChange: onMeses }}
      vazio={(d) => d.linhas.length === 0}
      textoVazio="Nenhuma perda ou baixa no período."
    >
      {(d) => {
        const porOrigem = ORIGENS_PERDA.map((origem) => ({
          origem,
          qtd: d.linhas.filter((l) => l.origem === origem).reduce((s, l) => s + l.qtd, 0),
        }))
        const maximo = porOrigem.reduce((maior, o) => Math.max(maior, o.qtd), 0)
        const comCusto = perdasTemCusto(d)
        return (
          <>
            <div className="space-y-2">
              {porOrigem.map((o) => (
                <BarraDeValor
                  key={o.origem}
                  rotulo={ROTULO_ORIGEM_PERDA[o.origem]}
                  valor={o.qtd}
                  maximo={maximo}
                />
              ))}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead className="text-right">Quantidade</TableHead>
                  {comCusto && <TableHead className="text-right">Custo</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.linhas.map((l) => (
                  <TableRow key={`${l.modelo.id}-${l.origem}-${l.motivoBaixa ?? ''}`}>
                    <TableCell className="min-w-32 whitespace-normal font-medium">
                      {l.modelo.nome}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{rotuloDaPerda(l)}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.qtd}</TableCell>
                    {comCusto && (
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {formatarCentavos(l.custo ?? null)}
                      </TableCell>
                    )}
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
