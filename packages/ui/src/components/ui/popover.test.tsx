import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

describe('Popover', () => {
  it('o gatilho anuncia o balão e começa fechado', () => {
    const html = renderToStaticMarkup(
      <Popover>
        <PopoverTrigger>Mais filtros</PopoverTrigger>
        <PopoverContent>Conteúdo</PopoverContent>
      </Popover>,
    )
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('data-state="closed"')
    expect(html).toContain('Mais filtros')
    expect(html).not.toContain('Conteúdo')
  })

  it('o gatilho aberto aponta para o conteúdo', () => {
    const html = renderToStaticMarkup(
      <Popover open>
        <PopoverTrigger>Mais filtros</PopoverTrigger>
        <PopoverContent>Conteúdo</PopoverContent>
      </Popover>,
    )
    expect(html).toContain('aria-expanded="true"')
    expect(html).toContain('data-state="open"')
  })
})
