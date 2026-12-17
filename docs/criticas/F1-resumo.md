# Crítica de UI da F1: resumo

Commit avaliado: `5c54114` (`main`). Telas: tipos de peça, grades, modelos, variantes (com geração em lote), kits (lista, editor e leitura), início com primeiros passos, shell e busca global. Componentes novos de `packages/ui`.

## Método
- Duas avaliações isoladas (skill `impeccable` critique):
  - A: revisão de design por agente próprio, sobre as 108 capturas e o código. Skills invocadas: `impeccable`, `heuristic-evaluation`, `information-architecture` (conferência do mapa de IA), `taste-skill` (só a lente anti-template, porque a skill declara admin fora do escopo), `web-design-engineer`, `web-design-guidelines` (regras buscadas na URL oficial) e `emil-design-eng`. `shadcn` não carregou (`npx shadcn info` recusa a raiz do monorepo, como na F0); checkbox, textarea e select em lista foram revistos no código.
  - B: detector `impeccable detect` nas fontes e renderizado com sessão aberta (`--cdp`), mais checagens com Playwright (contraste computado, rolagem horizontal, foco visível, foco ao fechar diálogo, nomes acessíveis, landmarks, ordem de Tab no editor de kit, tamanho de alvo, regiões vivas) em 1440 e 390, claro e escuro, com toque e com os três papéis.
- A cena `shell-390` capturou o ADMIN com os grupos fechados; a `shell-1440` abriu os grupos à mão.

## Nota: 29/40 (Bom)

| # | Heurística | Nota | Próximo ponto |
|---|---|---|---|
| 1 | Visibilidade do status | 3 | F1-KITS-01, F1-KITS-02, F1-VARIANTES-04, F1-GRADES-07 |
| 2 | Correspondência com o mundo real | 3 | F1-TIPOS-02, F1-INICIO-01 |
| 3 | Controle e liberdade | 3 | F1-GRADES-01, F1-KITS-07 |
| 4 | Consistência e padrões | 3 | F1-MODELOS-01, F1-GRADES-05, F1-TIPOS-01, F1-SHELL-02, F1-VARIANTES-05 |
| 5 | Prevenção de erros | 3 | F1-MODELOS-02, F1-GRADES-04 |
| 6 | Reconhecimento em vez de memória | 2 | F1-SHELL-01, F1-KITS-04, F1-KITS-02, F1-VARIANTES-09, F1-SHELL-03 |
| 7 | Flexibilidade e eficiência | 3 | F1-KITS-11, F1-UI-01, F1-SHELL-04 |
| 8 | Estética e minimalismo | 3 | F1-GRADES-03, F1-KITS-08, F1-KITS-09, F1-VARIANTES-06, F1-INICIO-02 |
| 9 | Recuperação de erros | 3 | F1-VARIANTES-01, F1-KITS-02 |
| 10 | Ajuda e documentação | 3 | F1-GRADES-04 |

Mesma nota da F0 com outro perfil: a ajuda contextual subiu (descrições de rastreio, papel, regra de cor e limiares); o reconhecimento caiu (menu recolhido para o ADMIN, cartões de item sem identificação). A nota é a do commit avaliado, antes das correções.

## Especificidade
O catálogo fala a língua do almoxarifado de becas: "beca completa", "cor por turma", "condição mínima para locação", "limiares de reavaliação", a prévia do lote com "nova" e "já existe", o rodapé "Uma beca completa deste kit usa 4 peças obrigatórias". Na composição é o mesmo admin competente da F0. O editor de kit é a tela mais própria do produto; a prévia ainda é uma pilha de cartões com detalhes repetidos (F1-KITS-09). Com tudo cadastrado, o Início vira uma lista fixa que não pede nada (F1-INICIO-02). A paleta monocromática é intencional (§1.8) e não conta como achado.

## Evidência automática
- Detector nas fontes: 0 achados em `apps/admin/src` e `packages/ui/src`.
- Detector renderizado (autenticado, 9 telas, 1440 e 390, tema claro): 1 `nested-cards` no kit novo em 390 (F1-KITS-13) e avisos `straggler` no editor de kit (F1-KITS-12).
- Playwright: contraste AA sem falhas nos dois temas; sem rolagem horizontal; foco visível; um h1 por tela; skip link primeiro no Tab; botões de mover, remover e ações de linha com 32 px (40 px no toque).
- Falhas achadas só pela B: foco ia para o `body` ao fechar diálogos sem `DialogTrigger` (F1-UI-03, P1) e combobox da busca sem nome acessível, com listbox "Suggestions" (F1-SHELL-05, P1); prévias e busca sem região viva estável (F1-KITS-01, F1-VARIANTES-04, F1-SHELL-06).

## Pontos fortes
1. Status sem depender de cor: rastreio, condição, situação e a prévia do lote são texto ou badge com texto; pai inativo vem escrito por extenso.
2. Fluxos seguros e reversíveis: bloqueio de saída no editor de kit, "Desfazer" nas desativações (inclusive usuários), "Criar N variantes" desabilitado quando nada é novo, tamanho com variantes não se remove, "Duplicar" kit.
3. Estados de lista completos: skeleton com as colunas certas, erro com nova tentativa, vazio filtrado com "Limpar busca e filtros", paginação só com mais de uma página e contagem anunciada.

## Destino dos achados
Total: 0 P0, 2 P1, 14 P2, 32 P3.
- Corrigidos na fase: os 2 P1 (F1-UI-03, F1-SHELL-05) e 13 dos 14 P2 (F1-UI-01, F1-GRADES-01 a 03, F1-KITS-01 a 04, F1-SHELL-06, F1-VARIANTES-01 a 04), conferidos depois com Playwright. P3 baratos também corrigidos (ver cada arquivo). Exceção registrada na D-058, nos moldes da D-039.
- F1-SHELL-01 (P2) foi para o `EVOLUCOES.md`: contraria a regra de recolhimento do plano §6.2 e pede nova decisão.
- Demais P3 no `EVOLUCOES.md` com o ID.

Achados por tela: `F1-tipos.md`, `F1-grades.md`, `F1-modelos.md`, `F1-variantes.md`, `F1-kits.md`, `F1-inicio.md`, `F1-shell.md`, `F1-componentes.md`.
