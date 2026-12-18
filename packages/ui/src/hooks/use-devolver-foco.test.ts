import { describe, expect, it, vi } from 'vitest'
import { alvoParaGuardar, devolverFocoAoFechar, type ElementoGuardavel } from './use-devolver-foco'

function evento(): Event {
  return new Event('focus-scope.autoFocusOnUnmount', { cancelable: true })
}

describe('devolverFocoAoFechar', () => {
  it('foca o elemento guardado e impede o padrão do Radix', () => {
    const focus = vi.fn()
    const e = evento()
    devolverFocoAoFechar(e, { isConnected: true, focus })
    expect(focus).toHaveBeenCalledOnce()
    expect(e.defaultPrevented).toBe(true)
  })

  it('não foca elemento que saiu do DOM e deixa o padrão do Radix', () => {
    const focus = vi.fn()
    const e = evento()
    devolverFocoAoFechar(e, { isConnected: false, focus })
    expect(focus).not.toHaveBeenCalled()
    expect(e.defaultPrevented).toBe(false)
  })

  it('sem elemento guardado, deixa o padrão do Radix', () => {
    const e = evento()
    devolverFocoAoFechar(e, null)
    expect(e.defaultPrevented).toBe(false)
  })

  it('respeita o consumidor que cancelou o evento', () => {
    const focus = vi.fn()
    const e = evento()
    devolverFocoAoFechar(e, { isConnected: true, focus }, (ev) => ev.preventDefault())
    expect(focus).not.toHaveBeenCalled()
  })

  it('chama o consumidor antes de decidir', () => {
    const consumidor = vi.fn()
    devolverFocoAoFechar(evento(), { isConnected: true, focus: vi.fn() }, consumidor)
    expect(consumidor).toHaveBeenCalledOnce()
  })
})

describe('alvoParaGuardar', () => {
  function elemento(menuLabelledBy: string | null | undefined): ElementoGuardavel {
    return {
      isConnected: true,
      focus: vi.fn(),
      closest: () => (menuLabelledBy === undefined ? null : { getAttribute: () => menuLabelledBy }),
    }
  }

  it('item de menu: guarda o gatilho do menu, que continua no DOM depois do diálogo', () => {
    const gatilho = elemento(undefined)
    const item = elemento('gatilho-1')
    expect(alvoParaGuardar(item, (id) => (id === 'gatilho-1' ? gatilho : null))).toBe(gatilho)
  })

  it('fora de menu guarda o próprio elemento', () => {
    const botao = elemento(undefined)
    expect(alvoParaGuardar(botao, () => null)).toBe(botao)
  })

  it('menu sem gatilho achado guarda o próprio elemento', () => {
    const item = elemento('some')
    expect(alvoParaGuardar(item, () => null)).toBe(item)
    expect(alvoParaGuardar(elemento(null), () => null)).toBeDefined()
  })
})
