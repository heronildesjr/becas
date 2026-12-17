# Crítica F0: usuários

Ver nota, método e destino em `F0-resumo.md`. Commit avaliado `f7e61b9`.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F0-USUARIOS-01 | P2 | 5 | `redefinir-senha-dialog.tsx:43-51`; `usuario-form-dialog.tsx:97-105` | ADMIN digita às cegas a senha de outra pessoa; erro de digitação tranca a conta | "Gerar senha" legível, campo visível nesses diálogos e "Copiar" | EVOLUCOES |
| F0-USUARIOS-02 | P3 | 4 | `usuarios-page.tsx:113-141` | Na linha "(você)", ocultar "Desativar" desalinha as outras ações | `disabled` com tooltip, ou reservar o espaço | EVOLUCOES |
| F0-USUARIOS-03 | P2 | 10, 2 | `usuario-form-dialog.tsx:96`, `:149-157` | Select de papel sem dizer o que cada papel pode fazer | Descrição dinâmica por papel, com o texto num mapa do `@becas/shared` | EVOLUCOES |
| F0-USUARIOS-04 | P3 | 1 | `usuarios.api.ts:20`; `usuarios-page.tsx:49` | Durante a recarga por busca ou filtro nada indica que a lista vai mudar | `isFetching` no `DataList` com `aria-busy` e esmaecimento | EVOLUCOES |
| F0-USUARIOS-05 | P3 | 3 | `usuarios-page.tsx:63-71` | Desativar sem "Desfazer" no toast (o §1.8 pede para exclusão lógica) | Ação "Desfazer" no toast | EVOLUCOES |
| F0-USUARIOS-06 | P3 | 8 | `usuarios-390-claro` | Placeholder da busca cortado a 390 | "Nome ou e-mail" no celular, ou busca em linha própria | EVOLUCOES |
| F0-USUARIOS-07 | P3 | 6 | `data-list.tsx:411` | `aria-label="Buscar"` esconde o nome mais específico do placeholder | Usar o placeholder ou um `searchLabel` | EVOLUCOES |
| F0-USUARIOS-08 | P3 | 3 | `usuario-form-dialog.tsx:31` | Edição não corrige e-mail; erro obriga a recriar a conta | Liberar e-mail na edição com checagem de conflito (precisa da API) | EVOLUCOES |
| F0-USUARIOS-09 | P3 | 7 | `usuarios-page.tsx:126-140` | Na própria linha aparece "Redefinir senha" em vez de "Alterar senha" | Trocar pela ação que abre `AlterarSenhaDialog` | Corrigido em 544ff4b |
| F0-USUARIOS-10 | P3 | 8 | `data-list.tsx:353-366` | Vazio filtrado repete o texto e não mostra o termo | "Nenhum usuário para \"{q}\"" | EVOLUCOES |
| F0-USUARIOS-11 | P2 | a11y (WCAG 2.5.8) | `data-list.tsx` (cabeçalhos ordenáveis); Playwright em `/usuarios` 1440 | Botões de ordenação com 16 px de altura, abaixo do mínimo de 24 px | Alvo de pelo menos 24 px (`min-h-6` ou padding) | Corrigido em d4f88ff |
