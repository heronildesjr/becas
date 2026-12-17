import { describe, expect, it, vi } from 'vitest'
import { devolverFocoAoFechar } from './use-devolver-foco'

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
