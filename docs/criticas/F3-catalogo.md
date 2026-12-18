# Crítica F3: catálogo (variante com mínimo e kit com cor fixa)

Ver nota, método e destino em F3-resumo.md. Commit avaliado 1fbca18.

Conferido e sem achado: "Estoque mínimo" no diálogo da variante com placeholder "Sem alerta", sufixo "peças" e ajuda que diz o que o vazio faz; coluna "Mínimo" na lista de variantes com "-" para vazio; "Cor fixa" só aparece quando a regra de cor é "Fixa"; ajuda "A lista traz as cores já cadastradas nas variantes deste item"; prévia da composição separa obrigatórios e opcionais e escreve a regra de cor de cada item.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F3-CATALOGO-01 | P2 | 2 | editor de kit (`kit-page.tsx`, prévia da composição); `kit-cor-fixa-1440-claro` | Com "Cor: Fixa" e a cor fixa vazia, a prévia escreve "Cor fixa (qualquer cor)", uma contradição. No seed, Beca, Capelo e Jabô estão assim, e o painel calcula "becas completas cor Azul royal" contando becas de qualquer cor. Quem monta kit pensa "a beca é preta"; a tela não pede essa decisão | Prévia "Mesma cor em todas as turmas: qualquer (escolha a cor para o painel contar certo)"; no campo, placeholder "Escolha a cor (vazio aceita qualquer)" e um aviso quando a regra é Fixa e a cor está vazia | aberto |
| F3-CATALOGO-02 | P3 | 4, 6 | editor de kit; `kit-cor-fixa-1440-claro` | "Cor fixa" cai na coluna esquerda, embaixo de "Quantidade", enquanto o "Cor" que a controla está na coluna direita. "Obrigatório" pula de coluna entre itens (esquerda quando há cor fixa, direita quando a cor é por turma). O olho não acha o campo que acabou de aparecer | "Cor fixa" logo abaixo de "Cor", na mesma coluna; "Obrigatório" sempre na mesma posição, numa linha própria no fim do item | aberto |
| F3-CATALOGO-03 | P3 | 6 | diálogo da variante; `variante-minimo-1440-claro`, `alertas-minimo-1440-claro` | O diálogo "Definir mínimo" dos alertas diz "Hoje há 4 peças aptas no acervo"; o diálogo da variante, que edita o mesmo número, não diz. Quem define o mínimo pelo catálogo decide sem a referência | A mesma linha "Hoje há N peças aptas no acervo" sob o campo | aberto |
