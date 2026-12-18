import { ChevronDown } from 'lucide-react'
import { ROTULO_CONDICAO, ROTULO_STATUS, type PapelEquipe } from '@becas/shared'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@becas/ui'
import { acoesDoBalde, alvoDoBalde, chaveDoBalde, ondeEstaOBalde, type Balde } from '../lib/saldos'
import type { AlvoMovimento, TipoDeAcao } from '../lib/formulario-movimento'
import { pluralizar } from '../lib/rotulos'
import { CondicaoBadge } from './condicao-badge'

interface Props {
  dentro: readonly Balde[]
  fora: readonly Balde[]
  papel: PapelEquipe | undefined
  abrirAlvo: (tipo: TipoDeAcao, alvo: AlvoMovimento) => void
}

function Acoes({
  balde,
  papel,
  abrirAlvo,
  larga = false,
}: {
  balde: Balde
  papel: PapelEquipe | undefined
  abrirAlvo: Props['abrirAlvo']
  larga?: boolean
}) {
  const acoes = acoesDoBalde(balde, papel)
  if (acoes.length === 0) return null
  const comuns = acoes.filter((a) => !a.destrutiva)
  const graves = acoes.filter((a) => a.destrutiva)
  const alvo = alvoDoBalde(balde)
  const nome = `Movimentar ${balde.qtd} ${ROTULO_CONDICAO[balde.condicao].toLowerCase()}, ${ondeEstaOBalde(balde)}`
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={nome}
          className={larga ? 'w-full' : undefined}
        >
          Movimentar
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {comuns.map((a) => (
          <DropdownMenuItem key={a.tipo} onSelect={() => abrirAlvo(a.tipo, alvo)}>
            {a.rotulo}
          </DropdownMenuItem>
        ))}
        {graves.length > 0 && comuns.length > 0 && <DropdownMenuSeparator />}
        {graves.map((a) => (
          <DropdownMenuItem
            key={a.tipo}
            variant="destructive"
            onSelect={() => abrirAlvo(a.tipo, alvo)}
          >
            {a.rotulo}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Tabela({
  titulo,
  colunaOnde,
  baldes,
  vazio,
  papel,
  abrirAlvo,
}: {
  titulo: string
  colunaOnde: string
  baldes: readonly Balde[]
  vazio: string
  papel: PapelEquipe | undefined
  abrirAlvo: Props['abrirAlvo']
}) {
  if (baldes.length === 0) return <p className="text-sm text-muted-foreground">{vazio}</p>
  return (
    <>
      <ul aria-label={titulo} className="divide-y rounded-md border sm:hidden">
        {baldes.map((b) => (
          <li key={chaveDoBalde(b)} className="space-y-2 p-3 text-sm">
            <div className="flex items-start justify-between gap-2">
              <CondicaoBadge condicao={b.condicao} />
              <span className="font-medium tabular-nums">{pluralizar(b.qtd, 'peça', 'peças')}</span>
            </div>
            <p className="text-pretty text-muted-foreground">
              {b.status === 'DISPONIVEL' ? ondeEstaOBalde(b) : ROTULO_STATUS[b.status]}
            </p>
            <Acoes balde={b} papel={papel} abrirAlvo={abrirAlvo} larga />
          </li>
        ))}
      </ul>
      <Table aria-label={titulo} className="max-sm:hidden">
        <TableHeader>
          <TableRow>
            <TableHead>Condição</TableHead>
            <TableHead>{colunaOnde}</TableHead>
            <TableHead className="text-right">Quantidade</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {baldes.map((b) => (
            <TableRow key={chaveDoBalde(b)}>
              <TableCell>
                <CondicaoBadge condicao={b.condicao} />
              </TableCell>
              <TableCell>
                {b.status === 'DISPONIVEL' ? ondeEstaOBalde(b) : ROTULO_STATUS[b.status]}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">{b.qtd}</TableCell>
              <TableCell className="text-right">
                <Acoes balde={b} papel={papel} abrirAlvo={abrirAlvo} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  )
}

/** Peças de uma variante por quantidade: dentro do almoxarifado (condição e local) e fora (condição e status), com as ações de cada balde. */
export function BaldesDaVariante({ dentro, fora, papel, abrirAlvo }: Props) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="baldes-dentro" className="space-y-2">
        <h3 id="baldes-dentro" className="text-sm font-semibold">
          No almoxarifado
        </h3>
        <Tabela
          titulo="Peças no almoxarifado"
          colunaOnde="Local"
          baldes={dentro}
          vazio="Nenhuma peça no almoxarifado."
          papel={papel}
          abrirAlvo={abrirAlvo}
        />
      </section>
      <section aria-labelledby="baldes-fora" className="space-y-2">
        <h3 id="baldes-fora" className="text-sm font-semibold">
          Fora do almoxarifado
        </h3>
        <Tabela
          titulo="Peças fora do almoxarifado"
          colunaOnde="Situação"
          baldes={fora}
          vazio="Nenhuma peça fora do almoxarifado."
          papel={papel}
          abrirAlvo={abrirAlvo}
        />
      </section>
    </div>
  )
}
