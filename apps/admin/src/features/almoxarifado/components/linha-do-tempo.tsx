import {
  ArchiveX,
  ArrowLeftRight,
  ClipboardCheck,
  Droplets,
  History,
  LogIn,
  LogOut,
  PackagePlus,
  Sparkles,
  TriangleAlert,
  Undo2,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { ROTULO_MOTIVO_BAIXA, type Movimento, type TipoMovimento } from '@becas/shared'
import { formatarDataHora } from '@/lib/formato'
import { pluralizar } from '../lib/rotulos'
import { OrigemDaContagem } from './origem-da-contagem'
import {
  contagemDaOrigem,
  legendaDaFoto,
  mudancasDoMovimento,
  textoAlternativoDaFoto,
  tituloDoMovimento,
} from '../lib/linha-do-tempo'
import { FotoMiniatura } from './foto-miniatura'

const ICONE: Record<TipoMovimento, LucideIcon> = {
  ENTRADA_COMPRA: PackagePlus,
  ENTRADA_LEGADO: PackagePlus,
  SAIDA: LogOut,
  RETORNO: LogIn,
  TRANSFERENCIA_LOCAL: ArrowLeftRight,
  MUDANCA_CONDICAO: ClipboardCheck,
  RESTAURACAO: Sparkles,
  ENVIO_HIGIENIZACAO: Droplets,
  RETORNO_HIGIENIZACAO: Undo2,
  ENVIO_MANUTENCAO: Wrench,
  RETORNO_MANUTENCAO: Undo2,
  AJUSTE_INVENTARIO: History,
  EXTRAVIO: TriangleAlert,
  BAIXA: ArchiveX,
}

interface Props {
  movimentos: readonly Movimento[]
  /** Só quem lê entradas (ADMIN e ALMOXARIFE) vê e abre o lote de origem; o atendente não o vê. */
  podeVerLote: boolean
  /** Abre o visualizador na foto `indice` do movimento. */
  onAbrirFoto: (movimento: Movimento, indice: number) => void
  onRecarregar: () => void
}

/** Livro da unidade, do mais novo para o mais antigo: o que mudou, quem fez, o motivo e as fotos. */
export function LinhaDoTempo({ movimentos, podeVerLote, onAbrirFoto, onRecarregar }: Props) {
  if (movimentos.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum movimento registrado ainda.</p>
  }
  return (
    <ol className="space-y-4" aria-label="Linha do tempo da peça">
      {movimentos.map((m) => {
        const Icone = ICONE[m.tipo]
        const mudancas = mudancasDoMovimento(m)
        return (
          <li key={m.id} className="flex gap-3">
            <span
              aria-hidden
              className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted"
            >
              <Icone className="size-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-medium">{tituloDoMovimento(m)}</span>
                {contagemDaOrigem(m.origemRef) !== null && (
                  <OrigemDaContagem contagemId={contagemDaOrigem(m.origemRef) ?? ''} />
                )}
                {m.unidade === null && (
                  <span className="text-muted-foreground">
                    {pluralizar(m.qtd, 'peça', 'peças')}
                  </span>
                )}
                {m.motivoBaixa && (
                  <span className="text-muted-foreground">
                    por {ROTULO_MOTIVO_BAIXA[m.motivoBaixa].toLowerCase()}
                  </span>
                )}
                <span className="text-xs text-muted-foreground">
                  {formatarDataHora(m.em)} · {m.usuario.nome}
                </span>
              </p>
              {mudancas.length > 0 && (
                <ul className="space-y-0.5 text-sm">
                  {mudancas.map((c) => (
                    <li key={c.campo}>
                      <span className="text-muted-foreground">{c.campo}: </span>
                      {c.de !== null && (
                        <>
                          {c.de}
                          <span aria-hidden> → </span>
                          <span className="sr-only"> para </span>
                        </>
                      )}
                      <span className="font-medium">{c.para}</span>
                    </li>
                  ))}
                </ul>
              )}
              {m.lote && podeVerLote && (
                <p className="text-sm">
                  <Link
                    to={`/almoxarifado/entradas/${m.lote.id}`}
                    className="underline underline-offset-4"
                  >
                    Lote {m.lote.numero}
                  </Link>
                </p>
              )}
              {m.motivo && <p className="text-sm text-pretty">{m.motivo}</p>}
              {m.fotos.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1" aria-label="Fotos do movimento">
                  {m.fotos.map((foto, i) => (
                    <li key={foto.id}>
                      <FotoMiniatura
                        url={foto.url}
                        alt={textoAlternativoDaFoto(m)}
                        rotuloAmpliar={`Ampliar foto ${i + 1} de ${m.fotos.length}: ${legendaDaFoto(m)}`}
                        onAmpliar={() => onAbrirFoto(m, i)}
                        onRecarregar={onRecarregar}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
