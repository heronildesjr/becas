# Crítica de UI da F3: resumo

Commit avaliado: `1fbca18` (`main`). Telas: painel de estoque (abas Composição, Acervo, Movimento e Inventário), inventários (lista, nova contagem, contagem por leitura e por quantidade, cega e não cega, divergências, encerrar, cancelar, aprovar, contagem aprovada), alertas de estoque mínimo e definir mínimo, resumo do estoque no Início, mínimo na variante e cor fixa no kit, exportar unidades e saldos, ficha da unidade com o ajuste de inventário e o menu. Componentes novos de `packages/ui` (`StatCard`, `BarraDeValor`, `ExportarCsvButton`).

## Método
- Duas avaliações isoladas (skill `impeccable` critique):
  - A: revisão de design por agente próprio, sobre as 144 capturas (36 cenas, 1440 e 390, claro e escuro, três papéis), as evidências do roteiro manual do §13 e o código. Skills: `impeccable`, `heuristic-evaluation`, `information-architecture` (conferência do mapa), `taste-skill` (só a lente anti-template; ela se declara fora de escopo para telas de administração), `web-design-guidelines`, `emil-design-eng` e `mobile-native`.
  - B: detector nas fontes (56 arquivos) e renderizado com sessão aberta (111 varreduras), mais Playwright com axe em 1440, 390 e 375, claro e escuro, mouse e toque, e três papéis: contraste, rolagem horizontal, h1, landmarks, ordem de Tab, foco ao fechar diálogo e depois de ação que remove o gatilho, nomes acessíveis, regiões vivas, alvos, câmera e abas no celular. Escritas bloqueadas por rota e simuladas com `route.fulfill`: nada foi gravado.
- Roteiro manual do §13 rodado no banco de dev antes da crítica (contagem aprovada de verdade, CSVs conferidos pelos bytes). Ele achou os dois P1.
- Sem aparelho: leitor USB real, câmera lendo etiqueta impressa e teclado virtual no iPhone ficaram fora. Os CSVs não foram abertos no Excel nem no LibreOffice.

## Nota: 28/40 (Bom)

| # | Heurística | Nota | Próximo ponto |
|---|---|---|---|
| 1 | Visibilidade do status | 2 | F3-INVENTARIO-01, -02, F3-PAINEL-01, F3-INVENTARIO-05 |
| 2 | Correspondência com o mundo real | 3 | F3-PAINEL-02, F3-CATALOGO-01, F3-INVENTARIO-18, -19 |
| 3 | Controle e liberdade | 3 | F3-INVENTARIO-09, -16 |
| 4 | Consistência e padrões | 3 | F3-SHELL-01, F3-INVENTARIO-11, -15, F3-ALERTAS-04 |
| 5 | Prevenção de erros | 3 | F3-INVENTARIO-03, -17 |
| 6 | Reconhecimento em vez de memória | 3 | F3-INVENTARIO-02, F3-ALERTAS-02, F3-UI-02 |
| 7 | Flexibilidade e eficiência | 3 | F3-ALERTAS-01, F3-INVENTARIO-12, F3-ALERTAS-05 |
| 8 | Estética e minimalismo | 2 | F3-PAINEL-03, F3-INVENTARIO-04, F3-INICIO-01, F3-PAINEL-17, -06 |
| 9 | Recuperação de erros | 3 | F3-PAINEL-01, F3-UI-03 |
| 10 | Ajuda e documentação | 3 | F3-PAINEL-06, F3-INVENTARIO-14 |

Nota do commit avaliado, antes das correções. Um ponto acima da F2: prevenção e recuperação de erros subiram (os momentos irreversíveis dizem o que vão fazer antes do botão), e a visibilidade do status segue fraca, agora pelo progresso e pelas divergências da contagem.

## Especificidade
A interface fala a língua do almoxarifado de becas: "Peça-gargalo: Borla. Faltam 10 peças aptas de Borla Azul royal para +10 kits", os recortes "Em estoque agora" e "Acervo apto total" dizendo o que entra, "kits diferentes disputam as mesmas peças", a contagem cega que explica por que esconde os números, cada grupo de divergência dizendo o que a aprovação vai fazer. Vira painel de administração genérico na composição do painel: seis cartões iguais davam a "Em manutenção: 1" o mesmo peso das becas completas, e o gargalo só aparecia depois das abas (F3-PAINEL-17, adiado; o gargalo ganhou destaque na aba Composição). A paleta monocromática é intencional (§1.8) e não conta como achado.

## Evidência automática
- Detector nas fontes: 0 achados (só por regex, subestima). Renderizado: `nested-cards` nas divergências e no inventário do painel em 390, `straggler` em subtítulos e diálogos, `skipped-heading` nas divergências, `icon-tile-stack` no "Sem acesso" (anterior à F3).
- Playwright e axe: contraste AA sem falhas nos dois temas; nenhuma rolagem horizontal em 1440, 390 e 375; um h1 por tela; pular para o conteúdo primeiro no Tab; foco devolvido ao gatilho em 7 diálogos por Esc, Cancelar e X; regiões vivas na leitura, na recusa e na contagem salva; câmera desligada ao trocar de modo, de aba e de tela; Aprovar desabilitado para o almoxarife com o motivo; atendente sem acesso a inventários e alertas.
- Falhas achadas só pela B: foco no `body` depois de aprovar, encerrar, cancelar e reabrir, de salvar a contagem por quantidade, de desfazer leitura no toque e de definir mínimo (F3-B-01 a -04); tabelas roláveis fora do alcance do teclado (F3-B-05); progresso truncado nos cartões em 390 (F3-B-06).

## Pontos fortes
1. Contagem por leitura: passos "Onde você está lendo" e "Leitura", recusa escrita na linha ("Peça baixada: corrija com nova entrada de acervo"), "Desfazer" por leitura, e a contagem cega sem vazar número em lugar nenhum.
2. Momentos irreversíveis: encerrar diz que a unidade não lida vira falta e que nada muda até aprovar; aprovar diz o que gera, avisa que não se desfaz e põe o foco inicial em "Voltar"; cancelar exige motivo.
3. Painel honesto com os números: período e amostra em cada bloco, número escrito ao lado de toda barra com a tabela embaixo, nenhuma barra só com cor, CSV pt-BR correto.

## Destino dos achados
Total: 0 P0, 2 P1, 14 P2 (8 da A e 6 da B), 62 P3 (54 da A e 8 da B).
- Corrigidos na fase (commits `931eb33` a `9d7dcd3`): os 2 P1 (progresso somava as peças encontradas fora do previsto e mostrava "1 de 0 grupos"; "Local diferente" não dizia de onde a peça saía e escrevia "No sistema 0, Contadas 1, Diferença 0"), os 14 P2 e 40 P3.
- Para o `EVOLUCOES.md`: 22 P3, 4 deles com parte já corrigida (F3-INVENTARIO-14, -15, F3-PAINEL-14, F3-UI-06). Entre eles F3-SHELL-01 (um nome só para inventário e contagem), F3-PAINEL-17 (hierarquia do painel) e F3-PAINEL-16 (abas cortadas em 390).
- Achados anteriores à F3, vistos pela B, foram para o `EVOLUCOES.md` sem ID.
- Alvos de toque: o projeto adota 40 px no toque (`INSTRUCTIONS.md`); os controles menores da F3 ganharam a linha inteira clicável (F3-B-11).

Achados por área: `F3-painel.md`, `F3-inventarios.md`, `F3-alertas.md`, `F3-inicio.md`, `F3-catalogo.md`, `F3-exportar.md`, `F3-shell.md`, `F3-componentes.md`.
