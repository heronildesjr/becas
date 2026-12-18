# Crítica F3: alertas

Ver nota, método e destino em F3-resumo.md. Commit avaliado 1fbca18.

Conferido e sem achado: descrição da página com a regra (aptas no acervo, condição mínima do tipo, manutenção fora); colunas mínimo, aptas no acervo, aptas agora e falta; situação em selo com texto ("Abaixo do mínimo", "Zerado" no destrutivo); "Definir mínimo" em diálogo com o número de hoje ("Hoje há 4 peças aptas no acervo") e "Vazio: sem alerta"; vazio com link para definir mínimos nas variantes; contagem ao lado de "Alertas" no menu em texto; filtro por tipo; card no 390.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F3-ALERTAS-01 | P2 | 2, 6 | `alertas-page.tsx:21-35`, `:93-117`; `alertas-1440-claro` | Toda linha oferece "Ver as unidades" e "Ver os saldos", qualquer que seja o rastreio do tipo. Para a faixa (por quantidade), "unidades" abre uma lista vazia; para a beca (por etiqueta), "saldos" também. O link dos saldos filtra só pelo nome do modelo, não pela variante | Uma ação só, conforme o rastreio do tipo: unidades filtradas para peça com etiqueta, saldo da variante (`/almoxarifado/saldos/:varianteId`) para peça por quantidade | Corrigido em 52df06d |
| F3-ALERTAS-02 | P3 | 6 | `alertas-page.tsx:93-117`; `alertas-1440-claro`, `alertas-390-claro` | A ação principal da tela, "Definir mínimo", está atrás de um ícone de alvo (`Target`), e as outras duas usam `Boxes` e `Layers`, que não se explicam. No celular não há tooltip | "Definir mínimo" como botão com texto na linha (ou o número do mínimo clicável); os links por ícone ficam para ver unidades ou saldo | Corrigido em 52df06d |
| F3-ALERTAS-03 | P3 | 4 | `alertas-page.tsx:93-117` | A ordem das ações foge do padrão do `RowActions` (Visualizar, Editar, ...): a edição ("Definir mínimo") vem por último, depois de uma ação `extra` | Visualizar, Definir mínimo, e os links extras no fim | Corrigido em 52df06d |
| F3-ALERTAS-04 | P3 | 4 | `alertas-1440-claro`; `inventario-divergencias-1440-claro` | "Falta" quer dizer duas coisas no mesmo grupo do menu: aqui é "quantas peças faltam para o mínimo"; no inventário é "peça que o sistema tinha e a contagem não achou" | Nos alertas, "Para o mínimo" ou "Faltam para o mínimo" | Corrigido em 52df06d |
| F3-ALERTAS-05 | P3 | 7 | `alertas-page.tsx:49-91` | A lista não ordena pela falta, que é o que define a urgência | Ordem padrão pela falta (maior primeiro), com ordenação nas colunas numéricas | EVOLUCOES (ordenar pela falta pede ordenação na API da lista) |
| F3-B-04 | P2 | WCAG 2.4.3 | `definir-minimo-dialog.tsx`, `alertas-page.tsx` | Depois de salvar o mínimo, a linha sai da lista e o foco cai no BODY | Foco vai ao título da página quando o gatilho sumiu | Corrigido em 6dc47d7, 52df06d |
