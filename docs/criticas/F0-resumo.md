# Crítica de UI da F0: resumo

Commit avaliado: `f7e61b9` (branch `fase/f0-fundacao`). Telas: login, shell, início vazio, usuários. Componentes de `packages/ui`.

## Método
- Duas avaliações isoladas (skill `impeccable` critique):
  - A: revisão de design por agente próprio, sobre as 32 capturas e o código. Skills invocadas: `heuristic-evaluation`, `information-architecture`, `taste-skill` (só login e início), `emil-design-eng`, `web-design-engineer`. `web-design-guidelines` e `shadcn` aplicadas de memória (a segunda não carregou: `npx shadcn info` recusou a raiz do monorepo).
  - B: detector `impeccable detect` (fontes e URL renderizada em 1440x900 e 390x844) mais checagens com Playwright (contraste computado, rolagem horizontal, foco, nomes acessíveis, landmarks, ordem de Tab, tamanho de alvo) em login, início e usuários, nos dois temas.
- Larguras 1440 e 390; temas claro e escuro; papéis ADMIN, ALMOXARIFE e ATENDENTE.
- Sem overlay no navegador (não há automação de navegador nativa na sessão).

## Nota: 29/40 (Bom)

| # | Heurística | Nota | Próximo ponto |
|---|---|---|---|
| 1 | Visibilidade do status | 3 | F0-USUARIOS-04, F0-SHELL-01, F0-UI-02 |
| 2 | Correspondência com o mundo real | 3 | F0-INICIO-02, F0-USUARIOS-03, F0-SHELL-05 |
| 3 | Controle e liberdade | 3 | F0-USUARIOS-05, F0-USUARIOS-08 |
| 4 | Consistência e padrões | 3 | F0-USUARIOS-02, F0-SHELL-01, F0-SHELL-04, F0-SHELL-05 |
| 5 | Prevenção de erros | 3 | F0-USUARIOS-01, F0-SHELL-06 |
| 6 | Reconhecimento em vez de memória | 3 | F0-SHELL-02, F0-SHELL-03 |
| 7 | Flexibilidade e eficiência | 3 | F0-SHELL-07, F0-USUARIOS-09 |
| 8 | Estética e minimalismo | 3 | F0-INICIO-01, F0-UI-05, F0-UI-06 |
| 9 | Recuperação de erros | 3 | F0-UI-01, F0-UI-03, F0-SHELL-08 |
| 10 | Ajuda e documentação | 2 | F0-USUARIOS-03, F0-INICIO-02, F0-LOGIN-02 |

## Especificidade
Competente, coeso e acessível na base. Visualmente intercambiável: o domínio aparece só no texto (login em split de template, início como empty state genérico). A paleta monocromática é intencional (§1.8) e não conta como achado; a falta de identidade vem da composição. Maior oportunidade: o Início (F0-INICIO-01).

## Evidência automática
- Detector nas fontes: 0 achados em `apps/admin/src` e `packages/ui/src`.
- Detector renderizado: 1 aviso (`straggler`) no login em 390 (F0-LOGIN-04). Telas autenticadas fora do alcance do detector (sem sessão); cobertas pelo Playwright.
- Playwright: contraste sem falhas nas 12 combinações; sem rolagem horizontal; foco visível; nenhum controle sem nome acessível; um h1 por tela; skip link primeiro no Tab. Alvo de 16 px nos botões de ordenação da tabela (F0-USUARIOS-11).

## Pontos fortes
1. Disciplina de sistema: tokens com contraste medido, shape lock, três sombras, menos movimento, alvos de toque; escada de superfícies no escuro.
2. Estados de lista completos: skeleton, erro com nova tentativa, vazio de primeiro uso diferente do filtrado, filtros na URL, tabela que vira card.
3. Modais seguros: não fecham no backdrop, pedem para descartar, bloqueiam autodesativação, erro do servidor vai ao campo certo.

## Destino dos achados
Não há P0 nem P1. Pela regra do §1.9, P2 e P3 iriam para o `EVOLUCOES.md`. Exceção decidida na fase: os P2 que são defeito de acessibilidade ou de navegação, baratos e localizados, são corrigidos já na F0 (F0-UI-01, F0-UI-02, F0-USUARIOS-11, F0-SHELL-02), junto com dois P3 triviais do mesmo arquivo (F0-UI-03, F0-UI-04) e o aviso do detector (F0-LOGIN-04). O restante vai para o `EVOLUCOES.md`. Achados por tela: `F0-login.md`, `F0-shell.md`, `F0-inicio.md`, `F0-usuarios.md`, `F0-componentes.md`.
