import {
  LogOut,
  MapPin,
  Moon,
  PackageCheck,
  Search,
  Shapes,
  Shirt,
  SwatchBook,
  Sun,
  Tag,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { Fragment, useEffect, useState, type KeyboardEvent as TeclaReact } from 'react'
import { useNavigate } from 'react-router'
import { chaveTexto } from '@becas/shared'
import {
  Button,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  useDebouncedValue,
} from '@becas/ui'
import { useSair } from '@/features/auth'
import { useBuscaCatalogo } from '@/features/catalogo/api/consultas.api'
import { useBuscaAlmoxarifado } from '@/features/almoxarifado/api/busca.api'
import { buscarUnidadePorCodigo } from '@/features/almoxarifado/api/unidade-por-codigo'
import { codigoDoEnter } from '@/features/almoxarifado/lib/busca-codigo'
import { ErroApi } from '@/lib/http-error'
import type { SecaoNav } from '@/layouts/nav'

const MINIMO_BUSCA = 2

/** A busca só devolve o rótulo "Modelo · Tamanho · Cor": a cor é o último trecho. */
function corDoRotulo(rotulo: string): string {
  const partes = rotulo.split(' · ')
  return partes[partes.length - 1] ?? ''
}

/**
 * Busca global (Ctrl+K ou Cmd+K): páginas do menu e ações, filtradas aqui, e itens
 * do catálogo (tipos, modelos, variantes e kits) e do almoxarifado (unidades e locais),
 * buscados no servidor. Um código de etiqueta colado ou lido, seguido de Enter, abre a ficha.
 */
export function BuscaGlobal({ secoes }: { secoes: readonly SecaoNav[] }) {
  const [aberta, setAberta] = useState(false)
  const [texto, setTexto] = useState('')
  const navegar = useNavigate()
  const sair = useSair()
  const { resolvedTheme, setTheme } = useTheme()
  const escuro = resolvedTheme === 'dark'

  const termo = texto.trim()
  const termoAtrasado = useDebouncedValue(termo)
  const busca = useBuscaCatalogo(termoAtrasado)
  const buscaAlmox = useBuscaAlmoxarifado(termoAtrasado)
  const [avisoCodigo, setAvisoCodigo] = useState('')
  const buscaAtiva = termo.length >= MINIMO_BUSCA
  const buscando =
    buscaAtiva && (termoAtrasado !== termo || busca.isFetching || buscaAlmox.isFetching)
  const resultado = buscaAtiva && termoAtrasado === termo ? busca.data : undefined
  const resultadoAlmox = buscaAtiva && termoAtrasado === termo ? buscaAlmox.data : undefined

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

  function mudarAberta(valor: boolean) {
    setAberta(valor)
    if (!valor) {
      setTexto('')
      setAvisoCodigo('')
    }
  }

  function executar(acao: () => void) {
    mudarAberta(false)
    acao()
  }

  function ir(caminho: string) {
    executar(() => void navegar(caminho))
  }

  function aoTeclar(e: TeclaReact<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    // Nunca rouba a seleção do cmdk: com resultado na lista, só um código completo vira leitura.
    const codigo = codigoDoEnter(texto, {
      temResultados: total > 0,
      codigosAchados: unidades.map((u) => u.codigo),
    })
    if (codigo === null) return
    e.preventDefault()
    void buscarUnidadePorCodigo(codigo).then(
      (unidade) => ir(`/almoxarifado/unidades/${unidade.id}`),
      (erro: unknown) =>
        setAvisoCodigo(
          erro instanceof ErroApi && erro.status === 404
            ? `Nenhuma peça com o código ${codigo}.`
            : 'Não foi possível buscar o código. Tente de novo.',
        ),
    )
  }

  const chave = chaveTexto(texto)
  const paginas = secoes
    .flatMap((secao) => secao.itens)
    .filter((item) => chave === '' || chaveTexto(item.label).includes(chave))
  const acoes = [
    {
      id: 'tema',
      rotulo: 'Alternar tema claro ou escuro',
      icone: escuro ? Sun : Moon,
      rodar: () => setTheme(escuro ? 'light' : 'dark'),
    },
    { id: 'sair', rotulo: 'Sair', icone: LogOut, rodar: sair },
  ].filter((acao) => chave === '' || chaveTexto(acao.rotulo).includes(chave))

  const tipos = resultado?.tipos ?? []
  const modelos = resultado?.modelos ?? []
  const variantes = resultado?.variantes ?? []
  const kits = resultado?.kits ?? []
  const unidades = resultadoAlmox?.unidades ?? []
  const locaisAchados = resultadoAlmox?.locais ?? []
  const nada =
    paginas.length +
      acoes.length +
      tipos.length +
      modelos.length +
      variantes.length +
      kits.length +
      unidades.length +
      locaisAchados.length ===
      0 && !buscando
  const total =
    paginas.length +
    acoes.length +
    tipos.length +
    modelos.length +
    variantes.length +
    kits.length +
    unidades.length +
    locaisAchados.length
  let anuncio = ''
  if (avisoCodigo !== '') anuncio = avisoCodigo
  else if (buscando) anuncio = 'Buscando…'
  else if (nada) anuncio = 'Nada encontrado.'
  else if (texto !== '') anuncio = `${total} ${total === 1 ? 'resultado' : 'resultados'}.`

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
        onOpenChange={mudarAberta}
        title="Busca"
        description="Digite para buscar páginas, peças, modelos, variantes e kits"
        shouldFilter={false}
      >
        <CommandInput
          placeholder="Buscar páginas, peças e kits"
          value={texto}
          onValueChange={(valor) => {
            setTexto(valor)
            setAvisoCodigo('')
          }}
          onKeyDown={aoTeclar}
        />
        <CommandList>
          {avisoCodigo !== '' && (
            <p className="px-4 py-3 text-sm text-destructive">{avisoCodigo}</p>
          )}
          {nada && avisoCodigo === '' && <CommandEmpty>Nada encontrado.</CommandEmpty>}
          {paginas.length > 0 && (
            <CommandGroup heading="Ir para">
              {paginas.map((item) => (
                <CommandItem key={item.to} value={`pagina-${item.to}`} onSelect={() => ir(item.to)}>
                  <item.icon aria-hidden />
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {buscando && <p className="px-4 py-3 text-sm text-muted-foreground">Buscando…</p>}
          {tipos.length > 0 && (
            <CommandGroup heading="Tipos de peça">
              {tipos.map((tipo) => (
                <CommandItem
                  key={tipo.id}
                  value={`tipo-${tipo.id}`}
                  onSelect={() => ir(`/catalogo/tipos?q=${encodeURIComponent(tipo.nome)}`)}
                >
                  <Shapes aria-hidden />
                  {tipo.nome}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {modelos.length > 0 && (
            <CommandGroup heading="Modelos">
              {modelos.map((modelo) => (
                <Fragment key={modelo.id}>
                  <CommandItem
                    value={`modelo-${modelo.id}`}
                    onSelect={() => ir(`/catalogo/modelos?q=${encodeURIComponent(modelo.nome)}`)}
                  >
                    <Shirt aria-hidden />
                    {modelo.nome}
                    <span className="ml-auto text-xs text-muted-foreground">{modelo.tipo}</span>
                  </CommandItem>
                  <CommandItem
                    value={`modelo-variantes-${modelo.id}`}
                    onSelect={() => ir(`/catalogo/variantes?modeloId=${modelo.id}`)}
                    className="pl-9 text-muted-foreground"
                  >
                    Ver variantes de {modelo.nome}
                  </CommandItem>
                </Fragment>
              ))}
            </CommandGroup>
          )}
          {variantes.length > 0 && (
            <CommandGroup heading="Variantes">
              {variantes.map((variante) => (
                <CommandItem
                  key={variante.id}
                  value={`variante-${variante.id}`}
                  onSelect={() =>
                    ir(
                      `/catalogo/variantes?modeloId=${variante.modeloId}&q=${encodeURIComponent(corDoRotulo(variante.rotulo))}`,
                    )
                  }
                >
                  <SwatchBook aria-hidden />
                  {variante.rotulo}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {kits.length > 0 && (
            <CommandGroup heading="Kits">
              {kits.map((kit) => (
                <CommandItem
                  key={kit.id}
                  value={`kit-${kit.id}`}
                  onSelect={() => ir(`/catalogo/kits/${kit.id}`)}
                >
                  <PackageCheck aria-hidden />
                  {kit.nome}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {unidades.length > 0 && (
            <CommandGroup heading="Unidades">
              {unidades.map((unidade) => (
                <CommandItem
                  key={unidade.id}
                  value={`unidade-${unidade.id}`}
                  onSelect={() => ir(`/almoxarifado/unidades/${unidade.id}`)}
                >
                  <Tag aria-hidden />
                  {unidade.codigo}
                  <span className="ml-auto text-xs text-muted-foreground">{unidade.rotulo}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {locaisAchados.length > 0 && (
            <CommandGroup heading="Locais">
              {locaisAchados.map((local) => (
                <CommandItem
                  key={local.id}
                  value={`local-${local.id}`}
                  onSelect={() => ir(`/almoxarifado/unidades?localId=${local.id}`)}
                >
                  <MapPin aria-hidden />
                  {local.caminho}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {acoes.length > 0 && (
            <CommandGroup heading="Ações">
              {acoes.map((acao) => (
                <CommandItem
                  key={acao.id}
                  value={`acao-${acao.id}`}
                  onSelect={() => executar(acao.rodar)}
                >
                  <acao.icone aria-hidden />
                  {acao.rotulo}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
        <p role="status" className="sr-only">
          {anuncio}
        </p>
      </CommandDialog>
    </>
  )
}
