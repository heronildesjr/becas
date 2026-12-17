import { LogOut, Moon, Search, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Button,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@becas/ui'
import { useSair } from '@/features/auth'
import type { SecaoNav } from '@/layouts/nav'

/**
 * Busca global (Ctrl+K ou Cmd+K). Na F0 só há atalhos para as páginas do menu e
 * algumas ações; as fontes por entidade entram com os cadastros.
 */
export function BuscaGlobal({ secoes }: { secoes: readonly SecaoNav[] }) {
  const [aberta, setAberta] = useState(false)
  const navegar = useNavigate()
  const sair = useSair()
  const { resolvedTheme, setTheme } = useTheme()
  const escuro = resolvedTheme === 'dark'

  useEffect(() => {
    function ouvir(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setAberta((atual) => !atual)
      }
    }
    document.addEventListener('keydown', ouvir)
    return () => document.removeEventListener('keydown', ouvir)
  }, [])

  function executar(acao: () => void) {
    setAberta(false)
    acao()
  }

  return (
    <>
      <Button
        variant="outline"
        className="w-auto justify-start gap-2 text-muted-foreground sm:w-64"
        onClick={() => setAberta(true)}
        aria-label="Buscar (Ctrl+K)"
      >
        <Search aria-hidden />
        <span className="hidden sm:inline">Buscar</span>
        <kbd className="ml-auto hidden rounded-sm border bg-muted px-1.5 text-xs font-medium sm:inline">
          Ctrl K
        </kbd>
      </Button>
      <CommandDialog
        open={aberta}
        onOpenChange={setAberta}
        title="Busca"
        description="Digite para buscar"
      >
        <CommandInput placeholder="Buscar páginas e ações" />
        <CommandList>
          <CommandEmpty>Nada encontrado.</CommandEmpty>
          {secoes.map((secao) => (
            <CommandGroup key={secao.key} heading={secao.label ?? 'Ir para'}>
              {secao.itens.map((item) => (
                <CommandItem
                  key={item.to}
                  value={`Ir para ${item.label}`}
                  onSelect={() => executar(() => void navegar(item.to))}
                >
                  <item.icon aria-hidden />
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
          <CommandGroup heading="Ações">
            <CommandItem
              value="Alternar tema"
              onSelect={() => executar(() => setTheme(escuro ? 'light' : 'dark'))}
            >
              {escuro ? <Sun aria-hidden /> : <Moon aria-hidden />}
              Alternar tema claro ou escuro
            </CommandItem>
            <CommandItem value="Sair" onSelect={() => executar(sair)}>
              <LogOut aria-hidden />
              Sair
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
