# Contrato da API na F2 (como implementado no lote B)

Complementa o §4.11 de `F2.md` com o que de fato saiu do código. Base de consumo do admin (lote D). Prefixo das rotas do almoxarifado: `/api/almoxarifado`. Só existem GET, POST e PATCH (nenhuma rota PUT ou DELETE). Todas exigem token (401 sem ele), exceto a leitura de foto por URL assinada.

Papéis nas tabelas: A = `ADMIN`, M = `ALMOXARIFE`, T = `ATENDENTE`. O papel é checado antes da validação do corpo (403 antes de 400).

## Convenções

- Erro: `{statusCode, code, message, details?}`, com `details = [{path, message}]` e `path` string com pontos. Nenhum código novo: `VALIDACAO` (400, e também 413 e 415), `NAO_AUTENTICADO` (401), `SEM_PERMISSAO` (403), `NAO_ENCONTRADO` (404, só para o recurso da URL), `CONFLITO` (409).
- Corrida e tempo esgotado: o perdedor de uma serialização recebe 409 `CONFLITO` "Outra alteração aconteceu ao mesmo tempo. Tente de novo." (sem `details`); o cliente pode repetir.
- Listas paginadas: `{ data, meta: { page, pageSize, total, totalPages } }` (o mesmo envelope da F1; o `{data, total, page, limit}` do plano não foi adotado). Query: `page`, `pageSize` (1 a 100), `q`, `sort`, `order`. `GET /locais` devolve `{ data }` sem paginação (árvore inteira).
- Datas e instantes em ISO 8601. `data` de lote e `adquiridaEm` são `YYYY-MM-DD`. Dinheiro sempre em centavos (inteiro); `null` é "sem custo".
- Texto normalizado no servidor; unicidade por chave de texto (sem acento, caixa e espaços repetidos).

## Rotas

| Método e rota | Papéis | Corpo ou query | Resposta | Erros próprios |
|---|---|---|---|---|
| `GET /locais` | A M T | `ativo?` | `{ data: Local[] }` (árvore inteira, achatada com `caminho` e `nivel`) | |
| `POST /locais` | A M | `{ paiId, nome, tipo }` | 201 `Local` | 400 `paiId` (não existe); 409 `nome` (irmão com o mesmo nome); 409 `paiId` (pai inativo ou passaria de 5 níveis) |
| `PATCH /locais/:id` | A M | parcial `{ nome, tipo, paiId, ativo }` | `Local` | 409 `nome`; 409 `paiId` (ciclo, pai inativo, nível); 409 `ativo` (há estoque no ramo) |
| `GET /fornecedores` | A M | lista + `ativo?` | `Paginado<Fornecedor>` | |
| `POST /fornecedores` | A M | `{ nome, contato }` | 201 `Fornecedor` | 409 `nome` |
| `PATCH /fornecedores/:id` | A M | parcial `{ nome, contato, ativo }` | `Fornecedor` | 409 `nome` |
| `GET /lotes` | A M | `q`, `sort` (`numero`, `data`, `criadoEm`), `tipo`, `fornecedorId` | `Paginado<LoteResumo>` | |
| `GET /lotes/:id` | A M | | `Lote` | 404 |
| `POST /lotes` | A M | `criarLoteSchema` | 201 `Lote` | abaixo |
| `POST /lotes/importacao/previa` | A M | corpo `text/csv`, campos do lote na query | 200 `PreviaImportacao` | 400 `arquivo` (vazio, sem cabeçalho, mais de 2000 linhas); 413 (acima de 1 MB); 415 (corpo que não é `text/csv`) |
| `POST /lotes/importacao` | A M | corpo `text/csv`, campos do lote na query | 201 `Lote` | 400 `arquivo` e `linhas.<n>.<coluna>`; 409 `arquivo` (já importado) |
| `GET /unidades` | A M T | `listarUnidadesQuerySchema` | `Paginado<UnidadeResumo>` | |
| `GET /unidades/por-codigo/:codigo` | A M T | | `UnidadeResumo` | 404 |
| `GET /unidades/:id` | A M T | | `Unidade` (sem `custo` e `lote` para T) | 404 |
| `GET /unidades/:id/movimentos` | A M T | `page`, `pageSize`, `comFotos?` | `Paginado<Movimento>` (mais novo primeiro) | 404 |
| `GET /saldos` | A M T | `listarSaldosQuerySchema` | `Paginado<SaldoDaVariante>` | |
| `GET /saldos/:varianteId` | A M T | | `SaldoDetalhe` | 404 (variante não existe ou é de tipo `UNITARIO`) |
| `GET /saldos/:varianteId/movimentos` | A M T | `page`, `pageSize` | `Paginado<Movimento>` | 404 |
| `GET /movimentos` | A M | `listarMovimentosQuerySchema` | `Paginado<Movimento>` | |
| `POST /movimentos` | A M | `movimentarSchema` (união por `tipo`) | 201 `{ operacaoId, movimentos }` | abaixo |
| `POST /baixas` | A | `baixarSchema` | 201 `{ operacaoId, movimentos }` | abaixo |
| `GET /resumo` | A M T | | `ResumoAlmoxarifado` | |
| `GET /busca` | A M T | `q` (2 a 40 caracteres) | `BuscaAlmoxarifado` (até 5 de cada) | 400 `q` |
| `POST /api/arquivos/fotos` | A M | corpo bruto `image/jpeg`, `image/png` ou `image/webp`, até 2 MB | 201 `FotoEnviada` | 400 `arquivo` (vazio, acima de 2 MB, bytes não batem com o tipo); 413; 415 |
| `GET /api/arquivos/:id/conteudo` | público com assinatura | `exp`, `sig` na query | stream da imagem | 404 (assinatura inválida, vencida ou arquivo inexistente) |

`POST /movimentos` com `AJUSTE_INVENTARIO`, `ENTRADA_*` ou `BAIXA` é 400 pelo próprio schema (a baixa tem rota própria, só ADMIN).

## Leitura de estoque

- `GET /unidades`: sem `status`, a lista exclui `BAIXADA`; `status=BAIXADA` mostra as baixadas. `localId` inclui os descendentes. `reavaliacao=true` devolve só as pendentes (ordenação padrão por usos, maior primeiro). `q` procura em código, modelo e cor. `codigos` (separados por vírgula, até 100) serve à tela de etiquetas. Filtros: `tipoPecaId`, `modeloId`, `tamanhoId`, `cor`, `condicao`, `status`, `localId`, `loteId`. `sort`: `codigo`, `modelo`, `condicao`, `status`, `usos`, `adquiridaEm`, `atualizadoEm`.
- `UnidadeResumo = { id, codigo, condicao, status, usos, local: {id, caminho}|null, variante, reavaliacao: {pendente, limiar|null}, adquiridaEm, atualizadoEm }`. `Unidade` soma `usosNaUltimaAvaliacao`, `limiaresReavaliacao`, `totalMovimentos`, `totalFotos`, e (só A e M) `custo` e `lote`.
- `GET /saldos` lista variantes de tipo `QUANTIDADE` (todas as ativas, com zeros; `comSaldo=true` esconde as zeradas). `SaldoDaVariante = { variante, emEstoque, porCondicao, fora: {EM_USO, HIGIENIZACAO, MANUTENCAO}, locais }`. `SaldoDetalhe` traz as linhas por condição e local e as de fora.
- `temEstoque` (no `TipoPeca` do catálogo) significa: o tipo já teve algum movimento, de qualquer variante. Não é "tem peça agora". Com `temEstoque = true`, `PATCH /api/catalogo/tipos/:id` com `rastreio` diferente dá 409 `CONFLITO` com `details.rastreio` ("Já existe estoque deste tipo. O rastreio não pode mais mudar.").

## Entrada por lote (`POST /lotes`)

Corpo: `{ tipo: 'COMPRA'|'LEGADO', data, fornecedorId|null, obs|null, itens: [{ varianteId, rastreioEsperado, condicao, localId, qtd, custoUnit|null, codigos|null, corrigeBaixaId|null }] }`, de 1 a 100 itens.

- `rastreioEsperado` é obrigatório em cada item: o rastreio que a tela viu ao montar o item. Diferente do atual no momento da entrada, 409 `itens.N.varianteId` (o controle da peça mudou).
- `COMPRA`: `fornecedorId` opcional (fornecedor ativo); `codigos` não é aceito (400 `itens.N.codigos`). `LEGADO`: sem fornecedor; `codigos` só em item `UNITARIO`; código no formato reservado do sistema é 400 `itens.N.codigos.M`.
- Limites: item `UNITARIO` até 500 unidades; item `QUANTIDADE` até 5000; lote até 2000 unidades (400 `itens`).
- Paths de erro: 400 `itens.N.varianteId` (não existe), 409 `itens.N.varianteId` (variante ou tipo inativo), 400 ou 409 `itens.N.localId`, 409 `itens.N.codigos.M` (código já usado por outra unidade), 400 `fornecedorId`, 409 `itens.N.corrigeBaixaId`.
- **Correção de baixa (RA-05):** só em lote `LEGADO`, `corrigeBaixaId` = id de um movimento `BAIXA` da mesma variante. Em `UNITARIO`, `qtd` tem de ser 1. Em `QUANTIDADE`, `qtd` vai de 1 até a quantidade da baixa (acima disso, 409 `itens.N.qtd`). Uma correção por baixa: a segunda tentativa é 409 `itens.N.corrigeBaixaId`. O movimento de entrada grava `origemRef = 'baixa:<id>'`; a unidade nova recebe código novo (o da baixada nunca volta).
- Resposta: 201 `Lote = LoteResumo + itens[{ id, ordem, variante, rastreio, condicao, local, qtd, custoUnit }]`. O admin segue para o detalhe, de onde saem as etiquetas.

## Importação por CSV (dois passos)

Os dois passos usam a mesma validação (`ImportacaoService.analisar`). Corpo `Content-Type: text/csv` (UTF-8; o admin já converte). Query: `tipo` (`COMPRA`|`LEGADO`), `data`, `fornecedorId?`, `localPadraoId?`, `obs?`, `arquivoNome?`.

1. `POST /lotes/importacao/previa`: não grava. Devolve `PreviaImportacao = { hash, totalLinhas, validas, invalidas, resumo: {itens, unidades, pecasEmSaldo, custoTotal|null}, jaImportado: {loteId, numero, em}|null, problemasGerais: string[], linhas: [{ numero, situacao: 'ok'|'erro', erros: [{coluna, mensagem}], rotulo, condicao, quantidade, codigo, local, custo }] }`. As linhas trazem todas as com erro (até 200) e as 50 primeiras válidas; `numero` é a linha do arquivo (o cabeçalho é a 1). `problemasGerais` cobre coluna desconhecida, repetida ou faltando, limite de 100 itens e de 2000 unidades, fornecedor e local padrão inválidos. A prévia nunca falha por linha ruim: devolve `200` com as linhas em erro.
2. `POST /lotes/importacao`: revalida tudo e grava tudo ou nada.
   - Qualquer problema: 400 `VALIDACAO` com `details` `[{ path: 'linhas.<numero>.<coluna>', message }]` (até 200) e, para problemas gerais, `path: 'arquivo'`. Nada é gravado.
   - Arquivo já importado (hash do texto normalizado: sem BOM, CRLF igual a LF, sem linhas em branco no fim): 409 `CONFLITO` com `details: [{ path: 'arquivo', message: 'Este arquivo já foi importado no lote 7, em 12/01/2027.' }]`. Dois envios simultâneos: o índice único decide, o segundo recebe o mesmo 409 (mensagem "Este arquivo já foi importado.").
   - Sucesso: 201 `Lote`.
3. O `rastreioEsperado` de cada item é preenchido pelo servidor com o rastreio atual do tipo no momento da análise e conferido de novo dentro da transação da entrada: mudança de rastreio entre a análise e a gravação vira 409 `itens.N.varianteId` (o controle da peça mudou), nunca uma entrada no modo errado.
4. Colunas: `tipo`, `modelo`, `tamanho`, `cor` (obrigatórias); `condicao`, `quantidade`, `codigo`, `local`, `custo` (opcionais); apelidos `qtd`, `custo unitario`, `tipo de peca`. Separador `;`, `,` ou tabulação. `local` é o caminho com `>` a partir da raiz ("Sala do acervo > Arara A"). A importação não cria tipo, modelo, variante nem local.

## Movimentos e baixas

`movimentarSchema` é uma união pelo campo `tipo` (`SAIDA`, `RETORNO`, `TRANSFERENCIA_LOCAL`, `MUDANCA_CONDICAO`, `RESTAURACAO`, `ENVIO_HIGIENIZACAO`, `RETORNO_HIGIENIZACAO`, `ENVIO_MANUTENCAO`, `RETORNO_MANUTENCAO`, `EXTRAVIO`). Todos levam `unidades: string[]` (até 200) e/ou `saldos: [{ varianteId, condicao, statusDe, localDeId|null, qtd }]` (até 50 baldes; `localDeId` só com `statusDe = DISPONIVEL`), pelo menos um alvo. Campos por tipo: `destino` (saída e retorno), `localParaId`, `condicaoPara`, `motivo`, `fotoIds` (até 3). `baixarSchema`: alvos + `motivoBaixa` (`DESGASTE`, `AVARIA`, `EXTRAVIO`, `VENDA`, `DOACAO`), `motivo`, `fotoIds`. A operação é tudo ou nada.

Paths de `details`: erro de uma peça aponta a peça, e a mensagem cita o campo; erro de campo só tem o path do campo quando o parâmetro **faltou** no corpo.

- Peça que não aceita o pedido (transição ou condição não permitida, saldo insuficiente): **409** em `unidades.N` (a N-ésima unidade do corpo) ou `saldos.N` (o N-ésimo balde), com a mensagem citando o campo, por exemplo "B0000018 está Em uso: só pode retornar ou ser dada como extraviada.". Dentro do balde há ainda `saldos.N.qtd` (saldo insuficiente, 409) e `saldos.N.localDeId` (local de origem inexistente, 400).
- Peça que não existe, é de outro rastreio ou variante inexistente: **400** em `unidades.N` ou `saldos.N`.
- Parâmetro que faltou no corpo (`destino`, `condicaoPara`, `localParaId`, `motivoBaixa`, `motivo` obrigatório): **400** no path do campo. `localParaId` que não existe é 400; inativo, 409.
- `fotoIds` (tipo que não aceita fotos) e `fotoIds.N` (foto inexistente ou de outro usuário): 400.
- Com falhas dos dois tipos na mesma operação, vale o 400. Nada é gravado.

Regras de domínio relevantes ao admin: `NOVA` vira `SEMINOVA` só no primeiro retorno de uso; a condição não melhora sem `RESTAURACAO`; "condição mantida" (mesma condição em `MUDANCA_CONDICAO`) vale só para `UNITARIO` e tira a peça da fila de reavaliação; `BAIXADA` não sai mais; peça extraviada só é baixada por `EXTRAVIO`.

## Fotos e URLs assinadas

- Envio: `POST /api/arquivos/fotos` com o corpo bruto da imagem (sem multipart). Resposta `FotoEnviada = { id, url, tipoMime, tamanhoBytes }`. O `id` entra em `fotoIds` do movimento (até 3). O admin reduz a imagem no navegador (lado maior 1600 px, JPEG 0,82) antes de enviar. Só `MUDANCA_CONDICAO`, `RESTAURACAO`, `ENVIO_MANUTENCAO` e `BAIXA` aceitam fotos.
- Leitura: as respostas de movimento trazem `fotos: [{ id, url }]` com `url = /api/arquivos/<id>/conteudo?exp=<epoch em segundos>&sig=<hmac sha256 em hex>`, válida por 15 minutos. A rota é pública de propósito (o `<img>` não manda o cabeçalho de autorização): vale a assinatura. Assinatura inválida, vencida, query malformada ou arquivo inexistente dão o mesmo 404. Resposta com `Content-Type` do registro, `Cache-Control: private, max-age=600`, `X-Content-Type-Options: nosniff` e `Content-Disposition: inline`.
- A URL vence: o admin não deve guardá-la em estado de longa duração; ao recarregar a lista, vêm URLs novas.

## Exemplos

Criar lote de compra:

```
POST /api/almoxarifado/lotes
{ "tipo": "COMPRA", "data": "2026-12-01", "fornecedorId": "<uuid>", "obs": null,
  "itens": [{ "varianteId": "<uuid>", "rastreioEsperado": "UNITARIO", "condicao": "NOVA",
              "localId": "<uuid>", "qtd": 6, "custoUnit": 18000, "codigos": null,
              "corrigeBaixaId": null }] }
201 { "id": "<uuid>", "numero": 4, "tipo": "COMPRA", "data": "2026-12-01", "itens": [ ... ], ... }
```

Importar com prévia:

```
POST /api/almoxarifado/lotes/importacao/previa?tipo=LEGADO&data=2026-12-01
Content-Type: text/csv
tipo;modelo;tamanho;cor;condicao;quantidade;codigo;local;custo
Beca;Beca tradicional de cetim;M;Preto;Usada;1;AC-0500;Sala do acervo > Arara A;
200 { "hash": "...", "totalLinhas": 1, "validas": 1, "invalidas": 0, "jaImportado": null,
      "problemasGerais": [], "linhas": [ { "numero": 2, "situacao": "ok", ... } ], ... }

POST /api/almoxarifado/lotes/importacao?tipo=LEGADO&data=2026-12-01   (mesmo corpo)
201 Lote
(de novo) 409 { "code": "CONFLITO", "details": [{ "path": "arquivo", "message": "Este arquivo já foi importado no lote 5, em 01/12/2026." }] }
```

Movimento com erro de peça:

```
POST /api/almoxarifado/movimentos
{ "tipo": "SAIDA", "destino": "EM_USO", "unidades": ["<uuid>"] }
409 { "code": "CONFLITO", "details": [{ "path": "unidades.0", "message": "B0000018 está Em uso: só pode retornar ou ser dada como extraviada." }] }
```
