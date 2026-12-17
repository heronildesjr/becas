# EVOLUCOES.md

Ideias e melhorias fora do escopo da fase em curso. Somente acréscimo. Cada item registra a origem:
a fase em que surgiu ou o ID da crítica de UI que o gerou.

## Itens

- Troca obrigatória de senha no primeiro login. Origem: F0-plano.
- Bloqueio de conta por tentativas de login. Origem: F0-plano.
- Limite de tentativas (throttler) com Redis, em vez de memória. Origem: F0-plano.
- Subir majors: Nest 12, Vite 8, TypeScript 6/7, Prisma 8, React Router 8. Origem: F0-plano.
- Padrões ou rótulos diretos para gráficos monocromáticos (F3). Origem: F0-plano.
- Tela de sessões ativas. Origem: F0-plano.
- Painel esquerdo em split de template (barra decorativa, três frases com `divide-y`, muito vazio); a 390 o domínio some. Ideia: Usar o vocabulário do produto em tipografia pura (anatomia da beca ou exemplo de "becas montáveis e peça-gargalo"); no celular, uma linha curta do domínio sob "Entrar". Origem: F0-LOGIN-01.
- Senha sem "mostrar senha". Ideia: Botão de olho com `aria-label="Mostrar senha"` e `aria-pressed` no `TextField` de senha. Origem: F0-LOGIN-02.
- Asteriscos vermelhos num formulário em que tudo é obrigatório. Ideia: Omitir o asterisco quando todos são obrigatórios ou marcar só os opcionais. Origem: F0-LOGIN-03.
- Botão "Recolher o menu" com `aria-expanded` herda `aria-expanded:bg-muted` da variante ghost e parece sempre pressionado. Ideia: Anular o fundo nesse botão ou trocar o atributo. Origem: F0-SHELL-01.
- Conta só com iniciais; em máquina compartilhada não se vê quem está logado. Ideia: Primeiro nome ao lado do avatar a partir de `lg`; `aria-label` "Menu da conta de {nome}". Origem: F0-SHELL-03.
- Grupos do Ctrl+K seguem as seções do menu, não o mapa de IA ("Ir para" com todas as páginas, depois "Ações"). Ideia: Um único grupo "Ir para" e depois "Ações". Origem: F0-SHELL-04.
- `kbd` fixo "Ctrl K" em fonte mono; no Mac o atalho é Cmd. Ideia: Detectar a plataforma; `font-sans` no `kbd`. Origem: F0-SHELL-05.
- Ctrl+K abre por cima de modal aberto; "Sair" fica a um Enter de um formulário alterado. Ideia: Ignorar o atalho com diálogo aberto; "Sair" com confirmação ou proteção de descarte. Origem: F0-SHELL-06.
- Paleta sem "Novo usuário" (ADMIN) e sem "Alterar senha". Ideia: Acrescentar as duas em "Ações". Origem: F0-SHELL-07.
- API fora na carga da página manda ao login sem aviso, como se a sessão tivesse caído. Ideia: Status `sem-conexao` com `ErroCarga` de tela cheia e "Tentar de novo". Origem: F0-SHELL-08.
- Card vazio de largura total; ALMOXARIFE e ATENDENTE não têm nenhuma ação na tela mais aberta do sistema. Ideia: Checklist de implantação com dados reais e sem "em breve": para ADMIN, equipe ativa e próximos passos em texto; para os outros, "Seu acesso" com o que o papel permite; coluna `max-w-2xl`. Origem: F0-INICIO-01.
- Descrição "Resumo do almoxarifado" promete o que ainda não existe. Ideia: Na F0, "Primeiros passos do almoxarifado"; voltar ao resumo na F3. Origem: F0-INICIO-02.
- ADMIN digita às cegas a senha de outra pessoa; erro de digitação tranca a conta. Ideia: "Gerar senha" legível, campo visível nesses diálogos e "Copiar". Origem: F0-USUARIOS-01.
- Na linha "(você)", ocultar "Desativar" desalinha as outras ações. Ideia: `disabled` com tooltip, ou reservar o espaço. Origem: F0-USUARIOS-02.
- Select de papel sem dizer o que cada papel pode fazer. Ideia: Descrição dinâmica por papel, com o texto num mapa do `@becas/shared`. Origem: F0-USUARIOS-03.
- Durante a recarga por busca ou filtro nada indica que a lista vai mudar. Ideia: `isFetching` no `DataList` com `aria-busy` e esmaecimento. Origem: F0-USUARIOS-04.
- Desativar sem "Desfazer" no toast (o §1.8 pede para exclusão lógica). Ideia: Ação "Desfazer" no toast. Origem: F0-USUARIOS-05.
- Placeholder da busca cortado a 390. Ideia: "Nome ou e-mail" no celular, ou busca em linha própria. Origem: F0-USUARIOS-06.
- `aria-label="Buscar"` esconde o nome mais específico do placeholder. Ideia: Usar o placeholder ou um `searchLabel`. Origem: F0-USUARIOS-07.
- Edição não corrige e-mail; erro obriga a recriar a conta. Ideia: Liberar e-mail na edição com checagem de conflito (precisa da API). Origem: F0-USUARIOS-08.
- Vazio filtrado repete o texto e não mostra o termo. Ideia: "Nenhum usuário para \"{q}\"". Origem: F0-USUARIOS-10.
- Paginação aparece com uma página só. Ideia: Mostrar só com `totalPages > 1`. Origem: F0-UI-05.
- Contagem de resultados muda sem ser anunciada. Ideia: `aria-live="polite"` na contagem. Origem: F0-UI-06.
- Rótulo não diz o tema atual nem o destino. Ideia: "Usar tema claro" / "Usar tema escuro". Origem: F0-UI-07.
- Tamanho `lg` sem alvo de toque maior (36 px no celular). Ideia: `pointer-coarse:h-11` no `lg`. Origem: F0-UI-08.
- F0-REV-09: coluna `credenciaisAlteradasEm` comparada ao `iat` do access token, para invalidar tokens após logout, troca ou redefinição de senha (hoje valem até 15 min). Origem: F0-REV-09.
- F0-REV-12: revogação de família de refresh durante a rotação (corrida entre requisições simultâneas). Origem: F0-REV-12.
- F0-REV-13: teto absoluto da duração da sessão e limpeza periódica de linhas velhas de refresh. Origem: F0-REV-13.
- F0-REV-14: throttler sem `skipIf` por ambiente no código de produção (hoje o ambiente de teste desliga o guard). Origem: F0-REV-14.
- F4: o Caddy deve preservar `Host` e `X-Forwarded-Host` e a API roda com `TRUST_PROXY=1`, pois a checagem de Origin compara com o host da requisição. Origem: F0-REV-02.
- Cadastro de cores com nome padronizado e amostra. Origem: F1-plano.
- Seletor com busca remota (combobox) quando houver mais de 100 tipos, modelos ou grades ativos; hoje o seletor corta em 100 e avisa. Origem: F1-plano.
- Triggers no banco para as invariantes entre tabelas do catálogo (tamanho da grade do tipo, modelo do tipo no item de kit). Origem: F1-plano (D-052).
- Importação do catálogo por CSV. Origem: F1-plano.
- Histórico de alterações do catálogo (quem mudou o quê). Origem: F1-plano.
- Exclusão física de registro nunca usado (criado por engano). Origem: F1-plano.
- Código legível da variante (SKU em texto). Origem: F1-plano.
- Reordenar tamanhos e itens de kit arrastando, além dos botões de subir e descer. Origem: F1-plano.
- Campo "medida de referência" na grade (altura, cabeça) para o guia de medidas do portal. Origem: F1-plano (D-050).
- Cor fixa por item de kit (`corFixa`), se o cálculo de montáveis da F3 precisar. Origem: F1-plano (D-047).
- `ThemeProvider` do `next-themes` 0.4.6 renderiza um `<script>` e o React 19 avisa no console em desenvolvimento ("Encountered a script tag while rendering React component"). Ideia: trocar por um provedor de tema próprio e pequeno (classe `dark` no `html` com script no `index.html`) ou subir o `next-themes` quando houver versão sem o aviso; o `ThemeToggle` e a busca global usam `useTheme`. Origem: F1-lote-E.
- Limite de login e de renovação de sessão (30 por minuto) atrapalha scripts de captura que recarregam a página muitas vezes; o `scripts/capturas.mjs` já espera a janela. Ideia: limite separado por ambiente de desenvolvimento. Origem: F1-lote-E.
- Feito na F1 (linha nova, sem editar as antigas): F0-UI-05, F0-UI-06, F0-USUARIOS-03, F0-USUARIOS-05, F0-INICIO-02 e F0-SHELL-04. F0-INICIO-01 em parte (o painel de verdade é da F3). Origem: F1-plano (D-056).
- F1-SHELL-01 (P2): grupos do menu recolhem para o ADMIN com 7 itens e escondem Catálogo e Administração no Início e no `Sheet` do celular. Exige rever a regra de recolhimento do menu (plano §6.2, `nav.test.ts`): recolher só quando a lista não couber na altura e guardar no `localStorage` o que o usuário abriu ou fechou. Mudar a regra pede nova decisão em `DECISOES.md`. Origem: F1-SHELL-01.
- Menu e IA do catálogo: Grades antes de Tipos de peça, como o Início ensina (F1-SHELL-02); resultado de Modelo na busca abre `/catalogo/modelos?q=` e o de Variante filtra por tamanho e cor (F1-SHELL-03); variantes agrupadas por modelo e Kits antes delas na paleta (F1-SHELL-04).
- Início: com os quatro passos feitos mostrar "Catálogo pronto" com as contagens e, para quem só lê, o título "Catálogo" no lugar de passos numerados. Origem: F1-INICIO-02.
- Diálogo de desativar com os números do registro (variantes que somem, kits que o usam) e botão desabilitado quando há kit ativo. Origem: F1-MODELOS-02.
- Grades: "Remover" bloqueado como botão com `aria-disabled` e texto visível "6 variantes" (F1-GRADES-04); contagem de tipos como link para `/catalogo/tipos?gradeId=` (F1-GRADES-05); cabeçalho de colunas único no `sm+` em vez de rótulos repetidos por tamanho (F1-GRADES-06); aviso "3 tamanhos adicionados" e rolar até o último (F1-GRADES-07).
- Variantes: combobox no lugar do `datalist` de cores quando o `popover` entrar no pacote (F1-VARIANTES-05); agrupar a lista por modelo ou mostrar matriz tamanho x cor (F1-VARIANTES-06); colunas da grade de tamanhos pelo total, sem XGG sozinho (F1-VARIANTES-07); modelo como link para `/catalogo/modelos?q=` na lista (F1-VARIANTES-09).
- Editor de kit: alinhamento da linha Cor e Condição com o `FieldSpacer` (F1-KITS-05); remover item com "Desfazer" e foco no cabeçalho do item seguinte (F1-KITS-07); leitura com a composição na coluna principal (F1-KITS-08); prévia sem repetir os valores padrão por linha (F1-KITS-09); `line-clamp-2` na composição do card no celular, que hoje corta no `truncate` do `DataList` (F1-KITS-10); rodapé de ações `sticky` com o formulário alterado (F1-KITS-11); recolher o item quando o foco sai, deixando só o cabeçalho (parte de F1-KITS-04).
- F1-REV-07 (P3): o formulário de modelo trava a troca de tipo só quando há variantes; o servidor também recusa quando o modelo está em algum kit e devolve 409 no campo. Expor `emKits` (ou contagem de uso em kits) no `Modelo` e travar igual, ou explicar na descrição do campo. Origem: F1-REV-07.
- F1-REV-10 (P3): `useTodosTipos` e `useTodosModelos` carregam até 100 registros para o editor de kit; acima disso um item gravado com tipo ou modelo fora da primeira página aparece sem nome e fora da prévia. Resolver junto do seletor com busca remota (combobox). Origem: F1-REV-10.
- `useDevolverFoco` cobre `Dialog` e `AlertDialog`; um teste de DOM (jsdom ou Playwright no CI) ainda falta: hoje só a regra de devolução é testada em unidade e o foco real foi conferido por Playwright à mão. Origem: F1-UI-03.
