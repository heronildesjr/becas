# Crítica F0: shell

Ver nota, método e destino em `F0-resumo.md`. Commit avaliado `f7e61b9`.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F0-SHELL-01 | P3 | 4, 1 | `app-shell.tsx:89-98`; `button.tsx:19` | Botão "Recolher o menu" com `aria-expanded` herda `aria-expanded:bg-muted` da variante ghost e parece sempre pressionado | Anular o fundo nesse botão ou trocar o atributo | EVOLUCOES |
| F0-SHELL-02 | P2 | 6 | `sidebar-nav.tsx:73`; `inicio-1440-*` | No Início, o grupo "Administração" fica recolhido e "Usuários" (uma das duas telas) some do menu | Grupos com até 2 itens ficam abertos enquanto o menu tiver até 6 itens; recolher só quando crescer | Corrigido em 544ff4b |
| F0-SHELL-03 | P3 | 6 | `app-shell.tsx:137-143` | Conta só com iniciais; em máquina compartilhada não se vê quem está logado | Primeiro nome ao lado do avatar a partir de `lg`; `aria-label` "Menu da conta de {nome}" | EVOLUCOES |
| F0-SHELL-04 | P3 | 4 | `busca-global.tsx:68` | Grupos do Ctrl+K seguem as seções do menu, não o mapa de IA ("Ir para" com todas as páginas, depois "Ações") | Um único grupo "Ir para" e depois "Ações" | EVOLUCOES |
| F0-SHELL-05 | P3 | 2, 4 | `busca-global.tsx:54-56` | `kbd` fixo "Ctrl K" em fonte mono; no Mac o atalho é Cmd | Detectar a plataforma; `font-sans` no `kbd` | EVOLUCOES |
| F0-SHELL-06 | P3 | 5 | `busca-global.tsx:28-37` | Ctrl+K abre por cima de modal aberto; "Sair" fica a um Enter de um formulário alterado | Ignorar o atalho com diálogo aberto; "Sair" com confirmação ou proteção de descarte | EVOLUCOES |
| F0-SHELL-07 | P3 | 7 | `busca-global.tsx:81-93` | Paleta sem "Novo usuário" (ADMIN) e sem "Alterar senha" | Acrescentar as duas em "Ações" | EVOLUCOES |
| F0-SHELL-08 | P3 | 9 | `auth.api.ts:24-31` | API fora na carga da página manda ao login sem aviso, como se a sessão tivesse caído | Status `sem-conexao` com `ErroCarga` de tela cheia e "Tentar de novo" | EVOLUCOES |
