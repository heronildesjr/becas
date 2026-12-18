import { KeyRound, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useState } from 'react'
import { Outlet } from 'react-router'
import { ROTULO_PAPEL } from '@becas/shared'
import {
  Avatar,
  AvatarFallback,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
  ThemeToggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@becas/ui'
import { AlterarSenhaDialog, useAuth, useSair } from '@/features/auth'
import { BuscaGlobal } from '@/features/busca/busca-global'
import { APP_NOME } from '@/lib/app'
import { Marca } from './marca'
import { SECOES_NAV, filtrarPorPapel } from './nav'
import { SidebarNav } from './sidebar-nav'

const CHAVE_RECOLHIDA = 'becas.sidebar-recolhida'

function lerRecolhida(): boolean {
  try {
    return localStorage.getItem(CHAVE_RECOLHIDA) === '1'
  } catch {
    return false
  }
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  const primeira = partes[0]?.charAt(0) ?? ''
  const ultima = partes.length > 1 ? (partes[partes.length - 1]?.charAt(0) ?? '') : ''
  return (primeira + ultima).toUpperCase() || '?'
}

export function AppShell() {
  const { usuario } = useAuth()
  const sair = useSair()
  const [recolhida, setRecolhida] = useState(lerRecolhida)
  const [menuAberto, setMenuAberto] = useState(false)
  const [senhaAberta, setSenhaAberta] = useState(false)

  if (!usuario) return null
  const secoes = filtrarPorPapel(SECOES_NAV, usuario.papel)

  function alternarRecolhida() {
    const proxima = !recolhida
    setRecolhida(proxima)
    try {
      localStorage.setItem(CHAVE_RECOLHIDA, proxima ? '1' : '0')
    } catch {
      // Sem armazenamento disponível: a preferência vale só nesta sessão.
    }
  }

  return (
    <div
      className={
        recolhida
          ? 'grid min-h-svh grid-cols-1 md:grid-cols-[3.5rem_1fr] print:block'
          : 'grid min-h-svh grid-cols-1 md:grid-cols-[16rem_1fr] print:block'
      }
    >
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md print:hidden bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>

      <div className="sticky top-0 hidden h-svh flex-col border-r bg-sidebar md:flex print:hidden">
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3">
          {!recolhida && <Marca className="truncate" />}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={recolhida ? 'mx-auto' : undefined}
                onClick={alternarRecolhida}
                aria-label={recolhida ? 'Expandir o menu' : 'Recolher o menu'}
                aria-expanded={!recolhida}
              >
                {recolhida ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {recolhida ? 'Expandir o menu' : 'Recolher o menu'}
            </TooltipContent>
          </Tooltip>
        </div>
        <div className="scrollbar-themed min-h-0 flex-1 overflow-y-auto">
          <SidebarNav secoes={secoes} recolhida={recolhida} />
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex print:hidden h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-2 border-b bg-background px-4 pt-[env(safe-area-inset-top)]">
          <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Abrir o menu">
                <Menu aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" closeOnOutsideClick className="w-72 gap-0 p-0">
              <div className="flex h-14 items-center border-b px-4">
                <SheetTitle className="text-base font-semibold tracking-tight">
                  {APP_NOME}
                </SheetTitle>
                <SheetDescription className="sr-only">Menu principal do sistema</SheetDescription>
              </div>
              <SidebarNav
                secoes={secoes}
                recolhida={false}
                onNavegar={() => setMenuAberto(false)}
              />
            </SheetContent>
          </Sheet>

          <BuscaGlobal secoes={secoes} />

          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Menu da conta">
                  <Avatar size="sm">
                    <AvatarFallback>{iniciais(usuario.nome)}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="space-y-0.5">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {usuario.nome}
                  </span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {ROTULO_PAPEL[usuario.papel]}
                  </span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {usuario.email}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setSenhaAberta(true)}>
                  <KeyRound aria-hidden />
                  Alterar senha
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={sair}>
                  <LogOut aria-hidden />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main id="conteudo" tabIndex={-1} className="flex-1 p-4 outline-none md:p-6 print:p-0">
          <div className="mx-auto w-full max-w-6xl print:max-w-none">
            <Outlet />
          </div>
        </main>
      </div>

      <AlterarSenhaDialog open={senhaAberta} onOpenChange={setSenhaAberta} />
    </div>
  )
}
