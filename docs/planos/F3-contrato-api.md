# Contrato da API na F3 (como implementado no lote B)

Complementa o §4.4 de `F3.md` com o que de fato saiu do código (lotes B1 a B10 e as correções da revisão pós-B6). Base de consumo do admin (lote D). Prefixo das rotas novas: `/api/estoque`. Só GET e POST nas rotas novas (nenhuma PUT, PATCH ou DELETE). Todas exigem token (401 sem ele).

Papéis: A = `ADMIN`, M = `ALMOXARIFE`, T = `ATENDENTE`. O papel é checado antes da validação (403 antes de 400). Os papéis de cada rota vêm de `PERMISSOES_ESTOQUE` do shared:

| Permissão | Papéis | Uso |
|---|---|---|
| `lerPainel` | A M T | montáveis, painel, exportações de unidades e saldos |
| `lerCusto` | A M | `GET /painel/valor`, `valorAcervo` do resumo, `custo` das perdas, colunas de custo e lote no CSV de unidades |
| `contar` | A M | todas as rotas de contagem, menos aprovar |
| `aprovarContagem` | A | `POST /contagens/:id/aprovar` |
| `lerAlertas` | A M | `GET /alertas` |

## Convenções

- Erro: `{statusCode, code, message, details?}`, como na F1 e na F2. **Nenhum código novo** (D-074): `VALIDACAO` (400), `NAO_AUTENTICADO` (401), `SEM_PERMISSAO` (403), `NAO_ENCONTRADO` (404, só para o recurso da URL), `CONFLITO` (409).
- Corrida: as escritas da contagem rodam em transação serializável com nova tentativa; esgotadas as tentativas, 409 "Outra alteração aconteceu ao mesmo tempo. Tente de novo." sem `details`.
- Listas paginadas no envelope `{ data, meta: { page, pageSize, total, totalPages } }`. Query comum: `page`, `pageSize` (1 a 100), `q`, `sort`, `order`.
- Instantes em ISO 8601; datas de calendário `YYYY-MM-DD`; dinheiro em centavos (inteiro).
- Percentuais do painel em pontos percentuais (`97.5`, não `0.975`).

## Rotas

| Método e rota | Papéis | Corpo ou query | Resposta | Erros próprios |
|---|---|---|---|---|
| `GET /contagens` | A M | `q`, `status?`, `sort` (`numero`, `abertaEm`), `order` | `Paginado<ContagemResumo>` | |
| `POST /contagens` | A M | `{ localId \| null, tipoPecaId \| null, cega = true, obs? }` | 201 `Contagem` | 400 `localId` (os dois nulos; local não existe); 400 `tipoPecaId` (não existe); 409 `localId` (local inativo, sobreposição com contagem aberta ou em revisão, escopo grande demais); 409 `tipoPecaId` (inativo) |
| `GET /contagens/:id` | A M | | `Contagem` | 404 |
| `GET /contagens/:id/itens` | A M | `page`, `pageSize`, `q?`, `situacao?`, `rastreio?`, `localId?` | `Paginado<ItemContagem>` | 404; 400 `situacao` na cega aberta |
| `GET /contagens/:id/relatorio.csv` | A M | | `text/csv` | 404; 409 `status` (aberta e cega) |
| `POST /contagens/:id/leituras` | A M | `{ localId, codigos: 1..50 }` (sem repetição) | 200 `ResultadoLeituras` | 409 `status`; 400 `localId` (não existe); 409 `localId` (fora do escopo, inativo); 400 `codigos.N` (não existe); 409 `codigos.N` (baixada, outro tipo) |
| `POST /contagens/:id/leituras/remover` | A M | `{ unidadeIds: 1..50 }` | 200 `Contagem` | 409 `status`; 400 `unidadeIds.N` ("Esta peça não foi lida") |
| `POST /contagens/:id/quantidades` | A M | `{ itens: [{ varianteId, condicao, localId, qtdContada }] }` (1..100, sem linha repetida) | 200 `Contagem` | 409 `status`; 400 `itens.N.varianteId` (não existe, tipo com etiqueta); 400 `itens.N.localId` (não existe); 409 `itens.N.varianteId` (outro tipo); 409 `itens.N.localId` (fora do escopo, inativo) |
| `POST /contagens/:id/encerrar` | A M | `{ naoContadosComoZero = false }` | 200 `Contagem` | 409 `status`; 409 `naoContadosComoZero` ("Faltam 4 baldes sem contagem: ...") |
| `POST /contagens/:id/reabrir` | A M | | 200 `Contagem` | 409 `status` |
| `POST /contagens/:id/cancelar` | A M | `{ motivo }` | 200 `Contagem` | 409 `status`; 400 `motivo` |
| `POST /contagens/:id/aprovar` | A | | 200 `ResultadoAprovacao` | 409 `status`; 409 `itens.N` (caso 15, local de destino inativo) |
| `GET /montaveis` | A M T | `kitId?`, `cor?` (até 40) | `{ data: MontaveisDoKit[] }` | 400 `kitId`, `cor` |
| `GET /alertas` | A M | `page`, `pageSize`, `q?`, `tipoPecaId?` | `Paginado<AlertaMinimo>` | |
| `GET /painel/resumo` | A M T | | `ResumoEstoque` | |
| `GET /painel/condicao` | A M T | | `BlocoCondicao` | |
| `GET /painel/envelhecimento` | A M T | | `BlocoEnvelhecimento` | |
| `GET /painel/tamanhos` | A M T | | `BlocoTamanhos` | |
| `GET /painel/valor` | A M | | `BlocoValor` | |
| `GET /painel/paradas` | A M T | `meses?` (1 a 36, padrão 6) | `BlocoParadas` | 400 `meses` |
| `GET /painel/fila` | A M T | | `BlocoFila` | |
| `GET /painel/acuracidade` | A M T | `meses?` (1 a 36, padrão 12) | `BlocoAcuracidade` | 400 `meses` |
| `GET /painel/perdas` | A M T | `meses?` (1 a 36, padrão 12) | `BlocoPerdas` | 400 `meses` |
| `GET /api/almoxarifado/unidades/exportar` | A M T | os filtros de `GET /unidades` | `text/csv` | 409 `q` (mais de 20 000 linhas) |
| `GET /api/almoxarifado/saldos/exportar` | A M T | os filtros de `GET /saldos` | `text/csv` | 409 `q` (mais de 20 000 linhas) |

Catálogo (rotas existentes): `PATCH /api/catalogo/variantes/:id` aceita `estoqueMinimo: int 0..100000 | null` (A M); `POST` e `PATCH /api/catalogo/kits` aceitam `corFixa` por item (A), com 400 `itens.N.corFixa` quando a regra é `POR_TURMA` e 409 `itens.N.corFixa` quando nenhuma variante candidata do item tem essa cor.

As rotas `exportar` e `relatorio.csv` são declaradas no controller antes de `/:id` e `/:varianteId`.

## Schemas (shared, `packages/shared/src/estoque/`)

### Contagem

```ts
ContagemResumo = {
  id, numero, status: 'ABERTA' | 'EM_REVISAO' | 'APROVADA' | 'CANCELADA',
  escopo: { local: { id, caminho } | null, tipoPeca: { id, nome } | null },
  cega, abertaEm, abertaPor: { id, nome },
  progresso?: Progresso,          // ausente na cega aberta
  divergencias?: number,          // itens fora de OK; ausente na cega aberta e sem classificação
}
Contagem = ContagemResumo & {
  obs, progresso: Progresso,
  resumo?: Record<Situacao, number>,   // ausente na cega aberta
  encerradaEm, aprovadaEm, aprovadaPor, canceladaEm, canceladaPor, motivoCancelamento,
  operacaoAjusteId,
}
Progresso = {
  unidadesLidas, baldesContados,
  encontrados?,                         // ausente na cega aberta (F3-REV-04)
  unidadesEsperadas?, baldesEsperados?, // ausentes na cega aberta
  unidadesEsperadasLidas?, baldesEsperadosContados?, // só as esperadas; ausentes na cega aberta
  unidadesEncontradas?, baldesEncontrados?,          // fora do previsto; ausentes na cega aberta
}
ItemContagem = {
  id, origem?: 'ESPERADO' | 'ENCONTRADO', rastreio, variante: VarianteDoEstoque,
  unidade: { id, codigo } | null, condicao,
  local?: { id, caminho } | null, localContado: { id, caminho } | null,
  qtdSistema?, qtdContada: number | null,
  contadoEm, contadoPor,   // nulos no zero posto ao encerrar: ninguém contou (F3-EXPORTAR-03)
  situacao?: 'OK' | 'FALTA' | 'SOBRA' | 'LOCAL' | 'PENDENCIA' | 'ALTERADO',
  divergencia?: number | null, texto?: string | null,
}
ResultadoLeituras = { lidas: [{ codigo, unidadeId, situacao? }] }
ResultadoAprovacao = {
  contagem: Contagem,
  movimentos: { faltas, sobras, transferencias },
  foraDoAjuste: { alterados, pendencias },
}
```

Regras do que aparece:

- **Cega aberta** (`status = ABERTA` e `cega = true`), para todos os papéis: sem `qtdSistema`, `situacao`, `divergencia`, `resumo`, `divergencias`, denominadores do progresso e `encontrados`; `ContagemResumo` sem `progresso`. Nas unidades, `GET /itens` omite `origem` e `local` (diriam se a peça lida era esperada e onde o sistema a tinha) e só lista as lidas; o filtro `localId` usa o local contado. Filtro `situacao` é 400. `relatorio.csv` é 409. A leitura responde só `{ codigo, unidadeId }`.
- **Aberta e não cega** (7b): unidade esperada ainda não lida e balde ainda não contado saem **sem `situacao`** e ficam fora do `resumo`. Exceção: se já houve movimento do alvo depois da marca, saem `ALTERADO` (e entram no `resumo`). O que já foi lido ou contado sai classificado contra o estado atual.
- **Em revisão**: todo item tem `situacao`, classificada na hora contra o estado atual.
- **`qtdSistema` e `local`** (F3-INVENTARIO-02): com `situacao`, `qtdSistema` é a quantidade contra a qual a `divergencia` foi calculada (a de agora; na aprovada, a gravada), e sem `situacao` é a do retrato. `local` é onde o sistema tinha a peça: o do retrato, ou, na unidade encontrada, o local dela na hora da leitura. O filtro `localId` fora da cega aberta acha a unidade encontrada também por esse local.
- **Aprovada**: `situacao`, `divergencia` e `texto` são os gravados na aprovação (colunas `situacao`, `texto` e `caso` de `contagem_item`, migration 0011). O texto não é regerado depois: um movimento posterior da peça não muda o que a contagem aprovada mostra. `caso` (linha da tabela do §2.4) fica só no banco, para auditoria.
- `texto` só existe em `PENDENCIA` e `ALTERADO` (CHECK `contagem_item_texto`); nos demais é `null`.
- **Marca e ALTERADO** (D-091): a marca do item é o `max(seq)` de quando foi lido ou contado (ou o da abertura, se não foi). Balde sem linha em `saldo` no momento da contagem fica com a marca da abertura (F3-REV-01): qualquer movimento nele depois da abertura o deixa `ALTERADO`. Unidade esperada não encontrada que se moveu no escopo depois da abertura fica `ALTERADO` e pede nova contagem (reabrir não resolve).

### Alertas, montáveis e painel

```ts
AlertaMinimo = {
  variante: VarianteDoEstoque, minimo, aptasAcervo, aptasAgora,
  falta,                               // minimo - aptasAcervo, nunca negativo
  situacao: 'ZERADO' | 'ABAIXO',       // a lista só traz as abaixo do mínimo
}
MontaveisDoKit = { kit: { id, nome }, cores: MontaveisPorCor[], geradoEm, amostra: { pecas } }
ResumoEstoque = {
  abaixoDoMinimo, reavaliacoesPendentes,
  presos: { higienizacao, manutencao },
  contagensAbertas,                    // ABERTA + EM_REVISAO
  pecas,                               // acervo sem extraviadas e baixadas
  valorAcervo?,                        // só A M (ausente, não nulo, para T)
}
// todo bloco: { periodo: { de, ate } | null, amostra: { pecas, descricao }, ... }
BlocoCondicao       = { linhas: [{ tipoPeca, porCondicao, total }], totais }
BlocoEnvelhecimento = { linhas: [{ lote: { id, numero, data }, modelo, idadeMeses, unidades, porCondicao, usosMedios }] }
BlocoTamanhos       = { tipos: [{ tipoPeca, total, tamanhos: [{ tamanho, aptas, parcela }] }] }
BlocoValor          = { linhas: [{ tipoPeca, condicao, pecas, centavos }], totalCentavos, pecasSemCusto }
BlocoParadas        = { meses, unidades: [{ id, codigo, rotulo, local, ultimoMovimentoEm }], saldos: [{ variante: { id, rotulo }, qtd, ultimaSaidaEm }] }
BlocoFila           = { faixas: [{ faixa: '0-2' | '3-7' | '8-30' | '31+', higienizacao, manutencao }], unidades: [{ id, codigo, rotulo, status, dias }], pecasPorQuantidade: { higienizacao, manutencao } }
BlocoAcuracidade    = { contagens: [{ contagem: { id, numero, aprovadaEm }, itens, divergentes, estaveis, acuracidade, porLocal: [...], porTipo: [...] }] }
BlocoPerdas         = { linhas: [{ modelo, origem: 'BAIXA' | 'EXTRAVIO' | 'FALTA_INVENTARIO', motivoBaixa, qtd, custo? }] }
```

Regras de cálculo do painel (como implementado):

- Blocos do acervo (`condicao`, `envelhecimento`, `valor`, `pecas` do resumo) contam as peças físicas, sem olhar se o catálogo está ativo. `tamanhos`, alertas e montáveis usam o ativo efetivo da variante.
- `paradas`: unidades `DISPONIVEL` cujo último movimento é anterior ao corte; variantes por quantidade com saldo, cujo primeiro movimento é anterior ao corte e sem `SAIDA` desde ele. As listas vão até 500 linhas (a `amostra` conta todas).
- `valor`: unidades pelo `custo`; peças por quantidade ao custo médio ponderado das entradas da variante (todas as condições). Peça sem custo conhecido vai para `pecasSemCusto`.
- `acuracidade`: itens `ALTERADO` ficam fora da conta; divergentes são `FALTA`, `SOBRA` e `LOCAL`; estáveis são os não `ALTERADO`. O local raiz é o do local contado ou, sem ele, o do retrato.
- `perdas`: `custo` some (não vem nulo) para T.

## CSV (D-100)

`Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="<base>-AAAA-MM-DD.csv"` (data no fuso do negócio), `Cache-Control: no-store`. Texto de `gerarCsv` do shared: BOM, `;`, CRLF, células de texto começadas por `=`, `+`, `-`, `@`, tabulação ou `\r` ganham `'` na frente; números nunca. Teto de 20 000 linhas conferido por `COUNT` antes da consulta (409 `q`, "Mais de 20.000 linhas (N): filtre antes de exportar").

| Rota | Arquivo | Colunas |
|---|---|---|
| `unidades/exportar` | `unidades-AAAA-MM-DD.csv` | Código; Tipo de peça; Modelo; Tamanho; Cor; Condição; Status; Local; Usos; Adquirida em; e, só A M, Custo (R$) e Lote |
| `saldos/exportar` | `saldos-AAAA-MM-DD.csv` | uma linha por variante: Tipo de peça; Modelo; Tamanho; Cor; Em estoque; uma coluna por condição; Em uso; Em higienização; Em manutenção; Qtd. de locais |
| `contagens/:id/relatorio.csv` | `contagem-N-divergencias-AAAA-MM-DD.csv` | Situação; Código; Tipo de peça; Modelo; Tamanho; Cor; Condição; Local no sistema; Local contado; Qtd no sistema; Qtd contada; Divergência; Observação (o `texto` gravado na aprovação); Contado por; Contado em |

O relatório ordena por situação (Falta, Sobra, Local diferente, Mudou durante a contagem, Pendência, Confere; sem situação por último).

## Exemplos

`POST /api/estoque/contagens`

```json
{ "localId": "0193...a1", "tipoPecaId": null, "cega": true, "obs": "Arara A antes da formatura" }
```

201:

```json
{
  "id": "0193...c1", "numero": 4, "status": "ABERTA",
  "escopo": { "local": { "id": "0193...a1", "caminho": "Sala do acervo > Arara A" }, "tipoPeca": null },
  "cega": true, "abertaEm": "2026-12-18T13:00:00.000Z", "abertaPor": { "id": "0193...u1", "nome": "Ana" },
  "obs": "Arara A antes da formatura",
  "progresso": { "unidadesLidas": 0, "baldesContados": 0 },
  "encerradaEm": null, "aprovadaEm": null, "aprovadaPor": null,
  "canceladaEm": null, "canceladaPor": null, "motivoCancelamento": null, "operacaoAjusteId": null
}
```

`GET /api/estoque/contagens?status=ABERTA`: `{ "data": [ContagemResumo], "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 } }`.

`GET /api/estoque/contagens/:id`: a `Contagem` acima; não cega ou encerrada, com `progresso.unidadesEsperadas`, `progresso.baldesEsperados`, `progresso.encontrados` e `resumo: { "OK": 14, "FALTA": 1, "SOBRA": 1, "LOCAL": 1, "PENDENCIA": 0, "ALTERADO": 0 }`.

`GET /api/estoque/contagens/:id/itens?situacao=PENDENCIA` (aprovada):

```json
{
  "data": [{
    "id": "0193...i1", "origem": "ESPERADO", "rastreio": "UNITARIO",
    "variante": { "id": "0193...v1", "cor": "Preto", "rotulo": "Beca tradicional de cetim M Preto",
      "modelo": { "id": "...", "nome": "Beca tradicional de cetim" }, "tipoPeca": { "id": "...", "nome": "Beca" },
      "tamanho": { "id": "...", "rotulo": "M" } },
    "unidade": { "id": "0193...n1", "codigo": "BC-0007" }, "condicao": "NOVA",
    "local": { "id": "0193...a1", "caminho": "Sala do acervo > Arara A" },
    "localContado": { "id": "0193...a1", "caminho": "Sala do acervo > Arara A" },
    "qtdSistema": 0, "qtdContada": 1, "contadoEm": "2026-12-18T13:10:00.000Z",
    "contadoPor": { "id": "0193...u1", "nome": "Ana" },
    "situacao": "PENDENCIA", "divergencia": 1,
    "texto": "Está como Em uso no sistema: registre o retorno pela Movimentação"
  }],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

Na cega aberta, o mesmo item sai como `{ id, rastreio, variante, unidade, condicao, localContado, qtdContada, contadoEm, contadoPor }`.

`POST /api/estoque/contagens/:id/leituras`

```json
{ "localId": "0193...a1", "codigos": ["BC-0007", "BC-0008"] }
```

200 (não cega): `{ "lidas": [{ "codigo": "BC-0007", "unidadeId": "0193...n1", "situacao": "OK" }, ...] }`; cega: sem `situacao`. 409 com uma peça baixada:

```json
{ "statusCode": 409, "code": "CONFLITO", "message": "BC-0009: Peça baixada: corrija com nova entrada de acervo",
  "details": [{ "path": "codigos.1", "message": "BC-0009: Peça baixada: corrija com nova entrada de acervo" }] }
```

`POST /api/estoque/contagens/:id/leituras/remover`: `{ "unidadeIds": ["0193...n1"] }` devolve a `Contagem`.

`POST /api/estoque/contagens/:id/quantidades`

```json
{ "itens": [{ "varianteId": "0193...f1", "condicao": "NOVA", "localId": "0193...a1", "qtdContada": 12 }] }
```

devolve a `Contagem`. Regravar o mesmo balde substitui o número.

`POST /api/estoque/contagens/:id/encerrar`: `{ "naoContadosComoZero": true }` devolve a `Contagem` em `EM_REVISAO`. Sem o aceite e com balde não contado:

```json
{ "statusCode": 409, "code": "CONFLITO",
  "message": "Faltam 4 baldes sem contagem: conte ou encerre com os não contados como zero",
  "details": [{ "path": "naoContadosComoZero", "message": "Faltam 4 baldes sem contagem: conte ou encerre com os não contados como zero" }] }
```

`POST /api/estoque/contagens/:id/reabrir`: sem corpo; volta a `ABERTA` e desfaz só os zeros do encerramento.

`POST /api/estoque/contagens/:id/cancelar`: `{ "motivo": "Aberta no local errado" }` devolve a `Contagem` em `CANCELADA`.

`POST /api/estoque/contagens/:id/aprovar` (só A):

```json
{ "contagem": { "status": "APROVADA", "operacaoAjusteId": "0193...o1", "...": "..." },
  "movimentos": { "faltas": 1, "sobras": 1, "transferencias": 1 },
  "foraDoAjuste": { "alterados": 0, "pendencias": 0 } }
```

Os movimentos da aprovação levam `origemRef = "contagem:<id>"`. Destino inativo (caso 15): 409 com `details[].path = "itens.N"` e "O local Arara B está inativo: reative ou reconte em outro local".

`GET /api/estoque/contagens/:id/relatorio.csv`:

```
﻿Situação;Código;Tipo de peça;Modelo;Tamanho;Cor;Condição;Local no sistema;Local contado;Qtd no sistema;Qtd contada;Divergência;Observação;Contado por;Contado em
Falta;BC-0001;Beca;Beca tradicional de cetim;P;Preto;Nova;Sala do acervo > Arara A;;1;0;-1;;Ana;18/12/2026
```

`GET /api/estoque/montaveis?kitId=0193...k1`: `{ "data": [{ "kit": { "id": "0193...k1", "nome": "Kit formatura" }, "cores": [{ "cor": "Azul royal", "recortes": { "AGORA": {...}, "ACERVO": {...} } }], "geradoEm": "2026-12-18T13:00:00.000Z", "amostra": { "pecas": 132 } }] }`.

`GET /api/estoque/alertas`:

```json
{ "data": [{ "variante": { "id": "0193...v2", "rotulo": "Capelo tradicional 60 Preto", "...": "..." },
  "minimo": 8, "aptasAcervo": 5, "aptasAgora": 4, "falta": 3, "situacao": "ABAIXO" }],
  "meta": { "page": 1, "pageSize": 20, "total": 3, "totalPages": 1 } }
```

`GET /api/estoque/painel/resumo` (A M):

```json
{ "abaixoDoMinimo": 3, "reavaliacoesPendentes": 3, "presos": { "higienizacao": 6, "manutencao": 2 },
  "contagensAbertas": 1, "pecas": 158, "valorAcervo": 512300 }
```

Para T, o mesmo objeto sem `valorAcervo`.

`GET /api/estoque/painel/condicao`: `{ "periodo": null, "amostra": { "pecas": 158, "descricao": "158 peças no acervo" }, "linhas": [{ "tipoPeca": { "id": "...", "nome": "Beca" }, "porCondicao": { "NOVA": 15, "SEMINOVA": 4, "USADA": 10, "DESGASTADA": 3, "INSERVIVEL": 0 }, "total": 32 }], "totais": { "...": 0 } }`.

`GET /api/estoque/painel/envelhecimento`: `{ "periodo": { "de": "2026-09-19", "ate": "2026-12-18" }, "amostra": {...}, "linhas": [{ "lote": { "id": "...", "numero": 1, "data": "2026-09-19" }, "modelo": { "id": "...", "nome": "Beca tradicional de cetim" }, "idadeMeses": 2, "unidades": 16, "porCondicao": {...}, "usosMedios": 3.4 }] }`.

`GET /api/estoque/painel/tamanhos`: `{ "periodo": null, "amostra": {...}, "tipos": [{ "tipoPeca": {...}, "total": 32, "tamanhos": [{ "tamanho": { "id": "...", "rotulo": "M" }, "aptas": 12, "parcela": 37.5 }] }] }`.

`GET /api/estoque/painel/valor` (A M; 403 para T): `{ "periodo": null, "amostra": {...}, "linhas": [{ "tipoPeca": {...}, "condicao": "NOVA", "pecas": 16, "centavos": 288000 }], "totalCentavos": 512300, "pecasSemCusto": 27 }`.

`GET /api/estoque/painel/paradas?meses=6`: `{ "periodo": { "de": "2026-06-18", "ate": "2026-12-18" }, "meses": 6, "amostra": {...}, "unidades": [{ "id": "...", "codigo": "AC-0412", "rotulo": "Beca tradicional de cetim M Preto", "local": {...}, "ultimoMovimentoEm": "..." }], "saldos": [{ "variante": { "id": "...", "rotulo": "Faixa de cetim Único Amarelo ouro" }, "qtd": 10, "ultimaSaidaEm": null }] }`. `meses=0`: 400 `meses` ("Use de 1 a 36 meses").

`GET /api/estoque/painel/fila`: `{ "periodo": null, "amostra": {...}, "faixas": [{ "faixa": "0-2", "higienizacao": 1, "manutencao": 0 }, ...], "unidades": [{ "id": "...", "codigo": "BC-0003", "rotulo": "...", "status": "HIGIENIZACAO", "dias": 12 }], "pecasPorQuantidade": { "higienizacao": 4, "manutencao": 0 } }`.

`GET /api/estoque/painel/acuracidade?meses=12`: `{ "periodo": {...}, "amostra": {...}, "contagens": [{ "contagem": { "id": "...", "numero": 2, "aprovadaEm": "..." }, "itens": 17, "divergentes": 3, "estaveis": 17, "acuracidade": 82.4, "porLocal": [{ "local": {...}, "itens": 17, "divergentes": 3, "acuracidade": 82.4 }], "porTipo": [...] }] }`.

`GET /api/estoque/painel/perdas?meses=12`: `{ "periodo": {...}, "amostra": {...}, "linhas": [{ "modelo": {...}, "origem": "BAIXA", "motivoBaixa": "AVARIA", "qtd": 1, "custo": 900 }, { "modelo": {...}, "origem": "FALTA_INVENTARIO", "motivoBaixa": null, "qtd": 1, "custo": 18000 }] }`; para T, sem `custo`.

`GET /api/almoxarifado/unidades/exportar?status=DISPONIVEL`: CSV com as colunas da tabela acima; acima do teto:

```json
{ "statusCode": 409, "code": "CONFLITO", "message": "Mais de 20.000 linhas (20.001): filtre antes de exportar",
  "details": [{ "path": "q", "message": "Mais de 20.000 linhas (20.001): filtre antes de exportar" }] }
```

`GET /api/almoxarifado/saldos/exportar?comSaldo=true`: CSV uma linha por variante, como na tabela acima.

## Dados de exemplo (B10)

`SEED_ESTOQUE_EXEMPLO=true` (só desenvolvimento; recusa produção) roda depois dos seeds do catálogo e do almoxarifado e só age sem nenhuma contagem: uma contagem cancelada (Caixa 1), uma aprovada na Arara A (1 falta, 1 local trocado vindo da Arara B, 2 faixas Azul royal sobrando) e uma aberta e cega na Arara B com 5 leituras; e o estoque mínimo de 6 variantes com o campo nulo (3 abaixo). Termina com a conferência de consistência.
