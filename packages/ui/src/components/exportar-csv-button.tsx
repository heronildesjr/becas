import { hojeNoFuso } from '@becas/shared'
import { Download, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from './ui/button'

/**
 * "Painel: condição" e "2026-12-18" viram "painel-condicao-2026-12-18.csv": sem acento, em
 * minúsculas, com hífen no lugar de espaço e pontuação. Base vazia vira "exportacao".
 */
export function nomeComData(base: string, hoje: string): string {
  const limpo = base
    .replace(/\.csv$/i, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${limpo === '' ? 'exportacao' : limpo}-${hoje}.csv`
}

/** Baixa um arquivo no navegador, por um link temporário. */
export function baixarBlob(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export interface ExportarCsvButtonProps {
  /** Base do nome do arquivo; a data de hoje e a extensão entram sozinhas (`nomeComData`). */
  nomeArquivo: string
  /**
   * Texto do CSV (já com BOM, de `gerarCsv` do shared) ou o arquivo vindo do servidor. Pode
   * falhar: o erro vira toast.
   */
  gerar: () => string | Promise<Blob>
  rotulo?: string
  /**
   * O que este botão exporta ("Distribuição por condição"): vira o nome acessível, para vários
   * botões na mesma tela não terem o mesmo nome (WCAG 2.4.6).
   */
  alvo?: string
  disabled?: boolean
  className?: string
}

/** Exporta o que a tela mostra em CSV para o Excel. */
export function ExportarCsvButton({
  nomeArquivo,
  gerar,
  rotulo = 'Exportar CSV',
  alvo,
  disabled = false,
  className,
}: ExportarCsvButtonProps) {
  const [gerando, setGerando] = useState(false)

  async function exportar() {
    setGerando(true)
    try {
      const resultado = await gerar()
      const blob =
        typeof resultado === 'string'
          ? new Blob([resultado], { type: 'text/csv;charset=utf-8' })
          : resultado
      const nome = nomeComData(nomeArquivo, hojeNoFuso())
      baixarBlob(blob, nome)
      // no celular o arquivo some na pasta de downloads: a tela confirma
      toast.success(`CSV baixado: ${nome}`)
    } catch (erro) {
      toast.error('Não foi possível exportar o CSV.', {
        description: erro instanceof Error && erro.message !== '' ? erro.message : undefined,
      })
    } finally {
      setGerando(false)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => void exportar()}
      disabled={disabled || gerando}
      aria-busy={gerando || undefined}
      aria-label={alvo && !gerando ? `${rotulo} de ${alvo}` : undefined}
      className={className}
    >
      {gerando ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
      {gerando ? 'Gerando CSV…' : rotulo}
    </Button>
  )
}
