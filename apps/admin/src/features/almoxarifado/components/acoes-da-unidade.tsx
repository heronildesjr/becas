import { Ellipsis } from 'lucide-react'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@becas/ui'
import type { PapelEquipe, UnidadeResumo } from '@becas/shared'
import { acoesDaUnidade } from '../lib/acoes-unidade'
import type { TipoDeAcao } from '../lib/formulario-movimento'

interface Props {
  unidade: UnidadeResumo
  papel: PapelEquipe | undefined
  abrir: (tipo: TipoDeAcao, unidade: UnidadeResumo) => void
}

/** Botões de movimento da ficha: os comuns à vista, extravio e baixa em "Mais ações". */
export function AcoesDaUnidade({ unidade, papel, abrir }: Props) {
  const acoes = acoesDaUnidade(unidade, papel)
  const comuns = acoes.filter((a) => !a.destrutiva)
  const graves = acoes.filter((a) => a.destrutiva)
  return (
    <>
      {comuns.map((a) => (
        <Button key={a.tipo} type="button" variant="outline" onClick={() => abrir(a.tipo, unidade)}>
          {a.rotulo}
        </Button>
      ))}
      {graves.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">
              <Ellipsis aria-hidden />
              Mais ações
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {graves.map((a) => (
              <DropdownMenuItem
                key={a.tipo}
                variant="destructive"
                onSelect={() => abrir(a.tipo, unidade)}
              >
                {a.rotulo}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  )
}
