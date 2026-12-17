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
