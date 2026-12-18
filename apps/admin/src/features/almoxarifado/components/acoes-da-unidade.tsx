import { Ellipsis, Printer } from 'lucide-react'
import { Link } from 'react-router'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@becas/ui'
import type { PapelEquipe, UnidadeResumo } from '@becas/shared'
import { acoesDaUnidade, organizarAcoes } from '../lib/acoes-unidade'
import type { TipoDeAcao } from '../lib/formulario-movimento'

interface Props {
  unidade: UnidadeResumo
  papel: PapelEquipe | undefined
  abrir: (tipo: TipoDeAcao, unidade: UnidadeResumo) => void
}

/**
 * Ações da ficha com hierarquia: a que o estado da peça pede é a primária (em largura total no
 * celular), as frequentes ficam à vista e o resto vai em "Mais ações", com as graves por último.
 * A etiqueta só se imprime de peça que não foi baixada.
 */
export function AcoesDaUnidade({ unidade, papel, abrir }: Props) {
  const { primaria, secundarias, menu, graves } = organizarAcoes(
    acoesDaUnidade(unidade, papel),
    unidade.reavaliacao.pendente,
  )
  const comEtiqueta = unidade.status !== 'BAIXADA'
  const temMenu = menu.length > 0 || graves.length > 0 || comEtiqueta
  return (
    <>
      {primaria && (
        <Button
          type="button"
          className="w-full sm:w-auto"
          onClick={() => abrir(primaria.tipo, unidade)}
        >
          {primaria.rotulo}
        </Button>
      )}
      {secundarias.map((a) => (
        <Button key={a.tipo} type="button" variant="outline" onClick={() => abrir(a.tipo, unidade)}>
          {a.rotulo}
        </Button>
      ))}
      {temMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">
              <Ellipsis aria-hidden />
              Mais ações
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {menu.map((a) => (
              <DropdownMenuItem key={a.tipo} onSelect={() => abrir(a.tipo, unidade)}>
                {a.rotulo}
              </DropdownMenuItem>
            ))}
            {comEtiqueta && (
              <DropdownMenuItem asChild>
                <Link to={`/almoxarifado/etiquetas?codigos=${unidade.codigo}`}>
                  <Printer aria-hidden />
                  Imprimir etiqueta
                </Link>
              </DropdownMenuItem>
            )}
            {graves.length > 0 && (menu.length > 0 || comEtiqueta) && <DropdownMenuSeparator />}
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
