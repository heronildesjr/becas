import {
  SEM_DESLOCAMENTO,
  ehModeloDeFolha,
  limitarDeslocamento,
  type Deslocamento,
  type ModeloDeFolha,
} from './etiquetas-layout'

export const CHAVE_PREFERENCIAS_DE_ETIQUETAS = 'becas.etiquetas.preferencias'

/** O que a tela guarda no navegador: o modelo, o código de barras e a calibração de cada modelo. */
export interface PreferenciasDeEtiquetas {
  modelo: ModeloDeFolha
  barras: boolean
  calibracao: Partial<Record<ModeloDeFolha, Deslocamento>>
}

export const PREFERENCIAS_PADRAO: PreferenciasDeEtiquetas = {
  modelo: 'A4_21',
  barras: true,
  calibracao: {},
}

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Lê o texto guardado; qualquer coisa fora do formato volta ao padrão, campo por campo. */
export function interpretarPreferencias(texto: string | null): PreferenciasDeEtiquetas {
  if (texto === null) return PREFERENCIAS_PADRAO
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return PREFERENCIAS_PADRAO
  }
  if (!ehObjeto(bruto)) return PREFERENCIAS_PADRAO
  const calibracao: PreferenciasDeEtiquetas['calibracao'] = {}
  if (ehObjeto(bruto.calibracao)) {
    for (const [chave, valor] of Object.entries(bruto.calibracao)) {
      if (!ehModeloDeFolha(chave) || !ehObjeto(valor)) continue
      const { xMm, yMm } = valor
      if (typeof xMm !== 'number' || typeof yMm !== 'number') continue
      calibracao[chave] = { xMm: limitarDeslocamento(xMm), yMm: limitarDeslocamento(yMm) }
    }
  }
  return {
    modelo: ehModeloDeFolha(bruto.modelo) ? bruto.modelo : PREFERENCIAS_PADRAO.modelo,
    barras: typeof bruto.barras === 'boolean' ? bruto.barras : PREFERENCIAS_PADRAO.barras,
    calibracao,
  }
}

export function deslocamentoDoModelo(
  preferencias: PreferenciasDeEtiquetas,
  modelo: ModeloDeFolha,
): Deslocamento {
  return preferencias.calibracao[modelo] ?? SEM_DESLOCAMENTO
}

/** Troca a calibração de um modelo sem mexer nos outros; zero nos dois eixos some do registro. */
export function comDeslocamento(
  preferencias: PreferenciasDeEtiquetas,
  modelo: ModeloDeFolha,
  deslocamento: Deslocamento,
): PreferenciasDeEtiquetas {
  const calibracao = { ...preferencias.calibracao }
  const x = limitarDeslocamento(deslocamento.xMm)
  const y = limitarDeslocamento(deslocamento.yMm)
  if (x === 0 && y === 0) delete calibracao[modelo]
  else calibracao[modelo] = { xMm: x, yMm: y }
  return { ...preferencias, calibracao }
}
