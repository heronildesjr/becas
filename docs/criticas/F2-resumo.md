# Crítica de UI da F2: resumo

Commit avaliado: `49c5502` (`main`). Telas: unidades e ficha, movimentação por leitura e por quantidade, entradas (assistente e detalhe), importação por CSV, saldos, locais, fornecedores, reavaliação, etiquetas, shell, início e busca. Componentes novos de `packages/ui` (abas, interruptor, popover, campo de escolha com busca, detalhe, data e dinheiro).

## Método
- Duas avaliações isoladas (skill `impeccable` critique):
  - A: revisão de design por agente próprio, sobre as 164 capturas (41 cenas, 1440 e 390, claro e escuro, três papéis) e o código. Skills: `impeccable`, `heuristic-evaluation`, `information-architecture` (conferência do mapa), `taste-skill` (só a lente anti-template), `web-design-engineer`, `web-design-guidelines`, `emil-design-eng` e `mobile-native`. `shadcn` não carregou (`npx shadcn info` recusa a raiz do monorepo, como na F0 e na F1).
  - B: detector nas fontes e renderizado com sessão aberta (17 telas), mais Playwright em 1440 e 390, claro e escuro, toque e três papéis: contraste, rolagem horizontal, foco ao fechar diálogo, nomes acessíveis, h1, landmarks, ordem de Tab, alvos, regiões vivas e impressão das etiquetas. Escritas bloqueadas por rota: nada foi gravado.
- Sem aparelho: leitor USB real, câmera lendo QR e Code 128, teclado virtual no iPhone e impressão em folha real ficaram fora.

## Nota: 27/40 (Bom)

| # | Heurística | Nota | Próximo ponto |
|---|---|---|---|
| 1 | Visibilidade do status | 2 | F2-MOVIMENTACAO-01, -02, -04, F2-REAVALIACAO-01 |
| 2 | Correspondência com o mundo real | 3 | F2-IMPORTACAO-01, -02, F2-FICHA-08 |
| 3 | Controle e liberdade | 3 | F2-FICHA-02 |
| 4 | Consistência e padrões | 3 | F2-IMPORTACAO-01, F2-UI-05, F2-UI-06, F2-LOCAIS-04 |
| 5 | Prevenção de erros | 2 | F2-ENTRADAS-01, F2-MOVIMENTACAO-02, F2-FICHA-07 |
| 6 | Reconhecimento em vez de memória | 3 | F2-LOCAIS-01, F2-FICHA-01, F2-UNIDADES-06, F2-SHELL-01 |
| 7 | Flexibilidade e eficiência | 3 | F2-UNIDADES-02, F2-FICHA-06, F2-LOCAIS-05, F2-SHELL-05 |
| 8 | Estética e minimalismo | 2 | F2-FICHA-01, F2-UI-01, F2-IMPORTACAO-04, F2-SALDOS-01 |
| 9 | Recuperação de erros | 2 | F2-IMPORTACAO-02, -03, F2-ENTRADAS-04, F2-MOVIMENTACAO-01 |
| 10 | Ajuda e documentação | 4 | F2-ETIQUETAS-03 |

Nota do commit avaliado, antes das correções. Dois pontos abaixo da F1: a fase dobrou o número de telas, a movimentação e a importação nasceram sem dizer por que travam, e uma causa só (grade sem coluna base) fez várias telas vazarem no celular.

## Especificidade
A interface fala a língua do almoxarifado de becas: "Acervo legado", "Fora do almoxarifado", "Reavaliar: passou de 10 usos", "Baixar 1 peça", a regra da fila em uma frase, a calibração da impressora por modelo de folha. Na composição segue um admin competente e genérico; a ficha da unidade era uma parede de botões iguais (F2-FICHA-01, corrigido com a ação que o estado pede em destaque). A paleta monocromática é intencional (§1.8) e não conta como achado.

## Evidência automática
- Detector nas fontes: 0 achados. Renderizado: `nested-cards` na prévia da importação e na lista de etiquetas em 390, um `straggler` e `tiny-text` só nas etiquetas (8 pt no papel, por desenho).
- Playwright: contraste AA sem falhas; um h1 por tela (menos "sem acesso", F2-SHELL-07); pular para o conteúdo primeiro no Tab; foco devolvido em 14 diálogos abertos por botão; foco ao remover item da leitura e foto; busca com nome e contagem anunciada; impressão só com a etiqueta, preto no branco, nas páginas certas.
- Falhas achadas só pela B: foco no `body` ao fechar diálogo aberto por item de menu (F2-UI-07, P1) e pelo botão do painel da câmera; rolagem horizontal e vazamento em 390 (F2-ENTRADAS-02 e -03); "Avançar" com erro sem foco (F2-ENTRADAS-04); seletor de data sem anel (F2-UI-08); prévia da importação sem região viva (F2-IMPORTACAO-07).

## Pontos fortes
1. Movimentação por leitura: região viva que anuncia cada leitura e o total, código repetido que não duplica, dígito verificador conferido antes da API, "Limpar a lista" com "Desfazer", erro do servidor de volta na linha certa.
2. Ajuda no ponto da decisão: a baixa diz que é irreversível antes do botão, a regra da reavaliação está escrita, limites e colunas do CSV aparecem antes do envio.
3. Árvore de locais no padrão WAI-ARIA; impressão de etiquetas sem nada do shell; listas com carregando, erro e vazio filtrado.

## Destino dos achados
Total: 0 P0, 2 P1, 22 P2, 56 P3.
- Corrigidos na fase: os 2 P1 (lote legado herdava a condição "Nova"; foco perdido ao fechar diálogo aberto por menu) e 20 dos 22 P2, conferidos depois com Playwright em 390 e 1440. Seis P2 corrigidos têm parte pendente escrita na coluna Situação (por exemplo, a câmera em tela cheia no celular). P3: 32 corrigidos.
- Para o `EVOLUCOES.md`: F2-SHELL-01 (todos os papéis veem os grupos do menu recolhidos; pede decisão do usuário), F2-FICHA-02 ("Corrigir com nova entrada" na tela; a API já aceita) e 24 P3.
- Margem do QR aumentada para 4 módulos por precaução (F2-ETIQUETAS-01); a leitura em folha impressa continua pendente de teste manual.

Achados por tela: `F2-unidades.md`, `F2-ficha.md`, `F2-movimentacao.md`, `F2-entradas.md`, `F2-importacao.md`, `F2-saldos.md`, `F2-locais.md`, `F2-fornecedores.md`, `F2-reavaliacao.md`, `F2-etiquetas.md`, `F2-shell.md`, `F2-componentes.md`.
