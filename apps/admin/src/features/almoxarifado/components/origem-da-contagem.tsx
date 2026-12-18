import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { contagemSchema, podeNoEstoque } from '@becas/shared'
import { useAuth } from '@/features/auth'
import { http } from '@/lib/http'

/**
 * "(contagem 12)" com link, ao lado do movimento gerado pela aprovação de um inventário. O número
 * vem da contagem (o movimento só guarda o id); quem não conta inventário (atendente) vê o texto
 * sem número e sem link, para não pedir uma rota que daria 403.
 */
export function OrigemDaContagem({ contagemId }: { contagemId: string }) {
  const { usuario } = useAuth()
  const pode = usuario ? podeNoEstoque(usuario.papel, 'contar') : false
  // mesma chave da tela da contagem: o cache é compartilhado
  const contagem = useQuery({
    queryKey: ['estoque', 'contagens', 'detalhe', contagemId],
    queryFn: () => http.get(`/estoque/contagens/${contagemId}`, contagemSchema),
    enabled: pode,
  })
  if (!pode) return <span className="text-muted-foreground">(contagem de inventário)</span>
  const texto = contagem.data ? `contagem ${contagem.data.numero}` : 'contagem de inventário'
  return (
    <Link to={`/estoque/inventarios/${contagemId}`} className="underline underline-offset-4">
      ({texto})
    </Link>
  )
}
