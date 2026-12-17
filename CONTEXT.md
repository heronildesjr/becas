# CONTEXT.md — Sistema de Gestão de Becas

> Documento de contexto do repositório. Fonte de verdade do domínio, do escopo e da arquitetura.
> Quem executa lê este arquivo inteiro antes de qualquer fase de `INSTRUCTIONS.md`.
> Nome de trabalho: **gestao-becas**. Identificadores técnicos em inglês; domínio (entidades, enums, UI, docs) em pt-BR.

---

## 0. Fronteira com o Fotuni (ler primeiro)

**Este é um sistema separado do Fotuni.** Ele apenas roda no **mesmo ambiente** (o mesmo servidor).

| | Compartilha com o Fotuni? |
|---|---|
| Servidor (host Docker), Caddy como proxy de borda | **Sim** — é a única coisa em comum |
| Repositório, código, pacotes | Não — monorepo próprio |
| Banco de dados, schemas, tabelas | Não — banco e credenciais próprios |
| Usuários, login, sessões, papéis | Não — autenticação própria |
| Redis, filas, buckets | Não logicamente — instância própria ou prefixo/bucket exclusivos |
| Domínio, nome, logo, marca, cores | Não: o sistema não se apresenta como Fotuni |
| Conceito visual e padrões de projeto da interface (layout, componentes, regras do design system) | Sim, como **referência copiada**: o código é lido no repositório do Fotuni e reescrito aqui, sem import, sem cores e sem marca (`INSTRUCTIONS §1.8`, D-016) |
| Deploy, versão, backup | Não — ciclo independente |
| APIs do Fotuni/FotoManager | Não consome nem expõe nada para eles |

Consequências práticas:
- Nenhum import, chamada HTTP, leitura de banco ou variável de ambiente do Fotuni.
- Nenhuma alteração em containers, volumes, redes ou configuração de serviços do Fotuni. A única mudança em algo compartilhado é **adicionar** um bloco de site no Caddy, feita por humano.
- O sistema precisa continuar funcionando se for movido para outro servidor só com `docker compose up` + restore do banco.
- Se um dia houver integração, será por adapter explícito e decisão nova no `DECISOES.md` (D-008).

---

## 1. Visão

**Foco principal: gestão de estoque / almoxarifado das partes que compõem a beca e da composição completa.** O sistema sabe quais peças existem, de que tipo, tamanho e cor, **em que condição** (nova, seminova…), onde estão guardadas, o que já aconteceu com cada uma e **quantas becas completas dá para montar** com o que há.

A locação (reserva, calendário, portal de clientes) é a **segunda camada**, construída sobre o almoxarifado: ela só consome e devolve estoque. O almoxarifado precisa ser útil sozinho, antes de existir qualquer reserva.

### 1.1 Prioridades

| Prioridade | Bloco | Entra em |
|---|---|---|
| **P1 — núcleo** | Cadastro de peças, variantes, unidades, **condição**, localização, movimentações, inventário, composição (kits) e painel de estoque | F1–F4 |
| P2 | Disponibilidade por período, pedidos, retirada/devolução, calendário | F5–F7 |
| P3 | Portal externo para clientes, fluxo de turma | F8–F9 |
| P4 | Insights de locação | F10 |

### 1.2 Escopo × não-escopo

| Dentro | Fora (nesta versão) |
|---|---|
| Almoxarifado por peça: tipo, modelo, tamanho, cor, condição, localização, histórico | Venda de becas |
| Composição: kits, becas completas montáveis, peça-gargalo | Multitenancy (D-002) |
| Entradas (compra/lote), baixas, ajustes, contagem de inventário | Nota fiscal |
| Etiquetas com código/QR | Envio automático de WhatsApp |
| Locação com checagem de disponibilidade | Qualquer integração com Fotuni/FotoManager (§0) |
| Portal público de reserva | App mobile nativo |
| Insights de estoque e de locação | IA generativa (evolução) |

---

## 2. Domínio

### 2.1 Glossário

| Termo | Significado |
|---|---|
| **Tipo de peça** | Categoria de componente: beca (toga), capelo, faixa, jabô, pelerine/samarra, borla, estola. Cadastrável, não enum fixo. |
| **Modelo** | Desenho específico de um tipo (ex.: "Beca tradicional preta cetim"). |
| **Grade** | Escala de tamanhos de um tipo (PP–XGG; capelo 54–62 cm; "Único"). |
| **Variante** | Modelo + tamanho + cor. É o SKU. |
| **Unidade** | Exemplar físico etiquetado de uma variante. |
| **Condição** | Estado de conservação da peça (§2.3). |
| **Status** | Situação operacional da peça (§2.4). Eixo independente da condição. |
| **Local** | Posição no almoxarifado: sala › estante/arara › prateleira/caixa. |
| **Kit (composição)** | Lista de tipos de peça, com quantidade e obrigatoriedade, que forma uma beca completa. |
| **Movimento** | Qualquer alteração de estoque: entrada, saída, transferência de local, ajuste, mudança de condição, baixa. |
| **Inventário** | Contagem física conferida contra o sistema. |

### 2.2 Rastreio: dois modos por tipo de peça

| Modo | Como funciona | Quando usar | Custo |
|---|---|---|---|
| `UNITARIO` | Cada exemplar tem código, condição, local, contador de usos e histórico próprios | Becas, capelos, pelerines | Etiquetar tudo; conferência por leitura |
| `QUANTIDADE` | Saldo por **variante × condição × local** | Borlas, faixas, itens baratos e homogêneos | Sem histórico individual; perda vira ajuste |

Mesmo em `QUANTIDADE` a condição é preservada: o saldo é separado por condição (ex.: 40 faixas azuis novas, 25 seminovas). Contexto da escolha: rastreio unitário é o que permite saber vida útil e histórico de cada peça, mas etiquetar item barato custa mais do que ele vale; por isso é configuração por tipo (D-004).

### 2.3 Condição (estado de conservação)

| Condição | Critério | Apta para locação? |
|---|---|---|
| `NOVA` | Nunca usada | Sim |
| `SEMINOVA` | Poucos usos, sem marcas visíveis | Sim |
| `USADA` | Sinais leves de uso, apresentável | Sim |
| `DESGASTADA` | Desbotamento, costura cedendo, marcas | Configurável (padrão: não; serve para foto/reserva técnica) |
| `INSERVIVEL` | Não utilizável | Não — candidata a baixa |

Regras:
- **RC-01** Condição e status são eixos separados. Uma peça pode estar `SEMINOVA` + `HIGIENIZACAO`.
- **RC-02** Toda entrada exige condição inicial (compra nova → `NOVA`; acervo legado → avaliada no cadastro).
- **RC-03** `NOVA` → `SEMINOVA` é automática no primeiro uso concluído. As demais transições são **avaliação humana** (na devolução, na higienização ou em revisão), nunca automáticas por contagem.
- **RC-04** O sistema **sugere reavaliação** quando `usos` passa de limiares configuráveis por tipo de peça (ex.: 10 e 25), mas não muda a condição sozinho.
- **RC-05** Toda mudança de condição gera movimento com motivo, usuário e foto opcional.
- **RC-06** Condição só piora, exceto por movimento explícito de `RESTAURACAO` (reforma), com justificativa.
- **RC-07** A condição mínima aceita para locação é parâmetro por tipo de peça; kits podem exigir mínimo próprio (ex.: "kit premium só `NOVA`/`SEMINOVA`").

### 2.4 Status operacional da unidade

```
DISPONIVEL ──► SEPARADA ──► EM_USO ──► HIGIENIZACAO ──► DISPONIVEL
     │                         │             │
     │                         ▼             ▼
     │                    EXTRAVIADA     MANUTENCAO ──► DISPONIVEL
     ▼                                       │
  BAIXADA ◄──────────────────────────────────┘
```

Antes da camada de locação existir (F1–F4), `SEPARADA`/`EM_USO` são alcançados por movimentos manuais de saída e retorno.

### 2.5 Regras de almoxarifado

- **RA-01** Estoque nunca é editado direto: todo número muda por **movimento** (append-only). Saldo e status são consequência dos movimentos.
- **RA-02** Tipos de movimento: `ENTRADA_COMPRA`, `ENTRADA_LEGADO`, `SAIDA`, `RETORNO`, `TRANSFERENCIA_LOCAL`, `MUDANCA_CONDICAO`, `RESTAURACAO`, `ENVIO_HIGIENIZACAO`, `RETORNO_HIGIENIZACAO`, `ENVIO_MANUTENCAO`, `RETORNO_MANUTENCAO`, `AJUSTE_INVENTARIO`, `EXTRAVIO`, `BAIXA`.
- **RA-03** Entrada por compra registra lote: fornecedor, data, custo unitário, quantidade. Unidades herdam custo e data do lote.
- **RA-04** Toda unidade tem exatamente um local, ou está fora do almoxarifado por um status que explica onde (em uso, higienização, manutenção).
- **RA-05** Baixa exige motivo (`DESGASTE`, `AVARIA`, `EXTRAVIO`, `VENDA`, `DOACAO`) e é irreversível; erro se corrige com nova entrada referenciando a baixa.
- **RA-06** Inventário: abre-se uma contagem por local ou tipo; contam-se as peças (leitura de código para `UNITARIO`, número para `QUANTIDADE`); divergências viram `AJUSTE_INVENTARIO` só após aprovação de `ADMIN`.
- **RA-07** Estoque mínimo por variante (considerando só condições aptas) gera alerta.
- **RA-08** Código da unidade é único, imutável e nunca reaproveitado, mesmo após baixa.

### 2.6 Composição (beca completa)

Um kit declara, por item: tipo de peça (ou modelo específico), quantidade, obrigatório/opcional, regra de cor (`FIXA`, `POR_TURMA`) e condição mínima.

**Becas completas montáveis** = para cada item obrigatório do kit, `⌊peças aptas ÷ quantidade⌋`; o menor resultado é o total montável, e o item que o determina é a **peça-gargalo**.

- Calculado no total e **por tamanho** das peças com grade (ex.: "dá para montar 32 kits com beca M, 4 com beca GG").
- Calculado em três recortes: **em estoque agora** (status `DISPONIVEL`), **acervo apto total** (inclui o que está em uso/higienização) e, a partir da F5, **disponível em uma data**.
- Mostra o que falta para o próximo patamar ("+6 capelos tam. 58 liberam +6 kits").

### 2.7 Locação (segunda camada)

- **RN-01** Disponibilidade por **variante** e por **dia** (datas, não horários).
- **RN-02** Item de pedido bloqueia a variante em `[retirada − prepDias, devolução + higienizaçãoDias]` (buffers por tipo de peça; padrão 1 e 2).
- **RN-03** Capacidade da variante = peças em condição apta e status não impeditivo (`MANUTENCAO`, `EXTRAVIADA`, `BAIXADA` não contam).
- **RN-04** Reserva só confirma se, em cada dia do bloqueio, reservas ativas + nova quantidade ≤ capacidade.
- **RN-05** Carrinho do portal cria hold com expiração (padrão 15 min).
- **RN-06** A unidade física é vinculada na separação, não na reserva (D-003).
- **RN-07** Devolução conferida peça a peça: `OK`, `AVARIA_LEVE`, `AVARIA_GRAVE`, `NAO_DEVOLVIDA`; é o momento padrão de reavaliar condição (RC-03).
- **RN-08** Atraso é derivado; multa diária configurável.
- **RN-09** Toda negativa de disponibilidade é registrada (insumo de demanda não atendida).
- **RN-10** Valores em centavos. Fuso `America/Fortaleza`.

Estados do pedido: `RASCUNHO → AGUARDANDO_CONFIRMACAO → CONFIRMADO → SEPARADO → RETIRADO → DEVOLVIDO_PARCIAL → DEVOLVIDO → ENCERRADO`; `CANCELADO` e `EXPIRADO` a partir dos estados anteriores a `RETIRADO`.

Fluxos: **balcão** (equipe), **individual** (portal), **turma** (link para formandos informarem medidas; grade consolidada com faltas; confirmação em lote).

---

## 3. Insights

SQL sobre os movimentos e pedidos; sem LLM nesta versão. Toda métrica mostra período e tamanho da amostra.

### 3.1 Estoque (P1 — entram na F3)

| Insight | Pergunta |
|---|---|
| Becas completas montáveis + peça-gargalo | Quantos kits consigo entregar e o que me limita? |
| Desbalanceamento de composição | Tenho 120 becas e 70 capelos — onde está a sobra parada? |
| Distribuição por condição | Quanto do acervo é novo, seminovo, desgastado? |
| Envelhecimento do acervo | Como a condição evolui por lote/modelo ao longo do tempo? |
| Reavaliações pendentes | Quais peças passaram do limiar de usos sem revisão? |
| Abaixo do mínimo | Quais variantes aptas estão abaixo do estoque mínimo? |
| Curva de tamanhos do acervo | Minha grade está concentrada onde? |
| Valor do acervo | Quanto há investido por tipo/condição? |
| Peças paradas | O que não sai do local há N meses? |
| Fila de higienização/manutenção | O que está preso fora do estoque e há quanto tempo? |
| Acuracidade de inventário | Qual a divergência por local/tipo a cada contagem? |
| Perdas e baixas | Quanto se perde, por motivo e por modelo? |

### 3.2 Locação (P4 — F10)

Ocupação por variante · demanda × estoque por tamanho · demanda não atendida · sugestão de compra (com a conta visível) · gargalos nos próximos 60 dias · sazonalidade · receita e payback por unidade · usos até a baixa por modelo · atrasos · tempo real de higienização vs. buffer · antecedência de reserva · funil do portal.

---

## 4. Arquitetura

### 4.1 Stack

NestJS 11 · Prisma · PostgreSQL 16 · React 19 · Vite 7 · TypeScript strict · Tailwind CSS v4 · shadcn/ui · TanStack Query v5 · Zustand · React Hook Form · Zod (`packages/shared`) · MinIO · Redis · BullMQ · Docker Compose · Caddy · Vitest · Playwright.

Regras fixas: autorização na aplicação (Guards + queries com escopo), **RLS proibido**; Tailwind v4 sem `tailwind.config.ts`, `config` vazio no `components.json`, `@theme inline`, sem `tailwindcss-animate`/`tw-animate-css`, sem `hsl(var(--x))` duplo; `DECISOES.md` e `EVOLUCOES.md` append-only.

### 4.2 Estrutura

```
gestao-becas/
├─ apps/
│  ├─ api/        NestJS (monólito modular)
│  ├─ admin/      React — equipe (almoxarifado e operação)
│  └─ portal/     React — clientes externos (só a partir da F8)
├─ packages/
│  ├─ shared/     Zod schemas, enums, regras puras (kits montáveis, período de bloqueio, sugestão de tamanho)
│  └─ ui/         componentes shadcn compartilhados + tema
├─ deploy/        compose, snippet do Caddy, backup
├─ CONTEXT.md  INSTRUCTIONS.md  DECISOES.md  EVOLUCOES.md
```

Módulos da API, em ordem de importância:
`catalogo` (tipos, grades, modelos, variantes, kits) · `almoxarifado` (unidades, saldos, locais, movimentos, lotes, etiquetas) · `inventario` (contagens) · `composicao` (montáveis, gargalos) · `insights` · `auth` · `arquivos` — depois: `disponibilidade` · `pedidos` · `operacao` · `financeiro` · `clientes` · `turmas` · `notificacoes`.

Dependência em um sentido só: a camada de locação depende de `almoxarifado`; `almoxarifado` não conhece pedidos (recebe apenas uma referência opaca de origem no movimento).

Realms de autenticação: **equipe** (`ADMIN`, `ALMOXARIFE`, `ATENDENTE`) e **cliente** (link mágico + token), com segredos e Guards distintos. Nenhum dos dois tem relação com usuários do Fotuni.

### 4.3 Modelo de dados (essencial)

```
-- Catálogo
TipoPeca(id, nome, rastreio, gradeId, condicaoMinLocacao, limiaresReavaliacao[], prepDias, higienizacaoDias)
Grade(id, nome) ─< Tamanho(id, gradeId, rotulo, ordem, medidaMin?, medidaMax?)
Modelo(id, tipoPecaId, nome, descricao, fotos)
Variante(id, modeloId, tamanhoId, cor, estoqueMinimo?)
Kit(id, nome, precoBase?, ativo) ─< KitItem(kitId, tipoPecaId, modeloId?, qtd, obrigatorio, regraCor, condicaoMin?)

-- Almoxarifado
Local(id, paiId?, nome, tipo)                                   -- árvore: sala › estante › prateleira/caixa
Fornecedor(id, nome, contato)
LoteEntrada(id, fornecedorId?, data, tipo, obs) ─< LoteItem(loteId, varianteId, qtd, custoUnit, condicao)
Unidade(id, varianteId, codigo UNIQUE, condicao, status, localId?, loteItemId?, custo, usos, adquiridaEm)   -- UNITARIO
Saldo(varianteId, condicao, localId, qtd)  UNIQUE(varianteId, condicao, localId)                            -- QUANTIDADE
Movimento(id, tipo, unidadeId?, varianteId, qtd, condicaoDe?, condicaoPara?, statusDe?, statusPara?,
          localDe?, localPara?, motivo?, origemRef?, usuarioId, em, fotos)                                  -- append-only

-- Inventário
Contagem(id, escopo, status, abertaPor, aprovadaPor?, em)
ContagemItem(contagemId, varianteId, unidadeId?, condicao, localId, qtdSistema, qtdContada, divergencia)

-- Locação (F5+)
Cliente, Medidas, Evento, Turma, Pedido, PedidoItem,
Reserva(id, pedidoItemId, varianteId, qtd, periodo daterange, ativa, expiraEm?),
AlocacaoUnidade(id, pedidoItemId, unidadeId, periodo daterange, ativa),
Conferencia, Cobranca, Pagamento, DemandaNegada, EventoFunil
```

`Unidade.condicao/status/localId` e `Saldo.qtd` são **projeções** mantidas na mesma transação do `Movimento`. Um teste de consistência reconstrói o estado a partir dos movimentos e compara.

### 4.4 Pontos críticos

1. **Integridade do estoque** — escrita só via `AlmoxarifadoService.movimentar()` (transação: valida transição, grava `Movimento`, atualiza projeção). `Saldo.qtd` com `CHECK (qtd >= 0)`.
2. **Concorrência no saldo** — movimentos em `QUANTIDADE` usam `SELECT … FOR UPDATE` na linha de `Saldo`.
3. **Concorrência na reserva (F5)** — `pg_advisory_xact_lock(hash(varianteId))` + recálculo por dia antes de inserir; segunda trava em `AlocacaoUnidade` com `EXCLUDE USING gist (unidade_id WITH =, periodo WITH &&) WHERE (ativa)` (`btree_gist`, migration SQL manual). Holds expiram por filtro de data, não por job.
4. **Leitura de código** — telas de movimentação funcionam com leitor USB (teclado) e câmera do celular; operação em lote (ler 30 peças e aplicar um movimento).

### 4.5 Infra — mesmo ambiente, sistema isolado

> Premissas a confirmar na F0: VPS Linux com Docker Compose e Caddy já em uso.

- Projeto Compose próprio (`name: becas`), rede interna própria, volumes próprios.
- Nenhuma porta publicada no host; só o Caddy de borda expõe 80/443.
- Bloco de site no Caddy entregue como snippet em `deploy/` para o **humano** aplicar.
- Postgres, Redis e MinIO: **containers próprios por padrão** — é o que materializa a separação do §0. Reaproveitar uma instância existente só se o inventário mostrar falta de RAM, e ainda assim com banco, usuário, prefixo `becas:` e bucket exclusivos (decisão humana, revisada no fechamento — `INSTRUCTIONS §5`).
- Backup: `pg_dump` diário cifrado + cópia fora do servidor; restore testado.
- Domínio próprio do sistema (a definir); não usar subdomínio que sugira ser parte do Fotuni sem decisão explícita.

| | Containers próprios (padrão) | Reaproveitar instâncias do ambiente |
|---|---|---|
| Isolamento | Total | Compartilha upgrade, tuning e falhas |
| RAM extra | ~300–500 MB (PG + Redis + MinIO) | ~0 |
| Portabilidade para outro servidor | `compose up` + restore | Exige extrair banco/bucket |
| Risco para o que já roda | Nenhum | Baixo, não zero |

### 4.6 LGPD (a partir da F5)

CPF e medidas corporais são dados pessoais: coletar o mínimo, consentimento no portal, exclusão a pedido, logs sem dado pessoal, token de acompanhamento com alta entropia e expiração.

---

## 5. Decisões iniciais (semente do `DECISOES.md`)

| ID | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| D-001 | Sistema separado do Fotuni; compartilha só o servidor | Produto e ciclo de vida independentes; portável | Módulo do Fotuni/FotoManager |
| D-002 | Single-tenant | Um único operador; multitenancy dobraria o custo de autorização | `tenantId` em tudo |
| D-003 | Reserva por variante; unidade vinculada na separação | Um algoritmo para os dois modos de rastreio; trocar peça não quebra reserva | Reservar unidade no checkout |
| D-004 | Rastreio `UNITARIO`/`QUANTIDADE` por tipo de peça | Histórico individual só onde compensa etiquetar | Tudo unitário / tudo por quantidade |
| D-005 | Período em datas (`daterange`) | Operação diária; elimina bug de fuso | `tstzrange` |
| D-006 | Pagamento atrás de `PaymentGateway`; registro manual primeiro | Gateway indefinido | Integrar gateway cedo |
| D-007 | Insights em SQL, sem LLM | Determinístico e auditável | Resumo por IA no MVP |
| D-008 | Nenhuma integração com Fotuni/FotoManager; se houver, via adapter e nova decisão | Preserva D-001 | Leitura direta de banco alheio |
| D-009 | Portal e admin como apps separados | Realms distintos; portal só nasce na F8 | SPA único |
| D-010 | Negativas de disponibilidade persistidas | Mede demanda não atendida | Medir só o alugado |
| D-011 | **Almoxarifado é o núcleo e vai a produção antes da locação** | É o foco do sistema e entrega valor sozinho; locação depende de estoque confiável | Construir locação e estoque juntos |
| D-012 | Estoque como livro de movimentos append-only com projeções | Auditoria, histórico por peça e insights saem de graça | Editar saldo/status direto |
| D-013 | Condição e status como eixos independentes | "Seminova" e "em higienização" são perguntas diferentes | Enum único misturando os dois |
| D-014 | Condição muda por avaliação humana (exceto `NOVA`→`SEMINOVA`) | Desgaste real não é função do número de usos; o sistema só sugere | Rebaixar automaticamente por contagem |
| D-015 | Postgres/Redis/MinIO próprios por padrão | Materializa a separação e a portabilidade | Reaproveitar instâncias do ambiente |
| D-016 | Interface copia o conceito visual e os padrões de projeto do Fotuni, em paleta monocromática e sem marca | Padrão já validado em uso real e por críticas de design; a separação do §0 fica preservada porque nada é importado nem identifica o Fotuni | Design system novo do zero / copiar também as cores |

---

## 6. Perguntas em aberto

1. **Acervo atual**: quantas peças, quais tipos e grades? Já existe etiqueta/código? Há planilha para importar?
2. **Escala de condição**: os cinco níveis do §2.3 servem, ou hoje se usa só novo/seminovo/usado?
3. **Composição**: quais peças formam a beca padrão? Há mais de um kit (por curso, por instituição, premium)?
4. **Locais físicos**: como o almoxarifado é organizado (araras, caixas por tamanho, salas)?
5. **Peça desgastada** pode ser alugada com desconto, ou sai de circulação?
6. **Higienização/manutenção**: interna ou terceirizada? Quantos dias leva?
7. **Leitura de código**: leitor USB, celular ou os dois?
8. **Servidor**: RAM/disco livres e como o Caddy está organizado.
9. **Nome e domínio** do sistema.
10. **Locação**: canal principal (turma ou avulso), modelo de preço, sinal/caução, gateway.
