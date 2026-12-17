# Contrato da API na F1 (como implementado no lote B)

Complementa o §4.5 de `F1.md` com o que de fato saiu do código. Base de consumo do admin (lotes D e E). Prefixo de todas as rotas: `/api/catalogo`. Só existem GET, POST e PATCH (nenhuma rota DELETE). Todas exigem token (401 sem ele).

## Convenções

- Erro: `{statusCode, code, message, details?}`, com `details = [{path, message}]` e `path` string com pontos (`itens.2.modeloId`). Nenhum código novo: `VALIDACAO` (400), `NAO_ENCONTRADO` (404), `CONFLITO` (409), `SEM_PERMISSAO` (403), `NAO_AUTENTICADO` (401).
- 404 só para o recurso da URL. Referência inválida no corpo (grade, tipo, modelo, tamanho inexistente ou fora da regra) é 400 `VALIDACAO` com `details` no caminho do campo. Conflito de estado (nome repetido, em uso, corrida) é 409 `CONFLITO`, com `details` quando há campo responsável. `conflito(mensagem, detalhes?)` agora aceita `details`.
- Corrida: as escritas usam transação serializável. O perdedor recebe 409 `CONFLITO` com a mensagem "Outra alteração aconteceu ao mesmo tempo. Tente de novo." e sem `details`. O cliente pode tentar de novo.
- Listas: `{data, meta: {page, pageSize, total, totalPages}}`. Query: `page` (padrão 1), `pageSize` (1 a 100, padrão 20), `q`, `sort`, `order` (`asc` padrão, `desc`). `sort` fora da lista do recurso dá 400 com `details[0].path = "sort"`. `q` é insensível a acento, caixa e espaços repetidos e busca pela coluna de chave. `ativo` aceita `'true'` ou `'false'`. Desempate sempre por `id`. Datas em ISO 8601.
- Texto é normalizado no servidor (espaços colapsados e aparados). Unicidade por chave: "Azul royal", "azul  ROYAL" e "AZUL ROYAL" são a mesma cor; "Único" e "unico" são o mesmo rótulo.
- Papéis: leitura para ADMIN, ALMOXARIFE e ATENDENTE. Escrita de grades, tipos e kits só ADMIN. Escrita de modelos e variantes: ADMIN e ALMOXARIFE. Sem permissão: 403 `SEM_PERMISSAO` (o papel é checado antes da validação do corpo).
- Ativo sem cascata: desativar um tipo não desativa seus modelos e variantes. O cliente calcula o "ativo efetivo" com o `ativo` do pai que vem em cada item (variante traz `modelo.ativo` e `tipoPeca.ativo`; modelo traz `tipoPeca.ativo`; tipo traz `grade.ativo`).

## Grades

`Grade = {id, nome, ativo, tamanhos: [{id, rotulo, ordem, medidaMin|null, medidaMax|null, totalVariantes}], totalTipos, criadoEm}`. Tamanhos sempre por `ordem` crescente.

| Rota | Escreve | Entrada | Sucesso | Falhas próprias |
|---|---|---|---|---|
| `GET /grades` | | `q`, `sort` (`nome`, `criadoEm`; padrão `nome`), `ativo` | `Paginado<Grade>` | |
| `GET /grades/:id` | | | `Grade` | 404 |
| `POST /grades` | ADMIN | `{nome, tamanhos: [{id?, rotulo, medidaMin, medidaMax}]}` (1 a 40 tamanhos; medidas `null` ou 1 a 300 cm; máxima >= mínima) | 201 `Grade` | 400 `tamanhos.N.rotulo` "Rótulo repetido"; 400 `tamanhos.N.medidaMax`; 409 `nome` |
| `PATCH /grades/:id` | ADMIN | `{nome?, ativo?, tamanhos?}` | `Grade` | 404; 400 `tamanhos.N.id` ("Tamanho de outra grade" ou "Tamanho repetido"); 409 `tamanhos` "O tamanho M tem variantes e não pode ser removido"; 409 `nome` |

`tamanhos` no PATCH substitui a lista por diferença de `id`: tamanho com `id` é mantido (e pode trocar de rótulo e posição, inclusive trocar rótulos entre duas linhas); sem `id` é criado; o que ficou de fora é removido (409 se tiver variantes, e a grade inteira permanece intacta). A posição na lista vira `ordem`.

## Tipos de peça

`TipoPeca = {id, nome, rastreio, gradeId, grade: {id, nome, ativo}, condicaoMinLocacao, limiaresReavaliacao: number[], prepDias, higienizacaoDias, ativo, totalModelos, totalVariantes, criadoEm}`.

| Rota | Escreve | Entrada | Sucesso | Falhas próprias |
|---|---|---|---|---|
| `GET /tipos` | | `q`, `sort` (`nome`, `rastreio`, `criadoEm`), `rastreio`, `gradeId`, `ativo` | `Paginado<TipoPeca>` | |
| `GET /tipos/:id` | | | `TipoPeca` | 404 |
| `POST /tipos` | ADMIN | `{nome, rastreio, gradeId, condicaoMinLocacao, limiaresReavaliacao, prepDias, higienizacaoDias}` (todos obrigatórios) | 201 | 400 `gradeId` ("Grade não encontrada" ou "A grade está inativa"); 400 `limiaresReavaliacao` (fora de ordem, repetido, QUANTIDADE com limiar); 409 `nome` |
| `PATCH /tipos/:id` | ADMIN | parcial dos mesmos campos + `ativo` | `TipoPeca` | 404; 400 `limiaresReavaliacao` depois de mesclar com o estado atual (ex.: mudar para QUANTIDADE sem esvaziar os limiares); 400 `gradeId` (nova grade inexistente ou inativa); 409 `gradeId` se o tipo já tem variantes; 409 `ativo` "Em uso nos kits ativos: X, Y. Desative ou altere os kits antes."; 409 `nome` |

`condicaoMinLocacao` aceita `NOVA`, `SEMINOVA`, `USADA`, `DESGASTADA` (`INSERVIVEL` dá 400). Limiares: até 5 inteiros de 1 a 999, crescentes; vazio permitido; só em `UNITARIO`. `prepDias` 0 a 30, `higienizacaoDias` 0 a 60. A grade só é validada (existir e estar ativa) quando o `gradeId` muda; um tipo cuja grade foi desativada continua editável.

## Modelos

`Modelo = {id, nome, descricao|null, ativo, tipoPeca: {id, nome, rastreio, ativo, gradeId}, totalVariantes, criadoEm}`. Descrição vazia vira `null`.

| Rota | Escreve | Entrada | Sucesso | Falhas próprias |
|---|---|---|---|---|
| `GET /modelos` | | `q`, `sort` (`nome`, `tipo`, `criadoEm`), `tipoPecaId`, `ativo` | `Paginado<Modelo>` | |
| `GET /modelos/:id` | | | `Modelo` | 404 |
| `POST /modelos` | ADMIN, ALMOXARIFE | `{tipoPecaId, nome, descricao}` (`descricao` string ou `null`, obrigatório no corpo) | 201 | 400 `tipoPecaId` ("Tipo de peça não encontrado" ou "O tipo de peça está inativo"); 409 `nome` (repetido no mesmo tipo) |
| `PATCH /modelos/:id` | ADMIN, ALMOXARIFE | parcial + `ativo` | `Modelo` | 404; 400 `tipoPecaId` (novo tipo inexistente ou inativo); 409 `tipoPecaId` se o modelo tem variante ou item de kit; 409 `ativo` "Em uso nos kits ativos: ..."; 409 `nome` |

## Variantes

`Variante = {id, cor, ativo, modelo: {id, nome, ativo}, tipoPeca: {id, nome, rastreio, ativo}, tamanho: {id, rotulo, ordem}, criadoEm}`. Não existe `GET /variantes/:id`.

| Rota | Escreve | Entrada | Sucesso | Falhas próprias |
|---|---|---|---|---|
| `GET /variantes` | | `q` (modelo, cor ou rótulo do tamanho), `sort` (`modelo`, `tamanho`, `cor`, `criadoEm`), `tipoPecaId`, `modeloId`, `tamanhoId`, `ativo` | `Paginado<Variante>` | |
| `POST /variantes/lote/previa` | ADMIN, ALMOXARIFE | `{modeloId, tamanhoIds, cores}` | 200 `{novas, existentes, combinacoes: [{tamanhoId, cor, existe}]}` (não grava) | as mesmas do lote |
| `POST /variantes/lote` | ADMIN, ALMOXARIFE | `{modeloId, tamanhoIds, cores}` | 201 `{criadas, existentes}` | 400 `modeloId` "Modelo não encontrado"; 400 `tamanhoIds.N` "Tamanho fora da grade do tipo de peça" (um detalhe por índice inválido; nada é gravado); 400 `tamanhoIds` "Tamanho repetido"; 400 `cores.N` "Cor repetida"; 400 `cores` "No máximo 200 variantes por vez"; 409 "O modelo está inativo" ou "O tipo de peça deste modelo está inativo" (sem `details`) |
| `PATCH /variantes/:id` | ADMIN, ALMOXARIFE | `{cor?, ativo?}` | `Variante` | 404; 409 `cor` (já existe para o modelo e o tamanho) |

Ordenação padrão: nome do modelo, `ordem` do tamanho, cor. `sort=tamanho` e `sort=cor` colocam o campo pedido primeiro e mantêm os demais como desempate. O lote é idempotente: o que já existe pela chave da cor fica como está (a grafia original é mantida) e entra em `existentes`. Duas chamadas simultâneas iguais podem terminar uma em 201 e outra em 409 "Tente de novo", sempre com o conjunto final exato e sem duplicata. A prévia aplica as mesmas validações do lote, inclusive 409 para modelo ou tipo inativo.

## Kits

`Kit = {id, nome, descricao|null, ativo, itens: [{id, ordem, tipoPeca: {id, nome, rastreio, ativo, condicaoMinLocacao}, modelo: {id, nome, ativo}|null, qtd, obrigatorio, regraCor, condicaoMin|null}], criadoEm, atualizadoEm}`. As listas também trazem os itens. O `id` do item não é referência estável: toda gravação de `itens` substitui todos.

| Rota | Escreve | Entrada | Sucesso | Falhas próprias |
|---|---|---|---|---|
| `GET /kits` | | `q`, `sort` (`nome`, `criadoEm`), `ativo` | `Paginado<Kit>` | |
| `GET /kits/:id` | | | `Kit` | 404 |
| `POST /kits` | ADMIN | `{nome, descricao, itens: [{tipoPecaId, modeloId|null, qtd (1 a 20), obrigatorio, regraCor, condicaoMin|null}]}` (1 a 20 itens) | 201 `Kit` | ver abaixo |
| `PATCH /kits/:id` | ADMIN | `{nome?, descricao?, ativo?, itens?}` | `Kit` | 404; as mesmas |

Falhas de POST e PATCH:

- 400 `itens` "O kit precisa de pelo menos um item obrigatório" (e `itens` "Adicione pelo menos um item" para lista vazia). Ficam na raiz da lista, não em um item.
- 400 `itens.N.modeloId` "Item repetido: junte em um só e aumente a quantidade"; 400 `itens.N.modeloId` "Este tipo de peça já tem um item com qualquer modelo".
- 400 `itens.N.qtd` fora de 1 a 20.
- 400 `itens.N.tipoPecaId` "Tipo de peça não encontrado"; 400 `itens.N.modeloId` "Modelo não encontrado" ou "O modelo não é deste tipo de peça".
- 400 `itens.N.condicaoMin` "Não pode ser menos exigente que a do tipo (Usada)" (o rótulo é o da condição mínima do tipo).
- 409 `itens.N.tipoPecaId` "O tipo de peça está inativo" e 409 `itens.N.modeloId` "O modelo está inativo": vale quando o kit resultante fica ativo (criação, `itens` novos com kit ativo, ou ativar um kit). Kit inativo pode ser gravado com tipo ou modelo inativo. Mensagem do 409: "Um kit ativo só pode usar tipos de peça e modelos ativos".
- 409 `nome`.

`PATCH` só de `nome` ou `descricao` preserva os itens. `{ativo: true}` sem `itens` confere os itens já gravados (409 se algum tipo ou modelo está inativo). `itens` presente substitui todos, com `ordem` igual à posição.

## Consultas

| Rota | Resposta |
|---|---|
| `GET /resumo` | `{grades, tipos, modelos, variantes, kits}`: inteiros, só registros ativos |
| `GET /busca?q=` | `{tipos: [{id, nome}], modelos: [{id, nome, tipo}], variantes: [{id, rotulo, modeloId}], kits: [{id, nome}]}`: até 5 de cada, só ativos, sem acento nem caixa. `rotulo` é "Modelo · Tamanho · Cor". `q` com menos de 2 caracteres (depois de aparado) ou mais de 60: 400 `q` |
| `GET /cores?q=` | `{data: string[]}`: até 50 cores já usadas em variantes (ativas ou não), ordenadas por chave, uma grafia por chave (a da variante mais antiga). `q` opcional |

## Seed

`pnpm db:seed` roda o catálogo de exemplo só com `SEED_CATALOGO_EXEMPLO=true` (3 grades, 5 tipos, 5 modelos, 25 variantes, 2 kits). Cria o que falta pela chave do nome e nunca altera registro existente.

## O que muda para o admin

- Reordenar tamanhos e itens de kit é só mandar a lista na nova ordem.
- Os caminhos de `details` seguem o formato do formulário (`tamanhos.2.rotulo`, `itens.0.qtd`, `itens`), então `aplicarErrosDoServidor` com prefixos `tamanhos.` e `itens.` cobre tudo. Os 409 com campo responsável usam `nome`, `cor`, `gradeId`, `tipoPecaId`, `ativo`, `tamanhos`, `itens.N.tipoPecaId` e `itens.N.modeloId`.
- 409 sem `details` existe para modelo ou tipo inativo no lote de variantes e para a corrida "Tente de novo": mostrar `message` em toast.
