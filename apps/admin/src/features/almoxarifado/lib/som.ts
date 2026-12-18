const CHAVE_SILENCIO = 'becas.leitura.silenciada'

export function somSilenciado(): boolean {
  try {
    return localStorage.getItem(CHAVE_SILENCIO) === '1'
  } catch {
    return false
  }
}

export function guardarSilencio(silenciado: boolean): void {
  try {
    localStorage.setItem(CHAVE_SILENCIO, silenciado ? '1' : '0')
  } catch {
    // Sem armazenamento: a escolha vale só até recarregar.
  }
}

let contexto: AudioContext | null = null

/** Bipe curto: agudo na leitura que entrou, grave e duplo na que foi recusada. */
export function tocarBipe(tipo: 'ok' | 'erro'): void {
  if (somSilenciado()) return
  try {
    contexto ??= new AudioContext()
    const ctx = contexto
    const tons =
      tipo === 'ok'
        ? [{ freq: 1200, ms: 90 }]
        : [
            { freq: 300, ms: 140 },
            { freq: 220, ms: 180 },
          ]
    let inicio = ctx.currentTime
    for (const { freq, ms } of tons) {
      const osc = ctx.createOscillator()
      const ganho = ctx.createGain()
      osc.frequency.value = freq
      ganho.gain.value = 0.08
      osc.connect(ganho).connect(ctx.destination)
      osc.start(inicio)
      osc.stop(inicio + ms / 1000)
      inicio += ms / 1000 + 0.04
    }
  } catch {
    // Sem áudio disponível: a região viva e a lista seguem avisando.
  }
}
