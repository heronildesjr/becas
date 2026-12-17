# Crítica F0: componentes compartilhados (`packages/ui`)

Ver nota, método e destino em `F0-resumo.md`. Commit avaliado `f7e61b9`.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F0-UI-01 | P2 | 9, a11y | `form/text-field.tsx:57-72`; `form/select-field.tsx:44-59` | `Controller` não repassa `field.ref`: o foco não vai ao primeiro campo inválido e o erro não é anunciado | `ref={field.ref}` e `name={field.name}` nos dois controles | Corrigido em 4b992c8 |
| F0-UI-02 | P2 | 1, a11y | `data-list.tsx:141-155` | Cabeçalho ordenável sem `aria-sort`, botão sem foco visível próprio, setas sem `aria-hidden` | `aria-sort` no `TableHead`, anel de foco no botão, `aria-hidden` no ícone | Corrigido em d4f88ff |
| F0-UI-03 | P3 | a11y | `form/field.tsx:36-43`, `:57` | Descrição do campo fora do `aria-describedby` e escondida quando há erro | `id` na descrição, sempre no `aria-describedby`, visível junto do erro | Corrigido em 4b992c8 |
| F0-UI-04 | P3 | a11y | `form/field.tsx:53`; `text-field.tsx:57` | "Obrigatório" só visual (asterisco lido como "asterisco"), sem `aria-required` | `aria-hidden` no asterisco e `aria-required` no controle | Corrigido em 4b992c8 |
| F0-UI-05 | P3 | 8 | `data-list.tsx:253-284` | Paginação aparece com uma página só | Mostrar só com `totalPages > 1` | EVOLUCOES |
| F0-UI-06 | P3 | a11y | `data-list.tsx:255-257` | Contagem de resultados muda sem ser anunciada | `aria-live="polite"` na contagem | EVOLUCOES |
| F0-UI-07 | P3 | a11y | `theme-toggle.tsx:10-15` | Rótulo não diz o tema atual nem o destino | "Usar tema claro" / "Usar tema escuro" | EVOLUCOES |
| F0-UI-08 | P3 | 4 | `button.tsx:29` | Tamanho `lg` sem alvo de toque maior (36 px no celular) | `pointer-coarse:h-11` no `lg` | EVOLUCOES |
