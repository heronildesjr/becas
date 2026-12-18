# Relatório de execução

## Fase F0: Fundação e inventário do ambiente

Entregue:
- Repositório git com remoto `origin` (GitHub). Monorepo pnpm com `apps/api`, `apps/admin`, `packages/shared`, `packages/ui` e `tools/verificacoes`. Configuração base de TypeScript strict, ESLint (`noInlineConfig`, `--max-warnings 0`), Prettier e Vitest.
- Docker de desenvolvimento próprio, projeto Compose `becas`: Postgres 16 (bancos `becas` e `becas_test`), Redis e MinIO, só em loopback, nas portas 4712 a 4715.
- `deploy/INVENTARIO.md` com os comandos de inventário do servidor (sem SSH configurado, o levantamento fica para o humano).
- `DECISOES.md` com D-001 a D-039 e `EVOLUCOES.md` com os itens adiados.
- API NestJS 11 + Prisma 7:
  - healthcheck (`/api/health` e `/api/health/ready`);
  - auth do realm equipe: JWT de 15 min em memória e refresh rotativo em cookie httpOnly, com revogação de família;
  - papéis `ADMIN`, `ALMOXARIFE` e `ATENDENTE`, com negação por padrão;
  - usuários com proteção do último ADMIN;
  - seed idempotente do ADMIN inicial;
  - limite de tentativas no login e no refresh.
- `@becas/ui`:
  - tema monocromático com contraste medido por teste;
  - 18 primitives shadcn adaptados (pt-BR, sem `tw-animate-css`);
  - componentes de padrão: DataList, RowActions, ErroCarga, Field, wizard, PageHeader, EmptyState;
  - hooks de listagem na URL e proteção de descarte;
  - teste de design system.
- Admin React 19 + Vite 7:
  - login;
  - shell com menu por papel, busca Ctrl+K e menu da conta;
  - início vazio;
  - tela de usuários.
- Mapa de arquitetura de informação das fases seguintes em `docs/arquitetura-informacao.md`.
- Plano e contratos em `docs/planos/`. Críticas de UI em `docs/criticas/`. Script de capturas em `scripts/capturas.mjs`.

Validação: `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build`, verde (exit 0 nas quatro etapas), rodada pela sessão principal depois das correções. Testes:

| Pacote | Testes |
|---|---|
| shared | 15 |
| ui | 114 |
| api | 75 (integração em Postgres real) |
| admin | 16 |
| verificacoes (fronteira) | 1 |
| **Total** | **221** |

Os testes da API exigem a infra Docker de pé (`pnpm infra:up`).

Decisões registradas: D-017 a D-039.

Crítica de UI (§1.9):
- **Nota:** 29/40 (Bom). Sem P0 nem P1. Relatórios em `docs/criticas/F0-resumo.md`, um arquivo por tela.
- **Método:** a skill `impeccable` fez duas avaliações isoladas. A primeira foi uma revisão de design com `heuristic-evaluation`, `information-architecture`, `taste-skill`, `emil-design-eng` e `web-design-engineer`; `web-design-guidelines` e `shadcn` foram aplicadas de memória. A segunda reuniu o detector e checagens com Playwright.
- **Corrigidos na fase (D-039):** os P2 e P3 de acessibilidade e de navegação baratos, a saber F0-UI-01 a 04, F0-USUARIOS-09 e 11, F0-SHELL-02 e F0-LOGIN-04.
- **Adiados:** os demais P2 e P3 foram para o `EVOLUCOES.md`. Os principais são o Início sem ação para ALMOXARIFE e ATENDENTE, "Gerar senha" no cadastro e a descrição do que cada papel permite.

Revisão de código (agente `revisor`):
- **Achados:** nenhum P0 nem P1.
- **Corrigidos:** os 3 P2 e os P3 baratos (F0-REV-01 a 08, 10 e 11). Eram eles:
  - 4xx que viravam 500;
  - `TRUST_PROXY` não exigido em produção;
  - busca que perdia o termo no Voltar;
  - texto com codificação corrompida;
  - login sem checagem de origem;
  - autorredefinição de senha;
  - regras do teste de design system;
  - `COOKIE_SECURE` fixo no exemplo.
- **Registrados:** F0-REV-09 entrou como D-038. F0-REV-12, 13 e 14 foram para o `EVOLUCOES.md`.

Fora do previsto / pendente:
- **Proxy do Vite:** em 7.x, a forma curta liga `changeOrigin` e quebrava refresh e logout. Corrigido com `changeOrigin: false` explícito.
- **Inventário do servidor:** não executado (sem SSH). Os comandos estão em `deploy/INVENTARIO.md` (ponto 1 do §5).
- **Bundle principal do admin:** cerca de 970 kB. O build avisa, mas não falha. Candidato a code-splitting numa fase futura.
- **Aviso de console em dev:** vem do `next-themes` 0.4.6 com React 19 ("script tag while rendering"). Não afeta o funcionamento.
- **Refresh rotativo com duas abas reais:** não conferido manualmente. Os testes cobrem a janela de 10 s no servidor.
- **Fluxo de git:** a F0 começou numa branch `fase/f0-fundacao` e foi trazida para a `main` por avanço rápido, sem commit de merge. Da F1 em diante, o trabalho vai direto na `main` (§1.1).

Como testar manualmente:
1. `pnpm install`.
2. Copiar `.env.example` para `.env` e preencher os segredos.
3. `pnpm infra:up`, `pnpm db:migrate` e `pnpm db:seed`.
4. `pnpm iniciar` e abrir `http://127.0.0.1:4711`.
5. Entrar com `SEED_ADMIN_EMAIL` e `SEED_ADMIN_SENHA` do `.env`.
6. Recarregar a página: a sessão continua.
7. Em Usuários: criar um ALMOXARIFE, editar, redefinir a senha dele e desativá-lo (pede confirmação).
8. Entrar como ALMOXARIFE: o menu não mostra "Administração", e `/usuarios` leva à tela de sem acesso.
9. Usar Ctrl+K e alternar o tema.
10. Sair.
11. `pnpm capturas` gera as capturas da crítica em `docs/criticas/capturas/F0/`.

Suposições [REVISAR]: D-018 (versões abaixo das `latest`), D-019 (Prisma 7), D-020 (snake_case, UUID v7), D-021 (estratégia de sessão), D-022 (argon2id e senha mínima de 10), D-023 (guard lê papel no banco), D-024 (contrato HTTP), D-025 (ADMIN por seed, sem recuperação por e-mail), D-030 (tela de usuários na F0), D-033 (portas e imagem `pgsty/minio`), D-034 (nome em variável, marca tipográfica), D-038 (access token vale até 15 min após logout ou troca de senha).

## Fase F1: Catálogo

Entregue:
- `@becas/shared`: enums `Condicao`, `Rastreio` e `RegraCor`; normalização de texto e chave de unicidade (`chaveTexto`); schemas e regras de grade, tipo de peça, modelo, variante e kit (composição, condição mínima, grade x tipo); permissões de escrita do catálogo e descrição dos papéis.
- API (`/api/catalogo/*`, só GET, POST e PATCH):
  - migrations `0003_catalogo` (gerada), `0004_catalogo_checks` e `0005_catalogo_checks_ajuste` (SQL manual com CHECKs e a função `limiares_validos`);
  - grades com tamanhos, tipos de peça, modelos, variantes com geração em lote idempotente e prévia, kits com itens;
  - resumo, busca e cores do catálogo, considerando o ativo efetivo;
  - escrita de grades, tipos e kits só para ADMIN; modelos e variantes para ADMIN e ALMOXARIFE; 403 antes da validação;
  - todas as escritas em transação serializável; corrida devolve 409 "Tente de novo";
  - seed de exemplo ligado por `SEED_CATALOGO_EXEMPLO` (3 grades, 5 tipos, 5 modelos, 25 variantes, 2 kits), que só cria o que falta.
- `@becas/ui`: `Checkbox`, `Textarea`, `NumberField`, `TextareaField`, `CheckboxField`, `DetailPage` e `DetailHeader`; paginação oculta em página única com contagem anunciada; diálogos devolvem o foco a quem os abriu e têm rodapé fixo.
- Admin:
  - grupo Catálogo no menu com tipos de peça, grades, modelos, variantes e kits;
  - geração de variantes em lote com prévia "nova" e "já existe";
  - editor de kit em página própria, com prévia ao vivo da composição e bloqueio de saída;
  - desativação com "Desfazer" (catálogo e usuários) e descrição do que cada papel permite;
  - Início com primeiros passos e contagens reais; busca Ctrl+K encontra itens do catálogo.
- Contratos em `docs/planos/F1-contrato-api.md` e `F1-contrato-ui.md`.

Validação: `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build`, verde (exit 0 nas quatro etapas), rodada pela sessão principal depois das correções. Testes:

| Pacote | Testes |
|---|---|
| shared | 70 |
| ui | 133 |
| api | 185 (integração em Postgres real) |
| admin | 71 |
| verificacoes (fronteira) | 1 |
| **Total** | **460** |

Decisões registradas: D-040 a D-059.

Crítica de UI (§1.9):
- **Nota:** 29/40 (Bom), no commit `5c54114`, antes das correções. Relatórios em `docs/criticas/F1-resumo.md`, um arquivo por tela.
- **Método:** duas avaliações isoladas da skill `impeccable`: revisão de design com as skills do §1.9 (`shadcn` não carregou, como na F0) e evidência automática com detector renderizado autenticado e Playwright.
- **Achados:** 0 P0, 2 P1, 14 P2, 32 P3.
- **Corrigidos na fase (D-058):** os 2 P1 (foco perdido ao fechar diálogo; busca sem nome acessível) e 13 dos 14 P2 (foco ao mover e remover itens e tamanhos, regiões vivas das prévias e da busca, prévia do kit antes dos botões no celular, rodapé fixo dos diálogos, campo de cores, legenda dos tamanhos). Conferidos depois com Playwright (28 de 28).
- **Adiados:** F1-SHELL-01 (menu recolhido para o ADMIN, pede nova decisão) e os demais P3, no `EVOLUCOES.md`.

Revisão de código (agente `revisor`):
- **Achados:** nenhum P0 nem P1; 2 P2 e 9 P3.
- **Corrigidos:** F1-REV-01 (kit não salvava depois de endurecer a condição do tipo), F1-REV-02 (grade inativa tratada como ancestral só no admin), F1-REV-03, 04 (CHECKs alinhados ao shared na migration 0005), 05, 06, 08, 09 e 11.
- **Registrados:** F1-REV-07 e F1-REV-10 no `EVOLUCOES.md`.

Fora do previsto / pendente:
- **Corrida serializável virava 500:** com o adapter do pg (Prisma 7), a falha 40001 chega como `DriverAdapterError` e não como P2034. Achado pelo teste novo do F1-REV-11 e corrigido em `transacao.ts` (D-059). Afetava também a F0 (desativação simultânea de admins).
- **Teste da F0 afrouxado:** "dois administradores não se desativam ao mesmo tempo" aceita 401 ou 409 para o perdedor, porque o guard pode ver o usuário já desativado. O caminho do 409 passou a ter teste de serviço próprio.
- **Banco de dev:** recebeu o seed de exemplo e as migrations 0003 a 0005, sem reset. Um kit criado na verificação do lote E foi apagado por SQL; o revisor conferiu que nada ficou inconsistente.
- **Aviso de console em dev** do `next-themes` continua (registrado no `EVOLUCOES.md`).
- **Bundle do admin** continua acima do aviso do Vite; telas do catálogo já carregam sob demanda.

Como testar manualmente:
1. `pnpm infra:up`, `pnpm db:migrate`, `pnpm --filter @becas/shared build`.
2. Com `SEED_CATALOGO_EXEMPLO=true` no `.env`, `pnpm db:seed`.
3. `pnpm iniciar` e entrar como ADMIN em `http://127.0.0.1:4711`.
4. Início: os primeiros passos mostram as contagens do catálogo.
5. Catálogo > Grades: editar a grade de becas, mover e remover um tamanho sem variantes; um tamanho com variantes não se remove.
6. Catálogo > Tipos de peça: trocar para "Por quantidade" limpa os limiares; tentar desativar "Beca" mostra que está em kit ativo.
7. Catálogo > Variantes > Gerar em lote: escolher modelo, tamanhos e uma cor nova e outra existente; a prévia separa "nova" de "já existe"; criar duas vezes não duplica.
8. Catálogo > Kits: abrir "Beca completa", mudar a quantidade e tentar sair sem salvar (pede confirmação); criar kit só com item opcional mostra o erro.
9. Desativar um modelo e usar "Desfazer" no aviso.
10. Entrar como ALMOXARIFE: escreve modelos e variantes, só lê grades, tipos e kits. Como ATENDENTE: só leitura.
11. Ctrl+K com "beca" encontra tipos, modelos e kits.
12. `pnpm capturas` gera as capturas em `docs/criticas/capturas/F1/`.

Suposições [REVISAR]: D-040 (papéis do catálogo), D-041 (condições e padrão USADA), D-042 (toda variante tem tamanho), D-043 (coluna de chave), D-044 (cor em texto livre), D-045 (sem exclusão física), D-046 (grade e kit como agregados), D-047 (regras do item de kit), D-048 (diferenças em relação ao CONTEXT §4.3), D-049 (limiares de reavaliação), D-050 (medidas em cm), D-051 (contrato do catálogo), D-052 (invariantes no service), D-055 (seed de exemplo), D-057 (rastreio livre na F1).

## Fase F2: Almoxarifado

Entregue:
- `@becas/shared`: tabela de transições de status e condição como fonte única (21 linhas), código da unidade com dígito verificador, reconstrução do estoque a partir do livro, regras do CSV, dinheiro em centavos, data do negócio e permissões do almoxarifado.
- API (`/api/almoxarifado/*` e `/api/arquivos/*`):
  - migrations `0006_almoxarifado` (gerada), `0007_almoxarifado_checks` e `0008_almoxarifado_correcao_baixa` (SQL manual, CHECK `qtd >= 0` e regras de condição);
  - `AlmoxarifadoService.movimentar()` como único ponto de escrita do estoque, com os 14 tipos de movimento, tudo ou nada e erro por peça; guarda estática em `tools/verificacoes` proíbe escrita fora dele;
  - concorrência: transação serializável, travas em ordem fixa, nova tentativa automática e CHECK como rede (D-065);
  - entradas por lote (compra e acervo legado), importação por CSV em dois passos com idempotência, correção de baixa pela API;
  - locais em árvore, fornecedores, consultas de unidades, saldos, movimentos e fila de reavaliação;
  - fotos no MinIO com URL assinada pela própria API;
  - bloqueio da troca de rastreio de tipo que já teve movimento (D-057, D-082);
  - verificação de consistência movimentos x projeção em todo teste do almoxarifado e no script `estoque:verificar`;
  - seed de exemplo ligado por `SEED_ALMOXARIFADO_EXEMPLO`.
- `@becas/ui`: abas, interruptor, popover, campo de escolha com busca, abas e seções de detalhe, campos de data e dinheiro, recarga visível na lista, estilos de impressão; diálogos abertos por menu devolvem o foco ao gatilho.
- Admin: grupo Almoxarifado com unidades e ficha com linha do tempo, movimentos com motivo e foto, baixa, movimentação em lote por leitor USB ou câmera, saldos por variante, entradas com assistente, importação de CSV, locais, fornecedores, fila de reavaliação, etiquetas com QR e Code 128 em 4 modelos de folha; almoxarifado na busca (inclusive por código) e no Início.
- Contratos em `docs/planos/F2-contrato-api.md` e `F2-contrato-ui.md`.

Validação: `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build` e `pnpm --filter @becas/api estoque:verificar`, verdes (exit 0), rodados pela sessão principal depois das correções. Testes:

| Pacote | Testes |
|---|---|
| shared | 255 |
| ui | 196 |
| api | 512 (integração em Postgres real e MinIO) |
| admin | 386 |
| verificacoes (fronteira e escrita do estoque) | 7 |
| **Total** | **1356** |

Estoque de desenvolvimento: "Estoque consistente: 53 unidades e 165 movimentos conferidos." Build do admin em produção: `index` de 797 kB (250 kB gzip).

Decisões registradas: D-060 a D-089.

Revisão de código (agente `revisor`), em dois momentos:
- **Ponto de controle do motor (B1 a B9):** nenhum P0 nem P1; 3 P2 (ajuste de inventário escolhia a regra errada; erro de operação em lote não apontava a peça; testes não provavam a nova tentativa) e 11 P3. Todos corrigidos antes de seguir (F2-REV-01 a 14).
- **Fase inteira:** nenhum P0 nem P1; 7 P2 e 9 P3 (F2-REV-15 a 30). Corrigidos: câmera ligada quando o detector falha e lendo em aba escondida, lista de leitura sem bloqueio de saída, Enter da busca tomado pela leitura de código, lote de origem chegando ao atendente pela API, verificação de estoque sem foto única do banco, telas do almoxarifado no pacote principal, e os P3. F2-REV-29 (fotos órfãs) foi para o `EVOLUCOES.md`.

Crítica de UI (§1.9):
- **Nota:** 27/40 (Bom), no commit `49c5502`, antes das correções. Relatórios em `docs/criticas/F2-resumo.md`, um arquivo por grupo de telas.
- **Achados:** 0 P0, 2 P1, 22 P2, 56 P3.
- **Corrigidos na fase (D-089):** os 2 P1 (lote legado herdava a condição "Nova"; foco perdido ao fechar diálogo aberto por menu), 20 dos 22 P2 (vazamento e rolagem no celular por grade sem coluna base, com regra nova no teste de design system; "Avançar" com erro sem foco; movimentação que não dizia por que travava; importação com campo de arquivo em inglês, erros técnicos e sem região viva; ficha com ações sem hierarquia; entre outros) e 32 P3. Conferidos com Playwright.
- **Adiados:** F2-SHELL-01 e F2-FICHA-02 e 24 P3, no `EVOLUCOES.md`.

Fora do previsto / pendente:
- **Build do admin saía em modo de desenvolvimento** desde a F0, porque o Vite lia `NODE_ENV=development` do `.env` da raiz. Corrigido com `apps/admin/scripts/build.mjs` (D-088); o pacote principal caiu de 1.185 kB para 797 kB.
- **Produção exige novas variáveis:** `S3_ENDPOINT`, `S3_ACCESS_KEY` e `S3_SECRET_KEY` (fotos). Conferir no compose de deploy (F4).
- **Correção de baixa:** a API aceita (`corrigeBaixaId`, D-084); a ação na tela foi cortada (F2-FICHA-02).
- **Fila de reavaliação** conta só peças no almoxarifado (D-086); peça alugada entra quando volta.
- **Menu:** com o grupo Almoxarifado, os três papéis passam a ver os grupos recolhidos. A regra não mudou e segue para decisão do usuário (F1-SHELL-01, D-078).
- **Banco de dev:** recebeu o seed do almoxarifado e movimentos feitos nas verificações no navegador (um lote 4 de teste, transferências e uma mudança de condição); a verificação de consistência está verde.
- **Não verificável sem aparelho:** leitor USB real, câmera lendo QR e Code 128, câmera fora de `localhost` (exige HTTPS), teclado virtual no iPhone e impressão em folha real. As medidas das etiquetas são suposição (D-072).
- **Aviso de console em dev** do `next-themes` continua (registrado no `EVOLUCOES.md`).

Como testar manualmente:
1. `pnpm infra:up`, `pnpm db:migrate`, `pnpm --filter @becas/shared build`.
2. Com `SEED_CATALOGO_EXEMPLO=true` e `SEED_ALMOXARIFADO_EXEMPLO=true`, `pnpm db:seed`; depois `pnpm --filter @becas/api estoque:verificar`.
3. `pnpm iniciar` e entrar como ADMIN em `http://127.0.0.1:4711`.
4. Almoxarifado > Entradas > Nova entrada: lote de compra com uma beca e um item por quantidade; no detalhe, imprimir as etiquetas (visualizar a impressão).
5. Almoxarifado > Movimentação: digitar ou ler os códigos das etiquetas, escolher "Dar saída" e aplicar; depois "Retorno" para Higienização.
6. Abrir a ficha de uma unidade: linha do tempo, mudar a condição com motivo e foto, transferir de local.
7. Entradas > Importar CSV: baixar o modelo, enviar, conferir a prévia e importar; reenviar o mesmo arquivo dá "já importado".
8. Saldos: abrir uma variante por quantidade e transferir parte do saldo; pedir mais do que existe mostra o erro.
9. Reavaliação: reavaliar uma peça e ver a contagem do menu cair.
10. Entrar como ALMOXARIFE (sem baixa) e como ATENDENTE (só consulta, sem custo nem lote).
11. `CAPTURAS_FASE=F2 pnpm capturas` gera as capturas em `docs/criticas/capturas/F2/`.

Suposições [REVISAR]: D-060 a D-075, D-078, D-079, D-084 e D-086 (ver `DECISOES.md`).

## Fase F3: Estoque

Entregue:
- `@becas/shared`: cálculo puro das becas completas montáveis e da peça que limita (`calcularMontaveis`, nos recortes "em estoque agora" e "acervo apto total", por cor e por tamanho, com próximo patamar), classificação das divergências de inventário (`classificarItem`, total: nada fora da tabela gera ação), montagem do ajuste, regras do estoque mínimo, CSV pt-BR (`gerarCsv`) e permissões do estoque.
- API (`/api/estoque/*`):
  - migrations `0009_estoque` (gerada), `0010_estoque_checks` e `0011_contagem_item_texto` (SQL manual);
  - contagem de inventário: abertura por local (com descendentes) e/ou tipo, escopo congelado, contagem cega por padrão garantida no servidor, leitura por código e contagem por quantidade, encerrar, reabrir, cancelar, escopos sobrepostos recusados;
  - aprovação só pelo ADMIN, em transação serializável, gerando `AJUSTE_INVENTARIO` e `TRANSFERENCIA_LOCAL` pelo motor de movimentos com `origemRef contagem:<id>`; item mexido depois de contado fica fora do ajuste;
  - montáveis, estoque mínimo por variante e alertas, painel com os 12 indicadores do CONTEXT §3.1, exportação CSV de unidades, saldos e divergências (com teto de linhas);
  - seed de exemplo ligado por `SEED_ESTOQUE_EXEMPLO`.
- `@becas/ui`: `StatCard`, `BarraDeValor`, `ExportarCsvButton`; abas de detalhe que podem ficar montadas; tabela rolável alcançável por teclado.
- Admin: grupo Estoque com painel (Composição, Acervo, Movimento, Inventário), inventários (lista, nova contagem, contar por leitura com leitor USB ou câmera e por quantidade, divergências, aprovação) e alertas; mínimo na variante, cor fixa no item de kit, resumo do estoque no Início, exportar unidades e saldos, "Ajuste de inventário (contagem N)" na ficha da unidade.
- Contratos em `docs/planos/F3-contrato-api.md` e `F3-contrato-ui.md`.

Validação: `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build` e `pnpm --filter @becas/api estoque:verificar`, verdes (exit 0), rodados pela sessão principal depois das correções. Testes:

| Pacote | Testes |
|---|---|
| shared | 366 |
| ui | 215 |
| api | 700 (integração em Postgres real e MinIO) |
| admin | 465 |
| verificacoes (fronteira e escrita do estoque) | 7 |
| **Total** | **1753** |

Testes obrigatórios do INSTRUCTIONS: montáveis com o conjunto de dados fixo do plano, calculado à mão, batendo número a número no shared e pela API (dois recortes, por cor e por tamanho, com o empate do capelo 56); divergência que não altera o estoque antes da aprovação (fotografia das linhas inteiras de unidade, saldo, saldo_fora e livro, com contagem cega e não cega). Concorrência: testes com movimento segurado em voo provam que a aprovação e a leitura esperam e repetem; sem as travas, eles falham.

Estoque de desenvolvimento: "Estoque consistente: 53 unidades e 176 movimentos conferidos." Build do admin em produção: `index` de 819 kB (257 kB gzip).

Decisões registradas: D-090 a D-116.

Revisão de código, em dois momentos:
- **Ponto de controle da aprovação e da concorrência (depois do B6):** nenhum achado alto; 6 médios e baixos (F3-REV-01 a 06). O principal: faixas que chegavam a um local sem saldo daquele tamanho e condição durante a contagem viravam extraviadas na aprovação (confirmado com teste). Todos corrigidos antes do B7, com a migration 0011.
- **Fase inteira:** 1 alto e 9 médios e baixos (F3-REV-10 a 19). Corrigidos: números digitados na contagem por quantidade sumiam ao buscar, trocar de página ou de aba; fila do painel reiniciava os dias com mudança de condição; perdas contavam duas vezes a peça extraviada e baixada; 409 de estado não recarregava a contagem; encerrar com leituras na fila perdia leituras; troca de aba deixava a fila órfã; falha de recarga trocava a tela por erro; seed que podia ficar pela metade; corte de meses no fim do mês. F3-REV-19 (paradas por quantidade pelo primeiro movimento) aceito e escrito na amostra.

Crítica de UI (§1.9):
- **Nota:** 28/40 (Bom), no commit `1fbca18`, antes das correções. Relatórios em `docs/criticas/F3-resumo.md`, um arquivo por área.
- **Achados:** 0 P0, 2 P1, 14 P2, 62 P3.
- **Corrigidos na fase (D-116):** os 2 P1 (progresso somava as peças encontradas fora do previsto; "Local diferente" não dizia de onde a peça saía e mostrava números incoerentes, na tela e no CSV), os 14 P2 (foco perdido depois de ações que removem o próprio botão, tabelas roláveis fora do teclado, progresso cortado no celular, erro do painel aparecendo como vazio, peça sem custo como R$ 0,00, lista de inventários transbordando, alertas levando a lista vazia, entre outros) e 40 P3.
- **Adiados:** 22 P3 no `EVOLUCOES.md`, 4 deles com parte corrigida.

Fora do previsto / pendente:
- **Roteiro manual pelo script de capturas:** entrar no sistema exige credenciais do `.env`, que a sessão não lê. O roteiro do §13 rodou por script que carrega o `.env` dentro do próprio processo, sem imprimir valores, como o `scripts/capturas.mjs`. Ele achou os dois P1.
- **Banco de dev:** a contagem 3 do seed foi aprovada no roteiro (6 becas para extraviada, 3 faixas de sobra, 1 transferência); ficou o mínimo 50 na Faixa de cetim Amarelo ouro e a **contagem 4 aberta na Prateleira 1**, que bloqueia contagens novas que cruzem Prateleira 1, Caixa 1 e Caixa 2 até ser encerrada ou cancelada. Itens ENCONTRADO antigos do dev ficaram com local nulo (D-108).
- **CSV de saldos:** colunas renomeadas ("Em estoque", "Qtd. de locais"); planilha que dependa dos nomes antigos quebra (D-112).
- **Risco residual declarado (D-091):** um movimento que reservou o número de sequência antes da abertura e ainda está em voo quando a contagem grava um balde sem linha de saldo pode escapar da detecção. A janela é de milissegundos.
- **Correção de baixa sem tela:** a recusa na contagem manda "corrigir com nova entrada de acervo"; a API aceita, a tela não (F2-FICHA-02).
- **Menu:** com o grupo Estoque, os papéis têm 18, 17 e 10 itens, todos com grupos recolhidos (F1-SHELL-01, F2-SHELL-01, decisão do usuário).
- **Não verificável sem aparelho:** leitor USB e câmera na contagem, teclado virtual no iPhone; os CSVs foram conferidos pelos bytes, não abertos no Excel ou LibreOffice.

Como testar manualmente:
1. `pnpm infra:up`, `pnpm db:migrate`, `pnpm --filter @becas/shared build`.
2. Com `SEED_CATALOGO_EXEMPLO=true`, `SEED_ALMOXARIFADO_EXEMPLO=true` e `SEED_ESTOQUE_EXEMPLO=true`, `pnpm db:seed`; depois `pnpm --filter @becas/api estoque:verificar`.
3. `pnpm iniciar` e entrar como ADMIN em `http://127.0.0.1:4711`.
4. Estoque > Painel: trocar kit, cor e recorte na Composição e ver o total e a peça que limita; exportar o CSV de cada aba.
5. Estoque > Inventários > Nova contagem (num local sem contagem aberta): ler códigos de etiquetas, contar faixas por quantidade, encerrar.
6. Na aba Divergências, conferir faltas, sobras e "Local diferente" com o local do sistema; aprovar; abrir a ficha de uma peça em falta e ver "Ajuste de inventário (contagem N)".
7. Catálogo > Variantes: definir um mínimo acima do apto e ver o item em Estoque > Alertas e o contador no menu.
8. Entrar como ALMOXARIFE (conta, não aprova) e como ATENDENTE (painel sem valor, sem inventários nem alertas).
9. `CAPTURAS_FASE=F3 pnpm capturas` gera as capturas em `docs/criticas/capturas/F3/` (8 cenas dependem de haver contagem cega aberta e contagem em revisão no banco).

Suposições [REVISAR]: D-090, D-092, D-093, D-095 a D-098, D-103, D-107, D-111 e D-115 (ver `DECISOES.md`), além da D-091.

## Fase F4: Pacote de produção v1 (almoxarifado)

Entregue:
- `deploy/Dockerfile` com os alvos `api` (também roda migrations, criação do primeiro ADMIN e conferência do estoque) e `web` (admin estático num Caddy interno que repassa `/api`); `.dockerignore`.
- `deploy/compose.prod.yml` (projeto `becas`: postgres, minio, migrar, api, web, backup), sem porta publicada, com healthcheck e rotação de log em todos os serviços; variantes de borda `compose.borda-rede.yml` (rede externa compartilhada com o Caddy em container) e `compose.borda-loopback.yml` (Caddy no host, porta só em 127.0.0.1); modelos `producao.env.example` e `rclone.env.example`.
- Snippet do Caddy de borda em `deploy/caddy/becas.caddy`, para o humano aplicar.
- Backup em `deploy/backup/`: diário, banco e fotos num arquivo cifrado com `age` (chave privada fora do servidor), manifesto de linhas, retenção local e externa, cópia fora do servidor por `rclone`, healthcheck de 26 horas; `restaurar.sh` (sempre num banco novo, conferido, troca por renomeação) e `testar-restauro.sh`.
- Runbook em `deploy/README.md` (primeiro deploy, nova versão, rollback, backup, restauro, servidor perdido, operação) e roteiro da carga inicial do acervo em `deploy/CARGA-INICIAL.md` (levantamento, cadastro, planilha, importação, etiquetas, primeira contagem, conferências).
- Guarda estática `tools/verificacoes/deploy.test.mjs` (sem porta publicada, log e healthcheck, variáveis no modelo do `.env`, scripts em bash com LF).
- Crítica geral do admin (§1.9, fim do Bloco P1) em `docs/criticas/F4-geral.md`, com o script `scripts/capturas-geral.mjs`.

Validação: `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build`, verde (exit 0), depois das correções da crítica:

| Pacote | Testes |
|---|---|
| shared | 366 |
| ui | 215 |
| api | 700 (integração em Postgres real e MinIO) |
| admin | 465 |
| verificacoes (fronteira, escrita do estoque e deploy) | 12 |
| **Total** | **1758** |

Ensaio do pacote (Docker local, projeto `becas-ensaio`, sem tocar no `becas` de desenvolvimento; resultado real de cada passo):
1. `docker compose config` e `build` das três imagens: ok (API 1,17 GB, web 88 MB, backup 761 MB).
2. `up --wait` com banco vazio: migrations aplicadas, todos os serviços saudáveis em 26 s.
3. Primeiro ADMIN criado pela imagem; seed de exemplo carregado só no ensaio (`NODE_ENV=development` na execução); `verificar-estoque` consistente (52 unidades, 157 movimentos).
4. Por um Caddy de borda de teste na rede externa: SPA e rotas profundas 200, `index` com `no-cache` e assets `immutable`; login 200, refresh com `Origin` do mesmo host 200 e de outro host 403; cookie `Secure; HttpOnly; SameSite=Strict`.
5. IP do cliente medido com o mesmo Express e `trust proxy 2` atrás da mesma cadeia: `req.ip` é o do cliente; `X-Forwarded-For` forjado é descartado pela borda.
6. Variante de loopback: `web` publicado só em `127.0.0.1`, saúde e SPA respondendo.
7. Backup: arquivo cifrado (cabeçalho do age), 23 tabelas e 2 fotos, cópia para um remoto do rclone, healthcheck saudável.
8. Teste de restauro sem a chave: recusado; com a chave: linhas e fotos conferidas, banco de teste apagado.
9. Desastre: `down -v`, stack novo vazio, `restaurar.sh --producao --fotos`: mesmas linhas (157 movimentos, 52 unidades, 2 arquivos), estoque consistente, login com o ADMIN do backup e foto restaurada servida pela API.
10. Migration falhando numa atualização: `up` direto derrubou a API antiga (borda em 502). O runbook passou a rodar `docker compose run --rm migrar` antes do `up`; assim a falha para ali e a API antiga segue respondendo (conferido).
11. Agendador do backup calcula o próximo horário e encerra em 0 s no `docker stop`.
12. Ensaio derrubado com volumes, rede, containers e imagens removidos; volumes do `becas` de desenvolvimento intactos.

Decisões registradas: D-117 a D-124.

Crítica de UI (§1.9, crítica geral do admin inteiro com `impeccable` e `heuristic-evaluation`):
- **Nota:** 28/40 (Bom), no commit `5a4c5c3`, antes das correções. Igual à da F3, com perfil diferente: visibilidade do status e estética subiram, correspondência com o mundo real e consistência caíram. O problema do conjunto é o vocabulário que cada fase escolheu; os números repetidos entre telas batem todos.
- **Achados:** 0 P0, 1 P1, 7 P2, 20 P3. Método: duas avaliações isoladas (rubrica do `impeccable`; detector nas fontes e na página montada, mais Playwright com axe em todas as rotas e nos três papéis), 208 capturas em 1440 e 390, claro e escuro. Nada gravado no banco.
- **Corrigidos (D-124):** o P1 F4-VOCAB-01 (Saldos mandava procurar capelos, que são por unidade) e os P2 F4-PAINEL-01, F4-A11Y-02, F4-UI-01 e F4-UI-02.
- **Adiados:** os P2 F4-VOCAB-02, F4-VOCAB-03 e F4-A11Y-01 e os 20 P3 no `EVOLUCOES.md`.

Fora do previsto / pendente:
- **Nada aplicado em servidor** (§1.6): o inventário do servidor (`deploy/INVENTARIO.md`) segue sem resposta, por isso as duas variantes de borda.
- **Não ensaiado:** servidor real, Caddy de borda real com TLS e domínio, remoto externo real e o tempo do backup com o acervo real.
- **Redis fora da produção** até a F8 (D-119).
- **Imagem da API grande** (1,17 GB) por levar as ferramentas (D-117, EVOLUCOES).
- Não houve plano em `docs/planos/` para a F4: sem contrato de API nem de UI novos, o runbook faz esse papel.
- Da crítica, não verificados: leitor de tela real, aparelhos (leitor USB, câmera, iPhone), detector renderizado no tema escuro, diálogos pelos papéis ALMOXARIFE e ATENDENTE.

Como testar manualmente:
1. Em qualquer máquina com Docker Compose 2.24 ou mais: copiar `deploy/producao.env.example` para um arquivo de ensaio, preencher com `openssl rand -hex 32` e uma chave pública do `age`.
2. De dentro de `deploy/`, com outro nome de projeto: `docker compose -p becas-teste --env-file <arquivo> -f compose.prod.yml -f compose.borda-loopback.yml up -d --wait`.
3. Seguir o `deploy/README.md` §3 (ADMIN), §6.2 (backup) e §6.3 (teste de restauro); abrir `http://127.0.0.1:4720`.
4. `docker compose -p becas-teste ... down -v` ao fim (só no projeto de teste).

Suposições [REVISAR]: D-118 (variante de borda e porta no loopback), D-120 (destino externo, horário e retenção do backup) e D-123 (credencial root do MinIO).

## Fase F5: Disponibilidade

Entregue:
- `packages/shared/src/disponibilidade/`: período de bloqueio (RN-02, dias inclusivos), livre por nível de condição (D-128) e por dia, avaliação de uma demanda com o primeiro dia sem vaga, montáveis numa data, schemas e limites de datas (D-131), permissão de consulta.
- Montáveis com o recorte `DATA` (`GET /api/estoque/montaveis?data=`): peças aptas menos as reservas que bloqueiam o dia.
- Banco: `0012_disponibilidade` (`reserva`, `alocacao_unidade`, `demanda_negada`) e `0013_disponibilidade_sql` (manual: `btree_gist`, exclusion constraint que impede a mesma unidade em duas alocações ativas que se cruzam, CHECKs de quantidade, datas, condição, origem e liberação, índice GiST do período das reservas ativas).
- `DisponibilidadeService`: `consultar`, `reservar` (resultado discriminado), `reservarOuFalhar` (409 `itens.N.qtd`), `confirmar` (hold expirado passa de novo pela checagem) e `liberar` (desativa as alocações junto). Trava consultiva por variante em ordem de id e negativa gravada na transação que confirma (D-130). Hold expira por filtro no `now()` do banco, sem job (RN-05).
- `GET /api/disponibilidade` para ADMIN, ALMOXARIFE e ATENDENTE; sem rota de escrita (D-126) e sem tela (D-129).
- Guarda estática `tools/verificacoes/escrita-disponibilidade.test.mjs`: só o módulo da disponibilidade escreve nas três tabelas, e o almoxarifado não o importa.

Validação: `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build`, verde (exit 0); `estoque:verificar` consistente no banco de desenvolvimento (53 unidades, 176 movimentos).

| Pacote | Testes |
|---|---|
| shared | 389 |
| ui | 215 |
| api | 731 (integração em Postgres real e MinIO) |
| admin | 465 |
| verificacoes (fronteira, escrita do estoque, escrita da disponibilidade e deploy) | 16 |
| **Total** | **1816** |

Testes obrigatórios da fase:
- Bordas de período e buffers: unitários do período e do livre por dia; na integração, o último dia de higienização fica bloqueado e o dia seguinte é livre, e o período gravado não muda quando o buffer do tipo muda depois.
- Concorrência: 4 rodadas de 8 reservas paralelas pela última peça, exatamente 1 sucesso e 7 negativas por rodada; 3 peças com pedidos de 2; pedidos de duas variantes em ordem cruzada, sem deadlock. Conferido que, sem a trava, os testes falham.
- Hold expirado deixa de contar sem job (expiração forçada no banco) e, ao confirmar, passa pela checagem de novo.
- Peça em MANUTENCAO ou abaixo da condição mínima reduz a capacidade; variante inativa responde com capacidade zero.
- Constraints direto por SQL: sobreposição recusada, adjacente aceita, inativa não conta, CHECKs da reserva.

Decisões registradas: D-125 a D-131.

Crítica de UI: não se aplica, a fase não tem tela (D-129).

Fora do previsto / pendente:
- O teste dos montáveis na data ficou em `test/disponibilidade-montaveis.int.test.ts`, e não em `estoque-montaveis.int.test.ts` como no plano.
- Limitações escritas no `EVOLUCOES.md`: peça em saída manual conta como capacidade até a F6; `movimentar()` não toma a trava da reserva, então uma queda de capacidade depois de reservar vira overbooking visível só na consulta; reservas liberadas ficam no banco.
- A `alocacao_unidade` existe com a constraint testada, mas só a F6 aloca unidades concretas.

Como testar manualmente:
1. `pnpm --filter @becas/api dev` com o banco de desenvolvimento.
2. Entrar como ATENDENTE e abrir `GET /api/disponibilidade?varianteId=<id>&retirada=<AAAA-MM-DD>&devolucao=<AAAA-MM-DD>`: período com os buffers, capacidade, livre e livre por dia.
3. `GET /api/estoque/montaveis?data=<AAAA-MM-DD>`: cada cor traz `recortes.DATA`.

Suposições [REVISAR]: D-125 (`origem_ref` opaco no lugar do pedido), D-128 (livre por nível de condição) e D-131 (limites de datas).
