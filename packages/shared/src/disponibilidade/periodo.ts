/**
 * Período de bloqueio de uma reserva (CONTEXT RN-02, D-005, D-127). Datas como "AAAA-MM-DD", dias
 * inclusivos nas duas pontas. Conta em UTC só para somar dias: a data não tem hora nem fuso.
 */

const DIA_MS = 86_400_000

function paraUtc(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number)
  return Date.UTC(ano ?? 0, (mes ?? 1) - 1, dia ?? 1)
}

function deUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** `data` mais `dias` (negativo subtrai). */
export function somarDias(data: string, dias: number): string {
  return deUtc(paraUtc(data) + dias * DIA_MS)
}

/** Dias de `de` até `ate` (positivo quando `ate` vem depois). */
export function diferencaEmDias(de: string, ate: string): number {
  return Math.round((paraUtc(ate) - paraUtc(de)) / DIA_MS)
}

/** Cada dia de `inicio` a `fim`, inclusive. Vazio se `fim` vem antes de `inicio`. */
export function diasDoPeriodo(inicio: string, fim: string): string[] {
  const total = diferencaEmDias(inicio, fim)
  const dias: string[] = []
  for (let i = 0; i <= total; i += 1) dias.push(somarDias(inicio, i))
  return dias
}

export interface PeriodoDeBloqueio {
  /** Primeiro dia bloqueado: a retirada menos os dias de preparação. */
  inicio: string
  /** Último dia bloqueado: a devolução mais os dias de higienização. */
  fim: string
}

/** `[retirada − prepDias, devolucao + higienizacaoDias]`, dias inclusivos (RN-02). */
export function periodoDeBloqueio(
  retirada: string,
  devolucao: string,
  prepDias: number,
  higienizacaoDias: number,
): PeriodoDeBloqueio {
  if (diferencaEmDias(retirada, devolucao) < 0) {
    throw new RangeError('A devolução não pode vir antes da retirada')
  }
  if (prepDias < 0 || higienizacaoDias < 0) {
    throw new RangeError('Os dias de preparação e de higienização não podem ser negativos')
  }
  return { inicio: somarDias(retirada, -prepDias), fim: somarDias(devolucao, higienizacaoDias) }
}

/** Os dois períodos têm algum dia em comum? (Dias inclusivos.) */
export function periodosSeCruzam(a: PeriodoDeBloqueio, b: PeriodoDeBloqueio): boolean {
  return a.inicio <= b.fim && b.inicio <= a.fim
}
