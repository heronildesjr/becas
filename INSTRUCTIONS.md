# INSTRUCTIONS.md — Execução no Claude Code (gestao-becas)

> Leia `CONTEXT.md` inteiro antes de começar. Este arquivo diz **como** executar; o `CONTEXT.md` diz **o quê** e **por quê**.
> Em conflito entre os dois, vale o `CONTEXT.md`; registre em `DECISOES.md` como `[REVISAR]` (exceção: §1.7).

---

## 0. Duas coisas que não podem ser esquecidas

1. **Este sistema é separado do Fotuni** e só divide o servidor com ele (`CONTEXT §0`). Não importe, não chame, não leia banco, não reutilize usuário, variável de ambiente, nome ou marca do Fotuni. Não toque em nada que já roda no servidor. Única exceção: o **conceito visual e os padrões de projeto da interface** são copiados do Fotuni como referência, sem cores e sem marca (§1.8).
2. **O núcleo é o almoxarifado** (`CONTEXT §1`): peças, condição, locais, movimentos, inventário e composição. Locação e portal vêm depois e dependem dele — nunca o contrário.

---

## 1. Regras de execução

### 1.1 Execução contínua
- Execute as fases **em sequência, sem parar entre elas**. Não peça aprovação no meio do caminho; os pontos de validação humana estão todos reunidos no §5 e são tratados **no fim**.
- Ao concluir cada fase: rode a validação (§1.2), acrescente o relatório da fase (§1.5) em `RELATORIO.md` e siga para a próxima.
- Trabalho direto na `main` (dev solo): sem branch de fase e sem PR. Commits pequenos em Conventional Commits, sem linha de coautoria. Remoto `origin` = `https://github.com/heronildesjr/becas.git`.
- Push da `main` só ao fechar a fase, depois da validação (§1.2) verde e do relatório escrito; nunca com validação vermelha. Sem `--force`. **Deploy nunca** (§1.6).
- Não antecipe escopo: em F1–F4 não crie tabelas, rotas ou telas de locação.
- Só interrompa antes do fim nos casos do §1.7.

### 1.2 Validação automática (ao fim de cada fase)
```
pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build
```
Falhou: corrija e rode de novo. Se não resolver em três tentativas, pare e relate o erro como está — sem desativar teste, sem `any`, sem `eslint-disable`.

### 1.3 Decisões
- Ambiguidade **reversível** que o `CONTEXT.md` não resolve: escolha o mais simples, registre em `DECISOES.md` (próximo `D-0XX`, motivo e alternativa) e siga.
- Ambiguidade **cara de reverter** (schema, contrato da API, segurança): adote o padrão do `CONTEXT.md` ou a opção mais conservadora, registre em `DECISOES.md` marcada como `[REVISAR]` e liste no §5 do relatório final. Não pare por isso.
- Perguntas em aberto do `CONTEXT §6`: assuma o padrão descrito no próprio `CONTEXT.md`, mantenha o ponto configurável e registre a suposição como `[REVISAR]`.
- `DECISOES.md` e `EVOLUCOES.md` são append-only. Ideia fora do escopo → `EVOLUCOES.md`.

### 1.4 Regras técnicas fixas
- TypeScript `strict`; sem `any`; sem `@ts-ignore`.
- Zod em `packages/shared` é a fonte única de validação.
- Autorização em Guards + queries com escopo. **Não usar RLS.**
- **Estoque só muda por `AlmoxarifadoService.movimentar()`**: uma transação que valida a transição, grava `Movimento` e atualiza a projeção (`Unidade` ou `Saldo`). Nenhum outro código escreve `condicao`, `status`, `localId`, `usos` ou `Saldo.qtd`.
- `Movimento` é append-only: sem `update`, sem `delete`. Correção é novo movimento.
- Condição e status são campos e enums distintos; nunca fundir.
- Mudança de condição segue `CONTEXT §2.3`: só `NOVA`→`SEMINOVA` é automática; o resto exige usuário e motivo.
- Módulo `almoxarifado` não importa nada de `pedidos`/`disponibilidade`. A origem do movimento é `origemRef` opaco.
- A partir da F5: reserva só por `DisponibilidadeService.reservar()` (transação + `pg_advisory_xact_lock`).
- Constraints que o Prisma não modela (checks, exclusion, `btree_gist`) em migration SQL manual, comentada.
- Dinheiro em centavos (`Int`). Períodos como `date`/`daterange`. Fuso `America/Fortaleza`.
- Tailwind v4: sem `tailwind.config.ts`; `config: ""` no `components.json`; `@theme inline`; sem `tailwindcss-animate`/`tw-animate-css`; sem `hsl(var(--x))` duplo.
- UI em pt-BR; estados de carregamento, vazio e erro em toda tela de dados. Telas de movimentação operáveis só com leitor de código + Enter.
- Segredos só em `.env`; `.env.example` atualizado.

### 1.5 Relatório de fase (em `RELATORIO.md`, append)
```
## Fase FN — <nome>
Entregue: (lista curta)
Validação: typecheck/lint/test/build — resultado real
Decisões registradas: D-0XX…
Crítica de UI (§1.9): nota, arquivos em docs/criticas/, P0/P1 corrigidos, P2/P3 enviados ao EVOLUCOES.md
Fora do previsto / pendente: …
Como testar manualmente: (passos)
Suposições [REVISAR]: …
```
Relate o que de fato aconteceu: teste pulado, item não feito ou stub é dito como tal.

### 1.6 Ambiente compartilhado (servidor)
- Na F0 o acesso é **somente leitura**. Não instale, não reinicie, não edite nada.
- Nunca altere containers, volumes, redes ou configuração de outros sistemas. O bloco do Caddy é entregue como snippet para o humano aplicar.
- Projeto Compose `becas`, rede e volumes próprios, nenhuma porta publicada no host.
- Postgres/Redis/MinIO próprios por padrão (D-015). Reaproveitar instância existente só com decisão humana registrada.
- Sem acesso ao servidor: entregue os comandos de inventário em `deploy/INVENTARIO.md` para o humano rodar e siga com o resto.
- **Deploy nunca é executado por você.** As fases de produção entregam artefatos e runbook; quem aplica é o humano, no fim.

### 1.7 Únicos motivos para interromper antes do fim
- Validação (§1.2) vermelha após três tentativas de correção.
- Qualquer ação que exigiria alterar algo já existente no servidor ou algo do Fotuni.
- Conflito entre `CONTEXT.md` e `INSTRUCTIONS.md` que mude o modelo de dados.
- Risco de perda de dados.

### 1.8 Padrão visual e de projeto (referência: Fotuni, em monocromático)

O admin (e depois o portal) copia o **conceito visual e os padrões de projeto** do app web do Fotuni. Não copia as cores: a paleta é **monocromática**. Base de leitura, **somente leitura**, nunca editar nada lá:

| O quê | Onde ler no Fotuni |
|---|---|
| Tokens, tema claro/escuro, sombras, raios, scrollbar, menos movimento | `D:/extra/fotuni/apps/web/src/index.css` |
| Configuração do shadcn (estilo `radix-nova`, ícones `lucide`) | `D:/extra/fotuni/apps/web/components.json` |
| Shell: sidebar com grupos recolhíveis, header fixo, menu em `Sheet` no celular | `apps/web/src/layouts/app-shell.tsx`, `auth-layout.tsx` |
| Componentes de padrão | `apps/web/src/components/` (`data-list`, `row-actions`, `stat-card`, `erro-carga`, `detail-tabs`, `wizard`, `filter-select`, `exportar-csv-button`, `kanban-column-shell`, `theme-toggle`, `fullscreen-loader`) |
| Campos de formulário | `apps/web/src/components/form/` (`Field` e campos tipados) |
| Hooks | `apps/web/src/hooks/` (`use-list-query`, `use-filtros-url`, `use-descarte-protegido`, `use-debounced-value`, `use-kanban-sensors`) |
| Organização por feature | `apps/web/src/features/<feature>/{api,components,lib}` + `index.ts`; `pages/`, `routes/`, `layouts/`, `lib/` |
| Teste do design system | `apps/web/src/lib/design-system.test.ts` |
| Plano e críticas de UX que geraram o padrão | `docs/PLANO_UX_LAYOUT.md`, `.impeccable/critique/` |

**O que copiar (conceito e padrão):**
- Fonte Geist Variable; base shadcn com tokens em `oklch` e `@theme inline`; tema claro e escuro desde a F0.
- Escada de superfícies no escuro (fundo < sidebar < card < popover < muted < accent): elevação pelo degrau, não por sombra.
- Sombras só por três tokens: `shadow-card` (parado), `shadow-raised` (hover/arrasto), `shadow-overlay` (popover, menu, dialog). Proibido `shadow-sm/md/lg/xl`.
- Raios (shape lock): botões, inputs, badges e itens de menu `rounded-md`; cards, dialogs e popovers `rounded-lg`; avatares e switches redondos. Proibido `rounded-xl`.
- Shell: sidebar fixa e recolhível no desktop, grupos do menu fechados exceto o da página atual, header `h-14` sticky com busca global (Ctrl+K via `command`), tema e conta; menu em `Sheet` abaixo de `md`; link "Pular para o conteúdo"; `nav` com `aria-label`; safe-area no celular.
- Listagens com `DataList`: busca, filtros, ordenação e paginação no servidor; tabela no desktop que vira card no celular; filtros na URL; vazio com ação no primeiro uso e "Limpar filtros" quando filtrado; skeleton no carregamento; `ErroCarga` com "Tentar de novo".
- Ações de linha com `RowActions`: botões de ícone com tooltip e `aria-label`, sem dropdown, ordem fixa (Visualizar, Editar, Duplicar, Histórico, Ativar/Desativar, Excluir), destrutivas no fim.
- Cadastro: modal se tiver menos de 10 campos, wizard (`WizardSteps`, `WizardFooter`, `ResumoRow`) se tiver 10 ou mais. Modal não fecha no backdrop; fechar com alterações pede "Descartar alterações?".
- Ação destrutiva ou com efeito externo pede `AlertDialog`; toda mutação dá toast `sonner`, com "Desfazer" quando houver exclusão lógica.
- Detalhe com cabeçalho próprio e abas (`DetailTabs`); 404 diferente de falha de rede (`ErroDetalhe`).
- Números de painel com `StatCard`; cabeçalho de página com h1, descrição curta e ações.
- Alvos de toque `pointer-coarse:h-10`; piso de texto `text-xs` (12px); textos de UI em pt-BR (inclusive "Fechar" nos componentes shadcn); `prefers-reduced-motion` desliga zoom e deslizes, mantém o giro de carregamento.

**Paleta monocromática (o que muda):**
- Neutros e primária em cinza puro (`oklch(L 0 0)`, chroma 0). Primária quase preta no claro e quase branca no escuro, com `primary-foreground` invertido. `ring`, `sidebar-primary` e `chart-*` seguem a primária em degraus de luminosidade.
- Sem tokens de marca (`--brand-*`) e sem `--cat-*` coloridos: categorias se distinguem por rótulo, ícone e degrau de cinza.
- Cor só nos semânticos (`destructive`, `warning`, `success`, `info`), com chroma baixo, sempre junto de ícone ou texto, nunca como único sinal. Condição e status da peça (§1.4) aparecem como badge com texto, não por cor.
- Contraste: texto principal >= 7:1, texto secundário, botões e semânticos >= 4.5:1, borda de input e anel de foco >= 3:1, nos dois temas. Conferir por script e registrar o resultado no comentário do `index.css` e em `DECISOES.md`.

**Adaptações obrigatórias às regras deste projeto:**
- Os componentes moram em `packages/ui` (shadcn compartilhado + tema); as features ficam em `apps/admin/src/features/`.
- §1.4 vence o Fotuni: sem `tw-animate-css` (o Fotuni usa; aqui não), sem `eslint-disable`, sem `any`, ESLint no lugar do oxlint.
- Copiar é **reescrever** no repositório deste projeto: nenhum import, symlink, pacote ou caminho apontando para o Fotuni. Remover do código copiado comentários que citem o Fotuni ou números de decisão dele; a decisão equivalente aqui é D-016 ou uma nova `D-0XX`.
- Logo, nome, favicon, imagens de `assets/brand` e textos do domínio de estúdio fotográfico **não** são copiados.
- Na F0, portar também o `design-system.test.ts` (sem `rounded-xl`, sem sombras soltas) e somar uma regra que barre cor com chroma fora dos tokens semânticos (ex.: classes `bg-red-*`, `text-green-*`, `amber-*`).

### 1.9 Skills de crítica de interface

Toda fase que entrega ou altera tela (F0, F1, F2, F3, F6, F7, F8, F9) termina com uma crítica de UI **antes** do relatório da fase, usando as skills abaixo. A crítica não interrompe a execução (§1.1).

| Skill | Uso |
|---|---|
| `impeccable` | Crítica principal: nota pelas 10 heurísticas, detector automático, achados com prioridade P0 a P3. Também `polish`/`audit` no fim do bloco |
| `taste-skill` (design-taste-frontend) | Checagem anti-"cara de template": hierarquia, densidade, especificidade do domínio |
| `shadcn` (e `shadcn-ui` como referência) | Uso correto dos componentes, composição, variantes e instalação no `packages/ui` |
| `web-design-engineer` | Revisão de layout, tipografia, espaçamento e QA no navegador |
| `information-architecture` | Menu, nomes, caminhos entre telas e estrutura de URL |
| `heuristic-evaluation` | Avaliação pelas 10 heurísticas de Nielsen com severidade |
| `web-design-guidelines` | Conformidade com as Web Interface Guidelines e acessibilidade |
| `emil-design-eng` | Acabamento: estados, microinterações, detalhes que dão qualidade |

Como aplicar:
- Rodar com o admin de pé (seed carregado), nas larguras 1440 e 390, tema claro e escuro.
- Gravar cada crítica em `docs/criticas/FN-<tela>.md` com nota, tabela de achados (ID, prioridade, heurística, onde, o quê, correção) e o método usado.
- Achados **P0 e P1** são corrigidos na própria fase, antes da validação do §1.2. **P2 e P3** vão para `EVOLUCOES.md` com o ID da crítica.
- Ao fim do Bloco P1 (F4) e da F10, uma crítica geral do admin inteiro com `impeccable` + `heuristic-evaluation`.

### 1.10 Divisão de modelos (padrão do projeto)

| Papel | Modelo | Agente (`.claude/agents/`) | Faz |
|---|---|---|---|
| Advisor / revisor | **Opus** | sessão principal + `revisor` | Orquestra as fases, revisa planos e diffs, decide o que é P0/P1, confere validação antes de fechar a fase |
| Planejamento | **Fable** | `planejador` | Plano de cada fase: arquivos, schema, contratos, ordem dos commits, riscos |
| Escrita de código | **Sonnet** | `escritor` | Implementa o plano aprovado: código, testes, migrations, correções da crítica de UI |
| Comandos simples | **Haiku** | `leitor` | Listar diretórios, ler/contar arquivos, rodar comandos de leitura e cálculos básicos, resumir saídas |

Fluxo por fase: `planejador` (Fable) escreve o plano → Opus revisa → `escritor` (Sonnet) implementa → Opus revisa o diff, roda a validação (§1.2) e a crítica de UI (§1.9). Tarefas mecânicas de leitura vão para o `leitor` (Haiku), nunca para Opus ou Sonnet.

Divisão da leitura antes do plano:
- **Leitura mecânica, com o `leitor` (Haiku):** listar pastas, conferir se arquivos existem, contar, levantar versões, portas e estado do git. O resultado vai pronto no pedido ao `planejador`, que não repete esse levantamento.
- **Leitura para decidir, com o `planejador` (Fable):** ler código, documentos e o repositório de referência do §1.8 para escolher o que fazer e como adaptar. Essa leitura não é resumida pelo Haiku, porque o resumo perde os detalhes de que o plano depende.

---

## 2. Roteiro

### Bloco P1 — Almoxarifado (núcleo)

#### F0 — Fundação e inventário do ambiente
- Inventário read-only do servidor (SO, RAM/disco livres, `docker ps`, redes, organização do Caddy) em `deploy/INVENTARIO.md`, sem segredos.
- Monorepo pnpm: `apps/{api,admin}`, `packages/{shared,ui}` (o `apps/portal` só nasce na F8); tsconfig base, ESLint, Prettier, Vitest; Compose de desenvolvimento.
- `DECISOES.md` com D-001 a D-016 (`CONTEXT §5`); `EVOLUCOES.md` com cabeçalho.
- API com healthcheck; admin com shell de navegação e tema monocromático no padrão do §1.8 (tokens, shell, `DataList`, `RowActions`, `ErroCarga`, `Field`, wizard, teste do design system); auth do realm `equipe` (`ADMIN`, `ALMOXARIFE`, `ATENDENTE`).

#### F1 — Catálogo e composição
- Schema + CRUD: TipoPeca (com `rastreio`, condição mínima, limiares de reavaliação), Grade/Tamanho, Modelo, Variante, Kit/KitItem.
- Admin: telas de catálogo; editor de kit (itens, quantidade, obrigatoriedade, regra de cor, condição mínima).
- Seed realista: 5 tipos de peça, 2 grades, 2 kits.
- Testes: validações de grade × tipo; kit sem item obrigatório é rejeitado.

#### F2 — Almoxarifado
- Schema: Local (árvore), Fornecedor, LoteEntrada/LoteItem, Unidade, Saldo, Movimento. Migration SQL com `CHECK (qtd >= 0)`.
- `AlmoxarifadoService.movimentar()` com todos os tipos de `CONTEXT §2.5 RA-02` e as transições de status (§2.4) e condição (§2.3).
- Entrada por lote (gera unidades e códigos em massa, ou soma saldo); entrada de acervo legado com condição avaliada; importação por CSV.
- Etiquetas com QR/código de barras, impressão em lote.
- Admin: lista de unidades com filtros (tipo, modelo, tamanho, cor, **condição**, status, local); ficha da unidade com linha do tempo; tela de movimentação em lote por leitura de código; transferência de local; mudança de condição com motivo e foto; baixa.
- Fila de reavaliação (peças acima do limiar de usos).
- Testes obrigatórios:
  - transições inválidas de status e de condição rejeitadas; condição não melhora sem `RESTAURACAO`;
  - `NOVA`→`SEMINOVA` automática no primeiro retorno, e só nela;
  - saldo nunca negativo sob movimentos concorrentes (integração com Postgres real);
  - **consistência**: reconstruir estado a partir de `Movimento` = projeção atual;
  - unidade só em tipo `UNITARIO`, saldo só em `QUANTIDADE`; código nunca reaproveitado.

#### F3 — Inventário, composição montável e painel de estoque
- Contagem de inventário: abrir por local/tipo, contar (leitura ou número), relatório de divergência, aprovação por `ADMIN` gera `AJUSTE_INVENTARIO`.
- Cálculo de **becas completas montáveis** e **peça-gargalo** (`CONTEXT §2.6`) como função pura em `packages/shared`, exposta pela API nos recortes "em estoque agora" e "acervo apto total", no total e por tamanho.
- Estoque mínimo e alertas.
- Painel de estoque com os insights de `CONTEXT §3.1`; export CSV.
- Testes: montáveis com dataset fixo e resultado calculado à mão (incluindo item opcional, quantidade > 1, condição mínima do kit); divergência de inventário não altera estoque antes da aprovação.

#### F4 — Pacote de produção v1 (almoxarifado)
- `deploy/`: Compose de produção, snippet do Caddy, backup cifrado + restore testado, healthchecks, logs.
- Runbook de deploy e rollback em `deploy/README.md`.
- Não executar deploy (§1.6); deixar tudo pronto para o humano aplicar.
- Roteiro de carga inicial do acervo real (importação + etiquetagem + primeira contagem).

### Bloco P2 — Locação

#### F5 — Disponibilidade
- Migration SQL: `btree_gist`, exclusion constraint em `AlocacaoUnidade`.
- `DisponibilidadeService`: `consultar`, `reservar`, `liberar`, holds; cálculo do período de bloqueio em `packages/shared`; `DemandaNegada`.
- Montáveis ganha o recorte "disponível em uma data".
- Testes: bordas de período e buffers; **N reservas paralelas para a última peça → exatamente 1 sucesso**; hold expirado deixa de contar sem job; peça em `MANUTENCAO` ou abaixo da condição mínima reduz capacidade.

#### F6 — Pedidos e operação
- Pedido de balcão; máquina de estados; separação (vincula unidade por leitura), retirada, devolução com conferência e **reavaliação de condição**, avaria com foto.
- Saídas e retornos passam a ser gerados pelo pedido, via `movimentar()` com `origemRef`.
- Cobranças e pagamentos manuais; multa; caução.
- Testes: transições válidas/inválidas; devolução incrementa `usos` e dispara fila de reavaliação.

#### F7 — Calendário
- Mês/semana: retiradas, devoluções, eventos, higienização. Heatmap variante × dia com faltas. Tela "Hoje".

### Bloco P3 — Clientes externos

#### F8 — Portal
- Criar `apps/portal`. Catálogo de kits, guia de medidas, datas, disponibilidade ao vivo, carrinho com hold, confirmação.
- Realm `cliente` (link mágico); acompanhamento por token; e-mails e lembretes (BullMQ); consentimento LGPD; rate limit; `EventoFunil`.
- Playwright: reserva ponta a ponta; duas sessões disputando a última peça; nenhuma rota devolve dado de outro cliente.

#### F9 — Turmas
- Cadastro de turma, link, formulário do formando, grade consolidada tamanho × estoque com faltas, confirmação em lote, mutirão de retirada/devolução, cor `POR_TURMA`.

### Bloco P4

#### F10 — Insights de locação e release
- Views SQL para `CONTEXT §3.2`; sugestão de compra com a conta exposta; testes com dataset fixo.
- Atualizar artefatos e runbook de `deploy/` para a versão completa.

---

## 3. Prompt de início

```
Leia CONTEXT.md e INSTRUCTIONS.md. Execute as fases F0 a F10 em sequência, sem parar entre elas.
A cada fase: validação (§1.2) e relatório em RELATORIO.md (§1.5).
Suposições vão para DECISOES.md como [REVISAR]. Só interrompa nos casos do §1.7.
Ao terminar tudo, entregue o fechamento do §5.
```

---

## 4. Critérios de pronto (globais)

- Nenhuma referência a Fotuni/FotoManager em código, config, env ou UI (o padrão visual copiado pelo §1.8 também não cita o Fotuni).
- Teste do design system verde (raios, sombras e cores fora dos tokens); contraste conferido nos dois temas.
- Crítica de UI (§1.9) registrada em toda fase com tela, sem P0/P1 abertos.
- Nenhum caminho altera estoque fora de `AlmoxarifadoService.movimentar()`.
- Teste de consistência movimentos × projeção verde em toda fase a partir da F2.
- Teste de concorrência de reserva verde em toda fase a partir da F5.
- `.env.example`, `DECISOES.md` e seed atualizados.

---

## 5. Pontos de validação humana (todos no fim)

Ao concluir a F10, pare e entregue um fechamento único com `RELATORIO.md`, as decisões `[REVISAR]` e a lista abaixo preenchida. Nada daqui bloqueia a execução; tudo é revisado de uma vez.

| # | Ponto | Origem | O que o humano valida | Padrão assumido até lá |
|---|---|---|---|---|
| 1 | Infra do ambiente | F0 | Inventário do servidor; containers próprios × reaproveitados; nome e domínio | Containers próprios (D-015); domínio em variável de ambiente |
| 2 | Catálogo e kits | F1 | Tipos de peça, grades e composição da beca padrão | Seed de exemplo, tudo editável no admin |
| 3 | Escala de condição | F1–F2 | Cinco níveis do `CONTEXT §2.3`; se `DESGASTADA` pode ser alugada | Cinco níveis; `DESGASTADA` não apta |
| 4 | Modelo de movimentos | F2 | Tipos de movimento, transições de status e condição, teste de consistência | `CONTEXT §2.3–2.5` |
| 5 | Locais e leitura de código | F2 | Organização física do almoxarifado; leitor USB e/ou celular | Árvore livre de locais; ambos suportados |
| 6 | Composição montável | F3 | Conferir o cálculo de becas completas e peça-gargalo com um caso real | `CONTEXT §2.6` |
| 7 | Deploy do almoxarifado | F4 | Aplicar snippet do Caddy, subir o Compose, testar restore, carregar e conferir o acervo real | Artefatos prontos em `deploy/`, nada aplicado |
| 8 | Algoritmo de disponibilidade | F5 | Buffers reais de preparação/higienização; revisão do teste de concorrência | Prep 1 dia, higienização 2 dias |
| 9 | Regras comerciais | F6 | Modelo de preço, sinal, caução, multa, política de cancelamento, gateway | Preço por kit; pagamento manual; valores parametrizados |
| 10 | Portal e LGPD | F8 | Textos de consentimento, e-mails, canal de lembrete | E-mail; textos provisórios marcados |
| 11 | Turmas | F9 | Se turma é o canal principal e como é o mutirão | Fluxo do `CONTEXT §2.7` |
| 12 | Deploy final | F10 | Revisar o histórico da `main` e fazer o deploy | `main` no GitHub, nada publicado no servidor |

Ordem sugerida de revisão: 1 → 4 → 6 → 7 (almoxarifado em uso) e só depois 8 → 12.
