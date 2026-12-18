# Arquitetura de informação do admin

Mapa do menu planejado por fase. Serve para as fases seguintes não improvisarem nomes, grupos e URLs. Só o que a fase entrega aparece no menu: item desabilitado ou "em breve" fica de fora (D-029). Cada fase acrescenta as entradas de `apps/admin/src/layouts/nav.ts` junto com a tela.

Base: `CONTEXT §2` (domínio e glossário), `CONTEXT §3` (insights) e o roteiro F1 a F10 do `INSTRUCTIONS §2`.

## Princípios

1. **Menu por tarefa, não por tabela.** Os grupos seguem como a equipe trabalha: cadastrar o que existe (catálogo), mexer no estoque (almoxarifado), conferir o todo (estoque), atender e entregar (locação), entender o negócio (insights) e administrar o sistema.
2. **Vocabulário do glossário.** Tipo de peça, modelo, grade, variante, unidade, condição, status, local, kit, movimento e inventário têm exatamente os nomes do `CONTEXT §2.1`. Condição e status nunca se misturam em um rótulo.
3. **Profundidade máxima de dois níveis no menu** (grupo e item). Abas dentro da tela cobrem o resto (ficha da unidade, por exemplo).
4. **Grupo recolhível aberto só na rota atual.** A seção sem rótulo (Início) fica sempre visível.
5. **O papel filtra o menu.** Item que o papel não pode abrir não aparece; a rota ainda assim nega com a página "Sem acesso" e a API nega com 403.
6. **URLs em pt-BR, minúsculas, sem acento, em kebab-case, no plural para listas.** Detalhe é `/<lista>/:id`; criação é modal (menos de 10 campos) ou `/<lista>/novo` (assistente, 10 ou mais). Filtros, busca, ordenação e página ficam na query string.
7. **Um nome por conceito.** O rótulo do menu, o título da página e o texto do botão de criar usam a mesma palavra ("Locais", "Novo local").

## Mapa por fase

Legenda de papéis: A = ADMIN, M = ALMOXARIFE, T = ATENDENTE.

### Sem grupo

| Item | URL | Papéis | Fase |
|---|---|---|---|
| Início | `/` | A M T | F0 (vazio), F3 (resumo do estoque em `StatCard`s acima dos primeiros passos, que recolhem quando concluídos) |

### Catálogo (F1)

Todos os papéis consultam. Escrever: ADMIN em tipos de peça, grades e kits; ADMIN e ALMOXARIFE em modelos e variantes (quem recebe peça nova cadastra modelo e cor). ATENDENTE só consulta.

| Item | URL | Papéis | Observação |
|---|---|---|---|
| Tipos de peça | `/catalogo/tipos` | A M T (editar: A) | rastreio, condição mínima, limiares de reavaliação |
| Grades | `/catalogo/grades` | A M T (editar: A) | tamanhos de cada grade |
| Modelos | `/catalogo/modelos` | A M T (editar: A M) | desenho de um tipo |
| Variantes | `/catalogo/variantes` | A M T (editar: A M) | modelo, tamanho e cor (o SKU); geração em lote |
| Kits | `/catalogo/kits` | A M T (editar: A) | composição da beca completa |

Telas de detalhe e criação (fora do menu): `/catalogo/kits/novo` (só A) e `/catalogo/kits/:id` (editor para A, leitura para M e T). `/catalogo` redireciona para `/catalogo/tipos`.

### Almoxarifado (F2)

Permissões em `PERMISSOES_ALMOXARIFADO` (shared): `lerEstoque` A M T; `lerEntradas` e `operar` A M; `baixar` A. O `ATENDENTE` não vê custo nem o lote.

| Item | URL | Papéis | Observação |
|---|---|---|---|
| Unidades | `/almoxarifado/unidades` | A M T | filtros por tipo, modelo, tamanho, cor, condição, status e local (baixadas escondidas por padrão); ficha em `/almoxarifado/unidades/:id` com linha do tempo, movimentos com motivo e foto; baixa só A |
| Saldos | `/almoxarifado/saldos` | A M T | totais por variante; detalhe em `/almoxarifado/saldos/:varianteId` com os baldes por condição, status e local |
| Movimentação | `/almoxarifado/movimentacao` | A M | operável só com leitor de código e Enter; lote por leitura (leitor USB ou câmera) |
| Entradas | `/almoxarifado/entradas` | A M | lista de lotes; nova entrada (compra ou acervo legado) em `/almoxarifado/entradas/nova`; importação por CSV em `/almoxarifado/entradas/importar`; detalhe do lote em `/almoxarifado/entradas/:id` |
| Locais | `/almoxarifado/locais` | A M T (editar: A M) | árvore livre de até 5 níveis, com painel do local |
| Fornecedores | `/almoxarifado/fornecedores` | A M | |
| Reavaliação | `/almoxarifado/reavaliacao` | A M | fila de peças que cruzaram um limiar de usos desde a última avaliação |
| Etiquetas | `/almoxarifado/etiquetas` | A M | impressão em lote de QR e código de barras (4 modelos de folha) |

`/almoxarifado` redireciona para `/almoxarifado/unidades`. Na F2 o menu tem 8 itens no grupo Almoxarifado (Saldos é novo no mapa). Com eles, todos os papéis passam a ver os grupos do menu recolhidos: a regra de recolhimento não mudou e a decisão do usuário está pendente (F2-SHELL-01, junto do F1-SHELL-01). Unidades e Saldos exportam CSV do filtro atual desde a F3.

### Estoque (F3, entregue)

Permissões em `PERMISSOES_ESTOQUE` (shared): `lerPainel` A M T; `lerCusto`, `contar` e `lerAlertas` A M; `aprovarContagem` A. O `ATENDENTE` não vê custo: no painel vê "Peças no acervo" no lugar de "Valor do acervo" (D-095).

| Item | URL | Papéis | Observação |
|---|---|---|---|
| Painel de estoque | `/estoque/painel` | A M T | cartões de resumo e abas por `?aba=`: **Composição** (`composicao`: becas completas montáveis, peça-gargalo, próximo patamar e "Por tamanho", com `kit`, `cor` e `recorte` na URL), **Acervo** (`acervo`: condição, tamanhos, envelhecimento e valor, este só A M), **Movimento** (`movimento`: paradas, fila de higienização e manutenção, perdas e baixas, com `mesesParadas` e `mesesPerdas`), **Inventário** (`inventario`: acuracidade, com `mesesAcuracidade`). Cada bloco com período, amostra e CSV |
| Inventários | `/estoque/inventarios` | A M (aprovar: A) | lista de contagens com filtro de status; "Nova contagem" em diálogo; detalhe em `/estoque/inventarios/:id` com as abas Contar (só aberta: por leitura e por quantidade), Divergências e Dados (`?aba=contar`, `divergencias`, `dados`) e as ações Encerrar, Reabrir, Aprovar (só A) e Cancelar |
| Alertas | `/estoque/alertas` | A M | variantes abaixo do estoque mínimo, com "Definir mínimo" em diálogo; o item do menu leva o contador em texto ("N abaixo do mínimo") |

`/estoque` redireciona para `/estoque/painel`. Com o grupo Estoque o menu tem 18 itens para o ADMIN, 17 para o ALMOXARIFE e 10 para o ATENDENTE (Início, Catálogo, Unidades, Saldos, Locais e Painel de estoque), conferidos em `layouts/nav.test.ts`; os três papéis seguem com os grupos recolhidos (D-103). Fora do menu, o catálogo ganhou "Estoque mínimo" no diálogo da variante e "Cor fixa" no editor de kit.

Pendente: o mesmo conceito aparece como "Inventários" (menu), "Nova contagem" (botão), "Contagem N" (detalhe) e "Inventário" (aba do painel), contra o princípio 7. A escolha de um nome só é decisão de glossário e está no EVOLUCOES (F3-SHELL-01).

### Locação (F5 a F9)

| Item | URL | Papéis | Fase |
|---|---|---|---|
| Disponibilidade | `/locacao/disponibilidade` | A M T | F5 |
| Pedidos | `/locacao/pedidos` | A T (ver: M) | F6; detalhe em `/locacao/pedidos/:id`, balcão em `/locacao/pedidos/novo` |
| Separação e devolução | `/locacao/operacao` | A M | F6 |
| Cobranças | `/locacao/cobrancas` | A T | F6 |
| Hoje | `/locacao/hoje` | A M T | F7 |
| Calendário | `/locacao/calendario` | A M T | F7 |
| Clientes | `/locacao/clientes` | A T | F8 |
| Turmas | `/locacao/turmas` | A T | F9; grade consolidada em `/locacao/turmas/:id` |

### Insights (F10)

| Item | URL | Papéis | Observação |
|---|---|---|---|
| Insights de locação | `/insights` | A | ocupação, demanda, atrasos, funil do portal; todo número mostra período e tamanho da amostra |
| Sugestão de compra | `/insights/compras` | A | a conta fica visível |

### Administração

| Item | URL | Papéis | Fase |
|---|---|---|---|
| Usuários | `/usuarios` | A | F0 |
| Configurações | `/configuracoes` | A | quando houver parâmetros (buffers, multa, textos do portal) |

## Menu da conta e ações globais

Fora do menu lateral, no cabeçalho: busca global (Ctrl+K), tema claro e escuro, e o menu da conta (nome, papel e e-mail, "Alterar senha", "Sair").

A busca global cresce por fase, sempre com o grupo "Ir para" (páginas do menu que o papel enxerga) e "Ações":

| Fase | Fontes acrescentadas |
|---|---|
| F0 | páginas do menu; alternar tema; sair |
| F1 | tipos de peça, modelos, variantes e kits |
| F2 | unidades por código, locais |
| F3 | nenhuma fonte nova (as três páginas do grupo Estoque entram pelo "Ir para", conforme o papel) |
| F6 | pedidos por número e por cliente |
| F8 | clientes |

## Como uma fase acrescenta uma entrada

1. Incluir o item em `SECOES_NAV` (`label`, `to`, `icon`, `papeis`, `end`, `tambem`) na seção do grupo; criar a seção se for a primeira tela do grupo.
2. Registrar a rota em `routes/app-router.tsx`, com `RequerPapel` quando restringir papéis.
3. Atualizar o teste `layouts/nav.test.ts` com o que o novo papel enxerga.
4. Se a URL mudar do que está aqui, corrigir este documento no mesmo commit.

## O que não entra no menu

- Itens "em breve" ou desabilitados.
- Telas de detalhe e de criação (chegam por link a partir da lista).
- Estados do pedido como itens separados: viram filtro da lista de pedidos.
- Realm do cliente: o portal é outro app (F8) e tem a própria navegação.
