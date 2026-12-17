# Crítica F1: modelos

Ver nota, método e destino em `F1-resumo.md`. Commit avaliado `5c54114`.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F1-MODELOS-01 | P3 | 4 | `modelos-page.tsx:116-118`; `modelos-1440-claro` | A ação "Ver variantes" usa o ícone de olho, que no `RowActions` significa "Visualizar" o próprio registro, mas leva para outra lista; repete o link da contagem de variantes | Ícone do destino (`SwatchBook`) com tooltip "Ver variantes", ou retirar a ação e tornar visível o link da contagem (F1-TIPOS-01) | Corrigido em 7a25d10 |
| F1-MODELOS-02 | P3 | 5 | `modelos-page.tsx:206`; `tipos-page.tsx:195`; `desativar-1440-claro` | O diálogo de desativar avisa em termos gerais que "modelos usados em kits ativos não podem ser desativados", sem dizer se este está em algum kit nem quantas variantes deixam de aparecer; o usuário só descobre pelo toast de erro | Descrição com os números do registro ("As 6 variantes deste modelo deixam de aparecer"); se estiver em kit ativo, citar os kits e desabilitar "Desativar" | EVOLUCOES |
