# Crítica F1: tipos de peça

Ver nota, método e destino em `F1-resumo.md`. Commit avaliado `5c54114`.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F1-TIPOS-01 | P3 | 4, 6 | `tipos-page.tsx:97-103`; `modelos-page.tsx:92-98`; `tipos-1440-claro`, `modelos-1440-claro` | A contagem de modelos (e a de variantes em Modelos) é link, mas sem sublinhado nem cor em repouso: parece número comum e o atalho tipo > modelo > variante fica invisível | Sublinhado discreto em repouso (`underline decoration-muted-foreground/50`) ou ícone de seta pequeno ao lado do número | Aberto |
| F1-TIPOS-02 | P3 | 2 | `situacao-badge.tsx:21-22`; `tipos-page.tsx:79`, `:109` | Com a grade inativa, o badge diz "Grade inativo" (concordância errada) e repete o "(inativa)" já escrito na coluna Grade | Rótulos prontos por motivo ("Grade inativa", "Tipo inativo", "Modelo inativo") num mapa; na lista de tipos, manter o aviso só em um dos dois lugares | Aberto |
