import { useCallback, useEffect, useRef, useState } from 'react'
import { mensagemDeErro } from '@/lib/http-error'
import { useEnviarFoto } from '../api/arquivos.api'
import {
  chaveDaFotoDoServidor,
  haFotoComErro,
  haFotoEmAndamento,
  idsDasFotos,
  vagasParaFotos,
  type FotoNova,
} from './fotos-novas'
import { ErroDeFoto, reduzirImagem } from './reduzir-imagem'

let sequencia = 0
function novaChave(): string {
  sequencia += 1
  return `foto-${sequencia}`
}

/**
 * Fotos de um movimento: cada arquivo é reduzido no navegador (canvas, 1600 px, JPEG 0,82), enviado
 * na hora e vira um id para `fotoIds`. A miniatura é do arquivo local; a URL assinada do servidor
 * (15 minutos) nunca é guardada aqui. As URLs locais são revogadas ao remover e ao desmontar.
 */
export function useFotosNovas() {
  const enviar = useEnviarFoto()
  const [fotos, setFotos] = useState<FotoNova[]>([])
  const [errosDoServidor, setErrosDoServidor] = useState<Record<string, string>>({})
  const urls = useRef(new Set<string>())
  const atuais = useRef<readonly FotoNova[]>([])

  useEffect(() => {
    atuais.current = fotos
  }, [fotos])

  useEffect(() => {
    const doComponente = urls.current
    return () => {
      for (const url of doComponente) URL.revokeObjectURL(url)
      doComponente.clear()
    }
  }, [])

  const atualizar = useCallback((chave: string, mudanca: Partial<FotoNova>) => {
    setFotos((lista) => lista.map((f) => (f.chave === chave ? { ...f, ...mudanca } : f)))
  }, [])

  const enviarBlob = useCallback(
    async (chave: string, blob: Blob) => {
      atualizar(chave, { estado: 'enviando', erro: undefined })
      try {
        const enviada = await enviar.mutateAsync(blob)
        atualizar(chave, { estado: 'pronta', fotoId: enviada.id })
      } catch (e) {
        atualizar(chave, {
          estado: 'erro',
          erro: mensagemDeErro(e, 'Não foi possível enviar a foto.'),
        })
      }
    },
    [atualizar, enviar],
  )

  const adicionar = useCallback(
    (arquivos: readonly File[]) => {
      // O que passar das vagas (3 por movimento) é descartado.
      for (const arquivo of arquivos.slice(0, vagasParaFotos(atuais.current))) {
        const chave = novaChave()
        setFotos((lista) => [...lista, { chave, nome: arquivo.name, estado: 'reduzindo' }])
        void (async () => {
          try {
            const blob = await reduzirImagem(arquivo)
            const previewUrl = URL.createObjectURL(blob)
            urls.current.add(previewUrl)
            atualizar(chave, { previewUrl, blob })
            await enviarBlob(chave, blob)
          } catch (e) {
            atualizar(chave, {
              estado: 'erro',
              erro: e instanceof ErroDeFoto ? e.message : 'Não foi possível ler esta imagem.',
            })
          }
        })()
      }
    },
    [atualizar, enviarBlob],
  )

  const remover = useCallback((chave: string) => {
    const foto = atuais.current.find((f) => f.chave === chave)
    if (foto?.previewUrl) {
      URL.revokeObjectURL(foto.previewUrl)
      urls.current.delete(foto.previewUrl)
    }
    setFotos((lista) => lista.filter((f) => f.chave !== chave))
    setErrosDoServidor((erros) =>
      Object.fromEntries(Object.entries(erros).filter(([k]) => k !== chave)),
    )
  }, [])

  const tentarDeNovo = useCallback(
    (chave: string) => {
      const foto = fotos.find((f) => f.chave === chave)
      if (foto?.blob) void enviarBlob(chave, foto.blob)
    },
    [fotos, enviarBlob],
  )

  /** Aplica os erros `fotoIds.N` do servidor às fotos da tela. */
  const marcarErrosDoServidor = useCallback(
    (erros: readonly { indice: number; mensagem: string }[]) => {
      const marcados: Record<string, string> = {}
      for (const { indice, mensagem } of erros) {
        const chave = chaveDaFotoDoServidor(fotos, indice)
        if (chave !== undefined) marcados[chave] = mensagem
      }
      setErrosDoServidor(marcados)
    },
    [fotos],
  )

  return {
    fotos,
    errosDoServidor,
    ids: idsDasFotos(fotos),
    emAndamento: haFotoEmAndamento(fotos),
    comErro: haFotoComErro(fotos),
    adicionar,
    remover,
    tentarDeNovo,
    marcarErrosDoServidor,
  }
}
