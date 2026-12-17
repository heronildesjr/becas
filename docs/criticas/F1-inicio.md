# Crítica F1: início

Ver nota, método e destino em `F1-resumo.md`. Commit avaliado `5c54114`.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F1-INICIO-01 | P3 | 2, 4 | `primeiros-passos.tsx:37-43`; `inicio-1440-claro` | Para quem escreve, todo passo diz "Cadastrar", inclusive os "Feito" com registros, e o link abre a lista, não um cadastro; para o ALMOXARIFE a mesma tela mistura "Ver" e "Cadastrar" | "Cadastrar" só em passo pendente; "Abrir" quando feito (ou o nome do passo como link) | Corrigido em 11c7e9c |
| F1-INICIO-02 | P3 | 8, especificidade | `primeiros-passos.tsx:66-72`; `inicio-*` | Com os quatro passos feitos (o estado de qualquer almoxarifado em uso), a página vira uma lista fixa que não pede nada; para ALMOXARIFE e ATENDENTE é "Primeiros passos" de etapas que eles não executam | Tudo feito: uma linha "Catálogo pronto: 3 grades, 5 tipos, 25 variantes, 2 kits" e o espaço livre para o painel da F3; para quem só lê, título "Catálogo" em vez de passos numerados | EVOLUCOES |
| F1-INICIO-03 | P3 | 8 | `primeiros-passos.tsx:52` | No erro, o `ErroCarga` ocupa a largura toda, enquanto a lista e o skeleton ficam em `max-w-2xl`: a tela pula de largura entre estados | `className="max-w-2xl"` no `ErroCarga` | Corrigido em 11c7e9c |
| F1-INICIO-04 | P3 | a11y (WCAG 2.5.8) | `primeiros-passos.tsx:37-43` | Os links "Cadastrar" e "Ver" têm 20 px de altura | `min-h-6 inline-flex items-center` | Corrigido em 11c7e9c |
