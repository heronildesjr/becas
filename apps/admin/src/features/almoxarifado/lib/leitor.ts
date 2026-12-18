import {
  codigoGeradoValido,
  codigoSchema,
  ehFormatoReservado,
  normalizarCodigo,
} from '@becas/shared'

/** Leitores que mandam CR e LF em sequência: o segundo Enter em menos que isto não conta. */
export const INTERVALO_ENTER_MS = 150

/** A câmera lê o mesmo código várias vezes por segundo: a repetição dentro desta janela é ignorada. */
export const JANELA_REPETICAO_CAMERA_MS = 2000

export interface EstadoDoCampo {
  /** Instante (ms) do último Enter que entregou ou ignorou um código; `null` antes do primeiro. */
  ultimoEnterEm: number | null
}

export const CAMPO_NOVO: EstadoDoCampo = { ultimoEnterEm: null }

export interface ResultadoDoEnter {
  /** Código normalizado para entregar, ou `null` quando o Enter não vale. */
  codigo: string | null
  estado: EstadoDoCampo
}

/**
 * Máquina do campo de leitura: ao Enter, normaliza o texto, ignora vazio e ignora o segundo Enter de
 * um leitor que manda CR e LF. O relógio entra por parâmetro para o teste não depender do tempo real.
 */
export function aoApertarEnter(
  texto: string,
  estado: EstadoDoCampo,
  agora: number,
): ResultadoDoEnter {
  const proximo: EstadoDoCampo = { ultimoEnterEm: agora }
  if (estado.ultimoEnterEm !== null && agora - estado.ultimoEnterEm < INTERVALO_ENTER_MS) {
    return { codigo: null, estado: proximo }
  }
  const codigo = normalizarCodigo(texto)
  if (codigo === '') return { codigo: null, estado }
  return { codigo, estado: proximo }
}

export type CodigoLido =
  { ok: true; codigo: string } | { ok: false; codigo: string; motivo: string }

/**
 * Confere o código antes de ir à API: formato aceito e, nos códigos gerados pelo sistema, o dígito
 * verificador (uma leitura torta nunca chega ao servidor). Código legado passa direto.
 */
export function conferirCodigoLido(texto: string): CodigoLido {
  const codigo = normalizarCodigo(texto)
  if (!codigoSchema.safeParse(codigo).success) {
    return {
      ok: false,
      codigo,
      motivo: 'Código inválido: use de 3 a 20 letras, números ou hífen.',
    }
  }
  if (ehFormatoReservado(codigo) && !codigoGeradoValido(codigo)) {
    return {
      ok: false,
      codigo,
      motivo: `${codigo}: o dígito verificador não confere. Leia a etiqueta de novo.`,
    }
  }
  return { ok: true, codigo }
}

export interface UltimaLeituraDaCamera {
  codigo: string
  em: number
}

/** A leitura da câmera é repetida (mesmo código dentro da janela)? */
export function ehRepeticaoDaCamera(
  ultima: UltimaLeituraDaCamera | null,
  codigo: string,
  agora: number,
): boolean {
  return (
    ultima !== null && ultima.codigo === codigo && agora - ultima.em < JANELA_REPETICAO_CAMERA_MS
  )
}
