import { LoaderCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { toast } from 'sonner'
import { ROTULO_CONDICAO, type Contagem } from '@becas/shared'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErroCarga,
  Label,
  Skeleton,
} from '@becas/ui'
import { pluralizar } from '@/features/almoxarifado'
import { mensagemDeErro } from '@/lib/http-error'
import { useEncerrarContagem, useItensContagem } from '../api/contagens.api'
import { tituloDaContagem } from '../lib/contagens'
import { linhasDeQuantidade, naoContadas } from '../lib/quantidades-form'

const MAX_NA_LISTA = 100

interface Props {
  contagem: Contagem
  aberto: boolean
  onOpenChange: (aberto: boolean) => void
  /** Depois de encerrar (para levar à aba de divergências). */
  aoEncerrar?: () => void
}

function Conteudo({
  contagem,
  onFechar,
  aoEncerrar,
}: {
  contagem: Contagem
  onFechar: () => void
  aoEncerrar?: () => void
}) {
  const encerrar = useEncerrarContagem(contagem.id)
  const itens = useItensContagem(contagem.id, { rastreio: 'QUANTIDADE', pageSize: MAX_NA_LISTA })
  const [zero, setZero] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const idZero = useId()
  const idPorque = useId()

  const linhas = itens.data ? linhasDeQuantidade(itens.data.data) : []
  const faltando = naoContadas(linhas)
  // a lista vem paginada: grupos além da primeira página também podem faltar
  const maisPaginas = (itens.data?.meta.totalPages ?? 1) > 1
  const precisaDoZero = faltando.length > 0 || maisPaginas
  const motivo = precisaDoZero && !zero ? 'Marque a opção acima para encerrar.' : null

  async function confirmar() {
    setErro(null)
    try {
      await encerrar.mutateAsync(zero)
      toast.success(`${tituloDaContagem(contagem.numero)} encerrada. Confira as divergências.`)
      onFechar()
      aoEncerrar?.()
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível encerrar a contagem.'))
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-pretty">
        Peças com etiqueta que não foram lidas contam como falta. Nada muda no estoque agora: a
        contagem vai para revisão e só ajusta o estoque quando o administrador aprovar.
      </p>
      {itens.isLoading ? (
        <div role="status" aria-label="Carregando os grupos" className="space-y-2">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </div>
      ) : itens.isError ? (
        <ErroCarga
          mensagem="Não foi possível conferir os grupos não contados."
          onTentar={() => void itens.refetch()}
        />
      ) : faltando.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">
            {pluralizar(
              faltando.length,
              'grupo de peças por quantidade sem contagem',
              'grupos de peças por quantidade sem contagem',
            )}
            {maisPaginas ? ' (nesta primeira página)' : ''}:
          </p>
          <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2 text-sm">
            {faltando.map((linha) => (
              <li key={linha.itemId} className="break-words">
                {linha.rotulo}, {ROTULO_CONDICAO[linha.condicao].toLowerCase()},{' '}
                <span className="text-muted-foreground">{linha.localCaminho}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Todos os grupos de peças por quantidade foram contados.
        </p>
      )}
      {precisaDoZero && (
        <div className="flex items-start gap-3 rounded-lg border p-3">
          <Checkbox
            id={idZero}
            checked={zero}
            onCheckedChange={(v) => setZero(v === true)}
            className="mt-0.5"
          />
          <Label htmlFor={idZero} className="leading-snug font-normal">
            Considerar zero os grupos não contados (o sistema registra falta de tudo o que tinha
            neles)
          </Label>
        </div>
      )}
      {erro && (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
      {motivo && (
        <p id={idPorque} className="text-xs text-muted-foreground">
          {motivo}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar}>
          Continuar contando
        </Button>
        <Button
          type="button"
          disabled={itens.isLoading || motivo !== null || encerrar.isPending}
          aria-describedby={motivo ? idPorque : undefined}
          onClick={() => void confirmar()}
        >
          {encerrar.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
          Encerrar contagem
        </Button>
      </DialogFooter>
    </div>
  )
}

/** Encerrar: lista os grupos não contados e pede a escolha explícita de considerá-los zero. */
export function EncerrarContagemDialog({ contagem, aberto, onOpenChange, aoEncerrar }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Encerrar a {tituloDaContagem(contagem.numero).toLowerCase()}?</DialogTitle>
          <DialogDescription>
            Depois de encerrar, as leituras param e as divergências aparecem.
          </DialogDescription>
        </DialogHeader>
        {aberto && (
          <Conteudo
            contagem={contagem}
            onFechar={() => onOpenChange(false)}
            aoEncerrar={aoEncerrar}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
