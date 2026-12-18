# Crítica geral de UI do admin (F4, fim do Bloco P1)

Commit avaliado: `5a4c5c3` (`main`). Escopo: o admin inteiro (login, shell e menu, Início, Catálogo, Almoxarifado, Estoque, Usuários, 404 e "Sem acesso"), olhado como conjunto. A pergunta desta crítica não é se cada tela está boa (as críticas F0 a F3 fizeram isso), e sim se as telas das quatro fases falam a mesma língua, seguem os mesmos padrões e se ligam umas às outras nos fluxos que cruzam módulos: catálogo, entrada, etiqueta, movimentação, contagem, painel e alertas.

## Nota: 28/40 (Bom)

| # | Heurística | Nota | Próximo ponto |
|---|---|---|---|
| 1 | Visibilidade do status | 3 | F4-A11Y-01, F4-PAINEL-01, F3-SHELL-02 (persiste) |
| 2 | Correspondência com o mundo real | 2 | F4-VOCAB-01, -02, -03, F4-PAINEL-01 |
| 3 | Controle e liberdade | 3 | F4-INICIO-02, F4-A11Y-05 |
| 4 | Consistência e padrões | 2 | F4-CONSIST-01 a -07, F4-UI-02, F4-VOCAB-04, F3-SHELL-01 (persiste) |
| 5 | Prevenção de erros | 3 | F4-VOCAB-01, F4-INICIO-01 |
| 6 | Reconhecimento em vez de memória | 3 | F4-NAV-01, F4-FLUXO-01, F2-UNIDADES-06 (persiste) |
| 7 | Flexibilidade e eficiência | 3 | F4-FLUXO-01, F4-NAV-02, F1-SHELL-03 (persiste) |
| 8 | Estética e minimalismo | 3 | F4-UI-03, F4-UI-05, F3-PAINEL-17 (persiste) |
| 9 | Recuperação de erros | 3 | F4-A11Y-02 |
| 10 | Ajuda e documentação | 3 | F4-PAPEL-01 |

### Comparação com as fases

| Fase | Nota | Perfil |
|---|---|---|
| F0 | 29 | base sólida, ajuda fraca (2) |
| F1 | 29 | ajuda subiu, reconhecimento caiu (menu recolhido) |
| F2 | 27 | o dobro de telas; status, prevenção, estética e recuperação em 2 |
| F3 | 28 | prevenção e recuperação voltaram a 3; status e estética em 2 |
| F4 (geral) | 28 | status e estética voltam a 3; correspondência e consistência caem para 2 |

A nota do conjunto é a da F3, com outro perfil. As correções das fases subiram status e estética (progresso da contagem, hierarquia do Início, contadores no menu). O que cai é justamente o que só aparece olhando o conjunto: cada fase escolheu suas palavras e seus detalhes de padrão, e ao juntar as telas os rótulos se contradizem ("peça" com três sentidos, "Em estoque" com dois conjuntos, "parada" com duas definições na mesma aba, Saldos dizendo que capelo é por quantidade enquanto o catálogo diz que é unitário). Os números entre telas, ao contrário, batem todos (ver Evidência automática).

## Especificidade do domínio

A interface continua falando a língua do almoxarifado de becas, e o conjunto reforça isso: "Peça-gargalo: Borla. Faltam 7 peças aptas de Borla Azul royal para +7 kits", "Acervo legado", "Reavaliar", "Local da leitura", "Ler a mesma peça de novo não conta duas vezes", os passos numerados que se repetem em Movimentação, Contagem e Etiquetas, e o fim de fluxo "lote gravado, Imprimir etiquetas das unidades, Etiquetas já filtradas pelo lote".

Onde vira admin genérico é no vocabulário que cruza módulos, não na composição: cada tela isolada é clara, juntas elas usam a mesma palavra para coisas diferentes (F4-VOCAB-01 a -04, F4-PAINEL-01) e o menu separa "Almoxarifado" e "Estoque", quase sinônimos para quem usa (F4-NAV-01). A paleta monocromática é intencional (§1.8) e não conta como achado.

## Evidência automática

- Detector `impeccable detect` nas fontes: 0 achados em `apps/admin/src` (267 arquivos) e `packages/ui/src` (79 arquivos). Só regras por regex: subestima.
- Detector renderizado com sessão aberta (`--cdp`, ADMIN, 12 telas, 1440x900 e 390x844, tema claro): 0 em 1440; em 390, 5 `straggler` (movimentação, entrada nova, etiquetas, painel, contagem) e 1 `nested-cards` na lista "Por tamanho" da aba Composição (`aba-composicao.tsx:229`, lista com borda dentro de cartão; aceitável). Ver F4-UI-05.
- Playwright com axe 4 em 28 rotas do ADMIN, 10 do ATENDENTE e 6 do ALMOXARIFE, 1440 e 390/375 com toque, claro e escuro:
  - contraste AA: 0 violações nos dois temas;
  - rolagem horizontal: nenhuma em 390 e 375;
  - um h1 por tela, exceto a 404 (F4-A11Y-02);
  - `main`, `nav` "Menu principal" e `header` em todas; item do menu com `aria-current` certo, inclusive nas fichas;
  - toda tela de detalhe tem voltar com o nome da lista; o filtro da lista volta pela URL ao usar o voltar;
  - "Pular para o conteúdo" é o primeiro Tab (no desktop, as telas de leitura dão foco ao campo do leitor por desenho);
  - 5 diálogos de módulos diferentes (Novo tipo de peça, Novo local, Novo usuário, Nova contagem, Definir mínimo) fecham com Esc e devolvem o foco ao gatilho;
  - busca global abre e fecha em todas as 26 telas testadas, e os 18 resultados de página levam à rota certa;
  - `document.title` é "Gestão de Becas" em todas as rotas, e o foco não se move ao trocar de rota (F4-A11Y-01).
- Números cruzados, lidos do DOM e conferidos nas capturas: batem todos.
  - Abaixo do mínimo: Início 4, Painel 4, linhas de Alertas 4, contador do menu 4.
  - Reavaliações pendentes: Início 1, menu 1, fila 1.
  - Contagens abertas: Início 1, lista 1 aberta.
  - Becas completas agora: Início 9, Painel 9, com a mesma legenda de kit e cor.
  - Peças no acervo 159 no Painel e no atendente; Borla e Jabô iguais a Saldos; fila de higienização e manutenção 6 = 5 + 1.
- Nada foi gravado: todo POST, PUT, PATCH e DELETE fora de `/api/auth` foi abortado por `context.route` nas capturas e na varredura.

## Pontos fortes do conjunto

1. Números coerentes entre telas: Início, Painel, Alertas, Saldos e os contadores do menu fecham entre si, e o Início usa o mesmo cartão do Painel.
2. Padrões que de fato se mantiveram entre as fases: detalhe com o nome do registro como título ("Beca completa", "Lote 4", "AC-0410", "Contagem 4") e voltar com o nome da lista; passos numerados nas telas de operação; Exportar CSV sempre no cabeçalho ou no bloco; "N resultados" e paginação iguais em todas as listas; filtros na URL.
3. Papéis coerentes: ações somem para quem não pode (almoxarife em Kits só visualiza; atendente na ficha sem ações, sem lote e sem custo; "Valor do acervo" vira "Peças no acervo"); rota negada mostra "Sem acesso" com saída; Etiquetas chega filtrada pelo lote vindo da entrada.

## Persistências confirmadas (não reabertas como novas)

- F1-SHELL-01, F2-SHELL-01, F2-SHELL-02, F3-SHELL-02: menu recolhido com 18 (ADMIN), 17 e 10 itens; no Início os quatro grupos estão fechados e os contadores de Reavaliação e Alertas não aparecem.
- F3-SHELL-01: Inventários, Nova contagem, Contagem 4, aba Inventário e "Contagens abertas" (o cartão diz "em contagem ou em revisão", a lista diz "Aberta").
- F1-SHELL-03: a busca por cor ou variante leva ao catálogo, não ao saldo; pesa mais para o atendente.
- F2-UI-05 e F3-INVENTARIO-11: rótulo da peça diferente em busca, Saldos, Alertas e Etiquetas.
- F2-SALDOS-02 e -03, F2-UNIDADES-01 e -06, F1-KITS-08, F1-INICIO-02, F3-PAINEL-06, -13, -16, -17, F2-MOVIMENTACAO-09, F3-INVENTARIO-08.
- `label-content-name-mismatch` da busca e do menu da conta, `region` da marca do shell, botões de voltar e X com 36 px, links de código pequenos em Unidades e Saldos (já no `EVOLUCOES.md`).

## Achados

Total: 0 P0, 1 P1, 7 P2, 20 P3.

| ID | Prioridade | Heurística | Onde | O quê | Correção proposta |
|---|---|---|---|---|---|
| F4-VOCAB-01 | P1 | 2, 5 | `/almoxarifado/saldos`, `apps/admin/src/pages/almoxarifado/saldos-page.tsx:138` | A descrição diz "Peças controladas por quantidade: capelos, faixas e o que não leva etiqueta". O catálogo diz o contrário: Capelo é "Unitário" em `/catalogo/tipos` no banco de dev (captura `admin-tipos-1440-claro`) e em `packages/shared/src/catalogo/enums.ts:35` ("Para becas, capelos e pelerines"); a lista de Saldos não tem capelo. Quem procura capelo onde a tela manda acha zero e pode responder ao cliente que não há. | Trocar por `description="Peças sem etiqueta, controladas por quantidade (as com etiqueta ficam em Unidades)"`: uma frase, sem ponto, sem citar tipos, que são cadastráveis. |
| F4-VOCAB-02 | P2 | 2, 4 | `/estoque/inventarios/:id` e `/almoxarifado/locais`; `apps/admin/src/features/estoque/lib/contagens.ts:42, 60, 68, 85, 93` contra `features/almoxarifado/lib/arvore-locais.ts` (`descreverRamo`) | A mesma Prateleira 1 aparece como "19 unidades, 101 peças" em Locais e "2/19 peças" na Contagem 4. "Peças" é só o que vai por quantidade em Locais, só as unidades na contagem e o acervo inteiro no Painel ("159 peças"). | Na contagem, "unidade(s)" para o que tem etiqueta: `${lidas}/${unidadesEsperadas} unidades`, "unidade lida/unidades lidas", "unidade esperada". Em Locais, "19 unidades e 101 em saldo", como Entradas já escreve ("1 unidade, 3 em saldo"). "Peças" só para o total. |
| F4-VOCAB-03 | P2 | 2, 4 | `/almoxarifado/saldos`, `saldos-page.tsx:77`; detalhe do saldo; Painel | A coluna "Em estoque" soma todas as condições no almoxarifado; o detalhe da mesma variante diz "3 peças no almoxarifado"; no Painel, "Em estoque agora" é outro conjunto (disponíveis e aptas). Mesmo termo, dois conjuntos. | Coluna e CSV de Saldos com "No almoxarifado" (par de "Fora do almoxarifado", termo do detalhe). "Em estoque agora" fica só para o recorte do Painel. |
| F4-PAINEL-01 | P2 | 1, 2 | `/estoque/painel?aba=movimento`, `apps/admin/src/features/estoque/components/aba-movimento.tsx:65` e `:189-192` | O bloco "Peças paradas" diz "Nenhuma peça parada no período: todas tiveram movimento" e o bloco logo abaixo diz "1 peça parada há mais de 30 dias" (frase do F3-PAINEL-11). Duas definições de "parada" que se contradizem na mesma tela. | Em `:190-191`, escrever `{paradas} {paradas === 1 ? 'peça' : 'peças'} há mais de 30 dias {status === 'higienizacao' ? 'em higienização' : 'em manutenção'}` (`status` é a variável do `map` da linha 170, com os valores `'higienizacao'` e `'manutencao'`). "Parada" fica só para "sem movimento". |
| F4-A11Y-01 | P2 | 1 | Shell inteiro: `apps/admin/index.html:12` (título fixo), `apps/admin/src/layouts/app-shell.tsx:118` (`SheetContent`) | `document.title` é "Gestão de Becas" em todas as rotas e papéis (WCAG 2.4.2), e nenhuma troca de rota move o foco ou anuncia a página: pelo menu o foco fica no link, pela busca cai no `body`, pelo Sheet em 390 volta para "Abrir o menu". Quem usa leitor de tela não sabe que a página mudou; abas e histórico do navegador ficam todos iguais. | Título por rota ("Unidades · Gestão de Becas"; nas fichas, o nome do registro) por um hook no `PageHeader`/`DetailHeader`. Em navegação PUSH, foco no h1 ou em `main#conteudo` (`tabIndex={-1}`); no `SheetContent`, `onCloseAutoFocus` com `preventDefault` quando houve navegação. |
| F4-A11Y-02 | P2 | 9 | `/nao-existe`, `apps/admin/src/pages/nao-encontrada-page.tsx:6-9` | A 404 não tem h1 ("Página não encontrada" é `<p>`; axe `page-has-heading-one`). A página "Sem acesso" passa `titleAs="h1"`; a 404 não. | Passar `titleAs="h1"` ao `EmptyState`, como em `sem-acesso-page.tsx:11`. |
| F4-UI-01 | P2 | 4, 7 | `/estoque/alertas`, `apps/admin/src/pages/estoque/alertas-page.tsx:91-98` | O botão "Mínimo N", ação principal da tela (F3-ALERTAS-02), tem 11 a 19 px de largura, no desktop e no toque (`h-auto p-0`). | `className="h-auto min-h-6 min-w-6 p-0 tabular-nums pointer-coarse:min-h-10 pointer-coarse:min-w-10"`, o padrão de `tipos-page.tsx:97`. |
| F4-UI-02 | P2 | 4 | `/almoxarifado/fornecedores`, `apps/admin/src/pages/almoxarifado/fornecedores-page.tsx:69-73` | O número de lotes é link com 5 a 9 px de largura e sublinhado só no hover; em Tipos e Modelos o mesmo padrão (contagem que filtra outra lista) tem `min-h-6 min-w-6` e sublinhado visível. | Copiar as classes de `tipos-page.tsx:97` para o link. |
| F4-CONSIST-01 | P3 | 4 | Cabeçalhos de lista: `alertas-page.tsx:171`, `inventarios-page.tsx:122`, `reavaliacao-page.tsx:145` | Só essas três descrições têm ponto final e duas frases; as outras 14 são uma linha sem ponto. | Primeira frase curta sem ponto no `description`; a regra vai para texto de apoio abaixo, ou todas ganham ponto. |
| F4-INICIO-01 | P3 | 2, 5 | `/`, `features/estoque/components/resumo-do-estoque.tsx:22-23` | "Becas completas agora 9" é o primeiro kit na primeira cor, na ordem da API. Com 2 kits e várias cores, lê-se como total da casa (resíduo do F3-INICIO-02). | Cor com o menor número (o pior caso) ou link "Ver outros kits e cores" para o Painel. |
| F4-NAV-01 | P3 | 6 | `apps/admin/src/layouts/nav.ts:64-140` | "Almoxarifado" e "Estoque" são quase sinônimos; as duas filas com contador ficam em grupos diferentes (Reavaliação e Alertas); Unidades e Saldos, que são consulta, ficam fora de "conferir o todo"; o atendente vê um grupo Estoque com um item. | Decisão junto de F1-SHELL-01 e F2-SHELL-01: "Operação" (Movimentação, Entradas, Reavaliação, Etiquetas), "Estoque" (Unidades, Saldos, Painel, Inventários, Alertas), "Cadastros" (Locais, Fornecedores). |
| F4-CONSIST-02 | P3 | 4 | `/almoxarifado/unidades`, `unidades-page.tsx:216-222` | A ação primária de Unidades é "Nova entrada", outro conceito (princípio 7 do mapa de IA); Saldos, irmã, não tem a ação. | Tirar de Unidades ou pôr nas duas como `outline`. |
| F4-CONSIST-03 | P3 | 4 | Botões de criar: `locais-page.tsx:172` (`FolderPlus`), `entradas-page.tsx:105` (`PackagePlus`), Nova contagem | O ícone do botão de criar muda por fase: `Plus` no Catálogo e em Usuários, pasta, pacote e prancheta no resto. | `Plus` em todo botão de criar; o ícone do domínio só no menu. |
| F4-VOCAB-04 | P3 | 2, 4 | `alertas-page.tsx:79` e `:201`; `entradas-page.tsx:21` | "Situação" é Ativo/Inativo no catálogo, Fornecedores e Usuários, e "Abaixo do mínimo/Zerado" em Alertas. "Todos os tipos" é tipo de peça em Alertas e tipo de entrada em Entradas. | Alertas: cabeçalho "Alerta" e "Todos os tipos de peça". Entradas: "Todos os tipos de entrada". |
| F4-CONSIST-04 | P3 | 4, 8 | `/almoxarifado/unidades` (ações de linha) | Transferir e Mudar condição somem conforme o status, e o "Visualizar" muda de posição de linha a linha (persiste o padrão do F0-USUARIOS-02, agora em Unidades). | Reservar a posição ou `disabled` com tooltip do motivo. |
| F4-CONSIST-05 | P3 | 4 | Unidades, Reavaliação, ficha, contagem | O local aparece de três jeitos: "Arara A" com "Sala do acervo" embaixo, "Sala do acervo > Arara A", e só "Lavanderia". | Formatador único de local no shared, junto do formatador da peça (F2-UI-05). |
| F4-FLUXO-01 | P3 | 6, 7 | `/catalogo/kits/:id`, `/catalogo/variantes` (`variantes-page.tsx:118-140`) | O kit não leva às becas montáveis dele, e a variante não leva ao saldo nem às unidades: o catálogo é beco sem saída para "quanto tem?". | No kit, "Ver no painel" para `/estoque/painel?kit=<id>`; na variante, ação "Ver estoque" para o saldo ou unidades filtradas, como Alertas já faz (F3-ALERTAS-01). |
| F4-NAV-02 | P3 | 7 | Menu do ATENDENTE (`atendente-menu-390`) | Catálogo (5 itens só de consulta) vem antes de Unidades, Saldos e Painel, que são a tarefa dele. | Junto da decisão F2-SHELL-01: ordem ou grupo aberto por papel. |
| F4-UI-03 | P3 | 8 | `/estoque/alertas` | Com só "Abaixo do mínimo" na base, a coluna repete o mesmo selo em toda linha e empurra os números. | Selo só para "Zerado", ou ordenar por falta (F3-ALERTAS-05). |
| F4-PAPEL-01 | P3 | 10 | `/` para o ATENDENTE, `resumo-do-estoque.tsx:48-73` | "Abaixo do mínimo 4" e "Reavaliações pendentes 1" aparecem sem link e sem dizer quem age. | Para quem não age: "O almoxarifado trata" ou "Avise o almoxarife". |
| F4-INICIO-02 | P3 | 3 | `/`, `apps/admin/src/pages/inicio-page.tsx:74-80` | "Cadastrar equipe" segue como única ação do Início do ADMIN com a equipe cadastrada e os primeiros passos concluídos. | Mostrar só enquanto houver um usuário ativo, ou trocar por "Ver painel". |
| F4-CONSIST-06 | P3 | 4 | Rodapés: assistentes (Nova entrada, Importar) contra editor de kit | "Cancelar" é `ghost` à esquerda nos assistentes e `outline` colado ao "Salvar kit" no editor. | Um padrão por tipo (`WizardFooter` e rodapé de formulário), registrado no §1.8. |
| F4-A11Y-03 | P3 | 4 | `layouts/sidebar-nav.tsx:57`, `features/almoxarifado/lib/contador-menu.ts:21` | Itens com contador: o texto visível "Alertas 4" vira o nome "Alertas, 4 abaixo do mínimo" (axe `label-content-name-mismatch`). Casos novos, além da busca e do menu da conta já registrados. | Nome começando pelo texto visível ("Alertas 4 abaixo do mínimo") ou `aria-describedby` para o sentido. |
| F4-A11Y-04 | P3 | 4 | `packages/ui/src/components/ui/table.tsx:34`; sem `rotulo` em `aba-acervo.tsx:81,174,259`, `aba-movimento.tsx:77,116,208,277`, `aba-inventario.tsx:116` | Regiões de tabela com o mesmo nome "Tabela com rolagem horizontal" (axe `landmark-unique` no painel em 390). | Passar `rotulo` como a aba Composição já faz. |
| F4-UI-04 | P3 | 7 | Início ("Ver" dos primeiros passos, `inicio-page.tsx:40-47`), links "Lote N", "Contagem N" e nome do kit nas listas, botões `sm` em 390 | Alvos abaixo de 40 px no toque fora do que já está registrado (24x40, 21 px de altura, 36 px). | `pointer-coarse:min-h-10` no link primário da linha do `DataList` e no `Button` `sm`. |
| F4-CONSIST-07 | P3 | 4 | `resumo-do-estoque.tsx:53` contra `painel-page.tsx:83` | A legenda do cartão "Abaixo do mínimo" difere entre Início e Painel ("...abaixo do mínimo" e "...abaixo do mínimo definido"); o código diz que são a mesma. | Uma constante só. |
| F4-UI-05 | P3 | 8 | 390: movimentação, entrada nova, etiquetas, painel, contagem; `aba-composicao.tsx:229` | 5 `straggler` e 1 `nested-cards` do detector renderizado. | `text-wrap: pretty` no texto de apoio; o `nested-cards` pode ficar. |
| F4-A11Y-05 | P3 | 3 | `/almoxarifado/unidades`, voltar do navegador da ficha | O filtro volta pela URL, mas o foco fica no `body`. | Junto do F4-A11Y-01: foco no h1 também em POP, ou de volta à linha de origem. |

## Método

- Skills: `impeccable` (critique, com o detector) e `heuristic-evaluation`, em duas avaliações isoladas como nas fases:
  - A: revisão de design por agente próprio, sobre as capturas F4 (todas as cenas em 1440 claro; 390 e escuro por amostra), o código, o mapa de IA, o glossário do `CONTEXT.md`, as críticas F0 a F3 e o `EVOLUCOES.md` para não repetir achados. Rubrica do `impeccable` (heurísticas, carga cognitiva, personas: almoxarife no balcão com leitor, atendente que responde "tem beca M azul?", ADMIN que confere tudo).
  - B: detector nas fontes e renderizado com sessão aberta (`--cdp`), mais Playwright com axe 4 em todas as rotas, três papéis, 1440 e 390/375 com toque, claro e escuro, e checagens que cruzam telas (números, busca, menu no celular, Sem acesso, 404, voltar com filtro, Esc em diálogos de módulos diferentes).
- Capturas: 208 em `docs/criticas/capturas/F4/` (`<papel>-<cena>-<largura>-<tema>.png`, página inteira), geradas por `scripts/capturas-geral.mjs` (novo): login; ADMIN em 34 cenas (todas as rotas, menu aberto, busca, 404); ALMOXARIFE em 7 (menu, Início, painel, inventários, contagem, kits, Sem acesso em usuários); ATENDENTE em 11 (menu, Início, variantes, kit, unidades, ficha, saldos, locais, painel e Sem acesso em movimentação e inventários). Diálogos e estados de erro e carregamento seguem nas capturas F0 a F3.
- Escritas bloqueadas por `context.route` (todo POST, PUT, PATCH e DELETE fora de `/api/auth`): nada foi gravado. Credenciais carregadas do `.env` dentro do processo, nunca impressas.
- Não verificado: leitor de tela real, leitor USB e câmera com etiqueta impressa, teclado virtual no iPhone; detector renderizado no tema escuro (o contraste do escuro foi pelo axe); contraste de hover e foco; abas internas do painel em 390 além de Acervo; diálogos pelos papéis ALMOXARIFE e ATENDENTE. A data "12/18/2026" nas capturas de Nova entrada e Importar vem do idioma do Chromium do Playwright no `input type="date"` (o script não define `locale`), não do app. A diferença "50 resultados" em Unidades contra "42 unidades" no envelhecimento do Painel parece de definição (baixadas e extraviadas) e não foi conferida no banco.
