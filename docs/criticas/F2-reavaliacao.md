# Crítica F2: reavaliação

Ver nota, método e destino em `F2-resumo.md`. Commit avaliado `49c5502`.

Conferido e sem achado: a regra explicada numa frase no cabeçalho; código com link para a ficha; limiar cruzado em texto ("Passou de 10 usos"); ordenação por usos; ação "Reavaliar" com nome acessível com o código, abrindo o diálogo com a opção de manter a condição; peça fora do almoxarifado mostra o status ao lado da condição; o menu mostra a contagem de pendentes como número, com o nome acessível "Reavaliação, 1 pendente".

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F2-REAVALIACAO-01 | P2 | 1 | `reavaliacao-page.tsx:145`; `reavaliacao-vazia-1440-claro` | Status falso: com uma busca que zera a lista, o cabeçalho diz "Nenhuma peça esperando reavaliação", enquanto o menu, na mesma tela, mostra 1 pendente. `descreverPendentes(data.meta.total)` usa o total já filtrado pela busca | O número do cabeçalho vem de `/resumo` (`reavaliacoesPendentes`, o mesmo do menu); com busca, "1 peça esperando reavaliação. Nenhuma com esta busca." | Corrigido em 8b7e08b e 377e9d8 |
| F2-REAVALIACAO-02 | P3 | 8 | `reavaliacao-page.tsx:118-131`; `reavaliacao-1440-claro` | "Reavaliar" é botão primário (preto) em todas as linhas: com uma fila de 20 peças, a coluna de botões pretos domina a tela e nenhum se destaca | `variant="outline"` nas linhas (ou só a primeira em primário) | Corrigido em 8b7e08b |
