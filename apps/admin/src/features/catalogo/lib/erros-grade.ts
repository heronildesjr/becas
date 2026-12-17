import { ErroApi } from '@/lib/http-error'

/**
 * O servidor aponta o tamanho que não pertence à grade como `tamanhos.2.id`, mas o `id` não
 * é um campo da tela: o erro vai para a lista de tamanhos (`tamanhos`), onde aparece.
 */
export function tamanhoIdNaLista(e: unknown): unknown {
  if (!(e instanceof ErroApi)) return e
  const detalhes = e.details.map((d) =>
    /^tamanhos\.\d+\.id$/.test(d.path) ? { ...d, path: 'tamanhos' } : d,
  )
  const unicos = detalhes.filter(
    (d, i) => detalhes.findIndex((o) => o.path === d.path && o.message === d.message) === i,
  )
  return new ErroApi(e.status, e.message, e.code, unicos)
}
