/** Destino seguro depois do login: só caminhos internos, nunca a própria tela de login. */
export function destinoAposLogin(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) return '/'
  const { from } = state
  if (typeof from !== 'string') return '/'
  if (!from.startsWith('/') || from.startsWith('//') || from.startsWith('/login')) return '/'
  return from
}
