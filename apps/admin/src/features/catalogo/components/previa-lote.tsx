import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import type { PreviaVariantes } from '@becas/shared'
import { frasePrevia } from '../lib/previa'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@becas/ui'

interface Props {
  /** Tamanhos escolhidos, na ordem da grade. */
  tamanhos: readonly { id: string; rotulo: string }[]
  cores: readonly string[]
  previa: PreviaVariantes | undefined
  carregando: boolean
  erro: string | null
  /** Produto tamanhos x cores acima do limite do lote. */
  acimaDoLimite: boolean
  limite: number
}

/** Prévia do lote: frase de resumo e tabela tamanho x cor com "nova" ou "já existe" em texto. */
function ConteudoPrevia({
  tamanhos,
  cores,
  previa,
  carregando,
  erro,
  acimaDoLimite,
  limite,
}: Props) {
  const existe = useMemo(() => {
    const mapa = new Map<string, boolean>()
    for (const c of previa?.combinacoes ?? []) mapa.set(`${c.tamanhoId}|${c.cor}`, c.existe)
    return mapa
  }, [previa])

  if (acimaDoLimite) {
    return (
      <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        No máximo {limite} variantes por vez. Tire alguns tamanhos ou cores.
      </p>
    )
  }
  if (erro) {
    return (
      <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        {erro}
      </p>
    )
  }
  if (!previa) {
    return (
      <p className="text-sm text-muted-foreground">
        {carregando ? (
          <span className="inline-flex items-center gap-2">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            Calculando a prévia…
          </span>
        ) : (
          'Escolha o modelo, os tamanhos e as cores para ver o que será criado. As variantes que já existem são mantidas.'
        )}
      </p>
    )
  }

  return (
    <div className={carregando ? 'space-y-2 opacity-60' : 'space-y-2'}>
      <p className="text-sm font-medium">{frasePrevia(previa)}</p>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>Tamanho</TableHead>
              {cores.map((cor) => (
                <TableHead key={cor}>{cor}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {tamanhos.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.rotulo}</TableCell>
                {cores.map((cor) => (
                  <TableCell key={cor} className="text-xs">
                    {existe.get(`${t.id}|${cor}`) ? (
                      <span className="text-muted-foreground">já existe</span>
                    ) : (
                      <span className="font-medium">nova</span>
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

/**
 * A região viva fica sempre montada, fora do conteúdo que troca de nó: assim o primeiro
 * resultado também é anunciado. Erro e limite já são `role="alert"`.
 */
export function PreviaLote(props: Props) {
  const { previa, carregando, erro, acimaDoLimite } = props
  let anuncio = ''
  if (!acimaDoLimite && !erro) {
    if (carregando) anuncio = previa ? 'Atualizando a prévia…' : 'Calculando a prévia…'
    else if (previa) anuncio = frasePrevia(previa)
  }
  return (
    <div>
      <p role="status" className="sr-only">
        {anuncio}
      </p>
      <ConteudoPrevia {...props} />
    </div>
  )
}
