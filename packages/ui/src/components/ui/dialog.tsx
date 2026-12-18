import * as React from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'

import { cn } from '../../lib/utils'
import { Button } from './button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog'
import { DescarteContext, useDescarteProtegido } from '../../hooks/use-descarte-protegido'
import { GuardaFoco, useDevolverFoco } from '../../hooks/use-devolver-foco'
import { XIcon } from 'lucide-react'

/**
 * Root com proteção contra descarte: se o formulário de dentro avisou que foi
 * alterado (useDescarteProtegido), fechar pede confirmação antes.
 */
function Dialog({ onOpenChange, ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const alteradoRef = React.useRef(false)
  const [perguntando, setPerguntando] = React.useState(false)

  const pedirFechamento = React.useCallback(
    (aberto: boolean) => {
      if (!aberto && alteradoRef.current) {
        setPerguntando(true)
        return
      }
      onOpenChange?.(aberto)
    },
    [onOpenChange],
  )

  const contexto = React.useMemo(
    () => ({
      setAlterado: (alterado: boolean) => {
        alteradoRef.current = alterado
      },
      fechar: () => pedirFechamento(false),
    }),
    [pedirFechamento],
  )

  return (
    <DescarteContext.Provider value={contexto}>
      <DialogPrimitive.Root data-slot="dialog" onOpenChange={pedirFechamento} {...props} />
      <AlertDialog open={perguntando} onOpenChange={setPerguntando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
            <AlertDialogDescription>
              O que você preencheu neste formulário ainda não foi salvo e será perdido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                alteradoRef.current = false
                onOpenChange?.(false)
              }}
            >
              Descartar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DescarteContext.Provider>
  )
}

/**
 * Para formulários cujo useForm fica fora do Dialog: coloque dentro do
 * DialogContent com `alterado={formState.isDirty}` e use DialogClose no Cancelar.
 */
function DialogProtegerDescarte({ alterado }: { alterado: boolean }) {
  useDescarteProtegido(alterado)
  return null
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 isolate z-50 bg-scrim duration-100 data-open:animate-overlay-in data-closed:animate-overlay-out',
        className,
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  closeOnOutsideClick = false,
  onInteractOutside,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  /** Padrão do projeto: modal só fecha pelo X, Cancelar, Fechar ou Esc. */
  closeOnOutsideClick?: boolean
}) {
  const { anteriorRef, aoFechar } = useDevolverFoco(onCloseAutoFocus)
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          'fixed top-1/2 left-1/2 z-50 grid max-h-[90svh] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg bg-popover p-4 text-sm text-popover-foreground ring-1 ring-border shadow-overlay duration-100 outline-none sm:max-w-sm data-open:animate-pop-in data-closed:animate-pop-out',
          className,
        )}
        onCloseAutoFocus={aoFechar}
        onInteractOutside={(e) => {
          onInteractOutside?.(e)
          if (!closeOnOutsideClick) e.preventDefault()
        }}
        {...props}
      >
        <GuardaFoco anteriorRef={anteriorRef} />
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button variant="ghost" className="absolute top-2 right-2" size="icon-sm">
              <XIcon />
              <span className="sr-only">Fechar</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="dialog-header" className={cn('flex flex-col gap-2', className)} {...props} />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'sticky -bottom-4 -mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-lg border-t bg-muted p-4 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Fechar</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('font-heading text-base leading-none font-medium', className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        'text-sm text-pretty text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
        className,
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogProtegerDescarte,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
