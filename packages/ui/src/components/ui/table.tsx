import { useEffect, useRef, useState, type ComponentProps } from 'react'

import { cn } from '../../lib/utils'

interface TableProps extends ComponentProps<'table'> {
  /**
   * Nome da região quando a tabela rola na horizontal (celular): o contêiner vira região focável
   * para quem usa teclado conseguir rolar (WCAG 2.1.1). Sem rolagem, nada muda.
   */
  rotulo?: string
}

function Table({ className, rotulo, ...props }: TableProps) {
  const conteinerRef = useRef<HTMLDivElement>(null)
  const [rolavel, setRolavel] = useState(false)

  useEffect(() => {
    const el = conteinerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const medir = () => setRolavel(el.scrollWidth > el.clientWidth + 1)
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    const tabela = el.firstElementChild
    if (tabela) observador.observe(tabela)
    return () => observador.disconnect()
  }, [])

  return (
    <div
      ref={conteinerRef}
      data-slot="table-container"
      className="relative w-full overflow-x-auto rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      {...(rolavel
        ? { tabIndex: 0, role: 'region', 'aria-label': rotulo ?? 'Tabela com rolagem horizontal' }
        : {})}
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return <thead data-slot="table-header" className={cn('[&_tr]:border-b', className)} {...props} />
}

function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn('border-t bg-muted/50 font-medium [&>tr]:last:border-b-0', className)}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b transition-colors hover:bg-muted/60 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted',
        className,
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-9 px-2 text-left align-middle text-xs font-medium whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pr-0',
        className,
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn('p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0', className)}
      {...props}
    />
  )
}

function TableCaption({ className, ...props }: ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-4 text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
